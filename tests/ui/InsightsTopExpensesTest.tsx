/** Verifies where the Insights Details panel opens pending expenses. */
import {fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import type {TransactionListItemType} from '@components/Search/SearchList/ListItem/types';

import {createTransactionThreadReport} from '@libs/actions/Report';
import Growl from '@libs/Growl';
import Navigation from '@libs/Navigation/Navigation';

import {INSIGHTS_DETAILS_SECTION_STATE} from '@pages/Insights/details/insightsDetailsSectionState';
import InsightsTopExpenses from '@pages/Insights/details/InsightsTopExpenses';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';

jest.mock('@components/TransactionItemRow', () => () => null);
jest.mock('@libs/actions/Report', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/Report'),
    createTransactionThreadReport: jest.fn(),
}));
jest.mock('@libs/Growl', () => ({error: jest.fn()}));

const SNAPSHOT_HASH = 67890;
const THREAD_REPORT_ID = '98765';
const INSIGHTS_ROUTE = ROUTES.INSIGHTS_DETAILS.getRoute({dashboardID: CONST.INSIGHTS.DASHBOARD.SPEND, graphKey: CONST.INSIGHTS.GRAPH.TOP_MERCHANTS, itemKey: 'ATM Deposit'});
const PENDING_EXPENSE = createMock<TransactionListItemType>({
    keyForList: '98764',
    transactionID: '98764',
    reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
    amount: -98955,
    currency: CONST.CURRENCY.USD,
    merchant: 'ATM Deposit',
    created: '2026-12-13',
    comment: {},
    managedCard: true,
    status: CONST.TRANSACTION.STATUS.PENDING,
    from: {accountID: 2},
});

function renderTopExpenses(expense = PENDING_EXPENSE) {
    return render(
        <InsightsTopExpenses
            expenses={[expense]}
            snapshotHash={SNAPSHOT_HASH}
            violationsByTransactionID={undefined}
            state={INSIGHTS_DETAILS_SECTION_STATE.READY}
            title="Top expenses"
            onRetry={jest.fn()}
        />,
    );
}

describe('Insights Top expenses navigation', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.spyOn(Navigation, 'getActiveRoute').mockReturnValue(INSIGHTS_ROUTE);
        jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        await Onyx.clear();
    });

    afterEach(() => jest.restoreAllMocks());

    it('opens the created expense thread and returns to the merchant details', async () => {
        // Given a pending card expense with no report or IOU action.
        jest.mocked(createTransactionThreadReport).mockReturnValue(createMock<NonNullable<ReturnType<typeof createTransactionThreadReport>>>({reportID: THREAD_REPORT_ID}));
        renderTopExpenses();

        // When the user presses the row.
        fireEvent.press(screen.getByRole('button', {name: /ATM Deposit/}));

        // Then it opens the expense thread with the transaction anchor and a return route to Insights.
        await waitFor(() =>
            expect(Navigation.navigate).toHaveBeenCalledWith(
                ROUTES.SEARCH_REPORT.getRoute({reportID: THREAD_REPORT_ID, backTo: INSIGHTS_ROUTE, anchorTransactionID: PENDING_EXPENSE.transactionID}),
            ),
        );
    });

    it('preserves live edits when reopening an existing thread', async () => {
        // Given a snapshot that still shows the old amount but knows which thread to open.
        const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${PENDING_EXPENSE.transactionID}` as const;
        const updatedAmount = -10200;
        await Onyx.merge(transactionKey, {transactionID: PENDING_EXPENSE.transactionID, amount: updatedAmount});
        renderTopExpenses({...PENDING_EXPENSE, transactionThreadReportID: THREAD_REPORT_ID});

        // When the user presses the row again.
        fireEvent.press(screen.getByRole('button', {name: /ATM Deposit/}));

        // Then the original thread opens and the stored expense keeps its current amount.
        await waitFor(() => expect(Navigation.navigate).toHaveBeenCalled());
        expect(createTransactionThreadReport).not.toHaveBeenCalled();
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the assertion verifies that the live edit survives reopening from the snapshot
        expect((await Onyx.get(transactionKey))?.amount).toBe(updatedAmount);
    });

    it('shows error feedback when an expense thread cannot be opened', () => {
        // Given a pending expense whose thread creation cannot proceed.
        jest.mocked(createTransactionThreadReport).mockReturnValue(undefined);
        renderTopExpenses();

        // When the user presses the row.
        fireEvent.press(screen.getByRole('button', {name: /ATM Deposit/}));

        // Then they see an error and stay on the merchant details.
        expect(Growl.error).toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });
});
