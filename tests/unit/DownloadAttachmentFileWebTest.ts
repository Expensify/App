import fileDownload from '@libs/fileDownload';
import type DownloadAttachmentFile from '@libs/fileDownload/downloadAttachmentFile/types';

import {translateLocal} from '../utils/TestHelper';

jest.mock('@libs/fileDownload', () => jest.fn(() => Promise.resolve()));

const mockFileDownload = jest.mocked(fileDownload);

// Jest resolves the iOS implementation by default, so the web one is loaded by its explicit file name.
const downloadAttachmentFile = jest.requireActual<{default: DownloadAttachmentFile}>('@libs/fileDownload/downloadAttachmentFile/index.web.ts').default;

describe('downloadAttachmentFile (web)', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('passes undefined instead of an empty file name so the download falls back to the name from the URL', () => {
        // Given a caller that does not know the file name and passes an empty string
        // When the attachment is downloaded
        downloadAttachmentFile(translateLocal, 'https://example.com/storage/key', '');

        // Then fileDownload receives undefined, because it only falls back to the URL name for undefined
        expect(mockFileDownload.mock.calls.at(0)?.at(2)).toBeUndefined();
    });

    it('keeps a real file name', () => {
        // Given a caller that knows the file name
        // When the attachment is downloaded
        downloadAttachmentFile(translateLocal, 'https://example.com/storage/key', 'video.mp4');

        // Then the file name is passed through unchanged
        expect(mockFileDownload.mock.calls.at(0)?.at(2)).toBe('video.mp4');
    });
});
