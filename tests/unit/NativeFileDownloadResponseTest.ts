import type {FileDownload} from '@libs/fileDownload/types';

import CONST from '@src/CONST';

import {Alert} from 'react-native';

import createMock from '../utils/createMock';
import {translateLocal} from '../utils/TestHelper';

// Native responses keep the header name casing the server sent
const CONTENT_TYPE_HEADER = 'Content-Type';

const mockFetch = jest.fn<Promise<Response>, Parameters<typeof fetch>>();
const mockBlobFetch = jest.fn<Promise<unknown>, unknown[]>();
// The native stat returns the size as a string
const mockStat = jest.fn<Promise<{size: string}>, unknown[]>();
const mockUnlink = jest.fn<Promise<void>, [string]>();
const mockWriteFile = jest.fn<Promise<void>, unknown[]>();

jest.mock('@libs/fileDownload/hasGalleryWritePermission', () => ({__esModule: true, default: () => Promise.resolve(true)}));
jest.mock('react-native-blob-util', () => ({
    config: () => ({fetch: (...args: unknown[]) => Object.assign(mockBlobFetch(...args), {progress: jest.fn(), cancel: jest.fn(() => Promise.resolve())})}),
    fs: {dirs: {DocumentDir: '/documents', CacheDir: '/cache'}, stat: (...args: unknown[]) => mockStat(...args), unlink: (path: string) => mockUnlink(path)},
}));
jest.mock('react-native-fs', () => ({
    DownloadDirectoryPath: '/download',
    CachesDirectoryPath: '/caches',
    mkdir: () => Promise.resolve(),
    writeFile: (...args: unknown[]) => mockWriteFile(...args),
    unlink: () => Promise.resolve(),
}));
jest.mock('react-native-share', () => ({open: jest.fn(() => Promise.resolve())}));

let alertSpy: jest.SpyInstance;

beforeEach(() => {
    mockFetch.mockReset();
    global.fetch = mockFetch;
    mockBlobFetch.mockReset();
    mockStat.mockReset();
    mockUnlink.mockReset();
    mockUnlink.mockResolvedValue();
    mockWriteFile.mockReset();
    mockWriteFile.mockResolvedValue();
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

afterEach(() => alertSpy.mockRestore());

// Jest resolves the iOS implementation by default, so each platform is loaded by its explicit file name
const PLATFORM_MODULES = [
    ['Android', '@libs/fileDownload/index.android.ts'],
    ['iOS', '@libs/fileDownload/index.ios.ts'],
] as const;

describe.each(PLATFORM_MODULES)('postDownloadFile on %s', (_platform, modulePath) => {
    const fileDownload = jest.requireActual<{default: FileDownload}>(modulePath).default;

    it.each([
        ['an error status', 403, 'text/csv', 40],
        ['an empty body', 200, 'text/csv', 0],
        ['an HTML page with a 200', 200, 'text/html', 40],
        ['a JSON error with a 200', 200, 'application/json', 40],
    ])('reports the failure and saves nothing for %s', async (_, status, contentType, size) => {
        // Given the export command answers with a response that is not the CSV
        mockFetch.mockResolvedValue(createMock<Response>({status, headers: {get: () => contentType}, blob: () => Promise.resolve(createMock<Blob>({size}))}));
        const onDownloadFailed = jest.fn();

        // When the export is downloaded
        await fileDownload(translateLocal, 'https://www.expensify.com/api/ExportReportToCSV', 'export.csv', '', false, new FormData(), CONST.NETWORK.METHOD.POST, onDownloadFailed);

        // Then the caller hears about the failure, and the response is never written as the CSV
        expect(onDownloadFailed).toHaveBeenCalledTimes(1);
        expect(mockWriteFile).not.toHaveBeenCalled();
    });
});

describe('fileDownload on iOS', () => {
    const fileDownload = jest.requireActual<{default: FileDownload}>('@libs/fileDownload/index.ios.ts').default;

    it('removes the response and shows the download error when a document GET answers with an error', async () => {
        // Given the server answers the document download with a 404 instead of the PDF
        mockBlobFetch.mockResolvedValue({info: () => ({status: 404, headers: {[CONTENT_TYPE_HEADER]: 'application/json'}})});
        mockStat.mockResolvedValue({size: '38'});

        // When the document is downloaded
        await fileDownload(translateLocal, 'https://www.expensify.com/secure/statement.pdf', 'statement.pdf');

        // Then the error body is not left in the Files app folder, and the user sees the download error instead of a success
        expect(mockUnlink).toHaveBeenCalledWith(expect.stringMatching(/^\/documents\//));
        expect(alertSpy).toHaveBeenCalledTimes(1);
        expect(alertSpy).toHaveBeenCalledWith(translateLocal('fileDownload.generalError.title'), translateLocal('fileDownload.generalError.message'), expect.anything());
    });
});
