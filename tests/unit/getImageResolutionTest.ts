import type {GetImageResolution} from '@libs/fileDownload/types';

// Jest resolves the native variant by default, so the web implementation is loaded by its file name
const getImageResolution = jest.requireActual<{default: GetImageResolution}>('../../src/libs/fileDownload/getImageResolution.web.ts').default;

const BLOB_URL = 'blob:http://localhost/image';

describe('getImageResolution (web)', () => {
    let loadingImages: HTMLImageElement[];
    let srcSetterSpy: jest.SpyInstance;
    let createObjectURLSpy: jest.SpyInstance;
    let revokeObjectURLSpy: jest.SpyInstance;

    beforeEach(() => {
        loadingImages = [];
        // jsdom never loads images, so record each image that starts loading and fire its load or error event by hand
        srcSetterSpy = jest.spyOn(HTMLImageElement.prototype, 'src', 'set').mockImplementation(function recordLoadingImage(this: HTMLImageElement) {
            loadingImages.push(this);
        });
        createObjectURLSpy = jest.spyOn(URL, 'createObjectURL').mockReturnValue(BLOB_URL);
        revokeObjectURLSpy = jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    });

    afterEach(() => {
        srcSetterSpy.mockRestore();
        createObjectURLSpy.mockRestore();
        revokeObjectURLSpy.mockRestore();
    });

    it('releases the blob URL after reading the size of an image', async () => {
        // Given an image that the browser decodes
        const promise = getImageResolution(new File(['image'], 'photo.jpg', {type: 'image/jpeg'}));
        const image = loadingImages.at(0);

        // When it finishes loading
        image?.dispatchEvent(new Event('load'));

        // Then its size is returned and the blob URL made to load it is released
        await expect(promise).resolves.toEqual({width: 0, height: 0});
        expect(revokeObjectURLSpy).toHaveBeenCalledWith(BLOB_URL);
    });

    it('releases the blob URL when the file cannot be decoded as an image', async () => {
        // Given a file the browser can't decode as an image, like a corrupted photo
        const promise = getImageResolution(new File(['not an image'], 'photo.jpg', {type: 'image/jpeg'}));

        // When decoding fails
        loadingImages.at(0)?.dispatchEvent(new Event('error'));

        // Then the error is passed on, and the blob URL is still released so the file isn't kept in memory until the tab closes
        await expect(promise).rejects.toBeInstanceOf(Event);
        expect(revokeObjectURLSpy).toHaveBeenCalledWith(BLOB_URL);
    });
});
