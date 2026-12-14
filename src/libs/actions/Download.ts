import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import downloadAttachmentFile from '@libs/fileDownload/downloadAttachmentFile';
import {getAttachmentDownloadID} from '@libs/fileDownload/FileUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

/**
 * Set whether an attachment is being downloaded so that a spinner can be shown.
 */
function setDownload(sourceID: string, isDownloading: boolean): Promise<void | void[]> {
    return Onyx.merge(`${ONYXKEYS.COLLECTION.DOWNLOAD}${sourceID}`, {isDownloading});
}

function clearDownloads() {
    Onyx.setCollection(ONYXKEYS.COLLECTION.DOWNLOAD, {});
}

// The download of each attachment that is running now, so a second press from any screen joins it instead of starting another
const inFlightDownloads = new Map<string, Promise<void>>();

/**
 * Downloads an attachment, unless it is already downloading, in which case it returns that download. A chat attachment
 * is marked as downloading in Onyx until the download ends, so every button that can download it shows the same spinner.
 *
 * @returns a promise that resolves when the download ends, for callers that keep their own state for files outside chat
 */
function startAttachmentDownload(translate: LocalizedTranslate, url: string, fileName: string, shouldUnlink?: boolean, shouldOpenExternalLink?: boolean): Promise<void> {
    const downloadID = getAttachmentDownloadID(url);
    const inFlightKey = downloadID ?? url;
    const inFlightDownload = inFlightDownloads.get(inFlightKey);
    if (inFlightDownload) {
        return inFlightDownload;
    }
    if (downloadID) {
        setDownload(downloadID, true);
    }
    const download = downloadAttachmentFile(translate, url, fileName, shouldUnlink, shouldOpenExternalLink).finally(() => {
        inFlightDownloads.delete(inFlightKey);
        if (!downloadID) {
            return;
        }
        setDownload(downloadID, false);
    });
    inFlightDownloads.set(inFlightKey, download);
    return download;
}

export {setDownload, clearDownloads, startAttachmentDownload};
