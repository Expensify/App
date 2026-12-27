import {generateThumbnail} from '@pages/iou/request/step/IOURequestStepScan/cropImageToAspectRatio';

import colors from '@styles/theme/colors';

const mockLogWarn = jest.fn<void, [string]>();

// Jest resolves `index.native.ts` first, so the web implementation is loaded by its explicit path.
jest.mock('@pages/iou/request/step/IOURequestStepScan/renderThumbnail', () =>
    jest.requireActual<Record<string, unknown>>('@pages/iou/request/step/IOURequestStepScan/renderThumbnail/index.web'),
);

jest.mock('@libs/Log', () => ({
    info: jest.fn(),
    warn: (message: string) => mockLogWarn(message),
}));

const PHOTO_URI = 'blob:https://new.expensify.com/photo';
const BROKEN_PHOTO_URI = 'blob:https://new.expensify.com/broken-photo';
const PREVIEW_URI = 'blob:https://new.expensify.com/preview';

const PHONE_PHOTO = {width: 3024, height: 4032};

describe('generateThumbnail (web)', () => {
    const originalImage = global.Image;
    const mockDrawImage = jest.fn<void, [CanvasImageSource, number, number, number, number]>();
    const mockLoadPhoto = jest.fn<void, [string]>();
    const mockReleasePhoto = jest.fn<void, [string]>();
    const mockFillRect = jest.fn<void, [number, number, number, number]>();
    const mockContext = {drawImage: mockDrawImage, fillRect: mockFillRect, fillStyle: '#000000', imageSmoothingQuality: 'low'};
    let encodedSizes: Array<[number, number]> = [];
    let photoSize = PHONE_PHOTO;
    let getContextSpy: jest.SpyInstance;
    let toBlobSpy: jest.SpyInstance;
    const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
    const mockCreateObjectURL = jest.fn<string, [Blob]>();
    const previewBlob = new Blob(['preview'], {type: 'image/jpeg'});

    /** jsdom doesn't load images, so this stands in for the browser reading a photo from its blob URL. */
    class MockImage {
        onload?: () => void;

        onerror?: () => void;

        naturalWidth = 0;

        naturalHeight = 0;

        removeAttribute = mockReleasePhoto;

        set src(uri: string) {
            mockLoadPhoto(uri);
            setImmediate(() => {
                if (uri === BROKEN_PHOTO_URI) {
                    this.onerror?.();
                    return;
                }
                this.naturalWidth = photoSize.width;
                this.naturalHeight = photoSize.height;
                this.onload?.();
            });
        }
    }

    beforeEach(() => {
        jest.clearAllMocks();
        photoSize = PHONE_PHOTO;
        encodedSizes = [];
        mockContext.imageSmoothingQuality = 'low';
        mockContext.fillStyle = '#000000';
        Object.defineProperty(global, 'Image', {value: MockImage, configurable: true, writable: true});
        getContextSpy = jest.spyOn(HTMLCanvasElement.prototype, 'getContext');
        getContextSpy.mockReturnValue(mockContext);
        // Browsers call back later, so the size is read at that point to catch a canvas that was released too early
        toBlobSpy = jest.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function encodeCanvas(this: HTMLCanvasElement, callback) {
            setImmediate(() => {
                encodedSizes.push([this.width, this.height]);
                callback(previewBlob);
            });
        });
        mockCreateObjectURL.mockReturnValue(PREVIEW_URI);
        Object.defineProperty(URL, 'createObjectURL', {value: mockCreateObjectURL, configurable: true, writable: true});
    });

    afterEach(() => {
        getContextSpy.mockRestore();
        toBlobSpy.mockRestore();
        if (originalCreateObjectURL) {
            Object.defineProperty(URL, 'createObjectURL', originalCreateObjectURL);
        } else {
            Reflect.deleteProperty(URL, 'createObjectURL');
        }
        Object.defineProperty(global, 'Image', {value: originalImage, configurable: true, writable: true});
    });

    /** Every canvas the previews used, in order. */
    function getCanvasSizes() {
        return getContextSpy.mock.contexts.map((canvas: HTMLCanvasElement) => [canvas.width, canvas.height]);
    }

    function getDrawnSizes() {
        return mockDrawImage.mock.calls.map(([, x, y, width, height]) => [x, y, width, height]);
    }

    it('draws a phone photo once at preview size and encodes it once', async () => {
        // Given a 12 MP portrait photo, which freezes the page when JavaScript reads its pixels one by one

        // When its preview is made
        const result = await generateThumbnail(PHOTO_URI);

        // Then the browser shrinks it in a single draw that keeps the 3:4 shape and the small text, and only the JPEG on screen is encoded
        expect(getDrawnSizes()).toEqual([[0, 0, 512, 683]]);
        expect(mockContext.imageSmoothingQuality).toBe('high');
        expect(toBlobSpy).toHaveBeenCalledTimes(1);
        expect(toBlobSpy).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.85);
        expect(encodedSizes).toEqual([[512, 683]]);
        expect(mockCreateObjectURL).toHaveBeenCalledWith(previewBlob);
        expect(result).toBe(PREVIEW_URI);
    });

    it('keeps the size of a photo that is already smaller than the preview', async () => {
        // Given a photo narrower than the preview, where upscaling would only cost memory and blur it
        photoSize = {width: 200, height: 300};

        // When its preview is made
        await generateThumbnail(PHOTO_URI);

        // Then it is drawn at its own size
        expect(getDrawnSizes()).toEqual([[0, 0, 200, 300]]);
    });

    it('keeps at least one row of pixels for an extremely wide image', async () => {
        // Given an image so wide that its preview height rounds down to zero, which a canvas can't encode
        photoSize = {width: 5000, height: 2};

        // When its preview is made
        const result = await generateThumbnail(PHOTO_URI);

        // Then it still gets a preview instead of an empty image
        expect(getDrawnSizes()).toEqual([[0, 0, 512, 1]]);
        expect(result).toBe(PREVIEW_URI);
    });

    it('puts a transparent receipt on a white background', async () => {
        // Given a canvas that records the color of each fill and the order of the drawing steps
        const steps: string[] = [];
        mockFillRect.mockImplementationOnce((x, y, width, height) => {
            steps.push(`fill ${mockContext.fillStyle} ${x},${y} ${width}x${height}`);
        });
        mockDrawImage.mockImplementationOnce(() => {
            steps.push('draw');
        });

        // When a preview is made
        await generateThumbnail(PHOTO_URI);

        // Then the whole canvas is white before the photo goes on top, because JPEG has no transparency and dark text would disappear on black
        expect(steps).toEqual([`fill ${colors.white} 0,0 512x683`, 'draw']);
    });

    it('moves on to the next photo when one cannot be loaded', async () => {
        // Given a photo the browser can't read, queued ahead of a good one
        const broken = generateThumbnail(BROKEN_PHOTO_URI);
        const next = generateThumbnail(PHOTO_URI);

        // When both have had their turn
        const results = await Promise.all([broken, next]);

        // Then only the broken one goes without a preview, because the previews share one queue and a stuck job would block every later row
        expect(results).toEqual([undefined, PREVIEW_URI]);
        expect(mockLogWarn).toHaveBeenCalledTimes(1);
        expect(mockLogWarn).toHaveBeenCalledWith(expect.stringContaining('Failed to generate thumbnail'));
    });

    it('moves on to the next photo when the browser has no canvas to give', async () => {
        // Given a browser that refuses one canvas context, as Safari does when a page is out of canvas memory
        getContextSpy.mockReturnValueOnce(null);

        // When that photo and the one behind it are previewed
        const results = await Promise.all([generateThumbnail(PHOTO_URI), generateThumbnail(PHOTO_URI)]);

        // Then a blank canvas is never shown as a receipt, the failure is logged, and the next photo still gets its preview
        expect(results).toEqual([undefined, PREVIEW_URI]);
        expect(toBlobSpy).toHaveBeenCalledTimes(1);
        expect(mockLogWarn).toHaveBeenCalledTimes(1);
    });

    it('moves on to the next photo when the preview cannot be encoded', async () => {
        // Given a browser that returns no blob for one canvas, which is how toBlob() reports a failed encoding
        toBlobSpy.mockImplementationOnce((callback: BlobCallback) => callback(null));

        // When that photo and the one behind it are previewed
        const results = await Promise.all([generateThumbnail(PHOTO_URI), generateThumbnail(PHOTO_URI)]);

        // Then the row goes without a preview instead of getting a URL that leads nowhere, and the next photo is unaffected
        expect(results).toEqual([undefined, PREVIEW_URI]);
        expect(mockCreateObjectURL).toHaveBeenCalledTimes(1);
        expect(mockLogWarn).toHaveBeenCalledTimes(1);
    });

    it('moves on to the next photo when encoding throws', async () => {
        // Given a browser that throws instead of calling back, as toBlob() does for a canvas it isn't allowed to read
        toBlobSpy.mockImplementationOnce(() => {
            throw new Error('The canvas has been tainted');
        });

        // When that photo and the one behind it are previewed
        const results = await Promise.all([generateThumbnail(PHOTO_URI), generateThumbnail(PHOTO_URI)]);

        // Then the error stays with its own photo, because an unhandled one would stall every preview behind it
        expect(results).toEqual([undefined, PREVIEW_URI]);
        expect(mockLogWarn).toHaveBeenCalledTimes(1);
    });

    it('releases the photo and the canvas whether or not the preview was made', async () => {
        // Given one photo that fails to encode and one that succeeds
        toBlobSpy.mockImplementationOnce((callback: BlobCallback) => callback(null));

        // When both have had their turn
        await Promise.all([generateThumbnail(PHOTO_URI), generateThumbnail(PHOTO_URI)]);

        // Then neither keeps its pixels, because a list of receipts would otherwise hold every decoded 12 MP photo until the garbage collector runs
        expect(getCanvasSizes()).toEqual([
            [0, 0],
            [0, 0],
        ]);
        expect(mockReleasePhoto.mock.calls).toEqual([['src'], ['src']]);
    });

    it('does not load a photo whose preview is no longer needed', async () => {
        // Given a row that scrolled away while its preview waited in the queue

        // When its turn comes
        const result = await generateThumbnail(PHOTO_URI, {shouldSkip: () => true});

        // Then the photo is never loaded, because decoding 12 MP for a hidden row would delay the visible ones
        expect(result).toBeUndefined();
        expect(mockLoadPhoto).not.toHaveBeenCalled();
    });
});
