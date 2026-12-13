import type * as ContextMenuActionsModule from '@pages/inbox/report/ContextMenu/ContextMenuActions';

import CONST from '@src/CONST';
import type {Report, ReportAction, ReportActions} from '@src/types/onyx';

import createMock from '../utils/createMock';

jest.mock('expo-web-browser', () => ({
    openAuthSessionAsync: jest.fn(),
}));
jest.mock('@components/Reactions/MiniQuickEmojiReactions', () => 'MiniQuickEmojiReactions');
jest.mock('@components/Reactions/QuickEmojiReactions', () => 'QuickEmojiReactions');

const {default: ContextMenuActions} = jest.requireActual<typeof ContextMenuActionsModule>('@pages/inbox/report/ContextMenu/ContextMenuActions');

const markAsUnreadAction = ContextMenuActions.find(
    (contextMenuAction) => 'sentryLabel' in contextMenuAction && contextMenuAction.sentryLabel === CONST.SENTRY_LABEL.CONTEXT_MENU.MARK_AS_UNREAD,
);
if (!markAsUnreadAction || !('onPress' in markAsUnreadAction)) {
    throw new Error('The Mark as unread context menu action was not found');
}
const pressMarkAsUnread = markAsUnreadAction.onPress;

const CURRENT_USER_ACCOUNT_ID = 1;
const REPORT_ID = 'expense1';
const REPORT = createMock<Report>({reportID: REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE});
const ONE_TRANSACTION_THREAD_REPORT = createMock<Report>({reportID: 'thread1', type: CONST.REPORT.TYPE.CHAT});
const REPORT_ACTION = createMock<ReportAction>({reportActionID: 'comment1', actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, actorAccountID: 2});
const REPORT_ACTIONS: ReportActions = {[REPORT_ACTION.reportActionID]: REPORT_ACTION};

describe('ContextMenuActions Mark as unread', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('marks the comment unread with the report and its one-transaction thread from the menu', () => {
        // Given a context menu opened on an expense report that has a one-transaction thread
        const markCommentAsUnreadSpy = jest.spyOn(require('@userActions/Report'), 'markCommentAsUnread').mockImplementation(() => {});
        const payload = createMock<ContextMenuActionsModule.ContextMenuActionPayload>({
            reportID: REPORT_ID,
            report: REPORT,
            oneTransactionThreadReport: ONE_TRANSACTION_THREAD_REPORT,
            reportActions: REPORT_ACTIONS,
            reportAction: REPORT_ACTION,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
        });

        // When Mark as unread is pressed
        pressMarkAsUnread(false, payload);

        // Then the menu hands over the reports it already subscribes to, so the action needs no module-level report cache
        expect(markCommentAsUnreadSpy).toHaveBeenCalledTimes(1);
        expect(markCommentAsUnreadSpy).toHaveBeenCalledWith({
            reportID: REPORT_ID,
            report: REPORT,
            oneTransactionThreadReport: ONE_TRANSACTION_THREAD_REPORT,
            reportActions: REPORT_ACTIONS,
            reportAction: REPORT_ACTION,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
        });
    });
});
