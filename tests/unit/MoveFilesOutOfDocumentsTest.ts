import MoveFilesOutOfDocuments from '@libs/migrations/MoveFilesOutOfDocuments/index.native';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import fs from 'fs';
import path from 'path';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// Importing the real Log module pulls in the network stack, whose persisted-request
// bookkeeping reacts to the Onyx writes made in these tests.
jest.mock('@libs/Log', () => ({
    __esModule: true,
    default: {info: jest.fn(), warn: jest.fn(), alert: jest.fn()},
}));

jest.mock('react-native-blob-util', () => ({
    fs: {
        dirs: {DocumentDir: '/mock/documents', CacheDir: '/mock/caches'},
        exists: jest.fn(() => Promise.resolve(false)),
        unlink: jest.fn(() => Promise.resolve()),
        mv: jest.fn(() => Promise.resolve()),
        ls: jest.fn(() => Promise.resolve([])),
    },
}));

type MockFs = {
    exists: jest.Mock;
    unlink: jest.Mock;
    mv: jest.Mock;
    ls: jest.Mock;
};

const mockFs: MockFs = jest.requireMock<{fs: MockFs}>('react-native-blob-util').fs;

// Jest resolves the module to its iOS implementation, so the no-op used on other platforms is loaded by its full file name
const removeStaleExportStagingDirShim = jest.requireActual<{default: () => Promise<void>}>('@libs/migrations/MoveFilesOutOfDocuments/removeStaleExportStagingDir/index.ts').default;

const OLD_ATTACHMENT_DIR = '/mock/documents/attachments';
const NEW_ATTACHMENT_DIR = '/mock/caches/attachments';
const STALE_ONYX_DUMP = `/mock/documents/${CONST.DEFAULT_ONYX_DUMP_FILE_NAME}`;
const OLD_EXPORT_STAGING_DIR = '/mock/documents/Expensify';

describe('MoveFilesOutOfDocuments migration (native)', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockFs.exists.mockImplementation(() => Promise.resolve(false));
        mockFs.unlink.mockImplementation(() => Promise.resolve());
        mockFs.mv.mockImplementation(() => Promise.resolve());
        mockFs.ls.mockImplementation(() => Promise.resolve([]));
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('does nothing when no internal files are left in the document directory', async () => {
        await MoveFilesOutOfDocuments();

        expect(mockFs.unlink).not.toHaveBeenCalled();
        expect(mockFs.mv).not.toHaveBeenCalled();
    });

    it('moves the old attachment cache directory when the new one does not exist yet', async () => {
        mockFs.exists.mockImplementation((existsPath: string) => Promise.resolve(existsPath === OLD_ATTACHMENT_DIR));

        await MoveFilesOutOfDocuments();

        expect(mockFs.mv).toHaveBeenCalledWith(OLD_ATTACHMENT_DIR, NEW_ATTACHMENT_DIR);
        expect(mockFs.unlink).not.toHaveBeenCalledWith(OLD_ATTACHMENT_DIR);
    });

    it('merges old attachment files into an existing new directory, keeping newer copies on collision', async () => {
        mockFs.exists.mockImplementation((existsPath: string) =>
            Promise.resolve(existsPath === OLD_ATTACHMENT_DIR || existsPath === NEW_ATTACHMENT_DIR || existsPath === `${NEW_ATTACHMENT_DIR}/2.jpg`),
        );
        mockFs.ls.mockImplementation(() => Promise.resolve(['1.jpg', '2.jpg']));

        await MoveFilesOutOfDocuments();

        expect(mockFs.mv).toHaveBeenCalledWith(`${OLD_ATTACHMENT_DIR}/1.jpg`, `${NEW_ATTACHMENT_DIR}/1.jpg`);
        expect(mockFs.mv).not.toHaveBeenCalledWith(`${OLD_ATTACHMENT_DIR}/2.jpg`, `${NEW_ATTACHMENT_DIR}/2.jpg`);
        expect(mockFs.unlink).toHaveBeenCalledWith(OLD_ATTACHMENT_DIR);
    });

    it('keeps the old attachment directory when one of its files could not be moved', async () => {
        // Given an old directory whose file has no copy in the new directory yet, as an attachment composed offline has none
        mockFs.exists.mockImplementation((existsPath: string) => Promise.resolve(existsPath === OLD_ATTACHMENT_DIR || existsPath === NEW_ATTACHMENT_DIR));
        mockFs.ls.mockImplementation(() => Promise.resolve(['offline.jpg']));
        mockFs.mv.mockImplementation(() => Promise.reject(new Error('move failed')));

        // When the migration runs
        await MoveFilesOutOfDocuments();

        // Then the old directory is left in place, because it still holds the only copy of that attachment, and the next launch retries the move
        expect(mockFs.mv).toHaveBeenCalledWith(`${OLD_ATTACHMENT_DIR}/offline.jpg`, `${NEW_ATTACHMENT_DIR}/offline.jpg`);
        expect(mockFs.unlink).not.toHaveBeenCalledWith(OLD_ATTACHMENT_DIR);
    });

    it('rewrites the records of the files that moved and keeps a file left behind on its old path when only some files move', async () => {
        // Given two offline attachments in the old directory, where a.jpg moves to the new directory and b.jpg can't
        mockFs.exists.mockImplementation((existsPath: string) => Promise.resolve(existsPath === OLD_ATTACHMENT_DIR || existsPath === NEW_ATTACHMENT_DIR));
        mockFs.ls.mockImplementation(() => Promise.resolve(['a.jpg', 'b.jpg']));
        mockFs.mv.mockImplementation((from: string) => (from === `${OLD_ATTACHMENT_DIR}/b.jpg` ? Promise.reject(new Error('move failed')) : Promise.resolve()));
        await Onyx.set(`${ONYXKEYS.COLLECTION.ATTACHMENT}a`, {attachmentID: 'a', source: `${OLD_ATTACHMENT_DIR}/a.jpg`});
        await Onyx.set(`${ONYXKEYS.COLLECTION.ATTACHMENT}b`, {attachmentID: 'b', source: `${OLD_ATTACHMENT_DIR}/b.jpg`});
        await waitForBatchedUpdates();

        // When the migration runs
        await MoveFilesOutOfDocuments();
        await waitForBatchedUpdates();

        // Then a.jpg's record follows its only copy into the new directory, so it still renders offline,
        // b.jpg's record keeps pointing at the old directory where its only copy still is,
        // and the old directory and the unset flag let the next launch finish the job
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.ATTACHMENT}a`)).toEqual({attachmentID: 'a', source: `${NEW_ATTACHMENT_DIR}/a.jpg`});
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.ATTACHMENT}b`)).toEqual({attachmentID: 'b', source: `${OLD_ATTACHMENT_DIR}/b.jpg`});
        expect(mockFs.unlink).not.toHaveBeenCalledWith(OLD_ATTACHMENT_DIR);
        expect(await getOnyxValue(ONYXKEYS.ATTACHMENT_RECORD_PATHS_MIGRATED)).toBeUndefined();
    });

    it('still rewrites the records when every file moved but the old directory could not be removed', async () => {
        // Given an old directory whose file moves, but which can't be deleted afterwards
        mockFs.exists.mockImplementation((existsPath: string) => Promise.resolve(existsPath === OLD_ATTACHMENT_DIR || existsPath === NEW_ATTACHMENT_DIR));
        mockFs.ls.mockImplementation(() => Promise.resolve(['a.jpg']));
        mockFs.unlink.mockImplementation((unlinkPath: string) => (unlinkPath === OLD_ATTACHMENT_DIR ? Promise.reject(new Error('unlink failed')) : Promise.resolve()));
        await Onyx.set(`${ONYXKEYS.COLLECTION.ATTACHMENT}a`, {attachmentID: 'a', source: `${OLD_ATTACHMENT_DIR}/a.jpg`});
        await waitForBatchedUpdates();

        // When the migration runs
        await MoveFilesOutOfDocuments();
        await waitForBatchedUpdates();

        // Then the record follows the file it moved, since the old directory no longer holds it
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.ATTACHMENT}a`)).toEqual({attachmentID: 'a', source: `${NEW_ATTACHMENT_DIR}/a.jpg`});
    });

    it('finishes moving the files and records a partial run left behind on the next launch', async () => {
        // Given a previous launch that moved a.jpg but left b.jpg and its record in the old directory
        mockFs.exists.mockImplementation((existsPath: string) => Promise.resolve(existsPath === OLD_ATTACHMENT_DIR || existsPath === NEW_ATTACHMENT_DIR));
        mockFs.ls.mockImplementation(() => Promise.resolve(['b.jpg']));
        await Onyx.set(`${ONYXKEYS.COLLECTION.ATTACHMENT}a`, {attachmentID: 'a', source: `${NEW_ATTACHMENT_DIR}/a.jpg`});
        await Onyx.set(`${ONYXKEYS.COLLECTION.ATTACHMENT}b`, {attachmentID: 'b', source: `${OLD_ATTACHMENT_DIR}/b.jpg`});
        await waitForBatchedUpdates();

        // When the migration runs again and b.jpg moves this time
        await MoveFilesOutOfDocuments();
        await waitForBatchedUpdates();

        // Then b.jpg's record follows it, the emptied old directory is removed, and the flag stops later launches from scanning again
        expect(mockFs.mv).toHaveBeenCalledWith(`${OLD_ATTACHMENT_DIR}/b.jpg`, `${NEW_ATTACHMENT_DIR}/b.jpg`);
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.ATTACHMENT}b`)).toEqual({attachmentID: 'b', source: `${NEW_ATTACHMENT_DIR}/b.jpg`});
        expect(mockFs.unlink).toHaveBeenCalledWith(OLD_ATTACHMENT_DIR);
        expect(await getOnyxValue(ONYXKEYS.ATTACHMENT_RECORD_PATHS_MIGRATED)).toBe(true);
    });

    it('rewrites attachment record paths to the new cache directory and preserves their other fields', async () => {
        mockFs.exists.mockImplementation((existsPath: string) => Promise.resolve(existsPath === OLD_ATTACHMENT_DIR));
        await Onyx.set(`${ONYXKEYS.COLLECTION.ATTACHMENT}source1`, {attachmentID: 'source1', source: `${OLD_ATTACHMENT_DIR}/file.jpg`, remoteSource: 'https://example.com/file.jpg'});
        await waitForBatchedUpdates();

        await MoveFilesOutOfDocuments();
        await waitForBatchedUpdates();

        const attachment = await getOnyxValue(`${ONYXKEYS.COLLECTION.ATTACHMENT}source1`);
        expect(attachment).toEqual({attachmentID: 'source1', source: `${NEW_ATTACHMENT_DIR}/file.jpg`, remoteSource: 'https://example.com/file.jpg'});
    });

    it('rewrites attachment record paths even when the old directory is already gone', async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.ATTACHMENT}source1`, {attachmentID: 'source1', source: `${OLD_ATTACHMENT_DIR}/file.jpg`});
        await waitForBatchedUpdates();

        await MoveFilesOutOfDocuments();
        await waitForBatchedUpdates();

        const attachment = await getOnyxValue(`${ONYXKEYS.COLLECTION.ATTACHMENT}source1`);
        expect(attachment).toEqual({attachmentID: 'source1', source: `${NEW_ATTACHMENT_DIR}/file.jpg`});
    });

    it('leaves attachment records already pointing at the new directory untouched on a repeat run', async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.ATTACHMENT}source1`, {attachmentID: 'source1', source: `${NEW_ATTACHMENT_DIR}/file.jpg`});
        await waitForBatchedUpdates();
        const mergeCollectionSpy = jest.spyOn(Onyx, 'mergeCollection');

        await MoveFilesOutOfDocuments();
        await waitForBatchedUpdates();

        expect(mergeCollectionSpy).not.toHaveBeenCalled();
        const attachment = await getOnyxValue(`${ONYXKEYS.COLLECTION.ATTACHMENT}source1`);
        expect(attachment).toEqual({attachmentID: 'source1', source: `${NEW_ATTACHMENT_DIR}/file.jpg`});
        mergeCollectionSpy.mockRestore();
    });

    it('skips the attachment record scan on later launches once it has completed', async () => {
        await MoveFilesOutOfDocuments();
        await waitForBatchedUpdates();
        expect(await getOnyxValue(ONYXKEYS.ATTACHMENT_RECORD_PATHS_MIGRATED)).toBe(true);

        // A record with an old-directory path written after the first run stays untouched, proving the scan no longer runs
        await Onyx.set(`${ONYXKEYS.COLLECTION.ATTACHMENT}source1`, {attachmentID: 'source1', source: `${OLD_ATTACHMENT_DIR}/file.jpg`});
        await waitForBatchedUpdates();

        await MoveFilesOutOfDocuments();
        await waitForBatchedUpdates();

        const attachment = await getOnyxValue(`${ONYXKEYS.COLLECTION.ATTACHMENT}source1`);
        expect(attachment).toEqual({attachmentID: 'source1', source: `${OLD_ATTACHMENT_DIR}/file.jpg`});
    });

    it('removes a stale Onyx state dump left by older app versions', async () => {
        mockFs.exists.mockImplementation((existsPath: string) => Promise.resolve(existsPath === STALE_ONYX_DUMP));

        await MoveFilesOutOfDocuments();

        expect(mockFs.unlink).toHaveBeenCalledWith(STALE_ONYX_DUMP);
        expect(mockFs.unlink).not.toHaveBeenCalledWith(OLD_ATTACHMENT_DIR);
    });

    it('removes the old export staging directory left by older app versions', async () => {
        mockFs.exists.mockImplementation((existsPath: string) => Promise.resolve(existsPath === OLD_EXPORT_STAGING_DIR));

        await MoveFilesOutOfDocuments();

        expect(mockFs.unlink).toHaveBeenCalledWith(OLD_EXPORT_STAGING_DIR);
    });

    it('keeps the Android share staging directory, which uses the same path as the old iOS export staging directory', async () => {
        // Given an Android device with a file staged by the share intent handler, which lives at the same path the iOS export staging folder used
        mockFs.exists.mockImplementation((existsPath: string) => Promise.resolve(existsPath === OLD_EXPORT_STAGING_DIR));

        // When the export staging cleanup runs on app launch with the non-iOS implementation, possibly before the share screen has read the staged file
        await removeStaleExportStagingDirShim();

        // Then the directory is kept, because deleting it would lose the file the user is sharing into the app
        expect(mockFs.unlink).not.toHaveBeenCalledWith(OLD_EXPORT_STAGING_DIR);
    });

    it('does not block startup when the cleanup fails', async () => {
        mockFs.exists.mockImplementation(() => Promise.resolve(true));
        mockFs.mv.mockImplementation(() => Promise.reject(new Error('move failed')));
        mockFs.unlink.mockImplementation(() => Promise.reject(new Error('unlink failed')));

        await expect(MoveFilesOutOfDocuments()).resolves.toBeUndefined();
    });

    it('keeps iOS NitroSQLite databases in Application Support', () => {
        const infoPlist = fs.readFileSync(path.resolve(__dirname, '../../ios/NewExpensify/Info.plist'), 'utf8');

        // Without this opt-in, NitroSQLite stores OnyxDB in the user-visible Documents directory.
        expect(infoPlist).toMatch(/<key>RNNitroSQLite_DatabaseLocation<\/key>\s*<string>ApplicationSupport<\/string>/);
    });
});
