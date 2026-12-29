import fileDownload, {downloadAndOfferToOpen} from '@libs/fileDownload/index.android';

import type {AlertButton} from 'react-native';

import {Alert} from 'react-native';

import {translateLocal} from '../utils/TestHelper';

const SAVED_URI = 'content://media/external/downloads/42';
const CACHE_DIR = '/data/user/0/cache';

// Native responses keep the header name casing the server sent
const CONTENT_TYPE_HEADER = 'Content-Type';

const mockCopyToMediaStore = jest.fn<Promise<string>, unknown[]>();
const mockOpenFile = jest.fn<Promise<void>, unknown[]>();
const mockUnlink = jest.fn<Promise<void>, unknown[]>(() => Promise.resolve());
const mockFetch = jest.fn<Promise<unknown>, unknown[]>();
// The native stat returns the size as a string
const mockStat = jest.fn<Promise<{size: string}>, unknown[]>();

jest.mock('react-native-blob-util', () => ({
    __esModule: true,
    default: {
        fs: {
            dirs: {CacheDir: CACHE_DIR},
            stat: (...args: unknown[]) => mockStat(...args),
            unlink: (...args: unknown[]) => mockUnlink(...args),
        },
        config: () => ({fetch: (...args: unknown[]) => Object.assign(mockFetch(...args), {progress: jest.fn(), cancel: jest.fn(() => Promise.resolve())})}),
        media: {copyToMediaStore: (...args: unknown[]) => mockCopyToMediaStore(...args)},
        open: {file: (...args: unknown[]) => mockOpenFile(...args)},
    },
}));
jest.mock('react-native-fs', () => ({DownloadDirectoryPath: '/storage/emulated/0/Download'}));
// Jest resolves the iOS platform file by default, so the Android implementation is loaded explicitly
jest.mock('@libs/fileDownload/saveLocalFileToGallery', () => jest.requireActual<Record<string, unknown>>('@libs/fileDownload/saveLocalFileToGallery.android'));
jest.mock('@libs/fileDownload/hasGalleryWritePermission', () => ({__esModule: true, default: () => Promise.resolve(true)}));

const mockAlert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

function getAlertButtons(): AlertButton[] {
    const buttons = mockAlert.mock.calls.at(-1)?.[2];
    return Array.isArray(buttons) ? buttons : [];
}

function mockDownloadResponse(status: number, contentType: string, size: number) {
    mockFetch.mockResolvedValue({info: () => ({status, headers: {[CONTENT_TYPE_HEADER]: contentType}})});
    mockStat.mockResolvedValue({size: String(size)});
}

describe('Android download of a saved attachment', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockDownloadResponse(200, 'application/pdf', 1024);
        mockCopyToMediaStore.mockResolvedValue(SAVED_URI);
        mockOpenFile.mockResolvedValue(undefined);
    });

    it('offers to open the saved file and opens it by its content URI and MIME type', async () => {
        // Given an attachment that is downloaded and saved to the Media Store, which answers with the content URI of the saved file
        // When it is downloaded the way the chat does it
        await downloadAndOfferToOpen(translateLocal, 'https://example.com/chat-attachments/1/report.pdf', 'report.pdf');

        // Then the file is copied to the Media Store with the MIME type worked out from its name
        expect(mockCopyToMediaStore).toHaveBeenCalledWith(
            expect.objectContaining({parentFolder: 'Expensify', mime: 'application/pdf'}),
            'Download',
            expect.stringContaining(`${CACHE_DIR}/report`),
        );

        // And the success alert has an Open button next to OK
        const buttons = getAlertButtons();
        expect(buttons.map((button) => button.text)).toEqual([translateLocal('fileDownload.success.open'), translateLocal('common.ok')]);

        // When Open is pressed
        buttons.at(0)?.onPress?.();

        // Then the saved file is opened through the content URI the Media Store returned, as that is what other apps are allowed to read
        expect(mockOpenFile).toHaveBeenCalledWith(SAVED_URI, {mime: 'application/pdf'});
    });

    it('does not offer to open the file for a plain file download', async () => {
        // Given a download made through the generic `fileDownload`, which has no open button
        // When it succeeds
        await fileDownload(translateLocal, 'https://example.com/chat-attachments/1/report.pdf', 'report.pdf');

        // Then the file is saved and the alert only has OK
        expect(mockCopyToMediaStore).toHaveBeenCalledTimes(1);
        expect(getAlertButtons().map((button) => button.text)).toEqual([translateLocal('common.ok')]);
    });

    it('does not fail when no app can open the saved file', async () => {
        // Given no installed app can open the file, so opening it is rejected
        mockOpenFile.mockRejectedValue(new Error('No Activity found to handle Intent'));
        await downloadAndOfferToOpen(translateLocal, 'https://example.com/chat-attachments/1/report.pdf', 'report.pdf');

        // When Open is pressed
        getAlertButtons().at(0)?.onPress?.();

        // Then the rejection is swallowed: the file is saved either way, and the user is not shown an error
        await Promise.resolve();
        expect(mockAlert).toHaveBeenCalledTimes(1);
    });

    it('shows the general error and no open button when the file can not be saved', async () => {
        // Given the Media Store refuses the file
        mockCopyToMediaStore.mockRejectedValue(new Error('copy failed'));

        // When the attachment is downloaded
        await downloadAndOfferToOpen(translateLocal, 'https://example.com/chat-attachments/1/report.pdf', 'report.pdf');

        // Then only the general error is shown, and there is nothing to open
        expect(mockAlert).toHaveBeenCalledTimes(1);
        expect(mockAlert.mock.calls.at(0)?.at(0)).toBe(translateLocal('fileDownload.generalError.title'));
        expect(mockOpenFile).not.toHaveBeenCalled();
    });

    it.each([
        ['an error status', 500, 'text/plain', 21],
        ['an HTML page with a 200', 200, 'text/html', 40],
        ['an empty body', 200, 'application/pdf', 0],
    ])('does not save the file and shows the general error for %s', async (_, status, contentType, size) => {
        // Given the server answers the download with a response that is not the file
        mockDownloadResponse(status, contentType, size);

        // When the attachment is downloaded
        await downloadAndOfferToOpen(translateLocal, 'https://example.com/chat-attachments/1/report.pdf', 'report.pdf');

        // Then nothing is saved, the general error is shown and the fetched file is removed
        expect(mockCopyToMediaStore).not.toHaveBeenCalled();
        expect(mockAlert).toHaveBeenCalledTimes(1);
        expect(mockAlert.mock.calls.at(0)?.at(0)).toBe(translateLocal('fileDownload.generalError.title'));
        expect(mockUnlink).toHaveBeenCalledWith(expect.stringContaining(`${CACHE_DIR}/report`));
    });

    it('shows the general error when the download fails', async () => {
        // Given the connection drops while the attachment is downloaded
        mockFetch.mockRejectedValue(new Error('connection reset'));

        // When the attachment is downloaded
        await downloadAndOfferToOpen(translateLocal, 'https://example.com/chat-attachments/1/report.pdf', 'report.pdf');

        // Then the general error is shown and any partly fetched file is removed
        expect(mockCopyToMediaStore).not.toHaveBeenCalled();
        expect(mockAlert.mock.calls.at(0)?.at(0)).toBe(translateLocal('fileDownload.generalError.title'));
        expect(mockUnlink).toHaveBeenCalledWith(expect.stringContaining(`${CACHE_DIR}/report`));
    });

    it('saves an HTML attachment that is answered with HTML', async () => {
        // Given an HTML receipt, which the server sends as HTML
        mockDownloadResponse(200, 'text/html', 512);

        // When it is downloaded
        await downloadAndOfferToOpen(translateLocal, 'https://example.com/chat-attachments/1/receipt.html', 'receipt.html');

        // Then it is saved, since the HTML is the file itself
        expect(mockCopyToMediaStore).toHaveBeenCalledTimes(1);
    });
});
