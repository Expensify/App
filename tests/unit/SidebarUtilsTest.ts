// cspell:ignore Zote Čeněk Øresund øresund
/* eslint-disable @typescript-eslint/naming-convention */
import {act, renderHook} from '@testing-library/react-native';

import useReportIsArchived from '@hooks/useReportIsArchived';
import type {ReportsToDisplayInLHN} from '@hooks/useSidebarOrderedReports';

import {generateTransactionID} from '@libs/actions/Transaction';
import DateUtils from '@libs/DateUtils';
import type * as PolicyUtils from '@libs/PolicyUtils';
import {getConnectedIntegration} from '@libs/PolicyUtils';
import {getOriginalMessage, getReportActionMessageText} from '@libs/ReportActionsUtils';
import {getLastActorDisplayName} from '@libs/ReportAlternateTextUtils';
import {
    buildOptimisticReportPreview,
    formatReportLastMessageText,
    generateReportID,
    getAllReportErrors,
    getReasonAndReportActionThatRequiresAttention,
    getReportPreviewMessage,
} from '@libs/ReportUtils';
import type {getAllReportActionsErrorsAndReportActionThatRequiresAttention, isUnread} from '@libs/ReportUtils';
import SidebarUtils, {_buildSortKey, _categorizeReportsForLHN, _combineReportCategories, _sortCategorizedReports} from '@libs/SidebarUtils';
import StringUtils from '@libs/StringUtils';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction, ReportActions, ReportAttentionDerivedValue, ReportEmptinessDerivedValue, Transaction, TransactionViolation} from '@src/types/onyx';
import type {ReportAttention, ReportNamesDerivedValue} from '@src/types/onyx/DerivedValues';
import type {ReportCollectionDataSet} from '@src/types/onyx/Report';
import type {TransactionViolationsCollectionDataSet} from '@src/types/onyx/TransactionViolation';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {addMinutes, startOfDay, subMinutes, subMonths} from 'date-fns';
import Onyx from 'react-native-onyx';

import {actionR14932 as mockIOUAction} from '../../__mocks__/reportData/actions';
import {chatReportR14932, iouReportR14932} from '../../__mocks__/reportData/reports';
import createRandomPolicy from '../utils/collections/policies';
import createRandomReportAction from '../utils/collections/reportActions';
import {createRandomReport} from '../utils/collections/reports';
import {createSidebarReportsCollection, createSidebarTestData} from '../utils/collections/sidebarReports';
import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import * as LHNTestUtils from '../utils/LHNTestUtils';
import {convertToDisplayString, convertToDisplayStringWithoutCurrency, getCurrencyDecimalsLocal, localeCompare, translateLocal, formatPhoneNumber} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// Mock PolicyUtils
jest.mock('@libs/PolicyUtils', () => ({
    ...jest.requireActual<typeof PolicyUtils>('@libs/PolicyUtils'),
    // This factory runs while PolicyUtils is still loading inside an import cycle, so the barrel's `export *` helpers
    // aren't on it yet. Spread them from their own modules, which load fully.
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils/members'),
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils/expensifyTeam'),
    getConnectedIntegration: jest.fn(() => true),
    isPolicyAdmin: jest.fn(() => true),
}));
const CURRENT_USER_LOGIN = 'test@example.com';
const CURRENT_USER_ACCOUNT_ID = 5;

type LHNReportAttributes = {reportAttention: ReportAttentionDerivedValue; reportEmptiness: ReportEmptinessDerivedValue};

function buildReportAttention(overrides: Partial<ReportAttention> = {}): ReportAttention {
    return {requiresAttention: false, reportErrors: {}, areErrorsShownOnParentChat: false, hasViolationsToDisplayInLHN: false, ...overrides};
}

describe('SidebarUtils', () => {
    beforeAll(async () => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
        IntlStore.load(CONST.LOCALES.EN);
        initOnyxDerivedValues();
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    describe('getReasonAndReportActionThatHasRedBrickRoad', () => {
        it('returns correct reason when report has transaction thread violations', async () => {
            const MOCK_REPORT: Report = {
                reportID: '1',
                ownerAccountID: 12345,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                policyID: '6',
            };

            const MOCK_REPORTS: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}${MOCK_REPORT.reportID}` as const]: MOCK_REPORT,
            };

            const MOCK_REPORT_ACTIONS: ReportActions = {
                '1': {
                    reportActionID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    actorAccountID: 12345,
                    created: '2024-08-08 18:20:44.171',
                },
            };

            const MOCK_TRANSACTION = createMock<Transaction>({
                transactionID: '1',
                amount: 10,
                modifiedAmount: 10,
                reportID: MOCK_REPORT.reportID,
            });

            const MOCK_TRANSACTIONS: OnyxCollection<Transaction> = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${MOCK_TRANSACTION.transactionID}` as const]: MOCK_TRANSACTION,
            };

            const MOCK_TRANSACTION_VIOLATIONS = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${MOCK_TRANSACTION.transactionID}` as const]: [
                    {
                        type: CONST.VIOLATION_TYPES.VIOLATION,
                        name: CONST.VIOLATIONS.MISSING_CATEGORY,
                        showInReview: true,
                    },
                ],
            } satisfies TransactionViolationsCollectionDataSet;

            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {
                        accountID: 12345,
                    },
                    ...MOCK_REPORTS,
                    ...MOCK_TRANSACTION_VIOLATIONS,
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${MOCK_REPORT.reportID}` as const]: MOCK_REPORT_ACTIONS,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${MOCK_TRANSACTION.transactionID}` as const]: MOCK_TRANSACTION,
                });
            });

            await waitForBatchedUpdatesWithAct();

            // Simulate how components determined if a report is archived by using this hook
            const {result: isReportArchived} = renderHook(() => useReportIsArchived(MOCK_REPORT?.reportID));

            const {reason} =
                SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad({
                    report: MOCK_REPORT,
                    policy: undefined,
                    chatReport: chatReportR14932,
                    reportActions: MOCK_REPORT_ACTIONS,
                    hasViolations: false,
                    reportErrors: {},
                    transactions: MOCK_TRANSACTIONS,
                    isOffline: false,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    transactionViolations: MOCK_TRANSACTION_VIOLATIONS,
                    isReportArchived: isReportArchived.current,
                }) ?? {};

            expect(reason).toBe(CONST.RBR_REASONS.HAS_TRANSACTION_THREAD_VIOLATIONS);
        });

        it('returns correct reason when report has errors', () => {
            const MOCK_REPORT: Report = {
                reportID: '1',
                errorFields: {
                    someField: {
                        error: 'Some error occurred',
                    },
                },
            };
            const MOCK_REPORT_ACTIONS: OnyxEntry<ReportActions> = {};
            const MOCK_TRANSACTIONS = {};
            const MOCK_TRANSACTION_VIOLATIONS: OnyxCollection<TransactionViolation[]> = {};

            const {result: isReportArchived} = renderHook(() => useReportIsArchived(MOCK_REPORT?.reportID));
            const reportErrors = getAllReportErrors(MOCK_REPORT, MOCK_REPORT_ACTIONS, MOCK_TRANSACTIONS, CURRENT_USER_ACCOUNT_ID, undefined);
            const {reason} =
                SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad({
                    report: MOCK_REPORT,
                    policy: undefined,
                    chatReport: chatReportR14932,
                    reportActions: MOCK_REPORT_ACTIONS,
                    hasViolations: false,
                    reportErrors,
                    transactions: MOCK_TRANSACTIONS,
                    isOffline: false,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    transactionViolations: MOCK_TRANSACTION_VIOLATIONS,
                    isReportArchived: isReportArchived.current,
                }) ?? {};

            expect(reason).toBe(CONST.RBR_REASONS.HAS_ERRORS);
        });

        it('returns correct reason when report has violations', () => {
            const MOCK_REPORT: Report = {
                reportID: '1',
            };
            const MOCK_REPORT_ACTIONS: OnyxEntry<ReportActions> = {};
            const MOCK_TRANSACTIONS = {};
            const MOCK_TRANSACTION_VIOLATIONS: OnyxCollection<TransactionViolation[]> = {};

            // Simulate how components determined if a report is archived by using this hook
            const {result: isReportArchived} = renderHook(() => useReportIsArchived(MOCK_REPORT?.reportID));
            const {reason} =
                SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad({
                    report: MOCK_REPORT,
                    policy: undefined,
                    chatReport: chatReportR14932,
                    reportActions: MOCK_REPORT_ACTIONS,
                    hasViolations: true,
                    reportErrors: {},
                    transactions: MOCK_TRANSACTIONS,
                    isOffline: false,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    transactionViolations: MOCK_TRANSACTION_VIOLATIONS,
                    isReportArchived: isReportArchived.current,
                }) ?? {};

            expect(reason).toBe(CONST.RBR_REASONS.HAS_VIOLATIONS);
        });

        it('returns correct reason when report has report action errors', () => {
            const MOCK_REPORT: Report = {
                reportID: '1',
            };
            const MOCK_REPORT_ACTIONS: OnyxEntry<ReportActions> = {
                '1': {
                    reportActionID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                    actorAccountID: 12345,
                    created: '2024-08-08 18:20:44.171',
                    message: [
                        {
                            type: '',
                            text: '',
                        },
                    ],
                    errors: {
                        someError: 'Some error occurred',
                    },
                },
            };
            const MOCK_TRANSACTIONS = {};
            const MOCK_TRANSACTION_VIOLATIONS: OnyxCollection<TransactionViolation[]> = {};

            // Simulate how components determined if a report is archived by using this hook
            const {result: isReportArchived} = renderHook(() => useReportIsArchived(MOCK_REPORT?.reportID));
            const reportErrors = getAllReportErrors(MOCK_REPORT, MOCK_REPORT_ACTIONS, MOCK_TRANSACTIONS, CURRENT_USER_ACCOUNT_ID, undefined);
            const {reason} =
                SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad({
                    report: MOCK_REPORT,
                    policy: undefined,
                    chatReport: chatReportR14932,
                    reportActions: MOCK_REPORT_ACTIONS,
                    hasViolations: false,
                    reportErrors,
                    transactions: MOCK_TRANSACTIONS,
                    isOffline: false,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    transactionViolations: MOCK_TRANSACTION_VIOLATIONS,
                    isReportArchived: isReportArchived.current,
                }) ?? {};

            expect(reason).toBe(CONST.RBR_REASONS.HAS_ERRORS);
        });

        it('returns correct reason when report has export errors', () => {
            const MOCK_REPORT: Report = {
                reportID: '1',
                errorFields: {
                    export: {
                        error: 'Some error occurred',
                    },
                },
            };
            const MOCK_REPORT_ACTIONS: OnyxEntry<ReportActions> = {};
            const MOCK_TRANSACTIONS = {};
            const MOCK_TRANSACTION_VIOLATIONS: OnyxCollection<TransactionViolation[]> = {};
            // getConnectedIntegration is mocked to return a connected integration, so the export error is kept
            const reportErrors = getAllReportErrors(MOCK_REPORT, MOCK_REPORT_ACTIONS, MOCK_TRANSACTIONS, CURRENT_USER_ACCOUNT_ID, undefined);
            // Simulate how components determined if a report is archived by using this hook
            const {result: isReportArchived} = renderHook(() => useReportIsArchived(MOCK_REPORT?.reportID));
            const {reason} =
                SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad({
                    report: MOCK_REPORT,
                    policy: undefined,
                    chatReport: chatReportR14932,
                    reportActions: MOCK_REPORT_ACTIONS,
                    hasViolations: false,
                    reportErrors,
                    transactions: MOCK_TRANSACTIONS,
                    isOffline: false,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    transactionViolations: MOCK_TRANSACTION_VIOLATIONS,
                    isReportArchived: isReportArchived.current,
                }) ?? {};

            expect(reason).toBe(CONST.RBR_REASONS.HAS_ERRORS);
        });

        it('drops the export error when the policy has no connected integration', () => {
            const MOCK_REPORT: Report = {
                reportID: '1',
                errorFields: {
                    export: {
                        error: 'Some error occurred',
                    },
                },
            };

            // When there is no connected accounting integration, the export error is not a real RBR reason
            jest.mocked(getConnectedIntegration).mockReturnValueOnce(undefined);
            const reportErrors = getAllReportErrors(MOCK_REPORT, {}, {}, CURRENT_USER_ACCOUNT_ID, undefined);

            expect(Object.keys(reportErrors)).toHaveLength(0);
        });

        it('keeps the export error when the policy has a connected integration', () => {
            const MOCK_REPORT: Report = {
                reportID: '1',
                errorFields: {
                    export: {
                        error: 'Some error occurred',
                    },
                },
            };

            // With a connected accounting integration, the export error is a real error and is preserved
            jest.mocked(getConnectedIntegration).mockReturnValueOnce(CONST.POLICY.CONNECTIONS.NAME.QBO);
            const reportErrors = getAllReportErrors(MOCK_REPORT, {}, {}, CURRENT_USER_ACCOUNT_ID, undefined);

            expect(Object.keys(reportErrors)).toHaveLength(1);
        });

        it('returns correct report action when report has report action errors', () => {
            const MOCK_REPORT: Report = {
                reportID: '1',
            };
            const MOCK_REPORT_ACTION = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                actorAccountID: 12345,
                created: '2024-08-08 18:20:44.171',
                message: [
                    {
                        type: '',
                        text: '',
                    },
                ],
                errors: {
                    someError: 'Some error occurred',
                },
            };
            const MOCK_REPORT_ACTIONS: OnyxEntry<ReportActions> = {
                '1': MOCK_REPORT_ACTION,
            };
            const MOCK_TRANSACTIONS = {};
            const MOCK_TRANSACTION_VIOLATIONS: OnyxCollection<TransactionViolation[]> = {};
            const reportErrors = getAllReportErrors(MOCK_REPORT, MOCK_REPORT_ACTIONS, MOCK_TRANSACTIONS, CURRENT_USER_ACCOUNT_ID, undefined);
            // Simulate how components determined if a report is archived by using this hook
            const {result: isReportArchived} = renderHook(() => useReportIsArchived(MOCK_REPORT?.reportID));
            const {reportAction} =
                SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad({
                    report: MOCK_REPORT,
                    policy: undefined,
                    chatReport: chatReportR14932,
                    reportActions: MOCK_REPORT_ACTIONS,
                    hasViolations: false,
                    reportErrors,
                    transactions: MOCK_TRANSACTIONS,
                    isOffline: false,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    transactionViolations: MOCK_TRANSACTION_VIOLATIONS,
                    isReportArchived: isReportArchived.current,
                }) ?? {};

            expect(reportAction).toMatchObject<ReportAction>(MOCK_REPORT_ACTION);
        });

        it('returns null when report has no errors', () => {
            const MOCK_REPORT: Report = {
                reportID: '1',
            };
            const MOCK_REPORT_ACTIONS: OnyxEntry<ReportActions> = {};
            const MOCK_TRANSACTIONS = {};
            const MOCK_TRANSACTION_VIOLATIONS: OnyxCollection<TransactionViolation[]> = {};

            // Simulate how components determined if a report is archived by using this hook
            const {result: isReportArchived} = renderHook(() => useReportIsArchived(MOCK_REPORT?.reportID));
            const result = SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad({
                report: MOCK_REPORT,
                policy: undefined,
                chatReport: chatReportR14932,
                reportActions: MOCK_REPORT_ACTIONS,
                hasViolations: false,
                reportErrors: {},
                transactions: MOCK_TRANSACTIONS,
                isOffline: false,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                transactionViolations: MOCK_TRANSACTION_VIOLATIONS,
                isReportArchived: isReportArchived.current,
            });

            expect(result).toBeNull();
        });

        it('returns isPinned true only when report.isPinned is true', () => {
            const MOCK_REPORT_PINNED: OnyxEntry<Report> = {
                reportID: '1',
                isPinned: true,
            };
            const MOCK_REPORT_UNPINNED: OnyxEntry<Report> = {
                reportID: '2',
                isPinned: false,
            };

            const optionDataPinned = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report: MOCK_REPORT_PINNED,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction: undefined,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,

                currentUserLogin: CURRENT_USER_LOGIN,

                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });
            const optionDataUnpinned = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report: MOCK_REPORT_UNPINNED,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction: undefined,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,

                currentUserLogin: CURRENT_USER_LOGIN,

                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(optionDataPinned?.isPinned).toBe(true);
            expect(optionDataUnpinned?.isPinned).toBe(false);
        });

        it('uses the passed hasPendingJoinRequest instead of the report actions it reads from Onyx', async () => {
            // Given an admin room whose report actions in Onyx still hold a pending join request
            const report: Report = {reportID: '9001', policyID: 'joinRequestPolicy', chatType: CONST.REPORT.CHAT_TYPE.POLICY_ADMINS};
            const joinRequestAction = {
                ...createRandomReportAction(1),
                reportActionID: '9002',
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_JOIN_REQUEST,
                originalMessage: {choice: '', policyID: 'joinRequestPolicy'},
            } as ReportAction;
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {[joinRequestAction.reportActionID]: joinRequestAction});
            await waitForBatchedUpdates();

            // When the LHN row passes the value from its own subscription, which already knows the request was answered,
            // and when no value is passed, which falls back to the copy in Onyx
            const answered = SidebarUtils.getOptionData({
                report,
                dateFnsLocale: undefined,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction: undefined,
                lastOriginalAction: undefined,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
                hasPendingJoinRequest: false,
            });
            const fallback = SidebarUtils.getOptionData({
                report,
                dateFnsLocale: undefined,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction: undefined,
                lastOriginalAction: undefined,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            // Then the passed value wins, so a memoized row doesn't keep showing an answered request as unread
            expect(answered?.isUnread).toBeFalsy();
            expect(fallback?.isUnread).toBe(true);
        });

        it('returns null when report is archived', async () => {
            const MOCK_REPORT: Report = {
                reportID: '5',
            };

            const reportNameValuePairs = {
                private_isArchived: DateUtils.getDBTime(),
            };

            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${MOCK_REPORT.reportID}`, reportNameValuePairs);
            });

            await waitForBatchedUpdatesWithAct();

            const MOCK_REPORT_ACTION = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                actorAccountID: 12345,
                created: '2024-08-08 18:20:44.171',
                message: [
                    {
                        type: '',
                        text: '',
                    },
                ],
                errors: {
                    someError: 'Some error occurred',
                },
            };
            const MOCK_REPORT_ACTIONS: OnyxEntry<ReportActions> = {
                '1': MOCK_REPORT_ACTION,
            };
            const MOCK_TRANSACTIONS = {};
            const MOCK_TRANSACTION_VIOLATIONS: OnyxCollection<TransactionViolation[]> = {};

            // Simulate how components determined if a report is archived by using this hook
            const {result: isReportArchived} = renderHook(() => useReportIsArchived(MOCK_REPORT?.reportID));
            const result = SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad({
                report: MOCK_REPORT,
                policy: undefined,
                chatReport: chatReportR14932,
                reportActions: MOCK_REPORT_ACTIONS,
                hasViolations: false,
                reportErrors: {},
                transactions: MOCK_TRANSACTIONS,
                isOffline: false,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                transactionViolations: MOCK_TRANSACTION_VIOLATIONS,
                isReportArchived: isReportArchived.current,
            });

            expect(result).toBeNull();
        });

        it('returns correct reason when copilot with full access approves report but deposit and withdrawal accounts are the same', async () => {
            await Onyx.clear();

            // Given: Copilot is set up with full access
            const copilotEmail = 'copilot@example.com';
            const delegatedAccess = {
                delegate: copilotEmail,
                delegates: [{email: copilotEmail, role: CONST.DELEGATE_ROLE.ALL}],
            };

            await act(async () => {
                await Onyx.merge(ONYXKEYS.ACCOUNT, {delegatedAccess});
            });

            await waitForBatchedUpdatesWithAct();

            // Given: An expense report (chat report) exists
            const expenseReportID = '12345';
            const chatReport: Report = {
                reportID: expenseReportID,
                ownerAccountID: 12345,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                policyID: '6',
            };

            // Given: An APPROVED report action with the deposit/withdrawal account error
            const approvedReportActionID = '999';
            const errorTimestamp = DateUtils.getMicroseconds();
            const approvedReportAction: ReportAction = {
                reportActionID: approvedReportActionID,
                actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                actorAccountID: 12345,
                created: DateUtils.getDBTime(),
                message: [
                    {
                        type: '',
                        text: '',
                    },
                ],
                errors: {
                    depositWithdrawalAccountError: {
                        [errorTimestamp]: 'The deposit and withdrawal accounts are the same.',
                    },
                },
            };

            const MOCK_REPORTS: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}` as const]: chatReport,
            };

            const MOCK_REPORT_ACTIONS: OnyxEntry<ReportActions> = {
                [approvedReportActionID]: approvedReportAction,
            };

            const MOCK_TRANSACTIONS = {};
            const MOCK_TRANSACTION_VIOLATIONS: OnyxCollection<TransactionViolation[]> = {};

            await act(async () => {
                await Onyx.multiSet({
                    ...MOCK_REPORTS,
                    [`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}` as const]: chatReport,
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}` as const]: MOCK_REPORT_ACTIONS,
                });
            });

            await waitForBatchedUpdatesWithAct();

            // When: Checking for RBR on the chat report
            const {result: isReportArchived} = renderHook(() => useReportIsArchived(chatReport?.reportID));
            const reportErrors = getAllReportErrors(chatReport, MOCK_REPORT_ACTIONS, MOCK_TRANSACTIONS, CURRENT_USER_ACCOUNT_ID, undefined);

            const result = SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad({
                report: chatReport,
                policy: undefined,
                chatReport,
                reportActions: MOCK_REPORT_ACTIONS,
                hasViolations: false,
                reportErrors,
                transactions: MOCK_TRANSACTIONS,
                isOffline: false,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                transactionViolations: MOCK_TRANSACTION_VIOLATIONS,
                isReportArchived: isReportArchived.current,
            });

            // Then: RBR should appear on the chat for the expense report
            expect(result).not.toBeNull();
            expect(result?.reason).toBe(CONST.RBR_REASONS.HAS_ERRORS);
            expect(result?.reportAction).toMatchObject<ReportAction>(approvedReportAction);
            expect(Object.values(reportErrors)).toContain('The deposit and withdrawal accounts are the same.');

            await Onyx.clear();
        });

        it('returns correct reason when report has transaction thread notice type violation', async () => {
            const MOCK_REPORT: Report = {
                reportID: '1',
                ownerAccountID: 12345,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                policyID: '6',
            };

            const MOCK_REPORTS: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}${MOCK_REPORT.reportID}` as const]: MOCK_REPORT,
            };

            const MOCK_REPORT_ACTIONS: ReportActions = {
                '1': {
                    reportActionID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    actorAccountID: 12345,
                    created: '2024-08-08 18:20:44.171',
                },
            };

            const MOCK_TRANSACTION = createMock<Transaction>({
                transactionID: '1',
                amount: 10,
                modifiedAmount: 10,
                reportID: MOCK_REPORT.reportID,
            });

            const MOCK_TRANSACTIONS: OnyxCollection<Transaction> = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${MOCK_TRANSACTION.transactionID}` as const]: MOCK_TRANSACTION,
            };

            const MOCK_TRANSACTION_VIOLATIONS = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${MOCK_TRANSACTION.transactionID}` as const]: [
                    {
                        type: CONST.VIOLATION_TYPES.NOTICE,
                        name: CONST.VIOLATIONS.MODIFIED_AMOUNT,
                        showInReview: true,
                    },
                ],
            } satisfies TransactionViolationsCollectionDataSet;

            await act(async () => {
                await Onyx.multiSet({
                    ...MOCK_REPORTS,
                    ...MOCK_TRANSACTION_VIOLATIONS,
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${MOCK_REPORT.reportID}` as const]: MOCK_REPORT_ACTIONS,
                    [ONYXKEYS.SESSION]: {
                        accountID: 12345,
                    },
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${MOCK_TRANSACTION.transactionID}` as const]: MOCK_TRANSACTION,
                });
            });

            const {result: isReportArchived} = renderHook(() => useReportIsArchived(MOCK_REPORT?.reportID));
            const result = SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad({
                report: MOCK_REPORT,
                policy: undefined,
                chatReport: chatReportR14932,
                reportActions: MOCK_REPORT_ACTIONS,
                hasViolations: false,
                reportErrors: {},
                transactions: MOCK_TRANSACTIONS,
                isOffline: false,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                transactionViolations: MOCK_TRANSACTION_VIOLATIONS,
                isReportArchived: isReportArchived.current,
            });

            expect(result).not.toBeNull();
            expect(result?.reason).toBe(CONST.RBR_REASONS.HAS_TRANSACTION_THREAD_VIOLATIONS);
        });

        it('returns correct reason when submitter has held expenses even if outstanding tasks trigger GBR', async () => {
            const policyID = generateReportID();
            const expenseChatID = generateReportID();
            const expenseReportID = generateReportID();
            const holdReportActionID = generateReportID();

            const policyExpenseChat: Report = {
                reportID: expenseChatID,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                type: CONST.REPORT.TYPE.CHAT,
                ownerAccountID: 12345,
                policyID,
                hasOutstandingChildRequest: true,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            const expenseReport: Report = {
                reportID: expenseReportID,
                chatReportID: expenseChatID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: 12345,
                managerID: 12345,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            const baseTransaction = createRandomTransaction(700);
            const transactionID = generateTransactionID();
            const transaction: Transaction = {
                ...baseTransaction,
                transactionID,
                reportID: expenseReport.reportID,
                amount: 12345,
                currency: CONST.CURRENCY.USD,
                status: CONST.TRANSACTION.STATUS.POSTED,
                comment: {
                    ...(baseTransaction.comment ?? {}),
                    hold: holdReportActionID,
                },
            };

            const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}` as const;
            const transactionViolationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}` as const;
            const transactionViolationList: TransactionViolation[] = [
                {
                    name: CONST.VIOLATIONS.HOLD,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    showInReview: true,
                },
            ];
            const transactionViolations: NonNullable<OnyxCollection<TransactionViolation[]>> = {
                [transactionViolationsKey]: transactionViolationList,
            };
            const onyxReports: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}${policyExpenseChat.reportID}`]: policyExpenseChat,
                [`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`]: expenseReport,
            };

            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {
                        accountID: 12345,
                    },
                    ...onyxReports,
                    [transactionKey]: transaction,
                    [transactionViolationsKey]: transactionViolationList,
                });
            });

            await waitForBatchedUpdatesWithAct();

            const requiresAttention = getReasonAndReportActionThatRequiresAttention({
                optionOrReport: policyExpenseChat,
                currentUserLogin: CURRENT_USER_LOGIN,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                transactionViolations: undefined,
                reportMetadata: undefined,
            });
            expect(requiresAttention?.reason).toBe(CONST.REQUIRES_ATTENTION_REASONS.HAS_CHILD_REPORT_AWAITING_ACTION);

            const {reason} =
                SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad({
                    report: policyExpenseChat,
                    policy: undefined,
                    chatReport: policyExpenseChat,
                    reportActions: {} as OnyxEntry<ReportActions>,
                    hasViolations: true,
                    reportErrors: {},
                    transactions: {[transactionKey]: transaction},
                    isOffline: false,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    transactionViolations,
                    isReportArchived: false,
                }) ?? {};

            expect(reason).toBe(CONST.RBR_REASONS.HAS_TRANSACTION_THREAD_VIOLATIONS);
        });

        it('forwards isOffline: online treats deleted pending-delete IOU as skipped, so the live IOU is the single transaction thread and its receipt error surfaces', () => {
            // Given: an expense report with TWO IOU actions — one live (with a receipt-errored transaction) and one already-deleted with pendingAction=delete.
            const MOCK_REPORT: Report = {
                reportID: '1',
                type: CONST.REPORT.TYPE.EXPENSE,
                chatReportID: '2',
            };
            const MOCK_CHAT_REPORT: Report = {
                reportID: '2',
            };
            const liveTransactionID = 'tx-live';
            const deletedTransactionID = 'tx-deleted';
            const MOCK_REPORT_ACTIONS: OnyxEntry<ReportActions> = {
                '1': {
                    reportActionID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    actorAccountID: 12345,
                    created: '2024-08-08 18:20:44.171',
                    message: [{type: 'TEXT', text: 'live'}],
                    originalMessage: {
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                        IOUTransactionID: liveTransactionID,
                        amount: 10,
                        currency: CONST.CURRENCY.USD,
                    },
                } satisfies ReportAction,

                '2': {
                    reportActionID: '2',
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    actorAccountID: 12345,
                    created: '2024-08-08 18:25:44.171',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    // Empty html marks this as a legacy-deleted comment.
                    message: [{type: 'TEXT', text: '', html: ''}],
                    originalMessage: {
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                        IOUTransactionID: deletedTransactionID,
                        amount: 20,
                        currency: CONST.CURRENCY.USD,
                    },
                } satisfies ReportAction,
            };
            const MOCK_TRANSACTIONS: OnyxCollection<Transaction> = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${liveTransactionID}`]: createMock<Transaction>({
                    transactionID: liveTransactionID,
                    amount: 10,
                    errors: {
                        someErrorKey: {error: CONST.IOU.RECEIPT_ERROR},
                    },
                }),
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${deletedTransactionID}`]: createMock<Transaction>({
                    transactionID: deletedTransactionID,
                    amount: 20,
                }),
            };

            // When: called with isOffline=false — the pending-delete action is skipped, leaving the live one as the single thread.
            const onlineResult = SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad({
                report: MOCK_REPORT,
                policy: undefined,
                chatReport: MOCK_CHAT_REPORT,
                reportActions: MOCK_REPORT_ACTIONS,
                hasViolations: false,
                reportErrors: {},
                transactions: MOCK_TRANSACTIONS,
                isOffline: false,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                transactionViolations: {},
                isReportArchived: false,
            });

            expect(onlineResult?.reason).toBe(CONST.RBR_REASONS.HAS_ERRORS);
        });

        it('forwards isOffline: offline treats deleted pending-delete IOU as still counted, so there are 2 IOU actions and no single transaction thread is identified', () => {
            // Given: same report setup as the previous test.
            const MOCK_REPORT: Report = {
                reportID: '1',
                type: CONST.REPORT.TYPE.EXPENSE,
                chatReportID: '2',
            };
            const MOCK_CHAT_REPORT: Report = {
                reportID: '2',
            };
            const liveTransactionID = 'tx-live';
            const deletedTransactionID = 'tx-deleted';
            const MOCK_REPORT_ACTIONS: OnyxEntry<ReportActions> = {
                '1': {
                    reportActionID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    actorAccountID: 12345,
                    created: '2024-08-08 18:20:44.171',
                    message: [{type: 'TEXT', text: 'live'}],
                    originalMessage: {
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                        IOUTransactionID: liveTransactionID,
                        amount: 10,
                        currency: CONST.CURRENCY.USD,
                    },
                } satisfies ReportAction,

                '2': {
                    reportActionID: '2',
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    actorAccountID: 12345,
                    created: '2024-08-08 18:25:44.171',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    message: [{type: 'TEXT', text: '', html: ''}],
                    originalMessage: {
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                        IOUTransactionID: deletedTransactionID,
                        amount: 20,
                        currency: CONST.CURRENCY.USD,
                    },
                } satisfies ReportAction,
            };
            const MOCK_TRANSACTIONS: OnyxCollection<Transaction> = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${liveTransactionID}`]: createMock<Transaction>({
                    transactionID: liveTransactionID,
                    amount: 10,
                    errors: {
                        someErrorKey: {error: CONST.IOU.RECEIPT_ERROR},
                    },
                }),
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${deletedTransactionID}`]: createMock<Transaction>({
                    transactionID: deletedTransactionID,
                    amount: 20,
                }),
            };

            // When: called with isOffline=true — the pending-delete action is included, making 2 IOU actions.
            const offlineResult = SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad({
                report: MOCK_REPORT,
                policy: undefined,
                chatReport: MOCK_CHAT_REPORT,
                reportActions: MOCK_REPORT_ACTIONS,
                hasViolations: false,
                reportErrors: {},
                transactions: MOCK_TRANSACTIONS,
                isOffline: true,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                transactionViolations: {},
                isReportArchived: false,
            });

            // Then: no single transaction thread is identified, so the receipt error is not surfaced via that path.
            expect(offlineResult).toBeNull();
        });

        it('forwards the passed currentUserAccountID to the smartscan detection instead of the module-level account ID', async () => {
            // Given: an IOU report (owned by actorAccountID) that has a money-request action whose linked transaction is missing smartscan fields,
            // surfaced in the chat report through a report-preview action. The smartscan RBR only applies to actions taken by the current user,
            // so the reported action depends on which currentUserAccountID is passed in.
            const actorAccountID = 777;
            const chatReportID = '9001';
            const iouReportID = '9002';
            const transactionID = '9003';
            const iouActionID = '9004';

            const chatReport: Report = {...LHNTestUtils.getFakeReport(), reportID: chatReportID, type: CONST.REPORT.TYPE.CHAT};
            const iouReport: Report = {
                ...LHNTestUtils.getFakeReport(),
                reportID: iouReportID,
                type: CONST.REPORT.TYPE.IOU,
                parentReportID: chatReportID,
                ownerAccountID: actorAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            const transaction: Transaction = {
                ...createRandomTransaction(Number(transactionID)),
                transactionID,
                reportID: iouReportID,
                amount: 0,
                merchant: '',
                modifiedMerchant: '',
            };
            const iouAction: ReportAction = {
                ...createRandomReportAction(Number(iouActionID)),
                reportActionID: iouActionID,
                reportID: iouReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID,
                originalMessage: {
                    IOUTransactionID: transactionID,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    amount: 0,
                    currency: CONST.CURRENCY.USD,
                    comment: '',
                    participantAccountIDs: [actorAccountID],
                },
            };
            const reportPreviewAction = buildOptimisticReportPreview(chatReport, iouReport, getCurrencyDecimalsLocal, undefined, '', transaction);

            await act(async () => {
                await Onyx.set(ONYXKEYS.SESSION, {accountID: 55555});
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}` as const, chatReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}` as const, iouReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}` as const, {[iouActionID]: iouAction});
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}` as const, transaction);
            });
            await waitForBatchedUpdatesWithAct();

            const reportActions: ReportActions = {[reportPreviewAction.reportActionID]: reportPreviewAction};
            const transactions: OnyxCollection<Transaction> = {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction};
            const reports: OnyxCollection<Report> = {[`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: iouReport};
            // Pre-populated non-empty errors so the HAS_ERRORS branch is taken in both calls;
            // only the returned reportAction depends on the smartscan detection (and thus on currentUserAccountID).
            const reportErrors = {someError: 'Some error occurred'};

            // When: the passed currentUserAccountID matches the action's actor, the smartscan action is flagged as requiring attention.
            const matchingResult = SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad({
                report: chatReport,
                policy: undefined,
                chatReport,
                reportActions,
                hasViolations: false,
                reportErrors,
                transactions,
                isOffline: false,
                currentUserAccountID: actorAccountID,
                transactionViolations: {},
                isReportArchived: false,
                reports,
            });
            expect(matchingResult?.reason).toBe(CONST.RBR_REASONS.HAS_ERRORS);
            expect(matchingResult?.reportAction?.reportActionID).toBe(reportPreviewAction.reportActionID);

            // When: the passed currentUserAccountID does NOT match, the action is not attributed to the current user, so no smartscan action is returned.
            const nonMatchingResult = SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad({
                report: chatReport,
                policy: undefined,
                chatReport,
                reportActions,
                hasViolations: false,
                reportErrors,
                transactions,
                isOffline: false,
                currentUserAccountID: actorAccountID + 1,
                transactionViolations: {},
                isReportArchived: false,
                reports,
            });
            expect(nonMatchingResult?.reason).toBe(CONST.RBR_REASONS.HAS_ERRORS);
            expect(nonMatchingResult?.reportAction).toBeUndefined();
        });

        describe('scanning report actions for errors', () => {
            const report: Report = {reportID: '1', type: CONST.REPORT.TYPE.CHAT};
            const erroredAction: ReportAction = {
                reportActionID: '10',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                created: '2025-01-01 00:00:00.000',
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: 'Hello', text: 'Hello'}],
                errors: {someError: 'Some error occurred'},
            };
            const reportActions: ReportActions = {[erroredAction.reportActionID]: erroredAction};
            let scanSpy: jest.SpyInstance;

            beforeEach(() => {
                scanSpy = jest.spyOn(
                    jest.requireActual<{getAllReportActionsErrorsAndReportActionThatRequiresAttention: typeof getAllReportActionsErrorsAndReportActionThatRequiresAttention}>(
                        '@libs/ReportUtils',
                    ),
                    'getAllReportActionsErrorsAndReportActionThatRequiresAttention',
                );
            });

            afterEach(() => {
                scanSpy.mockRestore();
            });

            it('skips the scan and returns null when the report has no errors and no violations', () => {
                // Given a report whose computed report errors are empty, which is the case for almost every report the derived value goes through
                const params = {
                    report,
                    policy: undefined,
                    chatReport: undefined,
                    reportActions,
                    hasViolations: false,
                    reportErrors: {},
                    transactions: {},
                    isOffline: false,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    transactionViolations: {},
                };

                // When the red brick road reason is computed
                const result = SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad(params);

                // Then no reason is returned, and the actions are not scanned, because only the error branch reads the scanned action
                expect(result).toBeNull();
                expect(scanSpy).not.toHaveBeenCalled();
            });

            it('skips the scan and returns the violations reason when the report has violations but no errors', () => {
                // Given a report with violations and no report errors
                const params = {
                    report,
                    policy: undefined,
                    chatReport: undefined,
                    reportActions,
                    hasViolations: true,
                    reportErrors: {},
                    transactions: {},
                    isOffline: false,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    transactionViolations: {},
                };

                // When the red brick road reason is computed
                const result = SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad(params);

                // Then the violations reason comes back without an action, so the scan isn't needed
                expect(result).toEqual({reason: CONST.RBR_REASONS.HAS_VIOLATIONS});
                expect(scanSpy).not.toHaveBeenCalled();
            });

            it('scans once and returns the action with the error when the report has errors', () => {
                // Given a report whose report errors are set, so the error branch needs the action to link to
                const params = {
                    report,
                    policy: undefined,
                    chatReport: undefined,
                    reportActions,
                    hasViolations: true,
                    reportErrors: {someError: 'Some error occurred'},
                    transactions: {},
                    isOffline: false,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    transactionViolations: {},
                };

                // When the red brick road reason is computed
                const result = SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad(params);

                // Then errors win over violations, and the action comes from a single scan
                expect(result?.reason).toBe(CONST.RBR_REASONS.HAS_ERRORS);
                expect(result?.reportAction?.reportActionID).toBe(erroredAction.reportActionID);
                expect(scanSpy).toHaveBeenCalledTimes(1);
            });

            it('returns null without scanning for an archived report, even with errors', () => {
                // Given an archived report with report errors
                const params = {
                    report,
                    policy: undefined,
                    chatReport: undefined,
                    reportActions,
                    hasViolations: false,
                    reportErrors: {someError: 'Some error occurred'},
                    transactions: {},
                    isOffline: false,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    transactionViolations: {},
                    isReportArchived: true,
                };

                // When the red brick road reason is computed
                const result = SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad(params);

                // Then archived reports never show a red brick road
                expect(result).toBeNull();
                expect(scanSpy).not.toHaveBeenCalled();
            });
        });
    });

    describe('shouldDisplayReportInLHN', () => {
        it('returns shouldDisplay as true if a one transaction thread expense report has receipt upload error', async () => {
            const MOCK_REPORT: Report = {
                reportID: '1',
                ownerAccountID: 12345,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                policyID: '6',
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const MOCK_REPORTS = {
                [`${ONYXKEYS.COLLECTION.REPORT}${MOCK_REPORT.reportID}` as const]: MOCK_REPORT,
            } satisfies ReportCollectionDataSet;
            const onyxReports: ReportCollectionDataSet = MOCK_REPORTS;

            const MOCK_REPORT_ACTIONS: ReportActions = {
                '1': {
                    reportActionID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    originalMessage: {
                        IOUTransactionID: '1',
                        type: 'create',
                    },
                    message: [{type: 'COMMENT', html: '10.00 expense', text: '10.00 expense'}],
                    actorAccountID: 12345,
                    created: '2024-08-08 18:20:44.171',
                },
            };

            const MOCK_TRANSACTION: Transaction = {
                transactionID: '1',
                amount: 10,
                modifiedAmount: 10,
                reportID: MOCK_REPORT.reportID,
                errors: {
                    '1772030710775000': {
                        error: CONST.IOU.RECEIPT_ERROR,
                        source: '',
                        filename: 'download.jpeg',
                        action: 'replaceReceipt',
                        retryParams: {transactionID: '', source: '', transactionPolicy: undefined, transactionPolicyTagList: undefined, isVendorMatchingBetaEnabled: false},
                    },
                },
                created: '2024-08-08 18:20:44.171',
                currency: 'USD',
                merchant: 'merchant',
            };

            const MOCK_TRANSACTIONS: OnyxCollection<Transaction> = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${MOCK_TRANSACTION.transactionID}` as const]: MOCK_TRANSACTION,
            };

            await act(async () => {
                await Onyx.multiSet({
                    ...onyxReports,
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${MOCK_REPORT.reportID}` as const]: MOCK_REPORT_ACTIONS,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${MOCK_TRANSACTION.transactionID}` as const]: MOCK_TRANSACTION,
                });
            });

            const result = SidebarUtils.shouldDisplayReportInLHN({
                report: MOCK_REPORT,
                policy: undefined,
                reports: MOCK_REPORTS,
                currentReportId: undefined,
                isInFocusMode: true,
                isDefaultRoomsBetaEnabled: false,
                transactionViolations: {},
                hasDraftComment: false,
                transactions: MOCK_TRANSACTIONS,
                isOffline: false,
                currentUserLogin: CURRENT_USER_LOGIN,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                hasGuidesEmails: false,
                conciergeReportID: undefined,
                session: undefined,
            });

            expect(result).toStrictEqual({shouldDisplay: true, hasErrorsOtherThanFailedReceipt: true});
        });

        it('returns shouldDisplay as true if transaction thread report has receipt upload error', async () => {
            const MOCK_REPORT: Report = {
                reportID: '1',
                ownerAccountID: 12345,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                policyID: '6',
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const MOCK_TRANSACTION_THREAD_REPORT: Report = {
                reportID: '2',
                ownerAccountID: 12345,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                policyID: '6',
                parentReportID: MOCK_REPORT.reportID,
                parentReportActionID: '1',
                type: CONST.REPORT.TYPE.CHAT,
            };

            const MOCK_REPORTS = {
                [`${ONYXKEYS.COLLECTION.REPORT}${MOCK_REPORT.reportID}` as const]: MOCK_REPORT,
                [`${ONYXKEYS.COLLECTION.REPORT}${MOCK_TRANSACTION_THREAD_REPORT.reportID}` as const]: MOCK_TRANSACTION_THREAD_REPORT,
            } satisfies ReportCollectionDataSet;
            const onyxReports: ReportCollectionDataSet = MOCK_REPORTS;

            const MOCK_REPORT_ACTIONS: ReportActions = {
                '1': {
                    reportActionID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    originalMessage: {
                        IOUTransactionID: '1',
                        type: 'create',
                    },
                    message: [{type: 'COMMENT', html: '10.00 expense', text: '10.00 expense'}],
                    actorAccountID: 12345,
                    created: '2024-08-08 18:20:44.171',
                },
                '2': {
                    reportActionID: '2',
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    originalMessage: {
                        IOUTransactionID: '2',
                        type: 'create',
                    },
                    message: [{type: 'COMMENT', html: '10.00 expense', text: '10.00 expense'}],
                    actorAccountID: 12345,
                    created: '2024-08-08 18:20:44.171',
                },
            };

            const MOCK_TRANSACTION: Transaction = {
                transactionID: '1',
                amount: 10,
                modifiedAmount: 10,
                reportID: MOCK_REPORT.reportID,
                errors: {
                    '1772030710775000': {
                        error: CONST.IOU.RECEIPT_ERROR,
                        source: '',
                        filename: 'download.jpeg',
                        action: 'replaceReceipt',
                        retryParams: {transactionID: '', source: '', transactionPolicy: undefined, transactionPolicyTagList: undefined, isVendorMatchingBetaEnabled: false},
                    },
                },
                created: '2024-08-08 18:20:44.171',
                currency: 'USD',
                merchant: 'merchant',
            };

            const MOCK_TRANSACTION2: Transaction = {
                transactionID: '2',
                amount: 10,
                modifiedAmount: 10,
                reportID: MOCK_REPORT.reportID,
                created: '2024-08-08 18:20:44.171',
                currency: 'USD',
                merchant: 'merchant',
            };

            const MOCK_TRANSACTIONS: OnyxCollection<Transaction> = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${MOCK_TRANSACTION.transactionID}` as const]: MOCK_TRANSACTION,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${MOCK_TRANSACTION2.transactionID}` as const]: MOCK_TRANSACTION2,
            };

            await act(async () => {
                await Onyx.multiSet({
                    ...onyxReports,
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${MOCK_REPORT.reportID}` as const]: MOCK_REPORT_ACTIONS,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${MOCK_TRANSACTION.transactionID}` as const]: MOCK_TRANSACTION,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${MOCK_TRANSACTION2.transactionID}` as const]: MOCK_TRANSACTION2,
                });
            });

            const result = SidebarUtils.shouldDisplayReportInLHN({
                report: MOCK_TRANSACTION_THREAD_REPORT,
                policy: undefined,
                reports: MOCK_REPORTS,
                currentReportId: undefined,
                isInFocusMode: true,
                isDefaultRoomsBetaEnabled: false,
                transactionViolations: {},
                hasDraftComment: false,
                transactions: MOCK_TRANSACTIONS,
                isOffline: false,
                currentUserLogin: CURRENT_USER_LOGIN,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                hasGuidesEmails: false,
                conciergeReportID: undefined,
                session: undefined,
            });

            expect(result).toStrictEqual({shouldDisplay: true, hasErrorsOtherThanFailedReceipt: true});
        });

        it('returns shouldDisplay as false when report is falsy', () => {
            const result = SidebarUtils.shouldDisplayReportInLHN({
                // @ts-expect-error Intentionally exercise the runtime guard with invalid input.
                report: undefined,
                policy: undefined,
                reports: {},
                currentReportId: undefined,
                isInFocusMode: false,
                transactionViolations: {},
                hasDraftComment: false,
                transactions: {},
                isOffline: false,
                currentUserLogin: CURRENT_USER_LOGIN,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                hasGuidesEmails: false,
                conciergeReportID: undefined,
                session: undefined,
            });

            expect(result).toStrictEqual({shouldDisplay: false});
        });

        it('returns shouldDisplay as false for unsupported report type', () => {
            const result = SidebarUtils.shouldDisplayReportInLHN({
                policy: undefined,
                report: {
                    ...createRandomReport(1, undefined),
                    type: CONST.REPORT.UNSUPPORTED_TYPE.PAYCHECK,
                } as Report,
                reports: {},
                currentReportId: undefined,
                isInFocusMode: false,
                isDefaultRoomsBetaEnabled: false,
                transactionViolations: {},
                hasDraftComment: false,
                transactions: {},
                isOffline: false,
                currentUserLogin: CURRENT_USER_LOGIN,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                hasGuidesEmails: false,
                conciergeReportID: undefined,
                session: undefined,
            });

            expect(result).toStrictEqual({shouldDisplay: false});
        });

        describe('bill reports', () => {
            const billReport = {
                ...createRandomReport(1, undefined),
                reportName: 'Bill',
                type: CONST.REPORT.TYPE.BILL,
                errorFields: undefined,
            } as Report;

            const getBillDisplayResult = (isBillPayBetaEnabled: boolean) =>
                SidebarUtils.shouldDisplayReportInLHN({
                    policy: undefined,
                    report: billReport,
                    reports: {[`${ONYXKEYS.COLLECTION.REPORT}${billReport.reportID}`]: billReport},
                    currentReportId: undefined,
                    isInFocusMode: false,
                    isDefaultRoomsBetaEnabled: false,
                    isBillPayBetaEnabled,
                    transactionViolations: {},
                    // A draft makes the report show in any mode, so only the bill check can hide it.
                    hasDraftComment: true,
                    transactions: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    hasGuidesEmails: false,
                    conciergeReportID: undefined,
                    session: undefined,
                });

            it('hides a bill from users without the newDotBillPay beta', () => {
                // Given a bill with a draft and a user without the newDotBillPay beta
                // When the LHN decides whether to show the bill
                const result = getBillDisplayResult(false);

                // Then the bill stays hidden, because NewDot only shows bills behind the beta
                expect(result).toStrictEqual({shouldDisplay: false});
            });

            it('shows a bill to users with the newDotBillPay beta', () => {
                // Given a bill with a draft and a user with the newDotBillPay beta
                // When the LHN decides whether to show the bill
                const result = getBillDisplayResult(true);

                // Then the bill shows like any other report with a draft
                expect(result).toStrictEqual({shouldDisplay: true});
            });

            it('still hides a paycheck from users with the newDotBillPay beta', () => {
                // Given a paycheck and a user with the newDotBillPay beta
                const paycheckReport = {...billReport, type: CONST.REPORT.UNSUPPORTED_TYPE.PAYCHECK} as Report;

                // When the LHN decides whether to show the paycheck
                const result = SidebarUtils.shouldDisplayReportInLHN({
                    policy: undefined,
                    report: paycheckReport,
                    reports: {[`${ONYXKEYS.COLLECTION.REPORT}${paycheckReport.reportID}`]: paycheckReport},
                    currentReportId: undefined,
                    isInFocusMode: false,
                    isDefaultRoomsBetaEnabled: false,
                    isBillPayBetaEnabled: true,
                    transactionViolations: {},
                    hasDraftComment: true,
                    transactions: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    hasGuidesEmails: false,
                    conciergeReportID: undefined,
                    session: undefined,
                });

                // Then the paycheck stays hidden, because the beta only covers bills
                expect(result).toStrictEqual({shouldDisplay: false});
            });
        });

        it('accepts isOffline=true without error', () => {
            const report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.CHAT,
            } as Report;

            const result = SidebarUtils.shouldDisplayReportInLHN({
                report,
                policy: undefined,
                reports: {[`${ONYXKEYS.COLLECTION.REPORT}1`]: report},
                currentReportId: '1',
                isInFocusMode: false,
                isDefaultRoomsBetaEnabled: false,
                transactionViolations: {},
                hasDraftComment: false,
                transactions: {},
                isOffline: true,
                currentUserLogin: CURRENT_USER_LOGIN,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                hasGuidesEmails: false,
                conciergeReportID: undefined,
                session: undefined,
            });

            expect(result).toBeDefined();
            expect(typeof result.shouldDisplay).toBe('boolean');
        });

        it('accepts isOffline=false without error', () => {
            const report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.CHAT,
            } as Report;

            const result = SidebarUtils.shouldDisplayReportInLHN({
                report,
                policy: undefined,
                reports: {[`${ONYXKEYS.COLLECTION.REPORT}1`]: report},
                currentReportId: '1',
                isInFocusMode: false,
                isDefaultRoomsBetaEnabled: false,
                transactionViolations: {},
                hasDraftComment: false,
                transactions: {},
                isOffline: false,
                currentUserLogin: CURRENT_USER_LOGIN,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                hasGuidesEmails: false,
                conciergeReportID: undefined,
                session: undefined,
            });

            expect(result).toBeDefined();
            expect(typeof result.shouldDisplay).toBe('boolean');
        });

        /**
         * conciergeReportID only changes the outcome for an *empty* chat: an empty Concierge chat must stay in the LHN,
         * whereas an equivalent empty non-Concierge chat is hidden. These two tests hold everything else constant and
         * flip only conciergeReportID, so they fail if the concierge exemption stops being threaded through.
         */
        it('keeps an empty Concierge chat in the LHN when conciergeReportID matches the report', async () => {
            // Given the current user's session (shouldDisplayReportInLHN reads it to compute the hidden state)
            await act(async () => {
                await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_LOGIN});
            });
            await waitForBatchedUpdatesWithAct();

            // Given an empty (no messages) DM the current user participates in
            const conciergeReportID = 'concierge-report-lhn';
            const report: Report = {
                ...createRandomReport(1, undefined),
                reportID: conciergeReportID,
                type: CONST.REPORT.TYPE.CHAT,
                reportName: 'Concierge',
                isPinned: false,
                participants: {
                    [CURRENT_USER_ACCOUNT_ID]: {notificationPreference: 'always'},
                    2: {notificationPreference: 'always'},
                },
            };
            const reports: OnyxCollection<Report> = {[`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`]: report};

            // When the empty chat is identified as the Concierge chat, it should be displayed
            const result = SidebarUtils.shouldDisplayReportInLHN({
                report,
                policy: undefined,
                reports,
                currentReportId: undefined,
                isInFocusMode: false,
                isDefaultRoomsBetaEnabled: false,
                transactionViolations: {},
                hasDraftComment: false,
                transactions: {},
                isOffline: false,
                currentUserLogin: CURRENT_USER_LOGIN,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                hasGuidesEmails: false,
                conciergeReportID,
                session: undefined,
            });

            expect(result.shouldDisplay).toBe(true);
        });

        it('hides an equivalent empty chat when conciergeReportID does not match the report', async () => {
            await act(async () => {
                await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_LOGIN});
            });
            await waitForBatchedUpdatesWithAct();

            // Given the exact same empty DM as the previous test
            const report: Report = {
                ...createRandomReport(1, undefined),
                reportID: 'concierge-report-lhn',
                type: CONST.REPORT.TYPE.CHAT,
                reportName: 'Concierge',
                isPinned: false,
                participants: {
                    [CURRENT_USER_ACCOUNT_ID]: {notificationPreference: 'always'},
                    2: {notificationPreference: 'always'},
                },
            };
            const reports: OnyxCollection<Report> = {[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`]: report};

            // When a non-matching conciergeReportID is supplied, the empty chat is excluded from the LHN
            const result = SidebarUtils.shouldDisplayReportInLHN({
                report,
                policy: undefined,
                reports,
                currentReportId: undefined,
                isInFocusMode: false,
                isDefaultRoomsBetaEnabled: false,
                transactionViolations: {},
                hasDraftComment: false,
                transactions: {},
                isOffline: false,
                currentUserLogin: CURRENT_USER_LOGIN,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                hasGuidesEmails: false,
                conciergeReportID: 'a-different-report-id',
                session: undefined,
            });

            expect(result.shouldDisplay).toBe(false);
        });

        describe('anonymous user public room (#92672)', () => {
            const PUBLIC_ROOM_ID = '92672';
            const OTHER_FOCUSED_REPORT_ID = '92673';

            // The room has no notification preference for the current user, so `isHiddenForCurrentUser`
            // treats it as `hidden` - exactly the state an anonymous user lands in for a public room.
            const buildPublicRoom = (visibility: Report['visibility']): Report => ({
                reportID: PUBLIC_ROOM_ID,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_ROOM,
                visibility,
                reportName: '#public-room',
                policyID: '1',
                lastMessageText: 'hello',
                lastVisibleActionCreated: DateUtils.getDBTime(),
                participants: {},
            });

            it('keeps a hidden public room in the LHN when it is not the focused report', async () => {
                // Given a hidden public room, a signed-in session stored in Onyx and an anonymous session passed in,
                // so the result proves shouldDisplayReportInLHN reads the passed session rather than the stored one
                const report = buildPublicRoom(CONST.REPORT.VISIBILITY.PUBLIC);
                const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${PUBLIC_ROOM_ID}` as const;
                const reports: OnyxCollection<Report> = {[reportKey]: report};

                await act(async () => {
                    await Onyx.multiSet({
                        [ONYXKEYS.SESSION]: {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_LOGIN},
                        [reportKey]: report,
                    });
                });
                await waitForBatchedUpdates();

                // When checking whether the room is displayed in the LHN
                const result = SidebarUtils.shouldDisplayReportInLHN({
                    report,
                    policy: undefined,
                    reports,
                    currentReportId: OTHER_FOCUSED_REPORT_ID,
                    isInFocusMode: false,
                    isDefaultRoomsBetaEnabled: false,
                    transactionViolations: {},
                    hasDraftComment: false,
                    transactions: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    hasGuidesEmails: false,
                    conciergeReportID: undefined,
                    session: {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS},
                });

                // Then the anonymous user keeps the public room in the LHN
                expect(result.shouldDisplay).toBe(true);
            });

            it('drops the same hidden public room for an authenticated (non-anonymous) user', async () => {
                // Given a hidden public room, an anonymous session stored in Onyx and a signed-in session passed in,
                // so the result proves the passed session wins over the stored one
                const report = buildPublicRoom(CONST.REPORT.VISIBILITY.PUBLIC);
                const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${PUBLIC_ROOM_ID}` as const;
                const reports: OnyxCollection<Report> = {[reportKey]: report};

                await act(async () => {
                    await Onyx.multiSet({
                        [ONYXKEYS.SESSION]: {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS},
                        [reportKey]: report,
                    });
                });
                await waitForBatchedUpdates();

                // When checking whether the room is displayed in the LHN
                const result = SidebarUtils.shouldDisplayReportInLHN({
                    report,
                    policy: undefined,
                    reports,
                    currentReportId: OTHER_FOCUSED_REPORT_ID,
                    isInFocusMode: false,
                    isDefaultRoomsBetaEnabled: false,
                    transactionViolations: {},
                    hasDraftComment: false,
                    transactions: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    hasGuidesEmails: false,
                    conciergeReportID: undefined,
                    session: {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_LOGIN},
                });

                // Then the signed-in user does not get the anonymous override
                expect(result.shouldDisplay).toBe(false);
            });

            it('does not apply the override to a non-public hidden room for an anonymous user', async () => {
                // Given a hidden room that is not public and an anonymous session, because the override only covers public rooms
                const report = buildPublicRoom(undefined);
                const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${PUBLIC_ROOM_ID}` as const;
                const reports: OnyxCollection<Report> = {[reportKey]: report};

                await act(async () => {
                    await Onyx.multiSet({
                        [ONYXKEYS.SESSION]: {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS},
                        [reportKey]: report,
                    });
                });
                await waitForBatchedUpdates();

                // When checking whether the room is displayed in the LHN
                const result = SidebarUtils.shouldDisplayReportInLHN({
                    report,
                    policy: undefined,
                    reports,
                    currentReportId: OTHER_FOCUSED_REPORT_ID,
                    isInFocusMode: false,
                    isDefaultRoomsBetaEnabled: false,
                    transactionViolations: {},
                    hasDraftComment: false,
                    transactions: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    hasGuidesEmails: false,
                    conciergeReportID: undefined,
                    session: {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS},
                });

                // Then the non-public room stays hidden
                expect(result.shouldDisplay).toBe(false);
            });

            it('passes the session through getReportsToDisplayInLHN so an anonymous user keeps the public room', async () => {
                // Given a hidden public room, a signed-in session stored in Onyx and an anonymous session passed in,
                // so the result proves getReportsToDisplayInLHN forwards the passed session to shouldDisplayReportInLHN
                const report = buildPublicRoom(CONST.REPORT.VISIBILITY.PUBLIC);
                const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${PUBLIC_ROOM_ID}` as const;
                const reports: OnyxCollection<Report> = {[reportKey]: report};

                await act(async () => {
                    await Onyx.multiSet({
                        [ONYXKEYS.SESSION]: {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_LOGIN},
                        [reportKey]: report,
                    });
                });
                await waitForBatchedUpdates();

                // When building the LHN list from scratch
                const result = SidebarUtils.getReportsToDisplayInLHN({
                    currentReportId: OTHER_FOCUSED_REPORT_ID,
                    policies: {},
                    reports,
                    isDefaultRoomsBetaEnabled: false,
                    priorityMode: CONST.PRIORITY_MODE.DEFAULT,
                    draftComments: {},
                    transactionViolations: {},
                    transactions: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    reportNameValuePairs: {},
                    reportAttention: undefined,
                    reportEmptiness: undefined,
                    guideAccountIDs: [],
                    conciergeReportID: undefined,
                    session: {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS},
                });

                // Then the public room is in the LHN list
                expect(result[reportKey]).toBeDefined();
            });

            it('passes the session through updateReportsToDisplayInLHN so an anonymous user keeps the public room', async () => {
                // Given a hidden public room, a signed-in session stored in Onyx and an anonymous session passed in,
                // so the result proves updateReportsToDisplayInLHN forwards the passed session to shouldDisplayReportInLHN
                const report = buildPublicRoom(CONST.REPORT.VISIBILITY.PUBLIC);
                const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${PUBLIC_ROOM_ID}` as const;
                const reports: OnyxCollection<Report> = {[reportKey]: report};

                await act(async () => {
                    await Onyx.multiSet({
                        [ONYXKEYS.SESSION]: {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_LOGIN},
                        [reportKey]: report,
                    });
                });
                await waitForBatchedUpdates();

                // When incrementally updating an empty LHN list with the public room
                const result = SidebarUtils.updateReportsToDisplayInLHN({
                    displayedReports: {},
                    policies: {},
                    reports,
                    updatedReportsKeys: [reportKey],
                    currentReportId: OTHER_FOCUSED_REPORT_ID,
                    isInFocusMode: false,
                    isDefaultRoomsBetaEnabled: false,
                    transactionViolations: {},
                    reportNameValuePairs: {},
                    reportAttention: undefined,
                    reportEmptiness: undefined,
                    draftComments: {},
                    transactions: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    guideAccountIDs: [],
                    conciergeReportID: undefined,
                    session: {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS},
                });

                // Then the public room is added to the LHN list
                expect(result[reportKey]).toBeDefined();
            });
        });
    });

    describe('getOptionData', () => {
        it('returns isUnread for a never-read chat whose copy carries no lastActorAccountID', async () => {
            // Given a 1:1 chat the current user has never opened, where the only visible action is a report
            // preview posted by the other participant, so the received copy has a lastVisibleActionCreated
            // but neither a lastReadTime nor a lastActorAccountID
            const report: Report = {
                ...createRandomReport(7101, undefined),
                type: CONST.REPORT.TYPE.CHAT,
                lastMessageText: '',
                lastReadTime: undefined,
                lastActorAccountID: undefined,
                lastVisibleActionCreated: '2025-01-20 12:30:03.784',
                participants: {
                    [CURRENT_USER_ACCOUNT_ID]: {notificationPreference: 'always'},
                    18921695: {notificationPreference: 'always'},
                },
            };
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            });

            // When the LHN option data is built and the derived attributes report the chat as not empty
            const result = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: {
                    requiresAttention: false,
                    reportErrors: {},
                    areErrorsShownOnParentChat: false,
                    hasViolationsToDisplayInLHN: false,
                },
                reportStatus: {
                    brickRoadStatus: undefined,
                    needsParentChatErrorPropagation: false,
                },
                isReportEmpty: false,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction: undefined,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            // Then the row is unread, because the emptiness check already ruled out the deleted-message case
            expect(result?.isUnread).toBe(true);
        });

        it('builds the thread row avatar from the parent report action passed by the caller', async () => {
            // Given a chat thread whose parent action in Onyx was posted by one user, while the LHN row resolved
            // that same action from its own subscription as posted by another user
            const parentReportID = '7102';
            const parentReportActionID = '7103';
            const report: Report = {
                ...createRandomReport(7104, undefined),
                type: CONST.REPORT.TYPE.CHAT,
                parentReportID,
                parentReportActionID,
                participants: {
                    [CURRENT_USER_ACCOUNT_ID]: {notificationPreference: 'always'},
                    3: {notificationPreference: 'always'},
                },
            };
            const buildParentReportAction = (actorAccountID: number): ReportAction => ({
                ...createRandomReportAction(Number(parentReportActionID)),
                reportID: parentReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                actorAccountID,
                originalMessage: {html: '<p>hi</p>', lastModified: '2025-01-20 12:30:03.784'},
                message: [{type: 'COMMENT', html: '<p>hi</p>', text: 'hi'}],
            });
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, {...createRandomReport(Number(parentReportID), undefined), type: CONST.REPORT.TYPE.CHAT});
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {[parentReportActionID]: buildParentReportAction(4)});
            });

            // When the LHN option data is built with the parent report action the row subscribed to
            const result = SidebarUtils.getOptionData({
                dateFnsLocale: undefined,
                report,
                reportAttention: {
                    requiresAttention: false,
                    reportErrors: {},
                    areErrorsShownOnParentChat: false,
                    hasViolationsToDisplayInLHN: false,
                },
                reportStatus: {
                    brickRoadStatus: undefined,
                    needsParentChatErrorPropagation: false,
                },
                isReportEmpty: false,
                reportNameValuePairs: {},
                personalDetails: LHNTestUtils.fakePersonalDetails,
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: buildParentReportAction(3),
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction: undefined,
                lastOriginalAction: undefined,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            // Then the row avatar belongs to the actor of the passed action, so getIcons did not read the module-level cache for it
            expect(result?.icons?.at(0)?.id).toBe(3);
        });

        /**
         * Builds a chat whose only comment sits after lastReadTime. The server does not reset
         * lastVisibleActionCreated when a message is deleted, so the deleted variant is the case the removed
         * lastActorAccountID guard used to catch. Returns the LHN option data for it.
         *
         * lastActorAccountID defaults to a real account on purpose: with it populated the removed guard would have
         * been a no-op, so a `false` result can only come from the empty-report check inside isUnread. Pass 0 to
         * cover the shape the server actually writes on delete.
         *
         * createRandomReportAction assigns random shouldShow and originalMessage.whisperedTo values, either of which
         * hides the comment from the last-visible-message scan, so both are pinned here.
         */
        const getOptionDataForSoleComment = async (reportSeed: number, deleted: string, overrides: Partial<Report> = {}) => {
            const report: Report = {
                ...createRandomReport(reportSeed, undefined),
                type: CONST.REPORT.TYPE.CHAT,
                lastMessageText: '',
                lastReadTime: '2025-01-20 12:30:00.000',
                lastActorAccountID: 18921695,
                lastVisibleActionCreated: '2025-01-20 12:30:03.784',
                participants: {
                    [CURRENT_USER_ACCOUNT_ID]: {notificationPreference: 'always'},
                    18921695: {notificationPreference: 'always'},
                },
                ...overrides,
            };
            const createdAction: ReportAction = {
                ...createRandomReportAction(1),
                reportID: report.reportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                created: '2025-01-20 12:29:00.000',
                shouldShow: true,
                originalMessage: {html: '', lastModified: '2025-01-20 12:29:00.000'},
            };
            const comment: ReportAction = {
                ...createRandomReportAction(2),
                reportID: report.reportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                actorAccountID: 18921695,
                created: '2025-01-20 12:30:03.784',
                shouldShow: true,
                originalMessage: {html: '<p>hi</p>', lastModified: '2025-01-20 12:30:03.784'},
                message: [{type: 'COMMENT', html: '<p>hi</p>', text: 'hi', isDeletedParentAction: false, deleted}],
            };
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [createdAction.reportActionID]: createdAction,
                    [comment.reportActionID]: comment,
                });
            });

            // isReportEmpty is left undefined so the emptiness check has to resolve the last visible message
            // from the report actions itself instead of reading a value the test handed it.
            return SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction: undefined,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });
        };

        it('does not return isUnread for a chat whose only message was deleted', async () => {
            // Given a chat whose sole comment has been deleted
            // When the LHN option data is built
            const result = await getOptionDataForSoleComment(7102, '2025-01-20 12:31:00.000');

            // Then the row is not bold, because the chat reads as empty once the deleted comment is skipped
            expect(result?.isUnread).toBe(false);
        });

        it('returns isUnread for the same chat while its only message is still there', async () => {
            // Given the same chat with the comment not deleted. This is the control for the case above, which
            // passes vacuously if the fixture's only action is hidden from the last-visible-message scan.
            // When the LHN option data is built
            const result = await getOptionDataForSoleComment(7103, '');

            // Then the row is bold, so the deleted case above is driven by the delete and nothing else
            expect(result?.isUnread).toBe(true);
        });

        it('does not return isUnread for a never-read chat whose only message was deleted', async () => {
            // Given the shape the server actually writes on delete: lastActorAccountID zeroed and the chat never
            // read, so the timestamp comparison alone would call it unread
            // When the LHN option data is built
            const result = await getOptionDataForSoleComment(7104, '2025-01-20 12:31:00.000', {lastReadTime: undefined, lastActorAccountID: 0});

            // Then the row is not bold
            expect(result?.isUnread).toBe(false);
        });

        it('returns the last action message as an alternate text if the action is POLICY_CHANGE_LOG.LEAVE_ROOM type', async () => {
            // When a report has last action of POLICY_CHANGE_LOG.LEAVE_ROOM type
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                lastMessageHtml: 'removed 0 user',
                lastMessageText: 'removed 0 user',
                lastVisibleActionCreated: '2025-01-20 12:30:03.784',
                participants: {
                    '18921695': {
                        notificationPreference: 'always',
                    },
                },
            };
            const lastAction: ReportAction = {
                ...createRandomReportAction(2),
                message: [
                    {
                        type: 'COMMENT',
                        html: '<muted-text>removed <mention-user accountID=19010378></mention-user> from <a href="https://dev.new.expensify.com:8082/r/5345362886584843" target="_blank">#r1</a></muted-text>',
                        text: 'removed  from #r1',
                        isDeletedParentAction: false,
                        deleted: '',
                    },
                ],
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.LEAVE_ROOM,
                actorAccountID: 18921695,
                person: [
                    {
                        type: 'TEXT',
                        style: 'strong',
                        text: 'f50',
                    },
                ],
                originalMessage: undefined,
            };
            const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            // Then the alternate text should be equal to the message of the last action prepended with the last actor display name.
            expect(result?.alternateText).toBe(`${lastAction.person?.[0].text}: ${getReportActionMessageText(lastAction)}`);
        });

        it('returns the last action message as an alternate text if the action is POLICY_CHANGE_LOG.CORPORATE_FORCE_UPGRADE type', async () => {
            // When a report has last action of POLICY_CHANGE_LOG.CORPORATE_FORCE_UPGRADE type
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                lastMessageHtml: 'upgraded workspace to Corporate',
                lastMessageText: 'upgraded workspace to Corporate',
                lastVisibleActionCreated: '2025-01-20 12:30:03.784',
                participants: {
                    '18921695': {
                        notificationPreference: 'always',
                    },
                },
            };
            const lastAction: ReportAction = {
                ...createRandomReportAction(2),
                message: [
                    {
                        type: 'COMMENT',
                        html: `<muted-text>This workspace has been upgraded to the Control plan. Click <a href="${CONST.COLLECT_UPGRADE_HELP_URL}">here</a> for more information.</muted-text>`,
                        text: `This workspace has been upgraded to the Control plan. Click <a href="${CONST.COLLECT_UPGRADE_HELP_URL}">here</a> for more information.`,
                        isDeletedParentAction: false,
                        deleted: '',
                    },
                ],
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.CORPORATE_FORCE_UPGRADE,
                actorAccountID: 18921695,
                person: [
                    {
                        type: 'TEXT',
                        style: 'strong',
                        text: 'f50',
                    },
                ],
                originalMessage: undefined,
            };
            const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            // Then the alternate text should be equal to the message of the last action prepended with the last actor display name.
            expect(result?.alternateText).toBe(`${getReportActionMessageText(lastAction)}`);
        });

        it('returns the correct alternate text for UPDATE_CUSTOM_TAX_NAME action', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const lastAction: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_TAX_NAME,
                originalMessage: {oldName: 'Sales Tax', newName: 'VAT'},
            };
            const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(result?.alternateText).toBe('changed the custom tax name to "VAT" (previously "Sales Tax")');
        });

        it('returns the correct alternate text for UPDATE_CURRENCY_DEFAULT_TAX action', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const lastAction: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CURRENCY_DEFAULT_TAX,
                originalMessage: {oldName: 'Standard Rate', newName: 'Reduced Rate'},
            };
            const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(result?.alternateText).toBe('changed the workspace currency default tax rate to "Reduced Rate" (previously "Standard Rate")');
        });

        it('returns the correct alternate text for UPDATE_FOREIGN_CURRENCY_DEFAULT_TAX action', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const lastAction: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FOREIGN_CURRENCY_DEFAULT_TAX,
                originalMessage: {oldName: 'Foreign Tax (15%)', newName: 'Foreign Tax (10%)'},
            };
            const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(result?.alternateText).toBe('changed the foreign currency default tax rate to "Foreign Tax (10%)" (previously "Foreign Tax (15%)")');
        });

        it('returns the correct alternate text for UPDATE_CATEGORY_TAX_RATE action', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const lastAction: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY_TAX_RATE,
                originalMessage: {
                    categoryName: 'Office Supplies',
                    oldTaxName: 'Tax Exempt',
                    oldTaxPercentage: '0%',
                    newTaxName: 'Tax Rate 1',
                    newTaxPercentage: '5%',
                },
            };
            const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(result?.alternateText).toBe('changed the "Office Supplies" category default tax rate to "Tax Rate 1 (5%)" (previously "Tax Exempt (0%)")');
        });

        it('returns the correct alternate text for UPDATE_REQUIRE_COMPANY_CARDS_ENABLED action', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const enabledAction: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRE_COMPANY_CARDS_ENABLED,
                originalMessage: {enabled: true},
            };
            const enabledReportActions: ReportActions = {[enabledAction.reportActionID]: enabledAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, enabledReportActions);
            });

            const enabledResult = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction: enabledAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(enabledResult?.alternateText).toBe('enabled the company card purchases requirement');

            const disabledAction: ReportAction = {
                ...createRandomReportAction(3),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRE_COMPANY_CARDS_ENABLED,
                originalMessage: {enabled: false},
            };
            const disabledReportActions: ReportActions = {[disabledAction.reportActionID]: disabledAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, disabledReportActions);
            });

            const disabledResult = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction: disabledAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(disabledResult?.alternateText).toBe('disabled the company card purchases requirement');
        });

        it('returns the correct alternate text for UPDATE_REQUIRES_CATEGORY action', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const enabledAction: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRES_CATEGORY,
                originalMessage: {enabled: true},
            };
            const enabledReportActions: ReportActions = {[enabledAction.reportActionID]: enabledAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, enabledReportActions);
            });

            const enabledResult = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction: enabledAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(enabledResult?.alternateText).toBe('enabled the expense categorization requirement');

            const disabledAction: ReportAction = {
                ...createRandomReportAction(3),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRES_CATEGORY,
                originalMessage: {enabled: false},
            };
            const disabledReportActions: ReportActions = {[disabledAction.reportActionID]: disabledAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, disabledReportActions);
            });

            const disabledResult = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction: disabledAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(disabledResult?.alternateText).toBe('disabled the expense categorization requirement');
        });

        it('returns the correct alternate text for UPDATE_CUSTOM_UNIT_RATE action', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const action: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                originalMessage: {
                    customUnitName: 'Distance',
                    customUnitRateName: 'Default Rate',
                    updatedField: 'taxClaimablePercentage',
                    oldValue: 0.5,
                    newValue: 0.7,
                },
            };
            const reportActions: ReportActions = {[action.reportActionID]: action};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction: action,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(result?.alternateText).toBe('changed the tax reclaimable portion on the distance rate "Default Rate" to "70%" (previously "50%")');
        });

        it('returns the correct alternate text for UPDATE_REQUIRES_TAG action', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const enabledAction: ReportAction = {
                ...createRandomReportAction(4),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRES_TAG,
                originalMessage: {enabled: true},
            };
            const enabledReportActions: ReportActions = {[enabledAction.reportActionID]: enabledAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, enabledReportActions);
            });

            const enabledResult = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction: enabledAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(enabledResult?.alternateText).toBe('enabled the expense tagging requirement');

            const disabledAction: ReportAction = {
                ...createRandomReportAction(5),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRES_TAG,
                originalMessage: {enabled: false},
            };
            const disabledReportActions: ReportActions = {[disabledAction.reportActionID]: disabledAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, disabledReportActions);
            });

            const disabledResult = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction: disabledAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(disabledResult?.alternateText).toBe('disabled the expense tagging requirement');
        });

        it('returns the correct alternate text for UPDATE_GLOBAL_REIMBURSEMENTS_FX_PREFERENCE action', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const companyPaysAction: ReportAction = {
                ...createRandomReportAction(6),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_GLOBAL_REIMBURSEMENTS_FX_PREFERENCE,
                originalMessage: {preference: CONST.POLICY.GLOBAL_REIMBURSEMENT_FX_PREFERENCE.COMPANY},
            };
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {[companyPaysAction.reportActionID]: companyPaysAction});
            });

            const companyPaysResult = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction: companyPaysAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(companyPaysResult?.alternateText).toBe('updated the currency conversion fee setting to "Company pays"');

            const employeePaysAction: ReportAction = {
                ...createRandomReportAction(7),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_GLOBAL_REIMBURSEMENTS_FX_PREFERENCE,
                originalMessage: {preference: CONST.POLICY.GLOBAL_REIMBURSEMENT_FX_PREFERENCE.EMPLOYEE},
            };
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {[employeePaysAction.reportActionID]: employeePaysAction});
            });

            const employeePaysResult = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction: employeePaysAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(employeePaysResult?.alternateText).toBe('updated the currency conversion fee setting to "Employee pays"');
        });

        it('returns the correct alternate text for UPDATE_OVER_LIMIT_FORWARDS_TO action', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const member = {email: 'member@example.com', name: 'Member', accountID: 100};
            const approver = {email: 'approver@example.com', name: 'Approver', accountID: 200};
            const setAction: ReportAction = {
                ...createRandomReportAction(6),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OVER_LIMIT_FORWARDS_TO,
                originalMessage: {member, overLimitForwardsTo: approver, limit: 10000, currency: 'USD'},
            };
            const setReportActions: ReportActions = {[setAction.reportActionID]: setAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, setReportActions);
            });

            const setResult = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction: setAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(setResult?.alternateText).toBe('set the approval workflow for member@example.com to forward reports over $100.00 to approver@example.com');

            const removedAction: ReportAction = {
                ...createRandomReportAction(7),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OVER_LIMIT_FORWARDS_TO,
                originalMessage: {member, previousOverLimitForwardsTo: approver, previousLimit: 10000, currency: 'USD'},
            };
            const removedReportActions: ReportActions = {[removedAction.reportActionID]: removedAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, removedReportActions);
            });

            const removedResult = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction: removedAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(removedResult?.alternateText).toBe(
                'changed the approval workflow for member@example.com to stop forwarding reports over $100.00 (previously forwarded to approver@example.com)',
            );
        });

        it('returns the correct alternate text for UPDATE_APPROVAL_LIMIT action', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const action: ReportAction = {
                ...createRandomReportAction(8),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_APPROVAL_LIMIT,
                originalMessage: {
                    member: {email: 'member@example.com', name: 'Member', accountID: 100},
                    limit: 20000,
                    previousLimit: 10000,
                    currency: 'USD',
                },
            };
            const reportActions: ReportActions = {[action.reportActionID]: action};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction: action,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(result?.alternateText).toBe('changed the approval workflow for member@example.com to forward reports over $200.00 (previously $100.00)');
        });

        it('returns the correct alternate text for UPDATE_AUTO_HARVESTING action', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const enabledAction: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_HARVESTING,
                originalMessage: {value: true},
            };
            const enabledReportActions: ReportActions = {[enabledAction.reportActionID]: enabledAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, enabledReportActions);
            });

            const enabledResult = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                formatPhoneNumber,
                lastAction: enabledAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                rules: undefined,
            });

            expect(enabledResult?.alternateText).toBe('enabled submissions');

            const disabledAction: ReportAction = {
                ...createRandomReportAction(3),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_HARVESTING,
                originalMessage: {value: false},
            };
            const disabledReportActions: ReportActions = {[disabledAction.reportActionID]: disabledAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, disabledReportActions);
            });

            const disabledResult = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                formatPhoneNumber,
                lastAction: disabledAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                rules: undefined,
            });

            expect(disabledResult?.alternateText).toBe('disabled submissions');
        });

        it('returns the correct alternate text for ADD_CARD_FEED action', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const lastAction: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CARD_FEED,
                originalMessage: {feedName: 'Visa Commercial'},
            };
            const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(result?.alternateText).toBe('added card feed "Visa Commercial"');
        });

        it('returns the correct alternate text for DELETE_CARD_FEED action', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const lastAction: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CARD_FEED,
                originalMessage: {feedName: 'Amex Corporate'},
            };
            const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(result?.alternateText).toBe('removed card feed "Amex Corporate"');
        });

        it('returns the correct alternate text for RENAME_CARD_FEED action', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const lastAction: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.RENAME_CARD_FEED,
                originalMessage: {oldName: 'Old Feed', newName: 'New Feed'},
            };
            const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(result?.alternateText).toBe('renamed card feed to "New Feed" (previously "Old Feed")');
        });

        it('returns the correct alternate text for ASSIGN_COMPANY_CARD action', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const lastAction: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ASSIGN_COMPANY_CARD,
                originalMessage: {email: 'user@example.com', feedName: 'US Bank', cardLastFour: '1234'},
            };
            const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(result?.alternateText).toBe('assigned user@example.com "US Bank" company card ending in 1234');
        });

        it('returns the correct alternate text for UNASSIGN_COMPANY_CARD action', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const lastAction: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UNASSIGN_COMPANY_CARD,
                originalMessage: {email: 'user@example.com', feedName: 'US Bank', cardLastFour: '5678'},
            };
            const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(result?.alternateText).toBe('unassigned user@example.com "US Bank" company card ending in 5678');
        });

        it('returns the correct alternate text for UPDATE_CARD_FEED_LIABILITY action', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const lastAction: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_LIABILITY,
                originalMessage: {feedName: 'Visa Commercial', liabilityType: CONST.TRANSACTION.LIABILITY_TYPE.ALLOW},
            };
            const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(result?.alternateText).toBe('enabled cardholders to delete card transactions for card feed "Visa Commercial"');
        });

        it('returns the correct alternate text for UPDATE_CARD_FEED_STATEMENT_PERIOD action', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const lastAction: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_STATEMENT_PERIOD,
                originalMessage: {feedName: 'Visa Commercial', statementPeriodEndDay: '15', previousStatementPeriodEndDay: '20'},
            };
            const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(result?.alternateText).toBe('changed card feed "Visa Commercial" statement period end day to "15" (previously "20")');
        });

        it('returns @Hidden as an alternate text if the last action mentioned account has no name', async () => {
            // When a report has last action with mention of an account that has no name
            const report: Report = {
                ...createRandomReport(4, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                lastMessageText: '@unexisting@gmail.com',
                lastVisibleActionCreated: '2025-01-20 12:30:03.784',
            };

            const mentionedAccountID = 19797552;
            const lastAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT> = {
                ...createRandomReportAction(2),
                message: [
                    {
                        html: `<mention-user accountID="${mentionedAccountID}"/>`,
                        text: '@unexisting@gmal.com',
                        type: 'COMMENT',
                        whisperedTo: [],
                    },
                ],
                originalMessage: {
                    html: `<mention-user accountID="${mentionedAccountID}"/>`,
                    whisperedTo: [],
                    lastModified: '2025-05-01 13:23:25.209',
                    mentionedAccountIDs: [mentionedAccountID],
                },
                pendingAction: undefined,
                previousMessage: undefined,
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                actorAccountID: 119086,
                person: [
                    {
                        type: 'TEXT',
                        style: 'strong',
                        text: 'f50',
                    },
                ],
            };
            const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[mentionedAccountID]: {accountID: mentionedAccountID, firstName: '', lastName: ''}});
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            // Then the alternate text should show @Hidden.
            expect(result?.alternateText).toBe(`f50: @Hidden`);
        });

        describe('Alternative text', () => {
            afterEach(async () => {
                await act(async () => {
                    await Onyx.clear();
                });
                await waitForBatchedUpdatesWithAct();
            });
            it('The text should not contain the policy name at prefix if the report is not related to a workspace', async () => {
                const policy: Policy = {
                    ...createRandomPolicy(1),
                    role: CONST.POLICY.ROLE.ADMIN,
                    pendingAction: null,
                };
                const report: Report = {
                    ...createRandomReport(1, undefined),
                    policyID: CONST.POLICY.ID_FAKE,
                };
                const reportNameValuePairs = {};

                await act(async () => {
                    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);
                    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}2`, {
                        ...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM),
                        role: CONST.POLICY.ROLE.ADMIN,
                        pendingAction: null,
                    });
                });

                const optionData = SidebarUtils.getOptionData({
                    lastOriginalAction: undefined,
                    dateFnsLocale: undefined,
                    report,
                    reportAttention: undefined,
                    reportStatus: undefined,
                    isReportEmpty: undefined,
                    reportNameValuePairs,
                    personalDetails: {},
                    policy,
                    invoiceReceiverPolicy: undefined,
                    parentReportAction: undefined,
                    conciergeReportID: '',
                    lastMessageTextFromReport: 'test message',
                    oneTransactionThreadReport: undefined,
                    card: undefined,
                    lastAction: undefined,
                    translate: translateLocal,
                    convertToDisplayString,
                    convertToDisplayStringWithoutCurrency,
                    localeCompare,
                    lastActionReport: undefined,
                    isReportArchived: undefined,
                    currentUserAccountID: 0,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    rules: undefined,
                });

                expect(optionData?.alternateText).toBe(`test message`);
            });
            it("The text should not contain the last actor's name at prefix if the report is archived.", async () => {
                const policy: Policy = {
                    ...createRandomPolicy(1),
                    role: CONST.POLICY.ROLE.ADMIN,
                    pendingAction: null,
                };
                const report: Report = {
                    ...createRandomReport(2, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                    policyID: policy.id,
                    policyName: policy.name,
                    type: CONST.REPORT.TYPE.CHAT,
                    lastActorAccountID: 1,
                };
                const reportNameValuePairs = {
                    private_isArchived: DateUtils.getDBTime(),
                };

                await act(async () => {
                    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);
                });

                const optionData = SidebarUtils.getOptionData({
                    lastOriginalAction: undefined,
                    dateFnsLocale: undefined,
                    report,
                    reportAttention: undefined,
                    reportStatus: undefined,
                    isReportEmpty: undefined,
                    reportNameValuePairs,
                    personalDetails: LHNTestUtils.fakePersonalDetails,
                    policy,
                    invoiceReceiverPolicy: undefined,
                    parentReportAction: undefined,
                    conciergeReportID: '',
                    lastMessageTextFromReport: 'test message',
                    oneTransactionThreadReport: undefined,
                    card: undefined,
                    lastAction: undefined,
                    translate: translateLocal,
                    convertToDisplayString,
                    convertToDisplayStringWithoutCurrency,
                    localeCompare,
                    isReportArchived: true,
                    lastActionReport: undefined,
                    currentUserAccountID: 0,
                    currentUserLogin: CURRENT_USER_LOGIN,

                    reportAttributesDerived: undefined,
                    formatPhoneNumber,
                    rules: undefined,
                });

                expect(optionData?.alternateText).toBe(`test message`);
            });
            it('The text should not contain the policy name at prefix if we only have a workspace', async () => {
                const policy: Policy = {
                    ...createRandomPolicy(1),
                    role: CONST.POLICY.ROLE.ADMIN,
                    pendingAction: null,
                };
                const report: Report = {
                    ...createRandomReport(2, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                    policyID: policy.id,
                    policyName: policy.name,
                    type: CONST.REPORT.TYPE.CHAT,
                };
                const reportNameValuePairs = {};

                await act(async () => {
                    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);
                });

                const optionData = SidebarUtils.getOptionData({
                    lastOriginalAction: undefined,
                    dateFnsLocale: undefined,
                    report,
                    reportAttention: undefined,
                    reportStatus: undefined,
                    isReportEmpty: undefined,
                    reportNameValuePairs,
                    personalDetails: {},
                    policy,
                    invoiceReceiverPolicy: undefined,
                    parentReportAction: undefined,
                    conciergeReportID: '',
                    lastMessageTextFromReport: 'test message',
                    oneTransactionThreadReport: undefined,
                    card: undefined,
                    lastAction: undefined,
                    translate: translateLocal,
                    convertToDisplayString,
                    convertToDisplayStringWithoutCurrency,
                    localeCompare,
                    lastActionReport: undefined,
                    isReportArchived: undefined,
                    currentUserAccountID: 0,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    rules: undefined,
                });

                expect(optionData?.alternateText).toBe(`test message`);
            });

            it('For policy expense chat whose last action is a report preview linked to an expense report with non-reimbursable transaction the LHN text should be the report name', async () => {
                const policy: Policy = {
                    ...createRandomPolicy(1),
                    role: CONST.POLICY.ROLE.ADMIN,
                    pendingAction: null,
                };
                const policyExpenseChat: Report = {
                    ...createRandomReport(2, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                    policyID: policy.id,
                    policyName: policy.name,
                    type: CONST.REPORT.TYPE.CHAT,
                };
                const reportNameValuePairs = {};
                const lastReportPreviewAction = {
                    action: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                    actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                    childReportName: 'Expense Report 2025-07-10',
                    childReportID: '5186125925096828',
                    created: '2025-07-10 17:45:31.448',
                    reportActionID: '7425617950691586420',
                    shouldShow: true,
                    message: [
                        {
                            type: 'COMMENT',
                            html: 'a owes ETB 5.00',
                            text: 'a owes ETB 5.00',
                            isEdited: false,
                            whisperedTo: [],
                            isDeletedParentAction: false,
                            deleted: '',
                            reactions: [],
                        },
                    ],
                    originalMessage: {
                        linkedReportID: '5186125925096828',
                        actionableForAccountIDs: [20232605],
                        isNewDot: true,
                        lastModified: '2025-07-10 17:45:53.635',
                    },
                    person: [
                        {
                            type: 'TEXT',
                            style: 'strong',
                            text: 'f100',
                        },
                    ],
                    parentReportID: policyExpenseChat.reportID,
                };

                const policyExpenseChatActions: ReportActions = {[lastReportPreviewAction.reportActionID]: lastReportPreviewAction};
                const iouReport = {
                    reportName: 'Expense Report 2025-07-10',
                    reportID: '5186125925096828',
                    policyID: policy.id,
                    type: 'expense',
                    currency: 'ETB',
                    ownerAccountID: 20232605,
                    total: -500,
                    nonReimbursableTotal: -500,
                    parentReportID: policyExpenseChat.reportID,
                    parentReportActionID: lastReportPreviewAction.reportActionID,
                    chatReportID: policyExpenseChat.reportID,
                } as Report;
                const iouAction = {
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    reportID: '5186125925096828',
                    originalMessage: {
                        amount: -200,
                        currency: 'ETB',
                        type: 'track',
                        participantAccountIDs: [20232605],
                    },
                    reportActionID: '8964283462949622660',
                    shouldShow: true,
                    created: '2025-07-10 17:45:34.865',
                    message: [
                        {
                            type: 'COMMENT',
                            html: 'tracked ETB 2.00',
                            text: 'tracked ETB 2.00',
                            isEdited: false,
                            whisperedTo: [],
                            isDeletedParentAction: false,
                            deleted: '',
                            reactions: [],
                        },
                    ],
                    parentReportID: iouReport.reportID,
                };
                const iouReportActions: ReportActions = {[iouAction.reportActionID]: iouAction};
                const transaction = {
                    transactionID: '4766156517568983315',
                    amount: -300,
                    currency: 'ETB',
                    reportID: iouReport.reportID,
                    reimbursable: false,
                    isLoading: false,
                };

                await act(async () => {
                    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${policyExpenseChat.reportID}`, policyExpenseChat);
                    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${policyExpenseChat.reportID}`, policyExpenseChatActions);
                    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
                    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`, iouReportActions);
                    await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
                });

                const mockReportAttributesDerived: ReportNamesDerivedValue = {
                    [iouReport.reportID]: {
                        reportName: iouReport.reportName ?? '',
                    },
                };

                const optionData = SidebarUtils.getOptionData({
                    lastOriginalAction: undefined,
                    dateFnsLocale: undefined,
                    report: policyExpenseChat,
                    reportAttention: undefined,
                    reportStatus: undefined,
                    isReportEmpty: undefined,
                    reportNameValuePairs,
                    personalDetails: {},
                    policy,
                    invoiceReceiverPolicy: undefined,
                    parentReportAction: undefined,
                    conciergeReportID: '',
                    oneTransactionThreadReport: undefined,
                    card: undefined,
                    lastAction: lastReportPreviewAction,
                    translate: translateLocal,
                    convertToDisplayString,
                    convertToDisplayStringWithoutCurrency,
                    localeCompare,
                    lastActionReport: undefined,
                    isReportArchived: undefined,
                    currentUserAccountID: 0,

                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,

                    reportAttributesDerived: mockReportAttributesDerived,
                    rules: undefined,
                });

                expect(optionData?.alternateText).toBe(formatReportLastMessageText(iouReport.reportName));
            });

            it('The text should contain the policy name at prefix if we have multiple workspace and the report is related to a workspace', async () => {
                const policy: Policy = {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    role: CONST.POLICY.ROLE.ADMIN,
                    pendingAction: null,
                };
                const report: Report = {
                    ...createRandomReport(3, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                    policyID: '1',
                    policyName: policy.name,
                };
                const reportNameValuePairs = {};

                await act(async () => {
                    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);
                    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}2`, {
                        ...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM),
                        role: CONST.POLICY.ROLE.ADMIN,
                        pendingAction: null,
                    });
                });

                const optionData = SidebarUtils.getOptionData({
                    lastOriginalAction: undefined,
                    dateFnsLocale: undefined,
                    report,
                    reportAttention: undefined,
                    reportStatus: undefined,
                    isReportEmpty: undefined,
                    reportNameValuePairs,
                    personalDetails: {},
                    policy,
                    invoiceReceiverPolicy: undefined,
                    parentReportAction: undefined,
                    conciergeReportID: '',
                    lastMessageTextFromReport: 'test message',
                    oneTransactionThreadReport: undefined,
                    card: undefined,
                    lastAction: undefined,
                    translate: translateLocal,
                    convertToDisplayString,
                    convertToDisplayStringWithoutCurrency,
                    localeCompare,
                    lastActionReport: undefined,
                    isReportArchived: undefined,
                    currentUserAccountID: 0,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    rules: undefined,
                });

                expect(optionData?.alternateText).toBe(`${policy.name} ${CONST.DOT_SEPARATOR} test message`);
            });
            it('returns the last action message as an alternate text if the action is INVITE_TO_ROOM type', async () => {
                // When a report has last action of INVITE_TO_ROOM type
                const policy: Policy = {
                    ...createRandomPolicy(1),
                    role: CONST.POLICY.ROLE.ADMIN,
                    pendingAction: null,
                };
                const session = {
                    authToken: 'sensitive-auth-token',
                    encryptedAuthToken: 'sensitive-encrypted-token',
                    email: 'user@example.com',
                    accountID: 12345,
                };
                const report: Report = {
                    ...createRandomReport(4, CONST.REPORT.CHAT_TYPE.POLICY_ROOM),
                    lastMessageHtml: 'invited 1 user',
                    lastMessageText: 'invited 1 user',
                    lastVisibleActionCreated: '2025-01-20 12:30:03.784',
                    participants: {
                        '12345': {
                            notificationPreference: 'daily',
                            role: 'admin',
                        },
                    },
                    policyID: '1',
                };
                const lastAction: ReportAction = {
                    ...createRandomReportAction(2),
                    message: [
                        {
                            type: 'COMMENT',
                            html: '<muted-text>invited <mention-user accountID=19268914></mention-user></muted-text>',
                            text: 'invited',
                            isEdited: false,
                            whisperedTo: [],
                            isDeletedParentAction: false,
                            deleted: '',
                        },
                    ],
                    originalMessage: {
                        lastModified: '2025-03-04 10:32:10.416',
                        targetAccountIDs: [19268914],
                    },
                    actorAccountID: 12345,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.INVITE_TO_ROOM,
                };
                const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
                await act(async () => {
                    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
                    await Onyx.set(ONYXKEYS.SESSION, session);
                    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}1`, policy);
                });
                const result = SidebarUtils.getOptionData({
                    lastOriginalAction: undefined,
                    dateFnsLocale: undefined,
                    report,
                    reportAttention: undefined,
                    reportStatus: undefined,
                    isReportEmpty: undefined,
                    reportNameValuePairs: {},
                    personalDetails: {},
                    policy: undefined,
                    invoiceReceiverPolicy: undefined,
                    parentReportAction: undefined,
                    conciergeReportID: '',
                    oneTransactionThreadReport: undefined,
                    card: undefined,
                    translate: translateLocal,
                    convertToDisplayString,
                    convertToDisplayStringWithoutCurrency,
                    localeCompare,
                    lastAction,
                    lastActionReport: undefined,
                    isReportArchived: undefined,
                    currentUserAccountID: session.accountID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    rules: undefined,
                });

                // Then the alternate text should be equal to the message of the last action prepended with the last actor display name.
                expect(result?.alternateText).toBe(`You: invited 1 member`);
            });
            it('returns the last action message as an alternate text if the action is MOVED type', async () => {
                const report: Report = {
                    ...createRandomReport(4, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                    pendingAction: null,
                    isOwnPolicyExpenseChat: true,
                };
                const lastAction: ReportAction = {
                    ...createRandomReportAction(2),
                    message: [
                        {
                            type: 'COMMENT',
                            html: "moved this report to the <a href='https://new.expensify.com/r/1325702002189143' target='_blank' rel='noreferrer noopener'>Three&#039;s Workspace</a> workspace",
                            text: "moved this report to the Three's Workspace workspace",
                        },
                    ],
                    originalMessage: {
                        whisperedTo: [],
                        toPolicyID: '12345',
                    },
                    actionName: CONST.REPORT.ACTIONS.TYPE.MOVED,
                    created: DateUtils.getDBTime(),
                    lastModified: DateUtils.getDBTime(),
                    shouldShow: true,
                    pendingAction: null,
                };

                const session = {
                    authToken: 'sensitive-auth-token',
                    encryptedAuthToken: 'sensitive-encrypted-token',
                    email: 'user@example.com',
                    accountID: 2,
                };

                const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
                await Onyx.set(ONYXKEYS.SESSION, session);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}12345`, {
                    name: "Three's Workspace",
                });

                const result = SidebarUtils.getOptionData({
                    lastOriginalAction: undefined,
                    dateFnsLocale: undefined,
                    report,
                    reportAttention: undefined,
                    reportStatus: undefined,
                    isReportEmpty: undefined,
                    reportNameValuePairs: {},
                    personalDetails: {},
                    policy: undefined,
                    invoiceReceiverPolicy: undefined,
                    parentReportAction: undefined,
                    conciergeReportID: '',
                    oneTransactionThreadReport: undefined,
                    card: undefined,
                    translate: translateLocal,
                    convertToDisplayString,
                    convertToDisplayStringWithoutCurrency,
                    localeCompare,
                    lastAction,
                    lastActionReport: undefined,
                    isReportArchived: undefined,
                    currentUserAccountID: session.accountID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    rules: undefined,
                });

                expect(result?.alternateText).toBe(`You: moved this report to the Three's Workspace workspace`);
            });

            it('shows "You:" prefix in a 1:1 chat when report actions are not loaded yet (cold start scenario)', async () => {
                const session = {
                    authToken: 'sensitive-auth-token',
                    encryptedAuthToken: 'sensitive-encrypted-token',
                    email: 'user@example.com',
                    accountID: 2,
                };

                const report: Report = {
                    ...createRandomReport(9999, undefined),
                    type: CONST.REPORT.TYPE.CHAT,
                    lastMessageText: 'someMessage',
                    lastMessageHtml: 'someMessage',
                    lastActorAccountID: session.accountID,
                    lastActionType: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    participants: {
                        [session.accountID]: {notificationPreference: 'always'},
                        3: {notificationPreference: 'always'},
                    },
                };

                await act(async () => {
                    await Onyx.set(ONYXKEYS.SESSION, session);
                    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);

                    // Note: We intentionally do NOT set REPORT_ACTIONS to simulate cold start
                    // where report actions haven't been loaded yet
                });

                const result = SidebarUtils.getOptionData({
                    lastOriginalAction: undefined,
                    dateFnsLocale: undefined,
                    report,
                    reportAttention: undefined,
                    reportStatus: undefined,
                    isReportEmpty: undefined,
                    reportNameValuePairs: {},
                    personalDetails: {
                        [session.accountID]: {accountID: session.accountID},
                    },
                    policy: undefined,
                    invoiceReceiverPolicy: undefined,
                    parentReportAction: undefined,
                    conciergeReportID: '',
                    oneTransactionThreadReport: undefined,
                    card: undefined,
                    translate: translateLocal,
                    convertToDisplayString,
                    convertToDisplayStringWithoutCurrency,
                    localeCompare,
                    lastAction: undefined,
                    lastActionReport: undefined,
                    isReportArchived: undefined,
                    lastMessageTextFromReport: report.lastMessageText,
                    currentUserAccountID: session.accountID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    rules: undefined,
                });

                expect(result?.alternateText).toBe('You: someMessage');
            });

            it('returns the last action message as an alternate text if the expense report is the one expense report', async () => {
                const session = {
                    accountID: 123,
                };

                const IOUTransactionID = `${ONYXKEYS.COLLECTION.TRANSACTION}TRANSACTION_IOU` as const;

                iouReportR14932.reportID = '5';
                chatReportR14932.reportID = '6';

                const report: Report = {
                    ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                    pendingAction: null,
                    isOwnPolicyExpenseChat: true,
                    parentReportID: iouReportR14932.reportID,
                    parentReportActionID: mockIOUAction.reportActionID,
                    lastActorAccountID: undefined,
                };

                const originalMessage = getOriginalMessage<typeof CONST.REPORT.ACTIONS.TYPE.IOU>(mockIOUAction);
                if (!originalMessage) {
                    throw new Error('Expected IOU original message');
                }
                const linkedCreateAction: ReportAction = {
                    ...mockIOUAction,
                    originalMessage: {...originalMessage, IOUTransactionID},
                    childReportID: report.reportID,
                    reportActionID: '3',
                };

                const lastAction: ReportAction = {
                    ...createRandomReportAction(1),
                    reportID: iouReportR14932.reportID,
                    message: [
                        {
                            type: 'COMMENT',
                            html: 'test action',
                            text: 'test action',
                        },
                    ],
                    originalMessage: {
                        whisperedTo: [],
                    },

                    created: DateUtils.getDBTime(),
                    lastModified: DateUtils.getDBTime(),
                    shouldShow: true,
                    pendingAction: null,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    actorAccountID: session.accountID,
                };

                await act(async () => {
                    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportR14932.reportID}`, iouReportR14932);
                    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportR14932.reportID}`, chatReportR14932);
                    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportR14932.reportID}`, {
                        [linkedCreateAction.reportActionID]: linkedCreateAction,
                        [lastAction.reportActionID]: lastAction,
                    });
                    await Onyx.set(ONYXKEYS.DERIVED.VISIBLE_REPORT_ACTIONS, {
                        [iouReportR14932.reportID]: {
                            [linkedCreateAction.reportActionID]: true,
                            [lastAction.reportActionID]: true,
                        },
                    });
                });

                const result = SidebarUtils.getOptionData({
                    lastOriginalAction: undefined,
                    dateFnsLocale: undefined,
                    report: {...iouReportR14932, lastActorAccountID: session.accountID},
                    reportAttention: undefined,
                    reportStatus: undefined,
                    isReportEmpty: undefined,
                    reportNameValuePairs: {},
                    personalDetails: {},
                    policy: undefined,
                    invoiceReceiverPolicy: undefined,
                    parentReportAction: undefined,
                    conciergeReportID: '',
                    oneTransactionThreadReport: undefined,
                    card: undefined,
                    translate: translateLocal,
                    convertToDisplayString,
                    convertToDisplayStringWithoutCurrency,
                    localeCompare,
                    lastAction,
                    lastActionReport: undefined,
                    isReportArchived: undefined,
                    currentUserAccountID: session.accountID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    visibleReportActionsData: {
                        [iouReportR14932.reportID]: {
                            [linkedCreateAction.reportActionID]: true,
                            [lastAction.reportActionID]: true,
                        },
                    },
                    formatPhoneNumber,
                    rules: undefined,
                });

                expect(result?.alternateText).toBe(`You: ${getReportActionMessageText(lastAction)}`);
            });

            it('uses the 2nd-last visible message as alternateText when the latest action is a deleted IOU', async () => {
                const MOCK_REPORT: Report = {
                    reportID: '1',
                    ownerAccountID: 12345,
                    chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                    stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                    policyID: '6',
                };

                const MOCK_REPORTS: ReportCollectionDataSet = {
                    [`${ONYXKEYS.COLLECTION.REPORT}${MOCK_REPORT.reportID}` as const]: MOCK_REPORT,
                };
                const lastAction: ReportAction = {
                    ...createRandomReportAction(1),
                    reportID: '1',
                    message: [
                        {
                            type: 'COMMENT',
                            html: 'test action',
                            text: 'test action',
                        },
                    ],
                    originalMessage: {
                        whisperedTo: [],
                    },

                    shouldShow: true,
                    pendingAction: null,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    actorAccountID: undefined,
                    created: '2025-07-25 07:38:54.211',
                };
                const deletedAction: ReportAction = {
                    ...createRandomReportAction(2),
                    reportID: '1',
                    actionName: 'IOU',
                    actorAccountID: 20337430,
                    automatic: false,
                    isAttachmentOnly: false,
                    originalMessage: {
                        amount: 100,
                        comment: '',
                        currency: 'VND',
                        IOUTransactionID: '7823889167761419930',
                        type: 'track',
                        participantAccountIDs: [20337430, 0],
                        lastModified: '2025-07-25 07:39:02.550',
                        deleted: '2025-07-25 07:39:02.550',
                        html: '',
                    },
                    message: [
                        {
                            type: '',
                            text: '',
                            isDeletedParentAction: true,
                        },
                    ],
                    reportActionID: '869069913568459256',
                    shouldShow: true,
                    created: '2025-07-25 07:38:54.311',
                    person: [
                        {
                            style: 'strong',
                            text: '123',
                            type: 'TEXT',
                        },
                    ],
                    avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_21.png',
                    childReportID: '3044322706237838',
                    lastModified: '2025-07-25 07:39:02.550',
                    childCommenterCount: 1,
                    childLastVisibleActionCreated: '2025-07-25 07:38:47.598',
                    childOldestFourAccountIDs: '20337430',
                    childStateNum: 0,
                    childStatusNum: 0,
                    childType: 'chat',
                    childVisibleActionCount: 1,
                    timestamp: 1753429134,
                    reportActionTimestamp: 1753429134311,
                    whisperedToAccountIDs: [],
                    childReportNotificationPreference: 'always',
                };
                const MOCK_REPORT_ACTIONS: ReportActions = {
                    [lastAction.reportActionID]: lastAction,
                    [deletedAction.reportActionID]: deletedAction,
                };

                await act(async () => {
                    await Onyx.multiSet({
                        [ONYXKEYS.SESSION]: {
                            accountID: 12345,
                        },
                        ...MOCK_REPORTS,

                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${MOCK_REPORT.reportID}` as const]: MOCK_REPORT_ACTIONS,
                    });
                });

                const result = SidebarUtils.getOptionData({
                    lastOriginalAction: undefined,
                    dateFnsLocale: undefined,
                    report: MOCK_REPORT,
                    reportAttention: undefined,
                    reportStatus: undefined,
                    isReportEmpty: undefined,
                    reportNameValuePairs: {},
                    personalDetails: {},
                    policy: undefined,
                    invoiceReceiverPolicy: undefined,
                    parentReportAction: undefined,
                    conciergeReportID: '',
                    oneTransactionThreadReport: undefined,
                    card: undefined,
                    translate: translateLocal,
                    convertToDisplayString,
                    convertToDisplayStringWithoutCurrency,
                    localeCompare,
                    lastAction,
                    lastActionReport: undefined,
                    isReportArchived: undefined,
                    lastMessageTextFromReport: 'test action',
                    currentUserAccountID: 0,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    rules: undefined,
                });

                expect(result?.alternateText).toContain(`${getReportActionMessageText(lastAction)}`);
            });

            it('uses adminAccountID as actor if last action is an admin-submit report action', async () => {
                const report: Report = {
                    ...createRandomReport(0, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                    isOwnPolicyExpenseChat: true,
                };
                const lastAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED> = {
                    ...createRandomReportAction(0),
                    person: [
                        {
                            type: 'TEXT',
                            style: 'normal',
                            text: 'Email One (on behalf of ',
                        },
                        {
                            type: 'TEXT',
                            style: 'strong',
                            text: 'Email Two',
                        },
                        {
                            type: 'TEXT',
                            style: 'normal',
                            text: ' via admin-submit)',
                        },
                    ],
                    actorAccountID: 2,
                    message: [
                        {
                            type: 'TEXT',
                            style: 'normal',
                            text: 'submitted $5.00',
                        },
                    ],
                    originalMessage: {
                        admin: 'email1@test.com',
                        adminAccountID: 1,
                        amount: 500,
                        cc: '',
                        currency: 'USD',
                        message: '',
                        to: 'email1@test.com',
                        workflow: CONST.POLICY.APPROVAL_MODE.BASIC,
                    },
                    previousMessage: undefined,
                    automatic: false,
                    actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED,
                    shouldShow: true,
                    reportActionID: '6582129439308627259',
                    adminAccountID: 1,
                    whisperedToAccountIDs: [],
                };
                const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
                const PERSONAL_DETAILS = {
                    '1': {
                        accountID: 1,
                        login: 'email1@test.com',
                        firstName: 'One',
                    },
                    '2': {
                        accountID: 2,
                        login: 'email2@test.com',
                        firstName: 'Two',
                    },
                };
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
                await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, PERSONAL_DETAILS);
                const result = SidebarUtils.getOptionData({
                    lastOriginalAction: undefined,
                    dateFnsLocale: undefined,
                    report,
                    reportAttention: undefined,
                    reportStatus: undefined,
                    isReportEmpty: undefined,
                    reportNameValuePairs: {},
                    personalDetails: LHNTestUtils.fakePersonalDetails,
                    policy: undefined,
                    invoiceReceiverPolicy: undefined,
                    parentReportAction: undefined,
                    conciergeReportID: '',
                    oneTransactionThreadReport: undefined,
                    card: undefined,
                    translate: translateLocal,
                    convertToDisplayString,
                    convertToDisplayStringWithoutCurrency,
                    localeCompare,
                    lastAction,
                    lastActionReport: undefined,
                    isReportArchived: undefined,
                    currentUserAccountID: 0,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    rules: undefined,
                });

                expect(result?.alternateText).toBe(`One: submitted`);
            });

            it("should add current user prefix if the current user is the report's manager for report preview action in a DM chat", async () => {
                const dmChat: Report = {
                    ...createRandomReport(1, undefined),
                    type: CONST.REPORT.TYPE.CHAT,
                };
                const managerID = 123;
                const iouReportID = '2';
                const lastReportPreviewAction = {
                    action: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                    actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                    childManagerAccountID: managerID,
                    created: '2025-07-10 17:45:31.448',
                    reportActionID: '7425617950691586420',
                    shouldShow: true,
                    message: [
                        {
                            type: 'COMMENT',
                            html: 'a owes ETB 5.00',
                            text: 'a owes ETB 5.00',
                        },
                    ],
                    originalMessage: {linkedReportID: iouReportID},
                };

                const dmChatActions: ReportActions = {[lastReportPreviewAction.reportActionID]: lastReportPreviewAction};
                const iouReport = {
                    reportID: iouReportID,
                    type: CONST.REPORT.TYPE.IOU,
                    currency: 'ETB',
                    managerID,
                    total: -500,
                    parentReportID: dmChat.reportID,
                    parentReportActionID: lastReportPreviewAction.reportActionID,
                    chatReportID: dmChat.reportID,
                } as Report;
                const iouAction = {
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    reportID: iouReport.reportID,
                    originalMessage: {
                        amount: -200,
                        currency: iouReport.currency,
                        type: CONST.IOU.TYPE.CREATE,
                    },
                    reportActionID: '8964283462949622660',
                    shouldShow: true,
                    created: '2025-07-10 17:45:34.865',
                    message: [
                        {
                            type: 'COMMENT',
                            html: 'ETB 2.00 expense',
                            text: 'ETB 2.00 expense',
                        },
                    ],
                    parentReportID: iouReport.reportID,
                };
                const iouReportActions: ReportActions = {[iouAction.reportActionID]: iouAction};
                const transaction = {
                    transactionID: '4766156517568983315',
                    amount: -300,
                    currency: 'ETB',
                    reportID: iouReport.reportID,
                };
                const personalDetailList = {
                    [managerID]: {
                        accountID: managerID,
                        displayName: 'a',
                    },
                };

                await act(async () => {
                    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${dmChat.reportID}`, dmChatActions);
                    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
                    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`, iouReportActions);
                    await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
                    await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetailList);
                    await Onyx.set(ONYXKEYS.SESSION, {accountID: managerID});
                });

                const result = SidebarUtils.getOptionData({
                    lastOriginalAction: undefined,
                    dateFnsLocale: undefined,
                    report: dmChat,
                    reportAttention: undefined,
                    reportStatus: undefined,
                    isReportEmpty: undefined,
                    reportNameValuePairs: {},
                    personalDetails: personalDetailList,
                    policy: undefined,
                    invoiceReceiverPolicy: undefined,
                    parentReportAction: undefined,
                    conciergeReportID: '',
                    oneTransactionThreadReport: undefined,
                    card: undefined,
                    lastAction: lastReportPreviewAction,
                    translate: translateLocal,
                    convertToDisplayString,
                    convertToDisplayStringWithoutCurrency,
                    localeCompare,
                    lastActionReport: undefined,
                    isReportArchived: undefined,
                    currentUserAccountID: managerID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    rules: undefined,
                });

                const reportPreviewMessage = getReportPreviewMessage(
                    translateLocal,
                    convertToDisplayString,
                    {
                        reportOrID: iouReport,
                        iouReportAction: iouAction,
                        shouldConsiderScanningReceiptOrPendingRoute: true,
                        isPreviewMessageForParentChatReport: true,
                        policy: null,
                        isForListPreview: true,
                        originalReportAction: lastReportPreviewAction,
                        bankAccountList: undefined,
                    },
                    formatPhoneNumber,
                );
                expect(result?.alternateText).toBe(`${getLastActorDisplayName({accountID: managerID}, managerID, translateLocal, formatPhoneNumber)}: ${reportPreviewMessage}`);
            });

            it("shouldn't add current user prefix if the current user isn't the report's manager for report preview action in a DM chat", async () => {
                const dmChat: Report = {
                    ...createRandomReport(1, undefined),
                    type: CONST.REPORT.TYPE.CHAT,
                };
                const managerID = 123;
                const iouReportID = '2';
                const lastReportPreviewAction = {
                    action: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                    actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                    childManagerAccountID: managerID,
                    created: '2025-07-10 17:45:31.448',
                    reportActionID: '7425617950691586420',
                    shouldShow: true,
                    message: [
                        {
                            type: 'COMMENT',
                            html: 'a owes ETB 5.00',
                            text: 'a owes ETB 5.00',
                        },
                    ],
                    originalMessage: {linkedReportID: iouReportID},
                };

                const dmChatActions: ReportActions = {[lastReportPreviewAction.reportActionID]: lastReportPreviewAction};
                const iouReport = {
                    reportID: iouReportID,
                    type: CONST.REPORT.TYPE.IOU,
                    currency: 'ETB',
                    managerID,
                    total: -500,
                    parentReportID: dmChat.reportID,
                    parentReportActionID: lastReportPreviewAction.reportActionID,
                    chatReportID: dmChat.reportID,
                } as Report;
                const iouAction = {
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    reportID: iouReport.reportID,
                    originalMessage: {
                        amount: -200,
                        currency: iouReport.currency,
                        type: CONST.IOU.TYPE.CREATE,
                    },
                    reportActionID: '8964283462949622660',
                    shouldShow: true,
                    created: '2025-07-10 17:45:34.865',
                    message: [
                        {
                            type: 'COMMENT',
                            html: 'ETB 2.00 expense',
                            text: 'ETB 2.00 expense',
                        },
                    ],
                    parentReportID: iouReport.reportID,
                };
                const iouReportActions: ReportActions = {[iouAction.reportActionID]: iouAction};
                const transaction = {
                    transactionID: '4766156517568983315',
                    amount: -300,
                    currency: 'ETB',
                    reportID: iouReport.reportID,
                };
                const personalDetailList = {
                    [managerID]: {
                        accountID: 234,
                        displayName: 'a',
                    },
                };

                await act(async () => {
                    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${dmChat.reportID}`, dmChatActions);
                    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
                    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`, iouReportActions);
                    await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
                    await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetailList);
                    await Onyx.set(ONYXKEYS.SESSION, {accountID: managerID});
                });

                const result = SidebarUtils.getOptionData({
                    lastOriginalAction: undefined,
                    dateFnsLocale: undefined,
                    report: dmChat,
                    reportAttention: undefined,
                    reportStatus: undefined,
                    isReportEmpty: undefined,
                    reportNameValuePairs: {},
                    personalDetails: personalDetailList,
                    policy: undefined,
                    invoiceReceiverPolicy: undefined,
                    parentReportAction: undefined,
                    conciergeReportID: '',
                    oneTransactionThreadReport: undefined,
                    card: undefined,
                    lastAction: lastReportPreviewAction,
                    translate: translateLocal,
                    convertToDisplayString,
                    convertToDisplayStringWithoutCurrency,
                    localeCompare,
                    lastActionReport: undefined,
                    isReportArchived: undefined,
                    currentUserAccountID: managerID,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    rules: undefined,
                });

                const reportPreviewMessage = getReportPreviewMessage(
                    translateLocal,
                    convertToDisplayString,
                    {
                        reportOrID: iouReport,
                        iouReportAction: iouAction,
                        shouldConsiderScanningReceiptOrPendingRoute: true,
                        isPreviewMessageForParentChatReport: true,
                        policy: null,
                        isForListPreview: true,
                        originalReportAction: lastReportPreviewAction,
                        bankAccountList: undefined,
                    },
                    formatPhoneNumber,
                );
                expect(result?.alternateText).toBe(reportPreviewMessage);
            });
        });

        describe('conciergeReportID parameter', () => {
            it('returns isConciergeChat as true when conciergeReportID matches the report reportID', () => {
                // Given a report with a specific reportID
                const MOCK_REPORT: OnyxEntry<Report> = {
                    reportID: '123456',
                };
                const conciergeReportID = '123456';

                // When getOptionData is called with matching conciergeReportID
                const result = SidebarUtils.getOptionData({
                    lastOriginalAction: undefined,
                    dateFnsLocale: undefined,
                    report: MOCK_REPORT,
                    reportAttention: undefined,
                    reportStatus: undefined,
                    isReportEmpty: undefined,
                    reportNameValuePairs: {},
                    personalDetails: {},
                    policy: undefined,
                    parentReportAction: undefined,
                    conciergeReportID,
                    oneTransactionThreadReport: undefined,
                    card: undefined,
                    translate: translateLocal,
                    convertToDisplayString,
                    convertToDisplayStringWithoutCurrency,
                    localeCompare,
                    lastAction: undefined,
                    lastActionReport: undefined,
                    invoiceReceiverPolicy: undefined,
                    isReportArchived: undefined,
                    currentUserAccountID: 0,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    rules: undefined,
                });

                // Then isConciergeChat should be true
                expect(result?.isConciergeChat).toBe(true);
            });

            it('returns isConciergeChat as false when conciergeReportID does not match the report reportID', () => {
                // Given a report with a specific reportID
                const MOCK_REPORT: OnyxEntry<Report> = {
                    reportID: '123456',
                };
                const conciergeReportID = '999999';

                // When getOptionData is called with non-matching conciergeReportID
                const result = SidebarUtils.getOptionData({
                    lastOriginalAction: undefined,
                    dateFnsLocale: undefined,
                    report: MOCK_REPORT,
                    reportAttention: undefined,
                    reportStatus: undefined,
                    isReportEmpty: undefined,
                    reportNameValuePairs: {},
                    personalDetails: {},
                    policy: undefined,
                    parentReportAction: undefined,
                    conciergeReportID,
                    oneTransactionThreadReport: undefined,
                    card: undefined,
                    translate: translateLocal,
                    convertToDisplayString,
                    convertToDisplayStringWithoutCurrency,
                    localeCompare,
                    lastAction: undefined,
                    lastActionReport: undefined,
                    invoiceReceiverPolicy: undefined,
                    isReportArchived: undefined,
                    currentUserAccountID: 0,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    rules: undefined,
                });

                // Then isConciergeChat should be false
                expect(result?.isConciergeChat).toBe(false);
            });

            it('returns isConciergeChat as false when conciergeReportID is empty string', () => {
                // Given a report with a specific reportID
                const MOCK_REPORT: OnyxEntry<Report> = {
                    reportID: '123456',
                };

                // When getOptionData is called with empty conciergeReportID
                const result = SidebarUtils.getOptionData({
                    lastOriginalAction: undefined,
                    dateFnsLocale: undefined,
                    report: MOCK_REPORT,
                    reportAttention: undefined,
                    reportStatus: undefined,
                    isReportEmpty: undefined,
                    reportNameValuePairs: {},
                    personalDetails: {},
                    policy: undefined,
                    parentReportAction: undefined,
                    conciergeReportID: '',
                    oneTransactionThreadReport: undefined,
                    card: undefined,
                    translate: translateLocal,
                    convertToDisplayString,
                    convertToDisplayStringWithoutCurrency,
                    localeCompare,
                    lastAction: undefined,
                    lastActionReport: undefined,
                    invoiceReceiverPolicy: undefined,
                    isReportArchived: undefined,
                    currentUserAccountID: 0,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    rules: undefined,
                });

                // Then isConciergeChat should be false
                expect(result?.isConciergeChat).toBe(false);
            });
        });

        it('renders the UPDATE_MCC_GROUP_CATEGORY changelog with the friendly MCC group label as alternate text', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                lastVisibleActionCreated: '2026-04-22 12:30:03.784',
            };
            const lastAction: ReportAction = {
                ...createRandomReportAction(2),
                message: [{type: 'COMMENT', html: '', text: '', isDeletedParentAction: false, deleted: ''}],
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MCC_GROUP_CATEGORY,
                actorAccountID: 18921695,
                person: [{type: 'TEXT', style: 'strong', text: 'Admin'}],
                originalMessage: {
                    mccGroupName: 'Airlines',
                    oldCategory: 'Insurance',
                    newCategory: 'Travel',
                },
            };
            const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: CURRENT_USER_LOGIN,
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(result?.alternateText).toBe('changed the default spend category for "Airlines" to "Travel" (previously "Insurance")');
        });
    });

    describe('sortReportsToDisplayInLHN', () => {
        describe('categorizeReportsForLHN', () => {
            it('should categorize reports into correct groups', () => {
                const {reports} = createSidebarTestData();

                const reportsDrafts: Record<string, boolean> = {
                    '2': true,
                };

                // When the reports are categorized
                const result = _categorizeReportsForLHN(reports, reportsDrafts, undefined, new Set(['4']));

                // Then the reports are categorized into the correct groups
                expect(result.pinnedAndGBRReports).toHaveLength(1);
                expect(result.pinnedAndGBRReports.at(0)?.reportID).toBe('0');
                expect(result.errorReports).toHaveLength(1);
                expect(result.errorReports.at(0)?.reportID).toBe('1');
                expect(result.draftReports).toHaveLength(1);
                expect(result.draftReports.at(0)?.reportID).toBe('2');
                expect(result.nonArchivedReports).toHaveLength(1);
                expect(result.nonArchivedReports.at(0)?.reportID).toBe('3');
                expect(result.archivedReports).toHaveLength(1);
                expect(result.archivedReports.at(0)?.reportID).toBe('4');
            });

            it('should handle reports with requiresAttention flag', () => {
                // Given the reports are created
                const reports = createSidebarReportsCollection([
                    {
                        reportName: 'Attention Report',
                        isPinned: false,
                        hasErrorsOtherThanFailedReceipt: false,
                        requiresAttention: true,
                    },
                ]);

                // When the reports are categorized
                const result = _categorizeReportsForLHN(reports, undefined, undefined, undefined);

                // Then the reports are categorized into the correct groups
                expect(result.pinnedAndGBRReports).toHaveLength(1);
                expect(result.pinnedAndGBRReports.at(0)?.reportID).toBe('0');
            });

            it('should process reports with empty reportID', () => {
                // Given the reports are created
                const reports = createSidebarReportsCollection([
                    {
                        reportName: 'Valid Report',
                        isPinned: false,
                        hasErrorsOtherThanFailedReceipt: false,
                    },
                ]);

                // Given a report with empty reportID
                reports['1'] = {
                    ...createRandomReport(1, undefined),
                    reportID: '',
                    reportName: 'Invalid Report',
                    isPinned: false,
                    hasErrorsOtherThanFailedReceipt: false,
                };

                // When the reports are categorized
                const result = _categorizeReportsForLHN(reports, {}, undefined);

                // Then the reports are categorized into the correct groups
                expect(result.pinnedAndGBRReports).toHaveLength(0);
                expect(result.errorReports).toHaveLength(0);
                expect(result.draftReports).toHaveLength(0);
                expect(result.nonArchivedReports).toHaveLength(2);
                expect(result.nonArchivedReports.at(0)?.reportID).toBe('0');
                expect(result.nonArchivedReports.at(1)?.reportID).toBe('');
                expect(result.archivedReports).toHaveLength(0);
            });

            it('should handle empty reports object', () => {
                // Given the reports are empty
                const result = _categorizeReportsForLHN({}, {}, undefined);

                // Then the reports are categorized into the correct groups
                expect(result.pinnedAndGBRReports).toHaveLength(0);
                expect(result.errorReports).toHaveLength(0);
                expect(result.draftReports).toHaveLength(0);
                expect(result.nonArchivedReports).toHaveLength(0);
                expect(result.archivedReports).toHaveLength(0);
            });
        });

        describe('sortCategorizedReports', () => {
            const mockLocaleCompare = (a: string, b: string) => a.localeCompare(b);

            it('should sort folded accented names with the fast sort key', () => {
                // Given reports whose accented names are folded before their sort keys are compared
                const categories = {
                    pinnedAndGBRReports: [
                        {reportID: '1', displayName: 'Nuevo Budget', sortKey: _buildSortKey('Nuevo Budget')},
                        {reportID: '2', displayName: 'Ñu Safari', sortKey: _buildSortKey('Ñu Safari')},
                        {reportID: '3', displayName: 'Zote Report', sortKey: _buildSortKey('Zote Report')},
                    ],
                    errorReports: [],
                    draftReports: [],
                    nonArchivedReports: [],
                    archivedReports: [],
                };

                // When the pinned reports are sorted
                const result = _sortCategorizedReports(categories, true, mockLocaleCompare);

                // Then the folded key order is used instead of placing Ñ after Z by code point
                expect(result.pinnedAndGBRReports.map((report) => report.displayName)).toEqual(['Ñu Safari', 'Nuevo Budget', 'Zote Report']);
            });

            it('should sort reports correctly in default mode', () => {
                // Given the reports are created
                const categories = {
                    pinnedAndGBRReports: [
                        {reportID: '1', displayName: 'Zebra', sortKey: 'zebra', lastVisibleActionCreated: '2024-01-01 10:00:00'},
                        {reportID: '2', displayName: 'Alpha', sortKey: 'alpha', lastVisibleActionCreated: '2024-01-02 10:00:00'},
                    ],
                    errorReports: [
                        {reportID: '3', displayName: 'Charlie', sortKey: 'charlie', lastVisibleActionCreated: '2024-01-03 10:00:00'},
                        {reportID: '4', displayName: 'Beta', sortKey: 'beta', lastVisibleActionCreated: '2024-01-04 10:00:00'},
                    ],
                    draftReports: [
                        {reportID: '5', displayName: 'Echo', sortKey: 'echo', lastVisibleActionCreated: '2024-01-05 10:00:00'},
                        {reportID: '6', displayName: 'Delta', sortKey: 'delta', lastVisibleActionCreated: '2024-01-06 10:00:00'},
                    ],
                    nonArchivedReports: [
                        {reportID: '7', displayName: 'Hotel', sortKey: 'hotel', lastVisibleActionCreated: '2024-01-07 10:00:00'},
                        {reportID: '8', displayName: 'Golf', sortKey: 'golf', lastVisibleActionCreated: '2024-01-08 10:00:00'},
                    ],
                    archivedReports: [
                        {reportID: '9', displayName: 'India', sortKey: 'india', lastVisibleActionCreated: '2024-01-09 10:00:00'},
                        {reportID: '10', displayName: 'Juliet', sortKey: 'juliet', lastVisibleActionCreated: '2024-01-10 10:00:00'},
                    ],
                };

                // When the reports are sorted
                const result = _sortCategorizedReports(categories, true, mockLocaleCompare);

                // Then the pinned reports are sorted by display name
                expect(result.pinnedAndGBRReports.at(0)?.displayName).toBe('Alpha');
                expect(result.pinnedAndGBRReports.at(1)?.displayName).toBe('Zebra');

                // Then the error reports are sorted by display name
                expect(result.errorReports.at(0)?.displayName).toBe('Beta');
                expect(result.errorReports.at(1)?.displayName).toBe('Charlie');

                // Then the draft reports are sorted by display name
                expect(result.draftReports.at(0)?.displayName).toBe('Delta');
                expect(result.draftReports.at(1)?.displayName).toBe('Echo');

                // Then the non-archived reports are sorted by date (most recent first) in default mode
                expect(result.nonArchivedReports.at(0)?.lastVisibleActionCreated).toBe('2024-01-08 10:00:00');
                expect(result.nonArchivedReports.at(1)?.lastVisibleActionCreated).toBe('2024-01-07 10:00:00');

                // Then the archived reports are sorted by date (most recent first) in default mode
                expect(result.archivedReports.at(0)?.lastVisibleActionCreated).toBe('2024-01-10 10:00:00');
                expect(result.archivedReports.at(1)?.lastVisibleActionCreated).toBe('2024-01-09 10:00:00');
            });

            it('should sort reports correctly in focus mode (GSD)', () => {
                // Given the reports are created
                const categories = {
                    pinnedAndGBRReports: [
                        {reportID: '1', displayName: 'Zebra', sortKey: 'zebra', lastVisibleActionCreated: '2024-01-01 10:00:00'},
                        {reportID: '2', displayName: 'Alpha', sortKey: 'alpha', lastVisibleActionCreated: '2024-01-02 10:00:00'},
                    ],
                    errorReports: [
                        {reportID: '3', displayName: 'Charlie', sortKey: 'charlie', lastVisibleActionCreated: '2024-01-03 10:00:00'},
                        {reportID: '4', displayName: 'Beta', sortKey: 'beta', lastVisibleActionCreated: '2024-01-04 10:00:00'},
                    ],
                    draftReports: [
                        {reportID: '5', displayName: 'Echo', sortKey: 'echo', lastVisibleActionCreated: '2024-01-05 10:00:00'},
                        {reportID: '6', displayName: 'Delta', sortKey: 'delta', lastVisibleActionCreated: '2024-01-06 10:00:00'},
                    ],
                    nonArchivedReports: [
                        {reportID: '7', displayName: 'Hotel', sortKey: 'hotel', lastVisibleActionCreated: '2024-01-07 10:00:00'},
                        {reportID: '8', displayName: 'Golf', sortKey: 'golf', lastVisibleActionCreated: '2024-01-08 10:00:00'},
                    ],
                    archivedReports: [
                        {reportID: '9', displayName: 'India', sortKey: 'india', lastVisibleActionCreated: '2024-01-09 10:00:00'},
                        {reportID: '10', displayName: 'Juliet', sortKey: 'juliet', lastVisibleActionCreated: '2024-01-10 10:00:00'},
                    ],
                };

                // When the reports are sorted
                const result = _sortCategorizedReports(categories, false, mockLocaleCompare);

                // Then the pinned reports are sorted by display name in focus mode
                expect(result.pinnedAndGBRReports.at(0)?.displayName).toBe('Alpha');
                expect(result.pinnedAndGBRReports.at(1)?.displayName).toBe('Zebra');

                // Then the error reports are sorted by display name
                expect(result.errorReports.at(0)?.displayName).toBe('Beta');
                expect(result.errorReports.at(1)?.displayName).toBe('Charlie');

                // Then the draft reports are sorted by display name
                expect(result.draftReports.at(0)?.displayName).toBe('Delta');
                expect(result.draftReports.at(1)?.displayName).toBe('Echo');

                // Then the non-archived reports are sorted by display name
                expect(result.nonArchivedReports.at(0)?.displayName).toBe('Golf');
                expect(result.nonArchivedReports.at(1)?.displayName).toBe('Hotel');

                // Then the archived reports are sorted by display name
                expect(result.archivedReports.at(0)?.displayName).toBe('India');
                expect(result.archivedReports.at(1)?.displayName).toBe('Juliet');
            });

            it('should handle reports with missing display names', () => {
                // Given the reports are created
                const categories = {
                    pinnedAndGBRReports: [
                        {reportID: '1', displayName: '', sortKey: '', lastVisibleActionCreated: '2024-01-01 10:00:00'},
                        {reportID: '2', displayName: 'Alpha', sortKey: 'alpha', lastVisibleActionCreated: '2024-01-02 10:00:00'},
                    ],
                    errorReports: [],
                    draftReports: [],
                    nonArchivedReports: [],
                    archivedReports: [],
                };

                // When the reports are sorted
                const result = _sortCategorizedReports(categories, true, mockLocaleCompare);

                // Then the pinned reports are sorted by display name
                expect(result.pinnedAndGBRReports).toHaveLength(2);
            });

            it('should handle reports with missing dates', () => {
                // Given the reports are created
                const categories = {
                    pinnedAndGBRReports: [],
                    errorReports: [],
                    draftReports: [],
                    nonArchivedReports: [
                        {reportID: '1', displayName: 'Alpha', sortKey: 'alpha', lastVisibleActionCreated: undefined},
                        {reportID: '2', displayName: 'Beta', sortKey: 'beta', lastVisibleActionCreated: '2024-01-02 10:00:00'},
                    ],
                    archivedReports: [],
                };

                // When the reports are sorted
                const result = _sortCategorizedReports(categories, true, mockLocaleCompare);

                // Then the non-archived reports are sorted by display name
                expect(result.nonArchivedReports.at(0)?.displayName).toBe('Alpha');
                expect(result.nonArchivedReports.at(1)?.displayName).toBe('Beta');
            });
        });

        describe('buildSortKey', () => {
            it('should fold accents so accented and plain names share a sort key', () => {
                // Given names that differ only by an accent
                const cafeAccented = _buildSortKey('Café');
                const cafePlain = _buildSortKey('Cafe');

                // Then the accent-folded keys are equal and the comparator can use its locale fallback
                expect(cafeAccented).toBe(cafePlain);
            });

            it('should create the same key for composed and decomposed accents', () => {
                // Given equivalent composed and decomposed Unicode display names
                const composedName = 'Café';
                const decomposedName = 'Cafe\u0301';

                // When sort keys are created for both forms
                const composedKey = _buildSortKey(composedName);
                const decomposedKey = _buildSortKey(decomposedName);

                // Then the canonical forms produce the same key
                expect(composedKey).toBe(decomposedKey);
            });

            it('should use StringUtils accent folding when building the sort key', () => {
                // Given a display name containing accents
                const displayName = 'Čeněk';

                // When its sort key is created
                const sortKey = _buildSortKey(displayName);

                // Then the key uses the shared accent normalization result
                expect(sortKey).toBe(StringUtils.normalizeAccents(displayName.toLowerCase()));
            });

            it('should leave unmapped characters unchanged', () => {
                // Given a display name with a character that does not decompose into a base letter and mark
                const displayName = 'Øresund';

                // When its sort key is created
                const sortKey = _buildSortKey(displayName);

                // Then the unmapped character remains in the key
                expect(sortKey).toBe('øresund');
            });

            it('should be case-insensitive', () => {
                expect(_buildSortKey('Alpha')).toBe(_buildSortKey('alpha'));
                expect(_buildSortKey('ZEBRA')).toBe(_buildSortKey('zebra'));
            });

            it('should zero-pad numeric segments for natural sort order', () => {
                const report2 = _buildSortKey('Report 2');
                const report10 = _buildSortKey('Report 10');

                // Then "Report 2" sorts before "Report 10"
                expect(report2 < report10).toBe(true);
            });
        });

        describe('combineReportCategories', () => {
            it('should combine categories in correct order', () => {
                // Given the reports are created
                const pinnedAndGBRReports = [
                    {reportID: '1', displayName: 'Pinned 1', sortKey: 'pinned 000000000000001'},
                    {reportID: '2', displayName: 'Pinned 2', sortKey: 'pinned 000000000000002'},
                ];
                const errorReports = [
                    {reportID: '3', displayName: 'Error 1', sortKey: 'error 000000000000001'},
                    {reportID: '4', displayName: 'Error 2', sortKey: 'error 000000000000002'},
                ];
                const draftReports = [
                    {reportID: '5', displayName: 'Draft 1', sortKey: 'draft 000000000000001'},
                    {reportID: '6', displayName: 'Draft 2', sortKey: 'draft 000000000000002'},
                ];
                const nonArchivedReports = [
                    {reportID: '7', displayName: 'Normal 1', sortKey: 'normal 000000000000001'},
                    {reportID: '8', displayName: 'Normal 2', sortKey: 'normal 000000000000002'},
                ];
                const archivedReports = [
                    {reportID: '9', displayName: 'Archived 1', sortKey: 'archived 000000000000001'},
                    {reportID: '10', displayName: 'Archived 2', sortKey: 'archived 000000000000002'},
                ];

                // When the reports are combined
                const result = _combineReportCategories(pinnedAndGBRReports, errorReports, draftReports, nonArchivedReports, archivedReports);

                // Then the reports are combined in the correct order
                expect(result).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
            });

            it('should filter out reports with undefined reportID', () => {
                // Given the reports are created
                const pinnedAndGBRReports = [
                    {reportID: '1', displayName: 'Pinned 1', sortKey: 'pinned 000000000000001'},
                    {reportID: undefined, displayName: 'Invalid', sortKey: 'invalid'},
                ];
                const errorReports = [{reportID: '2', displayName: 'Error 1', sortKey: 'error 000000000000001'}];
                const draftReports: Array<{reportID?: string; displayName: string; sortKey: string; lastVisibleActionCreated?: string}> = [];
                const nonArchivedReports: Array<{reportID?: string; displayName: string; sortKey: string; lastVisibleActionCreated?: string}> = [];
                const archivedReports: Array<{reportID?: string; displayName: string; sortKey: string; lastVisibleActionCreated?: string}> = [];

                // When the reports are combined
                const result = _combineReportCategories(pinnedAndGBRReports, errorReports, draftReports, nonArchivedReports, archivedReports);

                // Then the reports are combined in the correct order
                expect(result).toEqual(['1', '2']);
            });

            it('should handle empty categories', () => {
                // Given the reports are empty
                const result = _combineReportCategories([], [], [], [], []);

                // Then the reports are combined in the correct order
                expect(result).toEqual([]);
            });
        });

        describe('sortReportsToDisplayInLHN', () => {
            it('should sort reports correctly', () => {
                // Given the reports are created
                const reports = createSidebarReportsCollection([
                    {
                        reportName: 'Pinned Report',
                        isPinned: true,
                        hasErrorsOtherThanFailedReceipt: false,
                    },
                    {
                        reportName: 'Error Report',
                        isPinned: false,
                        hasErrorsOtherThanFailedReceipt: true,
                    },
                    {
                        reportName: 'Normal Report',
                        isPinned: false,
                        hasErrorsOtherThanFailedReceipt: false,
                    },
                ]);

                const mockLocaleCompare = (a: string, b: string) => a.localeCompare(b);
                const priorityMode = CONST.PRIORITY_MODE.DEFAULT;

                // When the reports are sorted
                const result = SidebarUtils.sortReportsToDisplayInLHN(reports, priorityMode, mockLocaleCompare, undefined, undefined, undefined);

                // Then the reports are sorted in the correct order
                expect(result).toEqual(['0', '1', '2']); // Pinned first, Error second, Normal third
            });

            it('should handle different priority modes correctly', () => {
                // Given the reports are created
                const reports = createSidebarReportsCollection([
                    {
                        reportName: 'Alpha',
                        isPinned: false,
                        hasErrorsOtherThanFailedReceipt: false,
                        lastVisibleActionCreated: '2024-01-01 10:00:00',
                    },
                    {
                        reportName: 'Beta',
                        isPinned: false,
                        hasErrorsOtherThanFailedReceipt: false,
                        lastVisibleActionCreated: '2024-01-02 10:00:00',
                    },
                ]);

                const mockLocaleCompare = (a: string, b: string) => a.localeCompare(b);

                // When the reports are sorted in default mode
                const defaultResult = SidebarUtils.sortReportsToDisplayInLHN(reports, CONST.PRIORITY_MODE.DEFAULT, mockLocaleCompare, undefined, undefined, undefined);

                // When the reports are sorted in GSD mode
                const gsdResult = SidebarUtils.sortReportsToDisplayInLHN(reports, CONST.PRIORITY_MODE.GSD, mockLocaleCompare, undefined, undefined, undefined);

                // Then the reports are sorted in the correct order
                expect(defaultResult).toEqual(['1', '0']); // Most recent first (index 1 has later date)
                expect(gsdResult).toEqual(['0', '1']); // Alphabetical (Alpha comes before Beta)
            });
        });

        describe('updateReportsToDisplayInLHN', () => {
            it('should return the same reference when no entries actually change', () => {
                const reports: OnyxCollection<Report> = {
                    [`${ONYXKEYS.COLLECTION.REPORT}1`]: createRandomReport(1, undefined),
                };
                const displayedReports = createSidebarReportsCollection([{reportName: 'Report 1', isPinned: false, hasErrorsOtherThanFailedReceipt: false}]);

                const result = SidebarUtils.updateReportsToDisplayInLHN({
                    displayedReports,
                    policies: {},
                    reports,
                    updatedReportsKeys: [`${ONYXKEYS.COLLECTION.REPORT}999`],
                    currentReportId: '1',
                    isInFocusMode: false,
                    isDefaultRoomsBetaEnabled: false,
                    transactions: {},
                    transactionViolations: {},
                    reportNameValuePairs: {},
                    reportAttention: undefined,
                    reportEmptiness: undefined,
                    draftComments: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    guideAccountIDs: [],
                    conciergeReportID: undefined,
                    session: undefined,
                });

                expect(result).toBe(displayedReports);
            });

            it('should return a new reference when a report is removed', () => {
                const reports: OnyxCollection<Report> = {};
                const displayedReports = createSidebarReportsCollection([{reportName: 'Report 1', isPinned: false, hasErrorsOtherThanFailedReceipt: false}]);

                const result = SidebarUtils.updateReportsToDisplayInLHN({
                    displayedReports,
                    policies: {},
                    reports,
                    updatedReportsKeys: ['0'],
                    currentReportId: undefined,
                    isInFocusMode: false,
                    isDefaultRoomsBetaEnabled: false,
                    transactions: {},
                    transactionViolations: {},
                    reportNameValuePairs: {},
                    reportAttention: undefined,
                    reportEmptiness: undefined,
                    draftComments: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    guideAccountIDs: [],
                    conciergeReportID: undefined,
                    session: undefined,
                });

                expect(result).not.toBe(displayedReports);
                expect(result['0']).toBeUndefined();
            });

            it('should update a single-expense report entry when only its transaction thread gets a newer message', () => {
                // Given an unread single-expense report shown in the LHN, whose hidden transaction thread just got a newer comment.
                // The LHN stores a flagged report as a copy with its flags, so the displayed entry still holds the thread's old message time.
                const oldThreadLastVisibleActionCreated = '2025-01-20 12:00:00.000';
                const newThreadLastVisibleActionCreated = '2025-01-20 13:00:00.000';
                const expenseReport: Report = {
                    ...createRandomReport(1, undefined),
                    type: CONST.REPORT.TYPE.EXPENSE,
                    lastReadTime: '2025-01-20 10:00:00.000',
                    lastVisibleActionCreated: '2025-01-20 11:00:00.000',
                    lastActorAccountID: 18921695,
                };
                const transactionThread: Report = {
                    ...createRandomReport(2, undefined),
                    type: CONST.REPORT.TYPE.CHAT,
                    parentReportID: expenseReport.reportID,
                    lastReadTime: '2025-01-20 10:00:00.000',
                    lastVisibleActionCreated: newThreadLastVisibleActionCreated,
                    lastActorAccountID: 18921695,
                };
                const expenseReportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`;
                const displayedReports: ReportsToDisplayInLHN = {
                    [expenseReportKey]: {...expenseReport, requiresAttention: false, isUnreadReport: true, lastVisibleActionCreatedForInboxTab: oldThreadLastVisibleActionCreated},
                };
                const reports: OnyxCollection<Report> = {
                    [expenseReportKey]: expenseReport,
                    [`${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}`]: transactionThread,
                };
                const reportAttention: ReportAttentionDerivedValue = {
                    [expenseReport.reportID]: buildReportAttention({oneTransactionThreadReportID: transactionThread.reportID}),
                };
                const reportEmptiness: ReportEmptinessDerivedValue = {[expenseReport.reportID]: false};

                // When the expense report is rechecked because its transaction thread changed
                const result = SidebarUtils.updateReportsToDisplayInLHN({
                    displayedReports,
                    policies: {},
                    reports,
                    updatedReportsKeys: [expenseReportKey],
                    currentReportId: expenseReport.reportID,
                    isInFocusMode: false,
                    isDefaultRoomsBetaEnabled: false,
                    transactions: {},
                    transactionViolations: {},
                    reportNameValuePairs: {},
                    reportAttention,
                    reportEmptiness,
                    draftComments: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    guideAccountIDs: [],
                    conciergeReportID: undefined,
                    session: undefined,
                });

                // Then the entry is replaced with the thread's newer message time, so the Inbox tab stale-unread check counts the new comment
                expect(result).not.toBe(displayedReports);
                expect(result[expenseReportKey]?.isUnreadReport).toBe(true);
                expect(result[expenseReportKey]?.lastVisibleActionCreatedForInboxTab).toBe(newThreadLastVisibleActionCreated);
            });

            it('should show a read single-expense report again in Focus mode when its transaction thread gets a new comment', async () => {
                // Given a read single-expense report in Focus mode, which the LHN hides because it has nothing unread.
                // Focus mode finds the transaction thread through the expense report's IOU action, so both are stored in Onyx.
                const expenseReport: Report = {
                    ...createRandomReport(1, undefined),
                    type: CONST.REPORT.TYPE.EXPENSE,
                    isPinned: false,
                    isOwnPolicyExpenseChat: false,
                    participants: {[CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}},
                    lastReadTime: '2025-01-20 12:00:00.000',
                    lastVisibleActionCreated: '2025-01-20 11:00:00.000',
                    lastActorAccountID: CURRENT_USER_ACCOUNT_ID,
                };
                const readTransactionThread: Report = {
                    ...createRandomReport(2, undefined),
                    type: CONST.REPORT.TYPE.CHAT,
                    isPinned: false,
                    isOwnPolicyExpenseChat: false,
                    parentReportID: expenseReport.reportID,
                    parentReportActionID: '1',
                    lastReadTime: '2025-01-20 12:00:00.000',
                    lastVisibleActionCreated: '2025-01-20 11:30:00.000',
                    lastActorAccountID: 18921695,
                };
                const iouAction: ReportAction = {
                    reportActionID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    originalMessage: {IOUTransactionID: '1', type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 1000, currency: CONST.CURRENCY.USD},
                    message: [{type: 'COMMENT', html: '10.00 expense', text: '10.00 expense'}],
                    childReportID: readTransactionThread.reportID,
                    actorAccountID: CURRENT_USER_ACCOUNT_ID,
                    created: '2025-01-20 11:00:00.000',
                };
                const expenseReportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}` as const;
                const transactionThreadKey = `${ONYXKEYS.COLLECTION.REPORT}${readTransactionThread.reportID}` as const;
                const reportAttention: ReportAttentionDerivedValue = {
                    [expenseReport.reportID]: buildReportAttention({oneTransactionThreadReportID: readTransactionThread.reportID}),
                };
                const reportEmptiness: ReportEmptinessDerivedValue = {[expenseReport.reportID]: false};
                const getLHNParams = (reports: OnyxCollection<Report>) => ({
                    reports,
                    policies: {},
                    currentReportId: undefined,
                    isDefaultRoomsBetaEnabled: false,
                    transactions: {},
                    transactionViolations: {},
                    reportNameValuePairs: {},
                    reportAttention,
                    reportEmptiness,
                    draftComments: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    guideAccountIDs: [],
                    conciergeReportID: undefined,
                    session: undefined,
                });
                await act(async () => {
                    await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_LOGIN});
                    await Onyx.set(expenseReportKey, expenseReport);
                    await Onyx.set(transactionThreadKey, readTransactionThread);
                    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, {[iouAction.reportActionID]: iouAction});
                });
                const displayedReports = SidebarUtils.getReportsToDisplayInLHN({
                    ...getLHNParams({[expenseReportKey]: expenseReport, [transactionThreadKey]: readTransactionThread}),
                    priorityMode: CONST.PRIORITY_MODE.GSD,
                });

                // When someone else comments on the transaction thread and the LHN rechecks the expense report
                const unreadTransactionThread: Report = {...readTransactionThread, lastVisibleActionCreated: '2025-01-20 13:00:00.000'};
                await act(async () => {
                    await Onyx.merge(transactionThreadKey, unreadTransactionThread);
                });
                const result = SidebarUtils.updateReportsToDisplayInLHN({
                    ...getLHNParams({[expenseReportKey]: expenseReport, [transactionThreadKey]: unreadTransactionThread}),
                    displayedReports,
                    updatedReportsKeys: [expenseReportKey],
                    isInFocusMode: true,
                });

                // Then the expense report shows in the LHN again, and in the Unread tab, because the new comment lives on its thread
                expect(displayedReports[expenseReportKey]).toBeUndefined();
                expect(result[expenseReportKey]?.isUnreadReport).toBe(true);
            });

            describe('flagged entries', () => {
                // A never-read DM: it is stored in the LHN set as a spread copy of the report with the flags on it
                const makeUnreadChat = (overrides: Partial<Report> = {}): Report => ({
                    reportID: '1',
                    reportName: 'Chat',
                    type: CONST.REPORT.TYPE.CHAT,
                    lastMessageText: 'hello',
                    lastReadTime: undefined,
                    lastActorAccountID: 18921695,
                    lastVisibleActionCreated: '2025-01-20 12:30:03.784',
                    participants: {
                        [CURRENT_USER_ACCOUNT_ID]: {notificationPreference: 'always'},
                        18921695: {notificationPreference: 'always'},
                    },
                    ...overrides,
                });

                const buildParams = (reports: OnyxCollection<Report>, attributes: LHNReportAttributes, currentReportId?: string) => ({
                    currentReportId,
                    policies: {},
                    reports,
                    isDefaultRoomsBetaEnabled: false,
                    priorityMode: CONST.PRIORITY_MODE.DEFAULT,
                    draftComments: {},
                    transactionViolations: {},
                    transactions: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    reportNameValuePairs: {},
                    ...attributes,
                    guideAccountIDs: [],
                    conciergeReportID: undefined,
                    session: undefined,
                });

                const updateParams = (displayedReports: ReportsToDisplayInLHN, reports: OnyxCollection<Report>, attributes: LHNReportAttributes, currentReportId?: string) => {
                    const {priorityMode, ...rest} = buildParams(reports, attributes, currentReportId);
                    return {
                        ...rest,
                        displayedReports,
                        updatedReportsKeys: Object.keys(displayedReports),
                        isInFocusMode: (priorityMode as string) === CONST.PRIORITY_MODE.GSD,
                    };
                };

                const chatAttributes = (requiresAttention = false): LHNReportAttributes => ({
                    reportAttention: {'1': buildReportAttention({requiresAttention})},
                    reportEmptiness: {'1': false},
                });

                // The chat is hidden unless the current user's participant preference says otherwise, and that lookup
                // reads the signed-in account from the SESSION connection
                const signIn = async () => {
                    await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_LOGIN});
                    await waitForBatchedUpdatesWithAct();
                };

                it('should return the same map and entry when a flagged report is rechecked with unchanged input', async () => {
                    // Given an LHN set holding one unread chat (a flagged entry, stored as a spread copy of the report)
                    await signIn();
                    const reportKey = `${ONYXKEYS.COLLECTION.REPORT}1`;
                    const reports: OnyxCollection<Report> = {[reportKey]: makeUnreadChat()};
                    const displayedReports = SidebarUtils.getReportsToDisplayInLHN(buildParams(reports, chatAttributes()));
                    expect(displayedReports[reportKey]?.isUnreadReport).toBe(true);

                    // When the set is rechecked twice with the same report reference and the same flags, feeding each
                    // result back in (as the provider does with its cache)
                    const second = SidebarUtils.updateReportsToDisplayInLHN(updateParams(displayedReports, reports, chatAttributes()));
                    const third = SidebarUtils.updateReportsToDisplayInLHN(updateParams(second, reports, chatAttributes()));

                    // Then nothing changed, so the lazy copy is never taken: the same map and the same entry come back
                    expect(second).toBe(displayedReports);
                    expect(third).toBe(displayedReports);
                    expect(third[reportKey]).toBe(displayedReports[reportKey]);
                });

                it('should return a new entry when the flagged report itself changes', async () => {
                    // Given an LHN set holding one unread chat
                    await signIn();
                    const reportKey = `${ONYXKEYS.COLLECTION.REPORT}1`;
                    const reports: OnyxCollection<Report> = {[reportKey]: makeUnreadChat()};
                    const displayedReports = SidebarUtils.getReportsToDisplayInLHN(buildParams(reports, chatAttributes()));

                    // When the report gets a new message (a new report object from Onyx) and is rechecked
                    const updatedReports: OnyxCollection<Report> = {[reportKey]: makeUnreadChat({lastVisibleActionCreated: '2025-01-20 12:31:00.000'})};
                    const result = SidebarUtils.updateReportsToDisplayInLHN(updateParams(displayedReports, updatedReports, chatAttributes()));

                    // Then the entry is rebuilt from the new report and the map is a new object
                    expect(result).not.toBe(displayedReports);
                    expect(result[reportKey]).not.toBe(displayedReports[reportKey]);
                    expect(result[reportKey]?.lastVisibleActionCreated).toBe('2025-01-20 12:31:00.000');
                    expect(result[reportKey]?.isUnreadReport).toBe(true);
                });

                it('should return a new entry when only a flag of the flagged report changes', async () => {
                    // Given an LHN set holding one unread chat that does not require attention
                    await signIn();
                    const reportKey = `${ONYXKEYS.COLLECTION.REPORT}1`;
                    const reports: OnyxCollection<Report> = {[reportKey]: makeUnreadChat()};
                    const displayedReports = SidebarUtils.getReportsToDisplayInLHN(buildParams(reports, chatAttributes()));
                    expect(displayedReports[reportKey]?.requiresAttention).toBe(false);

                    // When its derived attributes flip requiresAttention, with the same report reference
                    const result = SidebarUtils.updateReportsToDisplayInLHN(updateParams(displayedReports, reports, chatAttributes(true)));

                    // Then the entry is rebuilt with the new flag
                    expect(result).not.toBe(displayedReports);
                    expect(result[reportKey]?.requiresAttention).toBe(true);
                });

                it('should return a new entry when only the one-transaction thread of a flagged report gets a newer message', () => {
                    // Given an unread single-expense report whose hidden transaction thread decides its Inbox message time.
                    // The expense report object itself and its flags will not change below; only the thread does.
                    const expenseReport: Report = {
                        ...createRandomReport(1, undefined),
                        type: CONST.REPORT.TYPE.EXPENSE,
                        lastReadTime: '2025-01-20 10:00:00.000',
                        lastVisibleActionCreated: '2025-01-20 11:00:00.000',
                        lastActorAccountID: 18921695,
                    };
                    const makeThread = (lastVisibleActionCreated: string): Report => ({
                        ...createRandomReport(2, undefined),
                        type: CONST.REPORT.TYPE.CHAT,
                        parentReportID: expenseReport.reportID,
                        lastReadTime: '2025-01-20 10:00:00.000',
                        lastVisibleActionCreated,
                        lastActorAccountID: 18921695,
                    });
                    const expenseReportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`;
                    const threadKey = `${ONYXKEYS.COLLECTION.REPORT}2`;
                    const attributes: LHNReportAttributes = {
                        reportAttention: {[expenseReport.reportID]: buildReportAttention({oneTransactionThreadReportID: '2'})},
                        reportEmptiness: {[expenseReport.reportID]: false},
                    };
                    const oldThread = makeThread('2025-01-20 12:00:00.000');
                    const displayedReports = SidebarUtils.getReportsToDisplayInLHN(
                        buildParams({[expenseReportKey]: expenseReport, [threadKey]: oldThread}, attributes, expenseReport.reportID),
                    );
                    expect(displayedReports[expenseReportKey]?.isUnreadReport).toBe(true);
                    expect(displayedReports[expenseReportKey]?.lastVisibleActionCreatedForInboxTab).toBe('2025-01-20 12:00:00.000');

                    // When the expense report is rechecked with an unchanged thread, and then again after the thread got a newer comment
                    const unchanged = SidebarUtils.updateReportsToDisplayInLHN(
                        updateParams(displayedReports, {[expenseReportKey]: expenseReport, [threadKey]: oldThread}, attributes, expenseReport.reportID),
                    );
                    const newThread = makeThread('2025-01-20 13:00:00.000');
                    const result = SidebarUtils.updateReportsToDisplayInLHN(
                        updateParams(displayedReports, {[expenseReportKey]: expenseReport, [threadKey]: newThread}, attributes, expenseReport.reportID),
                    );

                    // Then the unchanged recheck keeps the map, while the thread's newer message rebuilds the entry even though the
                    // expense report object and all of its flags are the same, so the Inbox tab sees the new message time
                    expect(unchanged).toBe(displayedReports);
                    expect(result).not.toBe(displayedReports);
                    expect(result[expenseReportKey]).not.toBe(displayedReports[expenseReportKey]);
                    expect(result[expenseReportKey]?.lastVisibleActionCreatedForInboxTab).toBe('2025-01-20 13:00:00.000');
                    expect(result[expenseReportKey]?.isUnreadReport).toBe(true);
                });
            });
        });

        describe('getReportsToDisplayInLHN', () => {
            it('should return an empty object when reports is undefined', () => {
                const result = SidebarUtils.getReportsToDisplayInLHN({
                    currentReportId: '1',
                    policies: {},
                    reports: undefined,
                    isDefaultRoomsBetaEnabled: false,
                    priorityMode: CONST.PRIORITY_MODE.DEFAULT,
                    draftComments: {},
                    transactionViolations: {},
                    transactions: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    reportNameValuePairs: {},
                    reportAttention: undefined,
                    reportEmptiness: undefined,
                    guideAccountIDs: [],
                    conciergeReportID: undefined,
                    session: undefined,
                });

                expect(result).toEqual({});
            });

            it('should return an empty object when reports is empty', () => {
                const result = SidebarUtils.getReportsToDisplayInLHN({
                    currentReportId: '1',
                    policies: {},
                    reports: {},
                    isDefaultRoomsBetaEnabled: false,
                    priorityMode: CONST.PRIORITY_MODE.DEFAULT,
                    draftComments: {},
                    transactionViolations: {},
                    transactions: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    reportNameValuePairs: {},
                    reportAttention: undefined,
                    reportEmptiness: undefined,
                    guideAccountIDs: [],
                    conciergeReportID: undefined,
                    session: undefined,
                });

                expect(result).toEqual({});
            });

            it('should skip undefined report entries', () => {
                const reports: OnyxCollection<Report> = {
                    [`${ONYXKEYS.COLLECTION.REPORT}1`]: undefined,
                };

                const result = SidebarUtils.getReportsToDisplayInLHN({
                    currentReportId: '1',
                    policies: {},
                    reports,
                    isDefaultRoomsBetaEnabled: false,
                    priorityMode: CONST.PRIORITY_MODE.DEFAULT,
                    draftComments: {},
                    transactionViolations: {},
                    transactions: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    reportNameValuePairs: {},
                    reportAttention: undefined,
                    reportEmptiness: undefined,
                    guideAccountIDs: [],
                    conciergeReportID: undefined,
                    session: undefined,
                });

                expect(result).toEqual({});
            });

            it('should flag a never-read chat with no lastActorAccountID as unread for the Unread tab', () => {
                // Given the same chat shape: never read, not empty, and no lastActorAccountID on the report
                const report: Report = {
                    ...createRandomReport(1, undefined),
                    type: CONST.REPORT.TYPE.CHAT,
                    lastMessageText: '',
                    lastReadTime: undefined,
                    lastActorAccountID: undefined,
                    lastVisibleActionCreated: '2025-01-20 12:30:03.784',
                    participants: {
                        [CURRENT_USER_ACCOUNT_ID]: {notificationPreference: 'always'},
                        18921695: {notificationPreference: 'always'},
                    },
                };
                const reports: OnyxCollection<Report> = {
                    [`${ONYXKEYS.COLLECTION.REPORT}1`]: report,
                };

                // When the LHN report set is built
                const result = SidebarUtils.getReportsToDisplayInLHN({
                    currentReportId: '1',
                    policies: {},
                    reports,
                    isDefaultRoomsBetaEnabled: false,
                    priorityMode: CONST.PRIORITY_MODE.DEFAULT,
                    draftComments: {},
                    transactionViolations: {},
                    transactions: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    reportNameValuePairs: {},
                    reportAttention: {'1': buildReportAttention()},
                    reportEmptiness: {'1': false},
                    guideAccountIDs: [],
                    conciergeReportID: undefined,
                    session: undefined,
                });

                // Then it belongs in the Unread tab
                expect(result[`${ONYXKEYS.COLLECTION.REPORT}1`]?.isUnreadReport).toBe(true);
            });

            it('should keep a never-read chat whose only message was deleted out of the Unread tab', async () => {
                // Given a never-read chat whose sole comment was deleted, with lastActorAccountID zeroed the way the
                // server writes it on delete, so the timestamp comparison alone would call it unread
                const report: Report = {
                    ...createRandomReport(2, undefined),
                    type: CONST.REPORT.TYPE.CHAT,
                    lastMessageText: '',
                    lastReadTime: undefined,
                    lastActorAccountID: 0,
                    lastVisibleActionCreated: '2025-01-20 12:30:03.784',
                    participants: {
                        [CURRENT_USER_ACCOUNT_ID]: {notificationPreference: 'always'},
                        18921695: {notificationPreference: 'always'},
                    },
                };
                const createdAction: ReportAction = {
                    ...createRandomReportAction(1),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                    created: '2025-01-20 12:29:00.000',
                    shouldShow: true,
                    originalMessage: {html: '', lastModified: '2025-01-20 12:29:00.000'},
                };
                const deletedComment: ReportAction = {
                    ...createRandomReportAction(2),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    actorAccountID: 18921695,
                    created: '2025-01-20 12:30:03.784',
                    shouldShow: true,
                    originalMessage: {html: '<p>hi</p>', lastModified: '2025-01-20 12:30:03.784'},
                    message: [{type: 'COMMENT', html: '<p>hi</p>', text: 'hi', isDeletedParentAction: false, deleted: '2025-01-20 12:31:00.000'}],
                };
                await act(async () => {
                    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                        [createdAction.reportActionID]: createdAction,
                        [deletedComment.reportActionID]: deletedComment,
                    });
                });

                // When the LHN report set is built without derived attributes, so the emptiness check resolves the
                // last visible message from the report actions itself
                const result = SidebarUtils.getReportsToDisplayInLHN({
                    currentReportId: report.reportID,
                    policies: {},
                    reports: {[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`]: report},
                    isDefaultRoomsBetaEnabled: false,
                    priorityMode: CONST.PRIORITY_MODE.DEFAULT,
                    draftComments: {},
                    transactionViolations: {},
                    transactions: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    reportNameValuePairs: {},
                    reportAttention: undefined,
                    reportEmptiness: undefined,
                    guideAccountIDs: [],
                    conciergeReportID: undefined,
                    session: undefined,
                });

                // Then it is still displayed, but not flagged for the Unread tab. Asserting it is displayed matters:
                // without it a report missing from the set entirely would satisfy the isUnreadReport check.
                expect(result[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`]).toBeDefined();
                expect(result[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`]?.isUnreadReport).toBeFalsy();
            });

            it('should not check whether a muted chat is unread for the Unread tab', async () => {
                // Given a never-read chat the current user muted, which the Unread tab never shows. The session tells which participant is the current user.
                await act(async () => {
                    await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_LOGIN});
                });
                const report: Report = {
                    ...createRandomReport(3, undefined),
                    type: CONST.REPORT.TYPE.CHAT,
                    lastMessageText: 'hey',
                    lastReadTime: undefined,
                    lastVisibleActionCreated: '2025-01-20 12:30:03.784',
                    participants: {
                        [CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.MUTE},
                        18921695: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    },
                };
                const isUnreadSpy = jest.spyOn(jest.requireActual<{isUnread: typeof isUnread}>('@libs/ReportUtils'), 'isUnread');

                // When the LHN report set is built
                const result = SidebarUtils.getReportsToDisplayInLHN({
                    currentReportId: report.reportID,
                    policies: {},
                    reports: {[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`]: report},
                    isDefaultRoomsBetaEnabled: false,
                    priorityMode: CONST.PRIORITY_MODE.DEFAULT,
                    draftComments: {},
                    transactionViolations: {},
                    transactions: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    reportNameValuePairs: {},
                    reportAttention: undefined,
                    reportEmptiness: undefined,
                    guideAccountIDs: [],
                    conciergeReportID: undefined,
                    session: undefined,
                });

                // Then the chat is displayed but not flagged for the Unread tab, and isUnread never runs, because the muted check alone decides the flag
                expect(result[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`]).toBeDefined();
                expect(result[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`]?.isUnreadReport).toBeFalsy();
                expect(isUnreadSpy).not.toHaveBeenCalled();
                isUnreadSpy.mockRestore();
            });

            it('should flag a single-expense report as unread for the Unread tab when only its transaction thread is unread', () => {
                // Given a read expense report with a single expense, whose transaction thread (hidden from the LHN) has a newer comment from someone else
                const expenseReport: Report = {
                    ...createRandomReport(1, undefined),
                    type: CONST.REPORT.TYPE.EXPENSE,
                    lastReadTime: '2025-01-20 12:00:00.000',
                    lastVisibleActionCreated: '2025-01-20 11:00:00.000',
                    lastActorAccountID: CURRENT_USER_ACCOUNT_ID,
                };
                const transactionThread: Report = {
                    ...createRandomReport(2, undefined),
                    type: CONST.REPORT.TYPE.CHAT,
                    parentReportID: expenseReport.reportID,
                    lastReadTime: '2025-01-20 12:00:00.000',
                    lastVisibleActionCreated: '2025-01-20 13:00:00.000',
                    lastActorAccountID: 18921695,
                };
                const reports: OnyxCollection<Report> = {
                    [`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`]: expenseReport,
                    [`${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}`]: transactionThread,
                };
                const createReportAttention = (oneTransactionThreadReportID?: string): ReportAttentionDerivedValue => ({
                    [expenseReport.reportID]: buildReportAttention({oneTransactionThreadReportID}),
                });
                const buildLHNReports = (reportAttention: ReportAttentionDerivedValue) =>
                    SidebarUtils.getReportsToDisplayInLHN({
                        currentReportId: expenseReport.reportID,
                        reports,
                        policies: {},
                        isDefaultRoomsBetaEnabled: false,
                        priorityMode: CONST.PRIORITY_MODE.DEFAULT,
                        draftComments: {},
                        transactionViolations: {},
                        transactions: {},
                        isOffline: false,
                        currentUserLogin: CURRENT_USER_LOGIN,
                        currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                        reportNameValuePairs: {},
                        reportAttention,
                        reportEmptiness: {[expenseReport.reportID]: false},
                        guideAccountIDs: [],
                        conciergeReportID: undefined,
                        session: undefined,
                    });

                // When the LHN report set is built with and without the expense report's one-transaction thread
                const resultWithThread = buildLHNReports(createReportAttention(transactionThread.reportID));
                const resultWithoutThread = buildLHNReports(createReportAttention());

                // Then the thread's new comment puts the expense report in the Unread tab, since the comment lives on the thread
                expect(resultWithThread[`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`]?.isUnreadReport).toBe(true);
                expect(resultWithThread[`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`]?.lastVisibleActionCreatedForInboxTab).toBe(transactionThread.lastVisibleActionCreated);
                expect(resultWithoutThread[`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`]).toBeDefined();
                expect(resultWithoutThread[`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`]?.isUnreadReport).toBeFalsy();
            });

            it('should pass isOffline=false to shouldDisplayReportInLHN', () => {
                const report = {
                    ...createRandomReport(1, undefined),
                    type: CONST.REPORT.TYPE.CHAT,
                };
                const reports: OnyxCollection<Report> = {
                    [`${ONYXKEYS.COLLECTION.REPORT}1`]: report,
                };

                const result = SidebarUtils.getReportsToDisplayInLHN({
                    currentReportId: '1',
                    policies: {},
                    reports,
                    isDefaultRoomsBetaEnabled: false,
                    priorityMode: CONST.PRIORITY_MODE.DEFAULT,
                    draftComments: {},
                    transactionViolations: {},
                    transactions: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    reportNameValuePairs: {},
                    reportAttention: undefined,
                    reportEmptiness: undefined,
                    guideAccountIDs: [],
                    conciergeReportID: undefined,
                    session: undefined,
                });

                // The function should run without errors with isOffline=false
                expect(result).toBeDefined();
            });

            it('should pass isOffline=true to shouldDisplayReportInLHN', () => {
                const report = {
                    ...createRandomReport(1, undefined),
                    type: CONST.REPORT.TYPE.CHAT,
                };
                const reports: OnyxCollection<Report> = {
                    [`${ONYXKEYS.COLLECTION.REPORT}1`]: report,
                };

                const result = SidebarUtils.getReportsToDisplayInLHN({
                    currentReportId: '1',
                    policies: {},
                    reports,
                    isDefaultRoomsBetaEnabled: false,
                    priorityMode: CONST.PRIORITY_MODE.DEFAULT,
                    draftComments: {},
                    transactionViolations: {},
                    transactions: {},
                    isOffline: true,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    reportNameValuePairs: {},
                    reportAttention: undefined,
                    reportEmptiness: undefined,
                    guideAccountIDs: [],
                    conciergeReportID: undefined,
                    session: undefined,
                });

                // The function should run without errors with isOffline=true
                expect(result).toBeDefined();
            });

            it('should filter reports with unsupported type', () => {
                const report = {
                    ...createRandomReport(1, undefined),
                    type: CONST.REPORT.UNSUPPORTED_TYPE.PAYCHECK,
                };
                const reports: OnyxCollection<Report> = {
                    [`${ONYXKEYS.COLLECTION.REPORT}1`]: report,
                };

                const result = SidebarUtils.getReportsToDisplayInLHN({
                    currentReportId: '1',
                    policies: {},
                    reports,
                    isDefaultRoomsBetaEnabled: false,
                    priorityMode: CONST.PRIORITY_MODE.DEFAULT,
                    draftComments: {},
                    transactionViolations: {},
                    transactions: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    reportNameValuePairs: {},
                    reportAttention: undefined,
                    reportEmptiness: undefined,
                    guideAccountIDs: [],
                    conciergeReportID: undefined,
                    session: undefined,
                });

                expect(result[`${ONYXKEYS.COLLECTION.REPORT}1`]).toBeUndefined();
            });

            it.each([
                {isBillPayBetaEnabled: false, shouldShowBill: false},
                {isBillPayBetaEnabled: true, shouldShowBill: true},
            ])('shows a bill only when isBillPayBetaEnabled is true (isBillPayBetaEnabled: $isBillPayBetaEnabled)', ({isBillPayBetaEnabled, shouldShowBill}) => {
                // Given a bill with a draft, so the draft alone would make it show
                const report = {
                    ...createRandomReport(1, undefined),
                    reportID: '1',
                    reportName: 'Bill',
                    type: CONST.REPORT.TYPE.BILL,
                    errorFields: undefined,
                };
                const reports: OnyxCollection<Report> = {
                    [`${ONYXKEYS.COLLECTION.REPORT}1`]: report,
                };

                // When the LHN builds its list for a user with or without the newDotBillPay beta
                const result = SidebarUtils.getReportsToDisplayInLHN({
                    currentReportId: undefined,
                    policies: {},
                    reports,
                    isDefaultRoomsBetaEnabled: false,
                    isBillPayBetaEnabled,
                    priorityMode: CONST.PRIORITY_MODE.DEFAULT,
                    draftComments: {[`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}1`]: 'Draft'},
                    transactionViolations: {},
                    transactions: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    reportNameValuePairs: {},
                    reportAttention: undefined,
                    reportEmptiness: undefined,
                    guideAccountIDs: [],
                    conciergeReportID: undefined,
                    session: undefined,
                });

                // Then only users with the beta see the bill
                expect(!!result[`${ONYXKEYS.COLLECTION.REPORT}1`]).toBe(shouldShowBill);
            });

            it('should use the correct draft comment per report', () => {
                const report1 = {
                    ...createRandomReport(1, undefined),
                    reportID: '1',
                    type: CONST.REPORT.TYPE.CHAT,
                };
                const report2 = {
                    ...createRandomReport(2, undefined),
                    reportID: '2',
                    type: CONST.REPORT.TYPE.CHAT,
                };
                const reports: OnyxCollection<Report> = {
                    [`${ONYXKEYS.COLLECTION.REPORT}1`]: report1,
                    [`${ONYXKEYS.COLLECTION.REPORT}2`]: report2,
                };

                const draftComments = {
                    [`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}1`]: 'draft for report 1',
                };

                const result = SidebarUtils.getReportsToDisplayInLHN({
                    currentReportId: undefined,
                    policies: {},
                    reports,
                    isDefaultRoomsBetaEnabled: false,
                    priorityMode: CONST.PRIORITY_MODE.DEFAULT,
                    draftComments,
                    transactionViolations: {},
                    transactions: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    reportNameValuePairs: {},
                    reportAttention: undefined,
                    reportEmptiness: undefined,
                    guideAccountIDs: [],
                    conciergeReportID: undefined,
                    session: undefined,
                });

                // Should not throw and should return a valid result
                expect(result).toBeDefined();
            });
        });

        describe('updateReportsToDisplayInLHN with isOffline', () => {
            it('should pass isOffline=false correctly', () => {
                const reports: OnyxCollection<Report> = {
                    [`${ONYXKEYS.COLLECTION.REPORT}1`]: createRandomReport(1, undefined),
                };
                const displayedReports = createSidebarReportsCollection([{reportName: 'Report 1', isPinned: false, hasErrorsOtherThanFailedReceipt: false}]);

                const result = SidebarUtils.updateReportsToDisplayInLHN({
                    displayedReports,
                    policies: {},
                    reports,
                    updatedReportsKeys: [`${ONYXKEYS.COLLECTION.REPORT}999`],
                    currentReportId: '1',
                    isInFocusMode: false,
                    isDefaultRoomsBetaEnabled: false,
                    transactions: {},
                    transactionViolations: {},
                    reportNameValuePairs: {},
                    reportAttention: undefined,
                    reportEmptiness: undefined,
                    draftComments: {},
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    guideAccountIDs: [],
                    conciergeReportID: undefined,
                    session: undefined,
                });

                // No changes expected since the updated key doesn't exist in reports
                expect(result).toBe(displayedReports);
            });

            it('should pass isOffline=true correctly', () => {
                const reports: OnyxCollection<Report> = {
                    [`${ONYXKEYS.COLLECTION.REPORT}1`]: createRandomReport(1, undefined),
                };
                const displayedReports = createSidebarReportsCollection([{reportName: 'Report 1', isPinned: false, hasErrorsOtherThanFailedReceipt: false}]);

                const result = SidebarUtils.updateReportsToDisplayInLHN({
                    displayedReports,
                    policies: {},
                    reports,
                    updatedReportsKeys: [`${ONYXKEYS.COLLECTION.REPORT}999`],
                    currentReportId: '1',
                    isInFocusMode: false,
                    isDefaultRoomsBetaEnabled: false,
                    transactions: {},
                    transactionViolations: {},
                    reportNameValuePairs: {},
                    reportAttention: undefined,
                    reportEmptiness: undefined,
                    draftComments: {},
                    isOffline: true,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    guideAccountIDs: [],
                    conciergeReportID: undefined,
                    session: undefined,
                });

                // No changes expected since the updated key doesn't exist in reports
                expect(result).toBe(displayedReports);
            });

            it('should remove a report when it is no longer in reports collection with isOffline=true', () => {
                const reports: OnyxCollection<Report> = {};
                const displayedReports = createSidebarReportsCollection([{reportName: 'Report 1', isPinned: false, hasErrorsOtherThanFailedReceipt: false}]);

                const result = SidebarUtils.updateReportsToDisplayInLHN({
                    displayedReports,
                    policies: {},
                    reports,
                    updatedReportsKeys: ['0'],
                    currentReportId: undefined,
                    isInFocusMode: false,
                    isDefaultRoomsBetaEnabled: false,
                    transactions: {},
                    transactionViolations: {},
                    reportNameValuePairs: {},
                    reportAttention: undefined,
                    reportEmptiness: undefined,
                    draftComments: {},
                    isOffline: true,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    guideAccountIDs: [],
                    conciergeReportID: undefined,
                    session: undefined,
                });

                expect(result).not.toBe(displayedReports);
                expect(result['0']).toBeUndefined();
            });

            it('should use the correct draft comment for each updated report', () => {
                const report1 = {
                    ...createRandomReport(1, undefined),
                    reportID: '1',
                    type: CONST.REPORT.TYPE.CHAT,
                };
                const reports: OnyxCollection<Report> = {
                    [`${ONYXKEYS.COLLECTION.REPORT}1`]: report1,
                };
                const displayedReports = createSidebarReportsCollection([{reportName: 'Report 1', isPinned: false, hasErrorsOtherThanFailedReceipt: false}]);

                const draftComments = {
                    [`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}1`]: 'draft text',
                };

                const result = SidebarUtils.updateReportsToDisplayInLHN({
                    displayedReports,
                    policies: {},
                    reports,
                    updatedReportsKeys: [`${ONYXKEYS.COLLECTION.REPORT}1`],
                    currentReportId: '1',
                    isInFocusMode: false,
                    isDefaultRoomsBetaEnabled: false,
                    transactions: {},
                    transactionViolations: {},
                    reportNameValuePairs: {},
                    reportAttention: undefined,
                    reportEmptiness: undefined,
                    draftComments,
                    isOffline: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    guideAccountIDs: [],
                    conciergeReportID: undefined,
                    session: undefined,
                });

                // Should not throw and should return a valid result
                expect(result).toBeDefined();
            });
        });
    });

    describe('getOptionData - system message handler priority over generic catch-all', () => {
        // These tests verify that specific system message handlers in the if-else chain
        // take priority over the generic catch-all handler. A regression in PR #81280
        // placed the generic handler before specific handlers, causing raw server text
        // (e.g. "Username: disabled category X") to appear in the LHN instead of
        // properly formatted messages.

        /**
         * Helper that calls getOptionData with sensible defaults.
         * The report has lastMessageText set (so lastMessageTextFromReport is non-empty)
         * and the action has person[0].text set (so lastActorDisplayName is non-empty).
         * If the generic catch-all matched first, the result would be "ActorName: <text>"
         * instead of the properly formatted message from the specific handler.
         */
        function callGetOptionData(report: Report, lastAction: ReportAction, policy?: Policy) {
            return SidebarUtils.getOptionData({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                report,
                reportAttention: undefined,
                reportStatus: undefined,
                isReportEmpty: undefined,
                reportNameValuePairs: {},
                personalDetails: {},
                policy: policy ?? undefined,
                invoiceReceiverPolicy: undefined,
                parentReportAction: undefined,
                conciergeReportID: '',
                oneTransactionThreadReport: undefined,
                card: undefined,
                translate: translateLocal,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                localeCompare,
                lastAction,
                lastActionReport: undefined,
                isReportArchived: undefined,
                currentUserAccountID: 0,
                currentUserLogin: '',
                reportAttributesDerived: undefined,
                formatPhoneNumber,
                rules: undefined,
            });
        }

        it('uses ADD_EMPLOYEE handler instead of generic catch-all when lastActorDisplayName and lastMessageTextFromReport are set', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                lastMessageText: 'added user@example.com as a member',
                lastMessageHtml: 'added user@example.com as a member',
                lastVisibleActionCreated: '2025-01-20 12:30:03.784',
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const lastAction: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_EMPLOYEE,
                actorAccountID: 18921695,
                person: [{type: 'TEXT', style: 'strong', text: 'AdminUser'}],
                originalMessage: {email: 'user@example.com', role: 'user'},
            };
            const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = callGetOptionData(report, lastAction);

            // The specific handler should produce "added user@example.com as a member"
            // NOT the generic catch-all format "AdminUser: added user@example.com as a member"
            expect(result?.alternateText).toBe('added user@example.com as a member');
            expect(result?.alternateText).not.toContain('AdminUser:');
        });

        it('uses DELETE_INTEGRATION handler instead of generic catch-all when lastActorDisplayName and lastMessageTextFromReport are set', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                lastMessageText: 'removed connection to NetSuite',
                lastMessageHtml: 'removed connection to NetSuite',
                lastVisibleActionCreated: '2025-01-20 12:30:03.784',
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const lastAction: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_INTEGRATION,
                actorAccountID: 18921695,
                person: [{type: 'TEXT', style: 'strong', text: 'AdminUser'}],
                originalMessage: {connectionName: 'netsuite'},
            };
            const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = callGetOptionData(report, lastAction);

            expect(result?.alternateText).toBe('removed connection to NetSuite');
            expect(result?.alternateText).not.toContain('AdminUser:');
        });

        it('uses UPDATE_ROOM_DESCRIPTION handler instead of generic catch-all when lastActorDisplayName and lastMessageTextFromReport are set', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                lastMessageText: 'set the room description to: Team standup room',
                lastMessageHtml: 'set the room description to: Team standup room',
                lastVisibleActionCreated: '2025-01-20 12:30:03.784',
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const lastAction: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.UPDATE_ROOM_DESCRIPTION,
                actorAccountID: 18921695,
                person: [{type: 'TEXT', style: 'strong', text: 'AdminUser'}],
                originalMessage: {description: 'Team standup room'},
            };
            const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = callGetOptionData(report, lastAction);

            expect(result?.alternateText).toBe('set the room description to: Team standup room');
            expect(result?.alternateText).not.toContain('AdminUser:');
        });

        it('uses ADD_APPROVER_RULE handler instead of generic catch-all when lastActorDisplayName and lastMessageTextFromReport are set', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                lastMessageText: 'added Jane Smith (jane@example.com) as an approver for the category "Travel"',
                lastMessageHtml: 'added Jane Smith (jane@example.com) as an approver for the category "Travel"',
                lastVisibleActionCreated: '2025-01-20 12:30:03.784',
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const lastAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_APPROVER_RULE> = {
                reportActionID: '2',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_APPROVER_RULE,
                actorAccountID: 18921695,
                created: '2025-01-20 12:30:03.784',
                person: [{type: 'TEXT', style: 'strong', text: 'AdminUser'}],
                originalMessage: {
                    name: 'Travel',
                    approverAccountID: '12345',
                    approverEmail: 'jane@example.com',
                    field: 'category',
                    approverName: 'Jane Smith',
                },
            };
            const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = callGetOptionData(report, lastAction);

            expect(result?.alternateText).toBe('added Jane Smith (jane@example.com) as an approver for the category "Travel"');
            expect(result?.alternateText).not.toContain('AdminUser:');
        });

        it('uses RETRACTED handler instead of generic catch-all when lastActorDisplayName and lastMessageTextFromReport are set', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                lastMessageText: 'retracted',
                lastMessageHtml: 'retracted',
                lastVisibleActionCreated: '2025-01-20 12:30:03.784',
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const lastAction: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.RETRACTED,
                actorAccountID: 18921695,
                person: [{type: 'TEXT', style: 'strong', text: 'AdminUser'}],
                originalMessage: undefined,
            };
            const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = callGetOptionData(report, lastAction);

            expect(result?.alternateText).toBe('retracted');
            expect(result?.alternateText).not.toContain('AdminUser:');
        });

        it('uses REOPENED handler instead of generic catch-all when lastActorDisplayName and lastMessageTextFromReport are set', async () => {
            const report: Report = {
                ...createRandomReport(4, 'policyAdmins'),
                lastMessageText: 'reopened',
                lastMessageHtml: 'reopened',
                lastVisibleActionCreated: '2025-01-20 12:30:03.784',
                participants: {'18921695': {notificationPreference: 'always'}},
            };
            const lastAction: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.REOPENED,
                actorAccountID: 18921695,
                person: [{type: 'TEXT', style: 'strong', text: 'AdminUser'}],
                originalMessage: undefined,
            };
            const reportActions: ReportActions = {[lastAction.reportActionID]: lastAction};
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            });

            const result = callGetOptionData(report, lastAction);

            expect(result?.alternateText).toBe('reopened');
            expect(result?.alternateText).not.toContain('AdminUser:');
        });
    });

    describe('getInboxTabSummary', () => {
        /** The cutoff getInboxTabSummary measures against: the start of today, CONST.INBOX_TAB_STALE_UNREAD_MONTHS ago. */
        const staleCutoff = () => subMonths(startOfDay(new Date()), CONST.INBOX_TAB_STALE_UNREAD_MONTHS);

        type InboxTabReport = Pick<
            ReportsToDisplayInLHN[string],
            | 'reportID'
            | 'isUnreadReport'
            | 'requiresAttention'
            | 'hasErrorsOtherThanFailedReceipt'
            | 'lastVisibleActionCreated'
            | 'lastVisibleActionCreatedForInboxTab'
            | 'lastReadTime'
            | 'participants'
        >;

        /** Unless a test overrides it, every report has the current user as a participant who is notified about it. */
        const currentUserAsParticipant = {[CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}};
        const fourMonthsAgo = () => DateUtils.getDBTime(subMonths(new Date(), 4).valueOf());

        function buildReportsToDisplay(reports: InboxTabReport[]): ReportsToDisplayInLHN {
            return Object.fromEntries(
                reports.map((report) => [
                    `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`,
                    {...createRandomReport(Number(report.reportID)), participants: currentUserAsParticipant, ...report},
                ]),
            );
        }

        it('returns zero counts and no stale report for an empty list', () => {
            expect(SidebarUtils.getInboxTabSummary([], {}, CURRENT_USER_ACCOUNT_ID)).toEqual({
                counts: {[CONST.INBOX_TAB.TODO]: 0, [CONST.INBOX_TAB.UNREAD]: 0},
                hasStaleUnreadReport: false,
            });
        });

        it('counts To-do and Unread reports independently', () => {
            const recently = DateUtils.getDBTime();
            const reportsToDisplay = buildReportsToDisplay([
                {reportID: '1', requiresAttention: true},
                {reportID: '2', hasErrorsOtherThanFailedReceipt: true},
                {reportID: '3', isUnreadReport: true, lastVisibleActionCreated: recently},
                {reportID: '4', requiresAttention: true, isUnreadReport: true, lastVisibleActionCreated: recently},
                {reportID: '5'},
            ]);

            expect(SidebarUtils.getInboxTabSummary(['1', '2', '3', '4', '5'], reportsToDisplay, CURRENT_USER_ACCOUNT_ID).counts).toEqual({
                [CONST.INBOX_TAB.TODO]: 3,
                [CONST.INBOX_TAB.UNREAD]: 2,
            });
        });

        it('skips report IDs with no matching report', () => {
            const reportsToDisplay = buildReportsToDisplay([{reportID: '1', isUnreadReport: true, lastVisibleActionCreated: DateUtils.getDBTime()}]);

            expect(SidebarUtils.getInboxTabSummary(['1', '404'], reportsToDisplay, CURRENT_USER_ACCOUNT_ID).counts[CONST.INBOX_TAB.UNREAD]).toBe(1);
        });

        it('flags a stale unread report when its newest message predates the cutoff', () => {
            const reportsToDisplay = buildReportsToDisplay([{reportID: '1', isUnreadReport: true, lastVisibleActionCreated: DateUtils.getDBTime(subMonths(new Date(), 4).valueOf())}]);

            expect(SidebarUtils.getInboxTabSummary(['1'], reportsToDisplay, CURRENT_USER_ACCOUNT_ID).hasStaleUnreadReport).toBe(true);
        });

        it('does not flag an unread report whose newest message is recent', () => {
            const reportsToDisplay = buildReportsToDisplay([{reportID: '1', isUnreadReport: true, lastVisibleActionCreated: DateUtils.getDBTime(subMonths(new Date(), 1).valueOf())}]);

            expect(SidebarUtils.getInboxTabSummary(['1'], reportsToDisplay, CURRENT_USER_ACCOUNT_ID).hasStaleUnreadReport).toBe(false);
        });

        it('does not flag a single-expense report whose old expense report has a recent comment on its transaction thread', () => {
            // Given an unread single-expense report whose own newest message is old, but whose transaction thread just got a comment
            const reportsToDisplay = buildReportsToDisplay([
                {
                    reportID: '1',
                    isUnreadReport: true,
                    lastVisibleActionCreated: DateUtils.getDBTime(subMonths(new Date(), 4).valueOf()),
                    lastVisibleActionCreatedForInboxTab: DateUtils.getDBTime(),
                },
            ]);

            // When the Inbox tab row is summarized
            const {hasStaleUnreadReport} = SidebarUtils.getInboxTabSummary(['1'], reportsToDisplay, CURRENT_USER_ACCOUNT_ID);

            // Then the report is not stale, because the unread message is the new thread comment
            expect(hasStaleUnreadReport).toBe(false);
        });

        it('ignores the age of reports that are not unread', () => {
            const reportsToDisplay = buildReportsToDisplay([{reportID: '1', lastVisibleActionCreated: DateUtils.getDBTime(subMonths(new Date(), 4).valueOf())}]);

            expect(SidebarUtils.getInboxTabSummary(['1'], reportsToDisplay, CURRENT_USER_ACCOUNT_ID)).toEqual({
                counts: {[CONST.INBOX_TAB.TODO]: 0, [CONST.INBOX_TAB.UNREAD]: 0},
                hasStaleUnreadReport: false,
            });
        });

        it('flags stale as soon as any one unread report is stale', () => {
            const reportsToDisplay = buildReportsToDisplay([
                {reportID: '1', isUnreadReport: true, lastVisibleActionCreated: DateUtils.getDBTime()},
                {reportID: '2', isUnreadReport: true, lastVisibleActionCreated: DateUtils.getDBTime(subMonths(new Date(), 4).valueOf())},
            ]);

            expect(SidebarUtils.getInboxTabSummary(['1', '2'], reportsToDisplay, CURRENT_USER_ACCOUNT_ID).hasStaleUnreadReport).toBe(true);
        });

        it('treats a message just before the cutoff as stale and one just after it as fresh', () => {
            const stale = buildReportsToDisplay([{reportID: '1', isUnreadReport: true, lastVisibleActionCreated: DateUtils.getDBTime(subMinutes(staleCutoff(), 1).valueOf())}]);
            const fresh = buildReportsToDisplay([{reportID: '1', isUnreadReport: true, lastVisibleActionCreated: DateUtils.getDBTime(addMinutes(staleCutoff(), 1).valueOf())}]);

            expect(SidebarUtils.getInboxTabSummary(['1'], stale, CURRENT_USER_ACCOUNT_ID).hasStaleUnreadReport).toBe(true);
            expect(SidebarUtils.getInboxTabSummary(['1'], fresh, CURRENT_USER_ACCOUNT_ID).hasStaleUnreadReport).toBe(false);
        });

        it('does not flag an unread report that has no message date', () => {
            // Given unread reports whose newest message date is missing or empty
            const reportsToDisplay = buildReportsToDisplay([
                {reportID: '1', isUnreadReport: true, lastVisibleActionCreated: undefined, lastVisibleActionCreatedForInboxTab: undefined},
                {reportID: '2', isUnreadReport: true, lastVisibleActionCreated: '', lastVisibleActionCreatedForInboxTab: ''},
            ]);

            // When the Inbox tab row is summarized
            const {counts, hasStaleUnreadReport} = SidebarUtils.getInboxTabSummary(['1', '2'], reportsToDisplay, CURRENT_USER_ACCOUNT_ID);

            // Then both still count as unread, but an empty date must not read as older than the cutoff
            expect(counts[CONST.INBOX_TAB.UNREAD]).toBe(2);
            expect(hasStaleUnreadReport).toBe(false);
        });

        it('does not flag an unread report whose message date is not a valid date', () => {
            // Given an unread report with a zero date, which sorts before the cutoff when compared as a string
            const reportsToDisplay = buildReportsToDisplay([{reportID: '1', isUnreadReport: true, lastVisibleActionCreatedForInboxTab: '0000-00-00 00:00:00'}]);

            // When the Inbox tab row is summarized
            const {hasStaleUnreadReport} = SidebarUtils.getInboxTabSummary(['1'], reportsToDisplay, CURRENT_USER_ACCOUNT_ID);

            // Then the report is not stale, because the date does not describe a real message time
            expect(hasStaleUnreadReport).toBe(false);
        });

        it('does not flag an old unread report the current user is not a participant of', () => {
            // Given old unread reports with no read state for the current user: one whose participants exclude them,
            // as when an admin opens another member's report from Search, and one from a search payload without participants
            const reportsToDisplay = buildReportsToDisplay([
                {
                    reportID: '1',
                    isUnreadReport: true,
                    lastReadTime: undefined,
                    lastVisibleActionCreatedForInboxTab: fourMonthsAgo(),
                    participants: {[CURRENT_USER_ACCOUNT_ID + 1]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}},
                },
                {reportID: '2', isUnreadReport: true, lastReadTime: undefined, lastVisibleActionCreatedForInboxTab: fourMonthsAgo(), participants: undefined},
            ]);

            // When the Inbox tab row is summarized
            const {counts, hasStaleUnreadReport} = SidebarUtils.getInboxTabSummary(['1', '2'], reportsToDisplay, CURRENT_USER_ACCOUNT_ID);

            // Then they still count as unread, but neither is an old chat the user was meant to read
            expect(counts[CONST.INBOX_TAB.UNREAD]).toBe(2);
            expect(hasStaleUnreadReport).toBe(false);
        });

        it('flags an old unread chat the current user never opened', () => {
            // Given an old chat the current user was added to but never opened, so the backend sends no lastReadTime for them
            const reportsToDisplay = buildReportsToDisplay([
                {
                    reportID: '1',
                    isUnreadReport: true,
                    lastReadTime: undefined,
                    lastVisibleActionCreatedForInboxTab: fourMonthsAgo(),
                    participants: {[CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.DAILY}},
                },
            ]);

            // When the Inbox tab row is summarized
            const {hasStaleUnreadReport} = SidebarUtils.getInboxTabSummary(['1'], reportsToDisplay, CURRENT_USER_ACCOUNT_ID);

            // Then the chat is stale, because a missing lastReadTime alone does not mean the user is not a participant
            expect(hasStaleUnreadReport).toBe(true);
        });

        it('flags a stale chat the user participates in even when a non-participant report is also unread', () => {
            // Given an old unread report the user is not a participant of, next to an old unread chat they are in
            const reportsToDisplay = buildReportsToDisplay([
                {reportID: '1', isUnreadReport: true, lastVisibleActionCreatedForInboxTab: fourMonthsAgo(), participants: undefined},
                {reportID: '2', isUnreadReport: true, lastVisibleActionCreatedForInboxTab: fourMonthsAgo()},
            ]);

            // When the Inbox tab row is summarized
            const {hasStaleUnreadReport} = SidebarUtils.getInboxTabSummary(['1', '2'], reportsToDisplay, CURRENT_USER_ACCOUNT_ID);

            // Then skipping the non-participant report does not hide the real stale chat
            expect(hasStaleUnreadReport).toBe(true);
        });
    });
});
