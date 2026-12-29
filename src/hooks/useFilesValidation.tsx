import {useFullScreenLoaderActions} from '@components/FullScreenLoaderContext';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import PDFThumbnail, {PDFBatchValidation} from '@components/PDFThumbnail';
import Text from '@components/Text';
import TextLink from '@components/TextLink';

import {getFileResolution, getFileValidationErrorText, hasHeicOrHeifExtension, resizeImageIfNeeded, splitExtensionFromFileName} from '@libs/fileDownload/FileUtils';
import type {FileValidationError} from '@libs/fileDownload/FileUtils';
import convertHeicImage from '@libs/fileDownload/heicConverter';
import Log from '@libs/Log';
import ReceiptStorage from '@libs/ReceiptStorage';
import adoptDerivedFile from '@libs/ReceiptStorage/adoptDerivedFile';
import {isInDurableFolder} from '@libs/ReceiptStorage/durableFolder';
import revokeBlobURL from '@libs/revokeBlobURL';
import validateAttachmentFile from '@libs/validateAttachmentFile';

import CONST from '@src/CONST';
import type {FileObject} from '@src/types/utils/Attachment';
import type {WebDataTransferItem} from '@src/types/utils/PlatformTypes';

import {Str} from 'expensify-common';
import React, {useEffect, useRef, useState} from 'react';

import useConfirmModal from './useConfirmModal';
import useLocalize from './useLocalize';
import useThemeStyles from './useThemeStyles';

const DEFAULT_IS_VALIDATING_RECEIPTS = true;
const MIN_LOADER_VISIBLE_DURATION_MS = 200;

type ValidationOptions = {
    isValidatingReceipts?: boolean;
};

type ValidationState = {
    isValidatingReceipts: boolean;
    isValidatingMultipleFiles: boolean;
};

const sortFilesByOriginalOrder = (files: FileObject[], orderMap: Map<string, number>) => {
    return files.sort((a, b) => (orderMap.get(a.uri ?? '') ?? 0) - (orderMap.get(b.uri ?? '') ?? 0));
};

const isImageFile = (file: FileObject) => !!hasHeicOrHeifExtension(file) || Str.isImage(file.name ?? '');

function discardRejectedReceiptFile(file: FileObject | undefined) {
    if (!file?.uri) {
        return;
    }
    if (!isInDurableFolder(file.uri)) {
        revokeBlobURL(file.uri);
        return;
    }
    ReceiptStorage.discard(file.uri).catch((error: unknown) => {
        Log.warn('[useFilesValidation] could not delete a rejected receipt file', {error: error instanceof Error ? error.message : String(error)});
    });
}

function useFilesValidation(onFilesValidated: (files: FileObject[], dataTransferItems: WebDataTransferItem[]) => void | Promise<void>) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {showConfirmModal} = useConfirmModal();

    const [isValidatingFiles, setIsValidatingFiles] = useState(false);

    const [pdfFilesToRender, setPdfFilesToRender] = useState<FileObject[]>([]);
    // Index of the PDF currently being validated — thumbnails are rendered one at a time (see
    // PDFValidationComponent below), and this advances to the next PDF when the current one settles.
    const [validatedPDFCount, setValidatedPDFCount] = useState(0);
    const {setIsLoaderVisible} = useFullScreenLoaderActions();

    const validatedPDFs = useRef<FileObject[]>([]);
    const validFiles = useRef<FileObject[]>([]);
    const filesToValidate = useRef<FileObject[]>([]);
    const dataTransferItemList = useRef<WebDataTransferItem[]>([]);
    const collectedErrors = useRef<FileValidationError[]>([]);
    const originalFileOrder = useRef<Map<string, number>>(new Map());
    const pendingAfterHide = useRef<() => void>(() => {});
    const loaderTimeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);
    const validFilesToUploadRef = useRef<FileObject[]>([]);
    const currentValidationState = useRef<ValidationState>({
        isValidatingReceipts: false,
        isValidatingMultipleFiles: false,
    });
    const isMountedRef = useRef(true);

    const updateFileOrderMapping = (oldFile: FileObject | undefined, newFile: FileObject) => {
        const originalIndex = originalFileOrder.current.get(oldFile?.uri ?? '');
        if (originalIndex !== undefined) {
            originalFileOrder.current.set(newFile.uri ?? '', originalIndex);
        }
    };

    const deduplicateErrors = (errors: FileValidationError[]) => {
        const uniqueErrors = new Set<string>();
        return errors.filter((error) => {
            const key = `${error.error}-${error.fileType ?? ''}`;
            if (uniqueErrors.has(key)) {
                return false;
            }
            uniqueErrors.add(key);
            return true;
        });
    };

    useEffect(() => {
        return () => {
            isMountedRef.current = false;
            if (!loaderTimeoutRef.current) {
                return;
            }
            clearTimeout(loaderTimeoutRef.current);
            loaderTimeoutRef.current = undefined;
        };
    }, []);

    const reset = () => {
        setIsValidatingFiles(false);
        setPdfFilesToRender([]);
        setValidatedPDFCount(0);
        setIsLoaderVisible(false);
        validatedPDFs.current = [];
        validFiles.current = [];
        filesToValidate.current = [];
        dataTransferItemList.current = [];
        collectedErrors.current = [];
        originalFileOrder.current.clear();
        validFilesToUploadRef.current = [];
        currentValidationState.current = {
            isValidatingReceipts: false,
            isValidatingMultipleFiles: false,
        };
    };

    const runPendingAfterHide = () => {
        const action = pendingAfterHide.current;
        pendingAfterHide.current = () => {};
        action();
    };

    const getModalPrompt = (error: FileValidationError | null) => {
        if (!error) {
            return '';
        }
        const fileValidationErrorText = getFileValidationErrorText(translate, error, {
            isValidatingReceipt: currentValidationState.current.isValidatingReceipts,
        });
        const prompt = fileValidationErrorText.reason;
        if (error.error === CONST.FILE_VALIDATION_ERRORS.WRONG_FILE_TYPE) {
            return (
                <Text>
                    {prompt}
                    <TextLink
                        sentryLabel={CONST.SENTRY_LABEL.FILES_VALIDATION.SUPPORTED_FILES_LINK}
                        href={CONST.BULK_UPLOAD_HELP_URL}
                    >
                        {' '}
                        {translate('attachmentPicker.learnMoreAboutSupportedFiles')}
                    </TextLink>
                </Text>
            );
        }
        return prompt;
    };

    const showErrorModal = async (error: FileValidationError, currentIndex: number, allErrors: FileValidationError[]) => {
        const fileValidationErrorText = getFileValidationErrorText(translate, error, {
            isValidatingReceipt: currentValidationState.current.isValidatingReceipts,
        });

        Log.info('[useFilesValidation] File validation error shown', true, {
            error: error.error,
            isValidatingReceipts: currentValidationState.current.isValidatingReceipts,
            isValidatingMultipleFiles: currentValidationState.current.isValidatingMultipleFiles,
            maxFileSize: CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE,
        });

        const result = await showConfirmModal({
            title: fileValidationErrorText.title,
            prompt: getModalPrompt(error),
            confirmText: translate(currentValidationState.current.isValidatingMultipleFiles ? 'common.continue' : 'common.close'),
            cancelText: translate('common.cancel'),
            shouldShowCancelButton: currentValidationState.current.isValidatingMultipleFiles,
        });

        if (!isMountedRef.current) {
            return;
        }

        // User cancelled
        if (result.action !== ModalActions.CONFIRM) {
            for (const file of validFilesToUploadRef.current) {
                discardRejectedReceiptFile(file);
            }
            for (const file of filesToValidate.current) {
                discardRejectedReceiptFile(file);
            }
            pendingAfterHide.current = reset;
            runPendingAfterHide();
            return;
        }

        // Handle MAX_FILE_LIMIT_EXCEEDED separately
        if (error.error === CONST.FILE_VALIDATION_ERRORS.MAX_FILE_LIMIT_EXCEEDED) {
            // showErrorModal and validateAndResizeFiles call each other (mutual recursion), so one of the two
            // will always be referenced before its `const` declaration — safe since neither runs until later.
            // eslint-disable-next-line @typescript-eslint/no-use-before-define
            validateAndResizeFiles(filesToValidate.current, dataTransferItemList.current, currentValidationState.current);
            return;
        }

        // Show next error if available
        if (currentIndex < allErrors.length - 1) {
            const nextIndex = currentIndex + 1;
            const nextError = allErrors.at(nextIndex);
            if (nextError) {
                if (currentValidationState.current.isValidatingMultipleFiles && currentIndex === allErrors.length - 2 && validFilesToUploadRef.current.length === 0) {
                    currentValidationState.current.isValidatingMultipleFiles = false;
                }
                showErrorModal(nextError, nextIndex, allErrors);
                return;
            }
        }

        // No more errors, proceed with valid files
        const sortedFiles = sortFilesByOriginalOrder(validFilesToUploadRef.current, originalFileOrder.current);
        const proceedWithValidFiles = () => {
            if (sortedFiles.length !== 0) {
                onFilesValidated(sortedFiles, dataTransferItemList.current);
            }
            reset();
        };

        // If we're validating attachments we need to wait for the error modal close
        // transition to finish before opening the attachment modal
        if (currentValidationState.current.isValidatingReceipts === false) {
            pendingAfterHide.current = proceedWithValidFiles;
            runPendingAfterHide();
            return;
        }

        proceedWithValidFiles();
    };

    const checkIfAllValidatedAndProceed = () => {
        if (!isMountedRef.current) {
            return;
        }

        if (!validatedPDFs.current || !validFiles.current) {
            return;
        }

        if (validatedPDFs.current.length !== pdfFilesToRender.length) {
            return;
        }

        if (validFiles.current.length > 0) {
            validFilesToUploadRef.current = validFiles.current;
        }

        if (collectedErrors.current.length > 0) {
            const uniqueErrors = deduplicateErrors(collectedErrors.current);
            const firstError = uniqueErrors.at(0);
            if (firstError) {
                showErrorModal(firstError, 0, uniqueErrors);
            }
        } else if (validFiles.current.length > 0) {
            const sortedFiles = sortFilesByOriginalOrder(validFiles.current, originalFileOrder.current);
            onFilesValidated(sortedFiles, dataTransferItemList.current);
            reset();
        }
    };

    const validateAndResizeFiles = async (files: FileObject[], items: WebDataTransferItem[], validationState: ValidationState) => {
        if (files.length === 0) {
            return;
        }

        let loaderStartTime: number | undefined;
        const showLoader = () => {
            if (loaderStartTime === undefined) {
                loaderStartTime = Date.now();
            }
            setIsLoaderVisible(true);
        };

        // Reset collected errors for new validation
        collectedErrors.current = [];

        for (const [index, file] of files.entries()) {
            originalFileOrder.current.set(file.uri ?? '', index);
        }

        const pdfsToLoad: FileObject[] = [];
        const validNonPdfFiles: FileObject[] = [];

        const filesToResize: FileObject[] = [];
        const filesToConvert: FileObject[] = [];
        // Validate sequentially so only one image is decoded and held in memory at a time. Validating the
        // whole batch with Promise.all multiplies peak memory by the number of selected files (each pass
        // decodes the full-resolution image), which can kill the WebContent process on memory-constrained
        // mobile Safari when 3+ photos are selected — the tab reloads and the attachments are lost.
        for (const [index, file] of files.entries()) {
            // eslint-disable-next-line no-await-in-loop
            const result = await validateAttachmentFile(file, items.at(index), validationState.isValidatingReceipts);

            if (result.isValid) {
                if (Str.isPDF(result.file.name ?? '')) {
                    pdfsToLoad.push(result.file);
                } else {
                    validNonPdfFiles.push(result.file);
                }
                continue;
            }

            if (result.error === CONST.FILE_VALIDATION_ERRORS.FILE_TOO_LARGE && isImageFile(file)) {
                filesToResize.push(file);
                continue;
            }

            // HEIC and (on native) DNG are converted to JPEG before upload, see validateAttachmentFile
            if (result.error === CONST.FILE_VALIDATION_ERRORS.HEIC_OR_HEIF_IMAGE || result.error === CONST.FILE_VALIDATION_ERRORS.DNG_IMAGE) {
                filesToConvert.push(file);
                continue;
            }

            discardRejectedReceiptFile(file);
            const errorData = {
                error: result.error,
                isValidatingMultipleFiles: validationState.isValidatingMultipleFiles,
                fileType: result.error === CONST.FILE_VALIDATION_ERRORS.WRONG_FILE_TYPE ? splitExtensionFromFileName(file.name ?? '').fileExtension : undefined,
            } satisfies FileValidationError;
            collectedErrors.current.push(errorData);
        }

        if (filesToConvert.length > 0) {
            showLoader();

            const convertedFilesToResize: FileObject[] = [];
            const convertedFiles: FileObject[] = [];

            for (const file of filesToConvert) {
                // Convert sequentially to avoid the native memory pressure caused by processing multiple HEIC/DNG images in parallel.
                // eslint-disable-next-line no-await-in-loop
                const convertedFile = await new Promise<FileObject | undefined>((resolve) => {
                    convertHeicImage(file, {
                        onSuccess: resolve,
                        onError: () => {
                            Log.warn('Image conversion to JPEG failed, blocking file', {fileName: file.name});
                            discardRejectedReceiptFile(file);
                            collectedErrors.current.push({
                                error: CONST.FILE_VALIDATION_ERRORS.IMAGE_CONVERSION_FAILED,
                                isValidatingMultipleFiles: validationState.isValidatingMultipleFiles,
                            });
                            resolve(undefined);
                        },
                    });
                });

                if (!convertedFile) {
                    continue;
                }

                if (!validationState.isValidatingReceipts && convertedFile.size && convertedFile.size > CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE) {
                    discardRejectedReceiptFile(file);
                    discardRejectedReceiptFile(convertedFile);
                    collectedErrors.current.push({
                        error: CONST.FILE_VALIDATION_ERRORS.FILE_TOO_LARGE,
                        isValidatingMultipleFiles: validationState.isValidatingMultipleFiles,
                    });
                    continue;
                }

                // Adopt before resizing, so the resize reads the kept file and adopting its output can delete that file.
                // eslint-disable-next-line no-await-in-loop -- one file at a time, like the conversion above
                const keptFile = await adoptDerivedFile(file, convertedFile, 'convert');
                updateFileOrderMapping(file, keptFile);

                if (validationState.isValidatingReceipts && keptFile.size && keptFile.size > CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE) {
                    convertedFilesToResize.push(keptFile);
                    continue;
                }

                convertedFiles.push(keptFile);
            }

            filesToResize.push(...convertedFilesToResize);
            validNonPdfFiles.push(...convertedFiles);
        }

        if (filesToResize.length > 0) {
            showLoader();

            const toResizeResults = await Promise.allSettled(
                filesToResize.map((file) => resizeImageIfNeeded(file, CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE).then((resizedFile) => adoptDerivedFile(file, resizedFile, 'resize'))),
            );

            for (const [index, result] of toResizeResults.entries()) {
                if (result.status === 'fulfilled') {
                    const value = result.value;
                    validNonPdfFiles.push(value);
                    updateFileOrderMapping(filesToResize.at(index), value);
                } else {
                    discardRejectedReceiptFile(filesToResize.at(index));
                    const errorMessage = result.reason instanceof Error ? result.reason.message : undefined;
                    if (errorMessage === CONST.FILE_VALIDATION_ERRORS.IMAGE_DIMENSIONS_TOO_LARGE) {
                        collectedErrors.current.push({
                            error: CONST.FILE_VALIDATION_ERRORS.IMAGE_DIMENSIONS_TOO_LARGE,
                            isValidatingMultipleFiles: validationState.isValidatingMultipleFiles,
                        });
                    } else {
                        collectedErrors.current.push({
                            error: CONST.FILE_VALIDATION_ERRORS.FILE_CORRUPTED,
                            isValidatingMultipleFiles: validationState.isValidatingMultipleFiles,
                        });
                    }
                }
            }
        }

        // Use the final file's dimensions so optimistic thumbnails keep their aspect ratio when their URL changes.
        for (const file of validNonPdfFiles) {
            if (!isImageFile(file)) {
                continue;
            }

            // eslint-disable-next-line no-await-in-loop -- Decode one image at a time to limit memory use on mobile browsers.
            const resolution = await getFileResolution(file);
            if (resolution && Number.isFinite(resolution.width) && Number.isFinite(resolution.height) && resolution.width > 0 && resolution.height > 0) {
                Object.assign(file, resolution);
            }
        }

        const handleNext = () => {
            if (!isMountedRef.current) {
                return;
            }

            if (pdfsToLoad.length) {
                validFiles.current = validNonPdfFiles;
                setValidatedPDFCount(0);
                setPdfFilesToRender(pdfsToLoad);
                return;
            }

            if (validNonPdfFiles.length > 0) {
                validFilesToUploadRef.current = validNonPdfFiles;
            }

            if (collectedErrors.current.length > 0) {
                const uniqueErrors = deduplicateErrors(collectedErrors.current);
                const firstError = uniqueErrors.at(0);
                if (firstError) {
                    showErrorModal(firstError, 0, uniqueErrors);
                }
            } else if (validNonPdfFiles.length > 0) {
                const sortedFiles = sortFilesByOriginalOrder(validNonPdfFiles, originalFileOrder.current);
                onFilesValidated(sortedFiles, dataTransferItemList.current);
                reset();
            }
        };

        const hideLoaderAndHandleNext = () => {
            setIsLoaderVisible(false);
            handleNext();
        };

        const extendLoaderIfNeeded = () => {
            if (loaderStartTime === undefined) {
                hideLoaderAndHandleNext();
                return;
            }

            const elapsedTime = Date.now() - loaderStartTime;
            const shouldDelayHide = collectedErrors.current.length > 0 && elapsedTime < MIN_LOADER_VISIBLE_DURATION_MS;

            if (!shouldDelayHide) {
                hideLoaderAndHandleNext();
                return;
            }

            loaderTimeoutRef.current = setTimeout(() => {
                hideLoaderAndHandleNext();
            }, MIN_LOADER_VISIBLE_DURATION_MS - elapsedTime);
        };

        extendLoaderIfNeeded();
    };

    const validateFiles = (files: FileObject[], items?: WebDataTransferItem[], validationOptions?: ValidationOptions) => {
        if (isValidatingFiles) {
            Log.warn('Files are already being validated. Please wait for the current validation to complete before calling `validateFiles` again.');
            return;
        }

        setIsValidatingFiles(true);

        const validationState: ValidationState = {
            isValidatingReceipts: validationOptions?.isValidatingReceipts ?? DEFAULT_IS_VALIDATING_RECEIPTS,
            isValidatingMultipleFiles: files.length > 1,
        };
        currentValidationState.current = validationState;

        if (files.length > CONST.API_ATTACHMENT_VALIDATIONS.MAX_FILE_LIMIT) {
            filesToValidate.current = files.slice(0, CONST.API_ATTACHMENT_VALIDATIONS.MAX_FILE_LIMIT);
            for (const excessFile of files.slice(CONST.API_ATTACHMENT_VALIDATIONS.MAX_FILE_LIMIT)) {
                discardRejectedReceiptFile(excessFile);
            }
            if (items) {
                dataTransferItemList.current = items.slice(0, CONST.API_ATTACHMENT_VALIDATIONS.MAX_FILE_LIMIT);
            }
            const error = {
                error: CONST.FILE_VALIDATION_ERRORS.MAX_FILE_LIMIT_EXCEEDED,
                isValidatingMultipleFiles: validationState.isValidatingMultipleFiles,
            };
            showErrorModal(error, 0, [error]);
        } else {
            validateAndResizeFiles(files, items ?? [], validationState);
        }
    };

    // Keep only one document open at a time to limit peak memory on mobile Safari.
    const pdfFileToValidate = pdfFilesToRender.at(validatedPDFCount);
    const Validator = pdfFilesToRender.length > 1 ? PDFBatchValidation : PDFThumbnail;
    const PDFValidationComponent = pdfFileToValidate ? (
        <Validator
            style={styles.invisiblePDF}
            previewSourceURL={pdfFileToValidate.uri ?? ''}
            onLoadSuccess={() => {
                validatedPDFs.current.push(pdfFileToValidate);
                validFiles.current.push(pdfFileToValidate);
                setValidatedPDFCount((count) => count + 1);
                checkIfAllValidatedAndProceed();
            }}
            onPassword={() => {
                validatedPDFs.current.push(pdfFileToValidate);
                if (currentValidationState.current.isValidatingReceipts === true) {
                    discardRejectedReceiptFile(pdfFileToValidate);
                    collectedErrors.current.push({error: CONST.FILE_VALIDATION_ERRORS.PROTECTED_FILE});
                } else {
                    validFiles.current.push(pdfFileToValidate);
                }
                setValidatedPDFCount((count) => count + 1);
                checkIfAllValidatedAndProceed();
            }}
            onLoadError={() => {
                validatedPDFs.current.push(pdfFileToValidate);
                discardRejectedReceiptFile(pdfFileToValidate);
                collectedErrors.current.push({error: CONST.FILE_VALIDATION_ERRORS.FILE_CORRUPTED});
                setValidatedPDFCount((count) => count + 1);
                checkIfAllValidatedAndProceed();
            }}
        />
    ) : undefined;

    return {
        PDFValidationComponent,
        validateFiles,
    };
}

export default useFilesValidation;
