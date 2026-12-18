import fileDownload, {downloadAndOfferToOpen} from '@libs/fileDownload/index.android';

import CONST from '@src/CONST';

import type {AlertButton} from 'react-native';

import {Alert} from 'react-native';

import createMock from '../utils/createMock';
import {translateLocal} from '../utils/TestHelper';

const SAVED_URI = 'content://media/external/downloads/42';
const DOWNLOADED_PATH = '/storage/emulated/0/Download/report.pdf';

const mockCopyToMediaStore = jest.fn<Promise<string>, unknown[]>();
const mockOpenFile = jest.fn<Promise<void>, unknown[]>();
const mockUnlink = jest.fn<Promise<void>, unknown[]>(() => Promise.resolve());
const mockWriteFile = jest.fn<Promise<number>, unknown[]>(() => Promise.resolve(0));
const mockFetch = jest.fn<Promise<unknown>, unknown[]>();

jest.mock('react-native-blob-util', () => ({
    __esModule: true,
    default: {
        fs: {
            dirs: {DownloadDir: '/storage/emulated/0/Android/data/com.expensify.chat/files/Download', LegacyDownloadDir: '/storage/emulated/0/Download'},
            unlink: (...args: unknown[]) => mockUnlink(...args),
            writeFile: (...args: unknown[]) => mockWriteFile(...args),
        },
        config: () => ({fetch: (...args: unknown[]) => mockFetch(...args)}),
        media: {copyToMediaStore: (...args: unknown[]) => mockCopyToMediaStore(...args)},
        open: {file: (...args: unknown[]) => mockOpenFile(...args)},
    },
}));
jest.mock('@libs/fileDownload/FileUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/fileDownload/FileUtils'),
    readBlobAsBase64: () => Promise.resolve('cmVwb3J0'),
}));
// Jest resolves the iOS platform file by default, so the Android implementation is loaded explicitly
jest.mock('@libs/fileDownload/saveLocalFileToGallery', () => jest.requireActual<Record<string, unknown>>('@libs/fileDownload/saveLocalFileToGallery.android'));
jest.mock('@libs/fileDownload/hasGalleryWritePermission', () => ({__esModule: true, default: () => Promise.resolve(true)}));

const mockAlert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

function getAlertButtons(): AlertButton[] {
    const buttons = mockAlert.mock.calls.at(-1)?.[2];
    return Array.isArray(buttons) ? buttons : [];
}

describe('Android download of a saved attachment', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockFetch.mockResolvedValue({info: () => ({status: 200}), path: () => DOWNLOADED_PATH});
        mockCopyToMediaStore.mockResolvedValue(SAVED_URI);
        mockOpenFile.mockResolvedValue(undefined);
    });

    it('offers to open the saved file and opens it by its content URI and MIME type', async () => {
        // Given an attachment that is downloaded and saved to the Media Store, which answers with the content URI of the saved file
        // When it is downloaded the way the chat does it
        await downloadAndOfferToOpen(translateLocal, 'https://example.com/chat-attachments/1/report.pdf', 'report.pdf');

        // Then the file is copied to the Media Store with the MIME type worked out from its name
        expect(mockCopyToMediaStore).toHaveBeenCalledWith(expect.objectContaining({parentFolder: 'Expensify', mime: 'application/pdf'}), 'Download', DOWNLOADED_PATH);

        // And the success alert has an Open button next to OK
        const buttons = getAlertButtons();
        expect(buttons.map((button) => button.text)).toEqual([translateLocal('fileDownload.success.open'), translateLocal('common.ok')]);

        // When Open is pressed
        buttons.at(0)?.onPress?.();

        // Then the saved file is opened through the content URI the Media Store returned, as that is what other apps are allowed to read
        expect(mockOpenFile).toHaveBeenCalledWith(SAVED_URI, {mime: 'application/pdf'});
    });

    it('does not offer to open the file for a plain file download', async () => {
        // Given a download made through the generic `fileDownload`, which has no open button
        // When it succeeds
        await fileDownload(translateLocal, 'https://example.com/chat-attachments/1/report.pdf', 'report.pdf');

        // Then the file is saved and the alert only has OK
        expect(mockCopyToMediaStore).toHaveBeenCalledTimes(1);
        expect(getAlertButtons().map((button) => button.text)).toEqual([translateLocal('common.ok')]);
    });

    it('does not fail when no app can open the saved file', async () => {
        // Given no installed app can open the file, so opening it is rejected
        mockOpenFile.mockRejectedValue(new Error('No Activity found to handle Intent'));
        await downloadAndOfferToOpen(translateLocal, 'https://example.com/chat-attachments/1/report.pdf', 'report.pdf');

        // When Open is pressed
        getAlertButtons().at(0)?.onPress?.();

        // Then the rejection is swallowed: the file is saved either way, and the user is not shown an error
        await Promise.resolve();
        expect(mockAlert).toHaveBeenCalledTimes(1);
    });

    it('shows the general error and no open button when the file can not be saved', async () => {
        // Given the Media Store refuses the file
        mockCopyToMediaStore.mockRejectedValue(new Error('copy failed'));

        // When the attachment is downloaded
        await downloadAndOfferToOpen(translateLocal, 'https://example.com/chat-attachments/1/report.pdf', 'report.pdf');

        // Then only the general error is shown, and there is nothing to open
        expect(mockAlert).toHaveBeenCalledTimes(1);
        expect(mockAlert.mock.calls.at(0)?.at(0)).toBe(translateLocal('fileDownload.generalError.title'));
        expect(mockOpenFile).not.toHaveBeenCalled();
    });

    it('writes a POST download to the public Downloads folder before copying it to the Media Store', async () => {
        // Given an export that is downloaded with a POST request, whose bytes come back in the response body
        jest.spyOn(global, 'fetch').mockResolvedValueOnce(createMock<Response>({ok: true, headers: {get: () => 'application/pdf'}, blob: () => Promise.resolve(createMock<Blob>({}))}));

        // When it is downloaded without a timestamp in its name
        await fileDownload(translateLocal, 'https://example.com/export', 'report.pdf', undefined, undefined, new FormData(), CONST.NETWORK.METHOD.POST, undefined, undefined, false);

        // Then it is written to the public Downloads folder, not the app's own folder that DownloadDir names on Android
        expect(mockWriteFile).toHaveBeenCalledWith(DOWNLOADED_PATH, 'cmVwb3J0', 'base64');

        // And that copy is handed to the Media Store and then removed
        expect(mockCopyToMediaStore).toHaveBeenCalledWith(expect.objectContaining({name: 'report.pdf'}), 'Download', DOWNLOADED_PATH);
        expect(mockUnlink).toHaveBeenCalledWith(DOWNLOADED_PATH);
    });
});
