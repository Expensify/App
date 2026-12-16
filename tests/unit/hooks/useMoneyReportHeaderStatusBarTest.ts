import {renderHook} from '@testing-library/react-native';

import useMoneyReportHeaderStatusBar from '@hooks/useMoneyReportHeaderStatusBar';

import * as ReportActionMessageUtils from '@libs/ReportActionMessageUtils';
import * as ReportActionsUtils from '@libs/ReportActionsUtils';
import * as ReportActionTypeGuards from '@libs/ReportActionTypeGuards';
import * as ReportPrimaryActionUtils from '@libs/ReportPrimaryActionUtils';
import * as TransactionUtils from '@libs/TransactionUtils';
import * as TransactionFields from '@libs/TransactionUtils/fields';
import * as TransactionViolationUtils from '@libs/TransactionUtils/violations';

import CONST from '@src/CONST';
import type {Policy, Report, ReportAction, Transaction} from '@src/types/onyx';

import createMock from '../../utils/createMock';

const REPORT_ID = 'report1';
const CHAT_REPORT_ID = 'chatReport1';

// Prefixed with `mock` so they can be referenced inside the hoisted jest.mock factory below.
const mockTransaction1 = createMock<Transaction>({transactionID: 'transaction1', reportID: REPORT_ID});
const mockTransaction2 = createMock<Transaction>({transactionID: 'transaction2', reportID: REPORT_ID});
const mockMoneyRequestReport = createMock<Report>({reportID: REPORT_ID, type: 'iou'});

// A test puts a value here to replace what the hook reads for an Onyx key
const mockOnyxValues: Record<string, unknown> = {};
let mockReportActions: ReportAction[] = [];

jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: () => ({isOffline: false}),
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: () => ({accountID: 1, email: 'test@example.com'}),
}));

jest.mock('@hooks/usePaginatedReportActions', () => ({
    __esModule: true,
    default: () => ({reportActions: mockReportActions}),
}));

jest.mock('@hooks/useReportTransactionsCollection', () => ({
    __esModule: true,
    default: () => ({}),
}));

jest.mock('@hooks/useTransactionViolations', () => ({
    __esModule: true,
    default: () => [],
}));

jest.mock('@hooks/useReportIsArchived', () => ({
    __esModule: true,
    default: () => false,
}));

jest.mock('@hooks/useTransactionsAndViolationsForReport', () => ({
    __esModule: true,
    default: () => ({transactions: {transaction1: mockTransaction1, transaction2: mockTransaction2}, violations: {}}),
}));

jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: string) => {
        if (key in mockOnyxValues) {
            return [mockOnyxValues[key]];
        }
        if (key === `report_${REPORT_ID}`) {
            return [mockMoneyRequestReport];
        }
        return [undefined];
    },
}));

/** Stubs every other status-bar condition to false, so that a test can isolate one branch. */
function stubOtherStatusBarConditions() {
    jest.spyOn(ReportActionsUtils, 'getFilteredReportActionsForReportView').mockReturnValue([]);
    jest.spyOn(ReportActionsUtils, 'getOneTransactionThreadReportID').mockReturnValue(undefined);
    // These two live in leaf modules that ReportActionsUtils only re-exports, and a re-export is a read-only property, so they must be spied at the leaf.
    jest.spyOn(ReportActionMessageUtils, 'getOriginalMessage').mockReturnValue(undefined);
    jest.spyOn(ReportActionTypeGuards, 'isMoneyRequestAction').mockReturnValue(false);
    jest.spyOn(ReportPrimaryActionUtils, 'isMarkAsResolvedAction').mockReturnValue(false);
    // isPaidGroupPolicy/isPaidGroupPolicyExpenseReport are billing-only and restricted from static import.
    // This hook never touches them, but a namespace import can't be statically proven not to, so these
    // ReportUtils spies go through require() instead (matches other tests spying on this module).
    jest.spyOn(require('@libs/ReportUtils'), 'hasOnlyHeldExpenses').mockReturnValue(false);
    jest.spyOn(require('@libs/ReportUtils'), 'isSettled').mockReturnValue(false);
    // The violation and field helpers live in leaf modules that TransactionUtils only re-exports, so they must be spied at the leaf too.
    jest.spyOn(TransactionViolationUtils, 'allHavePendingRTERViolation').mockReturnValue(false);
    jest.spyOn(TransactionViolationUtils, 'hasDuplicateTransactions').mockReturnValue(false);
    jest.spyOn(TransactionViolationUtils, 'isBrokenConnectionViolation').mockReturnValue(false);
    jest.spyOn(TransactionUtils, 'hasReceipt').mockReturnValue(false);
    jest.spyOn(TransactionUtils, 'isPayAtEndExpense').mockReturnValue(false);
    jest.spyOn(TransactionFields, 'isPending').mockReturnValue(false);
    jest.spyOn(TransactionUtils, 'isScanning').mockReturnValue(false);
    jest.spyOn(TransactionViolationUtils, 'shouldSuppressBrokenConnectionStatus').mockReturnValue(false);
    jest.spyOn(TransactionViolationUtils, 'shouldShowBrokenConnectionViolationForMultipleTransactions').mockReturnValue(false);
}

describe('useMoneyReportHeaderStatusBar - duplicate transactions', () => {
    beforeEach(() => {
        // Every other status-bar condition is stubbed to false so the test can isolate the hasDuplicates branch,
        // which is the line this hook's PR changed (threading `transactions` into hasDuplicateTransactions
        // instead of it recomputing them via the deprecated getReportTransactions default).
        stubOtherStatusBarConditions();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('passes the report transactions through to hasDuplicateTransactions', () => {
        renderHook(() => useMoneyReportHeaderStatusBar(REPORT_ID, CHAT_REPORT_ID));

        expect(jest.mocked(TransactionViolationUtils.hasDuplicateTransactions)).toHaveBeenCalledWith('test@example.com', 1, mockMoneyRequestReport, undefined, undefined, undefined, [
            mockTransaction1,
            mockTransaction2,
        ]);
    });

    it('shows the duplicates status bar when hasDuplicateTransactions reports duplicates on an unsettled report', () => {
        jest.spyOn(TransactionViolationUtils, 'hasDuplicateTransactions').mockReturnValue(true);

        const {result} = renderHook(() => useMoneyReportHeaderStatusBar(REPORT_ID, CHAT_REPORT_ID));

        expect(result.current.shouldShowStatusBar).toBe(true);
        expect(result.current.statusBarType).toBe(CONST.REPORT.STATUS_BAR_TYPE.DUPLICATES);
    });

    it('does not show the duplicates status bar when the report is already settled, even if duplicates are found', () => {
        jest.spyOn(TransactionViolationUtils, 'hasDuplicateTransactions').mockReturnValue(true);
        jest.spyOn(require('@libs/ReportUtils'), 'isSettled').mockReturnValue(true);

        const {result} = renderHook(() => useMoneyReportHeaderStatusBar(REPORT_ID, CHAT_REPORT_ID));

        expect(result.current.statusBarType).not.toBe(CONST.REPORT.STATUS_BAR_TYPE.DUPLICATES);
    });
});

describe('useMoneyReportHeaderStatusBar - failed export to retry', () => {
    const POLICY_ID = 'policy1';

    function buildPolicy(isSyncSuccessful = true, role: Policy['role'] = CONST.POLICY.ROLE.ADMIN): Policy {
        return createMock<Policy>({
            id: POLICY_ID,
            role,
            connections: {
                quickbooksOnline: {
                    config: {},
                    data: {},
                    lastSync: {isSuccessful: isSyncSuccessful, isAuthenticationError: false, isConnected: true, source: 'AUTOSYNC'},
                },
            },
        });
    }

    function setReport(overrides: Partial<Report> = {}) {
        mockOnyxValues[`report_${REPORT_ID}`] = createMock<Report>({
            reportID: REPORT_ID,
            policyID: POLICY_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            hasExportError: true,
            ...overrides,
        });
    }

    beforeEach(() => {
        stubOtherStatusBarConditions();
        mockOnyxValues[`policy_${POLICY_ID}`] = buildPolicy();
        setReport();
    });

    afterEach(() => {
        jest.restoreAllMocks();
        for (const key of Object.keys(mockOnyxValues)) {
            delete mockOnyxValues[key];
        }
        mockReportActions = [];
    });

    it('shows the failed export status for an exportable report with an export error', () => {
        // Given an approved expense report with an export error, and a connection whose last sync succeeded

        // When the report header decides its status bar
        const {result} = renderHook(() => useMoneyReportHeaderStatusBar(REPORT_ID, CHAT_REPORT_ID));

        // Then the admin sees that the export can run again
        expect(result.current.shouldShowStatusBar).toBe(true);
        expect(result.current.statusBarType).toBe(CONST.REPORT.STATUS_BAR_TYPE.FAILED_EXPORT_TO_RETRY);
    });

    it('shows the failed export status from the exportFailedTime name-value pair of the report', () => {
        // Given a report whose export failed for another admin. Therefore the server sends this admin no export error fields.
        setReport({hasExportError: false});
        // The mocked useOnyx skips the selector, therefore the value is what the selector gives
        mockOnyxValues[`reportNameValuePairs_${REPORT_ID}`] = '1708946640843000';

        // When the report header decides its status bar
        const {result} = renderHook(() => useMoneyReportHeaderStatusBar(REPORT_ID, CHAT_REPORT_ID));

        // Then the admin sees that the export can run again
        expect(result.current.statusBarType).toBe(CONST.REPORT.STATUS_BAR_TYPE.FAILED_EXPORT_TO_RETRY);
    });

    it('hides the failed export status from a member who cannot export', () => {
        // Given a report with an export error, viewed by a member who is neither an admin nor the preferred exporter
        mockOnyxValues[`policy_${POLICY_ID}`] = buildPolicy(true, CONST.POLICY.ROLE.USER);

        // When the report header decides its status bar
        const {result} = renderHook(() => useMoneyReportHeaderStatusBar(REPORT_ID, CHAT_REPORT_ID));

        // Then the status is hidden, because the member cannot export the report
        expect(result.current.statusBarType).not.toBe(CONST.REPORT.STATUS_BAR_TYPE.FAILED_EXPORT_TO_RETRY);
    });

    it('hides the failed export status while the connection fails', () => {
        // Given a report with an export error, and a connection whose last sync failed
        mockOnyxValues[`policy_${POLICY_ID}`] = buildPolicy(false);

        // When the report header decides its status bar
        const {result} = renderHook(() => useMoneyReportHeaderStatusBar(REPORT_ID, CHAT_REPORT_ID));

        // Then the status is hidden, because an export would fail again
        expect(result.current.statusBarType).not.toBe(CONST.REPORT.STATUS_BAR_TYPE.FAILED_EXPORT_TO_RETRY);
    });

    it('hides the failed export status when the report cannot be exported', () => {
        // Given an open report with an export error
        setReport({stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN});

        // When the report header decides its status bar
        const {result} = renderHook(() => useMoneyReportHeaderStatusBar(REPORT_ID, CHAT_REPORT_ID));

        // Then the status is hidden, because the integration accepts only an approved, closed or reimbursed report
        expect(result.current.statusBarType).not.toBe(CONST.REPORT.STATUS_BAR_TYPE.FAILED_EXPORT_TO_RETRY);
    });

    it('hides the failed export status while an export is in progress', () => {
        // Given a report with an export error, and a new export that waits for the server
        mockReportActions = [
            createMock<ReportAction>({
                reportActionID: 'export1',
                actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION,
                created: '2026-12-01 10:00:00.000',
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            }),
        ];

        // When the report header decides its status bar
        const {result} = renderHook(() => useMoneyReportHeaderStatusBar(REPORT_ID, CHAT_REPORT_ID));

        // Then the status is hidden until the server answers
        expect(result.current.statusBarType).not.toBe(CONST.REPORT.STATUS_BAR_TYPE.FAILED_EXPORT_TO_RETRY);
    });
});
