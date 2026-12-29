/**
 * Reopening confirmation with unchanged photos. jsdom has no canvas encoder, so use CanvasKit
 * for the JPEG work. Source loading and the blob availability check are mocked. This isolates
 * the avoided encode, while browser traces measure the full interaction.
 */
import stitchOdometerImages from '@libs/stitchOdometerImages/index.web';

import CanvasKitInit from 'canvaskit-wasm/full';
import {measureAsyncFunction} from 'reassure';

import createMock from '../utils/createMock';

jest.mock('@libs/OdometerUtils', () => ({
    getOdometerImageUri: (uri: string) => uri,
}));

test('Odometer: reopen confirmation with two unchanged web photos', async () => {
    // Given two landscape photos and a combined surface matching the stacked receipt
    const width = 2048;
    const height = 1536;
    const kit = await CanvasKitInit();
    const surface = kit.MakeSurface(width, height * 2);
    if (!surface) {
        throw new Error('Unable to create the benchmark surface');
    }
    const originalURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
    const originalRevoke = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');
    try {
        Object.defineProperty(URL, 'createObjectURL', {configurable: true, value: () => 'blob:receipt'});
        Object.defineProperty(URL, 'revokeObjectURL', {configurable: true, value: jest.fn()});
        jest.spyOn(global, 'fetch').mockResolvedValue(createMock<Response>({ok: true}));
        jest.spyOn(HTMLImageElement.prototype, 'src', 'set').mockImplementation(function load(this: HTMLImageElement) {
            this.width = width;
            this.height = height;
            this.dispatchEvent(new Event('load'));
        });
        const context: jest.SpyInstance = jest.spyOn(HTMLCanvasElement.prototype, 'getContext');
        context.mockReturnValue({drawImage: jest.fn()});
        surface.getCanvas().clear(kit.WHITE);
        jest.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => {
            const snapshot = surface.makeImageSnapshot();
            try {
                const bytes = snapshot.encodeToBytes(kit.ImageFormat.JPEG, 92);
                callback(bytes ? new Blob([new Uint8Array(bytes)], {type: 'image/jpeg'}) : null);
            } finally {
                snapshot.delete();
            }
        });

        // When the first visit has already produced a valid receipt
        const reopen = () => stitchOdometerImages('blob:start', 'blob:end');
        expect((await reopen())?.uri).toBe('blob:receipt');

        // Then time only repeat visits, including any unnecessary JPEG encodes
        await measureAsyncFunction(reopen, {runs: 10, warmupRuns: 2});
    } finally {
        surface.dispose();
        jest.restoreAllMocks();
        for (const [key, descriptor] of Object.entries({createObjectURL: originalURL, revokeObjectURL: originalRevoke})) {
            if (descriptor) {
                Object.defineProperty(URL, key, descriptor);
            } else {
                Reflect.deleteProperty(URL, key);
            }
        }
    }
});
