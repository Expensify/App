import type {HeicConverterFunction} from '@libs/fileDownload/heicConverter/types';

const mockHeicTo = jest.fn<Promise<Blob>, []>();
const mockCanvasFallback = jest.fn<Promise<File>, [Blob, string, boolean?]>();

jest.mock('heic-to/csp', () => ({
    heicTo: () => mockHeicTo(),
    isHeic: () => Promise.resolve(true),
}));
jest.mock('@libs/fileDownload/FileUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/fileDownload/FileUtils'),
    canvasFallback: (blob: Blob, fileName: string, shouldReduceSize?: boolean) => mockCanvasFallback(blob, fileName, shouldReduceSize),
}));

// Jest resolves the native variant by default.
const convertHeicImage = jest.requireActual<{default: HeicConverterFunction}>('@libs/fileDownload/heicConverter/index.ts').default;

const heicFile = {uri: 'blob:photo', name: 'photo.heic', type: 'image/heic', size: 1024};
const convert = () =>
    new Promise((resolve, reject) => {
        convertHeicImage(heicFile, {onSuccess: resolve, onError: reject});
    });

describe('convertHeicImage (web)', () => {
    const originalFetch = global.fetch;

    beforeEach(() => {
        jest.clearAllMocks();
        global.fetch = jest.fn().mockResolvedValue({blob: () => Promise.resolve(new Blob(['heic'], {type: 'image/heic'}))});
        jest.spyOn(URL, 'createObjectURL').mockReturnValue('blob:converted');
        mockHeicTo.mockResolvedValue(new Blob(['jpeg'], {type: 'image/jpeg'}));
    });

    afterAll(() => {
        global.fetch = originalFetch;
        jest.restoreAllMocks();
    });

    it('uses the photo decoded by the browser at full size, without heic-to', async () => {
        // Given a browser that can decode HEIC itself, like Safari
        const jpeg = new File(['jpeg'], 'photo.jpg', {type: 'image/jpeg'});
        mockCanvasFallback.mockResolvedValueOnce(jpeg);

        // When a HEIC photo is converted
        await expect(convert()).resolves.toBe(jpeg);

        // Then the browser's full-size JPEG is used and the slower heic-to library never runs
        expect(mockCanvasFallback).toHaveBeenCalledWith(expect.anything(), 'photo.heic', false);
        expect(mockHeicTo).not.toHaveBeenCalled();
    });

    it('uses heic-to when the browser cannot decode the photo', async () => {
        // Given a browser that cannot decode HEIC, like Chrome, so its decoder rejects the photo
        mockCanvasFallback.mockRejectedValueOnce(new Error('The source image could not be decoded.'));

        // When a HEIC photo is converted
        await expect(convert()).resolves.toMatchObject({name: 'photo.jpg', uri: 'blob:converted'});

        // Then heic-to converts it as before, without another browser attempt
        expect(mockHeicTo).toHaveBeenCalledTimes(1);
        expect(mockCanvasFallback).toHaveBeenCalledTimes(1);
    });

    it('makes the photo smaller when both the full size and heic-to fail', async () => {
        // Given a photo too large for a full-size canvas, which heic-to also fails to convert
        const jpeg = new File(['jpeg'], 'photo.jpg', {type: 'image/jpeg'});
        mockCanvasFallback.mockRejectedValueOnce(new Error('Canvas conversion failed - returned null blob')).mockResolvedValueOnce(jpeg);
        mockHeicTo.mockRejectedValueOnce(new Error("Can't convert canvas to blob."));

        // When the photo is converted
        await expect(convert()).resolves.toBe(jpeg);

        // Then the last attempt uses the default smaller size, which still fits the canvas limit
        expect(mockCanvasFallback).toHaveBeenLastCalledWith(expect.anything(), 'photo.heic', undefined);
    });

    it('reports one error when the browser, heic-to and the smaller copy all fail', async () => {
        // Given a photo that none of the three ways can convert
        const error = new Error('Canvas conversion failed - returned null blob');
        mockCanvasFallback.mockRejectedValueOnce(new Error('The source image could not be decoded.')).mockRejectedValueOnce(error);
        mockHeicTo.mockRejectedValueOnce(new Error("Can't convert canvas to blob."));
        jest.spyOn(console, 'error').mockImplementation(() => {});
        const onSuccess = jest.fn();
        const onError = jest.fn();
        const onFinish = jest.fn();

        // When the photo is converted
        await new Promise<void>((resolve) => {
            convertHeicImage(heicFile, {
                onSuccess,
                onError,
                onFinish: () => {
                    onFinish();
                    resolve();
                },
            });
        });

        // Then the user gets the error once and the loader is hidden once, as before this change
        expect(onSuccess).not.toHaveBeenCalled();
        expect(onError).toHaveBeenCalledTimes(1);
        expect(onError).toHaveBeenCalledWith(error, heicFile);
        expect(onFinish).toHaveBeenCalledTimes(1);
    });
});
