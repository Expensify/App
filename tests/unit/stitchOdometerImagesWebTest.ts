/** Exercise cancellation of overlapping web canvas encodes. */
import stitchOdometerImages from '@libs/stitchOdometerImages/index.web';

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

    it('does not revoke the reused receipt when an abandoned encode finishes', async () => {
        const receipt = await stitchOdometerImages('blob:start', 'blob:end');
        const controller = new AbortController();
        let finish: BlobCallback | undefined;
        encode.mockImplementationOnce((callback) => {
            finish = callback;
        });
        const pending = stitchOdometerImages('blob:other', 'blob:end', controller.signal);
        await new Promise<void>((resolve) => {
            setImmediate(resolve);
        });

        // Returning to the saved pair skips the encoder, so no newer encode supersedes this one.
        controller.abort();
        finish?.(jpeg);
        await expect(pending).resolves.toBeNull();
        expect(revokeURL).not.toHaveBeenCalledWith(receipt?.uri);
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
