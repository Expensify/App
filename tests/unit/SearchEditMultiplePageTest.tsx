import {act, render} from '@testing-library/react-native';

import {ModalActions} from '@components/Modal/Global/ModalContext';
import type {SearchQueryJSON, SelectedTransactionInfo} from '@components/Search/types';

import {updateMultipleMoneyRequests} from '@libs/actions/IOU/BulkEdit';
import {queueBulkEditExpenses, queueBulkEditSelectedExpenses} from '@libs/actions/Search';

import type {EditMultipleExpensesFormProps} from '@pages/Search/SearchEditMultiple/EditMultipleExpensesForm';
import SearchEditMultiplePage from '@pages/Search/SearchEditMultiple/SearchEditMultiplePage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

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
const mockClearSelectedTransactions = jest.fn();
const mockShowConfirmModal = jest.fn();
let mockFormProps: EditMultipleExpensesFormProps | undefined;
let mockExcludedTransactions: Record<string, Partial<SelectedTransactionInfo>> = {};
let mockIsNetworkOffline = false;
let mockDelegateAccountID: number | undefined;

jest.mock('@pages/Search/SearchEditMultiple/EditMultipleExpensesForm', () => {
    function MockEditMultipleExpensesForm(props: EditMultipleExpensesFormProps) {
        mockFormProps = props;
        return null;
    }
    return MockEditMultipleExpensesForm;
});
jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => ({currentSearchHash: mockQueryJSON.hash, currentSearchKey: undefined, currentSearchQueryJSON: mockQueryJSON}),
    useSearchResultsContext: () => ({currentSearchResults: undefined}),
    useSearchSelectionActions: () => ({clearSelectedTransactions: mockClearSelectedTransactions}),
    useSearchSelectionContext: () => ({excludedTransactions: mockExcludedTransactions}),
}));
jest.mock('@libs/NetworkState', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/NetworkState'),
    getIsOffline: () => mockIsNetworkOffline,
}));
jest.mock('@hooks/useDelegateAccountID', () => () => mockDelegateAccountID);
jest.mock('@hooks/useConfirmModal', () => () => ({showConfirmModal: mockShowConfirmModal}));
jest.mock('@libs/actions/Search', () => ({
    queueBulkEditExpenses: jest.fn(),
    queueBulkEditSelectedExpenses: jest.fn(),
}));
jest.mock('@libs/actions/IOU/BulkEdit', () => ({
    updateMultipleMoneyRequests: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    dismissToPreviousRHP: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
}));

async function renderPage(areAllMatchingItemsSelected: boolean, selectedTransactionIDs = ['tx1']) {
    await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID}`, {
        transactionID: CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID,
        selectedTransactionIDs,
        areAllMatchingItemsSelected,
    });
    render(<SearchEditMultiplePage />);
    await waitForBatchedUpdatesWithAct();
}

async function save(changes: Parameters<EditMultipleExpensesFormProps['onSave']>[0]) {
    await act(async () => {
        await mockFormProps?.onSave(changes);
    });
}

describe('SearchEditMultiplePage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockFormProps = undefined;
        mockIsNetworkOffline = false;
        mockDelegateAccountID = undefined;
        mockExcludedTransactions = {tx2: {reportID: 'report1'}};
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});
        await Onyx.clear();
    });

    it('shows only the fields the backend can set on every matching expense under Select all', async () => {
        // Given the edit page opened from Select all
        await renderPage(true);

        // Then it shows the five fields the backend edits, and no loaded expense locks a field
        expect(mockFormProps?.fields).toEqual([
            CONST.EDIT_REQUEST_FIELD.MERCHANT,
            CONST.EDIT_REQUEST_FIELD.DESCRIPTION,
            CONST.EDIT_REQUEST_FIELD.CATEGORY,
            CONST.EDIT_REQUEST_FIELD.REIMBURSABLE,
            CONST.EDIT_REQUEST_FIELD.BILLABLE,
        ]);
        expect(mockFormProps?.transactionContexts).toEqual([]);
    });

    it('hands the search to the backend once the user confirms the edit under Select all', async () => {
        // Given the edit page opened from Select all, with one expense deselected
        await renderPage(true);

        // When the user saves a category and confirms
        await save({category: 'Travel'});

        // Then every matching expense but the deselected one is edited by the backend, and no expense is edited here
        const [allMatchingQuery, changes] = jest.mocked(queueBulkEditExpenses).mock.calls.at(0) ?? [];
        expect(allMatchingQuery?.excludedTransactionIDList).toEqual(['tx2']);
        expect(changes).toEqual({category: 'Travel'});
        expect(updateMultipleMoneyRequests).not.toHaveBeenCalled();
        expect(mockClearSelectedTransactions).toHaveBeenCalled();
    });

    it('edits nothing when the user cancels the confirmation under Select all', async () => {
        // Given the edit page opened from Select all, and a user who cancels the confirmation
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CLOSE});
        await renderPage(true);

        // When the user saves a category
        await save({category: 'Travel'});

        // Then nothing is queued, so the expenses keep their values
        expect(queueBulkEditExpenses).not.toHaveBeenCalled();
        expect(updateMultipleMoneyRequests).not.toHaveBeenCalled();
    });

    it('edits only the selected expenses when the page opened without Select all', async () => {
        // Given the edit page opened from a selection, for example inside a report, while Search keeps a Select all elsewhere
        await renderPage(false);

        // When the user saves a category
        await save({category: 'Travel'});

        // Then the selected expenses are edited here and the search isn't handed to the backend
        expect(mockFormProps?.fields).toBeUndefined();
        expect(updateMultipleMoneyRequests).toHaveBeenCalled();
        expect(queueBulkEditExpenses).not.toHaveBeenCalled();
    });

    it('edits several selected expenses in one request', async () => {
        // Given the edit page opened from two selected expenses
        await renderPage(false, ['tx1', 'tx2']);

        // When the user saves a category and a description
        await save({category: 'Travel', comment: 'Client visit'});

        // Then one request covers both expenses, and the selection is cleared
        expect(queueBulkEditSelectedExpenses).toHaveBeenCalledTimes(1);
        expect(queueBulkEditSelectedExpenses).toHaveBeenCalledWith(['tx1', 'tx2'], {category: 'Travel', comment: 'Client visit'});
        expect(updateMultipleMoneyRequests).not.toHaveBeenCalled();
        expect(mockClearSelectedTransactions).toHaveBeenCalled();
    });

    it.each([
        {reason: 'the backend job cannot set one of the fields', changes: {category: 'Travel', created: '2026-01-01'}, offline: false, delegateAccountID: undefined},
        {reason: 'the user is offline', changes: {category: 'Travel'}, offline: true, delegateAccountID: undefined},
        {reason: 'a copilot edits them', changes: {category: 'Travel'}, offline: false, delegateAccountID: 2},
    ])('edits each selected expense on its own when $reason', async ({changes, offline, delegateAccountID}) => {
        // Given the edit page opened from two selected expenses
        mockIsNetworkOffline = offline;
        mockDelegateAccountID = delegateAccountID;
        await renderPage(false, ['tx1', 'tx2']);

        // When the user saves
        await save(changes);

        // Then each expense gets its own edit
        expect(updateMultipleMoneyRequests).toHaveBeenCalledWith(expect.objectContaining({transactionIDs: ['tx1', 'tx2'], changes}));
        expect(queueBulkEditSelectedExpenses).not.toHaveBeenCalled();
    });
});
