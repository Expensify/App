import fileURIToPath from '@libs/fileURIToPath';

import RNFetchBlob from 'react-native-blob-util';

import {getFileName} from './FileUtils';

/** Copies into Download/Expensify with no alert. Name is used as given; callers append a timestamp if they need collision-free names. */
function saveLocalFileToGallery(localPath: string, fileName?: string, mimeType?: string): Promise<void> {
    const sourcePath = fileURIToPath(localPath);
    return RNFetchBlob.media
        .copyToMediaStore(
            {
                name: fileName ?? getFileName(localPath),
                parentFolder: 'Expensify',
                // The native side rejects a descriptor without a MIME type key, and takes null as "let the Media Store work it out".
                // An undefined value is dropped on the way to native code, so null is sent although the library's types leave it out.
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the library's types don't allow the null its native side accepts
                mime: mimeType ?? (null as unknown as undefined),
            },
            'Download',
            sourcePath,
        )
        .then(() => undefined);
}

export default saveLocalFileToGallery;
