import {act, renderHook} from '@testing-library/react-native';

import type {SearchQueryJSON, SelectedReports} from '@components/Search/types';

import useBulkUnapproveAction from '@hooks/useBulkUnapproveAction';

import {unapproveExpenseReport} from '@libs/actions/IOU/ReportWorkflow';
import {queueBulkUnapproveReports, queueBulkUnapproveSelectedReports} from '@libs/actions/Search';
import type * as SearchActions from '@libs/actions/Search';
import type * as NetworkState from '@libs/NetworkState';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';

jest.mock('@libs/actions/IOU/ReportWorkflow', () => ({
    unapproveExpenseReport: jest.fn(),
}));

jest.mock('@libs/actions/Search', () => ({
    getReportActionsFromSearchSnapshot: jest.requireActual<typeof SearchActions>('@libs/actions/Search').getReportActionsFromSearchSnapshot,
    getReportFromSearchSnapshot: jest.requireActual<typeof SearchActions>('@libs/actions/Search').getReportFromSearchSnapshot,
    getPolicyFromSearchSnapshot: jest.requireActual<typeof SearchActions>('@libs/actions/Search').getPolicyFromSearchSnapshot,
    getSearchUnapproveOnyxData: jest.fn(() => ({})),
    queueBulkUnapproveReports: jest.fn(),
    queueBulkUnapproveSelectedReports: jest.fn(),
}));

let mockIsOffline = false;
jest.mock('@libs/NetworkState', () => ({
    ...jest.requireActual<typeof NetworkState>('@libs/NetworkState'),
    getIsOffline: () => mockIsOffline,
}));

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string) => key}),
}));

jest.mock('@hooks/useConfirmModal', () => ({
    __esModule: true,
    default: () => ({showConfirmModal: jest.fn()}),
}));

jest.mock('@hooks/usePermissions', () => ({
    __esModule: true,
    default: () => ({isBetaEnabled: () => false}),
}));

let mockDelegateAccountID: number | undefined;
jest.mock('@hooks/usePaymentContext', () => ({
    __esModule: true,
    default: () => ({delegateAccountID: mockDelegateAccountID}),
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: () => ({accountID: 1, email: 'test@example.com', login: 'test@example.com'}),
}));

jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListActions: () => ({getCurrencyDecimals: () => 2}),
}));

jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    useDelegateNoAccessState: () => ({isDelegateAccessRestricted: false}),
    useDelegateNoAccessActions: () => ({showDelegateNoAccessModal: jest.fn()}),
}));

jest.mock('@components/LockedAccountModalProvider', () => ({
    useLockedAccountState: () => ({isAccountLocked: false}),
    useLockedAccountActions: () => ({showLockedAccountModal: jest.fn()}),
}));

const mockClearSelectedTransactions = jest.fn();
jest.mock('@components/Search/SearchContext', () => ({
    useSearchSelectionActions: () => ({clearSelectedTransactions: mockClearSelectedTransactions}),
}));

const queryJSON: SearchQueryJSON = {
    inputQuery: 'type:expense-report',
    hash: 12345,
    recentSearchHash: 12345,
    similarSearchHash: 12345,
    flatFilters: [],
    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
    sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
    sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
    view: CONST.SEARCH.VIEW.TABLE,
    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, left: CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE, right: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT},
};

async function unapproveReports(reportTypes: Record<string, Report['type']>, areAllMatchingItemsSelected = false) {
    const reports = Object.entries(reportTypes).map(([reportID, type]) => createMock<Report>({reportID, type, policyID: 'policy1'}));
    const {result} = renderHook(() =>
        useBulkUnapproveAction({
            queryJSON,
            selectedReports: reports.map(({reportID}) => createMock<SelectedReports>({reportID, policyID: 'policy1'})),
            areAllMatchingItemsSelected,
            hasUnloadedMatchingReports: false,
            excludedTransactions: {},
            searchData: undefined,
            currentSearchKey: undefined,
            allReports: Object.fromEntries(reports.map((report) => [`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report])),
            allReportActions: {},
            policies: {},
        }),
    );
    await act(async () => {
        await result.current.unapproveSelectedReports();
    });
}

describe('useBulkUnapproveAction', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        jest.clearAllMocks();
        mockIsOffline = false;
        mockDelegateAccountID = undefined;
    });

    it('unapproves several selected reports in one request', async () => {
        // Given two selected reports

        // When the user unapproves them
        await unapproveReports({report1: CONST.REPORT.TYPE.EXPENSE, report2: CONST.REPORT.TYPE.EXPENSE});

        // Then one request carries both reports
        expect(queueBulkUnapproveSelectedReports).toHaveBeenCalledTimes(1);
        expect(queueBulkUnapproveSelectedReports).toHaveBeenCalledWith(['report1', 'report2']);
        expect(unapproveExpenseReport).not.toHaveBeenCalled();
        expect(mockClearSelectedTransactions).toHaveBeenCalledTimes(1);
    });

    it('unapproves a single selected report with its own request', async () => {
        // Given one selected report

        // When the user unapproves it
        await unapproveReports({report1: CONST.REPORT.TYPE.EXPENSE});

        // Then it changes right away, without the status modal of a bulk action
        expect(unapproveExpenseReport).toHaveBeenCalledTimes(1);
        expect(queueBulkUnapproveSelectedReports).not.toHaveBeenCalled();
    });

    it('unapproves each selected report with its own request while offline', async () => {
        // Given two selected reports and no connection
        mockIsOffline = true;

        // When the user unapproves them
        await unapproveReports({report1: CONST.REPORT.TYPE.EXPENSE, report2: CONST.REPORT.TYPE.EXPENSE});

        // Then each one changes right away, because the status modal can't finish until the user is back online
        expect(unapproveExpenseReport).toHaveBeenCalledTimes(2);
        expect(queueBulkUnapproveSelectedReports).not.toHaveBeenCalled();
    });

    it('unapproves each selected report with its own request when a bill is selected', async () => {
        // Given a selected report and a selected bill

        // When the user unapproves them
        await unapproveReports({report1: CONST.REPORT.TYPE.EXPENSE, bill1: CONST.REPORT.TYPE.BILL});

        // Then nothing is queued in bulk, because the backend would skip the bill
        expect(unapproveExpenseReport).toHaveBeenCalledTimes(2);
        expect(queueBulkUnapproveSelectedReports).not.toHaveBeenCalled();
    });

    it('unapproves each selected report with its own request when a copilot unapproves them', async () => {
        // Given two selected reports
        mockDelegateAccountID = 77;

        // When a copilot unapproves them
        await unapproveReports({report1: CONST.REPORT.TYPE.EXPENSE, report2: CONST.REPORT.TYPE.EXPENSE});

        // Then nothing is queued in bulk, because each report's history has to say that the copilot unapproved it
        expect(unapproveExpenseReport).toHaveBeenCalledTimes(2);
        expect(unapproveExpenseReport).toHaveBeenCalledWith(expect.objectContaining({delegateAccountID: 77}));
        expect(queueBulkUnapproveSelectedReports).not.toHaveBeenCalled();
    });

    it('sends the search instead of the loaded reports under Select all', async () => {
        // Given two loaded reports under Select all

        // When the user unapproves them
        await unapproveReports({report1: CONST.REPORT.TYPE.EXPENSE, report2: CONST.REPORT.TYPE.EXPENSE}, true);

        // Then the backend gets the search, because more reports can match than are loaded
        expect(queueBulkUnapproveReports).toHaveBeenCalledTimes(1);
        expect(queueBulkUnapproveSelectedReports).not.toHaveBeenCalled();
    });
});
