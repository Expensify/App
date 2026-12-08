import fileURIToPath from '@libs/fileURIToPath';
import Log from '@libs/Log';

import RNFetchBlob from 'react-native-blob-util';

function discardImage(uri: string): Promise<void> {
    return RNFetchBlob.fs.unlink(fileURIToPath(uri)).catch((error: unknown) => {
        Log.warn('Could not remove discarded receipt image', {error: error instanceof Error ? error.message : String(error)});
    });
}

export default discardImage;
