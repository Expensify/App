import createDownloadLink from '@libs/fileDownload/createDownloadLink';
import fetchFileDownload from '@libs/fileDownload/DownloadUtils';
import Growl from '@libs/Growl';
import openExternalLink from '@libs/openExternalLink';

import createMock from '../utils/createMock';
import {translateLocal} from '../utils/TestHelper';

const API_ROOT = 'https://www.expensify.com/';
const ATTACHMENT_URL = `${API_ROOT}chat-attachments/1/report.pdf`;

jest.mock('@libs/ApiUtils', () => ({...jest.requireActual<Record<string, unknown>>('@libs/ApiUtils'), getApiRoot: () => 'https://www.expensify.com/'}));
jest.mock('@libs/tryResolveUrlFromApiRoot', () => (url: string) => url);
jest.mock('@libs/fileDownload/createDownloadLink', () => jest.fn());
jest.mock('@libs/openExternalLink', () => jest.fn());
jest.mock('@libs/Growl', () => ({error: jest.fn()}));

const mockCreateDownloadLink = jest.mocked(createDownloadLink);
const mockOpenExternalLink = jest.mocked(openExternalLink);
const mockGrowlError = jest.mocked(Growl.error);
const mockFetch = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();

function mockResponse(status: number, contentType: string, body: string) {
    mockFetch.mockResolvedValue(
        createMock<Response>({
            status,
            headers: new Headers([['content-type', contentType]]),
            blob: () => Promise.resolve(new Blob([body])),
        }),
    );
}

describe('fetchFileDownload (web)', () => {
    beforeAll(() => {
        global.fetch = mockFetch;
        URL.createObjectURL = jest.fn(() => 'blob:download');
    });

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('saves a valid file', async () => {
        // Given the server answers with the PDF that was asked for
        mockResponse(200, 'application/pdf', '%PDF-1.4');

        // When it is downloaded
        await fetchFileDownload(translateLocal, ATTACHMENT_URL, 'report.pdf', '', false, undefined, 'get', undefined, false, false);

        // Then the file is saved and no error is shown
        expect(mockCreateDownloadLink).toHaveBeenCalledWith('blob:download', 'report.pdf');
        expect(mockGrowlError).not.toHaveBeenCalled();
    });

    it.each([
        ['an error status', 500, 'text/plain', 'Internal Server Error'],
        ['an HTML page with a 200', 200, 'text/html', '<html>Not Found</html>'],
        ['an empty body', 200, 'application/pdf', ''],
    ])('shows an error and saves nothing for %s', async (_, status, contentType, body) => {
        // Given the server answers with a response that is not the file
        mockResponse(status, contentType, body);

        // When it is downloaded
        await fetchFileDownload(translateLocal, ATTACHMENT_URL, 'report.pdf');

        // Then nothing is saved, the error is shown and no tab is opened
        expect(mockCreateDownloadLink).not.toHaveBeenCalled();
        expect(mockGrowlError).toHaveBeenCalledWith({bodyText: translateLocal('fileDownload.generalError.message')});
        expect(mockOpenExternalLink).not.toHaveBeenCalled();
    });

    it('does not wait for the body of an error response', async () => {
        // Given an error response whose body never arrives
        const blob = jest.fn(() => new Promise<Blob>(() => {}));
        mockFetch.mockResolvedValue(createMock<Response>({status: 500, headers: new Headers([['content-type', 'application/json']]), blob}));

        // When it is downloaded
        await fetchFileDownload(translateLocal, ATTACHMENT_URL, 'report.pdf');

        // Then the error shows from the headers alone, without reading the body
        expect(blob).not.toHaveBeenCalled();
        expect(mockGrowlError).toHaveBeenCalledWith({bodyText: translateLocal('fileDownload.generalError.message')});
    });

    it('lets the caller handle a response that is not the file', async () => {
        // Given a caller with its own failure handling, like the CSV exports
        const onDownloadFailed = jest.fn();
        mockResponse(404, 'application/json', '{"jsonCode":404}');

        // When the download gets an error response
        await fetchFileDownload(translateLocal, ATTACHMENT_URL, 'export.csv', '', false, undefined, 'get', onDownloadFailed);

        // Then only the caller's handler runs
        expect(onDownloadFailed).toHaveBeenCalledTimes(1);
        expect(mockGrowlError).not.toHaveBeenCalled();
        expect(mockCreateDownloadLink).not.toHaveBeenCalled();
    });

    it('saves an HTML attachment that is answered with HTML', async () => {
        // Given an HTML receipt, which the server sends as HTML
        mockResponse(200, 'text/html', '<html>receipt</html>');

        // When it is downloaded
        await fetchFileDownload(translateLocal, `${API_ROOT}chat-attachments/1/receipt.html`, 'receipt.html', '', false, undefined, 'get', undefined, false, false);

        // Then it is saved, since the HTML is the file itself
        expect(mockCreateDownloadLink).toHaveBeenCalledWith('blob:download', 'receipt.html');
        expect(mockGrowlError).not.toHaveBeenCalled();
    });

    it('shows an error when the body cannot be read', async () => {
        // Given the server answers, but the connection drops while the body is read
        mockFetch.mockResolvedValue(
            createMock<Response>({
                status: 200,
                headers: new Headers([['content-type', 'application/pdf']]),
                blob: () => Promise.reject(new TypeError('network error')),
            }),
        );

        // When it is downloaded
        await fetchFileDownload(translateLocal, ATTACHMENT_URL, 'report.pdf');

        // Then the error is shown, since the server answered and CORS did not block it
        expect(mockGrowlError).toHaveBeenCalledWith({bodyText: translateLocal('fileDownload.generalError.message')});
        expect(mockOpenExternalLink).not.toHaveBeenCalled();
        expect(mockCreateDownloadLink).not.toHaveBeenCalled();
    });

    it('shows an error when the browser cannot save the file', async () => {
        // Given a valid file that the browser fails to hand over as a download
        mockResponse(200, 'application/pdf', '%PDF-1.4');
        mockCreateDownloadLink.mockImplementationOnce(() => {
            throw new Error('blocked');
        });

        // When it is downloaded
        await fetchFileDownload(translateLocal, ATTACHMENT_URL, 'report.pdf');

        // Then the error is shown and the promise still resolves for the caller
        expect(mockGrowlError).toHaveBeenCalledWith({bodyText: translateLocal('fileDownload.generalError.message')});
    });

    it('lets the caller handle a request that fails', async () => {
        // Given a caller with its own failure handling and a request that is rejected
        const onDownloadFailed = jest.fn();
        mockFetch.mockRejectedValue(new TypeError('Failed to fetch'));

        // When it is downloaded
        await fetchFileDownload(translateLocal, ATTACHMENT_URL, 'export.csv', '', false, undefined, 'get', onDownloadFailed);

        // Then only the caller's handler runs and no new tab is opened
        expect(onDownloadFailed).toHaveBeenCalledTimes(1);
        expect(mockOpenExternalLink).not.toHaveBeenCalled();
    });

    it('opens the file in a new tab when the request itself fails', async () => {
        // Given the request is rejected, which the browser also does for a CORS block of a file it can still download
        mockFetch.mockRejectedValue(new TypeError('Failed to fetch'));

        // When it is downloaded
        await fetchFileDownload(translateLocal, ATTACHMENT_URL, 'report.pdf');

        // Then the browser is left to download it in a new tab
        expect(mockOpenExternalLink).toHaveBeenCalledWith(ATTACHMENT_URL);
        expect(mockGrowlError).not.toHaveBeenCalled();
    });
});
