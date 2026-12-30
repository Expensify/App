import addEncryptedAuthTokenToURL from '@libs/addEncryptedAuthTokenToURL';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getApiRoot, getCommandURL} from '@libs/ApiUtils';
import type {FileDownload} from '@libs/fileDownload/types';

import CONST from '@src/CONST';

import createMock from '../utils/createMock';
import {translateLocal} from '../utils/TestHelper';

/** What the user got: one entry for each downloaded file. */
const mockDownloads: string[] = [];

jest.mock('@libs/openExternalLink', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@libs/fileDownload/createDownloadLink', () => ({__esModule: true, default: (href: string) => mockDownloads.push(href)}));

const fetchFileDownload = jest.requireActual<{default: FileDownload}>('@libs/fileDownload/DownloadUtils.web.ts').default;
const IMAGE_URL = `${getApiRoot()}chat-attachments/1/w_photo.jpg`;
const DOWNLOAD_URL = addEncryptedAuthTokenToURL(IMAGE_URL, 'token=');
const SAVED_PHOTO = 'the saved photo';
const SERVER_PHOTO = 'the photo from the server';

/** The addresses that the server was asked for. */
let requestedURLs: Array<Parameters<typeof fetch>[0]> = [];
/** What the app saved in the browser, by address. */
let savedImages: Record<string, Response> = {};

// jsdom has no createObjectURL, so the test adds one and puts the original state back afterwards
const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
const originalFetch = global.fetch;
const createResponse = (contentType: string, content: string) =>
    createMock<Response>({ok: true, status: 200, headers: {get: () => contentType}, blob: () => Promise.resolve(new Blob([content]))});
const unreadableResponse = createMock<Response>({ok: true, status: 200, headers: {get: () => 'image/jpeg'}, blob: () => Promise.reject(new Error('unreadable'))});

function setBrowserCache(match: (url: string, options: {cacheName: string}) => Promise<Response | undefined>) {
    Object.defineProperty(window, 'caches', {configurable: true, value: {match}});
}

beforeEach(() => {
    mockDownloads.length = 0;
    requestedURLs = [];
    savedImages = {};
    global.fetch = jest.fn<Promise<Response>, Parameters<typeof fetch>>((url) => {
        requestedURLs.push(url);
        return Promise.resolve(createResponse('image/jpeg', SERVER_PHOTO));
    });
    setBrowserCache((url, {cacheName}) => Promise.resolve(cacheName === CONST.CACHE_NAME.AUTH_IMAGES ? savedImages[url] : undefined));
    // The two photos have different sizes, so the size tells which one the user got
    Object.defineProperty(URL, 'createObjectURL', {
        configurable: true,
        writable: true,
        value: (blob: Blob) => [SAVED_PHOTO, SERVER_PHOTO].find((photo) => photo.length === blob.size) ?? 'another file',
    });
});

afterEach(() => {
    global.fetch = originalFetch;
    Reflect.deleteProperty(window, 'caches');
    if (originalCreateObjectURL) {
        Object.defineProperty(URL, 'createObjectURL', originalCreateObjectURL);
    } else {
        Reflect.deleteProperty(URL, 'createObjectURL');
    }
});

describe('download of an image that the app already saved', () => {
    it('gives the user the saved image without asking the server', async () => {
        // Given a photo that the app saved under its address without the token when it was shown
        savedImages[IMAGE_URL] = createResponse('image/jpeg', SAVED_PHOTO);

        // When it is downloaded
        await fetchFileDownload(translateLocal, DOWNLOAD_URL, 'photo.jpg');

        // Then the user gets the saved photo, and no request is sent
        expect(mockDownloads).toEqual([SAVED_PHOTO]);
        expect(requestedURLs).toEqual([]);
    });

    it.each([
        ['nothing is saved', () => {}],
        [
            'the saved copy is an error page',
            () => {
                savedImages[IMAGE_URL] = createResponse('text/html', 'error page');
            },
        ],
        [
            'the saved copy is empty',
            () => {
                savedImages[IMAGE_URL] = createResponse('image/jpeg', '');
            },
        ],
        [
            'the saved copy cannot be read',
            () => {
                savedImages[IMAGE_URL] = unreadableResponse;
            },
        ],
        ['the cache cannot be read', () => setBrowserCache(() => Promise.reject(new Error('unavailable')))],
        ['the browser has no Cache API', () => Reflect.deleteProperty(window, 'caches')],
    ])('gives the user the photo from the server when %s', async (_reason, prepare) => {
        // Given no usable copy
        prepare();

        // When the photo is downloaded
        await fetchFileDownload(translateLocal, DOWNLOAD_URL, 'photo.jpg');

        // Then it comes from the server, which needs the token in the address
        expect(mockDownloads).toEqual([SERVER_PHOTO]);
        expect(requestedURLs).toEqual([DOWNLOAD_URL]);
    });

    it('still downloads the photo when the token is not the last part of the address', async () => {
        // Given a saved photo, and a download address with another parameter after the token
        savedImages[IMAGE_URL] = createResponse('image/jpeg', SAVED_PHOTO);
        const downloadURL = `${DOWNLOAD_URL}&other=1`;

        // When it is downloaded
        await fetchFileDownload(translateLocal, downloadURL, 'photo.jpg');

        // Then the user gets it from the server, which receives the whole address
        expect(mockDownloads).toEqual([SERVER_PHOTO]);
        expect(requestedURLs).toEqual([downloadURL]);
    });

    it('never gives the user a saved copy of an export', async () => {
        // Given an export, which is a POST to the API, and an image saved under the same address
        const exportURL = getCommandURL({command: WRITE_COMMANDS.EXPORT_REPORT_TO_CSV});
        savedImages[exportURL] = createResponse('image/jpeg', SAVED_PHOTO);

        // When it is downloaded
        await fetchFileDownload(translateLocal, exportURL, 'export.csv', '', false, new FormData(), CONST.NETWORK.METHOD.POST, jest.fn());

        // Then the user gets the new file from the server
        expect(mockDownloads).toEqual([SERVER_PHOTO]);
        expect(requestedURLs).toEqual([exportURL]);
    });
});
