import RNFS from 'react-native-fs';
import Share from 'react-native-share';

import type SaveTextFile from './types';

import saveFileToDevice from './saveFileToDevice';

const saveTextFile: SaveTextFile = async ({fileName, content, shouldShare = true}) => {
    const path = `${RNFS.CachesDirectoryPath}/${fileName}`;
    try {
        await RNFS.writeFile(path, content, 'utf8');
        if (!shouldShare) {
            await saveFileToDevice(path, fileName);
            return;
        }
        await Share.open({
            url: `file://${path}`,
            failOnCancel: false,
        });
    } finally {
        await RNFS.unlink(path).catch(() => {
            // A leftover cache file is harmless because the operating system can reclaim it.
        });
    }
};

export default saveTextFile;
