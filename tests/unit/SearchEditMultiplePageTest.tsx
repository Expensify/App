import {act, render} from '@testing-library/react-native';

import {ModalActions} from '@components/Modal/Global/ModalContext';
import type {SearchQueryJSON, SelectedTransactionInfo} from '@components/Search/types';

import {updateMultipleMoneyRequests} from '@libs/actions/IOU/BulkEdit';
import {queueBulkEditExpenses} from '@libs/actions/Search';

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
jest.mock('@hooks/useConfirmModal', () => () => ({showConfirmModal: mockShowConfirmModal}));
jest.mock('@libs/actions/Search', () => ({
    queueBulkEditExpenses: jest.fn(),
}));
jest.mock('@libs/actions/IOU/BulkEdit', () => ({
    updateMultipleMoneyRequests: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    dismissToPreviousRHP: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
}));

async function renderPage(areAllMatchingItemsSelected: boolean) {
    await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID}`, {
        transactionID: CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID,
        selectedTransactionIDs: ['tx1'],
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
});
