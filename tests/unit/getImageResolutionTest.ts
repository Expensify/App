import type {GetImageResolution} from '@libs/fileDownload/types';

// Jest resolves the native variant by default, so the web implementation is loaded by its file name
const getImageResolution = jest.requireActual<{default: GetImageResolution}>('../../src/libs/fileDownload/getImageResolution.ts').default;

const BLOB_URL = 'blob:http://localhost/image';

class MockImage {
    static instances: MockImage[] = [];

    naturalWidth = 0;

    naturalHeight = 0;

    src = '';

    onload: (() => void) | null = null;

    onerror: ((error: unknown) => void) | null = null;

    constructor() {
        MockImage.instances.push(this);
    }
}

describe('getImageResolution (web)', () => {
    const originalImage = global.Image;
    let createObjectURLSpy: jest.SpyInstance;
    let revokeObjectURLSpy: jest.SpyInstance;

    beforeEach(() => {
        MockImage.instances = [];
        global.Image = MockImage as unknown as typeof Image;
        createObjectURLSpy = jest.spyOn(URL, 'createObjectURL').mockReturnValue(BLOB_URL);
        revokeObjectURLSpy = jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    });

    afterEach(() => {
        global.Image = originalImage;
        createObjectURLSpy.mockRestore();
        revokeObjectURLSpy.mockRestore();
    });

    it('releases the blob URL after reading the size of an image', async () => {
        // Given an image that the browser decodes
        const promise = getImageResolution(new File(['image'], 'photo.jpg', {type: 'image/jpeg'}));
        const image = MockImage.instances.at(0);
        if (image) {
            image.naturalWidth = 640;
            image.naturalHeight = 480;
        }

        // When it finishes loading
        image?.onload?.();

        // Then its size is returned and the blob URL made to load it is released
        await expect(promise).resolves.toEqual({width: 640, height: 480});
        expect(revokeObjectURLSpy).toHaveBeenCalledWith(BLOB_URL);
    });

    it('releases the blob URL when the file cannot be decoded as an image', async () => {
        // Given a file the browser can't decode as an image, like a corrupted photo
        const promise = getImageResolution(new File(['not an image'], 'photo.jpg', {type: 'image/jpeg'}));
        const error = new Event('error');

        // When decoding fails
        MockImage.instances.at(0)?.onerror?.(error);

        // Then the error is passed on, and the blob URL is still released so the file isn't kept in memory until the tab closes
        await expect(promise).rejects.toBe(error);
        expect(revokeObjectURLSpy).toHaveBeenCalledWith(BLOB_URL);
    });
});
