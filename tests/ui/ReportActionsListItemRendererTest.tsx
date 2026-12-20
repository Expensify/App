import {render} from '@testing-library/react-native';

import type ReportActionItem from '@pages/inbox/report/ReportActionItem';
import type ReportActionItemParentAction from '@pages/inbox/report/ReportActionItemParentAction';
import ReportActionsListItemRenderer from '@pages/inbox/report/ReportActionsListItemRenderer';

import CONST from '@src/CONST';
import type {Report, ReportAction} from '@src/types/onyx';

import React from 'react';

import createRandomReportAction from '../utils/collections/reportActions';

jest.mock('@pages/inbox/report/ReportActionItem', () => jest.fn(() => null));
jest.mock('@pages/inbox/report/ReportActionItemParentAction', () => jest.fn(() => null));

const mockReportActionItem: jest.MockedFunction<typeof ReportActionItem> = jest.requireMock('@pages/inbox/report/ReportActionItem');
const mockReportActionItemParentAction: jest.MockedFunction<typeof ReportActionItemParentAction> = jest.requireMock('@pages/inbox/report/ReportActionItemParentAction');

const PARENT_REPORT_ID = 'parentReport';

// The thread of the action that sent money with Pay someone
const sentMoneyThread: Report = {
    reportID: 'payThread',
    type: CONST.REPORT.TYPE.CHAT,
    parentReportID: PARENT_REPORT_ID,
    parentReportActionID: 'payAction',
};

const payAction: ReportAction = {
    ...createRandomReportAction(1),
    reportActionID: 'payAction',
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    childReportID: sentMoneyThread.reportID,
    originalMessage: {
        IOUTransactionID: 'transaction1',
        IOUReportID: PARENT_REPORT_ID,
        type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
        IOUDetails: {amount: 100, currency: CONST.CURRENCY.USD, comment: ''},
        amount: 100,
        currency: CONST.CURRENCY.USD,
    },
};

const createdAction: ReportAction = {
    ...createRandomReportAction(2),
    reportActionID: 'created',
    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
};

const renderCreatedRow = (isParentReportExpenseReport: boolean) =>
    render(
        <ReportActionsListItemRenderer
            reportAction={createdAction}
            parentReportAction={payAction}
            parentReportActionForTransactionThread={undefined}
            report={sentMoneyThread}
            transactionThreadReport={undefined}
            displayAsGroup={false}
            shouldHideThreadDividerLine={false}
            shouldDisplayNewMarker={false}
            shouldDisplayReplyDivider={false}
            isFirstVisibleReportAction
            reportsParentHierarchy={undefined}
            isParentReportExpenseReport={isParentReportExpenseReport}
        />,
    );

describe('ReportActionsListItemRenderer', () => {
    beforeEach(() => {
        mockReportActionItem.mockClear();
        mockReportActionItemParentAction.mockClear();
    });

    it('should show the payment at the top of a Pay someone thread in a DM', () => {
        // Given the thread of money sent with Pay someone, whose report is still the DM's IOU report

        // When its created row renders
        renderCreatedRow(false);

        // Then the row shows the payment like any chat thread, because in a DM that money isn't an expense
        expect(mockReportActionItemParentAction).toHaveBeenCalledTimes(1);
        expect(mockReportActionItem).not.toHaveBeenCalled();
    });

    it('should show the expense at the top of a Pay someone thread once its report moved to a workspace', () => {
        // Given the thread of money sent with Pay someone, whose report moved to a workspace and became an expense report

        // When its created row renders
        renderCreatedRow(true);

        // Then the row shows the expense details, because the report now lists that money as an expense and this thread
        // is where its row opens
        expect(mockReportActionItem).toHaveBeenCalledTimes(1);
        expect(mockReportActionItem.mock.calls.at(0)?.at(0)).toMatchObject({action: {actionName: CONST.REPORT.ACTIONS.TYPE.CREATED}, parentReportAction: payAction});
        expect(mockReportActionItemParentAction).not.toHaveBeenCalled();
    });
});
