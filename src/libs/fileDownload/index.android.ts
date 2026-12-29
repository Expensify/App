import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import fileURIToPath from '@libs/fileURIToPath';
import getAPIAuthorizationHeader from '@libs/Network/getAPIAuthorizationHeader';
import {getAuthToken} from '@libs/Network/NetworkStore';

import CONST from '@src/CONST';

import RNFetchBlob from 'react-native-blob-util';
import RNFS from 'react-native-fs';

import type {FileDownload} from './types';

import fetchFileToPath from './fetchFileToPath';
import {
    appendTimeToFileName,
    getFileName,
    getMimeType,
    getMimeTypeFromUri,
    isInvalidDownloadResponse,
    readBlobAsBase64,
    showGeneralErrorAlert,
    showPermissionErrorAlert,
    showSuccessAlert,
    splitExtensionFromFileName,
} from './FileUtils';
import hasGalleryWritePermission from './hasGalleryWritePermission';
import saveLocalFileToGallery from './saveLocalFileToGallery';

/**
 * Handling the download
 */
async function handleDownload(
    translate: LocalizedTranslate,
    url: string,
    authorizationHeader: Record<string, string> | undefined,
    fileName?: string,
    successMessage?: string,
    shouldUnlink = true,
    appendTimestamp = true,
    shouldShowOpenButton = false,
): Promise<void> {
    // `fileName` can be an empty string, so fall back to `FileUtils.getFileName(url)`
    const resolvedFileName = fileName || getFileName(url);
    const attachmentName = appendTimestamp ? appendTimeToFileName(resolvedFileName) : resolvedFileName;

    const mimeType = getMimeTypeFromUri(attachmentName) ?? getMimeType(splitExtensionFromFileName(attachmentName).fileExtension);
    const isLocalFile = url.startsWith('file://');

    // copyToMediaStore and fs.unlink take a bare POSIX path, not a file:// URI.
    const attachmentPath = isLocalFile ? fileURIToPath(url) : `${RNFetchBlob.fs.dirs.CacheDir}/${attachmentName}`;

    try {
        if (!isLocalFile) {
            // Fetched without the system download manager, which retries failures for minutes and hides the status and headers
            await fetchFileToPath(url, attachmentPath, attachmentName, authorizationHeader);
        }

        const savedFileURI = await saveLocalFileToGallery(isLocalFile ? url : attachmentPath, attachmentName, mimeType);
        if (isLocalFile && shouldUnlink) {
            RNFetchBlob.fs.unlink(attachmentPath).catch(() => {});
        }
        // Nothing to do when no installed app can open this type: the file is saved either way.
        const openSavedFile =
            shouldShowOpenButton && savedFileURI
                ? () => {
                      RNFetchBlob.open.file(savedFileURI, {mime: mimeType}).catch(() => {});
                  }
                : undefined;
        showSuccessAlert(translate, successMessage, openSavedFile);
    } catch {
        showGeneralErrorAlert(translate);
    } finally {
        // A fetched attachment is only a temporary copy, the saved file lives in the Media Store
        if (!isLocalFile) {
            RNFetchBlob.fs.unlink(attachmentPath).catch(() => {});
        }
    }
}

const postDownloadFile = (
    translate: LocalizedTranslate,
    url: string,
    authorizationHeader: Record<string, string> | undefined,
    fileName?: string,
    formData?: FormData,
    onDownloadFailed?: () => void,
    appendTimestamp = true,
): Promise<void> => {
    const fetchOptions: RequestInit = {
        method: 'POST',
        body: formData,
        headers: authorizationHeader,
    };

    return fetch(url, fetchOptions)
        .then((response) =>
            response.blob().then((blob) => {
                if (isInvalidDownloadResponse({status: response.status, contentType: response.headers.get('content-type'), size: blob.size, fileName})) {
                    throw new Error('The download response is not the requested file');
                }
                return readBlobAsBase64(blob);
            }),
        )
        .then((fileData) => {
            const resolvedFileName = fileName ?? 'Expensify';
            const finalFileName = appendTimestamp ? appendTimeToFileName(resolvedFileName) : resolvedFileName;
            const downloadPath = `${RNFS.DownloadDirectoryPath}/${finalFileName}`;
            return RNFS.writeFile(downloadPath, fileData, 'base64').then(() => downloadPath);
        })
        .then((downloadPath) => saveLocalFileToGallery(downloadPath, getFileName(downloadPath)).then(() => downloadPath))
        .then((downloadPath) => {
            RNFetchBlob.fs.unlink(downloadPath);
            showSuccessAlert(translate);
        })
        .catch(() => {
            if (!onDownloadFailed) {
                showGeneralErrorAlert(translate);
            }
            onDownloadFailed?.();
        });
};

/**
 * Runs the download only when the app may write to the Downloads directory
 */
const downloadWithGalleryWritePermission = (translate: LocalizedTranslate, download: () => Promise<void>): Promise<void> =>
    new Promise((resolve) => {
        hasGalleryWritePermission()
            .then((hasPermission) => {
                if (hasPermission) {
                    return download();
                }
                showPermissionErrorAlert(translate);
            })
            .catch(() => {
                showPermissionErrorAlert(translate);
            })
            .finally(() => resolve());
    });

/**
 * Checks permission and downloads the file for Android
 */
const fileDownload: FileDownload = (translate, url, fileName, successMessage, _, formData, requestType, onDownloadFailed, shouldUnlink, appendTimestamp = true) => {
    // Read before the permission prompt, so the header carries the same authToken the caller put in formData
    const authorizationHeader = getAPIAuthorizationHeader(url, getAuthToken());
    return downloadWithGalleryWritePermission(translate, () => {
        if (requestType === CONST.NETWORK.METHOD.POST) {
            return postDownloadFile(translate, url, authorizationHeader, fileName, formData, onDownloadFailed, appendTimestamp);
        }
        return handleDownload(translate, url, authorizationHeader, fileName, successMessage, shouldUnlink, appendTimestamp);
    });
};

/**
 * Downloads an attachment and offers to open the saved file
 */
const downloadAndOfferToOpen = (translate: LocalizedTranslate, url: string, fileName: string, shouldUnlink?: boolean): Promise<void> => {
    const authorizationHeader = getAPIAuthorizationHeader(url, getAuthToken());
    return downloadWithGalleryWritePermission(translate, () => handleDownload(translate, url, authorizationHeader, fileName, undefined, shouldUnlink, true, true));
};

export default fileDownload;
export {downloadAndOfferToOpen};
