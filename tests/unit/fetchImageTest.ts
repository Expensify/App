import fetchImage from '@libs/fetchImage';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';

import createMock from '../utils/createMock';
import {getGlobalFetchMock} from '../utils/TestHelper';

type NativeImageResponse = {
    path: () => string;
    info: () => {status: number};
    flush: () => Promise<void>;
};

const mockBlobUtilFetch = jest.fn<Promise<NativeImageResponse>, [string, string, Record<string, string>]>(() =>
    Promise.resolve({path: () => '/cache/temp_image.jpg', info: () => ({status: 200}), flush: () => Promise.resolve()}),
);

jest.mock('react-native-blob-util', () => ({
    __esModule: true,
    default: {
        fs: {dirs: {CacheDir: '/cache'}},
        config: () => ({fetch: mockBlobUtilFetch}),
    },
}));

const ENCRYPTED_TOKEN = 'testEncryptedToken123';
const RECEIPT_URL = `${CONFIG.EXPENSIFY.EXPENSIFY_URL}receipts/w_receipt.jpg`;
const ATTACKER_IMAGE_URL = 'https://attacker.example/receipt.jpg';

/**
 * Jest resolves `@libs/fetchImage` to the native file, so the web file is loaded by its path.
 */
function loadWebFetchImage(): typeof fetchImage {
    let webFetchImage: typeof fetchImage | undefined;
    jest.isolateModules(() => {
        webFetchImage = jest.requireActual<{default: typeof fetchImage}>('../../src/libs/fetchImage/index.web.ts').default;
    });

    if (!webFetchImage) {
        throw new Error('Failed to load the web fetchImage');
    }
    return webFetchImage;
}

describe('fetchImage', () => {
    describe('native', () => {
        beforeEach(() => {
            mockBlobUtilFetch.mockClear();
        });

        it('discards the cached error response instead of returning it as a receipt', async () => {
            // Given an error body cached by the native downloader
            const flush = jest.fn(() => Promise.resolve());
            mockBlobUtilFetch.mockResolvedValueOnce({path: () => '/cache/error.jpg', info: () => ({status: CONST.HTTP_STATUS.UNAUTHORIZED}), flush});

            // When the token is rejected, the caller can retry with a new one
            await expect(fetchImage(RECEIPT_URL, ENCRYPTED_TOKEN)).rejects.toThrow('401');

            // Then the error file is discarded
            expect(flush).toHaveBeenCalledTimes(1);
        });

        it('sends the token header to an Expensify server', async () => {
            // Given a receipt image on an Expensify server
            // When downloading it to edit on device
            await fetchImage(RECEIPT_URL, ENCRYPTED_TOKEN);

            // Then the request carries the token the server needs
            expect(mockBlobUtilFetch).toHaveBeenCalledWith('GET', RECEIPT_URL, {
                [CONST.CHAT_ATTACHMENT_TOKEN_KEY]: ENCRYPTED_TOKEN,
            });
        });

        it('sends no token header to a host outside Expensify', async () => {
            // Given an image on a host that is not an Expensify server
            // When downloading it to edit on device
            await fetchImage(ATTACKER_IMAGE_URL, ENCRYPTED_TOKEN);

            // Then the request goes out with no headers, so that host never sees the token
            expect(mockBlobUtilFetch).toHaveBeenCalledWith('GET', ATTACKER_IMAGE_URL, {});
        });
    });

    describe('web', () => {
        const originalFetch = global.fetch;
        const mockFetch = getGlobalFetchMock({blob: () => Promise.resolve(new Blob())});

        beforeAll(() => {
            global.fetch = mockFetch;
            jest.spyOn(URL, 'createObjectURL').mockReturnValue('blob:https://new.expensify.com/1234-5678');
        });

        afterAll(() => {
            global.fetch = originalFetch;
            jest.restoreAllMocks();
        });

        beforeEach(() => {
            mockFetch.mockClear();
        });

        it('rejects an unauthorized response before creating a receipt blob', async () => {
            // Given a failed HTTP response that still has a body
            const webFetchImage = loadWebFetchImage();
            const blob = jest.fn(() => Promise.resolve(new Blob()));
            mockFetch.mockResolvedValueOnce(createMock<Response>({ok: false, status: CONST.HTTP_STATUS.UNAUTHORIZED, blob}));

            // When the token is rejected, the caller can retry with a new one
            await expect(webFetchImage(RECEIPT_URL, ENCRYPTED_TOKEN)).rejects.toThrow('401');

            // Then the error body never becomes an editable image
            expect(blob).not.toHaveBeenCalled();
        });

        it('sends the token header to an Expensify server', async () => {
            // Given a receipt image on an Expensify server
            const webFetchImage = loadWebFetchImage();

            // When downloading it to edit in the browser
            await webFetchImage(RECEIPT_URL, ENCRYPTED_TOKEN);

            // Then the request carries the token the server needs
            expect(mockFetch).toHaveBeenCalledWith(RECEIPT_URL, {
                headers: {[CONST.CHAT_ATTACHMENT_TOKEN_KEY]: ENCRYPTED_TOKEN},
            });
        });

        describe('with a copy that the viewer saved', () => {
            const savedPhoto = new Blob(['the saved photo']);
            const serverPhoto = new Blob(['the photo from the server']);
            const photoAddresses = new Map<Blob | MediaSource, string>([
                [savedPhoto, 'blob:saved-photo'],
                [serverPhoto, 'blob:server-photo'],
            ]);
            const createSavedCopy = (contentType: string, content: Blob) => createMock<Response>({headers: {get: () => contentType}, blob: () => Promise.resolve(content)});
            const server = jest.fn(() => Promise.resolve(createMock<Response>({ok: true, blob: () => Promise.resolve(serverPhoto)})));
            let savedCopy: Response | undefined;

            beforeEach(() => {
                server.mockClear();
                global.fetch = server;
                jest.spyOn(URL, 'createObjectURL').mockImplementation((photo) => photoAddresses.get(photo) ?? 'blob:unknown-photo');
                // The browser only finds a copy under the address and the cache name that the viewer saved it with
                const match = (url: string, {cacheName}: {cacheName: string}) => Promise.resolve(url === RECEIPT_URL && cacheName === CONST.CACHE_NAME.AUTH_IMAGES ? savedCopy : undefined);
                Object.defineProperty(window, 'caches', {configurable: true, value: {match}});
            });

            afterEach(() => {
                global.fetch = mockFetch;
                Reflect.deleteProperty(window, 'caches');
            });

            it('uses the saved copy instead of asking the server', async () => {
                // Given a receipt photo that the viewer already showed and saved
                const webFetchImage = loadWebFetchImage();
                savedCopy = createSavedCopy('image/jpeg', savedPhoto);

                // When it is needed for an edit
                const photo = await webFetchImage(RECEIPT_URL, ENCRYPTED_TOKEN);

                // Then the edit gets the saved photo, and no request reaches the server
                expect(photo).toBe('blob:saved-photo');
                expect(server).not.toHaveBeenCalled();
            });

            it.each([
                ['is not an image', createSavedCopy('text/html', new Blob(['error page']))],
                ['is empty', createSavedCopy('image/jpeg', new Blob())],
                ['is missing', undefined],
            ])('gets the photo from the server when the copy %s', async (_reason, unusableCopy) => {
                // Given no saved copy that can be edited
                const webFetchImage = loadWebFetchImage();
                savedCopy = unusableCopy;

                // When the photo is needed for an edit
                const photo = await webFetchImage(RECEIPT_URL, ENCRYPTED_TOKEN);

                // Then the edit gets the photo from the server
                expect(photo).toBe('blob:server-photo');
            });
        });

        it('sends no token header to a host outside Expensify', async () => {
            // Given an image on a host that is not an Expensify server
            const webFetchImage = loadWebFetchImage();

            // When downloading it to edit in the browser
            await webFetchImage(ATTACKER_IMAGE_URL, ENCRYPTED_TOKEN);

            // Then the request goes out with no headers, so that host never sees the token
            expect(mockFetch).toHaveBeenCalledWith(ATTACKER_IMAGE_URL, {
                headers: undefined,
            });
        });
    });
});
