import type cropOrRotateImage from '@libs/cropOrRotateImage';

const mockSaveAsync = jest.fn();
const mockReleaseImage = jest.fn();
const mockReleaseContext = jest.fn();
const mockResize = jest.fn();
const mockRotate = jest.fn();
const mockRenderAsync = jest.fn();
const mockRevokeObjectURL = jest.fn();
const mockCreateObjectURL = jest.fn();

jest.mock('expo-image-manipulator', () => ({
    ImageManipulator: {
        manipulate: () => ({rotate: mockRotate, resize: mockResize, renderAsync: mockRenderAsync, release: mockReleaseContext}),
    },
    SaveFormat: {JPEG: 'jpeg', PNG: 'png', WEBP: 'webp'},
}));
jest.mock('@libs/cropOrRotateImage/discardImage', () => ({
    __esModule: true,
    default: jest.requireActual<{default: (uri: string) => Promise<void>}>('../../src/libs/cropOrRotateImage/discardImage.ts').default,
}));

const editWebImage = jest.requireActual<{default: typeof cropOrRotateImage}>('../../src/libs/cropOrRotateImage/index.ts').default;

describe('cropOrRotateImage (web)', () => {
    const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
    const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');
    const originalFetch = global.fetch;

    beforeEach(() => {
        jest.clearAllMocks();
        Object.defineProperty(URL, 'createObjectURL', {value: mockCreateObjectURL, writable: true, configurable: true});
        Object.defineProperty(URL, 'revokeObjectURL', {value: mockRevokeObjectURL, writable: true, configurable: true});
        mockCreateObjectURL.mockReturnValue('blob:accepted');
        mockSaveAsync.mockResolvedValue({uri: 'blob:saved'});
        mockReleaseImage.mockImplementation(() => {
            mockRevokeObjectURL('blob:rendered');
        });
        mockRenderAsync.mockResolvedValue({saveAsync: mockSaveAsync, release: mockReleaseImage});
        global.fetch = jest.fn().mockResolvedValue({blob: () => Promise.resolve(new Blob(['receipt']))});
    });

    afterEach(() => {
        global.fetch = originalFetch;
        for (const [key, descriptor] of [
            ['createObjectURL', originalCreateObjectURL],
            ['revokeObjectURL', originalRevokeObjectURL],
        ] as const) {
            if (descriptor) {
                Object.defineProperty(URL, key, descriptor);
            } else {
                Reflect.deleteProperty(URL, key);
            }
        }
    });

    it('releases intermediate encodings and canvases without revoking the returned file', async () => {
        // Given Expo allocates a rendered PNG and saved blob in addition to the returned File
        const options = {compress: 1, name: 'receipt.png', type: 'image/png'};

        // When the size guard requests a rotation and resize
        const result = await editWebImage('blob:original', [{rotate: -90}, {resize: {width: 3200}}], options);

        // Then the result remains usable but intermediate resources cannot accumulate across retries
        expect(result.uri).toBe('blob:accepted');
        expect(mockRotate).toHaveBeenCalledWith(-90);
        expect(mockResize).toHaveBeenCalledWith({width: 3200});
        expect(mockSaveAsync).toHaveBeenCalledWith({compress: 1, format: 'png'});
        expect(mockRevokeObjectURL.mock.calls).toEqual([['blob:saved'], ['blob:rendered']]);
        expect(mockReleaseContext).toHaveBeenCalledTimes(1);
    });

    it.each(['save', 'fetch'])('releases resources if %s fails', async (step) => {
        // Given an intermediate stage fails after a render was allocated
        if (step === 'save') {
            mockSaveAsync.mockRejectedValueOnce(new Error('Save failed'));
        } else {
            global.fetch = jest.fn().mockRejectedValueOnce(new Error('Fetch failed'));
        }

        // When the edit cannot produce a File
        const result = editWebImage('blob:original', [{rotate: -90}], {compress: 1, name: 'receipt.jpg', type: 'image/jpeg'});

        // Then all allocated intermediates are released even though no candidate reaches the size guard
        await expect(result).rejects.toThrow(step === 'save' ? 'Save failed' : 'Fetch failed');
        expect(mockReleaseImage).toHaveBeenCalledTimes(1);
        expect(mockReleaseContext).toHaveBeenCalledTimes(1);
        if (step === 'fetch') {
            expect(mockRevokeObjectURL).toHaveBeenCalledWith('blob:saved');
        }
        expect(mockRevokeObjectURL).not.toHaveBeenCalledWith('blob:original');
    });
});
