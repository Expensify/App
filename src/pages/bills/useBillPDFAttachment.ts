/** Manages PDF selection, validation, and local file cleanup for CreateBillPage. */
import type AttachmentPickerProps from '@components/AttachmentPicker/types';

import useLocalize from '@hooks/useLocalize';

import {getErrorMessage} from '@libs/ErrorUtils';
import {getFileValidationErrorText} from '@libs/fileDownload/FileUtils';
import Log from '@libs/Log';
import ReceiptStorage from '@libs/ReceiptStorage';
import {isInDurableFolder} from '@libs/ReceiptStorage/durableFolder';
import revokeBlobURL from '@libs/revokeBlobURL';
import validateAttachmentFile from '@libs/validateAttachmentFile';

import CONST from '@src/CONST';
import type {FileObject} from '@src/types/utils/Attachment';

import type {ValueOf} from 'type-fest';

import {Str} from 'expensify-common';
import {useEffect, useRef, useState} from 'react';

type PendingPDFValidation = {
    requestID: number;
    file: FileObject;
};

type OpenPicker = Parameters<AttachmentPickerProps['children']>[0]['openPicker'];

function releaseAttachmentURI(uri: string | undefined) {
    if (!uri) {
        return;
    }
    if (!isInDurableFolder(uri)) {
        revokeBlobURL(uri);
        return;
    }
    ReceiptStorage.discard(uri).catch((error: unknown) => {
        Log.warn('[CreateBillPage] Could not delete an unused bill PDF copy', {error: getErrorMessage(error)});
    });
}

function useBillPDFAttachment() {
    const {translate} = useLocalize();
    const [attachment, setAttachment] = useState<FileObject | undefined>(undefined);
    const [attachmentError, setAttachmentError] = useState('');
    const [pendingPDFValidation, setPendingPDFValidation] = useState<PendingPDFValidation | undefined>(undefined);
    const [isPickingAttachment, setIsPickingAttachment] = useState(false);
    const [isValidatingAttachment, setIsValidatingAttachment] = useState(false);
    const attachmentRef = useRef<FileObject | undefined>(undefined);
    const pendingPDFValidationRef = useRef<PendingPDFValidation | undefined>(undefined);
    const selectionRequestIDRef = useRef(0);
    const isPickingAttachmentRef = useRef(false);
    const isValidatingAttachmentRef = useRef(false);
    const hasSubmittedRef = useRef(false);
    const isUnmountedRef = useRef(false);

    useEffect(() => {
        isUnmountedRef.current = false;
        return () => {
            isUnmountedRef.current = true;
            selectionRequestIDRef.current += 1;
            isPickingAttachmentRef.current = false;
            isValidatingAttachmentRef.current = false;
            releaseAttachmentURI(pendingPDFValidationRef.current?.file.uri);
            pendingPDFValidationRef.current = undefined;
            // After submit, leave the native durable copy on disk so the upload queue can send or retry it.
            if (hasSubmittedRef.current) {
                revokeBlobURL(attachmentRef.current?.uri);
            } else {
                releaseAttachmentURI(attachmentRef.current?.uri);
            }
        };
    }, []);

    const setAttachmentPicking = (isPicking: boolean) => {
        isPickingAttachmentRef.current = isPicking;
        if (!isUnmountedRef.current) {
            setIsPickingAttachment(isPicking);
        }
    };

    const setAttachmentValidationPending = (isPending: boolean) => {
        isValidatingAttachmentRef.current = isPending;
        if (!isUnmountedRef.current) {
            setIsValidatingAttachment(isPending);
        }
    };

    const setAttachmentValidationError = (error: ValueOf<typeof CONST.FILE_VALIDATION_ERRORS>) => {
        setAttachmentError(getFileValidationErrorText(translate, {error}, {isValidatingReceipt: true}).reason);
    };

    const clearPendingPDFValidation = (shouldReleaseFile: boolean) => {
        if (!pendingPDFValidationRef.current) {
            return;
        }
        if (shouldReleaseFile) {
            releaseAttachmentURI(pendingPDFValidationRef.current.file.uri);
        }
        pendingPDFValidationRef.current = undefined;
        setPendingPDFValidation(undefined);
    };

    const acceptValidatedPDF = (pendingPDF: PendingPDFValidation) => {
        if (pendingPDF.requestID !== selectionRequestIDRef.current || pendingPDFValidationRef.current?.requestID !== pendingPDF.requestID) {
            return;
        }
        clearPendingPDFValidation(false);
        setAttachmentValidationPending(false);
        if (attachmentRef.current?.uri !== pendingPDF.file.uri) {
            releaseAttachmentURI(attachmentRef.current?.uri);
        }
        attachmentRef.current = pendingPDF.file;
        setAttachment(pendingPDF.file);
        setAttachmentError('');
    };

    const rejectPendingPDF = (pendingPDF: PendingPDFValidation, error: ValueOf<typeof CONST.FILE_VALIDATION_ERRORS>) => {
        if (pendingPDF.requestID !== selectionRequestIDRef.current || pendingPDFValidationRef.current?.requestID !== pendingPDF.requestID) {
            return;
        }
        clearPendingPDFValidation(true);
        setAttachmentValidationPending(false);
        setAttachmentValidationError(error);
    };

    const attachPDF = async (files: FileObject[]) => {
        const pickedFile = files.at(0);
        if (!pickedFile) {
            return;
        }

        if (isUnmountedRef.current) {
            releaseAttachmentURI(pickedFile.uri);
            return;
        }

        const requestID = ++selectionRequestIDRef.current;
        clearPendingPDFValidation(true);

        if (!Str.isPDF(pickedFile.name ?? '')) {
            setAttachmentValidationPending(false);
            releaseAttachmentURI(pickedFile.uri);
            setAttachmentValidationError(CONST.FILE_VALIDATION_ERRORS.WRONG_FILE_TYPE);
            return;
        }

        setAttachmentValidationPending(true);
        let result: Awaited<ReturnType<typeof validateAttachmentFile>>;
        try {
            // Pass true for isValidatingReceipts so bill PDFs enforce the receipt size limits.
            result = await validateAttachmentFile(pickedFile, undefined, true);
        } catch (error) {
            Log.warn('[CreateBillPage] Failed to validate PDF attachment', {error: getErrorMessage(error)});
            releaseAttachmentURI(pickedFile.uri);
            if (requestID === selectionRequestIDRef.current) {
                setAttachmentValidationPending(false);
                setAttachmentValidationError(CONST.FILE_VALIDATION_ERRORS.FILE_INVALID);
            }
            return;
        }

        if (requestID !== selectionRequestIDRef.current) {
            // On web, validateAttachmentFile revokes pickedFile.uri and creates result.file.uri only when valid.
            releaseAttachmentURI(result.isValid ? result.file.uri : pickedFile.uri);
            return;
        }

        if (!result.isValid) {
            setAttachmentValidationPending(false);
            releaseAttachmentURI(pickedFile.uri);
            setAttachmentValidationError(result.error);
            return;
        }

        if (!result.file.uri) {
            setAttachmentValidationPending(false);
            setAttachmentValidationError(CONST.FILE_VALIDATION_ERRORS.FILE_INVALID);
            return;
        }

        const nextPendingPDF: PendingPDFValidation = {
            requestID,
            file: result.file,
        };
        pendingPDFValidationRef.current = nextPendingPDF;
        setPendingPDFValidation(nextPendingPDF);
    };

    const openPDFPicker = (openPicker: OpenPicker) => {
        if (isPickingAttachmentRef.current) {
            return;
        }
        // Native copies the selected document into durable storage after the picker closes and before onPicked runs.
        setAttachmentPicking(true);
        openPicker({
            onPicked: (files) => {
                setAttachmentPicking(false);
                attachPDF(files);
            },
            onCanceled: () => {
                setAttachmentPicking(false);
            },
            onClosed: () => {
                setAttachmentPicking(false);
            },
        });
    };

    const removeAttachment = () => {
        selectionRequestIDRef.current += 1;
        clearPendingPDFValidation(true);
        setAttachmentValidationPending(false);
        releaseAttachmentURI(attachmentRef.current?.uri);
        attachmentRef.current = undefined;
        setAttachment(undefined);
        setAttachmentError('');
    };

    const dismissAttachmentError = () => {
        setAttachmentError('');
    };

    const canSubmitAttachment = () => !isPickingAttachmentRef.current && !isValidatingAttachmentRef.current;

    const getIsPickingAttachment = () => isPickingAttachmentRef.current;

    const markAttachmentSubmitted = () => {
        hasSubmittedRef.current = true;
    };

    return {
        attachment,
        attachmentError,
        pendingPDFValidation,
        isAttachmentBusy: isPickingAttachment || isValidatingAttachment,
        canSubmitAttachment,
        getIsPickingAttachment,
        openPDFPicker,
        removeAttachment,
        dismissAttachmentError,
        acceptValidatedPDF,
        rejectPendingPDF,
        markAttachmentSubmitted,
    };
}

export default useBillPDFAttachment;
