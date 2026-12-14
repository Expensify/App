import {WRITE_COMMANDS} from '@libs/API/types';
import {getApiRoot, getCommandURL} from '@libs/ApiUtils';
import type DownloadAttachmentFile from '@libs/fileDownload/downloadAttachmentFile/types';
import type {FileDownload} from '@libs/fileDownload/types';
import {getRulesDocumentSourceURL} from '@libs/PolicyUtils';

import CONST from '@src/CONST';

import {translateLocal} from '../utils/TestHelper';

const MOCK_JWT_AUTH_TOKEN = 'eyJhbGciOiJFUzI1NiJ9.eyJzdWIiOiIxIn0.c2Vzc2lvbg';
const AUTHORIZATION_HEADER = {Authorization: `Bearer ${MOCK_JWT_AUTH_TOKEN}`};
const mockFetch = jest.fn<Promise<Response>, Parameters<typeof fetch>>();
const mockBlobFetch = jest.fn<Promise<never>, [string, string, Record<string, string> | undefined]>();

jest.mock('@libs/Network/NetworkStore', () => ({getAuthToken: () => MOCK_JWT_AUTH_TOKEN}));
jest.mock('@libs/fileDownload/hasGalleryWritePermission', () => ({__esModule: true, default: () => Promise.resolve(true)}));
jest.mock('react-native-blob-util', () => ({
    config: () => ({fetch: (...args: [string, string, Record<string, string> | undefined]) => mockBlobFetch(...args)}),
    fs: {dirs: {DownloadDir: '', CacheDir: ''}, unlink: () => Promise.resolve()},
}));
jest.mock('react-native-fs', () => ({}));
jest.mock('react-native-share', () => ({open: jest.fn()}));

beforeEach(() => {
    mockFetch.mockReset();
    mockFetch.mockRejectedValue(new Error('offline'));
    global.fetch = mockFetch;
    mockBlobFetch.mockReset();
    mockBlobFetch.mockRejectedValue(new Error('offline'));
});

const RULES_DOCUMENT_URL = getRulesDocumentSourceURL('https://s3.amazonaws.com/policy-documents/rules.pdf', '1', 'encryptedAuthToken');

// Jest resolves the iOS implementation by default, so each platform is loaded by its explicit file name
const PLATFORM_MODULES = [
    ['web', '@libs/fileDownload/DownloadUtils.ts'],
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
});

describe('fileDownload on web', () => {
    const fetchFileDownload = jest.requireActual<{default: FileDownload}>('@libs/fileDownload/DownloadUtils.ts').default;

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
