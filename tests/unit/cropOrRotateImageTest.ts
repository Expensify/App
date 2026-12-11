import type {CropOrRotateImage} from '@libs/cropOrRotateImage/types';

const cropOrRotateImage = jest.requireActual<{default: CropOrRotateImage}>('@libs/cropOrRotateImage/index.ts').default;

const mockManipulate = jest.fn();

jest.mock('expo-image-manipulator', () => ({
    ImageManipulator: {manipulate: (uri: string) => mockManipulate(uri) as unknown},
    SaveFormat: {JPEG: 'jpeg', PNG: 'png', WEBP: 'webp'},
}));

type MockImageRef = {saveAsync: jest.Mock; release: jest.Mock};
type MockContext = {rotate: jest.Mock; crop: jest.Mock; renderAsync: jest.Mock; release: jest.Mock};

function setUpManipulator(imageRef: MockImageRef | Promise<never>): MockContext {
    const context: MockContext = {
        rotate: jest.fn(),
        crop: jest.fn(),
        renderAsync: jest.fn(() => (imageRef instanceof Promise ? imageRef : Promise.resolve(imageRef))),
        release: jest.fn(),
    };
    mockManipulate.mockReturnValue(context);
    return context;
}

describe('cropOrRotateImage (web)', () => {
    const createObjectURL = jest.fn(() => 'blob:edited-file');
    const revokeObjectURL = jest.fn();
    const originalFetch = global.fetch;

    beforeEach(() => {
        jest.clearAllMocks();
        Object.defineProperty(URL, 'createObjectURL', {configurable: true, value: createObjectURL});
        Object.defineProperty(URL, 'revokeObjectURL', {configurable: true, value: revokeObjectURL});
        global.fetch = jest.fn(() => Promise.resolve({blob: () => Promise.resolve(new Blob(['jpeg']))})) as unknown as typeof fetch;
    });

    afterAll(() => {
        global.fetch = originalFetch;
    });

    it('revokes the intermediate blob URLs and releases the image and context once the edited file is created', async () => {
        // Given an image manipulator whose saved image lives behind its own blob URL, as it does on web
        const imageRef: MockImageRef = {saveAsync: jest.fn(() => Promise.resolve({uri: 'blob:saved-jpeg', width: 10, height: 10})), release: jest.fn()};
        const context = setUpManipulator(imageRef);

        // When the receipt is rotated
        const file = await cropOrRotateImage('blob:receipt', [{rotate: -90}], {compress: 1, name: 'receipt.jpg', type: 'image/jpeg'});

        // Then the saved JPEG URL is revoked and the rendered image and context are released, so only the returned file's URL stays alive
        expect(context.rotate).toHaveBeenCalledWith(-90);
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:saved-jpeg');
        expect(imageRef.release).toHaveBeenCalledTimes(1);
        expect(context.release).toHaveBeenCalledTimes(1);
        expect(file.uri).toBe('blob:edited-file');
        expect(revokeObjectURL).not.toHaveBeenCalledWith('blob:edited-file');
    });

    it('still revokes the saved image URL and releases everything when reading it fails', async () => {
        // Given the saved image cannot be read back
        const imageRef: MockImageRef = {saveAsync: jest.fn(() => Promise.resolve({uri: 'blob:saved-jpeg', width: 10, height: 10})), release: jest.fn()};
        const context = setUpManipulator(imageRef);
        global.fetch = jest.fn(() => Promise.reject(new Error('Failed to fetch'))) as unknown as typeof fetch;

        // When the receipt is cropped
        const edit = cropOrRotateImage('blob:receipt', [{crop: {originX: 0, originY: 0, width: 5, height: 5}}], {compress: 1, name: 'receipt.jpg', type: 'image/jpeg'});

        // Then the error reaches the caller and nothing created along the way is left behind
        await expect(edit).rejects.toThrow('Failed to fetch');
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:saved-jpeg');
        expect(imageRef.release).toHaveBeenCalledTimes(1);
        expect(context.release).toHaveBeenCalledTimes(1);
    });

    it('releases the context when rendering fails', async () => {
        // Given the browser cannot render the edit
        const context = setUpManipulator(Promise.reject(new Error('Unable to render')));

        // When the receipt is rotated
        const edit = cropOrRotateImage('blob:receipt', [{rotate: -90}], {compress: 1, name: 'receipt.jpg', type: 'image/jpeg'});

        // Then the error reaches the caller and the context's canvas is still freed
        await expect(edit).rejects.toThrow('Unable to render');
        expect(context.release).toHaveBeenCalledTimes(1);
        expect(revokeObjectURL).not.toHaveBeenCalled();
    });
});
