import {WRITE_COMMANDS} from '@libs/API/types';
import {getApiRoot, getCommandURL} from '@libs/ApiUtils';
import type DownloadAttachmentFile from '@libs/fileDownload/downloadAttachmentFile/types';
import type {FileDownload} from '@libs/fileDownload/types';
import {getRulesDocumentSourceURL} from '@libs/PolicyUtils';

import CONST from '@src/CONST';

import {Alert} from 'react-native';
import Share from 'react-native-share';

import createMock from '../utils/createMock';
import {translateLocal} from '../utils/TestHelper';

const MOCK_JWT_AUTH_TOKEN = 'eyJhbGciOiJFUzI1NiJ9.eyJzdWIiOiIxIn0.c2Vzc2lvbg';
const AUTHORIZATION_HEADER = {Authorization: `Bearer ${MOCK_JWT_AUTH_TOKEN}`};
const mockFetch = jest.fn<Promise<Response>, Parameters<typeof fetch>>();
const mockBlobFetch = jest.fn<Promise<unknown>, [string, string, Record<string, string> | undefined]>();
const mockUnlink = jest.fn<Promise<void>, [string]>();
const mockSaveLocalFileToGallery = jest.fn<Promise<string | undefined>, [string, string?, string?]>();
const mockBlobConfig = jest.fn<void, [Record<string, unknown>]>();
const mockHasGalleryWritePermission = jest.fn<Promise<boolean>, []>();
const mockOpenExternalLink = jest.fn<void, [string]>();
const mockCreateDownloadLink = jest.fn<void, [string, string]>();
let mockAuthToken = MOCK_JWT_AUTH_TOKEN;

jest.mock('@libs/Network/NetworkStore', () => ({getAuthToken: () => mockAuthToken}));
jest.mock('@libs/openExternalLink', () => ({__esModule: true, default: (url: string) => mockOpenExternalLink(url)}));
jest.mock('@libs/fileDownload/createDownloadLink', () => ({__esModule: true, default: (href: string, fileName: string) => mockCreateDownloadLink(href, fileName)}));
jest.mock('@libs/fileDownload/hasGalleryWritePermission', () => ({__esModule: true, default: () => mockHasGalleryWritePermission()}));
jest.mock('@libs/fileDownload/saveLocalFileToGallery', () => ({__esModule: true, default: (...args: [string, string?, string?]) => mockSaveLocalFileToGallery(...args)}));
jest.mock('react-native-blob-util', () => ({
    config: (options: Record<string, unknown>) => {
        mockBlobConfig(options);
        return {fetch: (...args: [string, string, Record<string, string> | undefined]) => mockBlobFetch(...args)};
    },
    fs: {dirs: {DownloadDir: '/Download', CacheDir: '/cache'}, unlink: (path: string) => mockUnlink(path)},
}));
jest.mock('react-native-fs', () => ({}));
jest.mock('react-native-share', () => ({open: jest.fn()}));

beforeEach(() => {
    mockFetch.mockReset();
    mockFetch.mockRejectedValue(new Error('offline'));
    global.fetch = mockFetch;
    mockBlobFetch.mockReset();
    mockBlobFetch.mockRejectedValue(new Error('offline'));
    mockBlobConfig.mockReset();
    mockUnlink.mockReset();
    mockUnlink.mockResolvedValue();
    mockSaveLocalFileToGallery.mockReset();
    mockSaveLocalFileToGallery.mockResolvedValue(undefined);
    mockHasGalleryWritePermission.mockReset();
    mockHasGalleryWritePermission.mockResolvedValue(true);
    mockOpenExternalLink.mockReset();
    mockCreateDownloadLink.mockReset();
    mockAuthToken = MOCK_JWT_AUTH_TOKEN;
});

const RULES_DOCUMENT_URL = getRulesDocumentSourceURL('https://s3.amazonaws.com/policy-documents/rules.pdf', '1', 'encryptedAuthToken');

/** A response the API answered with an error instead of the requested file. */
function createDownloadErrorResponse({status, body}: {status: number; body?: unknown}): Response {
    return createMock<Response>({
        ok: status >= 200 && status < 300,
        status,
        headers: {get: (name: string) => (name === 'content-type' ? 'application/json' : null)},
        json: () => (body === undefined ? Promise.reject(new Error('The body is not JSON')) : Promise.resolve(body)),
    });
}

// Jest resolves the iOS implementation by default, so each platform is loaded by its explicit file name
const PLATFORM_MODULES = [
    ['web', '@libs/fileDownload/DownloadUtils.web.ts'],
    ['Android', '@libs/fileDownload/index.android.ts'],
    ['iOS', '@libs/fileDownload/index.ios.ts'],
] as const;

describe.each(PLATFORM_MODULES)('fileDownload on %s', (_platform, modulePath) => {
    const fileDownload = jest.requireActual<{default: FileDownload}>(modulePath).default;

    it('sends a JWT authToken in the Authorization header on an API export', async () => {
        // Given a session whose authToken is a JWT
        // When an export is downloaded with a POST to the API, outside the API queue
        const exportURL = getCommandURL({command: WRITE_COMMANDS.EXPORT_REPORT_TO_CSV});
        await fileDownload(translateLocal, exportURL, 'export.csv', '', false, new FormData(), CONST.NETWORK.METHOD.POST, jest.fn());

        // Then the request carries the JWT in the header, so Cloudflare can validate it at the edge
        expect(mockFetch).toHaveBeenCalledTimes(1);
        expect(mockFetch.mock.calls.at(0)?.[1]?.headers).toEqual(AUTHORIZATION_HEADER);
    });

    it('reports the API error code to onDownloadFailed when the export fails with HTTP 200', async () => {
        // Given the API reported an oversized export in the body, which is how it answers a download it cannot deliver
        mockFetch.mockResolvedValue(createDownloadErrorResponse({status: 200, body: {jsonCode: CONST.JSON_CODE.REQUEST_ENTITY_TOO_LARGE}}));
        const onDownloadFailed = jest.fn();

        // When the export is downloaded with a POST to the API
        const exportURL = getCommandURL({command: WRITE_COMMANDS.EXPORT_REPORT_TO_CSV});
        await fileDownload(translateLocal, exportURL, 'export.csv', '', false, new FormData(), CONST.NETWORK.METHOD.POST, onDownloadFailed);

        // Then the code reaches the caller, so it can say what to change instead of showing the generic download error
        expect(onDownloadFailed).toHaveBeenCalledWith(expect.objectContaining({jsonCode: CONST.JSON_CODE.REQUEST_ENTITY_TOO_LARGE}));
    });

    it('reports the HTTP status to onDownloadFailed when the export is rejected outright', async () => {
        // Given the server refused the export, so there is no API error body to read
        mockFetch.mockResolvedValue(createDownloadErrorResponse({status: CONST.HTTP_STATUS.REQUEST_ENTITY_TOO_LARGE}));
        const onDownloadFailed = jest.fn();

        // When the export is downloaded with a POST to the API
        const exportURL = getCommandURL({command: WRITE_COMMANDS.EXPORT_REPORT_TO_CSV});
        await fileDownload(translateLocal, exportURL, 'export.csv', '', false, new FormData(), CONST.NETWORK.METHOD.POST, onDownloadFailed);

        // Then the status reaches the caller, since it is the only thing that identifies the failure
        expect(onDownloadFailed).toHaveBeenCalledWith(expect.objectContaining({httpStatus: CONST.HTTP_STATUS.REQUEST_ENTITY_TOO_LARGE}));
    });
});

describe('fileDownload on web', () => {
    const fetchFileDownload = jest.requireActual<{default: FileDownload}>('@libs/fileDownload/DownloadUtils.web.ts').default;

    it('sends a JWT authToken in the Authorization header on the rules document GET', async () => {
        // Given a session whose authToken is a JWT
        // When the workspace rules document is downloaded, which is a GET to the API
        await fetchFileDownload(translateLocal, RULES_DOCUMENT_URL, 'rules.pdf', '', false, undefined, 'get', jest.fn());

        // Then the request carries the JWT in the header, so Cloudflare can validate it at the edge
        expect(mockFetch).toHaveBeenCalledTimes(1);
        expect(mockFetch.mock.calls.at(0)?.[1]?.headers).toEqual(AUTHORIZATION_HEADER);
    });

    it('sends no Authorization header on an attachment GET', async () => {
        // Given a session whose authToken is a JWT
        // When an attachment is downloaded from the API host, outside the API commands
        await fetchFileDownload(translateLocal, `${getApiRoot()}chat-attachments/1/receipt.pdf`, 'receipt.pdf', '', false, undefined, 'get', jest.fn());

        // Then the request has no header, because only API commands need it and it would force a CORS preflight
        expect(mockFetch).toHaveBeenCalledTimes(1);
        expect(mockFetch.mock.calls.at(0)?.[1]?.headers).toBeUndefined();
    });

    it('shows the download error instead of opening a new tab when the rules document GET is rejected', async () => {
        // Given Cloudflare rejects the rules document with a 403, whose content type alone would not flag it as an error
        mockFetch.mockResolvedValue(createMock<Response>({ok: false, status: 403, headers: {get: () => 'application/pdf'}}));
        const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

        // When the workspace rules document is downloaded with no failure callback, like the attachment modal does
        await fetchFileDownload(translateLocal, RULES_DOCUMENT_URL, 'rules.pdf');

        // Then the user sees the download error, and no new tab retries the URL without the header
        expect(alertSpy).toHaveBeenCalledWith(translateLocal('fileDownload.generalError.title'), translateLocal('fileDownload.generalError.message'));
        expect(mockOpenExternalLink).not.toHaveBeenCalled();
        expect(mockCreateDownloadLink).not.toHaveBeenCalled();
        alertSpy.mockRestore();
    });
});

// The native apps download attachments with react-native-blob-util, which takes the headers as its third argument
const NATIVE_ATTACHMENT_MODULES = [
    ['Android', '@libs/fileDownload/downloadAttachmentFile/index.android.ts'],
    ['iOS', '@libs/fileDownload/downloadAttachmentFile/index.ios.ts'],
] as const;

describe.each(NATIVE_ATTACHMENT_MODULES)('downloadAttachmentFile on %s', (_platform, modulePath) => {
    const downloadAttachmentFile = jest.requireActual<{default: DownloadAttachmentFile}>(modulePath).default;

    it('sends a JWT authToken in the Authorization header on the rules document', async () => {
        // Given a session whose authToken is a JWT
        // When the workspace rules document is downloaded from the attachment modal
        await downloadAttachmentFile(translateLocal, RULES_DOCUMENT_URL, 'rules.pdf');

        // Then the request carries the JWT in the header, so Cloudflare can validate it at the edge
        expect(mockBlobFetch).toHaveBeenCalledTimes(1);
        expect(mockBlobFetch.mock.calls.at(0)?.[2]).toEqual(AUTHORIZATION_HEADER);
    });

    it('sends no Authorization header on an attachment', async () => {
        // Given a session whose authToken is a JWT
        // When an attachment is downloaded from the API host, outside the API commands
        await downloadAttachmentFile(translateLocal, `${getApiRoot()}chat-attachments/1/receipt.pdf`, 'receipt.pdf');

        // Then the request has no header, so the token only goes to API commands
        expect(mockBlobFetch).toHaveBeenCalledTimes(1);
        expect(mockBlobFetch.mock.calls.at(0)?.[2]).toBeUndefined();
    });
});

describe('downloadAttachmentFile on iOS', () => {
    const iosDownloadAttachmentFile = jest.requireActual<{default: DownloadAttachmentFile}>('@libs/fileDownload/downloadAttachmentFile/index.ios.ts').default;

    it('deletes the cached response and shows the download error when the rules document GET is rejected', async () => {
        // Given Cloudflare rejects the rules document with a 403, which react-native-blob-util resolves like any response
        mockBlobFetch.mockResolvedValue({ok: false});
        const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

        // When the workspace rules document is downloaded from the attachment modal
        await iosDownloadAttachmentFile(translateLocal, RULES_DOCUMENT_URL, 'rules.pdf');

        // Then the error body is never shared and is deleted, and the user sees the download error
        expect(Share.open).not.toHaveBeenCalled();
        expect(mockUnlink).toHaveBeenCalledWith(expect.stringMatching(/^\/cache\//));
        expect(alertSpy).toHaveBeenCalledWith(translateLocal('fileDownload.generalError.title'), translateLocal('fileDownload.generalError.message'), expect.anything());
        alertSpy.mockRestore();
    });
});

describe('fileDownload on Android', () => {
    const androidFileDownload = jest.requireActual<{default: FileDownload}>('@libs/fileDownload/index.android.ts').default;

    it('downloads the rules document to the cache dir without DownloadManager', async () => {
        // Given a session whose authToken is a JWT
        // When the workspace rules document is downloaded, which is a GET to the API
        await androidFileDownload(translateLocal, RULES_DOCUMENT_URL, 'rules.pdf');

        // Then it skips DownloadManager, which would forward the header to another host on a redirect
        expect(mockBlobConfig).toHaveBeenCalledTimes(1);
        expect(mockBlobConfig.mock.calls.at(0)?.[0]).not.toHaveProperty('android');
        expect(mockBlobConfig.mock.calls.at(0)?.[0]).toHaveProperty('path', expect.stringMatching(/^\/cache\//));
        expect(mockBlobFetch.mock.calls.at(0)?.[2]).toEqual(AUTHORIZATION_HEADER);
    });

    it('keeps DownloadManager for a download without the header', async () => {
        // Given a session whose authToken is a JWT
        // When an attachment is downloaded from the API host, outside the API commands
        await androidFileDownload(translateLocal, `${getApiRoot()}chat-attachments/1/receipt.pdf`, 'receipt.pdf');

        // Then it still goes through DownloadManager, since no token is sent
        expect(mockBlobConfig.mock.calls.at(0)?.[0]).toHaveProperty('android.downloadManager.useDownloadManager', true);
        expect(mockBlobFetch.mock.calls.at(0)?.[2]).toBeUndefined();
    });

    it('deletes the cached response and shows the download error when the rules document GET is rejected', async () => {
        // Given Cloudflare rejects the rules document with a 403, which the plain client resolves like any response
        const cachedPath = '/cache/rules.pdf';
        mockBlobFetch.mockResolvedValue({info: () => ({status: 403}), path: () => cachedPath, ok: false});
        const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

        // When the workspace rules document is downloaded
        await androidFileDownload(translateLocal, RULES_DOCUMENT_URL, 'rules.pdf');

        // Then the error body is deleted instead of saved, and the user sees the download error
        expect(mockUnlink).toHaveBeenCalledWith(cachedPath);
        expect(mockSaveLocalFileToGallery).not.toHaveBeenCalled();
        expect(alertSpy).toHaveBeenCalledWith(translateLocal('fileDownload.generalError.title'), translateLocal('fileDownload.generalError.message'), expect.anything());
        alertSpy.mockRestore();
    });

    it('sends the authToken from when the export started, even if it changes during the permission prompt', async () => {
        // Given the permission prompt is still open when the export starts
        let grantPermission: (hasPermission: boolean) => void = () => {};
        mockHasGalleryWritePermission.mockReturnValue(
            new Promise((resolve) => {
                grantPermission = resolve;
            }),
        );
        const exportURL = getCommandURL({command: WRITE_COMMANDS.EXPORT_REPORT_TO_CSV});
        const download = androidFileDownload(translateLocal, exportURL, 'export.csv', '', false, new FormData(), CONST.NETWORK.METHOD.POST, jest.fn());

        // When the session refreshes its authToken before the user grants the permission
        mockAuthToken = 'eyJhbGciOiJFUzI1NiJ9.eyJzdWIiOiIyIn0.cmVmcmVzaGVk';
        grantPermission(true);
        await download;

        // Then the header keeps the token the caller put in the body, so the two never disagree
        expect(mockFetch).toHaveBeenCalledTimes(1);
        expect(mockFetch.mock.calls.at(0)?.[1]?.headers).toEqual(AUTHORIZATION_HEADER);
    });
});
