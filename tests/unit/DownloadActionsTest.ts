import downloadAttachmentFile from '@libs/fileDownload/downloadAttachmentFile';

import {startAttachmentDownload} from '@userActions/Download';

import CONFIG from '@src/CONFIG';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import {translateLocal as translate} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/fileDownload/downloadAttachmentFile');

const mockDownloadAttachmentFile = jest.mocked(downloadAttachmentFile);

const CHAT_ATTACHMENT_URL = `${CONFIG.EXPENSIFY.EXPENSIFY_URL}chat-attachments/123/w_abc.jpg`;
const DOWNLOAD_KEY = `${ONYXKEYS.COLLECTION.DOWNLOAD}123_w_abc.jpg` as const;

/** A download that runs until the test ends or fails it */
function mockPendingDownload() {
    let finishDownload = () => {};
    let failDownload = () => {};
    mockDownloadAttachmentFile.mockReturnValueOnce(
        new Promise<void>((resolve, reject) => {
            finishDownload = resolve;
            failDownload = () => reject(new Error('Download failed'));
        }),
    );
    return {finishDownload: () => finishDownload(), failDownload: () => failDownload()};
}

describe('startAttachmentDownload', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        mockDownloadAttachmentFile.mockReset();
        mockDownloadAttachmentFile.mockResolvedValue();
    });

    afterEach(() => Onyx.clear());

    it('should join a download of the same attachment that another button already started', async () => {
        // Given a chat attachment that is downloading from the chat context menu
        const {finishDownload} = mockPendingDownload();
        const contextMenuDownload = startAttachmentDownload(translate, `${CHAT_ATTACHMENT_URL}?encryptedAuthToken=first`, 'photo.jpg');

        // When the attachment screen header downloads it before the context menu download ends
        const headerDownload = startAttachmentDownload(translate, `${CHAT_ATTACHMENT_URL}?encryptedAuthToken=second`, 'photo.jpg', true);
        await waitForBatchedUpdates();

        // Then only one download runs, and every button sees it in progress until it ends
        expect(mockDownloadAttachmentFile).toHaveBeenCalledTimes(1);
        expect(await Onyx.get(DOWNLOAD_KEY)).toEqual({isDownloading: true});
        finishDownload();
        await Promise.all([contextMenuDownload, headerDownload]);
        await waitForBatchedUpdates();
        expect(await Onyx.get(DOWNLOAD_KEY)).toEqual({isDownloading: false});
    });

    it('should clear the download state when the download fails, so the attachment can be downloaded again', async () => {
        // Given a chat attachment download that fails
        const {failDownload} = mockPendingDownload();
        const failedDownload = startAttachmentDownload(translate, CHAT_ATTACHMENT_URL, 'photo.jpg');
        await waitForBatchedUpdates();
        expect(await Onyx.get(DOWNLOAD_KEY)).toEqual({isDownloading: true});

        // When the download fails
        failDownload();
        await expect(failedDownload).rejects.toThrow('Download failed');
        await waitForBatchedUpdates();

        // Then no button shows it as downloading anymore, and a new press starts a new download
        expect(await Onyx.get(DOWNLOAD_KEY)).toEqual({isDownloading: false});
        await startAttachmentDownload(translate, CHAT_ATTACHMENT_URL, 'photo.jpg');
        expect(mockDownloadAttachmentFile).toHaveBeenCalledTimes(2);
    });

    it('should not keep download state for a file that is not a chat attachment', async () => {
        // Given a receipt, which has no attachment ID, that is downloading
        const {finishDownload} = mockPendingDownload();
        const receiptURL = `${CONFIG.EXPENSIFY.EXPENSIFY_URL}receipts/w_receipt.jpg`;
        const firstPress = startAttachmentDownload(translate, receiptURL, 'receipt.jpg');

        // When the user presses download again before it ends
        const secondPress = startAttachmentDownload(translate, receiptURL, 'receipt.jpg');
        await waitForBatchedUpdates();

        // Then the second press joins the running download, and nothing is written to Onyx for the receipt
        expect(mockDownloadAttachmentFile).toHaveBeenCalledTimes(1);
        expect(await Onyx.get(`${ONYXKEYS.COLLECTION.DOWNLOAD}undefined`)).toBeUndefined();
        finishDownload();
        await Promise.all([firstPress, secondPress]);
    });
});
