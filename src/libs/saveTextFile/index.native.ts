import ReactNativeBlobUtil from 'react-native-blob-util';
import Share from 'react-native-share';

import type SaveTextFile from './types';

const saveTextFile: SaveTextFile = async ({fileName, content}) => {
    const path = `${ReactNativeBlobUtil.fs.dirs.CacheDir}/${fileName}`;
    try {
        await ReactNativeBlobUtil.fs.writeFile(path, content, 'utf8');
        await Share.open({
            url: `file://${path}`,
            failOnCancel: false,
        });
    } finally {
        await ReactNativeBlobUtil.fs.unlink(path).catch(() => {
            // A leftover cache file is harmless because the operating system can reclaim it.
        });
    }
};

export default saveTextFile;
