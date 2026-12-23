import {act, renderHook, waitFor} from '@testing-library/react-native';

import {shareReceiptPDF, useSharedReceiptPDFSource} from '@components/PDFView/sharedReceiptPDF.web';

const SOURCE_URL = 'https://www.expensify.com/receipts/w_receipt.pdf?encryptedAuthToken=abc';
const OBJECT_URL = 'blob:receipt';

const createObjectURL = jest.fn(() => OBJECT_URL);
const revokeObjectURL = jest.fn();
const originalResponse = Object.getOwnPropertyDescriptor(global, 'Response');
const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');

class MockResponse {
    blob() {
        return Promise.resolve({});
    }
}

function restoreURLMethod(name: 'createObjectURL' | 'revokeObjectURL', descriptor: PropertyDescriptor | undefined) {
    if (descriptor) {
        Object.defineProperty(URL, name, descriptor);
        return;
    }
    Reflect.deleteProperty(URL, name);
}

describe('sharedReceiptPDF', () => {
    beforeEach(() => {
        // The jest environment's Blob polyfill can't hold binary data, unlike a browser, and only the object URL matters here
        Object.defineProperty(global, 'Response', {value: MockResponse, configurable: true, writable: true});
        Object.defineProperty(URL, 'createObjectURL', {
            value: createObjectURL.mockClear(),
            configurable: true,
            writable: true,
        });
        Object.defineProperty(URL, 'revokeObjectURL', {
            value: revokeObjectURL.mockClear(),
            configurable: true,
            writable: true,
        });
    });

    afterEach(() => {
        if (originalResponse) {
            Object.defineProperty(global, 'Response', originalResponse);
        }
        restoreURLMethod('createObjectURL', originalCreateObjectURL);
        restoreURLMethod('revokeObjectURL', originalRevokeObjectURL);
    });

    it('downloads normally when no preview holds the receipt', () => {
        // Given no inline preview has loaded this receipt
        // When the full-screen viewer opens it
        const {result} = renderHook(() => useSharedReceiptPDFSource(SOURCE_URL, true));

        // Then it uses the receipt URL, as it did before
        expect(result.current).toBe(SOURCE_URL);
        expect(createObjectURL).not.toHaveBeenCalled();
    });

    it('only reuses a preview for the exact same URL in the full-screen viewer', () => {
        // Given a preview holds the receipt
        const preview = {getData: jest.fn(async () => new Uint8Array([1]))};
        const withdraw = shareReceiptPDF(SOURCE_URL, preview);

        // When a different URL (another receipt or a refreshed token) opens, or the viewer isn't the full-screen one
        const otherURL = renderHook(() => useSharedReceiptPDFSource(`${SOURCE_URL}2`, true));
        const embeddedViewer = renderHook(() => useSharedReceiptPDFSource(SOURCE_URL, false));

        // Then both download the URL normally and the preview's bytes are never read
        expect(otherURL.result.current).toBe(`${SOURCE_URL}2`);
        expect(embeddedViewer.result.current).toBe(SOURCE_URL);
        expect(preview.getData).not.toHaveBeenCalled();
        withdraw();
    });

    it('uses a temporary copy of the preview and deletes it when the viewer closes', async () => {
        // Given a preview holds the receipt
        const withdraw = shareReceiptPDF(SOURCE_URL, {
            getData: async () => new Uint8Array([1, 2]),
        });

        // When the full-screen viewer opens the same URL
        const {result, unmount} = renderHook(() => useSharedReceiptPDFSource(SOURCE_URL, true));

        // Then it waits for the copy instead of starting a download, then loads the copy
        expect(result.current).toBeUndefined();
        await waitFor(() => expect(result.current).toBe(OBJECT_URL));

        // When the viewer closes, the copy is released so it doesn't stay in memory
        unmount();
        expect(revokeObjectURL).toHaveBeenCalledWith(OBJECT_URL);
        withdraw();
    });

    it('downloads normally if the preview is torn down while its bytes are read', async () => {
        // Given a preview whose PDF.js worker is gone, so reading its bytes fails
        const withdraw = shareReceiptPDF(SOURCE_URL, {
            getData: jest.fn().mockRejectedValue(new Error('Worker was destroyed')),
        });

        // When the full-screen viewer opens the same URL
        const {result} = renderHook(() => useSharedReceiptPDFSource(SOURCE_URL, true));
        // Then it falls back to downloading the receipt
        await waitFor(() => expect(result.current).toBe(SOURCE_URL));
        expect(createObjectURL).not.toHaveBeenCalled();
        withdraw();
    });

    it('downloads normally if the preview closes before its bytes arrive', async () => {
        // Given the viewer started reading a preview's bytes
        let finishReading: (bytes: Uint8Array) => void = () => {};
        const withdraw = shareReceiptPDF(SOURCE_URL, {
            getData: () =>
                new Promise<Uint8Array>((resolve) => {
                    finishReading = resolve;
                }),
        });
        const {result} = renderHook(() => useSharedReceiptPDFSource(SOURCE_URL, true));

        // When the preview unmounts before the read finishes
        withdraw();
        await act(async () => finishReading(new Uint8Array([1])));

        // Then the viewer downloads the URL instead of using bytes from a preview that is gone
        await waitFor(() => expect(result.current).toBe(SOURCE_URL));
        expect(createObjectURL).not.toHaveBeenCalled();
    });

    it("doesn't let an older preview withdraw a newer one for the same URL", async () => {
        // Given a preview was replaced by a newer one for the same URL
        const withdrawOld = shareReceiptPDF(SOURCE_URL, {
            getData: async () => new Uint8Array([1]),
        });
        const withdrawNew = shareReceiptPDF(SOURCE_URL, {
            getData: async () => new Uint8Array([2]),
        });

        // When the older one unmounts
        withdrawOld();

        // Then the newer preview is still shared with the viewer
        const {result} = renderHook(() => useSharedReceiptPDFSource(SOURCE_URL, true));
        await waitFor(() => expect(result.current).toBe(OBJECT_URL));
        withdrawNew();
    });

    it("doesn't wait forever when the preview unmounts while a partly downloaded PDF is still loading", async () => {
        // Given a preview whose remaining bytes never arrive, because its worker stops downloading when it unmounts
        const withdraw = shareReceiptPDF(SOURCE_URL, {getData: () => new Promise<Uint8Array>(() => {})});
        const {result} = renderHook(() => useSharedReceiptPDFSource(SOURCE_URL, true));

        // When the preview unmounts
        withdraw();

        // Then the viewer stops waiting and downloads the receipt itself
        await waitFor(() => expect(result.current).toBe(SOURCE_URL));
    });

    it('keeps sharing an older preview when a newer one for the same URL unmounts', async () => {
        // Given two mounted previews of the same receipt
        const withdrawOld = shareReceiptPDF(SOURCE_URL, {getData: async () => new Uint8Array([1])});
        const withdrawNew = shareReceiptPDF(SOURCE_URL, {getData: async () => new Uint8Array([2])});

        // When the newer one unmounts
        withdrawNew();

        // Then the older one, still on screen, is still shared with the viewer
        const {result} = renderHook(() => useSharedReceiptPDFSource(SOURCE_URL, true));
        await waitFor(() => expect(result.current).toBe(OBJECT_URL));
        withdrawOld();
    });
});
