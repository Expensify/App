import Log from '@libs/Log';

import ReactNativeBlobUtil from 'react-native-blob-util';

import type ClearCache from './types';

// `unlink` is used to delete contents of the caches directory
const clearStorage: ClearCache = async () => {
    // iOS restricts deletion of the entire caches directory, requiring us to individually remove its contents
    // For additional context, see: https://github.com/Expensify/App/pull/75894
    const cacheDir = ReactNativeBlobUtil.fs.dirs.CacheDir;
    const paths = (await ReactNativeBlobUtil.fs.ls(cacheDir)).map((name) => `${cacheDir}/${name}`);
    const results = await Promise.allSettled(paths.map((path) => ReactNativeBlobUtil.fs.unlink(path)));

    for (const [index, result] of results.entries()) {
        if (result.status === 'fulfilled') {
            continue;
        }

        const fileName = paths.at(index) ?? 'unknown path';
        Log.warn(`Failed to delete cache file: ${fileName}`, String(result.reason));
    }
};

export default clearStorage;
