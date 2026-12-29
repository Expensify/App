import type {CropOrRotateImage} from '@libs/cropOrRotateImage/types';

const cropOrRotateImage = jest.requireActual<{default: CropOrRotateImage}>('@libs/cropOrRotateImage/index.ts').default;

const mockManipulate = jest.fn<unknown, [unknown, unknown]>();
const mockGetSize = jest.fn<Promise<{width: number; height: number}>, [string]>();

jest.mock('expo-image-manipulator', () => ({
    ImageManipulator: {manipulate: (source: unknown, options?: unknown) => mockManipulate(source, options)},
    SaveFormat: {JPEG: 'jpeg', PNG: 'png', WEBP: 'webp'},
}));

jest.mock('react-native-image-size', () => ({getSize: (uri: string) => mockGetSize(uri)}));

type MockImageRef = {saveAsync: jest.Mock; release: jest.Mock};
type MockContext = {rotate: jest.Mock; crop: jest.Mock; resize: jest.Mock; renderAsync: jest.Mock; release: jest.Mock};

function setUpManipulator(imageRef: MockImageRef | Promise<never>): MockContext {
    const context: MockContext = {
        rotate: jest.fn(),
        crop: jest.fn(),
        resize: jest.fn(),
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
        global.fetch = jest.fn().mockResolvedValue({blob: () => Promise.resolve(new Blob(['jpeg']))});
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
        global.fetch = jest.fn().mockRejectedValue(new Error('Failed to fetch'));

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

    it('releases the image and context when saving fails', async () => {
        // Given the browser renders the edit but cannot encode it
        const imageRef: MockImageRef = {saveAsync: jest.fn(() => Promise.reject(new Error('Unable to save'))), release: jest.fn()};
        const context = setUpManipulator(imageRef);

        // When the receipt is rotated
        const edit = cropOrRotateImage('blob:receipt', [{rotate: -90}], {compress: 1, name: 'receipt.jpg', type: 'image/jpeg'});

        // Then the error reaches the caller and the canvases are still freed
        await expect(edit).rejects.toThrow('Unable to save');
        expect(imageRef.release).toHaveBeenCalledTimes(1);
        expect(context.release).toHaveBeenCalledTimes(1);
    });

    it('resizes by loading the source smaller instead of running a resize action', async () => {
        // Given a cropped receipt that has to be made half as wide to fit the upload limit
        const imageRef: MockImageRef = {saveAsync: jest.fn(() => Promise.resolve({uri: 'blob:saved-png', width: 2000, height: 1500})), release: jest.fn()};
        const context = setUpManipulator(imageRef);
        mockGetSize.mockResolvedValue({width: 4500, height: 6000});

        // When the crop is redone with a resize
        const file = await cropOrRotateImage('blob:receipt', [{crop: {originX: 100, originY: 200, width: 4000, height: 3000}}, {resize: {width: 2000}}], {
            compress: 1,
            name: 'receipt.png',
            type: 'image/png',
        });

        // Then the source is loaded at half its size and the crop is scaled with it, so the same area is kept
        expect(mockManipulate).toHaveBeenCalledTimes(1);
        expect(mockManipulate).toHaveBeenCalledWith('blob:receipt', {maxWidth: 2250});
        expect(context.crop).toHaveBeenCalledWith({originX: 50, originY: 100, width: 2000, height: 1500});

        // Then Expo's resize action, which freezes the page, never runs, and the format and quality stay the same
        expect(context.resize).not.toHaveBeenCalled();
        expect(imageRef.saveAsync).toHaveBeenCalledWith({compress: 1, format: 'png'});
        expect(file.uri).toBe('blob:edited-file');
    });

    it('loads the source at full size when no resize is requested', async () => {
        // Given a receipt that hasn't gone over the upload limit
        setUpManipulator({saveAsync: jest.fn(() => Promise.resolve({uri: 'blob:saved-jpeg', width: 10, height: 10})), release: jest.fn()});

        // When it is rotated
        await cropOrRotateImage('blob:receipt', [{rotate: -90}], {compress: 1, name: 'receipt.jpg', type: 'image/jpeg'});

        // Then no bound is passed, so ordinary receipts keep their resolution
        expect(mockManipulate).toHaveBeenCalledWith('blob:receipt', undefined);
        expect(mockGetSize).not.toHaveBeenCalled();
    });
});
