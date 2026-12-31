import {act, renderHook, waitFor} from '@testing-library/react-native';

import type * as PDFThumbnailModule from '@components/PDFThumbnail';
import type PDFThumbnailProps from '@components/PDFThumbnail/types';

import useFilesValidation from '@hooks/useFilesValidation';

import type * as FileUtilsModule from '@libs/fileDownload/FileUtils';
import {getFileResolution, resizeImageIfNeeded} from '@libs/fileDownload/FileUtils';
import convertHeicImage from '@libs/fileDownload/heicConverter';
import Log from '@libs/Log';
import adoptDerivedFile from '@libs/ReceiptStorage/adoptDerivedFile';
import validateAttachmentFile from '@libs/validateAttachmentFile';

import CONST from '@src/CONST';
import type {FileObject} from '@src/types/utils/Attachment';

import type {ValueOf} from 'type-fest';

import type * as MockUseConfirmModalUtil from '../../utils/mockUseConfirmModal';

import {getShowConfirmModalOption, mockShowConfirmModal, resetMockConfirmModal, resolveShowConfirmModal} from '../../utils/mockUseConfirmModal';

const mockValidatePDFBatch = jest.fn<Promise<boolean>, [FileObject[], AbortSignal]>();
jest.mock('@components/PDFThumbnail', () => ({
    ...jest.requireActual<typeof PDFThumbnailModule>('@components/PDFThumbnail'),
    validatePDFBatch: (files: FileObject[], signal: AbortSignal) => mockValidatePDFBatch(files, signal),
}));

jest.mock('@hooks/useConfirmModal', () => {
    const {default: mockUseConfirmModal} = jest.requireActual<typeof MockUseConfirmModalUtil>('../../utils/mockUseConfirmModal');
    return mockUseConfirmModal;
});

jest.mock('@components/Modal/Global/ModalContext', () => {
    const {createMockModalContextModule} = jest.requireActual<typeof MockUseConfirmModalUtil>('../../utils/mockUseConfirmModal');
    return createMockModalContextModule();
});

jest.mock('@hooks/useLocalize', () => () => ({
    translate: (key: string) => key,
}));

jest.mock('@hooks/useThemeStyles', () => () => ({
    invisiblePDF: {},
}));

jest.mock('@components/FullScreenLoaderContext', () => ({
    useFullScreenLoaderActions: () => ({setIsLoaderVisible: jest.fn()}),
}));

jest.mock('@libs/validateAttachmentFile', () => jest.fn());

jest.mock('@libs/fileDownload/heicConverter', () => jest.fn());

jest.mock('@libs/fileDownload/FileUtils', () => {
    const actual = jest.requireActual<typeof FileUtilsModule>('@libs/fileDownload/FileUtils');
    return {
        ...actual,
        resizeImageIfNeeded: jest.fn(),
        getFileResolution: jest.fn(),
    };
});

// adoptDerivedFile has its own tests. Here we only check which files go into it and that validation passes its result on.
jest.mock('@libs/ReceiptStorage/adoptDerivedFile', () => jest.fn());

const mockValidateAttachmentFile = jest.mocked(validateAttachmentFile);
const mockAdoptDerivedFile = jest.mocked(adoptDerivedFile);
const mockConvertHeicImage = jest.mocked(convertHeicImage);
const mockResizeImageIfNeeded = jest.mocked(resizeImageIfNeeded);
const mockGetFileResolution = jest.mocked(getFileResolution);

type ValidateAttachmentResult = Awaited<ReturnType<typeof validateAttachmentFile>>;
type UseFilesValidationResult = ReturnType<typeof useFilesValidation>;
type OnFilesValidated = Parameters<typeof useFilesValidation>[0];

function createFile(overrides: Partial<FileObject> & {uri: string}): FileObject {
    return {
        name: 'file.jpg',
        size: 1024,
        type: 'image/jpeg',
        ...overrides,
    };
}

/** Mounts the hook with a fresh `onFilesValidated` spy. */
function setup() {
    const onFilesValidated = jest.fn<ReturnType<OnFilesValidated>, Parameters<OnFilesValidated>>();
    return {onFilesValidated, ...renderHook(() => useFilesValidation(onFilesValidated))};
}

/** Calls `validateFiles` inside `act`, matching how a real event handler would invoke it. */
function triggerValidation(result: {current: UseFilesValidationResult}, ...args: Parameters<UseFilesValidationResult['validateFiles']>) {
    act(() => {
        result.current.validateFiles(...args);
    });
}

/** Resolves the currently-open confirm modal (defaults to the user confirming). */
async function resolveModal(action: 'CONFIRM' | 'CLOSE' = 'CONFIRM') {
    await act(async () => {
        resolveShowConfirmModal({action});
    });
}

function mockValid(file: FileObject) {
    mockValidateAttachmentFile.mockResolvedValue({isValid: true, file});
}

function mockInvalid(error: ValueOf<typeof CONST.FILE_VALIDATION_ERRORS>) {
    mockValidateAttachmentFile.mockResolvedValue({isValid: false, error});
}

function getPDFValidationProps(pdfValidationComponent: UseFilesValidationResult['PDFValidationComponent']): PDFThumbnailProps | undefined {
    // PDFValidationComponent is typed as a plain JSX.Element, so its `props` has no generic type information to narrow from.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    return pdfValidationComponent?.props as unknown as PDFThumbnailProps | undefined;
}

describe('useFilesValidation', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        resetMockConfirmModal();
        mockGetFileResolution.mockReset().mockResolvedValue(null);
        mockAdoptDerivedFile.mockImplementation((input, output) => Promise.resolve(output));
    });

    describe('guard & edge cases', () => {
        it('ignores a validateFiles call while a previous validation is still in progress', async () => {
            const file = createFile({uri: 'file-1'});
            let resolvePendingValidation: ((value: ValidateAttachmentResult) => void) | undefined;
            mockValidateAttachmentFile.mockImplementation(
                () =>
                    new Promise<ValidateAttachmentResult>((resolve) => {
                        resolvePendingValidation = resolve;
                    }),
            );

            const {result, onFilesValidated} = setup();
            triggerValidation(result, [file]);

            await waitFor(() => expect(mockValidateAttachmentFile).toHaveBeenCalledTimes(1));

            triggerValidation(result, [file]);

            // The second call was rejected because validation was already in progress.
            expect(mockValidateAttachmentFile).toHaveBeenCalledTimes(1);

            await act(async () => {
                resolvePendingValidation?.({isValid: true, file});
            });

            await waitFor(() => expect(onFilesValidated).toHaveBeenCalledTimes(1));
        });

        // TODO: bug — an empty list should be a no-op, not brick the hook. Out of scope for this refactor.
        it('an empty file list blocks all future validation calls', () => {
            const {result, onFilesValidated} = setup();
            triggerValidation(result, []);

            // `validateAndResizeFiles` returns immediately for an empty list without ever calling `reset()`,
            // so `isValidatingFiles` is stuck `true` and every future call is silently ignored.
            const file = createFile({uri: 'file-1'});
            mockValid(file);
            triggerValidation(result, [file]);

            expect(mockValidateAttachmentFile).not.toHaveBeenCalled();
            expect(onFilesValidated).not.toHaveBeenCalled();
        });
    });

    describe('successful validation', () => {
        it('adds dimensions to the final image File before returning it without replacing its upload bytes', async () => {
            // Given a web-picked image without dimensions and a replacement File returned by validation
            const pickedFile = createFile({uri: 'blob:picked'});
            const validatedFile: FileObject = Object.assign(new File(['image bytes'], 'photo.png', {type: 'image/png'}), {uri: 'blob:validated'});
            mockValid(validatedFile);
            mockGetFileResolution.mockResolvedValue({width: 1200, height: 600});
            const {result, onFilesValidated} = setup();

            // When the attachment is validated
            triggerValidation(result, [pickedFile], [], {isValidatingReceipts: false});

            // Then the original File instance reaches upload with its non-square dimensions and URI intact
            await waitFor(() => expect(onFilesValidated).toHaveBeenCalledWith([expect.objectContaining({width: 1200, height: 600})], []));
            expect(onFilesValidated.mock.calls.at(0)?.[0].at(0)).toBe(validatedFile);
            expect(validatedFile.size).toBe(11);
            expect(validatedFile.uri).toBe('blob:validated');
            expect(mockGetFileResolution).toHaveBeenCalledWith(validatedFile);
        });

        it('reuses valid dimensions and skips non-image attachments', async () => {
            // Given an already measured image and a document
            const image = createFile({uri: 'file-image', width: 600, height: 1200});
            const document = createFile({uri: 'file-document', name: 'notes.txt', type: 'text/plain'});
            mockValidateAttachmentFile.mockImplementation(async (file) => ({isValid: true, file}));
            mockGetFileResolution.mockResolvedValue({width: 600, height: 1200});
            const {result, onFilesValidated} = setup();

            // When both files are validated
            triggerValidation(result, [image, document]);

            // Then only the image uses the resolution helper and their selection order is unchanged
            await waitFor(() => expect(onFilesValidated).toHaveBeenCalledWith([image, document], []));
            expect(image).toMatchObject({width: 600, height: 1200});
            expect(mockGetFileResolution).toHaveBeenCalledTimes(1);
            expect(mockGetFileResolution).toHaveBeenCalledWith(image);
        });

        it.each([null, {width: 0, height: 600}, {width: Number.NaN, height: 600}])('still returns a valid attachment when optional resolution is %j', async (resolution) => {
            // Given an accepted image whose dimensions cannot be read reliably
            const file = createFile({uri: 'file-image'});
            mockValid(file);
            mockGetFileResolution.mockResolvedValue(resolution);
            const {result, onFilesValidated} = setup();

            // When validation attempts dimension enrichment
            triggerValidation(result, [file]);

            // Then the valid upload is not blocked and invalid dimensions are not serialized
            await waitFor(() => expect(onFilesValidated).toHaveBeenCalledWith([file], []));
            expect(file).not.toHaveProperty('width');
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
        });

        it('validates and returns a single valid file without showing a modal', async () => {
            const validFile = createFile({uri: 'file-1'});
            mockValid(validFile);

            const {result, onFilesValidated} = setup();
            triggerValidation(result, [validFile]);

            await waitFor(() => expect(onFilesValidated).toHaveBeenCalledWith([validFile], []));
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
        });

        it('sorts multiple valid files back into their original selection order', async () => {
            const fileA = createFile({uri: 'file-a'});
            const fileB = createFile({uri: 'file-b'});
            mockValidateAttachmentFile.mockImplementation(async (file) => ({isValid: true, file}) as ValidateAttachmentResult);

            const {result, onFilesValidated} = setup();
            triggerValidation(result, [fileA, fileB]);

            await waitFor(() => expect(onFilesValidated).toHaveBeenCalledWith([fileA, fileB], []));
        });
    });

    describe('single error modal', () => {
        it('shows a confirm modal for an invalid file and does not proceed when cancelled', async () => {
            const invalidFile = createFile({uri: 'file-1'});
            mockInvalid(CONST.FILE_VALIDATION_ERRORS.WRONG_FILE_TYPE);

            const {result, onFilesValidated} = setup();
            triggerValidation(result, [invalidFile]);

            await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(1));
            expect(getShowConfirmModalOption('title')).toBe('attachmentPicker.wrongFileType');
            expect(getShowConfirmModalOption('confirmText')).toBe('common.close');
            expect(getShowConfirmModalOption('shouldShowCancelButton')).toBe(false);

            await resolveModal('CLOSE');

            expect(onFilesValidated).not.toHaveBeenCalled();
        });

        it('skips the invalid file and proceeds with the remaining valid files when confirmed', async () => {
            const validFile = createFile({uri: 'file-valid'});
            const invalidFile = createFile({uri: 'file-invalid'});
            mockValidateAttachmentFile.mockImplementation(async (file) =>
                file === invalidFile ? {isValid: false, error: CONST.FILE_VALIDATION_ERRORS.WRONG_FILE_TYPE} : {isValid: true, file},
            );

            const {result, onFilesValidated} = setup();
            triggerValidation(result, [validFile, invalidFile]);

            await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(1));
            expect(getShowConfirmModalOption('confirmText')).toBe('common.continue');
            expect(getShowConfirmModalOption('shouldShowCancelButton')).toBe(true);

            await resolveModal('CONFIRM');

            await waitFor(() => expect(onFilesValidated).toHaveBeenCalledWith([validFile], []));
        });

        it('discards the entire batch on cancel, even files that already passed validation', async () => {
            const validFile = createFile({uri: 'file-valid'});
            const invalidFile = createFile({uri: 'file-invalid'});
            mockValidateAttachmentFile.mockImplementation(async (file) =>
                file === invalidFile ? {isValid: false, error: CONST.FILE_VALIDATION_ERRORS.WRONG_FILE_TYPE} : {isValid: true, file},
            );

            const {result, onFilesValidated} = setup();
            triggerValidation(result, [validFile, invalidFile]);

            await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(1));

            await resolveModal('CLOSE');

            expect(onFilesValidated).not.toHaveBeenCalled();

            // Confirms the batch was fully discarded and the hook reset (not stuck on the valid file).
            const nextFile = createFile({uri: 'file-next'});
            mockValid(nextFile);
            triggerValidation(result, [nextFile]);
            await waitFor(() => expect(onFilesValidated).toHaveBeenCalledWith([nextFile], []));
        });
    });

    describe('file validation error logging', () => {
        it.each([1, 2])('sends one server log for the size warning when selecting %i oversized receipts', async (fileCount) => {
            // Given oversized PDF receipts that cannot be resized automatically
            const files = Array.from({length: fileCount}, (_, index) =>
                createFile({uri: `file-${index}`, name: 'receipt.pdf', type: 'application/pdf', size: CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE + 1}),
            );
            mockInvalid(CONST.FILE_VALIDATION_ERRORS.FILE_TOO_LARGE);
            const logInfo = jest.spyOn(Log, 'info');

            // When receipt validation displays the deduplicated size warning
            const {result, onFilesValidated} = setup();
            triggerValidation(result, files);

            // Then the warning is sent to the server once, without file names or paths
            await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(1));
            expect(logInfo).toHaveBeenCalledTimes(1);
            expect(logInfo).toHaveBeenCalledWith('[useFilesValidation] File validation error shown', true, {
                error: CONST.FILE_VALIDATION_ERRORS.FILE_TOO_LARGE,
                isValidatingReceipts: true,
                isValidatingMultipleFiles: fileCount > 1,
                maxFileSize: CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE,
            });
            expect(onFilesValidated).not.toHaveBeenCalled();
        });

        describe.each([true, false])('when validating receipts is %s', (isValidatingReceipts) => {
            it.each([
                CONST.FILE_VALIDATION_ERRORS.WRONG_FILE_TYPE,
                CONST.FILE_VALIDATION_ERRORS.FILE_TOO_LARGE,
                CONST.FILE_VALIDATION_ERRORS.FILE_TOO_SMALL,
                CONST.FILE_VALIDATION_ERRORS.FILE_INVALID,
                CONST.FILE_VALIDATION_ERRORS.FILE_CORRUPTED,
                CONST.FILE_VALIDATION_ERRORS.FOLDER_NOT_ALLOWED,
                CONST.FILE_VALIDATION_ERRORS.PROTECTED_FILE,
                CONST.FILE_VALIDATION_ERRORS.IMAGE_DIMENSIONS_TOO_LARGE,
                CONST.FILE_VALIDATION_ERRORS.IMAGE_CONVERSION_FAILED,
            ])('sends a server log when displaying %s', async (error) => {
                // Given a terminal validation failure, without an image recovery path
                const file = createFile({uri: 'file-invalid', name: 'attachment.pdf', type: 'application/pdf'});
                mockInvalid(error);
                const logInfo = jest.spyOn(Log, 'info');

                // When displaying the warning in a receipt or chat attachment flow
                const {result} = setup();
                triggerValidation(result, [file], [], {isValidatingReceipts});

                // Then the server receives the stable error code and context, not file names or paths
                await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(1));
                expect(logInfo).toHaveBeenCalledTimes(1);
                expect(logInfo).toHaveBeenCalledWith('[useFilesValidation] File validation error shown', true, {
                    error,
                    isValidatingReceipts,
                    isValidatingMultipleFiles: false,
                    maxFileSize: CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE,
                });
            });
        });

        it('does not log a size warning hidden by cancellation of an earlier error', async () => {
            // Given a wrong-type receipt followed by an oversized PDF receipt
            const files = [createFile({uri: 'file-invalid'}), createFile({uri: 'file-large', name: 'receipt.pdf'})];
            mockValidateAttachmentFile
                .mockResolvedValueOnce({isValid: false, error: CONST.FILE_VALIDATION_ERRORS.WRONG_FILE_TYPE})
                .mockResolvedValueOnce({isValid: false, error: CONST.FILE_VALIDATION_ERRORS.FILE_TOO_LARGE});
            const logInfo = jest.spyOn(Log, 'info');

            // When the user cancels at the first warning
            const {result} = setup();
            triggerValidation(result, files);
            await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(1));
            await resolveModal('CLOSE');

            // Then the size warning was never displayed or logged
            expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
            expect(logInfo).toHaveBeenCalledTimes(1);
            expect(logInfo).toHaveBeenCalledWith('[useFilesValidation] File validation error shown', true, {
                error: CONST.FILE_VALIDATION_ERRORS.WRONG_FILE_TYPE,
                isValidatingReceipts: true,
                isValidatingMultipleFiles: true,
                maxFileSize: CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE,
            });
        });
    });

    describe('multiple sequential error modals', () => {
        it('walks through multiple errors one at a time, switching to non-cancellable wording on the last one, and resets without proceeding once all files are invalid', async () => {
            const firstInvalidFile = createFile({uri: 'file-1'});
            const secondInvalidFile = createFile({uri: 'file-2'});
            mockValidateAttachmentFile.mockImplementation(async (file) =>
                file === firstInvalidFile ? {isValid: false, error: CONST.FILE_VALIDATION_ERRORS.WRONG_FILE_TYPE} : {isValid: false, error: CONST.FILE_VALIDATION_ERRORS.FILE_CORRUPTED},
            );

            const {result, onFilesValidated} = setup();
            triggerValidation(result, [firstInvalidFile, secondInvalidFile]);

            await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(1));
            expect(getShowConfirmModalOption('title')).toBe('attachmentPicker.someFilesCantBeUploaded');

            await resolveModal('CONFIRM');

            await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(2));
            expect(getShowConfirmModalOption('title')).toBe('attachmentPicker.attachmentError');
            // No valid files survived, so the final modal drops the "Continue" wording and cancel button.
            expect(getShowConfirmModalOption('confirmText')).toBe('common.close');
            expect(getShowConfirmModalOption('shouldShowCancelButton')).toBe(false);

            await resolveModal('CONFIRM');

            // No valid files survived, so validation should complete without ever calling onFilesValidated.
            await waitFor(() => expect(mockValidateAttachmentFile).toHaveBeenCalledTimes(2));
            expect(onFilesValidated).not.toHaveBeenCalled();

            // Confirms the hook reset itself (a stuck `isValidatingFiles` flag would make this call a no-op).
            const nextValidFile = createFile({uri: 'file-3'});
            mockValid(nextValidFile);
            triggerValidation(result, [nextValidFile]);
            await waitFor(() => expect(onFilesValidated).toHaveBeenCalledWith([nextValidFile], []));
        });
    });

    describe('max file limit', () => {
        function createOverLimitFiles() {
            const maxFileLimit = CONST.API_ATTACHMENT_VALIDATIONS.MAX_FILE_LIMIT;
            return {maxFileLimit, files: Array.from({length: maxFileLimit + 1}, (_, index) => createFile({uri: `file-${index}`}))};
        }

        it('shows the max file limit modal immediately and validates only the truncated list once confirmed', async () => {
            // Given more files than a batch allows
            const {maxFileLimit, files} = createOverLimitFiles();
            mockValidateAttachmentFile.mockImplementation(async (file) => ({isValid: true, file}) as ValidateAttachmentResult);
            const logInfo = jest.spyOn(Log, 'info');

            // When validating the batch
            const {result, onFilesValidated} = setup();
            triggerValidation(result, files);

            await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(1));
            expect(getShowConfirmModalOption('title')).toBe('attachmentPicker.someFilesCantBeUploaded');
            // Then the count warning is logged even though individual validation has not started
            expect(logInfo).toHaveBeenCalledTimes(1);
            expect(logInfo).toHaveBeenCalledWith('[useFilesValidation] File validation error shown', true, {
                error: CONST.FILE_VALIDATION_ERRORS.MAX_FILE_LIMIT_EXCEEDED,
                isValidatingReceipts: true,
                isValidatingMultipleFiles: true,
                maxFileSize: CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE,
            });
            // The limit is enforced up front, so no file is validated until the user confirms.
            expect(mockValidateAttachmentFile).not.toHaveBeenCalled();

            await resolveModal('CONFIRM');

            await waitFor(() => expect(onFilesValidated).toHaveBeenCalledWith(files.slice(0, maxFileLimit), []));
            expect(mockValidateAttachmentFile).toHaveBeenCalledTimes(maxFileLimit);
        });

        it('discards the entire selection when the max-file-limit modal is cancelled', async () => {
            const {files} = createOverLimitFiles();
            mockValidateAttachmentFile.mockImplementation(async (file) => ({isValid: true, file}) as ValidateAttachmentResult);

            const {result, onFilesValidated} = setup();
            triggerValidation(result, files);

            await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(1));

            await resolveModal('CLOSE');

            // Cancelling means none of the files are ever validated, not even the first 30.
            expect(mockValidateAttachmentFile).not.toHaveBeenCalled();
            expect(onFilesValidated).not.toHaveBeenCalled();

            // Hook reset itself and accepts a new call.
            const nextFile = createFile({uri: 'file-next'});
            triggerValidation(result, [nextFile]);
            await waitFor(() => expect(onFilesValidated).toHaveBeenCalledWith([nextFile], []));
        });
    });

    describe('HEIC/HEIF conversion', () => {
        it('converts a HEIC file and includes the converted result', async () => {
            // Given a HEIC that can be converted without a user-visible error
            const heicFile = createFile({uri: 'file-heic', name: 'photo.heic'});
            const convertedFile = createFile({uri: 'file-heic-converted', name: 'photo.jpg', size: 2048});
            mockInvalid(CONST.FILE_VALIDATION_ERRORS.HEIC_OR_HEIF_IMAGE);
            mockConvertHeicImage.mockImplementation((file, callbacks) => callbacks?.onSuccess?.(convertedFile));
            const logInfo = jest.spyOn(Log, 'info');

            // When receipt validation recovers through conversion
            const {result, onFilesValidated} = setup();
            triggerValidation(result, [heicFile]);

            // Then the conversion signal is not reported as a displayed validation error
            await waitFor(() => expect(onFilesValidated).toHaveBeenCalledWith([convertedFile], []));
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
            expect(logInfo).not.toHaveBeenCalled();
        });

        it('blocks the file and shows an error when HEIC conversion fails', async () => {
            const heicFile = createFile({uri: 'file-heic', name: 'photo.heic'});
            mockInvalid(CONST.FILE_VALIDATION_ERRORS.HEIC_OR_HEIF_IMAGE);
            mockConvertHeicImage.mockImplementation((file, callbacks) => callbacks?.onError?.(new Error('conversion failed'), file));

            const {result} = setup();
            triggerValidation(result, [heicFile]);

            await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(1));
            expect(getShowConfirmModalOption('title')).toBe('attachmentPicker.attachmentError');
            expect(getShowConfirmModalOption('prompt')).toBe('attachmentPicker.errorWhileConvertingImage');
        });

        it('routes an oversized converted receipt image to resizing, then includes the resized result', async () => {
            const heicFile = createFile({uri: 'file-heic', name: 'photo.heic'});
            const oversizedConvertedFile = createFile({uri: 'file-heic-converted', name: 'photo.jpg', size: CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE + 1});
            const resizedFile = createFile({uri: 'file-heic-resized', name: 'photo.jpg', size: 1024});
            mockInvalid(CONST.FILE_VALIDATION_ERRORS.HEIC_OR_HEIF_IMAGE);
            mockConvertHeicImage.mockImplementation((file, callbacks) => callbacks?.onSuccess?.(oversizedConvertedFile));
            mockResizeImageIfNeeded.mockResolvedValue(resizedFile);

            const {result, onFilesValidated} = setup();
            triggerValidation(result, [heicFile], [], {isValidatingReceipts: true});

            await waitFor(() => expect(onFilesValidated).toHaveBeenCalledWith([resizedFile], []));
            expect(mockResizeImageIfNeeded).toHaveBeenCalledWith(oversizedConvertedFile, CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE);
        });
    });

    describe('keeping converted and resized files', () => {
        it('passes on the adopted copy of a converted HEIC', async () => {
            // Given a HEIC whose JPEG lands in the image cache
            const heicFile = createFile({uri: 'file:///receipts/photo.heic', name: 'photo.heic'});
            const convertedFile = createFile({uri: 'file:///cache/ImageManipulator/photo.jpg', name: 'photo.jpg'});
            const adoptedFile = createFile({uri: 'file:///receipts/photo_1.jpg', source: 'file:///receipts/photo_1.jpg', name: 'photo.jpg'});
            mockInvalid(CONST.FILE_VALIDATION_ERRORS.HEIC_OR_HEIF_IMAGE);
            mockConvertHeicImage.mockImplementation((file, callbacks) => callbacks?.onSuccess?.(convertedFile));
            mockAdoptDerivedFile.mockResolvedValue(adoptedFile);

            // When it is validated as a receipt
            const {result, onFilesValidated} = setup();
            triggerValidation(result, [heicFile], [], {isValidatingReceipts: true});

            // Then the expense gets the copy in the receipts folder, which a cleared cache can't take away
            await waitFor(() => expect(onFilesValidated).toHaveBeenCalledWith([adoptedFile], []));
            expect(mockAdoptDerivedFile).toHaveBeenCalledWith(heicFile, convertedFile, 'convert');
        });

        it('adopts the converted file before resizing it', async () => {
            // Given a HEIC that converts to a JPEG above the receipt limit
            const heicFile = createFile({uri: 'file:///receipts/photo.heic', name: 'photo.heic'});
            const convertedFile = createFile({uri: 'file:///cache/ImageManipulator/photo.jpg', name: 'photo.jpg', size: CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE + 1});
            const adoptedConvertedFile = {...convertedFile, uri: 'file:///receipts/photo_1.jpg'};
            const resizedFile = createFile({uri: 'file:///cache/ImageManipulator/resized.jpg', name: 'photo.jpg'});
            const adoptedResizedFile = {...resizedFile, uri: 'file:///receipts/photo_2.jpg'};
            mockInvalid(CONST.FILE_VALIDATION_ERRORS.HEIC_OR_HEIF_IMAGE);
            mockConvertHeicImage.mockImplementation((file, callbacks) => callbacks?.onSuccess?.(convertedFile));
            mockAdoptDerivedFile.mockImplementation((input, output) => Promise.resolve(output === convertedFile ? adoptedConvertedFile : adoptedResizedFile));
            mockResizeImageIfNeeded.mockResolvedValue(resizedFile);

            // When it is validated as a receipt
            const {result, onFilesValidated} = setup();
            triggerValidation(result, [heicFile], [], {isValidatingReceipts: true});

            // Then the resize reads the adopted JPEG, so adopting the resized file can delete it
            await waitFor(() => expect(onFilesValidated).toHaveBeenCalledWith([adoptedResizedFile], []));
            expect(mockResizeImageIfNeeded).toHaveBeenCalledWith(adoptedConvertedFile, CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE);
            expect(mockAdoptDerivedFile).toHaveBeenNthCalledWith(2, adoptedConvertedFile, resizedFile, 'resize');
        });

        it('keeps the selection order of a HEIC that was converted and resized', async () => {
            // Given two JPEGs and then a HEIC that converts above the receipt limit. Before the fix the resized HEIC lost
            // its position and sorted between the two JPEGs.
            const firstFile = createFile({uri: 'file:///receipts/first.jpg', name: 'first.jpg'});
            const secondFile = createFile({uri: 'file:///receipts/second.jpg', name: 'second.jpg'});
            const heicFile = createFile({uri: 'file:///receipts/third.heic', name: 'third.heic'});
            const convertedFile = createFile({uri: 'file:///cache/ImageManipulator/third.jpg', name: 'third.jpg', size: CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE + 1});
            const resizedFile = createFile({uri: 'file:///cache/ImageManipulator/third-resized.jpg', name: 'third.jpg'});
            mockValidateAttachmentFile
                .mockResolvedValueOnce({isValid: true, file: firstFile})
                .mockResolvedValueOnce({isValid: true, file: secondFile})
                .mockResolvedValueOnce({isValid: false, error: CONST.FILE_VALIDATION_ERRORS.HEIC_OR_HEIF_IMAGE});
            mockConvertHeicImage.mockImplementation((file, callbacks) => callbacks?.onSuccess?.(convertedFile));
            mockResizeImageIfNeeded.mockResolvedValue(resizedFile);

            // When all three are validated as receipts
            const {result, onFilesValidated} = setup();
            triggerValidation(result, [firstFile, secondFile, heicFile], [], {isValidatingReceipts: true});

            // Then the HEIC stays last
            await waitFor(() => expect(onFilesValidated).toHaveBeenCalledWith([firstFile, secondFile, resizedFile], []));
        });

        it('resizes a chat attachment against the attachment limit', async () => {
            // Given an image too large for a chat attachment
            const largeImage = createFile({uri: 'file-large', name: 'photo.jpg', size: CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE + 1});
            const resizedFile = createFile({uri: 'file-resized', name: 'photo.jpg'});
            mockInvalid(CONST.FILE_VALIDATION_ERRORS.FILE_TOO_LARGE);
            mockResizeImageIfNeeded.mockResolvedValue(resizedFile);

            // When it is validated as an attachment
            mockGetFileResolution.mockResolvedValue({width: 800, height: 400});
            const {result, onFilesValidated} = setup();
            triggerValidation(result, [largeImage], [], {isValidatingReceipts: false});

            // Then chat attachments still resize against their own configured limit
            await waitFor(() => expect(onFilesValidated).toHaveBeenCalledWith([resizedFile], []));
            expect(mockResizeImageIfNeeded).toHaveBeenCalledWith(largeImage, CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE);
            expect(mockGetFileResolution).toHaveBeenCalledWith(resizedFile);
            expect(resizedFile).toMatchObject({width: 800, height: 400});
        });
    });

    describe('DNG conversion', () => {
        it('converts a DNG file and includes the converted JPEG', async () => {
            // Given a DNG that validation flags for conversion, as it does on native (e.g. a ProRAW shared into the app)
            const dngFile = createFile({uri: 'file-dng', name: 'IMG_0001.DNG'});
            const convertedFile = createFile({uri: 'file-dng-converted', name: 'IMG_0001.jpg', size: 2048});
            mockInvalid(CONST.FILE_VALIDATION_ERRORS.DNG_IMAGE);
            mockConvertHeicImage.mockImplementation((file, callbacks) => callbacks?.onSuccess?.(convertedFile));

            // When the file is validated
            const {result, onFilesValidated} = setup();
            triggerValidation(result, [dngFile]);

            // Then the JPEG is what gets passed on, never the DNG the backend would reject
            await waitFor(() => expect(onFilesValidated).toHaveBeenCalledWith([convertedFile], []));
            expect(mockConvertHeicImage).toHaveBeenCalledWith(dngFile, expect.anything());
        });

        it('blocks the file and shows an error when DNG conversion fails', async () => {
            // Given a DNG the OS can't decode
            const dngFile = createFile({uri: 'file-dng', name: 'IMG_0001.DNG'});
            mockInvalid(CONST.FILE_VALIDATION_ERRORS.DNG_IMAGE);
            mockConvertHeicImage.mockImplementation((file, callbacks) => callbacks?.onError?.(new Error('conversion failed'), file));

            // When the file is validated
            const {result, onFilesValidated} = setup();
            triggerValidation(result, [dngFile]);

            // Then the user sees the conversion error and the unconverted DNG is not uploaded
            await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(1));
            expect(getShowConfirmModalOption('prompt')).toBe('attachmentPicker.errorWhileConvertingImage');
            expect(onFilesValidated).not.toHaveBeenCalled();
        });
    });

    describe('image resizing', () => {
        it('resizes an oversized image and includes the resized result', async () => {
            // Given an oversized receipt image that can be resized successfully
            const largeImage = createFile({uri: 'file-large', name: 'photo.jpg'});
            const resizedFile = createFile({uri: 'file-resized', name: 'photo.jpg', size: 1024});
            mockInvalid(CONST.FILE_VALIDATION_ERRORS.FILE_TOO_LARGE);
            mockResizeImageIfNeeded.mockResolvedValue(resizedFile);
            const logInfo = jest.spyOn(Log, 'info');

            // When receipt validation recovers through resizing
            const {result, onFilesValidated} = setup();
            triggerValidation(result, [largeImage]);

            // Then no size warning is displayed or logged
            await waitFor(() => expect(onFilesValidated).toHaveBeenCalledWith([resizedFile], []));
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
            expect(logInfo).not.toHaveBeenCalled();
        });

        it('surfaces a dimensions-too-large error when resizing rejects with that specific reason', async () => {
            const largeImage = createFile({uri: 'file-large', name: 'photo.jpg'});
            mockInvalid(CONST.FILE_VALIDATION_ERRORS.FILE_TOO_LARGE);
            mockResizeImageIfNeeded.mockRejectedValue(new Error(CONST.FILE_VALIDATION_ERRORS.IMAGE_DIMENSIONS_TOO_LARGE));

            const {result} = setup();
            triggerValidation(result, [largeImage]);

            await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(1));
            expect(getShowConfirmModalOption('prompt')).toBe('attachmentPicker.imageDimensionsTooLarge');
        });

        it('[gap] masks any other resize failure reason behind a generic file-corrupted error', async () => {
            const largeImage = createFile({uri: 'file-large', name: 'photo.jpg'});
            mockInvalid(CONST.FILE_VALIDATION_ERRORS.FILE_TOO_LARGE);
            mockResizeImageIfNeeded.mockRejectedValue(new Error('some unrelated network failure'));

            const {result} = setup();
            triggerValidation(result, [largeImage]);

            await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(1));
            // The real failure reason never reaches the user — it's always shown as a generic corruption error.
            expect(getShowConfirmModalOption('prompt')).toBe('attachmentPicker.errorWhileSelectingCorruptedAttachment');
        });
    });

    describe('PDF validation', () => {
        async function triggerPDFCallback(
            result: {current: UseFilesValidationResult},
            pdfFile: FileObject,
            callback: 'onLoadSuccess' | 'onLoadError' | 'onPassword',
            validationOptions?: Parameters<UseFilesValidationResult['validateFiles']>[2],
        ) {
            mockValid(pdfFile);
            triggerValidation(result, [pdfFile], [], validationOptions);
            await waitFor(() => expect(result.current.PDFValidationComponent).toBeDefined());
            act(() => {
                getPDFValidationProps(result.current.PDFValidationComponent)?.[callback]?.();
            });
        }

        it('returns a valid PDF batch in selection order without rendering a thumbnail', async () => {
            // Given two local PDFs that pass the direct check
            const files = [createFile({uri: 'second', name: 'second.pdf'}), createFile({uri: 'first', name: 'first.pdf'})];
            mockValidateAttachmentFile.mockImplementation(async (file) => ({isValid: true, file}));
            mockValidatePDFBatch.mockResolvedValueOnce(true);
            const {result, onFilesValidated} = setup();

            // When the user picks both receipts together
            triggerValidation(result, files);

            // Then the caller receives the original order exactly once
            await waitFor(() => expect(onFilesValidated).toHaveBeenCalledWith(files, []));
            expect(onFilesValidated).toHaveBeenCalledTimes(1);
            expect(mockValidatePDFBatch).toHaveBeenCalledTimes(1);
            expect(result.current.PDFValidationComponent).toBeUndefined();
        });

        it('cancels PDF validation when the user leaves the screen', async () => {
            // Given a batch is still being checked
            const files = [createFile({uri: 'a', name: 'a.pdf'}), createFile({uri: 'b', name: 'b.pdf'})];
            mockValidateAttachmentFile.mockImplementation(async (file) => ({isValid: true, file}));
            const pending = Promise.withResolvers<boolean>();
            mockValidatePDFBatch.mockReturnValueOnce(pending.promise);
            const {result, unmount, onFilesValidated} = setup();
            triggerValidation(result, files);
            await waitFor(() => expect(mockValidatePDFBatch).toHaveBeenCalledTimes(1));

            // When the screen closes before the validation result arrives
            unmount();
            await act(async () => pending.resolve(true));

            // Then cancel the worker and ignore the late result
            expect(mockValidatePDFBatch.mock.calls.at(0)?.[1].aborted).toBe(true);
            expect(onFilesValidated).not.toHaveBeenCalled();
        });

        it('keeps one validator mounted while advancing through PDFs in a mixed batch', async () => {
            // Given photos and PDFs selected together, validation must preserve their original order.
            const first = createFile({uri: 'first', name: 'first.pdf'});
            const photo = createFile({uri: 'photo'});
            const last = createFile({uri: 'last', name: 'last.pdf'});
            const files = [first, photo, last];
            mockValidateAttachmentFile.mockImplementation(async (file) => ({isValid: true, file}));
            const {result, onFilesValidated} = setup();

            // When the first PDF loads, the next one should use the same validator so the web worker survives.
            triggerValidation(result, files);
            await waitFor(() => expect(getPDFValidationProps(result.current.PDFValidationComponent)?.previewSourceURL).toBe(first.uri));
            const validator = result.current.PDFValidationComponent;
            act(() => getPDFValidationProps(validator)?.onLoadSuccess?.());
            expect(onFilesValidated).not.toHaveBeenCalled();
            expect(result.current.PDFValidationComponent?.type).toBe(validator?.type);
            expect(result.current.PDFValidationComponent?.key).toBe(validator?.key);
            expect(getPDFValidationProps(result.current.PDFValidationComponent)?.previewSourceURL).toBe(last.uri);

            // Then the last PDF completes the batch and releases the validator.
            act(() => getPDFValidationProps(result.current.PDFValidationComponent)?.onLoadSuccess?.());
            expect(onFilesValidated).toHaveBeenCalledTimes(1);
            expect(onFilesValidated).toHaveBeenCalledWith(files, []);
            expect(result.current.PDFValidationComponent).toBeUndefined();
        });

        it('validates a PDF thumbnail and proceeds once it loads successfully', async () => {
            const pdfFile = createFile({uri: 'file-pdf', name: 'document.pdf'});
            const {result, onFilesValidated} = setup();

            await triggerPDFCallback(result, pdfFile, 'onLoadSuccess');

            await waitFor(() => expect(onFilesValidated).toHaveBeenCalledWith([pdfFile], []));
        });

        it('shows a corrupted-file error when the PDF thumbnail fails to load', async () => {
            const pdfFile = createFile({uri: 'file-pdf', name: 'document.pdf'});
            const {result, onFilesValidated} = setup();

            await triggerPDFCallback(result, pdfFile, 'onLoadError');

            await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(1));
            expect(getShowConfirmModalOption('title')).toBe('attachmentPicker.attachmentError');

            await resolveModal('CONFIRM');

            expect(onFilesValidated).not.toHaveBeenCalled();
        });

        it('treats a password-protected PDF as an error when validating receipts', async () => {
            const pdfFile = createFile({uri: 'file-pdf', name: 'document.pdf'});
            const {result} = setup();

            await triggerPDFCallback(result, pdfFile, 'onPassword', {isValidatingReceipts: true});

            await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(1));
            expect(getShowConfirmModalOption('title')).toBe('attachmentPicker.attachmentError');
            expect(getShowConfirmModalOption('prompt')).toBe('attachmentPicker.protectedPDFNotSupported');
        });

        it('treats a password-protected PDF as valid when not validating receipts', async () => {
            const pdfFile = createFile({uri: 'file-pdf', name: 'document.pdf'});
            const {result, onFilesValidated} = setup();

            await triggerPDFCallback(result, pdfFile, 'onPassword', {isValidatingReceipts: false});

            await waitFor(() => expect(onFilesValidated).toHaveBeenCalledWith([pdfFile], []));
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
        });
    });

    describe('unmount safety', () => {
        it('does not call onFilesValidated once a pending HEIC conversion resolves after unmount', async () => {
            const heicFile = createFile({uri: 'file-heic', name: 'photo.heic'});
            let resolveConversion: (() => void) | undefined;
            mockInvalid(CONST.FILE_VALIDATION_ERRORS.HEIC_OR_HEIF_IMAGE);
            mockConvertHeicImage.mockImplementation((file, callbacks) => {
                resolveConversion = () => callbacks?.onSuccess?.(file);
            });

            const {result, unmount, onFilesValidated} = setup();
            triggerValidation(result, [heicFile]);

            await waitFor(() => expect(mockConvertHeicImage).toHaveBeenCalledTimes(1));

            unmount();

            // handleNext() checks isMountedRef before touching onFilesValidated/state, so a conversion that
            // finishes after unmount is a safe no-op rather than firing the callback on a torn-down component.
            act(() => {
                resolveConversion?.();
            });

            expect(onFilesValidated).not.toHaveBeenCalled();
        });
    });
});
