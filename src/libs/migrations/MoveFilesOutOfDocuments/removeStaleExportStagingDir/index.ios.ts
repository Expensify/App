import Log from '@libs/Log';

import ReactNativeBlobUtil from 'react-native-blob-util';

/**
 * Older app versions staged CSV/report exports in Documents/Expensify before handing them to the
 * iOS share sheet, and cancelling the sheet leaked the staged file. Exports are internal files
 * (current versions stage them in Caches), so the whole staging directory is removed.
 */
export default async function removeStaleExportStagingDir(): Promise<void> {
    const stagingDir = `${ReactNativeBlobUtil.fs.dirs.DocumentDir}/Expensify`;
    if (!(await ReactNativeBlobUtil.fs.exists(stagingDir))) {
        return;
    }
    await ReactNativeBlobUtil.fs.unlink(stagingDir);
    Log.info('[Migrate Onyx] MoveFilesOutOfDocuments removed the old export staging directory');
}
