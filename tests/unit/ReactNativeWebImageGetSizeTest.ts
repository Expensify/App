import type {Image as RNImage} from 'react-native';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// Jest resolves react-native by default, so the patched react-native-web Image is loaded by its path
const Image = jest.requireActual<{default: typeof RNImage}>('react-native-web/dist/exports/Image').default;

const PHOTO_URL = 'blob:http://localhost/photo';

describe('react-native-web Image.getSize', () => {
    const originalDecode = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'decode');
    let loadingImages: HTMLImageElement[];
    let decode: jest.Mock;
    let srcSetterSpy: jest.SpyInstance;

    beforeEach(() => {
        loadingImages = [];
        // jsdom never loads images, so record each image that starts loading and fire its load or error event by hand
        srcSetterSpy = jest.spyOn(HTMLImageElement.prototype, 'src', 'set').mockImplementation(function recordLoadingImage(this: HTMLImageElement) {
            loadingImages.push(this);
        });
        // jsdom has no decode(). This one never finishes, like a large photo that is still being unpacked
        decode = jest.fn(() => new Promise<void>(() => {}));
        Object.defineProperty(HTMLImageElement.prototype, 'decode', {configurable: true, writable: true, value: decode});
    });

    afterEach(() => {
        srcSetterSpy.mockRestore();
        if (originalDecode) {
            Object.defineProperty(HTMLImageElement.prototype, 'decode', originalDecode);
        } else {
            Reflect.deleteProperty(HTMLImageElement.prototype, 'decode');
        }
    });

    function finishLoading(width: number, height: number) {
        const image = loadingImages.at(0);
        if (!image) {
            throw new Error('No image started loading');
        }
        Object.defineProperty(image, 'naturalWidth', {value: width});
        Object.defineProperty(image, 'naturalHeight', {value: height});
        image.dispatchEvent(new Event('load'));
    }

    it('returns the size when the photo has loaded, without decoding it', async () => {
        // Given a photo whose size is requested
        const onSize = jest.fn();
        Image.getSize(PHOTO_URL).then(onSize);

        // When the file has loaded
        finishLoading(4032, 3024);
        await waitForBatchedUpdates();

        // Then the size is returned and the photo is not decoded, because decoding a phone photo takes much longer than reading its size
        expect(onSize).toHaveBeenCalledWith({width: 4032, height: 3024});
        expect(decode).not.toHaveBeenCalled();
    });

    it('passes the size to the success callback without decoding the photo', async () => {
        // Given a photo whose size is requested with callbacks
        const onSuccess = jest.fn();
        const onFailure = jest.fn();
        Image.getSize(PHOTO_URL, onSuccess, onFailure);

        // When the file has loaded
        finishLoading(4032, 3024);
        await waitForBatchedUpdates();

        // Then only the success callback runs
        expect(onSuccess).toHaveBeenCalledWith(4032, 3024);
        expect(onFailure).not.toHaveBeenCalled();
        expect(decode).not.toHaveBeenCalled();
    });

    it('fails when the loaded file has no size', async () => {
        // Given a file the browser loads but can't read a size from
        const onFailure = jest.fn();
        Image.getSize(PHOTO_URL).catch(onFailure);

        // When it has loaded
        finishLoading(0, 0);
        await waitForBatchedUpdates();

        // Then the request fails, so the App still refuses the file
        expect(onFailure).toHaveBeenCalledWith(new Error(`Failed to get size for image: ${PHOTO_URL}`));
    });

    it('fails when the file cannot be loaded', async () => {
        // Given a file that is not an image
        const onFailure = jest.fn();
        Image.getSize(PHOTO_URL).catch(onFailure);

        // When loading fails
        loadingImages.at(0)?.dispatchEvent(new Event('error'));
        await waitForBatchedUpdates();

        // Then the request fails, so the App still refuses the file
        expect(onFailure).toHaveBeenCalledWith(new Error(`Failed to load image: ${PHOTO_URL}`));
    });
});
