/**
 * Runs cropOrRotateImage against Expo's real web implementation, which our patch in patches/expo-image-manipulator changes.
 */
import type {CropOrRotateImage} from '@libs/cropOrRotateImage/types';

import type {ImageRef} from 'expo-image-manipulator';

const cropOrRotateImage = jest.requireActual<{default: CropOrRotateImage}>('@libs/cropOrRotateImage/index.ts').default;

type CanvasLoader = () => HTMLCanvasElement;

const {default: WebContext} = jest.requireActual<{default: new (loader: CanvasLoader) => {renderAsync: () => Promise<ImageRef>}}>(
    '../../node_modules/expo-image-manipulator/build/web/ImageManipulatorContext.web',
);

const mockManipulate = jest.fn();

jest.mock('expo-image-manipulator', () => ({
    ImageManipulator: {manipulate: (uri: string) => mockManipulate(uri) as unknown},
    SaveFormat: {JPEG: 'jpeg', PNG: 'png', WEBP: 'webp'},
}));

/** Stands in for Expo's image loader, since jsdom can't decode a photo */
function loadPhoto(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = 40;
    canvas.height = 30;
    return canvas;
}

const encodes: Array<{type: string | undefined; quality: number | undefined; width: number; height: number}> = [];
const originalFetch = global.fetch;
let toDataURLSpy: jest.SpyInstance;

describe('image edits on web', () => {
    beforeEach(() => {
        encodes.length = 0;
        mockManipulate.mockImplementation(() => new WebContext(loadPhoto));
        // jsdom has no canvas, so drawing does nothing and each encode is recorded
        HTMLCanvasElement.prototype.getContext = jest.fn().mockReturnValue({translate: jest.fn(), rotate: jest.fn(), drawImage: jest.fn()});
        jest.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function toBlob(this: HTMLCanvasElement, callback, type, quality) {
            encodes.push({type, quality, width: this.width, height: this.height});
            callback(new Blob(['encoded'], {type}));
        });
        // Browsers return this empty URL for a canvas without pixels, which is what is left after a release
        toDataURLSpy = jest.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(function toDataURL(this: HTMLCanvasElement) {
            return this.width > 0 ? 'data:image/png;base64,encoded' : 'data:,';
        });
        Object.defineProperty(URL, 'createObjectURL', {configurable: true, value: jest.fn(() => 'blob:edited')});
        Object.defineProperty(URL, 'revokeObjectURL', {configurable: true, value: jest.fn()});
        global.fetch = jest.fn().mockResolvedValue({blob: () => Promise.resolve(new Blob(['encoded']))});
    });

    afterEach(() => {
        jest.restoreAllMocks();
        global.fetch = originalFetch;
    });

    it.each([
        ['receipt.jpg', 'image/jpeg', 'image/jpeg'],
        ['receipt.png', 'image/png', 'image/png'],
        ['receipt.gif', 'image/gif', 'image/png'],
    ])('encodes a rotated %s only once', async (name, type, encodedType) => {
        // Given a 40x30 photo that the user is about to rotate

        // When it is rotated by a quarter turn
        await cropOrRotateImage('blob:photo', [{rotate: -90}], {compress: 1, name, type});

        // Then only the image we keep is encoded, because encoding a full-size photo takes hundreds of milliseconds and the user waits for it
        expect(encodes).toEqual([{type: encodedType, quality: 1, width: 30, height: 40}]);
        expect(toDataURLSpy).not.toHaveBeenCalled();
    });

    it('encodes a cropped photo only once', async () => {
        // Given a 40x30 photo with a crop area selected

        // When the crop is saved
        await cropOrRotateImage('blob:photo', [{crop: {originX: 5, originY: 5, width: 20, height: 10}}], {compress: 1, name: 'receipt.jpg', type: 'image/jpeg'});

        // Then the cropped image is encoded once, for the same reason as a rotation
        expect(encodes).toEqual([{type: 'image/jpeg', quality: 1, width: 20, height: 10}]);
        expect(toDataURLSpy).not.toHaveBeenCalled();
    });

    it('encodes a rendered image for its URI once, when something reads it', async () => {
        // Given a rendered image that nothing has read the URI of
        const image: ImageRef & {uri?: string} = await new WebContext(loadPhoto).renderAsync();
        const encodesBeforeRead = encodes.length + toDataURLSpy.mock.calls.length;

        // When the URI is read twice, as Expo does when a rendered image is edited again
        const uris = [image.uri, image.uri];

        // Then the image is encoded only at that point and only once, so passing a rendered image on keeps working without paying for it twice
        expect(encodesBeforeRead).toBe(0);
        expect(uris).toEqual(['data:image/png;base64,encoded', 'data:image/png;base64,encoded']);
        expect(toDataURLSpy).toHaveBeenCalledTimes(1);
    });

    it('releases a rendered image without encoding it', async () => {
        // Given a rendered image that nothing has read the URI of
        const image: ImageRef = await new WebContext(loadPhoto).renderAsync();

        // When it is released, which callers do after every edit to free memory
        image.release();

        // Then nothing is encoded, because that would bring back the wait this patch removes
        expect(encodes).toEqual([]);
        expect(toDataURLSpy).not.toHaveBeenCalled();
    });

    it('drops the encoded photo when a rendered image is released', async () => {
        // Given a rendered image whose URI was read, so it holds the encoded photo
        const image: ImageRef & {uri?: string} = await new WebContext(loadPhoto).renderAsync();
        expect(image.uri).toBe('data:image/png;base64,encoded');

        // When it is released
        image.release();

        // Then the photo is gone, because a full-size one takes tens of megabytes that release() is meant to free
        expect(image.uri).toBe('data:,');
    });

    it('keeps the photo out of the error when the browser cannot encode it', async () => {
        // Given a browser that fails to encode the edited photo, for example because it ran out of memory
        jest.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => callback(null));

        // When the photo is rotated
        const edit = cropOrRotateImage('blob:photo', [{rotate: -90}], {compress: 1, name: 'receipt.jpg', type: 'image/jpeg'});

        // Then the error doesn't mention the image's URI, because reading it would encode the whole photo again just to put it in the message
        await expect(edit).rejects.toThrow(/^Unable to save image$/);
        expect(toDataURLSpy).not.toHaveBeenCalled();
    });
});
