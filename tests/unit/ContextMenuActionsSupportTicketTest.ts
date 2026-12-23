import type * as ContextMenuActionsModule from '@pages/inbox/report/ContextMenu/ContextMenuActions';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('expo-web-browser', () => ({
    openAuthSessionAsync: jest.fn(),
}));

jest.mock('@components/Reactions/MiniQuickEmojiReactions', () => 'MiniQuickEmojiReactions');
jest.mock('@components/Reactions/QuickEmojiReactions', () => 'QuickEmojiReactions');

const {default: ContextMenuActions} = jest.requireActual<typeof ContextMenuActionsModule>('@pages/inbox/report/ContextMenu/ContextMenuActions');

const quickEmojiAction = ContextMenuActions.at(0);
const replyInThreadAction = ContextMenuActions.find((action) => 'sentryLabel' in action && action.sentryLabel === CONST.SENTRY_LABEL.CONTEXT_MENU.REPLY_IN_THREAD);
const joinThreadAction = ContextMenuActions.find((action) => 'sentryLabel' in action && action.sentryLabel === CONST.SENTRY_LABEL.CONTEXT_MENU.JOIN_THREAD);
const leaveThreadAction = ContextMenuActions.find((action) => 'sentryLabel' in action && action.sentryLabel === CONST.SENTRY_LABEL.CONTEXT_MENU.LEAVE_THREAD);
const copyMessageAction = ContextMenuActions.find((action) => 'sentryLabel' in action && action.sentryLabel === CONST.SENTRY_LABEL.CONTEXT_MENU.COPY_MESSAGE);
const editCommentAction = ContextMenuActions.find((action) => 'sentryLabel' in action && action.sentryLabel === CONST.SENTRY_LABEL.CONTEXT_MENU.EDIT_COMMENT);
const deleteAction = ContextMenuActions.find((action) => 'sentryLabel' in action && action.sentryLabel === CONST.SENTRY_LABEL.CONTEXT_MENU.DELETE);

if (!quickEmojiAction || !replyInThreadAction || !joinThreadAction || !leaveThreadAction || !copyMessageAction || !editCommentAction || !deleteAction) {
    throw new Error('Support ticket context menu actions were not found');
}

type ShouldShowArgs = Parameters<typeof quickEmojiAction.shouldShow>[0];

const getSupportTicketArgs = (): ShouldShowArgs =>
    createMock<ShouldShowArgs>({
        type: CONST.CONTEXT_MENU_TYPES.REPORT_ACTION,
        reportID: 'supportTicketReportID',
        report: {
            reportID: 'supportTicketReportID',
            type: CONST.REPORT.TYPE.SUPPORT_TICKET,
        },
        reportAction: {
            reportActionID: 'supportTicketCommentID',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            message: [{type: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, html: 'Need help', text: 'Need help'}],
        },
        isThreadReportParentAction: false,
        isArchivedRoom: false,
    });

const getSupportTicketParentActionArgs = (): ShouldShowArgs =>
    createMock<ShouldShowArgs>({
        type: CONST.CONTEXT_MENU_TYPES.REPORT_ACTION,
        reportID: 'conciergeReportID',
        report: {
            reportID: 'conciergeReportID',
            type: CONST.REPORT.TYPE.CHAT,
        },
        reportAction: {
            reportActionID: 'supportTicketPreviewID',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            childType: CONST.REPORT.TYPE.SUPPORT_TICKET,
            message: [{type: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, html: '', text: ''}],
        },
    });

const SUPPORT_MANAGER_ACCOUNT_ID = 111;
const PREVIOUS_REP_ACCOUNT_ID = 222;

const getSupportManagerActionArgs = (reportAction: ShouldShowArgs['reportAction']): ShouldShowArgs =>
    createMock<ShouldShowArgs>({
        type: CONST.CONTEXT_MENU_TYPES.REPORT_ACTION,
        reportID: 'supportTicketReportID',
        report: {
            reportID: 'supportTicketReportID',
            type: CONST.REPORT.TYPE.SUPPORT_TICKET,
        },
        reportAction,
        currentUserAccountID: SUPPORT_MANAGER_ACCOUNT_ID,
        isArchivedRoom: false,
        isChronosReport: false,
    });

describe('ContextMenuActions support tickets', () => {
    it('hides actions that do not apply to customer comments', () => {
        // Given a customer comment in a support ticket
        const args = getSupportTicketArgs();

        // When the context menu is built
        const shouldShowActions = [quickEmojiAction, replyInThreadAction, joinThreadAction, leaveThreadAction].map((action) => action.shouldShow(args));

        // Then reactions and every thread action are unavailable
        expect(shouldShowActions).toEqual([false, false, false, false]);
    });

    it('hides Copy message for support ticket parent actions', () => {
        // Given the support ticket preview action in the Concierge report
        const args = getSupportTicketParentActionArgs();

        // When the context menu is built
        const shouldShowCopyMessage = copyMessageAction.shouldShow(args);

        // Then its message cannot be copied
        expect(shouldShowCopyMessage).toBe(false);
    });

    it('keeps Copy message for normal report actions', () => {
        // Given a regular report action
        const args = getSupportTicketArgs();

        // When the context menu is built
        const shouldShowCopyMessage = copyMessageAction.shouldShow(args);

        // Then its message can still be copied
        expect(shouldShowCopyMessage).toBe(true);
    });

    describe('Support Manager takeover', () => {
        beforeAll(async () => {
            Onyx.init({keys: ONYXKEYS});
            // The Support Manager is signed in, so the actions they authored are their own
            await Onyx.set(ONYXKEYS.SESSION, {accountID: SUPPORT_MANAGER_ACCOUNT_ID, email: 'manager@expensify.com'});
            await waitForBatchedUpdates();
        });

        afterAll(async () => {
            await Onyx.clear();
        });

        it('offers edit and delete on a comment the Support Manager wrote', () => {
            // Given a comment the signed-in Support Manager wrote in the ticket, as a baseline for the takeover case
            const args = getSupportManagerActionArgs(
                createMock<ShouldShowArgs['reportAction']>({
                    reportActionID: 'supportManagerCommentID',
                    reportID: 'supportTicketReportID',
                    actorAccountID: SUPPORT_MANAGER_ACCOUNT_ID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: 'Happy to help', text: 'Happy to help'}],
                }),
            );

            // When the context menu is built
            const shouldShowEditAndDelete = [editCommentAction.shouldShow(args), deleteAction.shouldShow(args)];

            // Then they can edit and delete it, so the setup below is one where those actions could appear
            expect(shouldShowEditAndDelete).toEqual([true, true]);
        });

        it('offers no edit or delete on the takeover message, even to the Support Manager who created it', () => {
            // Given the takeover message the signed-in Support Manager created
            const args = getSupportManagerActionArgs(
                createMock<ShouldShowArgs['reportAction']>({
                    reportActionID: 'takeoverActionID',
                    reportID: 'supportTicketReportID',
                    actorAccountID: SUPPORT_MANAGER_ACCOUNT_ID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.SUPPORT_TICKET_TAKEOVER,
                    message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: 'took over this ticket', text: 'took over this ticket'}],
                    originalMessage: {html: 'took over this ticket', previousAssigneeAccountID: PREVIOUS_REP_ACCOUNT_ID, assigneeAccountID: SUPPORT_MANAGER_ACCOUNT_ID},
                }),
            );

            // When the context menu is built
            const shouldShowEditAndDelete = [editCommentAction.shouldShow(args), deleteAction.shouldShow(args)];

            // Then neither is offered, because the server keeps the takeover record immutable
            expect(shouldShowEditAndDelete).toEqual([false, false]);
        });
    });
});
