import Log from '@libs/Log';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Attachment} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import ReactNativeBlobUtil from 'react-native-blob-util';
import Onyx from 'react-native-onyx';

import removeStaleExportStagingDir from './removeStaleExportStagingDir';

// Built on use rather than at import, so loading this module doesn't reach into native for the directories.
function getOldAttachmentDir() {
    return `${ReactNativeBlobUtil.fs.dirs.DocumentDir}/attachments`;
}

function getNewAttachmentDir() {
    return `${ReactNativeBlobUtil.fs.dirs.CacheDir}/attachments`;
}

/**
 * The attachment cache now lives in Caches. The old files are moved rather than deleted because
 * attachments composed offline have no remote source to re-download from yet, so their cached
 * copy is the only one that survives a relaunch.
 *
 * Resolves the names of the files that could not be moved, which are still only in the old directory.
 */
async function moveAttachmentCache(): Promise<Set<string>> {
    const oldAttachmentDir = getOldAttachmentDir();
    const newAttachmentDir = getNewAttachmentDir();
    if (!(await ReactNativeBlobUtil.fs.exists(oldAttachmentDir))) {
        return new Set();
    }

    if (!(await ReactNativeBlobUtil.fs.exists(newAttachmentDir))) {
        await ReactNativeBlobUtil.fs.mv(oldAttachmentDir, newAttachmentDir);
        Log.info('[Migrate Onyx] MoveFilesOutOfDocuments moved the attachment cache out of the document directory');
        return new Set();
    }

    // The new directory already holds files cached since this app version started, so
    // the old files are moved one by one, keeping the newer copy on a name collision.
    // Every move is let finish, so the files that did move get their records rewritten even when another one fails.
    const oldFileNames = await ReactNativeBlobUtil.fs.ls(oldAttachmentDir);
    const moves = await Promise.allSettled(
        oldFileNames.map(async (name) => {
            if (await ReactNativeBlobUtil.fs.exists(`${newAttachmentDir}/${name}`)) {
                return;
            }
            await ReactNativeBlobUtil.fs.mv(`${oldAttachmentDir}/${name}`, `${newAttachmentDir}/${name}`);
        }),
    );
    const namesLeftBehind = new Set(oldFileNames.filter((name, index) => moves.at(index)?.status === 'rejected'));
    if (namesLeftBehind.size > 0) {
        // The old directory still holds the only copy of these files, so it stays until a later launch moves them
        Log.warn('[Migrate Onyx] MoveFilesOutOfDocuments could not move some attachments, it retries on the next launch', {count: namesLeftBehind.size});
        return namesLeftBehind;
    }

    try {
        await ReactNativeBlobUtil.fs.unlink(oldAttachmentDir);
    } catch (error) {
        // Every file has moved, so the records must still follow them. The old directory only holds copies a newer one
        // replaced, and the next launch tries to remove it again.
        Log.warn('[Migrate Onyx] MoveFilesOutOfDocuments could not remove the old attachment directory', {error: error instanceof Error ? error.message : String(error)});
    }
    Log.info('[Migrate Onyx] MoveFilesOutOfDocuments moved the attachment cache out of the document directory');
    return namesLeftBehind;
}

/**
 * Attachment records written by older app versions point into the old attachment directory, so
 * their paths are rewritten to the new location. Records are rewritten even when the files
 * themselves are gone (on iOS the user can delete them via the Files app): reads verify the file
 * exists and re-cache on a miss, so a rewritten record never renders a dead path. A record whose file
 * could not be moved keeps its old path, which is where that file still is.
 *
 * The scan reads the whole attachment collection, so once every record is rewritten a flag is stored and
 * later launches skip it entirely.
 */
async function updateAttachmentRecordPaths(namesLeftBehind: Set<string>): Promise<void> {
    const hasMigrated = await new Promise<OnyxEntry<boolean>>((resolve) => {
        // The migration runs before React renders, so its persisted flag cannot be read with useOnyx or supplied by a component
        const connection = Onyx.connectWithoutView({
            key: ONYXKEYS.ATTACHMENT_RECORD_PATHS_MIGRATED,
            callback: (value) => {
                connection.unsubscribe();
                resolve(value);
            },
        });
    });
    if (hasMigrated) {
        return;
    }

    const attachments = await new Promise<OnyxCollection<Attachment>>((resolve) => {
        // connectWithoutView is appropriate here because migrations run once at startup, before anything renders
        const connection = Onyx.connectWithoutView({
            key: ONYXKEYS.COLLECTION.ATTACHMENT,
            callback: (value: OnyxCollection<Attachment>) => {
                connection.unsubscribe();
                resolve(value);
            },
        });
    });

    const oldAttachmentDir = getOldAttachmentDir();
    const newAttachmentDir = getNewAttachmentDir();
    const updates: Record<string, Attachment> = {};
    for (const [key, attachment] of Object.entries(attachments ?? {})) {
        if (!attachment?.source?.startsWith(`${oldAttachmentDir}/`)) {
            continue;
        }
        const fileName = attachment.source.slice(oldAttachmentDir.length + 1);
        if (namesLeftBehind.has(fileName)) {
            continue;
        }
        updates[key] = {...attachment, source: `${newAttachmentDir}/${fileName}`};
    }

    if (!isEmptyObject(updates)) {
        // No need to add a new action just for this migration
        // eslint-disable-next-line rulesdir/prefer-actions-set-data
        await Onyx.mergeCollection(ONYXKEYS.COLLECTION.ATTACHMENT, updates);
        Log.info('[Migrate Onyx] MoveFilesOutOfDocuments updated attachment records to the new cache directory');
    }

    // The flag is only set once no record is left on the old path, so a failed or partial run retries on the next launch
    if (namesLeftBehind.size > 0) {
        return;
    }
    // A flag only this migration reads doesn't need its own action
    // eslint-disable-next-line rulesdir/prefer-actions-set-data
    await Onyx.set(ONYXKEYS.ATTACHMENT_RECORD_PATHS_MIGRATED, true);
}

async function moveAttachmentCacheAndRecords(): Promise<void> {
    const namesLeftBehind = await moveAttachmentCache();
    await updateAttachmentRecordPaths(namesLeftBehind);
}

/**
 * Onyx state dumps were previously written to the document directory and never deleted after
 * sharing, so a stale dump may still sit there. It is an internal debug file, so it is removed.
 */
async function removeStaleOnyxDump(): Promise<void> {
    const dumpPath = `${ReactNativeBlobUtil.fs.dirs.DocumentDir}/${CONST.DEFAULT_ONYX_DUMP_FILE_NAME}`;
    if (!(await ReactNativeBlobUtil.fs.exists(dumpPath))) {
        return;
    }
    await ReactNativeBlobUtil.fs.unlink(dumpPath);
    Log.info('[Migrate Onyx] MoveFilesOutOfDocuments removed a stale Onyx state dump');
}

/**
 * Internal app files used to live in the app's document directory, which iOS shows to the user
 * (and other apps) through the Files app because file sharing is enabled. This moves or removes
 * the ones older app versions left behind, so on iOS the directory only holds files the user
 * expects to see there: their downloads and queued receipt uploads. Android keeps the same
 * internal files under the same relative paths, so it runs the same cleanup, except for the
 * export staging directory (see removeStaleExportStagingDir).
 */
export default async function (): Promise<void> {
    try {
        await Promise.all([moveAttachmentCacheAndRecords(), removeStaleOnyxDump(), removeStaleExportStagingDir()]);
    } catch (error) {
        // A failed cleanup must never block app startup. New files already go to the new
        // locations, and the cleanup runs again on the next launch.
        Log.warn('[Migrate Onyx] MoveFilesOutOfDocuments failed', {error: error instanceof Error ? error.message : String(error)});
    }
}
