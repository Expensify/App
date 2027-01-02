import type {FileDownload, FileDownloadAPIError} from './types';

import fetchFileDownload from './DownloadUtils';

/**
 * The function downloads an attachment on web platforms.
 */
const fileDownload: FileDownload = (
    translate,
    url,
    fileName,
    successMessage = '',
    shouldOpenExternalLink = false,
    formData = undefined,
    requestType = 'get',
    onDownloadFailed?: (apiError?: FileDownloadAPIError) => void,
    shouldUnlink = false,
    appendTimestamp = true,
) => fetchFileDownload(translate, url, fileName, successMessage, shouldOpenExternalLink, formData, requestType, onDownloadFailed, shouldUnlink, appendTimestamp);

export default fileDownload;
