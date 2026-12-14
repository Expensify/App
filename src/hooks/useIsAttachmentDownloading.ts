import {getAttachmentDownloadID} from '@libs/fileDownload/FileUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import useOnyx from './useOnyx';

/**
 * Whether a chat attachment is downloading, wherever the download was started. Only chat attachments keep this state in
 * Onyx, so any other file is never reported as downloading.
 */
function useIsAttachmentDownloading(url: string | undefined): boolean {
    const downloadID = getAttachmentDownloadID(url);
    const [download] = useOnyx(`${ONYXKEYS.COLLECTION.DOWNLOAD}${downloadID}`);
    return !!downloadID && !!download?.isDownloading;
}

export default useIsAttachmentDownloading;
