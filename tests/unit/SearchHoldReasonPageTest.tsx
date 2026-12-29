import {act, render} from '@testing-library/react-native';

import type {SearchQueryJSON, SelectedTransactionInfo} from '@components/Search/types';

import {putOnHold, putTransactionsOnHold} from '@libs/actions/IOU/Hold';
import {queueBulkExpenseAction} from '@libs/actions/Search';
import Navigation from '@libs/Navigation/Navigation';
import type {SearchKey} from '@libs/SearchKeyUtils';

import SearchHoldReasonPage from '@pages/Search/SearchHoldReasonPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Report, Rule, Transaction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockQueryJSON: SearchQueryJSON = {
    inputQuery: 'type:expense status:all',
    hash: 12345,
    recentSearchHash: 12345,
    similarSearchHash: 12345,
    flatFilters: [],
    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
    sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
    sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
    view: CONST.SEARCH.VIEW.TABLE,
    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, left: 'type', right: 'expense'},
};
const RULES = {[`${ONYXKEYS.COLLECTION.RULE}1` as const]: createMock<Rule>({scope: CONST.RULES.SCOPE.POLICY, scopeID: 'policy1'})};
const mockClearSelectedTransactions = jest.fn();
let mockAreAllMatchingItemsSelected = false;
let mockSubmitHoldReason: ((values: {comment: string}) => void | Promise<void>) | undefined;
let mockEnabledWhenOffline: boolean | undefined;

let mockSearchKey: SearchKey | undefined;
let mockSelectedTransactions: Record<string, Partial<SelectedTransactionInfo>> = {};
let mockExcludedTransactions: Record<string, Partial<SelectedTransactionInfo>> = {};
jest.mock('@pages/iou/HoldReasonFormView', () => {
    function MockHoldReasonFormView({onSubmit, enabledWhenOffline}: {onSubmit: (values: {comment: string}) => void | Promise<void>; enabledWhenOffline?: boolean}) {
        mockSubmitHoldReason = onSubmit;
        mockEnabledWhenOffline = enabledWhenOffline;
        return null;
    }
    return MockHoldReasonFormView;
});
jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => ({currentSearchKey: mockSearchKey, currentSearchQueryJSON: mockQueryJSON}),
    useSearchResultsContext: () => ({currentSearchResults: undefined}),
    useSearchSelectionActions: () => ({clearSelectedTransactions: mockClearSelectedTransactions}),
    useSearchSelectionContext: () => ({
        selectedTransactionIDs: [],
        selectedTransactions: mockSelectedTransactions,
        excludedTransactions: mockExcludedTransactions,
        areAllMatchingItemsSelected: mockAreAllMatchingItemsSelected,
    }),
}));
jest.mock('@libs/actions/Search', () => ({
    queueBulkExpenseAction: jest.fn(),
}));
jest.mock('@libs/actions/IOU/Hold', () => ({
    putOnHold: jest.fn(),
    putTransactionsOnHold: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
}));
jest.mock('@hooks/useDynamicBackPath', () => ({
    __esModule: true,
    default: () => '',
}));

function renderPage(areAllMatchingItemsSelected: boolean, isBulkHold = false) {
    mockAreAllMatchingItemsSelected = areAllMatchingItemsSelected;
    const route = isBulkHold
        ? {name: SCREENS.SEARCH.DYNAMIC_MONEY_REQUEST_REPORT_HOLD_TRANSACTIONS, key: 'hold', params: {reportID: 'report1'}}
        : {name: SCREENS.SEARCH.TRANSACTION_HOLD_REASON_RHP, key: 'hold', params: {backTo: ''}};
    // @ts-expect-error the page only reads route.name and route.params
    render(<SearchHoldReasonPage route={route} />);
}

async function submitHoldReason(comment: string) {
    await act(async () => {
        await mockSubmitHoldReason?.({comment});
    });
}

describe('SearchHoldReasonPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockSubmitHoldReason = undefined;
        mockEnabledWhenOffline = undefined;
        mockSearchKey = undefined;
        mockSelectedTransactions = {tx1: {reportID: 'report1'}};
        mockExcludedTransactions = {tx2: {reportID: 'report1'}};
        await Onyx.clear();
    });

    it('sends the search key with the query, so the backend holds the same expenses the search shows', async () => {
        // Given "Select all" on the unapproved cash search, which only shows cash expenses
        mockSearchKey = CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CASH;
        renderPage(true);
        await waitForBatchedUpdatesWithAct();

        // When the user submits a reason
        await submitHoldReason('needs a receipt');

        // Then the query sent to the backend keeps that search key
        const [, allMatchingQuery] = jest.mocked(queueBulkExpenseAction).mock.calls.at(0) ?? [];
        expect(JSON.parse(allMatchingQuery?.jsonQuery ?? '{}')).toMatchObject({searchKey: CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CASH});
    });

    it('sends an expense checked again inside a group deselected after Select all with the bulk hold', async () => {
        // Given "Select all" with the Travel group deselected, then one of its expenses checked again
        const travelGroupKey = `${CONST.SEARCH.GROUP_PREFIX}travel`;
        mockSelectedTransactions = {
            tx1: {reportID: 'report1', isSelected: true, canHold: true},
            tx3: {reportID: 'report1', isSelected: true, canHold: true, groupKey: travelGroupKey},
        };
        mockExcludedTransactions = {[travelGroupKey]: {reportID: 'report1'}};
        renderPage(true);
        await waitForBatchedUpdatesWithAct();

        // When the user submits a reason
        await submitHoldReason('needs a receipt');

        // Then the expense checked again goes to the backend with the search, since the search leaves its group out
        const [, , rowsCheckedInExcludedGroups] = jest.mocked(queueBulkExpenseAction).mock.calls.at(0) ?? [];
        expect(Object.keys(rowsCheckedInExcludedGroups ?? {})).toEqual(['tx3']);
        expect(putOnHold).not.toHaveBeenCalled();
    });

    it('hands the search to the backend when Select all is checked', async () => {
        // Given the hold reason page opened with "Select all" checked and one expense deselected
        renderPage(true);
        await waitForBatchedUpdatesWithAct();

        // When the user submits a reason
        await submitHoldReason('needs a receipt');

        // Then every matching expense is held by the backend, except the deselected one, and nothing is held per expense
        const [action, allMatchingQuery, , comment] = jest.mocked(queueBulkExpenseAction).mock.calls.at(0) ?? [];
        expect(action).toBe(CONST.SEARCH.BULK_ACTION_TYPES.HOLD);
        expect(allMatchingQuery?.excludedTransactionIDList).toEqual(['tx2']);
        expect(comment).toBe('needs a receipt');
        expect(putOnHold).not.toHaveBeenCalled();
        expect(mockClearSelectedTransactions).toHaveBeenCalled();
        // And the reason page closes once, since this branch returns before the shared close at the end
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });

    it('holds each selected expense when Select all is not checked', async () => {
        // Given the hold reason page opened with a manual selection
        renderPage(false);
        await waitForBatchedUpdatesWithAct();

        // When the user submits a reason
        await submitHoldReason('needs a receipt');

        // Then the selected expense is held directly and nothing is queued on the backend
        expect(putOnHold).toHaveBeenCalledTimes(1);
        expect(queueBulkExpenseAction).not.toHaveBeenCalled();
    });

    it('starts each hold from the totals the previous hold on the same report returned', async () => {
        // Given two expenses of one report selected in Search, since the page reads the report once and then holds both in one loop
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}report1`, createMock<Report>({reportID: 'report1', unheldTotal: -2900, unheldReimbursableTotal: -2900}));
        mockSelectedTransactions = {
            tx1: {reportID: 'report1', transaction: createMock<Transaction>({transactionID: 'tx1', reportID: 'report1'})},
            tx2: {reportID: 'report1', transaction: createMock<Transaction>({transactionID: 'tx2', reportID: 'report1'})},
        };
        const reportAfterFirstHold = createMock<Report>({reportID: 'report1', unheldTotal: -1500, unheldReimbursableTotal: -1500});
        jest.mocked(putOnHold).mockReturnValueOnce(reportAfterFirstHold);
        renderPage(false);
        await waitForBatchedUpdatesWithAct();

        // When the user submits a reason
        await submitHoldReason('needs a receipt');

        // Then the second hold gets the totals the first one returned, not the report read before the loop
        expect(putOnHold).toHaveBeenNthCalledWith(1, expect.objectContaining({transactionID: 'tx1', transactionReport: expect.objectContaining({unheldTotal: -2900})}));
        expect(putOnHold).toHaveBeenNthCalledWith(2, expect.objectContaining({transactionID: 'tx2', transactionReport: reportAfterFirstHold}));
    });

    it('passes the stored rules and track intent to each expense held when Select all is not checked', async () => {
        // Given stored workspace rules and a user who picked a track intent during onboarding, since both change how a hold is applied
        await Onyx.multiSet({...RULES, [ONYXKEYS.NVP_INTRO_SELECTED]: {choice: CONST.ONBOARDING_CHOICES.TRACK_PERSONAL}});
        renderPage(false);
        await waitForBatchedUpdatesWithAct();

        // When the user submits a reason
        await submitHoldReason('needs a receipt');

        // Then the stored rules and the track intent still reach the hold of the selected expense
        expect(putOnHold).toHaveBeenCalledWith(expect.objectContaining({rules: RULES, isTrackIntentUser: true}));
    });

    it('passes the stored rules and track intent to the bulk hold from a report', async () => {
        // Given stored workspace rules and a user who picked a track intent during onboarding, on the report's bulk hold page
        await Onyx.multiSet({...RULES, [ONYXKEYS.NVP_INTRO_SELECTED]: {choice: CONST.ONBOARDING_CHOICES.TRACK_PERSONAL}});
        renderPage(false, true);
        await waitForBatchedUpdatesWithAct();

        // When the user submits a reason
        await submitHoldReason('needs a receipt');

        // Then the stored rules and the track intent still reach the bulk hold
        expect(putTransactionsOnHold).toHaveBeenCalledWith(expect.objectContaining({rules: RULES, isTrackIntentUser: true}));
    });

    it('keeps the reason form from submitting offline when Select all is checked', async () => {
        // Given the hold reason page opened with "Select all" checked
        renderPage(true);
        await waitForBatchedUpdatesWithAct();

        // Then the form is disabled offline, since the backend would hold whatever matches once the device reconnects
        expect(mockEnabledWhenOffline).toBe(false);
    });

    it('lets the reason form submit offline when Select all is not checked', async () => {
        // Given the hold reason page opened with a manual selection
        renderPage(false);
        await waitForBatchedUpdatesWithAct();

        // Then the form still works offline, since each selected expense is updated optimistically
        expect(mockEnabledWhenOffline).toBe(true);
    });

    it('shares a single pre-indexed IOU action lookup across all selected expenses held from Search', async () => {
        mockSelectedTransactions = {
            tx1: {reportID: 'report1', transaction: createMock<Transaction>({transactionID: 'tx1', reportID: 'report1'})},
            tx2: {reportID: 'report1', transaction: createMock<Transaction>({transactionID: 'tx2', reportID: 'report1'})},
        };
        renderPage(false);
        await waitForBatchedUpdatesWithAct();

        await submitHoldReason('needs a receipt');

        expect(putOnHold).toHaveBeenCalledTimes(2);
        const firstLookup = jest.mocked(putOnHold).mock.calls.at(0)?.[0]?.getIOUAction;
        const secondLookup = jest.mocked(putOnHold).mock.calls.at(1)?.[0]?.getIOUAction;
        expect(typeof firstLookup).toBe('function');
        expect(secondLookup).toBe(firstLookup);
    });
});
