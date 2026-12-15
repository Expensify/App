import type ReceiptStorageType from '@libs/ReceiptStorage/types';
import type {ResolveReceiptFile} from '@libs/ReceiptUploadRetryHandler/types';

jest.mock('@libs/ReceiptStorage', () => jest.requireActual<{default: ReceiptStorageType}>('@libs/ReceiptStorage/index.ts'));

const ReceiptStorage = jest.requireActual<{default: ReceiptStorageType}>('@libs/ReceiptStorage/index.ts').default;
const resolveReceiptFile = jest.requireActual<{default: ResolveReceiptFile}>('@libs/ReceiptUploadRetryHandler/resolveReceiptFile.ts').default;
const isRetrySupported = jest.requireActual<{default: (source: string) => boolean}>('@libs/ReceiptUploadRetryHandler/isRetrySupported.ts').default;

const fetchMock = jest.fn();

describe('web receipt retry', () => {
    beforeEach(() => {
        fetchMock.mockReset();
        global.fetch = fetchMock;
    });

    it('rebuilds the picked receipt as a File, so the retry uploads its bytes', async () => {
        // Given a receipt picked in this page, whose blob URL is still alive
        const source = 'blob:https://new.expensify.com/alive';
        ReceiptStorage.retain(source);
        fetchMock.mockResolvedValue({blob: () => Promise.resolve(new Blob(['receipt-bytes'], {type: 'image/jpeg'}))});

        // When the retry resolves the failed receipt
        const file = await resolveReceiptFile(source, 'receipt.jpg');

        // Then it gets an uploadable File with the original name and type, which is what RequestMoney sends
        expect(isRetrySupported(source)).toBe(true);
        expect(file).toBeInstanceOf(File);
        expect(file?.name).toBe('receipt.jpg');
        expect(file?.type).toBe('image/jpeg');
    });

    it('hides Try again for a blob URL from an earlier page load, because its bytes are gone', async () => {
        // Given a receipt error restored from Onyx after a reload, pointing at a blob URL this page never created
        const source = 'blob:https://new.expensify.com/from-before-reload';

        // When the view asks whether it can retry, and the retry tries to resolve the file anyway
        const canRetry = isRetrySupported(source);
        const file = await resolveReceiptFile(source, 'receipt.jpg');

        // Then Try again is hidden and nothing is fetched, because the blob died with the previous document
        expect(canRetry).toBe(false);
        expect(file).toBeUndefined();
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('reports the file as missing when the blob URL can no longer be read', async () => {
        // Given a receipt picked in this page whose blob URL fails to load
        const source = 'blob:https://new.expensify.com/revoked';
        ReceiptStorage.retain(source);
        fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

        // When the retry resolves the failed receipt
        const file = await resolveReceiptFile(source, 'receipt.jpg');

        // Then it gets nothing, so the retry ends as fileMissing instead of sending an expense without a receipt
        expect(file).toBeUndefined();
    });
});
