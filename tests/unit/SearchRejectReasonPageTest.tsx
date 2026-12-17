import {render} from '@testing-library/react-native';

import type * as OnyxListItemProvider from '@components/OnyxListItemProvider';
import type {SearchQueryJSON, SelectedReports, SelectedTransactionInfo} from '@components/Search/types';

import {queueBulkExpenseAction, rejectExpenseReportsOnSearch, rejectMoneyRequestsOnSearch} from '@libs/actions/Search';

import SearchRejectReasonPage from '@pages/Search/SearchRejectReasonPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {ReportNameValuePairs, Rule} from '@src/types/onyx';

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
const mockExpenseReportQueryJSON: SearchQueryJSON = {
    ...mockQueryJSON,
    inputQuery: 'type:expense-report status:all',
    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, left: 'type', right: 'expense-report'},
};
let mockCurrentQueryJSON = mockQueryJSON;
const RULES = {[`${ONYXKEYS.COLLECTION.RULE}1` as const]: createMock<Rule>({scope: CONST.RULES.SCOPE.POLICY, scopeID: 'policy1'})};
const REPORT_NAME_VALUE_PAIRS = {[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}report1` as const]: createMock<ReportNameValuePairs>({private_isArchived: '2026-01-01 00:00:00'})};
const mockClearSelectedTransactions = jest.fn();
let mockAreAllMatchingItemsSelected = false;
let mockSubmitRejectReason: ((values: {comment: string}) => void) | undefined;
let mockEnabledWhenOffline: boolean | undefined;
let mockFormTitle: string | undefined;
let mockFormDescription: string | undefined;
let mockSelectedTransactions: Record<string, Partial<SelectedTransactionInfo>> = {};
let mockExcludedTransactions: Record<string, Partial<SelectedTransactionInfo>> = {};
let mockSelectedReports: Array<Partial<SelectedReports>> = [];

jest.mock('@pages/iou/RejectReasonFormView', () => {
    function MockRejectReasonFormView({
        onSubmit,
        enabledWhenOffline,
        title,
        description,
    }: {
        onSubmit: (values: {comment: string}) => void;
        enabledWhenOffline?: boolean;
        title?: string;
        description?: string;
    }) {
        mockSubmitRejectReason = onSubmit;
        mockEnabledWhenOffline = enabledWhenOffline;
        mockFormTitle = title;
        mockFormDescription = description;
        return null;
    }
    return MockRejectReasonFormView;
});
jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => ({currentSearchHash: 12345, currentSearchQueryJSON: mockCurrentQueryJSON}),
    useSearchResultsContext: () => ({currentSearchResults: undefined}),
    useSearchSelectionActions: () => ({clearSelectedTransactions: mockClearSelectedTransactions}),
    useSearchSelectionContext: () => ({
        selectedTransactionIDs: [],
        selectedTransactions: mockSelectedTransactions,
        selectedReports: mockSelectedReports,
        excludedTransactions: mockExcludedTransactions,
        areAllMatchingItemsSelected: mockAreAllMatchingItemsSelected,
    }),
}));
jest.mock('@components/OnyxListItemProvider', () => ({
    ...jest.requireActual<typeof OnyxListItemProvider>('@components/OnyxListItemProvider'),
    useAllReportsTransactionsAndViolations: () => undefined,
}));
jest.mock('@libs/actions/Search', () => ({
    queueBulkExpenseAction: jest.fn(),
    rejectExpenseReportsOnSearch: jest.fn(),
    rejectMoneyRequestsOnSearch: jest.fn(),
}));
// Returns the key and the count, so a test can tell which copy the page picked and for how many items
jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string, params?: {count?: number}) => (params?.count === undefined ? key : `${key}:${params.count}`)}),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    dismissToSuperWideRHP: jest.fn(),
    goBack: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
}));

function renderPage(areAllMatchingItemsSelected: boolean) {
    mockAreAllMatchingItemsSelected = areAllMatchingItemsSelected;
    const route = {name: SCREENS.SEARCH.SEARCH_REJECT_REASON_RHP, key: 'reject', params: {}};
    // @ts-expect-error the page only reads route.name and route.params
    render(<SearchRejectReasonPage route={route} />);
}

describe('SearchRejectReasonPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockSubmitRejectReason = undefined;
        mockEnabledWhenOffline = undefined;
        mockFormTitle = undefined;
        mockFormDescription = undefined;
        mockCurrentQueryJSON = mockQueryJSON;
        mockSelectedTransactions = {tx1: {reportID: 'report1'}};
        mockExcludedTransactions = {tx2: {reportID: 'report1'}};
        mockSelectedReports = [];
        await Onyx.clear();
    });

    it('sends an expense checked again inside a group deselected after Select all with the bulk reject', async () => {
        // Given "Select all" with the Travel group deselected, then one of its expenses checked again
        const travelGroupKey = `${CONST.SEARCH.GROUP_PREFIX}travel`;
        mockSelectedTransactions = {
            tx1: {reportID: 'report1', isSelected: true, canReject: true},
            tx3: {reportID: 'report1', isSelected: true, canReject: true, groupKey: travelGroupKey},
        };
        mockExcludedTransactions = {[travelGroupKey]: {reportID: 'report1'}};
        renderPage(true);
        await waitForBatchedUpdatesWithAct();

        // When the user submits a reason
        mockSubmitRejectReason?.({comment: 'missing receipts'});
        await waitForBatchedUpdatesWithAct();

        // Then the expense checked again goes to the backend with the search, since the search leaves its group out
        const [, , rowsCheckedInExcludedGroups] = jest.mocked(queueBulkExpenseAction).mock.calls.at(0) ?? [];
        expect(Object.keys(rowsCheckedInExcludedGroups ?? {})).toEqual(['tx3']);
        expect(rejectMoneyRequestsOnSearch).not.toHaveBeenCalled();
    });

    it('hands the search to the backend when Select all is checked', async () => {
        // Given the reject reason page opened with "Select all" checked and one expense deselected
        renderPage(true);
        await waitForBatchedUpdatesWithAct();

        // When the user submits a reason
        mockSubmitRejectReason?.({comment: 'missing receipts'});
        await waitForBatchedUpdatesWithAct();

        // Then every matching expense is rejected by the backend, except the deselected one, and nothing is rejected from the app
        const [action, allMatchingQuery, , comment] = jest.mocked(queueBulkExpenseAction).mock.calls.at(0) ?? [];
        expect(action).toBe(CONST.SEARCH.BULK_ACTION_TYPES.REJECT);
        expect(allMatchingQuery?.excludedTransactionIDList).toEqual(['tx2']);
        expect(comment).toBe('missing receipts');
        expect(rejectMoneyRequestsOnSearch).not.toHaveBeenCalled();
        expect(mockClearSelectedTransactions).toHaveBeenCalled();
    });

    it('rejects the selected expenses from the app when Select all is not checked', async () => {
        // Given the reject reason page opened with a manual selection
        renderPage(false);
        await waitForBatchedUpdatesWithAct();

        // When the user submits a reason
        mockSubmitRejectReason?.({comment: 'missing receipts'});
        await waitForBatchedUpdatesWithAct();

        // Then the selected expenses are rejected directly and nothing is queued on the backend
        expect(rejectMoneyRequestsOnSearch).toHaveBeenCalledTimes(1);
        expect(queueBulkExpenseAction).not.toHaveBeenCalled();
    });

    it('passes the stored rules and report name value pairs to the reject when Select all is not checked', async () => {
        // Given stored workspace rules and report name value pairs that mark the chat as archived, since the reject reads both
        await Onyx.multiSet({...RULES, ...REPORT_NAME_VALUE_PAIRS});
        renderPage(false);
        await waitForBatchedUpdatesWithAct();

        // When the user submits a reason
        mockSubmitRejectReason?.({comment: 'missing receipts'});
        await waitForBatchedUpdatesWithAct();

        // Then the stored rules and report name value pairs still reach the reject
        expect(rejectMoneyRequestsOnSearch).toHaveBeenCalledWith(expect.objectContaining({rules: RULES, allReportNameValuePairs: expect.objectContaining(REPORT_NAME_VALUE_PAIRS)}));
    });

    it('keeps the reason form from submitting offline when Select all is checked', async () => {
        // Given the reject reason page opened with "Select all" checked
        renderPage(true);
        await waitForBatchedUpdatesWithAct();

        // Then the form is disabled offline, since the backend would reject whatever matches once the device reconnects
        expect(mockEnabledWhenOffline).toBe(false);
    });

    it('lets the reason form submit offline when Select all is not checked', async () => {
        // Given the reject reason page opened with a manual selection
        renderPage(false);
        await waitForBatchedUpdatesWithAct();

        // Then the form still works offline, since each selected expense is updated optimistically
        expect(mockEnabledWhenOffline).toBe(true);
    });

    it('rejects the selected reports with one reason on the Reports view', async () => {
        // Given the reject reason page opened from the Reports view with two selected reports
        mockCurrentQueryJSON = mockExpenseReportQueryJSON;
        mockSelectedTransactions = {tx1: {reportID: 'report1'}, tx2: {reportID: 'report2'}};
        mockExcludedTransactions = {};
        mockSelectedReports = [{reportID: 'report1'}, {reportID: 'report2'}];
        renderPage(false);
        await waitForBatchedUpdatesWithAct();

        // When the user submits a reason
        mockSubmitRejectReason?.({comment: 'missing receipts'});
        await waitForBatchedUpdatesWithAct();

        // Then both reports are rejected with that reason, and their expenses aren't rejected one by one
        const [params] = jest.mocked(rejectExpenseReportsOnSearch).mock.calls.at(0) ?? [];
        expect(params?.reportIDs).toEqual(['report1', 'report2']);
        expect(params?.comment).toBe('missing receipts');
        expect(rejectMoneyRequestsOnSearch).not.toHaveBeenCalled();
        expect(queueBulkExpenseAction).not.toHaveBeenCalled();
        expect(mockClearSelectedTransactions).toHaveBeenCalled();
    });

    it('passes the stored rules and track intent to the report reject on the Reports view', async () => {
        // Given stored workspace rules and a user who picked the track intent during onboarding, since rejecting reports reads both
        await Onyx.multiSet({...RULES, [ONYXKEYS.NVP_INTRO_SELECTED]: {choice: CONST.ONBOARDING_CHOICES.TRACK_PERSONAL}});
        mockCurrentQueryJSON = mockExpenseReportQueryJSON;
        mockSelectedReports = [{reportID: 'report1'}];
        renderPage(false);
        await waitForBatchedUpdatesWithAct();

        // When the user submits a reason
        mockSubmitRejectReason?.({comment: 'missing receipts'});
        await waitForBatchedUpdatesWithAct();

        // Then the stored rules and the track intent reach the report reject
        expect(rejectExpenseReportsOnSearch).toHaveBeenCalledWith(expect.objectContaining({rules: RULES, isTrackIntentUser: true}));
    });

    it('titles the page for the selected reports on the Reports view', async () => {
        // Given the user selected two reports on the Reports view
        mockCurrentQueryJSON = mockExpenseReportQueryJSON;
        mockSelectedReports = [{reportID: 'report1'}, {reportID: 'report2'}];

        // When the reject reason page opens
        renderPage(false);
        await waitForBatchedUpdatesWithAct();

        // Then the page asks for a reason to reject reports, not an expense, and counts them so the copy reads "Reject reports"
        expect(mockFormTitle).toBe('iou.rejectReport.title:2');
        expect(mockFormDescription).toBe('iou.rejectReport.description:2');
    });

    it('keeps the expense title on the Expenses view', async () => {
        // Given the user is on the Expenses view, which the default query in this file is

        // When the reject reason page opens
        renderPage(false);
        await waitForBatchedUpdatesWithAct();

        // Then the form keeps its default expense copy
        expect(mockFormTitle).toBeUndefined();
    });
});
