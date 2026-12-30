import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {ShareTempFile, Transaction} from '@src/types/onyx';
import type {Receipt, ReceiptPage, ReceiptSource} from '@src/types/onyx/Transaction';

import type {OnyxEntry} from 'react-native-onyx';

import {Str} from 'expensify-common';
import findLast from 'lodash/findLast';

import {isReceiptError} from './ErrorUtils';
import {isLocalFile as isLocalFileUtils, splitExtensionFromFileName} from './fileDownload/FileUtils';
import ReceiptStorage from './ReceiptStorage';
import {hasReceipt, hasReceiptSource, isFetchingWaypointsFromServer} from './TransactionUtils';

type ThumbnailAndImageURI = {
    image?: ReceiptSource;
    thumbnail?: string;
    thumbnail320?: string;
    transaction?: OnyxEntry<Transaction>;
    isLocalFile?: boolean;
    isThumbnail?: boolean;
    filename?: string;
    fileExtension?: string;
    isEmptyReceipt?: boolean;
};

/**
 * Constructs a full receipt source URL from the given filename.
 *
 * @param filename - The filename of the receipt (e.g., "w_abcd1234.jpg")
 * @returns The full URL to the receipt resource
 */
function constructReceiptSourceFromFilename(filename: string): string {
    return `${CONFIG.EXPENSIFY.RECEIPTS_URL}${filename}`;
}

/** Returns the newest error of the transaction, only when it is a receipt error. */
function getLastReceiptError(transaction: OnyxEntry<Transaction>) {
    const lastError = findLast(transaction?.errors);
    return isReceiptError(lastError) ? lastError : undefined;
}

/**
 * Grab the appropriate receipt image and thumbnail URIs based on file type
 *
 * @param transaction
 * @param receiptPath
 * @param receiptFileName
 */
function getThumbnailAndImageURIs(transaction: OnyxEntry<Transaction>, receiptPath: ReceiptSource | null = null, receiptFileName: string | null = null): ThumbnailAndImageURI {
    const hasReceiptFile = !!transaction?.receipt?.source || !!transaction?.receipt?.filename;
    if (!hasReceipt(transaction) && !hasReceiptFile && !receiptPath && !receiptFileName) {
        return {isEmptyReceipt: true};
    }
    if (isFetchingWaypointsFromServer(transaction)) {
        return {isThumbnail: true, isLocalFile: true};
    }
    // If there're errors, we need to display them in preview. We can store many files in errors, but we just need to get the last one
    const errors = getLastReceiptError(transaction);
    // URI to image, i.e. blob:new.expensify.com/9ef3a018-4067-47c6-b29f-5f1bd35f213d or expensify.com/receipts/w_e616108497ef940b7210ec6beb5a462d01a878f4.jpg
    // When receipt.source is missing but filename exists (e.g. receipts added via email or billing), fall back to constructing the URL from the filename
    const receiptFilename = transaction?.receipt?.filename;
    const fallbackSource = !transaction?.receipt?.source && receiptFilename ? constructReceiptSourceFromFilename(receiptFilename) : undefined;
    const storedPath = errors?.source ?? transaction?.receipt?.source ?? fallbackSource ?? receiptPath ?? '';

    // resolve returns undefined for a require() asset id, which distance and per diem use as their receipt source.
    const path = ReceiptStorage.resolve(storedPath) ?? storedPath;
    // filename of uploaded image or last part of remote URI
    const filename = errors?.filename ?? receiptFilename ?? receiptFileName ?? '';
    const isReceiptImage = Str.isImage(filename);
    const hasEReceipt = !hasReceiptSource(transaction) && transaction?.hasEReceipt;
    const isReceiptPDF = Str.isPDF(filename);

    if (hasEReceipt) {
        return {image: ROUTES.ERECEIPT.getRoute(transaction.transactionID), transaction, filename};
    }

    // For local files, use the pre-generated thumbnail if available for fast preview
    if ((isReceiptImage || isReceiptPDF) && typeof path === 'string' && (path.startsWith('blob:') || path.startsWith('file:'))) {
        return {thumbnail: transaction?.receipt?.thumbnail, image: path, isLocalFile: true, filename};
    }

    if (isReceiptImage) {
        return {
            thumbnail: `${path}.1024.jpg`,
            thumbnail320: `${path}.320.jpg`,
            image: path,
            filename,
        };
    }

    if (isReceiptPDF && typeof path === 'string') {
        return {
            thumbnail: `${path.substring(0, path.length - 4)}.jpg.1024.jpg`,
            thumbnail320: `${path.substring(0, path.length - 4)}.jpg.320.jpg`,
            image: path,
            filename,
        };
    }

    const isLocalFile = isLocalFileUtils(path);
    const {fileExtension} = splitExtensionFromFileName(filename);
    return {isThumbnail: true, fileExtension: Object.values(CONST.IOU.FILE_TYPES).find((type) => type === fileExtension), image: path, isLocalFile, filename};
}

const shouldValidateFile = (file: ShareTempFile | undefined) => {
    return file?.mimeType === CONST.SHARE_FILE_MIMETYPE.HEIC || file?.mimeType === CONST.SHARE_FILE_MIMETYPE.HEIF || file?.mimeType === CONST.SHARE_FILE_MIMETYPE.IMG;
};

/**
 * Returns the photos of a receipt in page order. A one-photo receipt is its only page, and a receipt without a local
 * or remote path has none.
 */
function getReceiptPages(receipt: OnyxEntry<Receipt>): ReceiptPage[] {
    if (receipt?.pages?.length) {
        return receipt.pages;
    }
    if (typeof receipt?.source !== 'string' || !receipt.source) {
        return [];
    }
    return [
        {
            source: receipt.source,
            filename: receipt.filename ?? '',
            type: receipt.type ?? '',
        },
    ];
}

/**
 * Whether the confirmation page can offer to add another page to a draft receipt. Only a photo from the in-app camera
 * can grow, and only when it is the one receipt in the flow, since rapid fire turns every photo into its own expense.
 */
function canAddReceiptPage(receipt: OnyxEntry<Receipt>, draftReceiptCount: number): boolean {
    return !!receipt?.cameraMode && draftReceiptCount <= 1 && getReceiptPages(receipt).length < CONST.RECEIPT.MAX_PAGES;
}

export {getLastReceiptError, getThumbnailAndImageURIs, shouldValidateFile, constructReceiptSourceFromFilename, getReceiptPages, canAddReceiptPage};
export type {ThumbnailAndImageURI};
