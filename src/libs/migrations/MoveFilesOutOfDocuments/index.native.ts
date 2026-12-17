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
 */
async function moveAttachmentCache(): Promise<void> {
    const oldAttachmentDir = getOldAttachmentDir();
    const newAttachmentDir = getNewAttachmentDir();
    if (!(await ReactNativeBlobUtil.fs.exists(oldAttachmentDir))) {
        return;
    }

    if (!(await ReactNativeBlobUtil.fs.exists(newAttachmentDir))) {
        await ReactNativeBlobUtil.fs.mv(oldAttachmentDir, newAttachmentDir);
    } else {
        // The new directory already holds files cached since this app version started, so
        // the old files are moved one by one, keeping the newer copy on a name collision
        const oldFileNames = await ReactNativeBlobUtil.fs.ls(oldAttachmentDir);
        await Promise.all(
            oldFileNames.map(async (name) => {
                if (await ReactNativeBlobUtil.fs.exists(`${newAttachmentDir}/${name}`)) {
                    return;
                }
                await ReactNativeBlobUtil.fs.mv(`${oldAttachmentDir}/${name}`, `${newAttachmentDir}/${name}`);
            }),
        );
        // A failed move rejects above, so the old directory is only removed once none of its files is the only copy left
        await ReactNativeBlobUtil.fs.unlink(oldAttachmentDir);
    }

    Log.info('[Migrate Onyx] MoveFilesOutOfDocuments moved the attachment cache out of the document directory');
}

/**
 * Attachment records written by older app versions point into the old attachment directory, so
 * their paths are rewritten to the new location. Records are rewritten even when the files
 * themselves are gone (on iOS the user can delete them via the Files app): reads verify the file
 * exists and re-cache on a miss, so a rewritten record never renders a dead path.
 *
 * The scan reads the whole attachment collection, so once it completes a flag is stored and
 * later launches skip it entirely.
 */
function updateAttachmentRecordPaths(): Promise<void> {
    return new Promise<OnyxEntry<boolean>>((resolve) => {
        // The migration runs before React renders, so its persisted flag cannot be read with useOnyx or supplied by a component
        const connection = Onyx.connectWithoutView({
            key: ONYXKEYS.ATTACHMENT_RECORD_PATHS_MIGRATED,
            callback: (hasMigrated) => {
                connection.unsubscribe();
                resolve(hasMigrated);
            },
        });
    }).then((hasMigrated) => {
        if (hasMigrated) {
            return;
        }
        return new Promise<void>((resolve, reject) => {
            // connectWithoutView is appropriate here because migrations run once at startup, before anything renders
            const connection = Onyx.connectWithoutView({
                key: ONYXKEYS.COLLECTION.ATTACHMENT,
                callback: (attachments: OnyxCollection<Attachment>) => {
                    connection.unsubscribe();

                    const oldAttachmentDir = getOldAttachmentDir();
                    const newAttachmentDir = getNewAttachmentDir();
                    const updates: Record<string, Attachment> = {};
                    for (const [key, attachment] of Object.entries(attachments ?? {})) {
                        if (!attachment?.source?.startsWith(`${oldAttachmentDir}/`)) {
                            continue;
                        }
                        updates[key] = {...attachment, source: `${newAttachmentDir}/${attachment.source.slice(oldAttachmentDir.length + 1)}`};
                    }

                    // No need to add a new action just for this migration
                    const rewrite = isEmptyObject(updates)
                        ? Promise.resolve()
                        : // eslint-disable-next-line rulesdir/prefer-actions-set-data
                          Onyx.mergeCollection(ONYXKEYS.COLLECTION.ATTACHMENT, updates).then(() => {
                              Log.info('[Migrate Onyx] MoveFilesOutOfDocuments updated attachment records to the new cache directory');
                          });

                    rewrite
                        // The flag is only set after a successful rewrite so a failed run retries on the next launch
                        // eslint-disable-next-line rulesdir/prefer-actions-set-data
                        .then(() => Onyx.set(ONYXKEYS.ATTACHMENT_RECORD_PATHS_MIGRATED, true))
                        .then(() => resolve())
                        // The rejection must propagate so the startup fallback in the migration's
                        // catch handler runs instead of leaving migrateOnyx() pending forever
                        .catch(reject);
                },
            });
        });
    });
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
export default function (): Promise<void> {
    return (
        Promise.all([moveAttachmentCache().then(() => updateAttachmentRecordPaths()), removeStaleOnyxDump(), removeStaleExportStagingDir()])
            .then(() => undefined)
            // A failed cleanup must never block app startup. New files already go to the new
            // locations, and the cleanup runs again on the next launch.
            .catch((error) => {
                Log.warn('[Migrate Onyx] MoveFilesOutOfDocuments failed', {error: error instanceof Error ? error.message : String(error)});
            })
    );
}
