import type {HeicConverterFunction} from '@libs/fileDownload/heicConverter/types';

import createMock from '../utils/createMock';

const mockCanvasFallback = jest.fn<Promise<File>, [Blob, string]>();

jest.mock('heic-to/csp', () => {
    throw new Error('Loading chunk heicTo failed.');
});
jest.mock('@libs/fileDownload/FileUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/fileDownload/FileUtils'),
    canvasFallback: (blob: Blob, fileName: string) => mockCanvasFallback(blob, fileName),
}));

// Jest resolves the native variant by default.
const convertHeicImage = jest.requireActual<{default: HeicConverterFunction}>('@libs/fileDownload/heicConverter/index.ts').default;

describe('convertHeicImage (web)', () => {
    const originalFetch = global.fetch;

    afterAll(() => {
        global.fetch = originalFetch;
    });

    it('falls back to the browser decoding the photo when heic-to cannot be loaded', async () => {
        // Given a heic-to chunk that fails to load
        const photo = new Blob(['heic bytes'], {type: 'image/heic'});
        global.fetch = jest.fn(() => Promise.resolve(createMock<Response>({blob: () => Promise.resolve(photo)})));
        const converted = new File(['jpeg bytes'], 'photo.jpg', {type: 'image/jpeg'});
        mockCanvasFallback.mockResolvedValueOnce(converted);
        const onSuccess = jest.fn();
        const onError = jest.fn();

        // When a HEIC photo is converted
        await new Promise<void>((resolve) => {
            convertHeicImage({uri: 'blob:photo', name: 'photo.heic'}, {onSuccess, onError, onFinish: resolve});
        });

        // Then the canvas fallback converts it
        expect(mockCanvasFallback).toHaveBeenCalledWith(expect.any(File), 'photo.heic');
        expect(onSuccess).toHaveBeenCalledWith(converted);
        expect(onError).not.toHaveBeenCalled();
    });
});
