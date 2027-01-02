import {act, renderHook, waitFor} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type {SelectedTransactions} from '@components/Search/types';

import useSelectedTransactionsActions from '@hooks/useSelectedTransactionsActions';

import {unholdRequest} from '@libs/actions/IOU/Hold';
import {setupMergeTransactionDataAndNavigate} from '@libs/actions/MergeTransaction';
import {exportReportToCSV} from '@libs/actions/Report';
import {queueBulkUnholdSelectedExpenses} from '@libs/actions/Search';
import initSplitExpense from '@libs/actions/SplitExpenses';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type * as NetworkState from '@libs/NetworkState';
// eslint-disable-next-line no-restricted-imports -- Namespace import is required to spy on ReportUtils without replacing the production module.
import * as ReportUtils from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {ReportAction, Session} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import createRandomReportAction from '../../utils/collections/reportActions';
import {createRandomReport} from '../../utils/collections/reports';
import createRandomTransaction from '../../utils/collections/transaction';

// Mock dependencies
jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    removeReportScreen: jest.fn(),
    getActiveRoute: jest.fn(() => '/test'),
    navigationRef: {getCurrentRoute: jest.fn(() => undefined)},
}));

jest.mock('@libs/actions/Search', () => ({
    // Mirror the real getExportTemplates: templates are returned pre-grouped, and the basic export (CSV download) template
    // is only included in the default group when includeBasicExport is true
    getExportTemplates: jest.fn(
        (
            _integrations: unknown,
            _layouts: unknown,
            translate: (key: string) => string,
            _localeCompare: unknown,
            _policy: unknown,
            _includeReportLevelExport: unknown,
            includeBasicExport = false,
        ) => ({
            customTemplates: [],
            defaultTemplates: includeBasicExport
                ? [
                      {
                          templateName: 'downloadCSV',
                          name: translate('export.basicExport'),
                          type: 'integrations',
                          description: '',
                      },
                  ]
                : [],
        }),
    ),
    queueBulkUnholdSelectedExpenses: jest.fn(),
}));

jest.mock('@libs/actions/SplitExpenses.ts', () => ({
    __esModule: true,
    default: jest.fn(),
}));

jest.mock('@libs/actions/IOU/Hold', () => ({
    unholdRequest: jest.fn(),
}));

jest.mock('@libs/actions/MergeTransaction', () => ({
    setupMergeTransactionDataAndNavigate: jest.fn(),
}));

jest.mock('@libs/actions/Report', () => ({
    exportReportToCSV: jest.fn(),
    getCurrentUserEmail: jest.fn(() => 'test@example.com'),
}));

const mockTranslate = jest.fn((key: string) => key);
const mockLocalCompare = jest.fn((a: string, b: string) => a && b);

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({
        translate: mockTranslate,
        localeCompare: mockLocalCompare,
    }),
}));

const mockGetCurrencyDecimals = jest.fn(() => 2);

jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListActions: () => ({
        getCurrencyDecimals: mockGetCurrencyDecimals,
    }),
}));

const mockClearSelectedTransactions = jest.fn();
const mockSelectedTransactionIDs: string[] = [];
const mockSelectedTransactions: SelectedTransactions = {};
const mockCurrentSearchHash = 12345;

jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => ({currentSearchHash: mockCurrentSearchHash}),
    useSearchResultsContext: () => ({currentSearchResults: undefined}),
    useSearchSelectionContext: () => ({
        selectedTransactionIDs: mockSelectedTransactionIDs,
        selectedTransactions: mockSelectedTransactions,
    }),
    useSearchSelectionActions: () => ({
        clearSelectedTransactions: mockClearSelectedTransactions,
    }),
}));

const mockDuplicateTransactions: string[] = [];
const mockDuplicateTransactionViolations: string[] = [];

jest.mock('@hooks/useDuplicateTransactionsAndViolations', () => ({
    __esModule: true,
    default: () => ({
        duplicateTransactions: mockDuplicateTransactions,
        duplicateTransactionViolations: mockDuplicateTransactionViolations,
    }),
}));

const mockIsReportArchived = false;

jest.mock('@hooks/useReportIsArchived', () => ({
    __esModule: true,
    default: () => mockIsReportArchived,
}));

const mockDisabledBetas: string[] = [];
jest.mock('@hooks/usePermissions', () => ({
    __esModule: true,
    default: () => ({
        isBetaEnabled: (beta: string) => !mockDisabledBetas.includes(beta),
        isBetaEnabledOrUnknown: (beta: string) => !mockDisabledBetas.includes(beta),
    }),
}));

const createDeletedResult = (deletedTransactionThreadReportIDs: string[]) => ({
    action: 'deleted' as const,
    deletedTransactionThreadReportIDs,
});
type MockDeleteTransactionsResult = ReturnType<typeof createDeletedResult> | {action: 'redirected'};
const mockDeleteTransactions = jest.fn<MockDeleteTransactionsResult, []>(() => createDeletedResult([]));
const mockShouldOpenSplitExpenseEditFlowOnDelete = jest.fn(() => false);

jest.mock('@hooks/useDeleteTransactions', () => ({
    __esModule: true,
    default: () => ({
        deleteTransactions: mockDeleteTransactions,
        shouldOpenSplitExpenseEditFlowOnDelete: mockShouldOpenSplitExpenseEditFlowOnDelete,
    }),
}));

let mockIsOffline = false;

jest.mock('@hooks/useNetworkWithOfflineStatus', () => ({
    __esModule: true,
    default: jest.fn(() => ({
        isOffline: mockIsOffline,
    })),
}));
jest.mock('@libs/NetworkState', () => ({
    ...jest.requireActual<typeof NetworkState>('@libs/NetworkState'),
    getIsOffline: () => mockIsOffline,
}));
const CURRENT_USER_ACCOUNT_ID = 1;
const CURRENT_USER_LOGIN = 'test@example.com';
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: jest.fn(() => ({
        login: CURRENT_USER_LOGIN,
        accountID: CURRENT_USER_ACCOUNT_ID,
    })),
}));

const {HOLD, UNHOLD, MOVE} = CONST.REPORT.SELECTED_TRANSACTIONS_BULK_ACTION_TYPES;

const renderHookWithProvider: typeof renderHook = (callback, options) => renderHook(callback, {...options, wrapper: OnyxListItemProvider});

describe('useSelectedTransactionsActions', () => {
    const mockBeginExportWithTemplate = jest.fn();
    const mockOnExportFailed = jest.fn();
    const mockOnExportOffline = jest.fn();

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        mockSelectedTransactionIDs.length = 0;
        mockDisabledBetas.length = 0;
        for (const key of Object.keys(mockSelectedTransactions)) {
            delete mockSelectedTransactions[key];
        }
        mockIsOffline = false;
        mockShouldOpenSplitExpenseEditFlowOnDelete.mockReturnValue(false);
    });

    afterEach(async () => {
        jest.restoreAllMocks();
        await Onyx.clear();
    });

    it('should return empty options when no transactions are selected', () => {
        const report = createRandomReport(1, undefined);
        const reportActions: ReportAction[] = [];

        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions,
                allTransactionsLength: 0,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        expect(result.current.options).toEqual([]);
        expect(result.current.isDeleteModalVisible).toBe(false);
    });

    it('should return export option when transactions are selected', async () => {
        const transactionID = '123';
        const report = createRandomReport(1, undefined);
        const reportActions: ReportAction[] = [];
        const transaction = createRandomTransaction(1);
        transaction.transactionID = transactionID;

        mockSelectedTransactionIDs.push(transactionID);

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);

        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions,
                allTransactionsLength: 1,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        await waitFor(() => {
            expect(result.current.options.length).toBeGreaterThan(0);
        });

        const exportOption = result.current.options.find((option) => option.value === CONST.REPORT.SECONDARY_ACTIONS.EXPORT);
        expect(exportOption).toBeDefined();
        expect(exportOption?.text).toBe('common.export');
    });

    it('should show edit multiple option when multiple transactions are editable', async () => {
        const transactionID1 = '123';
        const transactionID2 = '456';
        const report = createRandomReport(1, undefined);
        const reportActions: ReportAction[] = [];
        const transaction1 = createRandomTransaction(1);
        transaction1.transactionID = transactionID1;
        transaction1.amount = 1000;
        const transaction2 = createRandomTransaction(2);
        transaction2.transactionID = transactionID2;
        transaction2.amount = 2000;

        mockSelectedTransactionIDs.push(transactionID1, transactionID2);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID1}`, transaction1);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID2}`, transaction2);
        });

        jest.spyOn(require('@libs/ReportUtils'), 'canEditMultipleTransactions').mockReturnValue(true);

        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions,
                allTransactionsLength: 2,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        await waitFor(() => {
            expect(result.current.options.length).toBeGreaterThan(0);
        });

        const editOption = result.current.options.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.EDIT);
        expect(editOption).toBeDefined();

        editOption?.onSelected?.();

        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_EDIT_MULTIPLE_TRANSACTIONS_RHP);
    });

    it('should not check whether the selected expenses can be edited together when the bulk edit beta is disabled', async () => {
        // Given two selected expenses for a user without the bulk edit beta, who can never see the Edit multiple option
        const transactionID1 = '123';
        const transactionID2 = '456';
        const report = createRandomReport(1, undefined);
        const reportActions: ReportAction[] = [];
        const transaction1 = createRandomTransaction(1);
        transaction1.transactionID = transactionID1;
        const transaction2 = createRandomTransaction(2);
        transaction2.transactionID = transactionID2;

        mockSelectedTransactionIDs.push(transactionID1, transactionID2);
        mockDisabledBetas.push(CONST.BETAS.BULK_EDIT);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID1}`, transaction1);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID2}`, transaction2);
        });

        const canEditMultipleTransactionsSpy = jest.spyOn(require('@libs/ReportUtils'), 'canEditMultipleTransactions');

        // When the actions for the selection are built
        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions,
                allTransactionsLength: 2,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        await waitFor(() => {
            expect(result.current.options.length).toBeGreaterThan(0);
        });

        // Then the per expense edit checks are skipped, because their result could not change which options are shown
        expect(canEditMultipleTransactionsSpy).not.toHaveBeenCalled();
        expect(result.current.options.find((option) => option.value === CONST.SEARCH.BULK_ACTION_TYPES.EDIT)).toBeUndefined();
    });

    it('should handle basic export when online', async () => {
        const transactionID = '123';
        const report = createRandomReport(1, undefined);
        report.reportID = 'report123';
        const reportActions: ReportAction[] = [];
        const transaction = createRandomTransaction(1);
        transaction.transactionID = transactionID;

        mockSelectedTransactionIDs.push(transactionID);

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);

        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions,
                allTransactionsLength: 1,
                beginExportWithTemplate: mockBeginExportWithTemplate,
                onExportFailed: mockOnExportFailed,
            }),
        );

        await waitFor(() => {
            expect(result.current.options.length).toBeGreaterThan(0);
        });

        const exportOption = result.current.options.find((option) => option.value === CONST.REPORT.SECONDARY_ACTIONS.EXPORT);
        expect(exportOption).toBeDefined();
        expect(exportOption?.subMenuItems).toBeDefined();

        const basicExportOption = exportOption?.subMenuItems?.find((item) => item.text === 'export.basicExport');
        expect(basicExportOption).toBeDefined();

        basicExportOption?.onSelected?.();

        expect(exportReportToCSV).toHaveBeenCalledTimes(1);
        const mockExportReportToCSV = jest.mocked(exportReportToCSV);
        const exportCall = mockExportReportToCSV.mock.calls.at(0);
        expect(exportCall).toBeDefined();
        if (!exportCall) {
            throw new Error('exportReportToCSV was not called');
        }
        expect(exportCall[0]).toEqual({
            reportID: report.reportID,
            transactionIDList: [transactionID],
        });

        const onDownloadFailed = exportCall[1];
        expect(typeof onDownloadFailed).toBe('function');
        onDownloadFailed();
        expect(mockOnExportFailed).toHaveBeenCalledTimes(1);

        expect(mockClearSelectedTransactions).toHaveBeenCalledWith(true);
    });

    it('should handle export offline callback when offline', async () => {
        const transactionID = '123';
        const report = createRandomReport(1, undefined);
        report.reportID = 'report123';
        const reportActions: ReportAction[] = [];
        const transaction = createRandomTransaction(1);
        transaction.transactionID = transactionID;

        mockSelectedTransactionIDs.push(transactionID);

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);

        // Mock offline status by changing the mock variable
        mockIsOffline = true;

        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions,
                allTransactionsLength: 1,
                beginExportWithTemplate: mockBeginExportWithTemplate,
                onExportOffline: mockOnExportOffline,
            }),
        );

        await waitFor(() => {
            expect(result.current.options.length).toBeGreaterThan(0);
        });

        const exportOption = result.current.options.find((option) => option.value === CONST.REPORT.SECONDARY_ACTIONS.EXPORT);
        const basicExportOption = exportOption?.subMenuItems?.find((item) => item.text === 'export.basicExport');
        basicExportOption?.onSelected?.();

        expect(mockOnExportOffline).toHaveBeenCalled();
        expect(exportReportToCSV).not.toHaveBeenCalled();
    });

    it('should show delete option when transactions can be deleted', async () => {
        const transactionID = '123';
        const report = createRandomReport(1, undefined);
        const session: Session = {accountID: 1};
        const reportActions: ReportAction[] = [
            {
                ...createRandomReportAction(1),
                reportActionID: 'action1',
                actorAccountID: 1,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportID: 'iou123',
                originalMessage: {
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    transactionID,
                },
            },
        ];
        const transaction = createRandomTransaction(1);
        transaction.transactionID = transactionID;
        transaction.reportID = report.reportID;

        mockSelectedTransactionIDs.push(transactionID);

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);

        jest.spyOn(require('@libs/ReportUtils'), 'canDeleteCardTransaction').mockReturnValue(true);
        jest.spyOn(require('@libs/ReportUtils'), 'canDeleteTransaction').mockReturnValue(true);
        jest.spyOn(require('@libs/ReportActionsUtils'), 'isDeletedAction').mockReturnValue(false);
        jest.spyOn(require('@libs/ReportActionsUtils'), 'getIOUActionForTransactionID').mockReturnValue(reportActions.at(0) as OnyxEntry<ReportAction>);

        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions,
                allTransactionsLength: 1,
                session,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        await waitFor(() => {
            expect(result.current.options.length).toBeGreaterThan(0);
        });

        const deleteOption = result.current.options.find((option) => option.value === CONST.REPORT.SECONDARY_ACTIONS.DELETE);
        expect(deleteOption).toBeDefined();
        expect(deleteOption?.text).toBe('common.delete');
    });

    it('should handle delete transactions', async () => {
        const transactionID = '123';
        const report = createRandomReport(1, undefined);
        const reportActions: ReportAction[] = [];
        const transaction = createRandomTransaction(1);
        transaction.transactionID = transactionID;

        mockSelectedTransactionIDs.push(transactionID);
        mockDeleteTransactions.mockReturnValue(createDeletedResult(['report1', 'report2']));

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);

        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions,
                allTransactionsLength: 1,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        act(() => {
            result.current.handleDeleteTransactions();
        });

        expect(mockDeleteTransactions).toHaveBeenCalledWith([transactionID], mockDuplicateTransactions, mockDuplicateTransactionViolations, undefined);
        expect(mockClearSelectedTransactions).toHaveBeenCalledWith(true);
        expect(Navigation.removeReportScreen).toHaveBeenCalledWith(new Set(['report1', 'report2']));
        expect(result.current.isDeleteModalVisible).toBe(false);
    });

    it('should show edit split action and delete transactions when deleting redirects to split edit', async () => {
        const transactionID = '123';
        const report = createRandomReport(1, undefined);
        const session: Session = {accountID: 1};
        const reportActions: ReportAction[] = [
            {
                ...createRandomReportAction(1),
                reportActionID: 'action1',
                actorAccountID: 1,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportID: 'iou123',
                originalMessage: {
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    transactionID,
                },
            },
        ];
        const transaction = createRandomTransaction(1);
        transaction.transactionID = transactionID;
        transaction.reportID = report.reportID;

        mockSelectedTransactionIDs.push(transactionID);
        mockShouldOpenSplitExpenseEditFlowOnDelete.mockReturnValue(true);
        mockDeleteTransactions.mockReturnValue({action: 'redirected'});

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);

        jest.spyOn(require('@libs/ReportUtils'), 'canDeleteCardTransaction').mockReturnValue(true);
        jest.spyOn(require('@libs/ReportUtils'), 'canDeleteTransaction').mockReturnValue(true);
        jest.spyOn(require('@libs/ReportActionsUtils'), 'isDeletedAction').mockReturnValue(false);
        jest.spyOn(require('@libs/ReportActionsUtils'), 'getIOUActionForTransactionID').mockReturnValue(reportActions.at(0) as OnyxEntry<ReportAction>);

        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions,
                allTransactionsLength: 1,
                session,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        await waitFor(() => {
            expect(result.current.options.length).toBeGreaterThan(0);
        });

        const deleteOption = result.current.options.find((option) => option.value === CONST.REPORT.SECONDARY_ACTIONS.DELETE);
        expect(deleteOption).toBeDefined();
        expect(deleteOption?.text).toBe('iou.editSplits');

        const clearSelectedTransactionsCallsBeforeSelection = mockClearSelectedTransactions.mock.calls.length;
        deleteOption?.onSelected?.();

        expect(mockDeleteTransactions).toHaveBeenCalledWith([transactionID], mockDuplicateTransactions, mockDuplicateTransactionViolations, undefined);
        expect(mockClearSelectedTransactions.mock.calls.length).toBe(clearSelectedTransactionsCallsBeforeSelection);
    });

    it('should pass currentSearchHash to delete transactions when on search', async () => {
        const transactionID = '123';
        const report = createRandomReport(1, undefined);
        const reportActions: ReportAction[] = [];
        const transaction = createRandomTransaction(1);
        transaction.transactionID = transactionID;

        mockSelectedTransactionIDs.push(transactionID);
        mockDeleteTransactions.mockReturnValue(createDeletedResult(['report1']));

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);

        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions,
                allTransactionsLength: 1,
                beginExportWithTemplate: mockBeginExportWithTemplate,
                isOnSearch: true,
            }),
        );

        act(() => {
            result.current.handleDeleteTransactions();
        });

        expect(mockDeleteTransactions).toHaveBeenCalledWith([transactionID], mockDuplicateTransactions, mockDuplicateTransactionViolations, mockCurrentSearchHash);
        expect(mockClearSelectedTransactions).toHaveBeenCalledWith(true);
        expect(Navigation.removeReportScreen).toHaveBeenCalledWith(new Set(['report1']));
    });

    it('should show and hide delete modal', async () => {
        const report = createRandomReport(1, undefined);
        const reportActions: ReportAction[] = [];

        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions,
                allTransactionsLength: 0,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        expect(result.current.isDeleteModalVisible).toBe(false);

        result.current.showDeleteModal();
        await waitFor(() => {
            expect(result.current.isDeleteModalVisible).toBe(true);
        });

        result.current.hideDeleteModal();
        await waitFor(() => {
            expect(result.current.isDeleteModalVisible).toBe(false);
        });
    });

    it('should show hold option for money request report', async () => {
        const transactionID = '123';
        const report = createRandomReport(1, undefined);
        report.type = CONST.REPORT.TYPE.EXPENSE;
        const reportActions: ReportAction[] = [
            {
                ...createRandomReportAction(1),
                reportActionID: 'action1',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportID: 'iou123',
                originalMessage: {
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    transactionID,
                },
            },
        ];
        const transaction = createRandomTransaction(1);
        transaction.transactionID = transactionID;

        mockSelectedTransactionIDs.push(transactionID);

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);

        jest.spyOn(require('@libs/ReportUtils'), 'isMoneyRequestReport').mockReturnValue(true);
        jest.spyOn(require('@libs/ReportUtils'), 'canHoldUnholdReportAction').mockReturnValue({
            canHoldRequest: true,
            canUnholdRequest: false,
        });

        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions,
                allTransactionsLength: 1,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        await waitFor(() => {
            expect(result.current.options.length).toBeGreaterThan(0);
        });

        const holdOption = result.current.options.find((option) => option.value === 'hold');
        expect(holdOption).toBeDefined();
        expect(holdOption?.text).toBe('iou.hold');
    });

    it('should handle hold navigation', async () => {
        const transactionID = '123';
        const report = createRandomReport(1, undefined);
        report.reportID = 'report123';
        report.type = CONST.REPORT.TYPE.EXPENSE;
        const reportActions: ReportAction[] = [
            {
                ...createRandomReportAction(1),
                reportActionID: 'action1',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportID: 'iou123',
                originalMessage: {
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    transactionID,
                },
            },
        ];
        const transaction = createRandomTransaction(1);
        transaction.transactionID = transactionID;

        mockSelectedTransactionIDs.push(transactionID);

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);

        jest.spyOn(require('@libs/ReportUtils'), 'isMoneyRequestReport').mockReturnValue(true);
        jest.spyOn(require('@libs/ReportUtils'), 'canHoldUnholdReportAction').mockReturnValue({
            canHoldRequest: true,
            canUnholdRequest: false,
        });

        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions,
                allTransactionsLength: 1,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        await waitFor(() => {
            expect(result.current.options.length).toBeGreaterThan(0);
        });

        const holdOption = result.current.options.find((option) => option.value === 'hold');
        holdOption?.onSelected?.();

        expect(Navigation.navigate).toHaveBeenCalledWith(createDynamicRoute(DYNAMIC_ROUTES.HOLD_TRANSACTIONS.path));
    });

    it('should show unhold option and handle unhold action', async () => {
        const transactionID = '123';
        const report = createRandomReport(1, undefined);
        report.type = CONST.REPORT.TYPE.EXPENSE;
        const reportActions: ReportAction[] = [
            {
                ...createRandomReportAction(1),
                reportActionID: 'action1',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                childReportID: 'child123',
                reportID: 'iou123',
                originalMessage: {
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    transactionID,
                },
            },
        ];
        const transaction = createRandomTransaction(1);
        transaction.transactionID = transactionID;

        mockSelectedTransactionIDs.push(transactionID);

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);

        jest.spyOn(require('@libs/ReportUtils'), 'isMoneyRequestReport').mockReturnValue(true);
        jest.spyOn(require('@libs/ReportUtils'), 'canHoldUnholdReportAction').mockReturnValue({
            canHoldRequest: false,
            canUnholdRequest: true,
        });
        jest.spyOn(require('@libs/ReportActionsUtils'), 'getIOUActionForTransactionID').mockReturnValue(reportActions.at(0) as OnyxEntry<ReportAction>);

        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions,
                allTransactionsLength: 1,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        await waitFor(() => {
            expect(result.current.options.length).toBeGreaterThan(0);
        });

        const unholdOption = result.current.options.find((option) => option.value === 'unhold');
        expect(unholdOption).toBeDefined();
        expect(unholdOption?.text).toBe('iou.unhold');

        unholdOption?.onSelected?.();

        expect(unholdRequest).toHaveBeenCalledWith({
            transactionID,
            transaction,
            reportID: 'child123',
            policy: undefined,
            isOffline: false,
            currentUserLogin: CURRENT_USER_LOGIN,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            transactionViolations: undefined,
            isTrackIntentUser: false,
            delegateAccountID: undefined,
            rules: {},
        });
        expect(mockClearSelectedTransactions).toHaveBeenCalledWith(true);
    });

    it('should pass isOffline=true to unholdRequest when offline', async () => {
        const transactionID = '123';
        const report = createRandomReport(1, undefined);
        report.type = CONST.REPORT.TYPE.EXPENSE;
        const reportActions: ReportAction[] = [
            {
                ...createRandomReportAction(1),
                reportActionID: 'action1',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                childReportID: 'child123',
                reportID: 'iou123',
                originalMessage: {
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    transactionID,
                },
            },
        ];
        const transaction = createRandomTransaction(1);
        transaction.transactionID = transactionID;

        mockSelectedTransactionIDs.push(transactionID);
        mockIsOffline = true;

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);

        jest.spyOn(require('@libs/ReportUtils'), 'isMoneyRequestReport').mockReturnValue(true);
        jest.spyOn(require('@libs/ReportUtils'), 'canHoldUnholdReportAction').mockReturnValue({
            canHoldRequest: false,
            canUnholdRequest: true,
        });
        jest.spyOn(require('@libs/ReportActionsUtils'), 'getIOUActionForTransactionID').mockReturnValue(reportActions.at(0) as OnyxEntry<ReportAction>);

        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions,
                allTransactionsLength: 1,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        await waitFor(() => {
            expect(result.current.options.length).toBeGreaterThan(0);
        });

        const unholdOption = result.current.options.find((option) => option.value === 'unhold');
        expect(unholdOption).toBeDefined();

        unholdOption?.onSelected?.();

        expect(unholdRequest).toHaveBeenCalledWith({
            transactionID,
            transaction,
            reportID: 'child123',
            policy: undefined,
            isOffline: true,
            currentUserLogin: CURRENT_USER_LOGIN,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            transactionViolations: undefined,
            isTrackIntentUser: false,
            delegateAccountID: undefined,
            rules: {},
        });
        expect(mockClearSelectedTransactions).toHaveBeenCalledWith(true);
    });

    it('starts each unhold from the totals the previous unhold on the same report returned', async () => {
        // Given the user is offline with two held expenses on one report, since the hook reads the report once and then removes the hold from both in one loop
        mockIsOffline = true;
        const report = {...createRandomReport(1, undefined), type: CONST.REPORT.TYPE.EXPENSE, unheldTotal: 0, unheldReimbursableTotal: 0};
        const reportActions: ReportAction[] = [
            {
                ...createRandomReportAction(1),
                reportActionID: 'action1',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                childReportID: 'child123',
                reportID: report.reportID,
                originalMessage: {
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    transactionID: '123',
                },
            },
        ];
        const firstTransaction = {...createRandomTransaction(1), transactionID: '123', reportID: report.reportID};
        const secondTransaction = {...createRandomTransaction(2), transactionID: '456', reportID: report.reportID};
        mockSelectedTransactionIDs.push(firstTransaction.transactionID, secondTransaction.transactionID);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${firstTransaction.transactionID}`, firstTransaction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${secondTransaction.transactionID}`, secondTransaction);
        const reportAfterFirstUnhold = {...report, unheldTotal: -1400, unheldReimbursableTotal: -1400};
        jest.mocked(unholdRequest).mockReturnValueOnce(reportAfterFirstUnhold);

        jest.spyOn(require('@libs/ReportUtils'), 'isMoneyRequestReport').mockReturnValue(true);
        jest.spyOn(require('@libs/ReportUtils'), 'canHoldUnholdReportAction').mockReturnValue({
            canHoldRequest: false,
            canUnholdRequest: true,
        });
        jest.spyOn(require('@libs/ReportActionsUtils'), 'getIOUActionForTransactionID').mockReturnValue(reportActions.at(0));

        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions,
                allTransactionsLength: 2,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        await waitFor(() => {
            expect(result.current.options.find((option) => option.value === UNHOLD)).toBeDefined();
        });

        // When the user removes the hold from both
        result.current.options.find((option) => option.value === UNHOLD)?.onSelected?.();

        // Then the second unhold gets the totals the first one returned, not the report read before the loop
        expect(unholdRequest).toHaveBeenNthCalledWith(1, expect.objectContaining({transactionID: '123', transactionReport: expect.objectContaining({unheldTotal: 0})}));
        expect(unholdRequest).toHaveBeenNthCalledWith(2, expect.objectContaining({transactionID: '456', transactionReport: reportAfterFirstUnhold}));
    });

    it('removes the hold from several selected expenses in one request', async () => {
        // Given two held expenses selected on one report
        const report = {...createRandomReport(1, undefined), type: CONST.REPORT.TYPE.EXPENSE};
        const reportActions: ReportAction[] = [
            {
                ...createRandomReportAction(1),
                reportActionID: 'action1',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                childReportID: 'child123',
                reportID: report.reportID,
                originalMessage: {
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    transactionID: '123',
                },
            },
        ];
        const firstTransaction = {...createRandomTransaction(1), transactionID: '123', reportID: report.reportID};
        const secondTransaction = {...createRandomTransaction(2), transactionID: '456', reportID: report.reportID};
        mockSelectedTransactionIDs.push(firstTransaction.transactionID, secondTransaction.transactionID);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${firstTransaction.transactionID}`, firstTransaction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${secondTransaction.transactionID}`, secondTransaction);

        jest.spyOn(require('@libs/ReportUtils'), 'isMoneyRequestReport').mockReturnValue(true);
        jest.spyOn(require('@libs/ReportUtils'), 'canHoldUnholdReportAction').mockReturnValue({
            canHoldRequest: false,
            canUnholdRequest: true,
        });
        jest.spyOn(require('@libs/ReportActionsUtils'), 'getIOUActionForTransactionID').mockReturnValue(reportActions.at(0));

        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions,
                allTransactionsLength: 2,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        await waitFor(() => {
            expect(result.current.options.find((option) => option.value === UNHOLD)).toBeDefined();
        });

        // When the user removes the hold from both
        result.current.options.find((option) => option.value === UNHOLD)?.onSelected?.();

        // Then one request carries both expenses
        expect(queueBulkUnholdSelectedExpenses).toHaveBeenCalledTimes(1);
        expect(queueBulkUnholdSelectedExpenses).toHaveBeenCalledWith(['123', '456'], [report.reportID]);
        expect(unholdRequest).not.toHaveBeenCalled();
        expect(mockClearSelectedTransactions).toHaveBeenCalledWith(true);
    });

    it('removes the hold from each expense with its own request when a copilot does it', async () => {
        // Given a copilot who isn't in the personal details yet, with two held expenses selected on one report
        await Onyx.merge(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: 'copilot@example.com'}});
        const report = {...createRandomReport(1, undefined), type: CONST.REPORT.TYPE.EXPENSE};
        const reportActions: ReportAction[] = [
            {
                ...createRandomReportAction(1),
                reportActionID: 'action1',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                childReportID: 'child123',
                reportID: report.reportID,
                originalMessage: {
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    transactionID: '123',
                },
            },
        ];
        const firstTransaction = {...createRandomTransaction(1), transactionID: '123', reportID: report.reportID};
        const secondTransaction = {...createRandomTransaction(2), transactionID: '456', reportID: report.reportID};
        mockSelectedTransactionIDs.push(firstTransaction.transactionID, secondTransaction.transactionID);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${firstTransaction.transactionID}`, firstTransaction);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${secondTransaction.transactionID}`, secondTransaction);

        jest.spyOn(require('@libs/ReportUtils'), 'isMoneyRequestReport').mockReturnValue(true);
        jest.spyOn(require('@libs/ReportUtils'), 'canHoldUnholdReportAction').mockReturnValue({
            canHoldRequest: false,
            canUnholdRequest: true,
        });
        jest.spyOn(require('@libs/ReportActionsUtils'), 'getIOUActionForTransactionID').mockReturnValue(reportActions.at(0));

        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions,
                allTransactionsLength: 2,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        await waitFor(() => {
            expect(result.current.options.find((option) => option.value === UNHOLD)).toBeDefined();
        });

        // When they remove the hold from both
        result.current.options.find((option) => option.value === UNHOLD)?.onSelected?.();

        // Then nothing is queued in bulk, because each expense's history has to say that the copilot removed the hold
        expect(unholdRequest).toHaveBeenCalledTimes(2);
        expect(queueBulkUnholdSelectedExpenses).not.toHaveBeenCalled();
    });

    it('should show move option when transactions can be moved', async () => {
        const transactionID = '123';
        const report = createRandomReport(1, undefined);
        report.type = CONST.REPORT.TYPE.EXPENSE;
        const reportActions: ReportAction[] = [
            {
                ...createRandomReportAction(1),
                reportActionID: 'action1',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportID: 'iou123',
                originalMessage: {
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    transactionID,
                },
            },
        ];
        const transaction = createRandomTransaction(1);
        transaction.transactionID = transactionID;
        transaction.reportID = report.reportID;

        mockSelectedTransactionIDs.push(transactionID);

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);

        jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
        jest.spyOn(require('@libs/ReportUtils'), 'canUserPerformWriteAction').mockReturnValue(true);

        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions,
                allTransactionsLength: 1,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        // Wait specifically for the MOVE option to appear, not just any options.
        // The EXPORT option appears immediately, but MOVE depends on selectedTransactionsList
        // which requires the Onyx transaction data to be fully loaded.
        await waitFor(() => {
            const moveOption = result.current.options.find((option) => option.value === 'move');
            expect(moveOption).toBeDefined();
        });

        const moveOption = result.current.options.find((option) => option.value === 'move');
        expect(moveOption?.text).toBe('iou.moveExpenses');
    });

    it('should forward transaction when calling canEditFieldOfMoneyRequest for move eligibility', async () => {
        const transactionID = '123';
        const report = createRandomReport(1, undefined);
        report.type = CONST.REPORT.TYPE.EXPENSE;
        const reportActions: ReportAction[] = [
            {
                ...createRandomReportAction(1),
                reportActionID: 'action1',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportID: 'iou123',
                originalMessage: {
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    IOUTransactionID: transactionID,
                },
            },
        ];
        const transaction = createRandomTransaction(1);
        transaction.transactionID = transactionID;
        transaction.reportID = report.reportID;

        const forwardedAction: ReportAction = {
            ...createRandomReportAction(2),
            reportActionID: 'action2',
            actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED,
            reportID: 'iou123',
        };

        mockSelectedTransactionIDs.push(transactionID);

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}iou123`, {
            [forwardedAction.reportActionID]: forwardedAction,
        });

        jest.spyOn(require('@libs/ReportUtils'), 'canEditFieldOfMoneyRequest').mockReturnValue(true);
        const mockCanEditFieldOfMoneyRequest = jest.mocked(ReportUtils.canEditFieldOfMoneyRequest);
        jest.spyOn(require('@libs/ReportUtils'), 'canUserPerformWriteAction').mockReturnValue(true);

        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions,
                allTransactionsLength: 1,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        await waitFor(() => {
            const moveOption = result.current.options.find((option) => option.value === 'move');
            expect(moveOption).toBeDefined();
        });

        await waitFor(() => {
            const lastCall = mockCanEditFieldOfMoneyRequest.mock.calls.at(mockCanEditFieldOfMoneyRequest.mock.calls.length - 1)?.at(0);
            if (!lastCall) {
                throw new Error('canEditFieldOfMoneyRequest was not called');
            }
            expect(lastCall.fieldToEdit).toBe(CONST.EDIT_REQUEST_FIELD.REPORT);
            expect(lastCall.transaction).toEqual(expect.objectContaining({transactionID}));
            expect(lastCall.reportAction).toEqual(expect.objectContaining({reportActionID: 'action1'}));
            expect(lastCall.reportActions).toEqual(expect.objectContaining({[forwardedAction.reportActionID]: expect.objectContaining({actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED})}));
        });
    });

    it('should show split option when transaction can be split', async () => {
        const transactionID = '123';
        const report = {
            ...createRandomReport(1, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };
        const policy = {
            ...createRandomPolicy(1),
            role: CONST.POLICY.ROLE.ADMIN,
            employeeList: {
                [CURRENT_USER_LOGIN]: {role: CONST.POLICY.ROLE.ADMIN},
            },
        };
        const reportActions: ReportAction[] = [];
        const transaction = {
            ...createRandomTransaction(1),
            transactionID,
            amount: 1000,
            status: CONST.TRANSACTION.STATUS.POSTED,
        };

        mockSelectedTransactionIDs.push(transactionID);

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID});

        jest.spyOn(require('@libs/TransactionUtils'), 'getOriginalTransactionWithSplitInfo').mockReturnValue({
            isBillSplit: false,
            isExpenseSplit: false,
            originalTransaction: transaction,
        });

        jest.spyOn(require('@libs/ReportSecondaryActionUtils'), 'isSplitAction').mockReturnValue(true);

        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions,
                allTransactionsLength: 1,
                policy,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        // Wait specifically for the SPLIT option to appear, not just any options.
        // The EXPORT option appears immediately, but SPLIT depends on selectedTransactionsList
        // which requires the Onyx transaction data to be fully loaded.
        await waitFor(() => {
            const splitOption = result.current.options.find((option) => option.value === 'split');
            expect(splitOption).toBeDefined();
        });

        const splitOption = result.current.options.find((option) => option.value === 'split');
        expect(splitOption?.text).toBe('iou.split');

        splitOption?.onSelected?.();

        expect(initSplitExpense).toHaveBeenCalled();
    });

    it('should give the split check the report actions from both Onyx and the paginated prop', async () => {
        // Given a submitted expense whose forward is only in Onyx, while the paginated report actions passed in stop at the submit
        const transactionID = '123';
        const report = {
            ...createRandomReport(1, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };
        const submittedAction: ReportAction = {...createRandomReportAction(1), reportActionID: 'submitted', actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED};
        const forwardedAction: ReportAction = {...createRandomReportAction(2), reportActionID: 'forwarded', actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED};
        mockSelectedTransactionIDs.push(transactionID);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {...createRandomTransaction(1), transactionID, reportID: report.reportID});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {[forwardedAction.reportActionID]: forwardedAction});
        const isSplitActionSpy = jest.spyOn(require('@libs/ReportSecondaryActionUtils'), 'isSplitAction').mockReturnValue(true);

        // When the bulk actions are built
        renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions: [submittedAction],
                allTransactionsLength: 1,
                policy: createRandomPolicy(1),
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        // Then the split check sees the forward from Onyx and the submit from the prop, so a forward the paginated list missed still counts
        await waitFor(() => {
            expect(isSplitActionSpy.mock.calls.at(-1)?.at(0)).toEqual(
                expect.objectContaining({
                    reportActions: expect.arrayContaining([expect.objectContaining({reportActionID: 'submitted'}), expect.objectContaining({reportActionID: 'forwarded'})]),
                }),
            );
        });
    });

    it('should show merge option when transaction can be merged', async () => {
        const transactionID = '123';
        const report = createRandomReport(1, undefined);
        report.type = CONST.REPORT.TYPE.EXPENSE;
        report.statusNum = 0;
        report.stateNum = 0;
        const policy = createRandomPolicy(1);
        const reportActions: ReportAction[] = [];
        const transaction = createRandomTransaction(1);
        transaction.transactionID = transactionID;
        transaction.managedCard = false;
        transaction.cardName = CONST.EXPENSE.TYPE.CASH_CARD_NAME;

        mockSelectedTransactionIDs.push(transactionID);

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);

        jest.spyOn(require('@libs/ReportSecondaryActionUtils'), 'isMergeActionForSelectedTransactions').mockReturnValue(true);

        await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1});
        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions,
                allTransactionsLength: 1,
                policy,
                beginExportWithTemplate: mockBeginExportWithTemplate,
                isOnSearch: false,
            }),
        );

        // Wait specifically for the MERGE option to appear, not just any options.
        // The EXPORT option appears immediately, but MERGE depends on selectedTransactionsList
        // which requires the Onyx transaction data to be fully loaded.
        await waitFor(() => {
            const mergeOption = result.current.options.find((option) => option.value === 'merge');
            expect(mergeOption).toBeDefined();
        });

        const mergeOption = result.current.options.find((option) => option.value === 'merge');
        expect(mergeOption?.text).toBe('common.merge');

        mergeOption?.onSelected?.();

        expect(setupMergeTransactionDataAndNavigate).toHaveBeenCalledWith(
            transaction.transactionID,
            [transaction],
            mockLocalCompare,
            mockTranslate,
            mockGetCurrencyDecimals,
            [],
            false,
            false,
            undefined,
        );
    });

    it('should resolve IOU actions from the Onyx collection when the paginated report actions miss them', async () => {
        // Given an expense whose IOU action is in Onyx but outside the paginated report actions passed to the hook
        const transactionID = '123';
        const session: Session = {accountID: CURRENT_USER_ACCOUNT_ID};
        const report = createRandomReport(1, undefined);
        report.type = CONST.REPORT.TYPE.EXPENSE;
        const iouAction: ReportAction = {
            ...createRandomReportAction(1),
            reportActionID: 'action1',
            actorAccountID: CURRENT_USER_ACCOUNT_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            reportID: report.reportID,
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: '$1.00 expense', text: '$1.00 expense'}],
            originalMessage: {
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                IOUTransactionID: transactionID,
                amount: 100,
                currency: CONST.CURRENCY.USD,
            },
        };
        const transaction = createRandomTransaction(1);
        transaction.transactionID = transactionID;
        transaction.reportID = report.reportID;
        transaction.managedCard = false;

        mockSelectedTransactionIDs.push(transactionID);

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {[iouAction.reportActionID]: iouAction});

        const canEditFieldSpy = jest.spyOn(ReportUtils, 'canEditFieldOfMoneyRequest').mockReturnValue(true);
        const canHoldSpy = jest.spyOn(ReportUtils, 'canHoldUnholdReportAction').mockReturnValue({canHoldRequest: true, canUnholdRequest: false});
        jest.spyOn(ReportUtils, 'canUserPerformWriteAction').mockReturnValue(true);
        jest.spyOn(ReportUtils, 'canDeleteTransaction').mockReturnValue(true);
        jest.spyOn(ReportUtils, 'isMoneyRequestReport').mockReturnValue(true);

        // When the bulk actions are built
        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions: [],
                allTransactionsLength: 1,
                session,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        // Then Move, Hold and Delete are offered, because each check found the IOU action in the collection
        await waitFor(() => {
            const optionValues = result.current.options.map((option) => option.value);
            expect(optionValues).toEqual(expect.arrayContaining([MOVE, HOLD, CONST.REPORT.SECONDARY_ACTIONS.DELETE]));
        });
        expect(canEditFieldSpy).toHaveBeenLastCalledWith(expect.objectContaining({reportAction: expect.objectContaining({reportActionID: 'action1'})}));
        expect(canHoldSpy).toHaveBeenLastCalledWith(
            report,
            expect.objectContaining({reportActionID: 'action1'}),
            undefined,
            expect.objectContaining({transactionID}),
            undefined,
            CURRENT_USER_ACCOUNT_ID,
            expect.anything(),
            undefined,
            undefined,
            [expect.objectContaining({reportActionID: 'action1'})],
        );
    });

    it('should prefer a live IOU action from the passed report actions over a deleted one in the Onyx collection', async () => {
        // Given an expense whose IOU action in Onyx is deleted, while the report actions passed in (e.g. a Search snapshot) hold its live action
        const transactionID = '123';
        const session: Session = {accountID: CURRENT_USER_ACCOUNT_ID};
        const report = createRandomReport(1, undefined);
        report.type = CONST.REPORT.TYPE.EXPENSE;
        const buildIOUAction = (reportActionID: string, html: string): ReportAction => ({
            ...createRandomReportAction(1),
            reportActionID,
            actorAccountID: CURRENT_USER_ACCOUNT_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            reportID: report.reportID,
            pendingAction: null,
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html, text: html}],
            originalMessage: {
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                IOUTransactionID: transactionID,
                amount: 100,
                currency: CONST.CURRENCY.USD,
            },
        });
        const deletedAction = buildIOUAction('deletedAction', '');
        const liveAction = buildIOUAction('liveAction', '$1.00 expense');
        const transaction = createRandomTransaction(1);
        transaction.transactionID = transactionID;
        transaction.reportID = report.reportID;
        transaction.managedCard = false;

        mockSelectedTransactionIDs.push(transactionID);

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {[deletedAction.reportActionID]: deletedAction});

        const canEditFieldSpy = jest.spyOn(ReportUtils, 'canEditFieldOfMoneyRequest').mockReturnValue(true);
        jest.spyOn(ReportUtils, 'canUserPerformWriteAction').mockReturnValue(true);

        // When the bulk actions are built
        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions: [liveAction],
                allTransactionsLength: 1,
                session,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        // Then the Move check receives the live action, so the deleted copy in Onyx doesn't hide the options
        await waitFor(() => {
            expect(result.current.options.map((option) => option.value)).toContain(MOVE);
        });
        expect(canEditFieldSpy).toHaveBeenLastCalledWith(expect.objectContaining({reportAction: expect.objectContaining({reportActionID: 'liveAction'})}));
    });

    it('should offer Move, Hold and Delete but not Unhold for an expense with no IOU action on a draft report the current user submitted', async () => {
        // Given an expense with no IOU action anywhere, on an open expense report the current user submitted
        const transactionID = '123';
        const session: Session = {accountID: CURRENT_USER_ACCOUNT_ID};
        const report = createRandomReport(1, undefined);
        report.type = CONST.REPORT.TYPE.EXPENSE;
        report.ownerAccountID = CURRENT_USER_ACCOUNT_ID;
        report.managerID = 999;
        report.stateNum = CONST.REPORT.STATE_NUM.OPEN;
        report.statusNum = CONST.REPORT.STATUS_NUM.OPEN;
        const transaction = createRandomTransaction(1);
        transaction.transactionID = transactionID;
        transaction.reportID = report.reportID;
        transaction.managedCard = false;
        transaction.receipt = undefined;

        mockSelectedTransactionIDs.push(transactionID);

        await Onyx.merge(ONYXKEYS.SESSION, session);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);

        // Move, Hold and Delete all run their real permission checks; the spy only records what the Move check receives
        const canEditFieldSpy = jest.spyOn(ReportUtils, 'canEditFieldOfMoneyRequest');
        jest.spyOn(ReportUtils, 'canUserPerformWriteAction').mockReturnValue(true);
        jest.spyOn(ReportUtils, 'canDeleteTransaction').mockReturnValue(true);

        // When the bulk actions are built
        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions: [],
                allTransactionsLength: 1,
                session,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        // Then Move, Hold and Delete are offered, because the submitter stands in for the missing action's requester
        await waitFor(() => {
            const optionValues = result.current.options.map((option) => option.value);
            expect(optionValues).toEqual(expect.arrayContaining([MOVE, HOLD, CONST.REPORT.SECONDARY_ACTIONS.DELETE]));
        });

        // And Unhold is not offered, because it needs the IOU action's transaction thread
        expect(result.current.options.find((option) => option.value === UNHOLD)).toBeUndefined();

        // And the Move check receives the report, so its permissions don't fall back to an empty report
        expect(canEditFieldSpy).toHaveBeenLastCalledWith(expect.objectContaining({reportAction: undefined, report}));
    });

    it('should not offer Move, Hold or Delete for an expense with no IOU action on a draft report another member submitted', async () => {
        // Given an expense with no IOU action anywhere, on an open expense report another member submitted, and a current user who isn't an admin
        const transactionID = '123';
        const session: Session = {accountID: CURRENT_USER_ACCOUNT_ID};
        const report = createRandomReport(1, undefined);
        report.type = CONST.REPORT.TYPE.EXPENSE;
        report.ownerAccountID = 998;
        report.managerID = 999;
        report.stateNum = CONST.REPORT.STATE_NUM.OPEN;
        report.statusNum = CONST.REPORT.STATUS_NUM.OPEN;
        const transaction = createRandomTransaction(1);
        transaction.transactionID = transactionID;
        transaction.reportID = report.reportID;
        transaction.managedCard = false;
        transaction.receipt = undefined;

        mockSelectedTransactionIDs.push(transactionID);

        await Onyx.merge(ONYXKEYS.SESSION, session);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);

        jest.spyOn(ReportUtils, 'canUserPerformWriteAction').mockReturnValue(true);
        jest.spyOn(ReportUtils, 'canDeleteTransaction').mockReturnValue(true);

        // When the bulk actions are built
        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions: [],
                allTransactionsLength: 1,
                session,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        // Then Move, Hold and Delete are not offered, because the stand-in only applies to the report's submitter
        await waitFor(() => {
            expect(result.current.options.map((option) => option.value)).toContain(CONST.REPORT.SECONDARY_ACTIONS.EXPORT);
        });
        const optionValues = result.current.options.map((option) => option.value);
        expect(optionValues).not.toContain(MOVE);
        expect(optionValues).not.toContain(HOLD);
        expect(optionValues).not.toContain(CONST.REPORT.SECONDARY_ACTIONS.DELETE);
    });

    it('should give the delete check the report actions from the Onyx collection for an expense with no IOU action when the paginated page lacks them', async () => {
        // Given a submitted expense report the current user owns, whose SUBMITTED and FORWARDED actions live only in the Onyx collection,
        // and an expense on it with no IOU action anywhere
        const transactionID = '123';
        const session: Session = {accountID: CURRENT_USER_ACCOUNT_ID};
        const report = createRandomReport(1, undefined);
        report.type = CONST.REPORT.TYPE.EXPENSE;
        report.ownerAccountID = CURRENT_USER_ACCOUNT_ID;
        report.managerID = 999;
        report.stateNum = CONST.REPORT.STATE_NUM.SUBMITTED;
        report.statusNum = CONST.REPORT.STATUS_NUM.SUBMITTED;
        const transaction = createRandomTransaction(1);
        transaction.transactionID = transactionID;
        transaction.reportID = report.reportID;
        transaction.managedCard = false;
        transaction.receipt = undefined;
        const submittedAction: ReportAction = {
            ...createRandomReportAction(2),
            reportActionID: 'submitted',
            reportID: report.reportID,
            actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
            created: '2026-04-21 17:00:00',
        };
        const forwardedAction: ReportAction = {
            ...createRandomReportAction(3),
            reportActionID: 'forwarded',
            reportID: report.reportID,
            actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED,
            created: '2026-04-21 17:10:00',
        };

        mockSelectedTransactionIDs.push(transactionID);

        await Onyx.merge(ONYXKEYS.SESSION, session);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
            [submittedAction.reportActionID]: submittedAction,
            [forwardedAction.reportActionID]: forwardedAction,
        });

        const canDeleteMoneyRequestReportSpy = jest.spyOn(ReportUtils, 'canDeleteMoneyRequestReport').mockReturnValue(true);
        jest.spyOn(ReportUtils, 'canUserPerformWriteAction').mockReturnValue(true);
        jest.spyOn(ReportUtils, 'canDeleteTransaction').mockReturnValue(true);

        // When the bulk actions are built from an empty page of report actions
        const {result} = renderHookWithProvider(() =>
            useSelectedTransactionsActions({
                report,
                reportActions: [],
                allTransactionsLength: 1,
                session,
                beginExportWithTemplate: mockBeginExportWithTemplate,
            }),
        );

        // Then the delete check receives the report's actions from the collection, so a forward since the last submit is not missed
        await waitFor(() => {
            expect(result.current.options.map((option) => option.value)).toContain(CONST.REPORT.SECONDARY_ACTIONS.DELETE);
        });
        expect(canDeleteMoneyRequestReportSpy.mock.calls.at(-1)?.[0].reportActions).toEqual(
            expect.arrayContaining([expect.objectContaining({reportActionID: submittedAction.reportActionID}), expect.objectContaining({reportActionID: forwardedAction.reportActionID})]),
        );
    });
});
