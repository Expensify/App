import * as ApiUtils from '@libs/ApiUtils';
import Growl from '@libs/Growl';
import getAPIAuthorizationHeader from '@libs/Network/getAPIAuthorizationHeader';
import {getAuthToken} from '@libs/Network/NetworkStore';
import openExternalLink from '@libs/openExternalLink';
import tryResolveUrlFromApiRoot from '@libs/tryResolveUrlFromApiRoot';

import CONST from '@src/CONST';

import type {FileDownload} from './types';

import createDownloadLink from './createDownloadLink';
import {appendTimeToFileName, getFileName, isInvalidDownloadResponse} from './FileUtils';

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
    onDownloadFailed?: () => void,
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

    const authorizationHeader = getAPIAuthorizationHeader(url, getAuthToken());
    const fetchOptions: RequestInit = {
        method: requestType,
        body: formData,
        credentials: 'same-origin',
        headers: authorizationHeader,
    };

    const resolvedFileName = fileName ?? getFileName(url);

    const showGeneralError = () => Growl.error({bodyText: translate('fileDownload.generalError.message')});
    const reportDownloadFailure = (showFailure: () => void = showGeneralError) => {
        if (onDownloadFailed) {
            onDownloadFailed();
            return;
        }
        showFailure();
    };

    let response: Response;
    try {
        response = await fetch(url, fetchOptions);
    } catch {
        // A rejected fetch may be a CORS block of a file the browser can still open, so it is opened in a new tab.
        // A new tab can't send the authorization header, so it would fail the same way
        reportDownloadFailure(authorizationHeader ? showGeneralError : () => openExternalLink(url));
        return;
    }

    // The headers already show most failures, so the body is not waited for in that case
    if (isInvalidDownloadResponse({status: response.status, contentType: response.headers.get('content-type'), fileName: resolvedFileName})) {
        reportDownloadFailure();
        return;
    }

    let blob: Blob;
    try {
        blob = await response.blob();
    } catch {
        reportDownloadFailure();
        return;
    }

    if (blob.size === 0) {
        reportDownloadFailure();
        return;
    }

    try {
        const href = URL.createObjectURL(new Blob([blob]));
        const completeFileName = appendTimestamp ? appendTimeToFileName(resolvedFileName) : resolvedFileName;
        createDownloadLink(href, completeFileName);
    } catch {
        reportDownloadFailure();
    }
};

export default fetchFileDownload;
