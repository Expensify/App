import {WRITE_COMMANDS} from '@libs/API/types';
import {getCommandURL} from '@libs/ApiUtils';
import type {FileDownload} from '@libs/fileDownload/types';

import CONST from '@src/CONST';

import {translateLocal} from '../utils/TestHelper';

const MOCK_JWT_AUTH_TOKEN = 'eyJhbGciOiJFUzI1NiJ9.eyJzdWIiOiIxIn0.c2Vzc2lvbg';
const mockFetch = jest.fn<Promise<Response>, Parameters<typeof fetch>>();

jest.mock('@libs/Network/NetworkStore', () => ({getAuthToken: () => MOCK_JWT_AUTH_TOKEN}));
jest.mock('@libs/fileDownload/hasGalleryWritePermission', () => ({__esModule: true, default: () => Promise.resolve(true)}));
jest.mock('react-native-fs', () => ({}));
jest.mock('react-native-share', () => ({open: jest.fn()}));

beforeEach(() => {
    mockFetch.mockReset();
    mockFetch.mockRejectedValue(new Error('offline'));
    global.fetch = mockFetch;
});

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
        expect(mockFetch.mock.calls.at(0)?.[1]?.headers).toEqual({Authorization: `Bearer ${MOCK_JWT_AUTH_TOKEN}`});
    });
});

describe('fileDownload on web', () => {
    const fetchFileDownload = jest.requireActual<{default: FileDownload}>('@libs/fileDownload/DownloadUtils.ts').default;

    it('sends no Authorization header on an attachment GET', async () => {
        // Given a session whose authToken is a JWT
        // When an attachment is downloaded with a GET, which doesn't call the API
        await fetchFileDownload(translateLocal, 'blob:https://new.expensify.com/attachment', 'receipt.pdf', '', false, undefined, 'get', jest.fn());

        // Then the request has no header, because on cross-origin attachment hosts it would force a CORS preflight
        expect(mockFetch).toHaveBeenCalledTimes(1);
        expect(mockFetch.mock.calls.at(0)?.[1]?.headers).toBeUndefined();
    });
});
