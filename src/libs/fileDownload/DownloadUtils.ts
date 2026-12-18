import * as ApiUtils from '@libs/ApiUtils';
import openExternalLink from '@libs/openExternalLink';
import tryResolveUrlFromApiRoot from '@libs/tryResolveUrlFromApiRoot';

import CONST from '@src/CONST';

import type {FileDownload} from './types';

import createDownloadLink from './createDownloadLink';
import {appendTimeToFileName, FileDownloadError, getDownloadErrorMetadata, getFileDownloadErrorMetadata, getFileName, isErrorResponseForFileDownload} from './FileUtils';

/**
 * The function downloads an attachment on web platforms.
 */
const fetchFileDownload: FileDownload = async (
    translate,
    url,
    fileName,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    successMessage = '',
    shouldOpenExternalLink = false,
    formData = undefined,
    requestType = 'get',
    onDownloadFailed = undefined,
    // `shouldUnlink` is part of the cross-platform FileDownload signature but has no meaning on web, so it is intentionally unused here.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    shouldUnlink = false,
    appendTimestamp = true,
) => {
    const resolvedUrl = tryResolveUrlFromApiRoot(url);

    const isApiUrl = resolvedUrl.startsWith(ApiUtils.getApiRoot());
    const isAttachmentUrl = CONST.ATTACHMENT_LOCAL_URL_PREFIX.some((prefix) => resolvedUrl.startsWith(prefix));
    const isSageUrl = url === CONST.EXPENSIFY_PACKAGE_FOR_SAGE_INTACCT;
    if (
        // We have two file download cases that we should allow: 1. downloading attachments 2. downloading Expensify package for Sage Intacct
        shouldOpenExternalLink ||
        (!isApiUrl && !isAttachmentUrl && !isSageUrl)
    ) {
        // Different origin URLs might pose a CORS issue during direct downloads.
        // Opening in a new tab avoids this limitation, letting the browser handle the download.
        openExternalLink(url);
        return;
    }

    const fetchOptions: RequestInit = {
        method: requestType,
        body: formData,
        credentials: 'same-origin',
    };

    try {
        const response = await fetch(url, fetchOptions);
        const contentType = response.headers.get('content-type');
        if (isErrorResponseForFileDownload(contentType, fileName)) {
            const body: unknown = await response.json().catch(() => undefined);
            throw new FileDownloadError(getFileDownloadErrorMetadata(response, body));
        }
        const blob = await response.blob();

        // Create blob link to download
        const href = URL.createObjectURL(new Blob([blob]));
        const resolvedFileName = fileName ?? getFileName(url);
        const completeFileName = appendTimestamp ? appendTimeToFileName(resolvedFileName) : resolvedFileName;
        createDownloadLink(href, completeFileName);
    } catch (error) {
        if (onDownloadFailed) {
            onDownloadFailed(getDownloadErrorMetadata(error));
        } else {
            // file could not be downloaded, open sourceURL in new tab
            openExternalLink(url);
        }
    }
};

export default fetchFileDownload;
