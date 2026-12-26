import CONST from '@src/CONST';
import type {FileObject} from '@src/types/utils/Attachment';
import type {WebDataTransferItem} from '@src/types/utils/PlatformTypes';

import type {ValueOf} from 'type-fest';

import {getErrorMessage} from './ErrorUtils';
import canConvertDngToJpeg from './fileDownload/canConvertDngToJpeg';
import {
    appendExtensionFromMimeType,
    cleanFileName,
    hasHeicOrHeifExtension,
    isLabelledDng,
    isUnknownMimeType,
    isValidReceiptExtension,
    normalizeFileObject,
    splitExtensionFromFileName,
    validateImageForCorruption,
} from './fileDownload/FileUtils';
import hasDngFileHeader from './fileDownload/hasDngFileHeader';
import getMimeTypeFromFileHeader from './getMimeTypeFromFileHeader';
import Log from './Log';
import snapshotPickedFile from './snapshotPickedFile';

type ValidateAttachmentValidResult = {
    isValid: true;
    file: FileObject;
};

type ValidateAttachmentInvalidResult = {
    isValid: false;
    error: ValueOf<typeof CONST.FILE_VALIDATION_ERRORS>;
};

type ValidateAttachmentResult = ValidateAttachmentValidResult | ValidateAttachmentInvalidResult;

async function validateAttachmentFile(file: FileObject, item?: WebDataTransferItem, isValidatingReceipts = false): Promise<ValidateAttachmentResult> {
    if (!file.name || file.size == null) {
        return {isValid: false, error: CONST.FILE_VALIDATION_ERRORS.FILE_INVALID};
    }

    // Detect folders before receipt-specific extension and size checks so they retain the folder error.
    if (isDataTransferItemDirectory(item)) {
        return {isValid: false, error: CONST.FILE_VALIDATION_ERRORS.FOLDER_NOT_ALLOWED};
    }

    // The backend can't parse DNG (iPhone ProRAW / Android RAW), so on native it is flagged for conversion to JPEG (like
    // HEIC below), which covers paths that don't go through the pickers' own conversion, e.g. sharing into the app. Web
    // can't decode DNG, so it gets the invalid-file-type error there. This runs before the receipt extension check, which
    // would otherwise reject the DNG before it gets a chance to be converted.
    if (isLabelledDng(file)) {
        return {isValid: false, error: canConvertDngToJpeg ? CONST.FILE_VALIDATION_ERRORS.DNG_IMAGE : CONST.FILE_VALIDATION_ERRORS.WRONG_FILE_TYPE};
    }

    // Catches a DNG whose name and type don't give it away, e.g. renamed to `.jpg` or picked without an extension.
    if (await hasDngFileHeader(file)) {
        return {isValid: false, error: CONST.FILE_VALIDATION_ERRORS.WRONG_FILE_TYPE};
    }

    if (isValidatingReceipts && !isValidReceiptExtension(file)) {
        return {isValid: false, error: CONST.FILE_VALIDATION_ERRORS.WRONG_FILE_TYPE};
    }

    if (hasHeicOrHeifExtension(file)) {
        return {isValid: false, error: CONST.FILE_VALIDATION_ERRORS.HEIC_OR_HEIF_IMAGE};
    }

    if (file.size > CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE) {
        return {isValid: false, error: CONST.FILE_VALIDATION_ERRORS.FILE_TOO_LARGE};
    }

    if (isValidatingReceipts && file.size < CONST.API_ATTACHMENT_VALIDATIONS.MIN_SIZE) {
        return {isValid: false, error: CONST.FILE_VALIDATION_ERRORS.FILE_TOO_SMALL};
    }

    let fileObject = file;
    const fileConverted = file.getAsFile?.();
    if (fileConverted) {
        fileObject = fileConverted;
    }

    if (!fileObject) {
        return {isValid: false, error: CONST.FILE_VALIDATION_ERRORS.FILE_INVALID};
    }

    const normalizedFile = await normalizeFileObject(fileObject);
    // A File is checked after it is snapshotted below, so the decode reads the stable in-memory copy.
    if (!(normalizedFile instanceof File)) {
        try {
            await validateImageForCorruption(normalizedFile);
        } catch (error) {
            Log.warn('[validateAttachmentFile] Image failed to decode', {type: normalizedFile.type, size: normalizedFile.size, error: getErrorMessage(error)});
            return {isValid: false, error: CONST.FILE_VALIDATION_ERRORS.FILE_CORRUPTED};
        }
    }

    /**
     * Recovering a missing extension is done here so that it covers every upload flow (picker, drag and
     * drop, copy-paste, share). An attachment stored without an extension downloads as a file the OS
     * treats as a generic document, even when the bytes are a perfectly valid video or image.
     * Receipts are unaffected: `isValidReceiptExtension` already rejected names with no extension above.
     * When the MIME type is also unknown (the Android document picker reports `application/octet-stream`
     * for an extensionless file, and web reports `''`), the real type is detected from the file's first bytes.
     */
    const fileName = normalizedFile.name ?? '';
    let fileType = normalizedFile.type;
    if (fileName && isUnknownMimeType(fileType) && !splitExtensionFromFileName(fileName).fileExtension) {
        // Read from the pre-normalization object: on native it carries the uri, which normalizeFileObject drops.
        fileType = (await getMimeTypeFromFileHeader(fileObject)) ?? fileType;
    }
    const fileNameWithExtension = appendExtensionFromMimeType(fileName, fileType);

    if (normalizedFile instanceof File) {
        /**
         * Cleaning file name, done here so that it covers all cases:
         * upload, drag and drop, copy-paste
         */
        let updatedFile = normalizedFile;
        const cleanName = cleanFileName(fileNameWithExtension);
        // On web this snapshots the bytes into a memory-backed File so a later change to the OS file
        // can't invalidate the queued request (see snapshotPickedFile); on native it only cleans the name.
        try {
            updatedFile = await snapshotPickedFile(updatedFile, cleanName, fileType ?? updatedFile.type);
        } catch (error) {
            // The backing file was already modified or deleted since it was picked.
            Log.warn('[validateAttachmentFile] Could not read the picked file', {type: normalizedFile.type, size: normalizedFile.size, error: getErrorMessage(error)});
            return {isValid: false, error: CONST.FILE_VALIDATION_ERRORS.FILE_INVALID};
        }
        // Read the superseded URI from normalizedFile: snapshotPickedFile may return a fresh File that
        // doesn't carry the custom .uri property, so updatedFile.uri is not reliable for the previous URL.
        const previousUri = normalizedFile.uri;
        const inputSource = URL.createObjectURL(updatedFile);
        if (previousUri && previousUri !== inputSource && previousUri.startsWith('blob:')) {
            // Release the superseded object URL (e.g. the one AttachmentPicker assigned) so its Blob can be
            // garbage-collected; orphaned blob: URLs keep the full-size file resident until the document dies.
            URL.revokeObjectURL(previousUri);
        }
        updatedFile.uri = inputSource;

        try {
            const dimensions = await validateImageForCorruption(updatedFile);
            if (dimensions) {
                // Reuse this decode rather than loading the same image again to size its optimistic thumbnail.
                Object.assign(updatedFile, dimensions);
            }
        } catch (error) {
            Log.warn('[validateAttachmentFile] Image failed to decode', {type: updatedFile.type, size: updatedFile.size, error: getErrorMessage(error)});
            if (inputSource.startsWith('blob:')) {
                URL.revokeObjectURL(inputSource);
            }
            return {isValid: false, error: CONST.FILE_VALIDATION_ERRORS.FILE_CORRUPTED};
        }

        return {isValid: true, file: updatedFile};
    }

    if (fileNameWithExtension !== normalizedFile.name || fileType !== normalizedFile.type) {
        return {isValid: true, file: {...normalizedFile, name: fileNameWithExtension, type: fileType}};
    }

    return {isValid: true, file: normalizedFile};
}

function isDataTransferItemDirectory(item: WebDataTransferItem | undefined) {
    if (item?.kind === 'file' && 'webkitGetAsEntry' in item && item.webkitGetAsEntry()?.isDirectory) {
        return true;
    }

    return false;
}

export default validateAttachmentFile;
