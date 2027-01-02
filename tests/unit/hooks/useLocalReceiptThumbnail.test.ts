import {act, renderHook} from '@testing-library/react-native';

import useLocalReceiptThumbnail, {precacheReceiptImage} from '@hooks/useLocalReceiptThumbnail';

import {finish, recordUpgrade, start} from '@libs/ReceiptStorage/receiptUpgrades';

type MockThumbnailOptions = {shouldSkip?: () => boolean};
const mockGenerateThumbnail = jest.fn<Promise<string | null | undefined>, [string, MockThumbnailOptions?]>();
jest.mock('@pages/iou/request/step/IOURequestStepScan/cropImageToAspectRatio', () => ({
    generateThumbnail: (sourceUri: string, options?: MockThumbnailOptions) => mockGenerateThumbnail(sourceUri, options),
}));

const FOLDER = 'file:///var/mobile/Containers/Data/Application/AAAA/Documents/Receipts-Upload';

/** Each test uses its own receipt, since the thumbnail cache outlives a single hook. */
function buildReceipt(name: string) {
    return {name, uri: `${FOLDER}/${name}`};
}

function upgradeReceipt(name: string) {
    act(() => {
        start(name);
        recordUpgrade(name);
        finish(name);
    });
}

describe('useLocalReceiptThumbnail', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockGenerateThumbnail.mockResolvedValue(null);
    });

    it('skips thumbnail generation when the preview already displays the original blob', () => {
        // Given a dropped receipt without a cached thumbnail
        const uri = 'blob:receipt-without-thumbnail';

        // When the preview only needs a thumbnail if one is already available
        const {result} = renderHook(() => useLocalReceiptThumbnail(uri, true, {generateIfMissing: false}));

        // Then the preview can use the original without scheduling any image processing
        expect(result.current).toEqual({thumbnailUri: undefined, isGenerating: false});
        expect(mockGenerateThumbnail).not.toHaveBeenCalled();
    });

    it('hands back the seeded receipt untouched while nothing has replaced it', () => {
        const {uri} = buildReceipt('receipt_untouched.jpg');
        precacheReceiptImage(uri);

        const {result} = renderHook(() => useLocalReceiptThumbnail(uri, true));

        expect(result.current.thumbnailUri).toBe(uri);
        expect(result.current.isGenerating).toBe(false);
    });

    it('gives the same file a source the image loaders treat as new once a better capture replaces it', () => {
        const {name, uri} = buildReceipt('receipt_replaced.jpg');
        precacheReceiptImage(uri);

        const {result} = renderHook(() => useLocalReceiptThumbnail(uri, true));
        expect(result.current.thumbnailUri).toBe(uri);

        upgradeReceipt(name);

        // The path never changes, so without this the loader would serve the decode it already had.
        expect(result.current.thumbnailUri).toBe(`${uri}#upgraded1`);
    });

    it('moves the marker on rather than stacking it when the same receipt is replaced twice', () => {
        const {name, uri} = buildReceipt('receipt_replaced_twice.jpg');
        precacheReceiptImage(uri);

        const {result} = renderHook(() => useLocalReceiptThumbnail(uri, true));

        upgradeReceipt(name);
        expect(result.current.thumbnailUri).toBe(`${uri}#upgraded1`);

        upgradeReceipt(name);
        // One marker, not two, so the source stays a path the loader can still open.
        expect(result.current.thumbnailUri).toBe(`${uri}#upgraded2`);
    });

    it('leaves a receipt that only finished an upgrade alone, since its bytes never moved', () => {
        const {name, uri} = buildReceipt('receipt_still_the_snapshot.jpg');
        precacheReceiptImage(uri);

        const {result} = renderHook(() => useLocalReceiptThumbnail(uri, true));

        act(() => {
            start(name);
            finish(name);
        });

        expect(result.current.thumbnailUri).toBe(uri);
    });

    it('gives the thumbnail to a second row whose job was skipped', async () => {
        // Given two rows showing the same receipt, ie the Home list and the Expenses list
        const {uri} = buildReceipt('receipt_shown_twice.jpg');
        const thumbnail = `${FOLDER}/thumbnail.jpg`;
        // Jobs run one at a time, and a job is skipped when its thumbnail already exists
        let queue: Promise<unknown> = Promise.resolve();
        mockGenerateThumbnail.mockImplementation((sourceUri, options) => {
            const job = queue.then(() => (options?.shouldSkip?.() ? undefined : thumbnail));
            queue = job;
            return job;
        });
        const first = renderHook(() => useLocalReceiptThumbnail(uri, true));
        const second = renderHook(() => useLocalReceiptThumbnail(uri, true));

        // When both jobs finish
        await act(async () => {
            await queue;
        });

        // Then both rows show the thumbnail
        expect(first.result.current).toEqual({thumbnailUri: thumbnail, isGenerating: false});
        expect(second.result.current).toEqual({thumbnailUri: thumbnail, isGenerating: false});
    });
});
