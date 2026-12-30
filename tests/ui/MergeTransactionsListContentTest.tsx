import {act, fireEvent, render, screen, within} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import MergeTransactionsListContent from '@pages/TransactionMerge/MergeTransactionsListContent';

import CONST from '@src/CONST';
import useOnyx from '@src/hooks/useOnyx';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomTransaction from '../utils/collections/transaction';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@components/RenderHTML', () => jest.fn(() => null));
jest.mock('@hooks/useScreenWrapperTransitionStatus', () => ({
    __esModule: true,
    default: () => ({didScreenTransitionEnd: true}),
}));

TestHelper.setupGlobalFetchMock();

const TARGET_ID = 'target';
const MERGE_TRANSACTION_KEY = `${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${TARGET_ID}` as const;

const buildExpense = (transactionID: string): Transaction => ({
    ...createRandomTransaction(1),
    transactionID,
    reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
    merchant: `Merchant ${transactionID}`,
    modifiedMerchant: '',
    amount: -1000,
    created: '2026-08-01',
});

const target = buildExpense(TARGET_ID);
const expenseA = buildExpense('A');
const expenseB = buildExpense('B');
const expenseC = buildExpense('C');

function MergeTransactionsList() {
    const [mergeTransaction] = useOnyx(MERGE_TRANSACTION_KEY);
    return (
        <MergeTransactionsListContent
            transactionID={TARGET_ID}
            mergeTransaction={mergeTransaction}
        />
    );
}

const getContinueButton = () => screen.getByRole(CONST.ROLE.BUTTON, {name: 'Continue'});
const getMerchants = () => screen.getAllByText(/^Merchant [ABC]$/).map((element) => ['A', 'B', 'C'].find((id) => within(element).queryByText(`Merchant ${id}`)));

describe('MergeTransactionsListContent', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TARGET_ID}`, target);
            await Onyx.set(MERGE_TRANSACTION_KEY, {targetTransactionID: TARGET_ID, eligibleTransactions: [expenseB, expenseA, expenseC]});
        });
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <NavigationContainer>
                    <MergeTransactionsList />
                </NavigationContainer>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();
    });

    const receiveServerList = async (eligibleTransactions: Transaction[]) => {
        await act(async () => {
            await Onyx.merge(MERGE_TRANSACTION_KEY, {eligibleTransactions});
        });
        await waitForBatchedUpdatesWithAct();
    };

    const selectExpenseB = async () => {
        fireEvent.press(screen.getByText('Merchant B'));
        await waitForBatchedUpdatesWithAct();
    };

    it("should keep same-day expenses in place when the server's list has another order", async () => {
        // Given a list built from the expenses on the device, all from the same day
        const merchantsBefore = getMerchants();
        expect(merchantsBefore).toEqual(['C', 'B', 'A']);

        // When the server returns the same expenses in another order
        await receiveServerList([expenseC, expenseA, expenseB]);

        // Then no row moves
        expect(getMerchants()).toEqual(merchantsBefore);
    });

    it("should keep the picked expense selected when the server's list still has it", async () => {
        // Given an expense picked before the server answers
        expect(getContinueButton()).toBeDisabled();
        await selectExpenseB();
        expect(getContinueButton()).toBeEnabled();

        // When the server's list includes that expense
        await receiveServerList([expenseA, expenseB]);

        // Then the user can continue with it
        expect(getContinueButton()).toBeEnabled();
    });

    it("should disable Continue when the server's list leaves out the picked expense", async () => {
        // Given an expense picked before the server answers
        await selectExpenseB();
        expect(getContinueButton()).toBeEnabled();

        // When the server's list doesn't include that expense
        await receiveServerList([expenseA, expenseC]);

        // Then the user has to pick another expense, because the picked one can no longer be merged
        expect(screen.queryByText('Merchant B')).toBeNull();
        expect(getContinueButton()).toBeDisabled();
    });
});
