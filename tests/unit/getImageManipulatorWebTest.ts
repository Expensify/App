import type ImageManipulatorConfig from '@libs/fileDownload/getImageManipulator/type';

import type {ImageLoadOptions, ImageManipulatorContext, ImageRef, ImageResult, SaveOptions} from 'expo-image-manipulator';

import createMock from '../utils/createMock';

const mockManipulate = jest.fn<ImageManipulatorContext, [string, ImageLoadOptions | undefined]>();

jest.mock('expo-image-manipulator', () => ({
    ImageManipulator: {
        manipulate: (source: string, options?: ImageLoadOptions) => mockManipulate(source, options),
    },
    SaveFormat: {JPEG: 'jpeg'},
}));

// Jest resolves `index.native.ts` first, so the web implementation is loaded by its explicit path.
const getImageManipulator = jest.requireActual<{
    default: (config: ImageManipulatorConfig) => Promise<File>;
}>('@libs/fileDownload/getImageManipulator/index.ts').default;

const FILE_URI = 'blob:https://new.expensify.com/source-receipt';
const SAVED_JPEG_URI = 'blob:https://new.expensify.com/saved-jpeg';
const RESIZED_FILE_URI = 'blob:https://new.expensify.com/resized-receipt';

const CONFIG: ImageManipulatorConfig = {
    fileUri: FILE_URI,
    width: 2400,
    height: 1800,
    fileName: 'receipt.jpg',
};

describe('getImageManipulator (web)', () => {
    const savedJpegBlob = new Blob(['resized-jpeg'], {type: 'image/jpeg'});
    const mockResize = jest.fn<ImageManipulatorContext, [{width?: number | null; height?: number | null}]>();
    const mockRenderAsync = jest.fn<Promise<ImageRef>, []>();
    const mockReleaseContext = jest.fn<void, []>();
    const mockSaveAsync = jest.fn<Promise<ImageResult>, [SaveOptions | undefined]>();
    const mockReleaseImage = jest.fn<void, []>();
    const mockCreateObjectURL = jest.fn<string, [Blob | MediaSource]>(() => RESIZED_FILE_URI);
    const mockRevokeObjectURL = jest.fn<void, [string]>();
    const originalURLDescriptors = {
        createObjectURL: Object.getOwnPropertyDescriptor(URL, 'createObjectURL'),
        revokeObjectURL: Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL'),
    };

    let fetchSpy: jest.SpiedFunction<typeof fetch>;

    function restoreURLProperty(key: keyof typeof originalURLDescriptors) {
        const descriptor = originalURLDescriptors[key];
        if (descriptor) {
            Object.defineProperty(URL, key, descriptor);
            return;
        }
        Reflect.deleteProperty(URL, key);
    }

    beforeEach(() => {
        jest.clearAllMocks();

        const mockImage = createMock<ImageRef>({
            width: 2400,
            height: 1800,
            saveAsync: mockSaveAsync,
            release: mockReleaseImage,
        });
        const mockContext = createMock<ImageManipulatorContext>({
            resize: mockResize,
            renderAsync: mockRenderAsync,
            release: mockReleaseContext,
        });
        mockManipulate.mockReturnValue(mockContext);
        mockRenderAsync.mockResolvedValue(mockImage);
        mockSaveAsync.mockResolvedValue({uri: SAVED_JPEG_URI, width: 2400, height: 1800});

        Object.defineProperty(URL, 'createObjectURL', {
            value: mockCreateObjectURL,
            configurable: true,
            writable: true,
        });
        Object.defineProperty(URL, 'revokeObjectURL', {
            value: mockRevokeObjectURL,
            configurable: true,
            writable: true,
        });
        fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
            createMock<Response>({
                ok: true,
                status: 200,
                blob: () => Promise.resolve(savedJpegBlob),
            }),
        );
    });

    afterEach(() => {
        fetchSpy.mockRestore();
        restoreURLProperty('createObjectURL');
        restoreURLProperty('revokeObjectURL');
    });

    it('loads the image within the longest side on both axes instead of running a resize action, and returns a JPEG file', async () => {
        // Given a large receipt whose longest side has to be cut to 2400 px

        // When the receipt is resized
        const resizedFile = await getImageManipulator(CONFIG);

        // Then Expo draws the image at the target size while loading it, so no JavaScript pixel resize runs
        expect(mockManipulate).toHaveBeenCalledTimes(1);
        expect(mockManipulate).toHaveBeenCalledWith(FILE_URI, {maxWidth: 2400, maxHeight: 2400});
        expect(mockResize).not.toHaveBeenCalled();

        // Then the image is rendered once and saved once as JPEG
        expect(mockRenderAsync).toHaveBeenCalledTimes(1);
        expect(mockSaveAsync).toHaveBeenCalledTimes(1);
        expect(mockSaveAsync).toHaveBeenCalledWith({format: 'jpeg'});
        expect(fetchSpy).toHaveBeenCalledWith(SAVED_JPEG_URI);

        // Then callers get the same JPEG file as before, with its own object URL
        expect(resizedFile).toBeInstanceOf(File);
        expect(resizedFile.name).toBe('receipt.jpg.jpeg');
        expect(resizedFile.type).toBe('image/jpeg');
        expect(resizedFile.uri).toBe(RESIZED_FILE_URI);
        expect(mockCreateObjectURL).toHaveBeenCalledTimes(1);
        expect(mockCreateObjectURL).toHaveBeenCalledWith(resizedFile);
    });

    it('uses the same longest-side bound on both axes when the caller passes the size from before EXIF rotation', async () => {
        // Given a portrait phone receipt with EXIF rotation, whose file header gives the landscape size, so the caller
        // asks for 2400 x 1350 although the photo is displayed as 1350 x 2400
        const swappedConfig: ImageManipulatorConfig = {...CONFIG, width: 2400, height: 1350};

        // When the receipt is resized
        await getImageManipulator(swappedConfig);

        // Then both bounds are 2400 px, so Expo keeps the rotated photo's long side at 2400 px instead of 1350 px
        expect(mockManipulate).toHaveBeenCalledWith(FILE_URI, {maxWidth: 2400, maxHeight: 2400});
    });

    it('frees the saved JPEG URL and the Expo image and context after creating the file, but not the caller source', async () => {
        // Given a resize that succeeds

        // When the receipt is resized
        await getImageManipulator(CONFIG);

        // Then the intermediate JPEG URL is revoked, because the returned file holds its own copy of the bytes
        expect(mockRevokeObjectURL).toHaveBeenCalledTimes(1);
        expect(mockRevokeObjectURL).toHaveBeenCalledWith(SAVED_JPEG_URI);
        expect(mockCreateObjectURL.mock.invocationCallOrder.at(0) ?? Number.POSITIVE_INFINITY).toBeLessThan(mockRevokeObjectURL.mock.invocationCallOrder.at(0) ?? 0);

        // Then Expo's rendered image and context are released, which frees their canvases and temporary PNG URL
        expect(mockReleaseImage).toHaveBeenCalledTimes(1);
        expect(mockReleaseContext).toHaveBeenCalledTimes(1);

        // Then the caller's source URI is left alone, since the caller still owns it
        expect(mockRevokeObjectURL).not.toHaveBeenCalledWith(FILE_URI);
    });

    it('releases the context when rendering fails', async () => {
        // Given an image that Expo cannot load
        const loadError = new Error('Failed to load the image');
        mockRenderAsync.mockRejectedValue(loadError);

        // When the receipt is resized
        const result = getImageManipulator(CONFIG);

        // Then the error reaches the caller, nothing is saved, and the context is still released
        await expect(result).rejects.toBe(loadError);
        expect(mockSaveAsync).not.toHaveBeenCalled();
        expect(mockReleaseContext).toHaveBeenCalledTimes(1);
        expect(mockReleaseImage).not.toHaveBeenCalled();
        expect(mockRevokeObjectURL).not.toHaveBeenCalled();
        expect(mockCreateObjectURL).not.toHaveBeenCalled();
    });

    it('releases the image and the context when saving the JPEG fails', async () => {
        // Given a browser that cannot encode the rendered image
        const saveError = new Error('Unable to save image');
        mockSaveAsync.mockRejectedValue(saveError);

        // When the receipt is resized
        const result = getImageManipulator(CONFIG);

        // Then the error reaches the caller and both Expo objects are released, with no URL left to revoke
        await expect(result).rejects.toBe(saveError);
        expect(mockReleaseImage).toHaveBeenCalledTimes(1);
        expect(mockReleaseContext).toHaveBeenCalledTimes(1);
        expect(mockRevokeObjectURL).not.toHaveBeenCalled();
        expect(mockCreateObjectURL).not.toHaveBeenCalled();
    });

    it('revokes the saved JPEG URL and releases everything when reading the saved JPEG fails', async () => {
        // Given a saved JPEG whose URL cannot be read back
        const fetchError = new Error('Failed to fetch');
        fetchSpy.mockRejectedValue(fetchError);

        // When the receipt is resized
        const result = getImageManipulator(CONFIG);

        // Then the error reaches the caller and nothing created during the resize is left behind
        await expect(result).rejects.toBe(fetchError);
        expect(mockRevokeObjectURL).toHaveBeenCalledTimes(1);
        expect(mockRevokeObjectURL).toHaveBeenCalledWith(SAVED_JPEG_URI);
        expect(mockReleaseImage).toHaveBeenCalledTimes(1);
        expect(mockReleaseContext).toHaveBeenCalledTimes(1);
        expect(mockCreateObjectURL).not.toHaveBeenCalled();
    });

    it('does not revoke a saved image URI that is not an object URL', async () => {
        // Given an Expo result returned as a data URI, which has nothing to revoke
        mockSaveAsync.mockResolvedValue({uri: 'data:image/jpeg;base64,AAAA', width: 2400, height: 1800});

        // When the receipt is resized
        const resizedFile = await getImageManipulator(CONFIG);

        // Then the file is still returned, no URL is revoked, and the Expo objects are released
        expect(resizedFile.uri).toBe(RESIZED_FILE_URI);
        expect(mockRevokeObjectURL).not.toHaveBeenCalled();
        expect(mockReleaseImage).toHaveBeenCalledTimes(1);
        expect(mockReleaseContext).toHaveBeenCalledTimes(1);
    });
});
