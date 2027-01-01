import {render} from '@testing-library/react-native';

import type ReportActionItem from '@pages/inbox/report/ReportActionItem';
import type ReportActionItemParentAction from '@pages/inbox/report/ReportActionItemParentAction';
import ReportActionsListItemRenderer from '@pages/inbox/report/ReportActionsListItemRenderer';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomReportAction from '../utils/collections/reportActions';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@pages/inbox/report/ReportActionItem', () => jest.fn(() => null));
jest.mock('@pages/inbox/report/ReportActionItemParentAction', () => jest.fn(() => null));

const mockReportActionItem: jest.MockedFunction<typeof ReportActionItem> = jest.requireMock('@pages/inbox/report/ReportActionItem');
const mockReportActionItemParentAction: jest.MockedFunction<typeof ReportActionItemParentAction> = jest.requireMock('@pages/inbox/report/ReportActionItemParentAction');

const PARENT_REPORT_ID = 'parentReport';

const thread: Report = {
    reportID: 'thread',
    type: CONST.REPORT.TYPE.CHAT,
    parentReportID: PARENT_REPORT_ID,
    parentReportActionID: 'parentAction',
};

const buildIOUAction = (originalMessage: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>['originalMessage']): ReportAction => ({
    ...createRandomReportAction(1),
    reportActionID: 'parentAction',
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    childReportID: thread.reportID,
    originalMessage,
});

// The action that sent money with Pay someone
const payAction = buildIOUAction({
    IOUTransactionID: 'transaction1',
    IOUReportID: PARENT_REPORT_ID,
    type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
    IOUDetails: {amount: 100, currency: CONST.CURRENCY.USD, comment: ''},
    amount: 100,
    currency: CONST.CURRENCY.USD,
});

const createdAction: ReportAction = {
    ...createRandomReportAction(2),
    reportActionID: 'created',
    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
};

const renderCreatedRow = async (parentReportAction: ReportAction, parentReportType?: Report['type']) => {
    if (parentReportType) {
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, {reportID: PARENT_REPORT_ID, type: parentReportType});
    }
    render(
        <ReportActionsListItemRenderer
            reportAction={createdAction}
            parentReportAction={parentReportAction}
            parentReportActionForTransactionThread={undefined}
            report={thread}
            transactionThreadReport={undefined}
            displayAsGroup={false}
            shouldHideThreadDividerLine={false}
            shouldDisplayNewMarker={false}
            shouldDisplayReplyDivider={false}
            isFirstVisibleReportAction
            reportsParentHierarchy={undefined}
        />,
    );
    await waitForBatchedUpdates();
};

describe('ReportActionsListItemRenderer', () => {
    beforeEach(async () => {
        mockReportActionItem.mockClear();
        mockReportActionItemParentAction.mockClear();
        await Onyx.clear();
    });

    it('should show the payment at the top of a Pay someone thread in a DM', async () => {
        // Given the thread of money sent with Pay someone, whose report is still the DM's IOU report

        // When its created row renders
        await renderCreatedRow(payAction, CONST.REPORT.TYPE.IOU);

        // Then the row shows the payment like any chat thread, because in a DM that money isn't an expense
        expect(mockReportActionItemParentAction).toHaveBeenCalled();
        expect(mockReportActionItem).not.toHaveBeenCalled();
    });

    it('should show the expense at the top of a Pay someone thread once its report moved to a workspace', async () => {
        // Given the thread of money sent with Pay someone, whose report moved to a workspace and became an expense report

        // When its created row renders
        await renderCreatedRow(payAction, CONST.REPORT.TYPE.EXPENSE);

        // Then the row shows the expense details, because the report now lists that money as an expense and this thread
        // is where its row opens
        expect(mockReportActionItem.mock.calls.at(-1)?.at(0)).toMatchObject({action: {actionName: CONST.REPORT.ACTIONS.TYPE.CREATED}, parentReportAction: payAction});
        expect(mockReportActionItemParentAction).not.toHaveBeenCalled();
    });

    it('should show the expense at the top of an expense thread', async () => {
        // Given the thread of an expense
        const expenseAction = buildIOUAction({
            IOUTransactionID: 'transaction2',
            IOUReportID: PARENT_REPORT_ID,
            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            amount: 100,
            currency: CONST.CURRENCY.USD,
        });

        // When its created row renders
        await renderCreatedRow(expenseAction);

        // Then the row shows the expense, not the action that created it
        expect(mockReportActionItem).toHaveBeenCalled();
        expect(mockReportActionItemParentAction).not.toHaveBeenCalled();
    });

    it('should show the message a reply thread was started from', async () => {
        // Given the thread of a comment on an expense report
        const commentAction: ReportAction = {...createRandomReportAction(3), reportActionID: 'parentAction', actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT};

        // When its created row renders
        await renderCreatedRow(commentAction, CONST.REPORT.TYPE.EXPENSE);

        // Then the row shows that comment at the top of the thread, since only a Pay someone thread shows an expense there
        expect(mockReportActionItemParentAction).toHaveBeenCalled();
        expect(mockReportActionItem).not.toHaveBeenCalled();
    });

    it('should pass on the support agent of a real-time action', async () => {
        // Given an action pushed to the client while a support agent was logged in as the customer, which carries the agent only at the top level
        const supportAction: ReportAction = {...createRandomReportAction(4), actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, supportAccountID: 777};

        // When its row renders
        render(
            <ReportActionsListItemRenderer
                reportAction={supportAction}
                parentReportAction={undefined}
                parentReportActionForTransactionThread={undefined}
                report={thread}
                transactionThreadReport={undefined}
                displayAsGroup={false}
                shouldHideThreadDividerLine={false}
                shouldDisplayNewMarker={false}
                shouldDisplayReplyDivider={false}
                isFirstVisibleReportAction={false}
                reportsParentHierarchy={undefined}
            />,
        );
        await waitForBatchedUpdates();

        // Then the row still gets the agent, so it shows "via Expensify Support" before the report history loads
        expect(mockReportActionItem.mock.calls.at(-1)?.at(0)).toMatchObject({action: {supportAccountID: 777}});
    });
});
