import {act, renderHook} from '@testing-library/react-native';

import useLocalReceiptThumbnail, {precacheReceiptImage} from '@hooks/useLocalReceiptThumbnail';

import {finish, recordUpgrade, start} from '@libs/ReceiptStorage/receiptUpgrades';

const mockGenerateThumbnail = jest.fn<Promise<string | null>, [string]>();
jest.mock('@pages/iou/request/step/IOURequestStepScan/cropImageToAspectRatio', () => ({
    generateThumbnail: (sourceUri: string) => mockGenerateThumbnail(sourceUri),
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

    it('revokes a generated web blob thumbnail when the last consumer unmounts, while keeping precached source URIs intact', async () => {
        const revokeSpy = jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
        const sourceUri = 'blob:http://localhost/original-receipt-1';
        const generatedThumbUri = 'blob:http://localhost/generated-thumb-1';
        mockGenerateThumbnail.mockResolvedValueOnce(generatedThumbUri);

        const {result, unmount} = renderHook(() => useLocalReceiptThumbnail(sourceUri, true));
        await act(async () => {
            await Promise.resolve();
        });
        expect(result.current.thumbnailUri).toBe(generatedThumbUri);

        unmount();
        expect(revokeSpy).toHaveBeenCalledWith(generatedThumbUri);

        // Precached source URIs belong to the caller, not the thumbnail cache, so unmounting must not revoke them.
        revokeSpy.mockClear();
        const precachedUri = 'blob:http://localhost/precached-receipt-1';
        precacheReceiptImage(precachedUri);
        const {unmount: unmountPrecached} = renderHook(() => useLocalReceiptThumbnail(precachedUri, true));
        unmountPrecached();
        expect(revokeSpy).not.toHaveBeenCalled();

        revokeSpy.mockRestore();
    });

    it('revokes a generated web blob thumbnail when the consumer unmounts while generation is still in flight', async () => {
        const revokeSpy = jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
        const sourceUri = 'blob:http://localhost/original-receipt-inflight';
        const generatedThumbUri = 'blob:http://localhost/generated-thumb-inflight';
        let resolveThumb: ((value: string | null) => void) | undefined;
        mockGenerateThumbnail.mockImplementationOnce(
            () =>
                new Promise<string | null>((resolve) => {
                    resolveThumb = resolve;
                }),
        );

        const {unmount} = renderHook(() => useLocalReceiptThumbnail(sourceUri, true));
        unmount();

        await act(async () => {
            resolveThumb?.(generatedThumbUri);
            await Promise.resolve();
        });

        expect(revokeSpy).toHaveBeenCalledWith(generatedThumbUri);
        revokeSpy.mockRestore();
    });
});
