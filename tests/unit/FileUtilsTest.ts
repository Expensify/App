import type {LocaleContextProps} from '@components/LocaleContextProvider';

import DateUtils from '@libs/DateUtils';
import {
    ANDROID_SAFE_FILE_NAME_LENGTH,
    appendExtensionFromMimeType,
    appendTimeToFileName,
    canvasFallback,
    createFile,
    getAttachmentDownloadID,
    getConvertedJpegFileName,
    getDownloadFileName,
    getExportFileName,
    getExtensionFromMimeType,
    getFileName,
    getFileResolution,
    getFileNameWithFallback,
    getFileValidationErrorText,
    getImageDimensionsAfterResize,
    getMimeType,
    isErrorResponseForFileDownload,
    isHighResolutionImage,
    isLabelledDng,
    isLabelledTiff,
    JPEG_QUALITY,
    resizeImageIfNeeded,
    splitExtensionFromFileName,
    throwIfErrorResponseForFileDownload,
    validateImageForCorruption,
} from '@libs/fileDownload/FileUtils';
import getImageManipulator from '@libs/fileDownload/getImageManipulator';
import getImageResolution from '@libs/fileDownload/getImageResolution';
import getPlatform from '@libs/getPlatform';

import CONST from '@src/CONST';

import {Platform} from 'react-native';
import ImageSize from 'react-native-image-size';

import createMock from '../utils/createMock';

jest.useFakeTimers();
jest.mock('react-native-image-size');
jest.mock('@libs/fileDownload/getImageManipulator', () => jest.fn());
jest.mock('@libs/fileDownload/getImageResolution', () => jest.fn());
jest.mock('@libs/getPlatform', () => jest.fn());

const createFileNameFromLength = ({length, extension}: {length: number; extension?: string | undefined}): string => `${'a'.repeat(length)}${extension ? `.${extension}` : ''}`;

describe('FileUtils', () => {
    it.each([
        {width: 600, height: 1200},
        {width: undefined, height: undefined},
    ])('reuses existing dimension properties without decoding the carousel file: %j', async ({width, height}) => {
        // Given a carousel file descriptor, which is not an upload File
        const file = {name: 'photo.png', width, height};
        jest.mocked(getImageResolution).mockClear().mockRejectedValue(new Error('Invalid file type'));

        // When its resolution is requested
        const resolution = await getFileResolution(file);

        // Then existing properties are reused without sending the descriptor to the platform decoder
        expect(resolution).toEqual({width: width ?? 0, height: height ?? 0});
        expect(getImageResolution).not.toHaveBeenCalled();
    });

    it('returns the dimensions from corruption validation so callers can reuse the decode', async () => {
        // Given a valid non-square image
        jest.mocked(ImageSize.getSize).mockResolvedValueOnce({width: 1200, height: 600});

        // When checking its decoded bytes
        const dimensions = await validateImageForCorruption({uri: 'blob:image', name: 'photo.png'});

        // Then the measured aspect ratio is available without loading the image again
        expect(dimensions).toEqual({width: 1200, height: 600});
    });

    describe('splitExtensionFromFileName', () => {
        it('should return correct file name and extension', () => {
            const file = splitExtensionFromFileName('image.jpg');
            expect(file.fileName).toEqual('image');
            expect(file.fileExtension).toEqual('jpg');
        });

        it('should return correct file name and extension even with multiple dots on the file name', () => {
            const file = splitExtensionFromFileName('image.pdf.jpg');
            expect(file.fileName).toEqual('image.pdf');
            expect(file.fileExtension).toEqual('jpg');
        });

        it('should return empty extension if the file name does not have it', () => {
            const file = splitExtensionFromFileName('image');
            expect(file.fileName).toEqual('image');
            expect(file.fileExtension).toEqual('');
        });
    });

    describe('getMimeType', () => {
        it.each([
            ['mp4', 'video/mp4'],
            ['MP4', 'video/mp4'],
            ['mov', 'video/quicktime'],
            ['webm', 'video/webm'],
            ['mkv', 'video/x-matroska'],
            ['avi', 'video/x-msvideo'],
            ['3gp', 'video/3gpp'],
            ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
            ['txt', 'text/plain'],
            ['csv', 'text/csv'],
            ['pdf', 'application/pdf'],
            ['html', 'text/html'],
            ['xml', 'application/xml'],
            ['zip', 'application/zip'],
        ])('should resolve the %s extension to %s', (fileExtension, expectedMimeType) => {
            // Given an extension the Android "Open" action hands to the OS to pick a viewer
            // When the MIME type is resolved
            // Then it is a specific type, because application/octet-stream leaves the OS with no app that can open the file
            expect(getMimeType(fileExtension)).toBe(expectedMimeType);
        });

        it('should fall back to application/octet-stream for an unrecognized extension', () => {
            // Given an extension the helper does not know
            // When the MIME type is resolved
            // Then the generic binary type is returned
            expect(getMimeType('nope')).toBe('application/octet-stream');
        });
    });

    describe('getFileName', () => {
        it('should decode the last URL segment and replace illegal characters', () => {
            // Given an image URL whose file name is percent-encoded and contains a character illegal in file names
            const url = 'https://example.com/images/bank%20statement%3A2026.png?v=1#preview';

            // When the file name is read from it
            const fileName = getFileName(url);

            // Then it is decoded, stripped of the query and hash, and the illegal character is replaced
            expect(fileName).toBe('bank statement_2026.png');
        });

        it.each([
            ['a lone percent sign', 'https://example.com/images/100%.png', '100%.png'],
            ['an invalid escape', 'https://example.com/images/image%zz.png', 'image%zz.png'],
            ['a truncated multi-byte escape', 'https://example.com/images/price%E2%82.png', 'price%E2%82.png'],
            ['malformed encoding and illegal characters', 'https://example.com/images/a:b*100%.png', 'a_b_100%.png'],
        ])('should return the raw segment for %s instead of throwing', (_, url, expected) => {
            // Given an image URL from a chat message whose last segment has malformed percent-encoding, which
            // would otherwise throw while rendering the message
            // When the file name is read from it
            const fileName = getFileName(url);

            // Then the raw segment is returned, with illegal file name characters still replaced
            expect(fileName).toBe(expected);
        });
    });

    describe('getAttachmentDownloadID', () => {
        it.each([
            ['a chat attachment', 'https://www.expensify.com/chat-attachments/123/w_abc.mp4', '123_w_abc.mp4'],
            ['a chat attachment on staging with an auth token', 'https://www.expensify.com/staging/chat-attachments/123/w_abc.mp4?encryptedAuthToken=token', '123_w_abc.mp4'],
            ['another attachment of the same message', 'https://www.expensify.com/chat-attachments/123/w_def.png', '123_w_def.png'],
        ])('should identify %s by its message and file name', (_, url, expected) => {
            // Given the URL of a chat attachment, where one message can hold several attachments
            // When the ID that keys its download state is read from it
            const downloadID = getAttachmentDownloadID(url);

            // Then the ID names both the message and the file, without the query, so attachments of one message stay apart
            expect(downloadID).toBe(expected);
        });

        it.each([
            ['a receipt', 'https://www.expensify.com/receipts/w_abc.jpg'],
            ['a local file', 'blob:https://dev.new.expensify.com:8082/1b2c'],
            ['no URL', undefined],
        ])('should return undefined for %s', (_, url) => {
            // Given a file that is not a chat attachment, which has no shared download state
            // When the ID that keys its download state is read from it
            const downloadID = getAttachmentDownloadID(url);

            // Then there is no ID, so its download is tracked only by the screen that started it
            expect(downloadID).toBeUndefined();
        });
    });

    describe('getFileNameWithFallback', () => {
        it('should return the given file name when there is one', () => {
            expect(getFileNameWithFallback('statement.qfx', 'file:///tmp/other.csv', 'spreadsheet')).toEqual('statement.qfx');
        });

        it('should read the file name from the URI when the picker returns no name', () => {
            expect(getFileNameWithFallback(null, 'file:///private/var/mobile/Containers/Data/Application/ABC/tmp/statement.qfx', 'spreadsheet')).toEqual('statement.qfx');
        });

        it('should decode the file name read from the URI and replace illegal characters', () => {
            expect(getFileNameWithFallback(null, 'file:///tmp/bank%20statement%3A2026.qfx', 'spreadsheet')).toEqual('bank statement_2026.qfx');
        });

        it('should return the default file name when the URI has no extension either', () => {
            expect(getFileNameWithFallback(null, 'content://com.android.providers.media.documents/document/12345', 'spreadsheet')).toEqual('spreadsheet');
        });

        it('should return the default file name when both the name and the URI are empty', () => {
            expect(getFileNameWithFallback('', '', 'spreadsheet')).toEqual('spreadsheet');
        });
    });

    describe('appendTimeToFileName', () => {
        it('should append current time to the end of the file name', () => {
            const actualFileName = appendTimeToFileName('image.jpg');
            const expectedFileName = `image-${DateUtils.getDBTime()}.jpg`;
            expect(actualFileName).toEqual(expectedFileName.replaceAll(CONST.REGEX.ILLEGAL_FILENAME_CHARACTERS, '_'));
        });

        it('should append current time to the end of the file name without extension', () => {
            const actualFileName = appendTimeToFileName('image');
            const expectedFileName = `image-${DateUtils.getDBTime()}`;
            expect(actualFileName).toEqual(expectedFileName.replaceAll(CONST.REGEX.ILLEGAL_FILENAME_CHARACTERS, '_'));
        });

        describe('on Android', () => {
            let platformReplaceProperty: jest.ReplaceProperty<string>;

            beforeEach(() => {
                platformReplaceProperty = jest.replaceProperty(Platform, 'OS', 'android');
            });

            afterEach(() => {
                platformReplaceProperty.restore();
            });

            it('should truncate the file name to safe length when length exceeds the safe length', () => {
                const fileNameExceedingSafeLength = createFileNameFromLength({length: ANDROID_SAFE_FILE_NAME_LENGTH + 1, extension: 'doc'});

                const actualFileName = appendTimeToFileName(fileNameExceedingSafeLength);
                const expectedTruncatedFileName = `${createFileNameFromLength({length: ANDROID_SAFE_FILE_NAME_LENGTH - 24})}-${DateUtils.getDBTime()}.doc`;

                expect(actualFileName).toEqual(expectedTruncatedFileName.replace(CONST.REGEX.ILLEGAL_FILENAME_CHARACTERS, '_'));
            });
        });

        describe('on Non-Android', () => {
            const nonAndroidPlatforms = ['ios', 'macos', 'windows', 'web'] as const;

            describe.each(nonAndroidPlatforms)('%s', (platform) => {
                let platformReplaceProperty: jest.ReplaceProperty<string>;

                beforeEach(() => {
                    platformReplaceProperty = jest.replaceProperty(Platform, 'OS', platform);
                });

                afterEach(() => {
                    platformReplaceProperty.restore();
                });

                it('should not truncate the file name even when length exceeds the Android safe length', () => {
                    const fileNameExceedingAndroidSafeLength = createFileNameFromLength({length: ANDROID_SAFE_FILE_NAME_LENGTH + 1, extension: 'doc'});

                    const actualFileName = appendTimeToFileName(fileNameExceedingAndroidSafeLength);
                    const expectedFileName = `${createFileNameFromLength({length: ANDROID_SAFE_FILE_NAME_LENGTH + 1})}-${DateUtils.getDBTime()}.doc`;

                    expect(actualFileName).toEqual(expectedFileName.replace(CONST.REGEX.ILLEGAL_FILENAME_CHARACTERS, '_'));
                });
            });
        });
    });

    describe('getExportFileName', () => {
        it('builds the expensify_<name>_<id> filename, sanitizes and lowercases the export name', () => {
            expect(getExportFileName('Current view', '123abc')).toEqual('expensify_current_view_123abc.csv');
        });

        it('replaces every illegal character in the export name with an underscore', () => {
            expect(getExportFileName('All Data - expense level', 'abc')).toEqual('expensify_all_data_-_expense_level_abc.csv');
        });

        it('honors a custom extension', () => {
            expect(getExportFileName('Current view', 'abc', 'xlsx')).toEqual('expensify_current_view_abc.xlsx');
        });
    });

    describe('isErrorResponseForFileDownload', () => {
        it('treats a JSON response to a CSV download as an API error', () => {
            expect(isErrorResponseForFileDownload('application/json', 'expensify_export.csv')).toBe(true);
        });

        it('treats a JSON response to a PDF download as an API error', () => {
            // Given the API responded to a Wise receipt PDF download with JSON
            const contentType = 'application/json';

            // When checking whether the response is an error
            const isError = isErrorResponseForFileDownload(contentType, 'Wise_Receipt_123.pdf');

            // Then it is, since the command that returns the receipt only responds with JSON when it fails
            expect(isError).toBe(true);
        });

        it('accepts a JSON response to a file that only mentions the extension in its name', () => {
            // Given the API responded with JSON to a download whose file is JSON, although its name contains .pdf
            const contentType = 'application/json';

            // When checking whether the response is an error
            const isError = isErrorResponseForFileDownload(contentType, 'file.pdf.json');

            // Then it is the file, since only the extension at the end of the name says what file was asked for
            expect(isError).toBe(false);
        });

        it('accepts the response when it is the CSV file', () => {
            expect(isErrorResponseForFileDownload('text/csv', 'expensify_export.csv')).toBe(false);
        });

        it('accepts a JSON response to a download that is not a CSV', () => {
            expect(isErrorResponseForFileDownload('application/json', 'data.json')).toBe(false);
        });

        it('accepts the response when there is no file name to check', () => {
            expect(isErrorResponseForFileDownload('application/json')).toBe(false);
        });
    });

    describe('throwIfErrorResponseForFileDownload', () => {
        /** A download response, stubbed down to the parts the helper reads. */
        function createDownloadResponse({status = 200, contentType, jsonCodeHeader, body}: {status?: number; contentType?: string; jsonCodeHeader?: string; body?: unknown}): Response {
            const headers = new Map<string, string>();
            if (contentType) {
                headers.set('content-type', contentType);
            }
            if (jsonCodeHeader) {
                headers.set('X-JsonCode', jsonCodeHeader);
            }
            return createMock<Response>({
                ok: status >= 200 && status < 300,
                status,
                headers: {get: (name: string) => headers.get(name) ?? null},
                json: () => (body === undefined ? Promise.reject(new Error('The body is not JSON')) : Promise.resolve(body)),
            });
        }

        it('passes the response through when it is the file', async () => {
            // Given the API answered a CSV download with the CSV
            const response = createDownloadResponse({contentType: 'text/csv'});

            // When the response is checked
            const check = throwIfErrorResponseForFileDownload(response, 'expensify_export.csv');

            // Then it is not treated as an error, so the download goes on to save the file
            await expect(check).resolves.toBeUndefined();
        });

        it('reads the jsonCode from the body of an error returned with HTTP 200', async () => {
            // Given the API reported the oversized export in the body, which is how it answers a web download
            const response = createDownloadResponse({contentType: 'application/json', body: {jsonCode: 413}});

            // When the response is checked
            const check = throwIfErrorResponseForFileDownload(response, 'expensify_export.csv');

            // Then the code travels to the failure handler instead of being lost
            await expect(check).rejects.toMatchObject({metadata: {jsonCode: 413, httpStatus: 200}});
        });

        it('falls back to the X-JsonCode header when the body carries no code', async () => {
            // Given an error body without a jsonCode, on a same-origin download where the header is readable
            const response = createDownloadResponse({contentType: 'application/json', jsonCodeHeader: '413', body: {message: 'Too large'}});

            // When the response is checked
            const check = throwIfErrorResponseForFileDownload(response, 'expensify_export.csv');

            // Then the header supplies the code
            await expect(check).rejects.toMatchObject({metadata: {jsonCode: 413, httpStatus: 200}});
        });

        it('reports the HTTP status when the body is not JSON', async () => {
            // Given the server rejected the request outright, so there is no API error body to read
            const response = createDownloadResponse({status: 413, contentType: 'text/html'});

            // When the response is checked
            const check = throwIfErrorResponseForFileDownload(response, 'expensify_export.csv');

            // Then the status alone identifies the failure
            await expect(check).rejects.toMatchObject({metadata: {jsonCode: undefined, httpStatus: 413}});
        });

        it('rejects a failed status even when the download is not a CSV or PDF', async () => {
            // Given a failed download whose name tells the helper nothing, like an attachment
            const response = createDownloadResponse({status: 500, contentType: 'text/html'});

            // When the response is checked
            const check = throwIfErrorResponseForFileDownload(response, 'receipt.png');

            // Then the status still fails it, rather than saving the error body as the file
            await expect(check).rejects.toMatchObject({metadata: {httpStatus: 500}});
        });
    });

    describe('canvasFallback', () => {
        const mockCloseImageBitmap = jest.fn<ReturnType<ImageBitmap['close']>, Parameters<ImageBitmap['close']>>();
        const mockDrawImage = jest.fn();
        const mockCtx = createMock<CanvasRenderingContext2D>({
            drawImage: mockDrawImage,
        });
        let mockCanvas2DContext: CanvasRenderingContext2D | null;
        function mockCanvasGetContext(contextId: '2d', options?: CanvasRenderingContext2DSettings): CanvasRenderingContext2D | null;
        function mockCanvasGetContext(contextId: 'bitmaprenderer', options?: ImageBitmapRenderingContextSettings): ImageBitmapRenderingContext | null;
        function mockCanvasGetContext(contextId: 'webgl', options?: WebGLContextAttributes): WebGLRenderingContext | null;
        function mockCanvasGetContext(contextId: 'webgl2', options?: WebGLContextAttributes): WebGL2RenderingContext | null;
        function mockCanvasGetContext(contextId: Parameters<HTMLCanvasElement['getContext']>[0]): GPUCanvasContext | null;
        function mockCanvasGetContext(contextId: string, options?: unknown): RenderingContext | null;
        function mockCanvasGetContext(contextId: string): RenderingContext | GPUCanvasContext | null {
            return contextId === '2d' ? mockCanvas2DContext : null;
        }
        const productionGetContext: HTMLCanvasElement['getContext'] = mockCanvasGetContext;
        const mockCanvas = createMock<HTMLCanvasElement>({
            width: 0,
            height: 0,
            getContext: productionGetContext,
            toBlob: () => undefined,
        });
        let mockImageBitmap: ImageBitmap;
        let mockToBlob: jest.SpiedFunction<HTMLCanvasElement['toBlob']>;
        let mockCreateElement: jest.SpiedFunction<Document['createElement']>;
        let restoreCreateObjectURL: () => void;
        const mockCreateImageBitmap: typeof globalThis.createImageBitmap = () => Promise.resolve(mockImageBitmap);

        beforeEach(() => {
            jest.clearAllMocks();

            mockCanvas.width = 0;
            mockCanvas.height = 0;
            mockCanvas2DContext = mockCtx;
            mockImageBitmap = createMock<ImageBitmap>({
                width: 1000,
                height: 800,
                close: mockCloseImageBitmap,
            });

            if (typeof globalThis.URL.createObjectURL === 'function') {
                const mockCreateObjectURL = jest.spyOn(globalThis.URL, 'createObjectURL').mockReturnValue('blob:mock-url');
                restoreCreateObjectURL = () => mockCreateObjectURL.mockRestore();
            } else {
                globalThis.URL.createObjectURL = jest.fn<ReturnType<typeof URL.createObjectURL>, Parameters<typeof URL.createObjectURL>>().mockReturnValue('blob:mock-url');
                restoreCreateObjectURL = () => {
                    Reflect.deleteProperty(globalThis.URL, 'createObjectURL');
                };
            }

            mockToBlob = jest.spyOn(mockCanvas, 'toBlob');
            mockCreateElement = jest.spyOn(document, 'createElement').mockReturnValue(mockCanvas);
            globalThis.createImageBitmap = mockCreateImageBitmap;
        });

        afterEach(() => {
            mockToBlob.mockRestore();
            mockCreateElement.mockRestore();
            restoreCreateObjectURL();
            Reflect.deleteProperty(globalThis, 'createImageBitmap');
        });

        it('should reject when createImageBitmap is undefined', async () => {
            Reflect.deleteProperty(globalThis, 'createImageBitmap');

            const blob = new Blob(['test'], {type: 'image/heic'});

            await expect(canvasFallback(blob, 'test.heic')).rejects.toThrow('Canvas fallback not supported in this browser');
        });

        it('should successfully convert HEIC to JPEG', async () => {
            const blob = new Blob(['test'], {type: 'image/heic'});
            const mockBlob = new Blob(['converted'], {type: 'image/jpeg'});
            mockToBlob.mockImplementation((callback: (blob: Blob | null) => void) => callback(mockBlob));

            const result = await canvasFallback(blob, 'expense.heic');

            expect(result).toBeInstanceOf(File);
            expect(result.type).toBe(CONST.IMAGE_FILE_FORMAT.JPEG);
            expect(result.name).toBe('expense.jpg');
            expect(result).toHaveProperty('uri', 'blob:mock-url');
        });

        it('should scale down large images', async () => {
            const blob = new Blob(['test'], {type: 'image/heic'});
            mockImageBitmap = createMock<ImageBitmap>({width: 8192, height: 4000, close: mockCloseImageBitmap});

            const mockBlob = new Blob(['converted'], {type: 'image/jpeg'});
            mockToBlob.mockImplementation((callback: (blob: Blob | null) => void) => callback(mockBlob));

            await canvasFallback(blob, 'test.heic');

            expect(mockDrawImage).toHaveBeenCalledWith(mockImageBitmap, 0, 0, 4096, 2000);
            expect(mockToBlob).toHaveBeenCalledWith(expect.any(Function), CONST.IMAGE_FILE_FORMAT.JPEG, JPEG_QUALITY);
        });

        it('should keep the full size and free the decoded photo when asked not to reduce the size', async () => {
            // Given a photo larger than the canvas limit used for the smaller fallback copy
            const blob = new Blob(['test'], {type: 'image/heic'});
            mockImageBitmap = createMock<ImageBitmap>({width: 8192, height: 4000, close: mockCloseImageBitmap});

            const mockBlob = new Blob(['converted'], {type: 'image/jpeg'});
            mockToBlob.mockImplementation((callback: (blob: Blob | null) => void) => callback(mockBlob));

            // When the browser decoder is asked to keep the original size, as the first conversion attempt does
            await canvasFallback(blob, 'test.heic', false);

            // Then the JPEG keeps every pixel and the browser's default quality, as heic-to does, and the decoded photo and the canvas are released so a full-size photo doesn't stay in memory
            expect(mockDrawImage).toHaveBeenCalledWith(mockImageBitmap, 0, 0, 8192, 4000);
            expect(mockToBlob).toHaveBeenCalledWith(expect.any(Function), CONST.IMAGE_FILE_FORMAT.JPEG, undefined);
            expect(mockCloseImageBitmap).toHaveBeenCalledTimes(1);
            expect(mockCanvas.width).toBe(0);
            expect(mockCanvas.height).toBe(0);
        });

        it('should reject and free the decoded photo when canvas context is null', async () => {
            // Given a photo too large for the browser to give us a canvas context, like a 48 MP photo on an iPhone
            const blob = new Blob(['test'], {type: 'image/heic'});
            mockImageBitmap = createMock<ImageBitmap>({width: 8064, height: 6048, close: mockCloseImageBitmap});
            mockCanvas2DContext = null;

            // When the browser decoder is asked to keep the original size
            await expect(canvasFallback(blob, 'test.heic', false)).rejects.toThrow('Could not get canvas context');

            // Then the decoded photo is released, so it doesn't stay in memory while the other ways to convert the photo run
            expect(mockCloseImageBitmap).toHaveBeenCalledTimes(1);
        });

        it('should reject when toBlob returns null', async () => {
            const blob = new Blob(['test'], {type: 'image/heic'});
            mockToBlob.mockImplementation((callback: (blob: Blob | null) => void) => callback(null));

            await expect(canvasFallback(blob, 'test.heic')).rejects.toThrow('Canvas conversion failed - returned null blob');
        });
    });

    describe('getImageDimensionsAfterResize', () => {
        beforeEach(() => {
            jest.clearAllMocks();
        });

        describe('with file:// URLs (native)', () => {
            it('should return scaled dimensions for normal-sized images', async () => {
                jest.mocked(ImageSize.getSize).mockResolvedValue({width: 4000, height: 3000});

                const file = {uri: 'file://test.jpg', name: 'test.jpg', type: 'image/jpeg'};
                const result = await getImageDimensionsAfterResize(file);

                expect(result.width).toBeLessThanOrEqual(CONST.MAX_IMAGE_DIMENSION);
                expect(result.height).toBeLessThanOrEqual(CONST.MAX_IMAGE_DIMENSION);
            });

            it('should throw IMAGE_DIMENSIONS_TOO_LARGE error when image exceeds maximum pixel count', async () => {
                // 10000 x 6000 = 60 million pixels, which exceeds MAX_IMAGE_PIXEL_COUNT (50 million)
                jest.mocked(ImageSize.getSize).mockResolvedValue({width: 10000, height: 6000});

                const file = {uri: 'file://large-image.jpg', name: 'large-image.jpg', type: 'image/jpeg'};

                await expect(getImageDimensionsAfterResize(file)).rejects.toThrow(CONST.FILE_VALIDATION_ERRORS.IMAGE_DIMENSIONS_TOO_LARGE);
            });

            it('should not throw for images at exactly the maximum pixel count', async () => {
                // Exactly 50 million pixels (e.g., 10000 x 5000)
                jest.mocked(ImageSize.getSize).mockResolvedValue({width: 10000, height: 5000});

                const file = {uri: 'file://max-size.jpg', name: 'max-size.jpg', type: 'image/jpeg'};

                await expect(getImageDimensionsAfterResize(file)).resolves.toBeDefined();
            });
        });

        /* eslint-disable no-bitwise */
        describe('with blob: URLs (web) - file header parsing', () => {
            /**
             * Creates a mock JPEG blob with valid SOF0 marker containing specified dimensions.
             * JPEG structure: FF D8 (SOI) + FF E0 ... (APP0) + FF C0 (SOF0) with dimensions
             */
            const createMockJpegBlob = (width: number, height: number): Blob => {
                const bytes = new Uint8Array([
                    // SOI (Start of Image)
                    0xff,
                    0xd8,
                    // APP0 marker (minimal)
                    0xff,
                    0xe0,
                    0x00,
                    0x10,
                    0x4a,
                    0x46,
                    0x49,
                    0x46,
                    0x00,
                    0x01,
                    0x01,
                    0x00,
                    0x00,
                    0x01,
                    0x00,
                    0x01,
                    0x00,
                    0x00,
                    // SOF0 marker (baseline DCT)
                    0xff,
                    0xc0,
                    0x00,
                    0x0b, // segment length (11 bytes)
                    0x08, // precision (8 bits)
                    (height >> 8) & 0xff,
                    height & 0xff, // height (big-endian)
                    (width >> 8) & 0xff,
                    width & 0xff, // width (big-endian)
                    0x01, // number of components
                    0x01,
                    0x11,
                    0x00, // component data
                ]);
                return new Blob([bytes], {type: 'image/jpeg'});
            };

            /**
             * Creates a mock PNG blob with valid IHDR chunk containing specified dimensions.
             * PNG structure: 8-byte signature + IHDR chunk with dimensions
             */
            const createMockPngBlob = (width: number, height: number): Blob => {
                const bytes = new Uint8Array([
                    // PNG signature
                    0x89,
                    0x50,
                    0x4e,
                    0x47,
                    0x0d,
                    0x0a,
                    0x1a,
                    0x0a,
                    // IHDR chunk length (13 bytes)
                    0x00,
                    0x00,
                    0x00,
                    0x0d,
                    // IHDR chunk type
                    0x49,
                    0x48,
                    0x44,
                    0x52,
                    // Width (4 bytes, big-endian)
                    (width >> 24) & 0xff,
                    (width >> 16) & 0xff,
                    (width >> 8) & 0xff,
                    width & 0xff,
                    // Height (4 bytes, big-endian)
                    (height >> 24) & 0xff,
                    (height >> 16) & 0xff,
                    (height >> 8) & 0xff,
                    height & 0xff,
                    // Bit depth, color type, compression, filter, interlace
                    0x08,
                    0x06,
                    0x00,
                    0x00,
                    0x00,
                    // CRC (dummy)
                    0x00,
                    0x00,
                    0x00,
                    0x00,
                ]);
                return new Blob([bytes], {type: 'image/png'});
            };

            const mockFetchWithBlob = (blob: Blob) => {
                global.fetch = jest.fn().mockResolvedValue({
                    blob: () => Promise.resolve(blob),
                });
            };

            afterEach(() => {
                jest.restoreAllMocks();
            });

            it('should read dimensions from JPEG file header (SOF0 marker)', async () => {
                const jpegBlob = createMockJpegBlob(1920, 1080);
                mockFetchWithBlob(jpegBlob);

                const file = {uri: 'blob:http://localhost/test-jpeg', name: 'test.jpg', type: 'image/jpeg'};
                const result = await getImageDimensionsAfterResize(file);

                // Should scale down from 1920x1080 to fit MAX_IMAGE_DIMENSION
                expect(result.width).toBeLessThanOrEqual(CONST.MAX_IMAGE_DIMENSION);
                expect(result.height).toBeLessThanOrEqual(CONST.MAX_IMAGE_DIMENSION);
                // Verify fetch was called with the blob URL
                expect(global.fetch).toHaveBeenCalledWith('blob:http://localhost/test-jpeg');
            });

            it('should read dimensions from PNG file header (IHDR chunk)', async () => {
                const pngBlob = createMockPngBlob(2560, 1440);
                mockFetchWithBlob(pngBlob);

                const file = {uri: 'blob:http://localhost/test-png', name: 'test.png', type: 'image/png'};
                const result = await getImageDimensionsAfterResize(file);

                // Should scale down from 2560x1440 to fit MAX_IMAGE_DIMENSION
                expect(result.width).toBeLessThanOrEqual(CONST.MAX_IMAGE_DIMENSION);
                expect(result.height).toBeLessThanOrEqual(CONST.MAX_IMAGE_DIMENSION);
                expect(global.fetch).toHaveBeenCalledWith('blob:http://localhost/test-png');
            });

            it('should throw IMAGE_DIMENSIONS_TOO_LARGE for large JPEG via blob URL', async () => {
                // 17869 x 12802 = 228,758,938 pixels (exceeds 50MP limit)
                const largeJpegBlob = createMockJpegBlob(17869, 12802);
                mockFetchWithBlob(largeJpegBlob);

                const file = {uri: 'blob:http://localhost/large-image', name: 'large.jpg', type: 'image/jpeg'};

                await expect(getImageDimensionsAfterResize(file)).rejects.toThrow(CONST.FILE_VALIDATION_ERRORS.IMAGE_DIMENSIONS_TOO_LARGE);
            });

            it('should throw IMAGE_DIMENSIONS_TOO_LARGE for large PNG via blob URL', async () => {
                // 10000 x 6000 = 60 million pixels (exceeds 50MP limit)
                const largePngBlob = createMockPngBlob(10000, 6000);
                mockFetchWithBlob(largePngBlob);

                const file = {uri: 'blob:http://localhost/large-png', name: 'large.png', type: 'image/png'};

                await expect(getImageDimensionsAfterResize(file)).rejects.toThrow(CONST.FILE_VALIDATION_ERRORS.IMAGE_DIMENSIONS_TOO_LARGE);
            });

            it('should fallback to ImageSize.getSize when header parsing fails', async () => {
                // Create an invalid/unrecognized blob (not JPEG or PNG)
                const invalidBlob = new Blob([new Uint8Array([0x00, 0x00, 0x00, 0x00])], {type: 'image/webp'});
                mockFetchWithBlob(invalidBlob);
                jest.mocked(ImageSize.getSize).mockResolvedValue({width: 800, height: 600});

                const file = {uri: 'blob:http://localhost/unknown-format', name: 'test.webp', type: 'image/webp'};
                const result = await getImageDimensionsAfterResize(file);

                // Should fallback to ImageSize.getSize
                expect(ImageSize.getSize).toHaveBeenCalled();
                expect(result.width).toBeLessThanOrEqual(CONST.MAX_IMAGE_DIMENSION);
                expect(result.height).toBeLessThanOrEqual(CONST.MAX_IMAGE_DIMENSION);
            });

            it('should handle JPEG with SOF2 marker (progressive)', async () => {
                // Create JPEG with SOF2 (0xC2) marker instead of SOF0
                const bytes = new Uint8Array([
                    0xff,
                    0xd8, // SOI
                    0xff,
                    0xe0,
                    0x00,
                    0x10,
                    0x4a,
                    0x46,
                    0x49,
                    0x46,
                    0x00,
                    0x01,
                    0x01,
                    0x00,
                    0x00,
                    0x01,
                    0x00,
                    0x01,
                    0x00,
                    0x00, // APP0
                    0xff,
                    0xc2, // SOF2 (progressive DCT)
                    0x00,
                    0x0b,
                    0x08,
                    0x04,
                    0x38, // height = 1080 (0x0438)
                    0x07,
                    0x80, // width = 1920 (0x0780)
                    0x01,
                    0x01,
                    0x11,
                    0x00,
                ]);
                const progressiveJpegBlob = new Blob([bytes], {type: 'image/jpeg'});
                mockFetchWithBlob(progressiveJpegBlob);

                const file = {uri: 'blob:http://localhost/progressive-jpeg', name: 'progressive.jpg', type: 'image/jpeg'};
                const result = await getImageDimensionsAfterResize(file);

                expect(result.width).toBeLessThanOrEqual(CONST.MAX_IMAGE_DIMENSION);
                expect(result.height).toBeLessThanOrEqual(CONST.MAX_IMAGE_DIMENSION);
            });

            it('should not throw for images at exactly the maximum pixel count via blob URL', async () => {
                // Exactly 50 million pixels (e.g., 10000 x 5000)
                const maxSizeJpegBlob = createMockJpegBlob(10000, 5000);
                mockFetchWithBlob(maxSizeJpegBlob);

                const file = {uri: 'blob:http://localhost/max-size', name: 'max-size.jpg', type: 'image/jpeg'};

                await expect(getImageDimensionsAfterResize(file)).resolves.toBeDefined();
            });
        });
        /* eslint-enable no-bitwise */
    });

    describe('createFile', () => {
        afterEach(() => {
            jest.mocked(getPlatform).mockReset();
        });

        it('should keep the uri when cloning a File on web', () => {
            // Given a web File that carries a blob uri for previewing
            jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.WEB);
            const file = new File(['content'], 'image.jpeg', {type: 'image/jpeg'});
            file.uri = 'blob:http://localhost/image';

            const clonedFile = createFile(file);

            // Then the clone keeps the uri, because attachment previews read it to display the image
            expect(clonedFile).toBeInstanceOf(File);
            expect(clonedFile).not.toBe(file);
            expect(clonedFile.uri).toBe('blob:http://localhost/image');
            expect(clonedFile.name).toBe('image.jpeg');
            expect(clonedFile.type).toBe('image/jpeg');
        });

        it('should keep the uri when cloning a file on native', () => {
            jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.IOS);
            const file = new File(['content'], 'image.jpeg', {type: 'image/jpeg'});
            file.uri = 'file://image.jpeg';

            const clonedFile = createFile(file);

            expect(clonedFile).toEqual({uri: 'file://image.jpeg', name: 'image.jpeg', type: 'image/jpeg'});
        });

        it('should keep the width and height when creating a file on native', () => {
            // Given a native file that carries its dimensions
            jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.IOS);
            const file = Object.assign(new File(['content'], 'image.jpeg', {type: 'image/jpeg'}), {uri: 'file://image.jpeg', width: 4000, height: 3000});

            const clonedFile = createFile(file);

            // Then the dimensions are kept, because the optimistic attachment uses them to render at the right aspect ratio
            expect(clonedFile).toEqual({uri: 'file://image.jpeg', name: 'image.jpeg', type: 'image/jpeg', width: 4000, height: 3000});
        });

        it('should not add width and height keys on native when the dimensions are missing', () => {
            // Given a native file without dimensions
            jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.ANDROID);
            const file = Object.assign(new File(['content'], 'image.jpeg', {type: 'image/jpeg'}), {uri: 'file://image.jpeg', width: undefined, height: undefined});

            const clonedFile = createFile(file);

            // Then the keys are absent, because the optimistic HTML would otherwise write data-expensify-width="undefined"
            expect(clonedFile).not.toHaveProperty('width');
            expect(clonedFile).not.toHaveProperty('height');
        });
    });

    describe('resizeImageIfNeeded', () => {
        afterEach(() => {
            jest.mocked(getPlatform).mockReset();
            jest.mocked(getImageManipulator).mockReset();
        });

        it('should return a resized File with a uri on web when the image is larger than the max size', async () => {
            // Given an image on web that is larger than the max attachment size, and an image manipulator that returns a File with a blob uri
            jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.WEB);
            jest.mocked(ImageSize.getSize).mockResolvedValue({width: 6000, height: 4000});
            const resizedFile = new File(['resized'], 'large.jpeg', {type: 'image/jpeg'});
            resizedFile.uri = 'blob:http://localhost/resized';
            jest.mocked(getImageManipulator).mockResolvedValue(resizedFile);
            const file = {uri: 'file://large.jpg', name: 'large.jpg', type: 'image/jpeg', size: CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE + 1};

            const result = await resizeImageIfNeeded(file);

            // Then the result keeps the resized blob uri, so the attachment preview can load it instead of spinning forever
            expect(result).toBeInstanceOf(File);
            expect(result.uri).toBe('blob:http://localhost/resized');
        });

        it('should keep the resized width and height on native when the image is larger than the max size', async () => {
            // Given an image on iOS that is larger than the max attachment size, and an image manipulator that returns the resized dimensions
            jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.IOS);
            jest.mocked(ImageSize.getSize).mockResolvedValue({width: 6000, height: 4000});
            jest.mocked(getImageManipulator).mockResolvedValue(
                Object.assign(new File(['resized'], 'large.jpg', {type: 'image/jpeg'}), {uri: 'file://resized.jpg', width: 3000, height: 2000}),
            );
            const file = {uri: 'file://large.jpg', name: 'large.jpg', type: 'image/jpeg', size: CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE + 1};

            const result = await resizeImageIfNeeded(file);

            // Then the result keeps the resized dimensions, so the optimistic thumbnail doesn't jump from a square to the real aspect ratio
            expect(result).toEqual({uri: 'file://resized.jpg', name: 'large.jpg', type: 'image/jpeg', width: 3000, height: 2000});
        });

        it('should resize an image above the receipt limit', async () => {
            // Given a receipt that is too large for the server
            jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.IOS);
            jest.mocked(ImageSize.getSize).mockResolvedValue({width: 8000, height: 6000});
            jest.mocked(getImageManipulator).mockResolvedValue(Object.assign(new File(['resized'], 'receipt.jpg', {type: 'image/jpeg'}), {uri: 'file://resized.jpg'}));
            const file = {uri: 'file://receipt.jpg', name: 'receipt.jpg', type: 'image/jpeg', size: CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE + 1};

            // When it is resized against the receipt limit
            const result = await resizeImageIfNeeded(file, CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE);

            // Then it is resized instead of being uploaded over the receipt limit
            expect(getImageManipulator).toHaveBeenCalled();
            expect(result.uri).toBe('file://resized.jpg');
        });

        it('should not resize a 12 MiB receipt image', async () => {
            // Given a receipt above 10 MiB but below the server's 24 MiB limit
            const file = {uri: 'file://receipt.jpg', name: 'receipt.jpg', type: 'image/jpeg', size: 12 * 1024 * 1024};

            // When checking whether it needs resizing against the receipt limit
            const result = await resizeImageIfNeeded(file, CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE);

            // Then it retains its original quality because the server accepts its size
            expect(getImageManipulator).not.toHaveBeenCalled();
            expect(result).toBe(file);
        });

        it('should not resize a 12 MiB image when no limit is given', async () => {
            // Given a 12 MiB image sent as a regular attachment
            const file = {uri: 'file://photo.jpg', name: 'photo.jpg', type: 'image/jpeg', size: 12 * 1024 * 1024};

            // When it is resized without a limit
            const result = await resizeImageIfNeeded(file);

            // Then it is returned untouched, because attachments still use the 24 MiB limit
            expect(getImageManipulator).not.toHaveBeenCalled();
            expect(result).toBe(file);
        });
    });

    describe('getFileResolution', () => {
        const mockedGetImageResolution = jest.mocked(getImageResolution);

        beforeEach(() => {
            mockedGetImageResolution.mockReset();
            mockedGetImageResolution.mockResolvedValue({width: 100, height: 50});
        });

        it.each([
            ['a PDF', 'invoice.pdf', 'application/pdf'],
            ['a video', 'clip.mp4', 'video/mp4'],
        ])('does not try to decode %s as an image', async (_, name, type) => {
            // Given a non-image attachment, which on web only fails to decode after a blob URL has been made for it
            const file = {name, type, uri: 'blob:http://localhost/file'};

            // When its resolution is requested
            const resolution = await getFileResolution(file);

            // Then there is no resolution and no decode is attempted
            expect(resolution).toBeNull();
            expect(mockedGetImageResolution).not.toHaveBeenCalled();
        });

        it.each([
            ['an image with an image extension', 'photo.jpg', ''],
            ['a pasted image with only an image MIME type', 'pasted', 'image/png'],
        ])('reads the resolution of %s', async (_, name, type) => {
            // Given an image, recognized by either its extension or its MIME type
            const file = {name, type, uri: 'blob:http://localhost/image'};

            // When its resolution is requested
            const resolution = await getFileResolution(file);

            // Then it is decoded to read its size
            expect(resolution).toEqual({width: 100, height: 50});
            expect(mockedGetImageResolution).toHaveBeenCalledWith(file);
        });
    });

    describe('isHighResolutionImage', () => {
        it('should return false when resolution is null', () => {
            expect(isHighResolutionImage(null)).toBe(false);
        });

        it('should not treat narrow tall images under the safe pixel count as high resolution', () => {
            expect(isHighResolutionImage({width: 864, height: 24174})).toBe(false);
        });

        it('should not treat images at exactly the safe pixel count as high resolution', () => {
            expect(isHighResolutionImage({width: 10000, height: 5000})).toBe(false);
        });

        it('should treat images above the safe pixel count as high resolution', () => {
            expect(isHighResolutionImage({width: 10000, height: 5001})).toBe(true);
        });
    });

    describe('getFileValidationErrorText', () => {
        const mockTranslate: LocaleContextProps['translate'] = (path, ...parameters) => {
            parameters.some(() => false);
            return path;
        };

        it.each([
            [false, 'attachmentPicker.sizeExceededWithLimit'],
            [true, 'attachmentPicker.sizeLimitExceeded'],
        ])('uses the 24 MB receipt limit in the warning when multiple files is %s', (isValidatingMultipleFiles, translationKey) => {
            // Given a receipt size error for a single file or a batch
            const recordTranslation = jest.fn();
            const translate: LocaleContextProps['translate'] = (path, ...parameters) => {
                recordTranslation(path, ...parameters);
                return path;
            };

            // When formatting the warning
            getFileValidationErrorText(translate, {error: CONST.FILE_VALIDATION_ERRORS.FILE_TOO_LARGE, isValidatingMultipleFiles}, {isValidatingReceipt: true});

            // Then the displayed limit matches the new upload limit
            expect(recordTranslation).toHaveBeenCalledWith(translationKey, 24);
        });

        it('should return correct error text for IMAGE_DIMENSIONS_TOO_LARGE', () => {
            const result = getFileValidationErrorText(mockTranslate, {error: CONST.FILE_VALIDATION_ERRORS.IMAGE_DIMENSIONS_TOO_LARGE});

            expect(result.title).toBe('attachmentPicker.attachmentError');
            expect(result.reason).toBe('attachmentPicker.imageDimensionsTooLarge');
        });

        it('should return the folder-specific error text for a single folder', () => {
            const result = getFileValidationErrorText(mockTranslate, {error: CONST.FILE_VALIDATION_ERRORS.FOLDER_NOT_ALLOWED});

            expect(result.title).toBe('attachmentPicker.attachmentError');
            expect(result.reason).toBe('attachmentPicker.folderNotAllowedMessage');
        });

        it('should return the folder-specific error text when multiple items are selected', () => {
            const result = getFileValidationErrorText(mockTranslate, {
                error: CONST.FILE_VALIDATION_ERRORS.FOLDER_NOT_ALLOWED,
                isValidatingMultipleFiles: true,
            });

            expect(result.title).toBe('attachmentPicker.someFilesCantBeUploaded');
            expect(result.reason).toBe('attachmentPicker.folderNotAllowedMessage');
        });

        it('should return the generic selection error for an unreadable file instead of the corrupted-file copy', () => {
            // Given a file that could not be read, e.g. its OS file changed after it was pasted
            // When the error text is built
            const result = getFileValidationErrorText(mockTranslate, {error: CONST.FILE_VALIDATION_ERRORS.FILE_INVALID});

            // Then it asks the user to try again rather than calling the file corrupted
            expect(result.title).toBe('attachmentPicker.attachmentError');
            expect(result.reason).toBe('attachmentPicker.errorWhileSelectingAttachment');
        });

        it('should return empty strings for null validation error', () => {
            const result = getFileValidationErrorText(mockTranslate, null);

            expect(result.title).toBe('');
            expect(result.reason).toBe('');
        });
    });

    describe('isLabelledTiff', () => {
        it.each([
            ['an Android gallery DNG', {name: 'PXL_20260101.dng', type: 'image/x-adobe-dng'}],
            ['a document-picked DNG with an upper-case extension', {name: 'IMG_0001.DNG', type: 'image/x-adobe-dng'}],
            ['a DNG the platform gave no MIME type', {name: 'PXL_20260101.dng', type: null}],
            ['a TIFF by MIME type only', {name: 'scan', type: 'image/tiff'}],
            ['a .tif by extension only', {name: 'scan.tif', type: null}],
            ['a .tiff by extension only', {name: 'scan.tiff', type: undefined}],
        ])('recognizes %s', (description, file) => {
            // Given a file labelled as TIFF/DNG by at least one of its name or MIME type
            // When checked
            // Then it is treated as a TIFF/DNG so the picker transcodes it
            expect(isLabelledTiff(file)).toBe(true);
        });

        it.each([
            ['an iOS gallery pick relabelled as JPEG', {name: '1A2B.jpg', type: 'image/jpg'}],
            ['a HEIC', {name: 'photo.heic', type: 'image/heic'}],
            ['a PDF', {name: 'receipt.pdf', type: 'application/pdf'}],
            ['a file with no name or type', {name: null, type: null}],
            ['a file whose name merely contains the extension', {name: 'dng-notes.txt', type: 'text/plain'}],
        ])('does not match %s', (description, file) => {
            // Given a file that isn't labelled as TIFF/DNG (an iOS gallery pick has to be sniffed by magic bytes instead)
            // When checked
            // Then it is left alone
            expect(isLabelledTiff(file)).toBe(false);
        });
    });

    describe('isLabelledDng', () => {
        it.each([
            ['a DNG by extension', {name: 'IMG_0001.DNG', type: null}, true],
            ['a DNG by MIME type', {name: 'photo', type: 'image/x-adobe-dng'}, true],
            ['a plain TIFF', {name: 'scan.tiff', type: 'image/tiff'}, false],
            ['a JPEG', {name: 'photo.jpg', type: 'image/jpeg'}, false],
            ['nothing', {name: null, type: null}, false],
        ])('returns %s for %s', (description, file, expected) => {
            // Given a file label
            // When checked for DNG specifically
            // Then only DNGs match, since TIFFs are an accepted receipt format and must not be swept up with them
            expect(isLabelledDng(file)).toBe(expected);
        });
    });

    describe('getConvertedJpegFileName', () => {
        it.each([
            ['swaps a DNG extension for .jpg', 'IMG_0001.DNG', 'IMG_0001.jpg'],
            ['swaps a HEIC extension for .jpg', 'photo.heic', 'photo.jpg'],
            ['keeps a relabelled .jpg name as-is', 'D1F3.jpg', 'D1F3.jpg'],
            ['appends .jpg to a name with no extension', 'raw', 'raw.jpg'],
            ['keeps dots inside the base name', 'trip.day 2.dng', 'trip.day 2.jpg'],
        ])('%s', (description, originalFileName, expected) => {
            // Given the name the picker returned for an image about to be transcoded
            // When the JPEG's name is derived from it
            // Then the user's name is kept and only the extension changes, so the upload doesn't get the converter's random name
            expect(getConvertedJpegFileName(originalFileName, 'ABCD.jpg')).toBe(expected);
        });

        it.each([undefined, null, ''])('falls back to the converted file name when the picker gave %p', (originalFileName) => {
            // Given a picker that returned no file name
            // When the JPEG's name is derived
            // Then the name of the file the converter saved is used, since there is no picked name to keep
            expect(getConvertedJpegFileName(originalFileName, 'ABCD.jpg')).toBe('ABCD.jpg');
        });
    });

    describe('getDownloadFileName', () => {
        const source = 'https://staging.expensify.com/chat-attachments/123/w_9cb3daa39e7b4276ab18285ee51d65b461b38aa5.csv';

        it('leaves a name that already carries its extension alone', () => {
            // Given a display name that already ends in the stored file extension
            const displayName = 'PerDiem-2024-11-21_10_02_48.939.csv';

            // When the download name is built from it
            const downloadName = getDownloadFileName(displayName, source);

            // Then the name is used as is, with no second extension appended
            expect(downloadName).toBe('PerDiem-2024-11-21_10_02_48.939.csv');
        });

        it('takes the extension from the source when a rename dropped it', () => {
            // Given a label the author renamed to something without an extension
            const displayName = '1234';

            // When the download name is built from it
            const downloadName = getDownloadFileName(displayName, source);

            // Then the stored file extension is appended so the download still opens as a csv
            expect(downloadName).toBe('1234.csv');
        });

        it('appends the extension when the only dot in the name is not an extension', () => {
            // Given a label whose only dot is part of the text rather than an extension
            const displayName = 'Q3.2026 numbers';

            // When the download name is built from it
            const downloadName = getDownloadFileName(displayName, source);

            // Then the stored file extension is still appended
            expect(downloadName).toBe('Q3.2026 numbers.csv');
        });

        it('keeps the source extension even when the name ends in a different one', () => {
            // Given a label that ends in a different extension from the stored file
            const displayName = 'report.txt';

            // When the download name is built from it
            const downloadName = getDownloadFileName(displayName, source);

            // Then the stored file extension wins, since it is the real file type
            expect(downloadName).toBe('report.txt.csv');
        });

        it('matches the extension case-insensitively', () => {
            // Given a label that carries the stored file extension in upper case
            const displayName = 'report.CSV';

            // When the download name is built from it
            const downloadName = getDownloadFileName(displayName, source);

            // Then the extension is recognized and not appended again
            expect(downloadName).toBe('report.CSV');
        });

        it('leaves the name alone when the source has no extension either', () => {
            // Given a label without an extension, stored under a URL that has none to borrow
            const displayName = '1234';

            // When the download name is built from it
            const downloadName = getDownloadFileName(displayName, 'https://staging.expensify.com/chat-attachments/123/w_9cb3daa');

            // Then the name is left as is rather than gaining an empty extension
            expect(downloadName).toBe('1234');
        });
    });

    describe('getExtensionFromMimeType', () => {
        it('should return the primary extension registered for a known MIME type', () => {
            // Given a MIME type mime-db knows
            // When the extension is looked up
            // Then the first registered extension is returned
            expect(getExtensionFromMimeType('video/mp4')).toBe('mp4');
            expect(getExtensionFromMimeType('image/jpeg')).toBe('jpeg');
            expect(getExtensionFromMimeType('application/pdf')).toBe('pdf');
        });

        it('should return mov for a QuickTime video', () => {
            // Given the QuickTime MIME type, which mime-db lists as `qt` first
            // When the extension is looked up
            // Then `mov` is returned, because `Str.isVideo` doesn't recognize `qt` and the file would render as a generic file
            expect(getExtensionFromMimeType('video/quicktime')).toBe('mov');
        });

        it('should return undefined for an unknown or missing MIME type', () => {
            // Given a MIME type that is unregistered, empty or undefined
            // When the extension is looked up
            // Then nothing is returned, so callers can decide their own fallback rather than guess wrong
            expect(getExtensionFromMimeType('application/not-a-real-type')).toBeUndefined();
            expect(getExtensionFromMimeType('')).toBeUndefined();
            expect(getExtensionFromMimeType(undefined)).toBeUndefined();
        });
    });

    describe('appendExtensionFromMimeType', () => {
        it('should add the extension when the name has none', () => {
            // Given a name with no extension, as an Android content:// URI or a null picker name produces
            // When the MIME type is known
            // Then the extension is recovered so the downloaded file is not a generic document
            expect(appendExtensionFromMimeType('1000000042', 'video/mp4')).toBe('1000000042.mp4');
            expect(appendExtensionFromMimeType(CONST.DEFAULT_ATTACHMENT_FILENAME, 'video/mp4')).toBe(`${CONST.DEFAULT_ATTACHMENT_FILENAME}.mp4`);
        });

        it('should leave a name that already has an extension alone', () => {
            // Given a name that already carries an extension
            // When the MIME type disagrees with it
            // Then the original name wins, because the picker's name is more trustworthy than the MIME type
            expect(appendExtensionFromMimeType('recording.mov', 'video/mp4')).toBe('recording.mov');
        });

        it('should leave the name alone when the MIME type cannot be resolved', () => {
            // Given a name with no extension
            // When the MIME type is unknown, empty or undefined
            // Then no extension is invented, because a wrong extension is worse than none
            expect(appendExtensionFromMimeType('1000000042', 'application/not-a-real-type')).toBe('1000000042');
            expect(appendExtensionFromMimeType('1000000042', '')).toBe('1000000042');
            expect(appendExtensionFromMimeType('1000000042', undefined)).toBe('1000000042');
        });

        it('should leave the name alone for application/octet-stream instead of adding .bin', () => {
            // Given a name with no extension whose MIME type is the generic one the Android document picker reports
            // When the extension is recovered
            // Then no meaningless .bin extension is added
            expect(appendExtensionFromMimeType('1000000042', 'application/octet-stream')).toBe('1000000042');
        });

        it('should return an empty name unchanged', () => {
            // Given no name at all
            // When an extension is requested
            // Then nothing is produced, since a bare ".mp4" is not a usable file name
            expect(appendExtensionFromMimeType('', 'video/mp4')).toBe('');
        });
    });
});
