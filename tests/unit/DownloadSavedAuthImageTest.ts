import {WRITE_COMMANDS} from '@libs/API/types';
import {getApiRoot, getCommandURL} from '@libs/ApiUtils';
import type {FileDownload} from '@libs/fileDownload/types';

import CONST from '@src/CONST';

import createMock from '../utils/createMock';
import {translateLocal} from '../utils/TestHelper';

const mockFetch = jest.fn<Promise<Response>, Parameters<typeof fetch>>();
const mockMatch = jest.fn<Promise<Response | undefined>, [string, {cacheName: string}]>();
const mockCreateDownloadLink = jest.fn<void, [string, string]>();
const mockCreateObjectURL = jest.fn<string, [Blob]>();

jest.mock('@libs/openExternalLink', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@libs/fileDownload/createDownloadLink', () => ({__esModule: true, default: (href: string, fileName: string) => mockCreateDownloadLink(href, fileName)}));

const fetchFileDownload = jest.requireActual<{default: FileDownload}>('@libs/fileDownload/DownloadUtils.web.ts').default;
const IMAGE_URL = `${getApiRoot()}chat-attachments/1/w_photo.jpg`;
const DOWNLOAD_URL = `${IMAGE_URL}?encryptedAuthToken=token%3D`;
// jsdom has no createObjectURL, so the test adds one and puts the original state back afterwards
const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
const createResponse = (contentType: string, content = 'photo') =>
    createMock<Response>({ok: true, status: 200, headers: {get: () => contentType}, blob: () => Promise.resolve(new Blob([content]))});
const unreadableResponse = createMock<Response>({ok: true, status: 200, headers: {get: () => 'image/jpeg'}, blob: () => Promise.reject(new Error('unreadable'))});

beforeEach(() => {
    mockFetch.mockReset().mockResolvedValue(createResponse('image/jpeg'));
    mockMatch.mockReset().mockResolvedValue(undefined);
    mockCreateDownloadLink.mockReset();
    mockCreateObjectURL.mockReset().mockReturnValue('blob:photo');
    global.fetch = mockFetch;
    Object.defineProperty(window, 'caches', {configurable: true, value: {match: mockMatch}});
    Object.defineProperty(URL, 'createObjectURL', {configurable: true, writable: true, value: mockCreateObjectURL});
});

afterEach(() => {
    Reflect.deleteProperty(window, 'caches');
    if (originalCreateObjectURL) {
        Object.defineProperty(URL, 'createObjectURL', originalCreateObjectURL);
    } else {
        Reflect.deleteProperty(URL, 'createObjectURL');
    }
});

describe('download of an image that the app already saved', () => {
    it('takes the saved image and does not ask the server', async () => {
        // Given a photo that the app saved under its address without the token when it was shown
        const savedContent = 'the saved photo';
        mockMatch.mockImplementation((url) => Promise.resolve(url === IMAGE_URL ? createResponse('image/jpeg', savedContent) : undefined));

        // When it is downloaded
        await fetchFileDownload(translateLocal, DOWNLOAD_URL, 'photo.jpg');

        // Then the saved copy is used, and no request is sent
        expect(mockMatch).toHaveBeenCalledWith(IMAGE_URL, {cacheName: CONST.CACHE_NAME.AUTH_IMAGES});
        expect(mockFetch).not.toHaveBeenCalled();
        expect(mockCreateObjectURL.mock.calls.at(0)?.[0].size).toBe(savedContent.length);
        expect(mockCreateDownloadLink).toHaveBeenCalledTimes(1);
    });

    it.each([
        ['nothing is saved', () => mockMatch.mockResolvedValue(undefined)],
        ['the saved copy is an error page', () => mockMatch.mockResolvedValue(createResponse('text/html'))],
        ['the saved copy is empty', () => mockMatch.mockResolvedValue(createResponse('image/jpeg', ''))],
        ['the saved copy cannot be read', () => mockMatch.mockResolvedValue(unreadableResponse)],
        ['the cache cannot be read', () => mockMatch.mockRejectedValue(new Error('unavailable'))],
        ['the browser has no Cache API', () => Reflect.deleteProperty(window, 'caches')],
    ])('asks the server when %s', async (_reason, prepare) => {
        // Given no usable copy
        prepare();

        // When the photo is downloaded
        await fetchFileDownload(translateLocal, DOWNLOAD_URL, 'photo.jpg');

        // Then it comes from the server, with the token in the address
        expect(mockFetch).toHaveBeenCalledTimes(1);
        expect(mockFetch.mock.calls.at(0)?.[0]).toBe(DOWNLOAD_URL);
        expect(mockCreateDownloadLink).toHaveBeenCalledTimes(1);
    });

    it('asks the server when the token is not the last part of the address', async () => {
        // Given a saved photo, and a download address with another parameter after the token
        mockMatch.mockImplementation((url) => Promise.resolve(url === IMAGE_URL ? createResponse('image/jpeg') : undefined));
        const downloadURL = `${IMAGE_URL}?encryptedAuthToken=token%3D&other=1`;

        // When it is downloaded
        await fetchFileDownload(translateLocal, downloadURL, 'photo.jpg');

        // Then the address is not changed, so the saved copy isn't found and the server is asked with the same address
        expect(mockMatch).toHaveBeenCalledWith(downloadURL, {cacheName: CONST.CACHE_NAME.AUTH_IMAGES});
        expect(mockFetch).toHaveBeenCalledTimes(1);
        expect(mockFetch.mock.calls.at(0)?.[0]).toBe(downloadURL);
    });

    it('never looks for a saved copy of an export', async () => {
        // Given an export, which is a POST to the API
        const exportURL = getCommandURL({command: WRITE_COMMANDS.EXPORT_REPORT_TO_CSV});

        // When it is downloaded
        await fetchFileDownload(translateLocal, exportURL, 'export.csv', '', false, new FormData(), CONST.NETWORK.METHOD.POST, jest.fn());

        // Then only the server is asked
        expect(mockMatch).not.toHaveBeenCalled();
        expect(mockFetch).toHaveBeenCalledTimes(1);
    });
});
