import downloadAttachmentFile from '@libs/fileDownload/downloadAttachmentFile';

import type * as ContextMenuActionsModule from '@pages/inbox/report/ContextMenu/ContextMenuActions';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('expo-web-browser', () => ({
    openAuthSessionAsync: jest.fn(),
}));
jest.mock('@components/Reactions/MiniQuickEmojiReactions', () => 'MiniQuickEmojiReactions');
jest.mock('@components/Reactions/QuickEmojiReactions', () => 'QuickEmojiReactions');
jest.mock('@libs/fileDownload/downloadAttachmentFile');

const {default: ContextMenuActions} = jest.requireActual<typeof ContextMenuActionsModule>('@pages/inbox/report/ContextMenu/ContextMenuActions');

const downloadAction = ContextMenuActions.find((action) => 'sentryLabel' in action && action.sentryLabel === CONST.SENTRY_LABEL.CONTEXT_MENU.DOWNLOAD);
if (!downloadAction || !('onPress' in downloadAction)) {
    throw new Error('Download context menu action was not found');
}
type DownloadPayload = Parameters<typeof downloadAction.onPress>[1];

const mockDownloadAttachmentFile = jest.mocked(downloadAttachmentFile);

const REPORT_ACTION_ID = '123';
const SOURCE_URL = `${CONFIG.EXPENSIFY.EXPENSIFY_URL}chat-attachments/${REPORT_ACTION_ID}/w_abc.mp4`;

describe('ContextMenuActions Download', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(() => Onyx.clear());

    it('should keep the download state under the same key as the attachment screen and the video player menu', async () => {
        // Given a video message whose download from the message menu has not finished yet
        let finishDownload = () => {};
        mockDownloadAttachmentFile.mockReturnValueOnce(
            new Promise<void>((resolve) => {
                finishDownload = resolve;
            }),
        );
        const payload = createMock<DownloadPayload>({
            reportAction: {
                reportActionID: REPORT_ACTION_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                message: [{html: `<video data-expensify-source="${SOURCE_URL}">video.mp4</video>`}],
            },
            translate: translateLocal,
            encryptedAuthToken: 'token',
        });

        // When the user downloads it from the message menu
        downloadAction.onPress(false, payload);
        await waitForBatchedUpdates();

        // Then the attachment screen header and the video player menu, which read the per-file key, show it in progress
        expect(mockDownloadAttachmentFile).toHaveBeenCalledWith(translateLocal, expect.stringContaining(SOURCE_URL), 'video.mp4', undefined, false);
        expect(await Onyx.get(`${ONYXKEYS.COLLECTION.DOWNLOAD}${REPORT_ACTION_ID}_w_abc.mp4`)).toEqual({isDownloading: true});

        // When the download finishes
        finishDownload();
        await waitForBatchedUpdates();

        // Then the menu item and the other buttons are available again
        expect(await Onyx.get(`${ONYXKEYS.COLLECTION.DOWNLOAD}${REPORT_ACTION_ID}_w_abc.mp4`)).toEqual({isDownloading: false});
    });
});
