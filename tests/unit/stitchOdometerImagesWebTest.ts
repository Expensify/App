/** Exercise receipt reuse across confirmation visits without a browser image decoder. */
import stitchOdometerImages from '@libs/stitchOdometerImages/index.web';

import createMock from '../utils/createMock';

jest.mock('@libs/OdometerUtils', () => ({
    getOdometerImageUri: (image: string | undefined) => image ?? '',
}));

describe('stitchOdometerImages on web', () => {
    const createURL = jest.fn<string, [Blob]>();
    const revokeURL = jest.fn<void, [string]>();
    const originalCreate = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
    const originalRevoke = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');
    const jpeg = new Blob(['receipt'], {type: 'image/jpeg'});

    let nextID = 0;
    let encode: jest.SpyInstance<void, Parameters<HTMLCanvasElement['toBlob']>>;

    beforeEach(() => {
        jest.clearAllMocks();
        createURL.mockImplementation(() => `blob:receipt-${++nextID}`);
        Object.defineProperty(URL, 'createObjectURL', {value: createURL, configurable: true});
        Object.defineProperty(URL, 'revokeObjectURL', {value: revokeURL, configurable: true});
        jest.spyOn(HTMLImageElement.prototype, 'src', 'set').mockImplementation(function load(this: HTMLImageElement) {
            this.width = 640;
            this.height = 480;
            this.dispatchEvent(new Event('load'));
        });
        const context: jest.SpyInstance = jest.spyOn(HTMLCanvasElement.prototype, 'getContext');
        context.mockReturnValue({drawImage: jest.fn()});
        encode = jest.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => callback(jpeg));
        jest.spyOn(global, 'fetch').mockResolvedValue(createMock<Response>({ok: true}));
    });

    afterEach(() => {
        jest.restoreAllMocks();
        for (const [key, descriptor] of Object.entries({createObjectURL: originalCreate, revokeObjectURL: originalRevoke})) {
            if (descriptor) {
                Object.defineProperty(URL, key, descriptor);
            } else {
                Reflect.deleteProperty(URL, key);
            }
        }
    });

    it('reuses the completed JPEG when confirmation reopens with unchanged photos', async () => {
        // Given an already stitched receipt
        const first = await stitchOdometerImages('blob:start', 'blob:end');

        // When the same ordered pair is requested again
        const second = await stitchOdometerImages('blob:start', 'blob:end');

        // Then no new canvas or URL is needed
        expect(second).toEqual(first);
        expect(encode).toHaveBeenCalledTimes(1);
        expect(createURL).toHaveBeenCalledTimes(1);
        expect(revokeURL).not.toHaveBeenCalledWith(first?.uri);
    });

    it('rebuilds after a photo changes or the photos swap positions', async () => {
        // Given a pair whose order determines the receipt layout
        const first = await stitchOdometerImages('blob:a', 'blob:b');

        // When the end photo changes and the order is then reversed
        await stitchOdometerImages('blob:a', 'blob:c');
        await stitchOdometerImages('blob:c', 'blob:a');

        // Then each pair is encoded and the obsolete URL is released
        expect(createURL).toHaveBeenCalledTimes(3);
        expect(revokeURL).toHaveBeenCalledWith(first?.uri);
    });

    it('rebuilds a revoked output from the original photos', async () => {
        // Given a receipt URL that is no longer readable
        const first = await stitchOdometerImages('blob:left', 'blob:right');
        jest.mocked(global.fetch).mockRejectedValueOnce(new TypeError('Revoked URL'));

        // When confirmation reopens
        const second = await stitchOdometerImages('blob:left', 'blob:right');

        // Then the caller gets a fresh receipt
        expect(second?.uri).not.toBe(first?.uri);
        expect(createURL).toHaveBeenCalledTimes(2);
    });

    it('does not reuse a mutable source even when its path is unchanged', async () => {
        // Given a photo whose contents can change at the same URL
        await stitchOdometerImages('blob:initial', '/end.jpg');

        // When returning to confirmation with the same path
        await stitchOdometerImages('blob:initial', '/end.jpg');

        // Then a new image is required
        expect(encode).toHaveBeenCalledTimes(2);
    });

    it('ignores a late URL check after the start photo changes', async () => {
        // Given a pending check for the previous receipt
        await stitchOdometerImages('blob:original', 'blob:last');
        let finish: ((response: Response) => void) | undefined;
        jest.mocked(global.fetch).mockImplementationOnce(
            () =>
                new Promise<Response>((resolve) => {
                    finish = resolve;
                }),
        );
        const pending = stitchOdometerImages('blob:original', 'blob:last');

        // When another pair finishes before the check
        const current = await stitchOdometerImages('blob:replacement', 'blob:last');
        finish?.(createMock<Response>({ok: true}));

        // Then the stale check cannot return the revoked receipt
        await expect(pending).resolves.toBeNull();
        expect(current?.uri).toBeDefined();
        expect(revokeURL).not.toHaveBeenCalledWith(current?.uri);
    });

    it('discards an older encode that finishes after the replacement', async () => {
        // Given a pending canvas callback for the previous pair
        let finish: BlobCallback | undefined;
        encode.mockImplementationOnce((callback) => {
            finish = callback;
        });
        const pending = stitchOdometerImages('blob:old', 'blob:finish');
        await new Promise<void>((resolve) => {
            setImmediate(resolve);
        });

        // When a replacement finishes first
        const current = await stitchOdometerImages('blob:new', 'blob:finish');
        finish?.(jpeg);

        // Then the pending result cannot revoke the new receipt
        await expect(pending).resolves.toBeNull();
        expect(createURL).toHaveBeenCalledTimes(1);
        expect(revokeURL).not.toHaveBeenCalledWith(current?.uri);
    });
});
