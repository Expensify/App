import Navigation from '@libs/Navigation/Navigation';
import {navigateToLinkedReportAction} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Report, ReportAction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

let mockRootState: unknown;

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        navigate: jest.fn(),
        goBack: jest.fn(),
        popToRHPRoute: jest.fn(() => true),
        setParams: jest.fn(),
        getActiveRoute: jest.fn(() => ''),
        isNavigationReady: jest.fn(() => Promise.resolve()),
    },
    navigationRef: {
        current: {getRootState: () => mockRootState},
        getRootState: () => mockRootState,
        getCurrentRoute: jest.fn(),
    },
}));

const CURRENT_USER_ACCOUNT_ID = 1;
const expenseReport = createMock<Report>({reportID: 'one-expense-report', type: CONST.REPORT.TYPE.EXPENSE, chatReportID: 'workspace-chat', transactionCount: 1});
const transactionThread = createMock<Report>({reportID: 'transaction-thread', parentReportID: expenseReport.reportID, parentReportActionID: 'iou-action', type: CONST.REPORT.TYPE.CHAT});
const iouAction = createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>({
    reportActionID: 'iou-action',
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    childReportID: transactionThread.reportID,
    message: [{type: 'COMMENT', html: 'USD 12.34 expense', text: 'USD 12.34 expense'}],
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the one-transaction thread is found from the stored originalMessage
    originalMessage: {IOUTransactionID: 'transaction-1', IOUReportID: expenseReport.reportID, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 1234, currency: CONST.CURRENCY.USD},
});
/** Passed in and not stored in Onyx unless a test stores them, so the tests rely on the actions the caller hands over */
const expenseReportActions = {[iouAction.reportActionID]: iouAction};
const threadComment = createMock<ReportAction>({reportActionID: 'thread-comment', reportID: transactionThread.reportID, actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT});

function setRHPStack(reportIDBelow: string) {
    mockRootState = {
        routes: [
            {
                name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR,
                key: 'rhp-route-key',
                state: {
                    key: 'rhp-state-key',
                    index: 1,
                    routes: [
                        {name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, key: 'screen-below-key', params: {reportID: reportIDBelow}},
                        {name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, key: 'comment-thread-key', params: {reportID: 'comment-thread'}},
                    ],
                },
            },
        ],
    };
}

function setNestedRHPStack() {
    mockRootState = {
        routes: [
            {
                name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR,
                key: 'rhp-route-key',
                state: {
                    key: 'rhp-state-key',
                    index: 3,
                    routes: [
                        {name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, key: 'expense-key', params: {reportID: expenseReport.reportID}},
                        {name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, key: 'thread-one-key', params: {reportID: 'thread-one'}},
                        {name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, key: 'thread-two-key', params: {reportID: 'thread-two'}},
                        {name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, key: 'thread-three-key', params: {reportID: 'thread-three'}},
                    ],
                },
            },
        ],
    };
}

describe('navigateToLinkedReportAction in the RHP', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}`, transactionThread);
        await waitForBatchedUpdates();
    });

    it('goes back to the one-expense report below and links the comment there instead of opening the thread again', () => {
        // Given Spend > Expenses opened the one-expense report, whose comments belong to its transaction thread
        setRHPStack(expenseReport.reportID);

        // When the parent comment is pressed in the comment thread opened on top of it
        navigateToLinkedReportAction({report: transactionThread, reportAction: threadComment, shouldDisplayNewMarker: false}, true, true, CURRENT_USER_ACCOUNT_ID, expenseReportActions);

        // Then the screen below gets the comment linked and is revealed, so its back button returns to Spend
        // And the link names the thread holding the comment, so it still finds the comment after more expenses join the report
        expect(Navigation.setParams).toHaveBeenCalledWith(
            {reportActionID: threadComment.reportActionID, transactionThreadReportID: transactionThread.reportID},
            'screen-below-key',
            'rhp-state-key',
        );
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('still opens the thread when the report below holds more than one expense', async () => {
        // Given the report below has two expenses, even if only one of its expense actions has loaded
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, {transactionCount: 2});
        await waitForBatchedUpdates();
        setRHPStack(expenseReport.reportID);

        // When the parent comment is pressed
        navigateToLinkedReportAction({report: transactionThread, reportAction: threadComment, shouldDisplayNewMarker: false}, true, true, CURRENT_USER_ACCOUNT_ID, expenseReportActions);

        // Then the report below does not show this thread's comments inline, so the thread is opened as before
        expect(Navigation.navigate).toHaveBeenCalledWith(
            ROUTES.SEARCH_REPORT.getRoute({reportID: transactionThread.reportID, reportActionID: threadComment.reportActionID, backTo: SCREENS.RIGHT_MODAL.SEARCH_REPORT}),
        );
        expect(Navigation.goBack).not.toHaveBeenCalled();
    });

    it('still opens the thread when the passed actions show a second expense the report count misses', async () => {
        // Given the report below still counts one expense, while its passed actions already hold a second one
        // And Onyx still holds only the first one, so the press must rely on the passed actions
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, expenseReportActions);
        await waitForBatchedUpdates();
        setRHPStack(expenseReport.reportID);
        const secondIOUAction = {...iouAction, reportActionID: 'iou-action-2', childReportID: 'transaction-thread-2'};

        // When the parent comment is pressed
        navigateToLinkedReportAction({report: transactionThread, reportAction: threadComment, shouldDisplayNewMarker: false}, true, true, CURRENT_USER_ACCOUNT_ID, {
            ...expenseReportActions,
            [secondIOUAction.reportActionID]: secondIOUAction,
        });

        // Then the thread is opened, because a report with two expenses doesn't show this thread's comments inline
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
        expect(Navigation.goBack).not.toHaveBeenCalled();
    });

    it('keeps linking the comment on the screen below when it is the ancestor report itself', () => {
        // Given the transaction thread itself is below, as when Spend opens an expense of a report with several expenses
        setRHPStack(transactionThread.reportID);

        // When the parent comment is pressed
        navigateToLinkedReportAction({report: transactionThread, reportAction: threadComment, shouldDisplayNewMarker: false}, true, true, CURRENT_USER_ACCOUNT_ID, expenseReportActions);

        // Then the existing exact match behaves as before
        // And a thread named by an earlier link is cleared, because the comment is this report's own
        expect(jest.mocked(Navigation.setParams).mock.calls.at(0)).toStrictEqual([
            {reportActionID: threadComment.reportActionID, transactionThreadReportID: undefined},
            'screen-below-key',
            'rhp-state-key',
        ]);
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('opens the ancestor when an unrelated report is below', () => {
        // Given another report is below the comment thread, so no screen below shows the ancestor or its comment
        setRHPStack('unrelated-report');

        // When the parent comment is pressed
        navigateToLinkedReportAction({report: transactionThread, reportAction: threadComment, shouldDisplayNewMarker: false}, true, true, CURRENT_USER_ACCOUNT_ID, expenseReportActions);

        // Then the ancestor is opened on top as before, because going back to the unrelated report wouldn't show the comment
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
        expect(Navigation.setParams).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
    });

    it('goes back to the one-expense report at the bottom of nested threads instead of opening it again on top', () => {
        // Given an expense with a thread on its comment, a thread on that thread's comment, and a third thread on top
        setNestedRHPStack();

        // When the expense's comment is pressed among the ancestors at the top of the third thread
        navigateToLinkedReportAction({report: transactionThread, reportAction: threadComment, shouldDisplayNewMarker: false}, true, true, CURRENT_USER_ACCOUNT_ID, expenseReportActions);

        // Then the expense screen gets the comment linked and every thread above it is popped, so back returns to Spend
        expect(Navigation.setParams).toHaveBeenCalledWith(
            {reportActionID: threadComment.reportActionID, transactionThreadReportID: transactionThread.reportID},
            'expense-key',
            'rhp-state-key',
        );
        expect(Navigation.popToRHPRoute).toHaveBeenCalledWith('expense-key');
        expect(Navigation.goBack).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('goes back to a thread further down the stack when its comment is pressed', () => {
        // Given the same nested threads
        setNestedRHPStack();
        const threadOne = createMock<Report>({reportID: 'thread-one', type: CONST.REPORT.TYPE.CHAT});
        const threadOneComment = createMock<ReportAction>({reportActionID: 'thread-one-comment', reportID: threadOne.reportID, actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT});

        // When the first thread's comment is pressed from the third thread
        navigateToLinkedReportAction({report: threadOne, reportAction: threadOneComment, shouldDisplayNewMarker: false}, true, true, CURRENT_USER_ACCOUNT_ID, expenseReportActions);

        // Then the first thread is revealed with that comment linked, instead of a copy of it opening on top of the third thread
        expect(Navigation.setParams).toHaveBeenCalledWith({reportActionID: threadOneComment.reportActionID}, 'thread-one-key', 'rhp-state-key');
        expect(Navigation.popToRHPRoute).toHaveBeenCalledWith('thread-one-key');
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('still uses a plain back when the ancestor is the thread right below in nested threads', () => {
        // Given the same nested threads
        setNestedRHPStack();
        const threadTwo = createMock<Report>({reportID: 'thread-two', type: CONST.REPORT.TYPE.CHAT});
        const threadTwoComment = createMock<ReportAction>({reportActionID: 'thread-two-comment', reportID: threadTwo.reportID, actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT});

        // When the parent comment of the third thread is pressed
        navigateToLinkedReportAction({report: threadTwo, reportAction: threadTwoComment, shouldDisplayNewMarker: false}, true, true, CURRENT_USER_ACCOUNT_ID, expenseReportActions);

        // Then it behaves as before: the screen right below gets the comment and the third thread is closed with back
        expect(Navigation.setParams).toHaveBeenCalledWith({reportActionID: threadTwoComment.reportActionID}, 'thread-two-key', 'rhp-state-key');
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
        expect(Navigation.popToRHPRoute).not.toHaveBeenCalled();
    });

    it('opens the ancestor when the screen further down can no longer be popped to', () => {
        // Given the same nested threads, but the RHP changes before the pop runs and the expense screen can't be reached
        setNestedRHPStack();
        jest.mocked(Navigation.popToRHPRoute).mockReturnValueOnce(false);

        // When the expense's comment is pressed from the third thread
        navigateToLinkedReportAction({report: transactionThread, reportAction: threadComment, shouldDisplayNewMarker: false}, true, true, CURRENT_USER_ACCOUNT_ID, expenseReportActions);

        // Then the ancestor is opened instead, so the press still shows the comment
        expect(Navigation.navigate).toHaveBeenCalledWith(
            ROUTES.SEARCH_REPORT.getRoute({reportID: transactionThread.reportID, reportActionID: threadComment.reportActionID, backTo: SCREENS.RIGHT_MODAL.SEARCH_REPORT}),
        );
    });
});
