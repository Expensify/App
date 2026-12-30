import {act, fireEvent, render, screen, within} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {READ_COMMANDS} from '@libs/API/types';
import {setForceOffline} from '@libs/NetworkState';

import MergeTransactionsListContent from '@pages/TransactionMerge/MergeTransactionsListContent';

import CONST from '@src/CONST';
import useOnyx from '@src/hooks/useOnyx';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import type ReactNative from 'react-native';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomTransaction from '../utils/collections/transaction';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@components/RenderHTML', () => jest.fn(() => null));
jest.mock('@components/ActivityIndicator', () => {
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');
    return () => <Text>Spinner</Text>;
});
jest.mock('@components/Skeletons/MergeExpensesSkeleton', () => {
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');
    return () => <Text>Skeleton</Text>;
});
jest.mock('@hooks/useScreenWrapperTransitionStatus', () => ({
    __esModule: true,
    default: () => ({didScreenTransitionEnd: true}),
}));

const mockFetch = TestHelper.setupGlobalFetchMock();

const TARGET_ID = 'target';
const MERGE_TRANSACTION_KEY = `${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${TARGET_ID}` as const;

const buildExpense = (transactionID: string): Transaction => ({
    ...createRandomTransaction(1),
    transactionID,
    reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
    merchant: `Merchant ${transactionID}`,
    modifiedMerchant: '',
    amount: -1000,
    managedCard: false,
    cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
    cardNumber: undefined,
    bank: undefined,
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
    const renderList = async () => {
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <NavigationContainer>
                    <MergeTransactionsList />
                </NavigationContainer>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();
    };

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        // The page asks the server to confirm a preview, so hold the answer back until a test sends its own with receiveServerList
        mockFetch.pause();
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TARGET_ID}`, target);
            await Onyx.set(MERGE_TRANSACTION_KEY, {targetTransactionID: TARGET_ID, eligibleTransactions: [expenseB, expenseA, expenseC]});
        });
        await renderList();
    });

    afterEach(async () => {
        act(() => setForceOffline(false));
        await act(async () => {
            await mockFetch.resume();
        });
    });

    const receiveServerList = async (eligibleTransactions: Transaction[]) => {
        await act(async () => {
            await Onyx.merge(MERGE_TRANSACTION_KEY, {eligibleTransactions, isEligibleTransactionsPreview: null});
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

    it("should keep Continue disabled until the server's list arrives", async () => {
        // Given an expense picked from the preview
        await act(async () => {
            await Onyx.merge(MERGE_TRANSACTION_KEY, {isEligibleTransactionsPreview: true});
        });
        await selectExpenseB();
        expect(getContinueButton()).toBeDisabled();

        // When the server's list includes that expense
        await receiveServerList([expenseA, expenseB]);

        // Then the user can continue, because the server confirmed that it can be merged
        expect(getContinueButton()).toBeEnabled();
    });

    it('should replace the preview with the offline list when the connection drops', async () => {
        // Given a preview that has fewer expenses than the device
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}A`, expenseA);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}B`, expenseB);
            await Onyx.merge(MERGE_TRANSACTION_KEY, {eligibleTransactions: [expenseA], isEligibleTransactionsPreview: true});
        });
        await waitForBatchedUpdatesWithAct();
        expect(getMerchants()).toEqual(['A']);

        // When the connection drops before the server answers
        act(() => setForceOffline(true));
        await waitForBatchedUpdatesWithAct();

        // Then the user gets the same list as when opening the page offline, and can continue with it
        // Rows added later can be rendered in another order than they are displayed, so only the content is compared
        expect(getMerchants().toSorted()).toEqual(['A', 'B']);
        await selectExpenseB();
        expect(getContinueButton()).toBeEnabled();

        // And a late answer still replaces that list, because the server has the final say
        await receiveServerList([expenseB, expenseC]);
        expect(getMerchants().toSorted()).toEqual(['B', 'C']);
    });

    it('should keep the picked expense selected after going back from a step that swapped the two expenses', async () => {
        // Given a picked card or split expense, which becomes the target because it is the one to keep
        await act(async () => {
            await Onyx.merge(MERGE_TRANSACTION_KEY, {targetTransactionID: 'B', sourceTransactionID: TARGET_ID});
        });

        // When the user is back on the list
        await waitForBatchedUpdatesWithAct();

        // Then they can continue without picking it again
        expect(getContinueButton()).toBeEnabled();
    });

    it("should show that more expenses are loading until the server's list arrives", async () => {
        // Given a preview, which can have fewer expenses than the server's list
        await act(async () => {
            await Onyx.merge(MERGE_TRANSACTION_KEY, {isEligibleTransactionsPreview: true});
        });
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText('Skeleton')).toBeOnTheScreen();
        expect(within(getContinueButton()).getByText('Spinner')).toBeOnTheScreen();

        // When the server's list arrives
        await receiveServerList([expenseA, expenseB]);

        // Then nothing looks like it is still loading, because the list is final
        expect(screen.queryByText('Skeleton')).toBeNull();
        expect(screen.queryByText('Spinner')).toBeNull();
    });

    it('should stop showing that more expenses are loading when the connection drops', async () => {
        // Given a preview that waits for the server's list
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}A`, expenseA);
            await Onyx.merge(MERGE_TRANSACTION_KEY, {isEligibleTransactionsPreview: true});
        });
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText('Skeleton')).toBeOnTheScreen();

        // When the connection drops before the server answers
        act(() => setForceOffline(true));
        await waitForBatchedUpdatesWithAct();

        // Then the loading state goes away, because the server's list can't arrive while offline
        expect(screen.queryByText('Skeleton')).toBeNull();
        expect(screen.queryByText('Spinner')).toBeNull();
    });

    it('should ask the server once more when the page is reloaded before the server answers', async () => {
        // Given a preview with a picked expense that is still stored after a page reload, which cancelled its request
        screen.unmount();
        await act(async () => {
            await Onyx.merge(MERGE_TRANSACTION_KEY, {sourceTransactionID: 'B', isEligibleTransactionsPreview: true});
        });
        mockFetch.mockClear();

        // When the page opens again
        await renderList();

        // Then the server is asked again, because otherwise Continue would stay disabled
        TestHelper.expectAPICommandToHaveBeenCalled(READ_COMMANDS.GET_TRANSACTIONS_FOR_MERGING, 1);

        // And other data changes don't send more requests, because the first one is still pending
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}C`, expenseC);
        });
        await waitForBatchedUpdatesWithAct();
        TestHelper.expectAPICommandToHaveBeenCalled(READ_COMMANDS.GET_TRANSACTIONS_FOR_MERGING, 1);

        // And the user can continue with the expense they picked before the reload
        await receiveServerList([expenseA, expenseB]);
        expect(getContinueButton()).toBeEnabled();
    });
});
