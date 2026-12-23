/**
 * Runs Expo's real web implementation, which our patch in patches/expo-image-manipulator changes, the way our web code uses it.
 */
type CropRect = {originX: number; originY: number; width: number; height: number};

type WebImageRef = {
    uri: string;
    saveAsync: (options: {compress: number; format: string}) => Promise<unknown>;
    release: () => void;
};

type WebImageManipulatorContext = {
    rotate: (degrees: number) => WebImageManipulatorContext;
    crop: (rect: CropRect) => WebImageManipulatorContext;
    renderAsync: () => Promise<WebImageRef>;
};

const {default: WebContext} = jest.requireActual<{default: new (loader: () => HTMLCanvasElement) => WebImageManipulatorContext}>(
    '../../node_modules/expo-image-manipulator/build/web/ImageManipulatorContext.web',
);

/** Stands in for Expo's image loader, since jsdom can't decode a photo */
function loadPhoto(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = 40;
    canvas.height = 30;
    return canvas;
}

const encodes: Array<{type: string | undefined; quality: number | undefined; width: number; height: number}> = [];
let toDataURLSpy: jest.SpyInstance;

describe('image edits on web', () => {
    beforeEach(() => {
        encodes.length = 0;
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
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it.each(['jpeg', 'png'])('encodes a rotated photo saved as %s only once', async (format) => {
        // Given a 40x30 photo rotated by a quarter turn
        const image = await new WebContext(loadPhoto).rotate(-90).renderAsync();

        // When it is saved
        await image.saveAsync({compress: 1, format});

        // Then only the image we keep is encoded, because encoding a full-size photo takes hundreds of milliseconds and the user waits for it
        expect(encodes).toEqual([{type: `image/${format}`, quality: 1, width: 30, height: 40}]);
        expect(toDataURLSpy).not.toHaveBeenCalled();
    });

    it('encodes a cropped photo only once', async () => {
        // Given a 40x30 photo cropped to a smaller area
        const image = await new WebContext(loadPhoto).crop({originX: 5, originY: 5, width: 20, height: 10}).renderAsync();

        // When it is saved
        await image.saveAsync({compress: 1, format: 'jpeg'});

        // Then the cropped image is encoded once, for the same reason as a rotation
        expect(encodes).toEqual([{type: 'image/jpeg', quality: 1, width: 20, height: 10}]);
        expect(toDataURLSpy).not.toHaveBeenCalled();
    });

    it('encodes a rendered image for its URI once, when something reads it', async () => {
        // Given a rendered image that nothing has read the URI of
        const image = await new WebContext(loadPhoto).renderAsync();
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
        const image = await new WebContext(loadPhoto).renderAsync();

        // When it is released, as getImageManipulator does to free memory
        image.release();

        // Then nothing is encoded, because that would bring back the wait this patch removes
        expect(encodes).toEqual([]);
        expect(toDataURLSpy).not.toHaveBeenCalled();
    });

    it('drops the encoded photo when a rendered image is released', async () => {
        // Given a rendered image whose URI was read, so it holds the encoded photo
        const image = await new WebContext(loadPhoto).renderAsync();
        expect(image.uri).toBe('data:image/png;base64,encoded');

        // When it is released
        image.release();

        // Then the photo is gone, because a full-size one takes tens of megabytes that release() is meant to free
        expect(image.uri).toBe('data:,');
    });

    it('keeps the photo out of the error when the browser cannot encode it', async () => {
        // Given a rendered photo and a browser that fails to encode it, for example because it ran out of memory
        const image = await new WebContext(loadPhoto).rotate(-90).renderAsync();
        jest.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => callback(null));

        // When it is saved
        const save = image.saveAsync({compress: 1, format: 'jpeg'});

        // Then the error doesn't mention the image's URI, because reading it would encode the whole photo again just to put it in the message
        await expect(save).rejects.toThrow(/^Unable to save image$/);
        expect(toDataURLSpy).not.toHaveBeenCalled();
    });
});
