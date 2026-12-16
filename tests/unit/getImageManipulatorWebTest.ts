import type ImageManipulatorConfig from '@libs/fileDownload/getImageManipulator/type';

import createMock from '../utils/createMock';

// Jest resolves `index.native.ts` first, so the web implementation is loaded by its explicit path.
const getImageManipulator = jest.requireActual<{
    default: (config: ImageManipulatorConfig) => Promise<File>;
}>('@libs/fileDownload/getImageManipulator/index.web.ts').default;

const FILE_URI = 'blob:https://new.expensify.com/source-receipt';
const RESIZED_FILE_URI = 'blob:https://new.expensify.com/resized-receipt';

/** Stands in for jsdom's Image, which never loads a source, so the <img> fallback can be driven from the test. */
class MockImage {
    static shouldLoad = true;

    static lastCreated: MockImage | undefined;

    crossOrigin: string | null = null;

    onload: (() => void) | null = null;

    onerror: (() => void) | null = null;

    private source = '';

    constructor() {
        MockImage.lastCreated = this;
    }

    get src(): string {
        return this.source;
    }

    set src(value: string) {
        this.source = value;
        if (MockImage.shouldLoad) {
            this.onload?.();
            return;
        }
        this.onerror?.();
    }
}

describe('getImageManipulator (web)', () => {
    const sourceBlob = new Blob(['source-image'], {type: 'image/jpeg'});
    const mockCloseImageBitmap = jest.fn<void, []>();
    const mockImageBitmap = createMock<ImageBitmap>({
        width: 4032,
        height: 3024,
        close: mockCloseImageBitmap,
    });
    const mockCreateImageBitmap = jest.fn<Promise<ImageBitmap>, []>();
    const mockDrawImage = jest.fn();
    const mockContext = createMock<CanvasRenderingContext2D>({
        drawImage: mockDrawImage,
        imageSmoothingEnabled: false,
        imageSmoothingQuality: 'low',
    });
    const mockCreateObjectURL = jest.fn<string, [Blob | MediaSource]>(() => RESIZED_FILE_URI);
    const mockRevokeObjectURL = jest.fn<void, [string]>();
    const originalURLDescriptors = {
        createObjectURL: Object.getOwnPropertyDescriptor(URL, 'createObjectURL'),
        revokeObjectURL: Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL'),
    };
    const originalImageDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'Image');
    const originalGetContextDescriptor = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext');

    let fetchSpy: jest.SpiedFunction<typeof fetch>;
    let createElementSpy: jest.SpiedFunction<Document['createElement']>;
    let canvasContext: CanvasRenderingContext2D | null;
    let toBlobSpy: jest.SpiedFunction<HTMLCanvasElement['toBlob']>;
    let canvasSizeAtEncode: {width: number; height: number} | undefined;

    function getCreatedCanvas(): HTMLCanvasElement {
        const canvas: unknown = createElementSpy.mock.results.at(0)?.value;
        if (!(canvas instanceof HTMLCanvasElement)) {
            throw new Error('No canvas was created');
        }
        return canvas;
    }

    function restoreProperty(target: typeof globalThis | typeof URL, key: string, descriptor: PropertyDescriptor | undefined) {
        if (descriptor) {
            Object.defineProperty(target, key, descriptor);
            return;
        }
        Reflect.deleteProperty(target, key);
    }

    function encodeWith(blob: Blob | null) {
        toBlobSpy.mockImplementation((callback) => {
            const canvas = getCreatedCanvas();
            canvasSizeAtEncode = {width: canvas.width, height: canvas.height};
            callback(blob);
        });
    }

    beforeEach(() => {
        jest.clearAllMocks();
        canvasSizeAtEncode = undefined;
        MockImage.shouldLoad = true;
        MockImage.lastCreated = undefined;

        mockCreateImageBitmap.mockResolvedValue(mockImageBitmap);
        globalThis.createImageBitmap = mockCreateImageBitmap;
        Object.defineProperty(globalThis, 'Image', {
            value: MockImage,
            configurable: true,
            writable: true,
        });
        Object.defineProperty(URL, 'createObjectURL', {
            value: mockCreateObjectURL,
            configurable: true,
            writable: true,
        });
        Object.defineProperty(URL, 'revokeObjectURL', {
            value: mockRevokeObjectURL,
            configurable: true,
            writable: true,
        });

        fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
            createMock<Response>({
                ok: true,
                status: 200,
                blob: () => Promise.resolve(sourceBlob),
            }),
        );
        canvasContext = mockContext;
        // jsdom has no 2D canvas, so canvases get a stub context the test controls.
        Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
            value: () => canvasContext,
            configurable: true,
            writable: true,
        });
        createElementSpy = jest.spyOn(document, 'createElement');
        toBlobSpy = jest.spyOn(HTMLCanvasElement.prototype, 'toBlob');
        encodeWith(new Blob(['resized-jpeg'], {type: 'image/jpeg'}));
    });

    afterEach(() => {
        fetchSpy.mockRestore();
        createElementSpy.mockRestore();
        toBlobSpy.mockRestore();
        if (originalGetContextDescriptor) {
            Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', originalGetContextDescriptor);
        }
        Reflect.deleteProperty(globalThis, 'createImageBitmap');
        restoreProperty(globalThis, 'Image', originalImageDescriptor);
        restoreProperty(URL, 'createObjectURL', originalURLDescriptors.createObjectURL);
        restoreProperty(URL, 'revokeObjectURL', originalURLDescriptors.revokeObjectURL);
    });

    it('resizes with one canvas draw and one JPEG encode, then frees the decoded image and the canvas', async () => {
        // Given a large receipt that the browser can decode off the main thread with createImageBitmap
        const config = {
            fileUri: FILE_URI,
            width: 2400,
            height: 1800,
            fileName: 'receipt.jpg',
        };

        // When the receipt is resized
        const resizedFile = await getImageManipulator(config);

        // Then the source is decoded once, upright, and drawn once at the target size with high quality smoothing
        expect(fetchSpy).toHaveBeenCalledWith(FILE_URI);
        expect(mockCreateImageBitmap).toHaveBeenCalledWith(sourceBlob, {
            imageOrientation: 'from-image',
        });
        expect(mockDrawImage).toHaveBeenCalledTimes(1);
        expect(mockDrawImage).toHaveBeenCalledWith(mockImageBitmap, 0, 0, 2400, 1800);
        expect(mockContext.imageSmoothingEnabled).toBe(true);
        expect(mockContext.imageSmoothingQuality).toBe('high');

        // Then it is encoded straight to JPEG from a canvas of the target size, with no other encode
        expect(toBlobSpy).toHaveBeenCalledTimes(1);
        expect(toBlobSpy).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.9);
        expect(canvasSizeAtEncode).toEqual({width: 2400, height: 1800});

        // Then the full-size bitmap is closed before the encode starts, and the canvas memory is released afterwards
        expect(mockCloseImageBitmap).toHaveBeenCalledTimes(1);
        expect(mockCloseImageBitmap.mock.invocationCallOrder.at(0) ?? Number.POSITIVE_INFINITY).toBeLessThan(toBlobSpy.mock.invocationCallOrder.at(0) ?? 0);
        expect(getCreatedCanvas().width).toBe(0);
        expect(getCreatedCanvas().height).toBe(0);

        // Then callers get the same JPEG file as before, and the only object URL created is the one returned with it
        expect(resizedFile).toBeInstanceOf(File);
        expect(resizedFile.name).toBe('receipt.jpg.jpeg');
        expect(resizedFile.type).toBe('image/jpeg');
        expect(resizedFile.uri).toBe(RESIZED_FILE_URI);
        expect(mockCreateObjectURL).toHaveBeenCalledTimes(1);
        expect(mockCreateObjectURL).toHaveBeenCalledWith(resizedFile);

        // Then the caller's source URI is left alone, since the caller still owns it
        expect(mockRevokeObjectURL).not.toHaveBeenCalled();
    });

    it('rounds fractional target dimensions to whole pixels', async () => {
        // Given target dimensions computed from a scale factor, which are not whole numbers
        const config = {
            fileUri: FILE_URI,
            width: 1199.6,
            height: 899.4,
            fileName: 'receipt.jpg',
        };

        // When the receipt is resized
        await getImageManipulator(config);

        // Then the canvas and the draw use the rounded size, because a canvas only has whole pixels
        expect(mockDrawImage).toHaveBeenCalledWith(mockImageBitmap, 0, 0, 1200, 899);
        expect(canvasSizeAtEncode).toEqual({width: 1200, height: 899});
    });

    it('falls back to an image element when createImageBitmap is not available', async () => {
        // Given a browser without createImageBitmap
        Reflect.deleteProperty(globalThis, 'createImageBitmap');

        // When the receipt is resized
        const resizedFile = await getImageManipulator({
            fileUri: FILE_URI,
            width: 2400,
            height: 1800,
            fileName: 'receipt.jpg',
        });

        // Then the source is loaded through an image element without fetching it, and still drawn and encoded once
        expect(fetchSpy).not.toHaveBeenCalled();
        expect(MockImage.lastCreated?.src).toBe(FILE_URI);
        expect(MockImage.lastCreated?.crossOrigin).toBe('anonymous');
        expect(mockDrawImage).toHaveBeenCalledWith(MockImage.lastCreated, 0, 0, 2400, 1800);
        expect(toBlobSpy).toHaveBeenCalledTimes(1);
        expect(resizedFile.uri).toBe(RESIZED_FILE_URI);
        expect(getCreatedCanvas().width).toBe(0);
    });

    it('falls back to an image element when createImageBitmap cannot decode the source', async () => {
        // Given a browser whose createImageBitmap rejects the source format
        mockCreateImageBitmap.mockRejectedValue(new Error('The source image could not be decoded'));

        // When the receipt is resized
        await getImageManipulator({
            fileUri: FILE_URI,
            width: 2400,
            height: 1800,
            fileName: 'receipt.jpg',
        });

        // Then the resize still completes through the image element
        expect(mockDrawImage).toHaveBeenCalledWith(MockImage.lastCreated, 0, 0, 2400, 1800);
        expect(mockCloseImageBitmap).not.toHaveBeenCalled();
    });

    it('falls back to an image element when the source cannot be fetched', async () => {
        // Given a source URI that the fetch API answers with an error status
        fetchSpy.mockResolvedValue(createMock<Response>({ok: false, status: 404}));

        // When the receipt is resized
        await getImageManipulator({
            fileUri: FILE_URI,
            width: 2400,
            height: 1800,
            fileName: 'receipt.jpg',
        });

        // Then the bitmap path is skipped and the image element is used instead
        expect(mockCreateImageBitmap).not.toHaveBeenCalled();
        expect(mockDrawImage).toHaveBeenCalledWith(MockImage.lastCreated, 0, 0, 2400, 1800);
    });

    it('rejects when the image element cannot load the source either', async () => {
        // Given a source that neither decode path can read
        Reflect.deleteProperty(globalThis, 'createImageBitmap');
        MockImage.shouldLoad = false;

        // When the receipt is resized
        const resizePromise = getImageManipulator({
            fileUri: FILE_URI,
            width: 2400,
            height: 1800,
            fileName: 'receipt.jpg',
        });

        // Then the caller gets an error and no canvas or object URL is created
        await expect(resizePromise).rejects.toThrow('Failed to load image for resizing');
        expect(createElementSpy).not.toHaveBeenCalled();
        expect(mockCreateObjectURL).not.toHaveBeenCalled();
    });

    it('rejects without decoding when the file URI is missing', async () => {
        // Given a file without a URI
        const config = {
            fileUri: '',
            width: 2400,
            height: 1800,
            fileName: 'receipt.jpg',
        };

        // When the receipt is resized
        const resizePromise = getImageManipulator(config);

        // Then it fails before any work starts
        await expect(resizePromise).rejects.toThrow('Missing file URI for image resize');
        expect(fetchSpy).not.toHaveBeenCalled();
        expect(createElementSpy).not.toHaveBeenCalled();
    });

    it.each([
        ['zero width', 0, 1800],
        ['negative height', 2400, -1],
        ['non-finite width', Number.NaN, 1800],
        ['infinite height', 2400, Number.POSITIVE_INFINITY],
    ])('rejects without decoding when the target size has %s', async (_description, width, height) => {
        // Given target dimensions that cannot size a canvas
        const config = {
            fileUri: FILE_URI,
            width,
            height,
            fileName: 'receipt.jpg',
        };

        // When the receipt is resized
        const resizePromise = getImageManipulator(config);

        // Then it fails before any work starts
        await expect(resizePromise).rejects.toThrow('Invalid dimensions for image resize');
        expect(fetchSpy).not.toHaveBeenCalled();
        expect(createElementSpy).not.toHaveBeenCalled();
    });

    it('rejects and still frees the bitmap and the canvas when no 2D context is available', async () => {
        // Given a browser that cannot create a 2D canvas context
        canvasContext = null;

        // When the receipt is resized
        const resizePromise = getImageManipulator({
            fileUri: FILE_URI,
            width: 2400,
            height: 1800,
            fileName: 'receipt.jpg',
        });

        // Then the caller gets an error, and the decoded image and the canvas memory are still released
        await expect(resizePromise).rejects.toThrow('Failed to create 2D canvas context');
        expect(mockCloseImageBitmap).toHaveBeenCalledTimes(1);
        expect(getCreatedCanvas().width).toBe(0);
        expect(getCreatedCanvas().height).toBe(0);
        expect(toBlobSpy).not.toHaveBeenCalled();
        expect(mockCreateObjectURL).not.toHaveBeenCalled();
    });

    it.each([
        ['no blob', null],
        ['an empty blob', new Blob([], {type: 'image/jpeg'})],
    ])('rejects and still frees the canvas when the JPEG encode returns %s', async (_description, encodedBlob) => {
        // Given a JPEG encode that fails to produce any image data
        encodeWith(encodedBlob);

        // When the receipt is resized
        const resizePromise = getImageManipulator({
            fileUri: FILE_URI,
            width: 2400,
            height: 1800,
            fileName: 'receipt.jpg',
        });

        // Then the caller gets an error, no object URL is created, and the decoded image and canvas memory are released
        await expect(resizePromise).rejects.toThrow('Failed to encode resized image');
        expect(mockCreateObjectURL).not.toHaveBeenCalled();
        expect(mockCloseImageBitmap).toHaveBeenCalledTimes(1);
        expect(getCreatedCanvas().width).toBe(0);
        expect(getCreatedCanvas().height).toBe(0);
    });
});
