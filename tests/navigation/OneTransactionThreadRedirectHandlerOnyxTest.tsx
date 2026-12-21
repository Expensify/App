/* eslint-disable @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-assignment */
import {act, render, waitFor} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import OneTransactionThreadRedirectHandler from '@src/pages/inbox/OneTransactionThreadRedirectHandler';
import SCREENS from '@src/SCREENS';
import type {Report, ReportAction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const CHAT_REPORT_ID = 'chat1';
const EXPENSE_REPORT_ID = 'expense1';
const THREAD_REPORT_ID = 'thread1';
const SECOND_THREAD_REPORT_ID = 'thread2';

const mockNavigate = jest.fn();

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        navigate: (...args: unknown[]) => mockNavigate(...args),
    },
}));

jest.mock('@libs/getIsNarrowLayout', () => ({
    __esModule: true,
    default: () => false,
}));

const mockRoute = {name: SCREENS.REPORT, params: {reportID: THREAD_REPORT_ID}};

jest.mock('@react-navigation/native', () => {
    const actual = jest.requireActual('@react-navigation/native');
    return {
        ...actual,
        useRoute: () => mockRoute,
        useIsFocused: () => true,
    };
});

function createIOUAction(reportActionID: string, transactionID: string, childReportID: string): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> {
    return {
        reportActionID,
        childReportID,
        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
        created: '2025-02-14 08:12:05.165',
        originalMessage: {
            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            amount: 10402,
            currency: CONST.CURRENCY.USD,
            IOUTransactionID: transactionID,
        },
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                html: '$104.02 expense',
                text: '$104.02 expense',
            },
        ],
    };
}

const chatReport: Report = {
    reportID: CHAT_REPORT_ID,
    type: CONST.REPORT.TYPE.CHAT,
};

const threadReport: Report = {
    reportID: THREAD_REPORT_ID,
    parentReportID: EXPENSE_REPORT_ID,
    parentReportActionID: 'action1',
    type: CONST.REPORT.TYPE.EXPENSE,
};

/** Seeds the chat report, the expense report with the given transaction count, the thread and the parent's IOU actions. */
async function seedOnyx(transactionCount: number, actions: Array<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>) {
    await act(async () => {
        await Onyx.set(ONYXKEYS.BETAS, []);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${CHAT_REPORT_ID}`, chatReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${EXPENSE_REPORT_ID}`, {
            reportID: EXPENSE_REPORT_ID,
            chatReportID: CHAT_REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            transactionCount,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, threadReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${EXPENSE_REPORT_ID}`, Object.fromEntries(actions.map((action) => [action.reportActionID, action])));
        await waitForBatchedUpdatesWithAct();
    });
}

/** Feeds the handler real Onyx data, catching a wrong Onyx key or reportID that the mocked suite would pass. */
describe('OneTransactionThreadRedirectHandler with real Onyx data', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        mockNavigate.mockClear();
    });

    afterEach(() => {
        return Onyx.clear();
    });

    it('redirects to the parent report when the thread is the only expense of that report', async () => {
        await seedOnyx(1, [createIOUAction('action1', 'transaction1', THREAD_REPORT_ID)]);

        render(<OneTransactionThreadRedirectHandler />, {wrapper: OnyxListItemProvider});

        await waitFor(() => expect(mockNavigate).toHaveBeenCalledTimes(1));
        expect(mockNavigate).toHaveBeenCalledWith(`r/${EXPENSE_REPORT_ID}`, {forceReplace: true});
    });

    it('keeps a table row expense open, including while its parent transaction is loading', async () => {
        // Given a single-expense report using the table view
        await seedOnyx(1, [createIOUAction('action1', 'transaction1', THREAD_REPORT_ID)]);
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW, CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE);
        });

        // When its row opens the expense thread before the transaction has hydrated
        render(<OneTransactionThreadRedirectHandler />, {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();
        expect(mockNavigate).not.toHaveBeenCalled();
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}transaction1`, {
                transactionID: 'transaction1',
                reportID: EXPENSE_REPORT_ID,
                amount: 10402,
                currency: CONST.CURRENCY.USD,
                created: '2025-02-14',
                merchant: 'Merchant',
            });
            await waitForBatchedUpdatesWithAct();
        });

        // Then the thread remains open rather than redirecting immediately back to the table
        expect(mockNavigate).not.toHaveBeenCalled();

        // When another cached expense is pending deletion, it is not a second visible table row
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}deletedTransaction`, {
                transactionID: 'deletedTransaction',
                reportID: EXPENSE_REPORT_ID,
                amount: 100,
                currency: CONST.CURRENCY.USD,
                created: '2025-02-14',
                merchant: 'Deleted expense',
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            });
            await waitForBatchedUpdatesWithAct();
        });

        // Then the visible single-expense table still allows its expense thread to remain open
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('waits for the account data, which holds the saved view, before redirecting', async () => {
        // Given the only expense of a report, opened before the account data has loaded, as on a fresh sign-in
        await seedOnyx(1, [createIOUAction('action1', 'transaction1', THREAD_REPORT_ID)]);
        await act(async () => Onyx.set(ONYXKEYS.BETAS, null));

        // When the thread opens
        render(<OneTransactionThreadRedirectHandler />, {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then it stays, because the user may have chosen the table view, which keeps the thread open
        expect(mockNavigate).not.toHaveBeenCalled();

        // When the account data loads without a table preference
        await act(async () => Onyx.set(ONYXKEYS.BETAS, []));

        // Then the thread is replaced by its report, which shows the expense inline
        await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith(`r/${EXPENSE_REPORT_ID}`, {forceReplace: true}));
    });

    it('keeps the thread route when the parent report holds more than one expense', async () => {
        await seedOnyx(2, [createIOUAction('action1', 'transaction1', THREAD_REPORT_ID), createIOUAction('action2', 'transaction2', SECOND_THREAD_REPORT_ID)]);

        render(<OneTransactionThreadRedirectHandler />, {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('keeps the thread route while a multi-expense report is still paginating in', async () => {
        await seedOnyx(3, [createIOUAction('action1', 'transaction1', THREAD_REPORT_ID)]);

        render(<OneTransactionThreadRedirectHandler />, {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        expect(mockNavigate).not.toHaveBeenCalled();
    });
});
