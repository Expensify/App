/**
 * Creates a directory and its missing parents, and resolves when the directory is already there.
 *
 * react-native-blob-util's `mkdir` rejects with EEXIST for an existing path, where react-native-fs resolved,
 * so the callers that create their folder before every write would otherwise fail from the second write on.
 */
import ReactNativeBlobUtil from 'react-native-blob-util';

async function ensureDirectory(path: string): Promise<void> {
    if (await ReactNativeBlobUtil.fs.isDir(path)) {
        return;
    }

    try {
        await ReactNativeBlobUtil.fs.mkdir(path);
    } catch (error) {
        // A concurrent caller can create the directory between the check and `mkdir`. A file at the path
        // still rejects, since nothing can be written inside it.
        if (await ReactNativeBlobUtil.fs.isDir(path)) {
            return;
        }
        throw error;
    }
}

export default ensureDirectory;
