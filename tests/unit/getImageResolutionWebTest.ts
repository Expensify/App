import getImageResolution from '@libs/fileDownload/getImageResolution.web';

const OBJECT_URL = 'blob:https://new.expensify.com/photo';
const LOAD_ERROR = new Event('error');

describe('getImageResolution (web)', () => {
    const originalImage = global.Image;
    let isPhotoBroken = false;
    let revokeObjectURL: jest.SpyInstance;

    /** jsdom doesn't load images, so this stands in for the browser reading a photo from its blob URL. */
    class MockImage {
        onload?: () => void;

        onerror?: (error: Event) => void;

        naturalWidth = 1200;

        naturalHeight = 600;

        set src(uri: string) {
            if (isPhotoBroken || uri !== OBJECT_URL) {
                this.onerror?.(LOAD_ERROR);
                return;
            }
            this.onload?.();
        }
    }

    beforeEach(() => {
        isPhotoBroken = false;
        Object.defineProperty(global, 'Image', {configurable: true, writable: true, value: MockImage});
        jest.spyOn(URL, 'createObjectURL').mockReturnValue(OBJECT_URL);
        revokeObjectURL = jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    });

    afterEach(() => {
        jest.restoreAllMocks();
        global.Image = originalImage;
    });

    it('releases the temporary URL and rejects when the image fails to load', async () => {
        // Given a photo the browser cannot decode
        isPhotoBroken = true;

        // When its resolution is requested
        const resolution = getImageResolution(new File(['not an image'], 'photo.png', {type: 'image/png'}));

        // Then the caller learns about the failure, and the URL is released because it would keep the whole file in memory
        await expect(resolution).rejects.toBe(LOAD_ERROR);
        expect(revokeObjectURL).toHaveBeenCalledWith(OBJECT_URL);
    });

    it('returns the size and releases the temporary URL when the image loads', async () => {
        // Given a photo the browser can decode
        // When its resolution is requested
        const resolution = getImageResolution(new File(['image'], 'photo.png', {type: 'image/png'}));

        // Then the caller gets the size and the file is not kept in memory by a leftover URL
        await expect(resolution).resolves.toEqual({width: 1200, height: 600});
        expect(revokeObjectURL).toHaveBeenCalledWith(OBJECT_URL);
    });
});
