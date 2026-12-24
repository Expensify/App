import CONST from '@src/CONST';

import RNFetchBlob from 'react-native-blob-util';

import {getContentTypeHeader, isInvalidDownloadResponse} from './FileUtils';

/**
 * Fetches a file to a local path on native and rejects when the response is an error instead of the file,
 * so the caller never saves or shares an error page as the attachment. The caller removes the file at `path` either way.
 */
async function fetchFileToPath(url: string, path: string, fileName: string, requestHeaders?: Record<string, string>): Promise<void> {
    const task = RNFetchBlob.config({fileCache: true, path}).fetch('GET', url, requestHeaders);

    // Android has no read timeout for downloads to a file, so a server that stops sending data would keep it pending forever
    let stallTimer: ReturnType<typeof setTimeout> | undefined;
    const restartStallTimer = () => {
        clearTimeout(stallTimer);
        stallTimer = setTimeout(() => {
            task.cancel().catch(() => {});
        }, CONST.TIMING.FILE_DOWNLOAD_STALL_TIMEOUT);
    };
    restartStallTimer();
    task.progress({interval: CONST.TIMING.FILE_DOWNLOAD_PROGRESS_INTERVAL}, restartStallTimer);

    let response: Awaited<typeof task>;
    try {
        response = await task;
    } finally {
        clearTimeout(stallTimer);
    }

    const {status, headers} = response.info();
    const {size} = await RNFetchBlob.fs.stat(path);

    // The native stat returns the size as a string, even though it is typed as a number
    if (isInvalidDownloadResponse({status, contentType: getContentTypeHeader(headers), size: Number(size), fileName})) {
        throw new Error('The download response is not the requested file');
    }
}

export default fetchFileToPath;
