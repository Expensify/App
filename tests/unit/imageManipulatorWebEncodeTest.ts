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
    });

    it('encodes a cropped photo only once', async () => {
        // Given a 40x30 photo with a crop area selected

        // When the crop is saved
        await cropOrRotateImage('blob:photo', [{crop: {originX: 5, originY: 5, width: 20, height: 10}}], {compress: 1, name: 'receipt.jpg', type: 'image/jpeg'});

        // Then the cropped image is encoded once, for the same reason as a rotation
        expect(encodes).toEqual([{type: 'image/jpeg', quality: 1, width: 20, height: 10}]);
    });

    it('still gives a rendered image a URI when something reads it', async () => {
        // Given a rendered image, which Expo's web code can load again through its URI
        jest.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,encoded');
        const image: ImageRef & {uri?: string} = await new WebContext(loadPhoto).renderAsync();
        expect(encodes).toEqual([]);

        // When the URI is read
        const uri = image.uri;

        // Then the image is encoded at that point, so code that passes a rendered image on keeps working
        expect(uri).toBe('data:image/png;base64,encoded');
    });

    it('keeps the photo out of the error when the browser cannot encode it', async () => {
        // Given a browser that fails to encode the edited photo, for example because it ran out of memory
        jest.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,encoded');
        jest.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => callback(null));

        // When the photo is rotated
        const edit = cropOrRotateImage('blob:photo', [{rotate: -90}], {compress: 1, name: 'receipt.jpg', type: 'image/jpeg'});

        // Then the error has no image data, because callers send its message to our logs
        await expect(edit).rejects.toThrow(/^Unable to save image$/);
    });
});
