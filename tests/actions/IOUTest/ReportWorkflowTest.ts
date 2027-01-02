/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import {renderHook} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import useReportWithTransactionsAndViolations from '@hooks/useReportWithTransactionsAndViolations';

import {putOnHold} from '@libs/actions/IOU/Hold';
import {
    addReportApprover,
    approveMoneyRequest,
    assignReportToMe,
    getReportOriginalCreationTimestamp,
    retractReport,
    submitReport,
    unapproveExpenseReport,
} from '@libs/actions/IOU/ReportWorkflow';
import {requestMoney} from '@libs/actions/IOU/TrackExpense';
import initOnyxDerivedValues from '@libs/actions/OnyxDerived';
import {createWorkspace, deleteWorkspace, generatePolicyID, setWorkspaceApprovalMode} from '@libs/actions/Policy/Policy';
import {submitMoneyRequestOnSearch} from '@libs/actions/Search';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getLatestErrorMessageField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getOriginalMessage, isSubmittedAction} from '@libs/ReportActionsUtils';
import getReportPreviewAction from '@libs/ReportPreviewActionUtils';
import {
    buildOptimisticIOUReportAction,
    canApproveIOU,
    canIOUBePaid,
    canSubmitReport,
    getBadgeFromIOUReport,
    getIOUReportActionWithBadge,
    getInvoiceReceiverPolicyID,
    isPayer,
    reasonForReportToBeInOptionList,
    requiresAttentionFromCurrentUser,
} from '@libs/ReportUtils';
import {buildOptimisticTransaction} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import * as API from '@src/libs/API';
import DateUtils from '@src/libs/DateUtils';
import {resetQueue} from '@src/libs/Network/SequentialQueue';
import {generateAccountID} from '@src/libs/UserUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy, Report, ReportAction, ReportNameValuePairs, TransactionViolation, TransactionViolations} from '@src/types/onyx';
import type {Errors} from '@src/types/onyx/OnyxCommon';
import type {ReportCollectionDataSet} from '@src/types/onyx/Report';
import type {ReportActions, ReportActionsCollectionDataSet} from '@src/types/onyx/ReportAction';
import type {AnyOnyxData} from '@src/types/onyx/Request';
import type Transaction from '@src/types/onyx/Transaction';
import type {TransactionCollectionDataSet} from '@src/types/onyx/Transaction';
import type CollectionDataSet from '@src/types/utils/CollectionDataSet';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type {InvoiceTestData} from '../../data/Invoice';
import type {MockFetch} from '../../utils/TestHelper';

import * as InvoiceData from '../../data/Invoice';
import createRandomPolicy from '../../utils/collections/policies';
import createRandomReportAction from '../../utils/collections/reportActions';
import {createRandomReport} from '../../utils/collections/reports';
import createRandomTransaction from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';
import getOnyxValue from '../../utils/getOnyxValue';
import {
    createGlobalFetchMock,
    formatPhoneNumber,
    getCurrencyDecimalsLocal,
    getOnyxData,
    getRequiredOnyxUpdate,
    getRequiredOnyxUpdates,
    getRequiredWriteCall,
    localeCompare,
    translateLocal,
} from '../../utils/TestHelper';
import {isObject} from '../../utils/typeGuards';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const topMostReportID = '23423423';
jest.mock('@src/libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    dismissModal: jest.fn(),
    dismissToPreviousRHP: jest.fn(),
    dismissToSuperWideRHP: jest.fn(),
    navigateBackToLastSuperWideRHPScreen: jest.fn(),
    dismissModalWithReport: jest.fn(),
    goBack: jest.fn(),
    getTopmostReportId: jest.fn(() => topMostReportID),
    setNavigationActionToMicrotaskQueue: jest.fn(),
    removeScreenByKey: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    getReportRouteByID: jest.fn(),
    getActiveRouteWithoutParams: jest.fn(),
    getActiveRoute: jest.fn(),
    navigationRef: {
        getRootState: jest.fn(),
        isReady: jest.fn(() => true),
    },
}));

jest.mock('@react-navigation/native');

jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => jest.fn());
jest.mock('@libs/Navigation/helpers/isReportTopmostSplitNavigator', () => jest.fn());
jest.mock('@hooks/useCardFeedsForDisplay', () => jest.fn(() => ({defaultCardFeed: null, cardFeedsByPolicy: {}})));

const RORY_EMAIL = 'rory@expensifail.com';
const RORY_ACCOUNT_ID = 3;
const RORY_PERSONAL_DETAILS_BY_LOGINS: PersonalDetailsByLogin = {
    [RORY_EMAIL]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
};
const CARLOS_EMAIL = 'cmartins@expensifail.com';
const CARLOS_ACCOUNT_ID = 1;

function getRequiredReportAction(update: unknown): Record<string, unknown> {
    if (!isObject(update) || !isObject(update.value)) {
        throw new Error('Expected an Onyx update with an object value.');
    }

    const reportAction: unknown = Object.values(update.value).at(0);
    if (!isObject(reportAction)) {
        const updateKey = typeof update.key === 'string' ? update.key : 'an unknown Onyx key';
        throw new Error(`Expected an optimistic report action in ${updateKey}.`);
    }
    return reportAction;
}

OnyxUpdateManager();

/** Reads the expenses currently in Onyx for a report, i.e. what a component would pass as the report's transactions. */
async function getReportTransactionsFromOnyx(reportID: string | undefined): Promise<Transaction[]> {
    let allTransactions: OnyxCollection<Transaction>;
    await getOnyxData({
        key: ONYXKEYS.COLLECTION.TRANSACTION,
        callback: (transactions) => {
            allTransactions = transactions;
        },
    });
    return Object.values(allTransactions ?? {}).filter((transaction): transaction is Transaction => !!transaction && transaction.reportID === reportID);
}

describe('actions/IOU/ReportWorkflow', () => {
    let mockFetch: MockFetch;

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.SESSION]: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
            },
        });
        initOnyxDerivedValues();
        IntlStore.load(CONST.LOCALES.EN);
        return waitForBatchedUpdates();
    });

    beforeEach(() => {
        mockFetch = createGlobalFetchMock();
        global.fetch = mockFetch;
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    afterEach(() => {
        mockFetch?.mockClear();
        jest.restoreAllMocks();
    });

    describe('submitReport', () => {
        it('correctly submits a report', () => {
            const amount = 10000;
            const comment = '💸💸💸💸';
            const merchant = 'NASDAQ';
            let expenseReport: OnyxEntry<Report>;
            let chatReport: OnyxEntry<Report>;
            return waitForBatchedUpdates()
                .then(async () => {
                    const policyID = generatePolicyID();
                    createWorkspace({
                        conciergeChat: undefined,
                        policyOwner: {email: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID},
                        makeMeAdmin: true,
                        policyName: "Carlos's Workspace",
                        policyID,
                        introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                        currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                        currentUserEmailParam: CARLOS_EMAIL,
                        currency: undefined,
                        isSelfTourViewed: false,
                        hasActiveAdminPolicies: false,
                        hasOwnedPaidPolicy: false,
                        activePolicy: undefined,
                        delegateAccountID: undefined,
                    });

                    const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
                    // Change the approval mode for the policy since default is Submit and Close
                    setWorkspaceApprovalMode(policy, CARLOS_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined);
                    return waitForBatchedUpdates();
                })
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: ONYXKEYS.COLLECTION.REPORT,
                                callback: (allReports) => {
                                    connection.unsubscribe();
                                    chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);

                                    resolve();
                                },
                            });
                        }),
                )
                .then(() => {
                    if (chatReport) {
                        requestMoney({
                            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                            isVendorMatchingBetaEnabled: false,
                            getCurrencyDecimals: getCurrencyDecimalsLocal,
                            conciergeChat: undefined,
                            report: chatReport,
                            participantParams: {
                                payeeEmail: RORY_EMAIL,
                                payeeAccountID: RORY_ACCOUNT_ID,
                                participant: {
                                    login: CARLOS_EMAIL,
                                    accountID: CARLOS_ACCOUNT_ID,
                                    isPolicyExpenseChat: true,
                                    reportID: chatReport.reportID,
                                },
                            },
                            transactionParams: {
                                amount,
                                attendees: [],
                                currency: CONST.CURRENCY.USD,
                                created: '',
                                merchant,
                                comment,
                            },
                            shouldGenerateTransactionThreadReport: true,
                            isASAPSubmitBetaEnabled: false,
                            currentUserAccountIDParam: 123,
                            currentUserEmailParam: 'existing@example.com',
                            transactionViolations: {},
                            policyRecentlyUsedCurrencies: [],
                            existingTransactionDraft: undefined,
                            isSelfTourViewed: false,
                            quickAction: undefined,
                            personalDetails: {},
                            delegateAccountID: undefined,
                            isTrackIntentUser: false,
                            formatPhoneNumber,
                            rules: undefined,
                        });
                    }
                    return waitForBatchedUpdates();
                })
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: ONYXKEYS.COLLECTION.REPORT,
                                callback: (allReports) => {
                                    connection.unsubscribe();
                                    expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);
                                    Onyx.merge(`report_${expenseReport?.reportID}`, {
                                        statusNum: 0,
                                        stateNum: 0,
                                    });
                                    resolve();
                                },
                            });
                        }),
                )
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: ONYXKEYS.COLLECTION.REPORT,
                                callback: (allReports) => {
                                    connection.unsubscribe();
                                    expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);

                                    // Verify report is a draft
                                    expect(expenseReport?.stateNum).toBe(0);
                                    expect(expenseReport?.statusNum).toBe(0);
                                    resolve();
                                },
                            });
                        }),
                )
                .then(async () => {
                    if (expenseReport) {
                        const expenseReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
                        submitReport({
                            rules: undefined,
                            getCurrencyDecimals: getCurrencyDecimalsLocal,
                            submitterLogin: undefined,
                            personalDetailsByLogins: {},
                            expenseReport,
                            expenseReportTransactions,
                            policy: undefined,
                            currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                            currentUserEmailParam: CARLOS_EMAIL,
                            hasViolations: true,
                            isASAPSubmitBetaEnabled: true,
                            userBillingGracePeriodEnds: undefined,
                            amountOwed: 0,
                            ownerBillingGracePeriodEnd: undefined,
                            delegateAccountID: undefined,
                            isTrackIntentUser: false,
                        });
                    }
                    return waitForBatchedUpdates();
                })
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: ONYXKEYS.COLLECTION.REPORT,
                                callback: (allReports) => {
                                    connection.unsubscribe();
                                    expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);
                                    // Report was submitted correctly
                                    expect(expenseReport?.stateNum).toBe(1);
                                    expect(expenseReport?.statusNum).toBe(1);
                                    resolve();
                                },
                            });
                        }),
                );
        });
        it('splits held expenses onto a new Draft report when submitting offline', async () => {
            // Given an open expense report with two expenses, one of which is held
            const policyID = generatePolicyID();
            const policy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                id: policyID,
                role: CONST.POLICY.ROLE.ADMIN,
                owner: CARLOS_EMAIL,
                outputCurrency: CONST.CURRENCY.USD,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            };

            const chatReport: Report = {
                ...createRandomReport(456, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: '456',
                isOwnPolicyExpenseChat: true,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                iouReportID: '123',
                policyID,
                type: CONST.REPORT.TYPE.CHAT,
            };

            const expenseReport: Report = {
                ...createRandomReport(123, undefined),
                reportID: '123',
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                policyID,
                parentReportID: chatReport.reportID,
                chatReportID: chatReport.reportID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                currency: CONST.CURRENCY.USD,
                total: 16000,
                unheldTotal: 16000,
                reimbursableTotal: 16000,
                unheldReimbursableTotal: 16000,
                nonReimbursableTotal: 0,
                unheldNonReimbursableTotal: 0,
            };

            const unheldTransaction = buildOptimisticTransaction({
                transactionParams: {
                    amount: 10000,
                    currency: CONST.CURRENCY.USD,
                    reportID: expenseReport.reportID,
                },
            });
            const heldTransaction = buildOptimisticTransaction({
                transactionParams: {
                    amount: 6000,
                    currency: CONST.CURRENCY.USD,
                    reportID: expenseReport.reportID,
                },
            });

            const reportActions: ReportActions = {};
            for (const transaction of [unheldTransaction, heldTransaction]) {
                const iouAction = buildOptimisticIOUReportAction({
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    amount: transaction.amount,
                    currency: transaction.currency,
                    comment: '',
                    participants: [],
                    transactionID: transaction.transactionID,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                });
                reportActions[iouAction.reportActionID] = iouAction;
            }

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${unheldTransaction.transactionID}`, unheldTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${heldTransaction.transactionID}`, heldTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, reportActions);
            await waitForBatchedUpdates();

            // Hold one of the two expenses
            putOnHold({
                transactionID: heldTransaction.transactionID,
                transaction: heldTransaction,
                comment: 'hold reason',
                initialReportID: expenseReport.reportID,
                initialReport: expenseReport,
                transactionReport: expenseReport,
                transactionReportActions: undefined,
                isOffline: false,
                currentUserLogin: CARLOS_EMAIL,
                currentUserAccountID: CARLOS_ACCOUNT_ID,
                transactionViolations: undefined,
                isTrackIntentUser: false,
                delegateAccountID: undefined,
                rules: undefined,
                ancestors: [],
            });
            await waitForBatchedUpdates();

            // When submitting the report while offline (callers pass the live report, refreshed by the hold)
            mockFetch?.pause?.();
            const freshExpenseReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            const expenseReportTransactions = await getReportTransactionsFromOnyx(freshExpenseReport?.reportID);
            submitReport({
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                submitterLogin: CARLOS_EMAIL,
                personalDetailsByLogins: {},
                expenseReport: freshExpenseReport,
                expenseReportTransactions,
                policy,
                currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                currentUserEmailParam: CARLOS_EMAIL,
                hasViolations: false,
                isASAPSubmitBetaEnabled: true,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
            });
            await waitForBatchedUpdates();

            // Then the original report is submitted and keeps only the unheld expense
            const submittedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(submittedReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.SUBMITTED);
            expect(submittedReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.SUBMITTED);

            const unheldTransactionAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${unheldTransaction.transactionID}`);
            expect(unheldTransactionAfter?.reportID).toBe(expenseReport.reportID);

            // And the held expense is moved to a new report in the Draft (open) state
            const heldTransactionAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${heldTransaction.transactionID}`);
            expect(heldTransactionAfter?.reportID).not.toBe(expenseReport.reportID);

            const newHeldReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${heldTransactionAfter?.reportID}`);
            expect(newHeldReport?.type).toBe(CONST.REPORT.TYPE.EXPENSE);
            expect(newHeldReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.OPEN);
            expect(newHeldReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.OPEN);

            // And the submitted report action reflects only the unheld amount, not the full total
            const submittedReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`);
            const submittedAction = Object.values(submittedReportActions ?? {}).find((action) => isSubmittedAction(action));
            expect(submittedAction).toBeTruthy();
            expect(submittedAction && getOriginalMessage(submittedAction)?.amount).toBe(10000);

            mockFetch?.resume?.();
        });

        it('skips the optimistic hold split and report state updates for a DEW policy', async () => {
            // Given an open expense report on a DEW policy with two expenses, one of which is held
            const policyID = generatePolicyID();
            const policy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                id: policyID,
                role: CONST.POLICY.ROLE.ADMIN,
                owner: CARLOS_EMAIL,
                outputCurrency: CONST.CURRENCY.USD,
                approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
            };

            const chatReport: Report = {
                ...createRandomReport(456, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: '456',
                isOwnPolicyExpenseChat: true,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                iouReportID: '123',
                policyID,
                type: CONST.REPORT.TYPE.CHAT,
            };

            const expenseReport: Report = {
                ...createRandomReport(123, undefined),
                reportID: '123',
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                policyID,
                parentReportID: chatReport.reportID,
                chatReportID: chatReport.reportID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                currency: CONST.CURRENCY.USD,
                total: 16000,
                unheldTotal: 16000,
                reimbursableTotal: 16000,
                unheldReimbursableTotal: 16000,
                nonReimbursableTotal: 0,
                unheldNonReimbursableTotal: 0,
            };

            const unheldTransaction = buildOptimisticTransaction({
                transactionParams: {
                    amount: 10000,
                    currency: CONST.CURRENCY.USD,
                    reportID: expenseReport.reportID,
                },
            });
            const heldTransaction = buildOptimisticTransaction({
                transactionParams: {
                    amount: 6000,
                    currency: CONST.CURRENCY.USD,
                    reportID: expenseReport.reportID,
                },
            });

            const reportActions: ReportActions = {};
            for (const transaction of [unheldTransaction, heldTransaction]) {
                const iouAction = buildOptimisticIOUReportAction({
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    amount: transaction.amount,
                    currency: transaction.currency,
                    comment: '',
                    participants: [],
                    transactionID: transaction.transactionID,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                });
                reportActions[iouAction.reportActionID] = iouAction;
            }

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${unheldTransaction.transactionID}`, unheldTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${heldTransaction.transactionID}`, heldTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, reportActions);
            await waitForBatchedUpdates();

            // Hold one of the two expenses
            putOnHold({
                transactionID: heldTransaction.transactionID,
                transaction: heldTransaction,
                comment: 'hold reason',
                initialReportID: expenseReport.reportID,
                initialReport: expenseReport,
                transactionReport: expenseReport,
                transactionReportActions: undefined,
                isOffline: false,
                currentUserLogin: CARLOS_EMAIL,
                currentUserAccountID: CARLOS_ACCOUNT_ID,
                transactionViolations: undefined,
                isTrackIntentUser: false,
                delegateAccountID: undefined,
                rules: undefined,
                ancestors: [],
            });
            await waitForBatchedUpdates();

            // When submitting the report while offline
            mockFetch?.pause?.();
            const freshExpenseReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            const expenseReportTransactions = await getReportTransactionsFromOnyx(freshExpenseReport?.reportID);
            submitReport({
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                submitterLogin: CARLOS_EMAIL,
                personalDetailsByLogins: {},
                expenseReport: freshExpenseReport,
                expenseReportTransactions,
                policy,
                currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                currentUserEmailParam: CARLOS_EMAIL,
                hasViolations: false,
                isASAPSubmitBetaEnabled: true,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
            });
            await waitForBatchedUpdates();

            // Then the report is not optimistically moved to the submitted state
            const submittedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(submittedReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.OPEN);
            expect(submittedReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.OPEN);

            // And the held expense is not optimistically split onto a new report either
            const heldTransactionAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${heldTransaction.transactionID}`);
            expect(heldTransactionAfter?.reportID).toBe(expenseReport.reportID);

            const unheldTransactionAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${unheldTransaction.transactionID}`);
            expect(unheldTransactionAfter?.reportID).toBe(expenseReport.reportID);

            const reportMetadata = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${expenseReport.reportID}`);
            expect(reportMetadata?.pendingExpenseAction).toBe(CONST.EXPENSE_PENDING_ACTION.SUBMIT);

            mockFetch?.resume?.();
        });

        it('is a no-op when every transaction on the report is on hold', async () => {
            // Given an open expense report with a single held expense
            const policyID = generatePolicyID();
            const policy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                id: policyID,
                role: CONST.POLICY.ROLE.ADMIN,
                owner: CARLOS_EMAIL,
                outputCurrency: CONST.CURRENCY.USD,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            };

            const chatReport: Report = {
                ...createRandomReport(456, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: '456',
                isOwnPolicyExpenseChat: true,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                iouReportID: '123',
                policyID,
                type: CONST.REPORT.TYPE.CHAT,
            };

            const expenseReport: Report = {
                ...createRandomReport(123, undefined),
                reportID: '123',
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                policyID,
                parentReportID: chatReport.reportID,
                chatReportID: chatReport.reportID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                currency: CONST.CURRENCY.USD,
                total: 6000,
                unheldTotal: 0,
                reimbursableTotal: 6000,
                unheldReimbursableTotal: 0,
                nonReimbursableTotal: 0,
                unheldNonReimbursableTotal: 0,
            };

            const heldTransaction = buildOptimisticTransaction({
                transactionParams: {
                    amount: 6000,
                    currency: CONST.CURRENCY.USD,
                    reportID: expenseReport.reportID,
                },
            });

            const iouAction = buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: heldTransaction.amount,
                currency: heldTransaction.currency,
                comment: '',
                participants: [],
                transactionID: heldTransaction.transactionID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            const reportActions: ReportActions = {
                [iouAction.reportActionID]: iouAction,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${heldTransaction.transactionID}`, heldTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, reportActions);
            await waitForBatchedUpdates();

            // Hold the only expense on the report
            putOnHold({
                transactionID: heldTransaction.transactionID,
                transaction: heldTransaction,
                comment: 'hold reason',
                initialReportID: expenseReport.reportID,
                initialReport: expenseReport,
                transactionReport: expenseReport,
                transactionReportActions: undefined,
                isOffline: false,
                currentUserLogin: CARLOS_EMAIL,
                currentUserAccountID: CARLOS_ACCOUNT_ID,
                transactionViolations: undefined,
                isTrackIntentUser: false,
                delegateAccountID: undefined,
                rules: undefined,
                ancestors: [],
            });
            await waitForBatchedUpdates();

            // When submitting the report while offline (callers pass the live report, refreshed by the hold)
            mockFetch?.pause?.();
            const freshExpenseReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            const expenseReportTransactions = await getReportTransactionsFromOnyx(freshExpenseReport?.reportID);
            submitReport({
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                submitterLogin: CARLOS_EMAIL,
                personalDetailsByLogins: {},
                expenseReport: freshExpenseReport,
                expenseReportTransactions,
                policy,
                currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                currentUserEmailParam: CARLOS_EMAIL,
                hasViolations: false,
                isASAPSubmitBetaEnabled: true,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
            });
            await waitForBatchedUpdates();

            // Then the report stays Open, and the transaction stays on the same report and on hold
            const reportAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(reportAfter?.stateNum).toBe(CONST.REPORT.STATE_NUM.OPEN);
            expect(reportAfter?.statusNum).toBe(CONST.REPORT.STATUS_NUM.OPEN);

            const transactionAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${heldTransaction.transactionID}`);
            expect(transactionAfter?.reportID).toBe(expenseReport.reportID);
            expect(transactionAfter?.comment?.hold).toBeTruthy();

            mockFetch?.resume?.();
        });

        it('splits held expenses onto a new Draft report when submitting offline on a Submit and Close policy', async () => {
            // Given an open expense report on a Submit and Close policy with two expenses, one of which is held
            const policyID = generatePolicyID();
            const policy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                id: policyID,
                role: CONST.POLICY.ROLE.ADMIN,
                owner: CARLOS_EMAIL,
                outputCurrency: CONST.CURRENCY.USD,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
            };

            const chatReport: Report = {
                ...createRandomReport(456, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: '456',
                isOwnPolicyExpenseChat: true,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                iouReportID: '123',
                policyID,
                type: CONST.REPORT.TYPE.CHAT,
            };

            const expenseReport: Report = {
                ...createRandomReport(123, undefined),
                reportID: '123',
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                policyID,
                parentReportID: chatReport.reportID,
                chatReportID: chatReport.reportID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                currency: CONST.CURRENCY.USD,
                total: 16000,
                unheldTotal: 16000,
                reimbursableTotal: 16000,
                unheldReimbursableTotal: 16000,
                nonReimbursableTotal: 0,
                unheldNonReimbursableTotal: 0,
            };

            const unheldTransaction = buildOptimisticTransaction({
                transactionParams: {
                    amount: 10000,
                    currency: CONST.CURRENCY.USD,
                    reportID: expenseReport.reportID,
                },
            });
            const heldTransaction = buildOptimisticTransaction({
                transactionParams: {
                    amount: 6000,
                    currency: CONST.CURRENCY.USD,
                    reportID: expenseReport.reportID,
                },
            });

            const reportActions: ReportActions = {};
            for (const transaction of [unheldTransaction, heldTransaction]) {
                const iouAction = buildOptimisticIOUReportAction({
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    amount: transaction.amount,
                    currency: transaction.currency,
                    comment: '',
                    participants: [],
                    transactionID: transaction.transactionID,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                });
                reportActions[iouAction.reportActionID] = iouAction;
            }

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${unheldTransaction.transactionID}`, unheldTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${heldTransaction.transactionID}`, heldTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, reportActions);
            await waitForBatchedUpdates();

            // Hold one of the two expenses
            putOnHold({
                transactionID: heldTransaction.transactionID,
                transaction: heldTransaction,
                comment: 'hold reason',
                initialReportID: expenseReport.reportID,
                initialReport: expenseReport,
                transactionReport: expenseReport,
                transactionReportActions: undefined,
                isOffline: false,
                currentUserLogin: CARLOS_EMAIL,
                currentUserAccountID: CARLOS_ACCOUNT_ID,
                transactionViolations: undefined,
                isTrackIntentUser: false,
                delegateAccountID: undefined,
                rules: undefined,
                ancestors: [],
            });
            await waitForBatchedUpdates();

            // When submitting the report while offline (callers pass the live report, refreshed by the hold)
            mockFetch?.pause?.();
            const freshExpenseReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            const expenseReportTransactions = await getReportTransactionsFromOnyx(freshExpenseReport?.reportID);
            submitReport({
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                submitterLogin: CARLOS_EMAIL,
                personalDetailsByLogins: {},
                expenseReport: freshExpenseReport,
                expenseReportTransactions,
                policy,
                currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                currentUserEmailParam: CARLOS_EMAIL,
                hasViolations: false,
                isASAPSubmitBetaEnabled: true,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
            });
            await waitForBatchedUpdates();

            // Then the original report is closed and keeps only the unheld expense
            const submittedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(submittedReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.APPROVED);
            expect(submittedReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.CLOSED);

            const unheldTransactionAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${unheldTransaction.transactionID}`);
            expect(unheldTransactionAfter?.reportID).toBe(expenseReport.reportID);

            // And the held expense is moved to a new report in the Draft (open) state instead of being closed along with the rest
            const heldTransactionAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${heldTransaction.transactionID}`);
            expect(heldTransactionAfter?.reportID).not.toBe(expenseReport.reportID);

            const newHeldReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${heldTransactionAfter?.reportID}`);
            expect(newHeldReport?.type).toBe(CONST.REPORT.TYPE.EXPENSE);
            expect(newHeldReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.OPEN);
            expect(newHeldReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.OPEN);

            // And the submitted report action reflects only the unheld amount, not the full total
            const submittedReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`);
            const submittedAction = Object.values(submittedReportActions ?? {}).find((action) => isSubmittedAction(action));
            expect(submittedAction).toBeTruthy();
            expect(submittedAction && getOriginalMessage(submittedAction)?.amount).toBe(10000);

            mockFetch?.resume?.();
        });
        it('merges policyRecentlyUsedCurrencies into recently used currencies', () => {
            const amount = 10000;
            const comment = 'Test expense';
            const merchant = 'Test Merchant';
            const initialCurrencies = [CONST.CURRENCY.USD, CONST.CURRENCY.EUR];
            let chatReport: OnyxEntry<Report>;

            return waitForBatchedUpdates()
                .then(async () => {
                    const policyID = generatePolicyID();
                    createWorkspace({
                        conciergeChat: undefined,
                        policyOwner: {email: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID},
                        makeMeAdmin: true,
                        policyName: "Carlos's Workspace",
                        policyID,
                        introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                        currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                        currentUserEmailParam: CARLOS_EMAIL,
                        currency: undefined,
                        isSelfTourViewed: false,
                        hasActiveAdminPolicies: false,
                        hasOwnedPaidPolicy: false,
                        activePolicy: undefined,
                        delegateAccountID: undefined,
                    });

                    const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
                    setWorkspaceApprovalMode(policy, CARLOS_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined, {
                        isASAPSubmitBetaEnabled: false,
                        personalDetailsByLogins: undefined,
                    });
                    return waitForBatchedUpdates();
                })
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: ONYXKEYS.COLLECTION.REPORT,
                                callback: (allReports) => {
                                    connection.unsubscribe();
                                    chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);

                                    resolve();
                                },
                            });
                        }),
                )
                .then(() => {
                    if (chatReport) {
                        requestMoney({
                            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                            isVendorMatchingBetaEnabled: false,
                            getCurrencyDecimals: getCurrencyDecimalsLocal,
                            conciergeChat: undefined,
                            report: chatReport,
                            participantParams: {
                                payeeEmail: RORY_EMAIL,
                                payeeAccountID: RORY_ACCOUNT_ID,
                                participant: {
                                    login: CARLOS_EMAIL,
                                    accountID: CARLOS_ACCOUNT_ID,
                                    isPolicyExpenseChat: true,
                                    reportID: chatReport.reportID,
                                },
                            },
                            transactionParams: {
                                amount,
                                attendees: [],
                                currency: CONST.CURRENCY.GBP,
                                created: '',
                                merchant,
                                comment,
                            },
                            shouldGenerateTransactionThreadReport: true,
                            isASAPSubmitBetaEnabled: false,
                            currentUserAccountIDParam: 123,
                            currentUserEmailParam: 'existing@example.com',
                            transactionViolations: {},
                            policyRecentlyUsedCurrencies: initialCurrencies,
                            existingTransactionDraft: undefined,
                            isSelfTourViewed: false,
                            quickAction: undefined,
                            personalDetails: {},
                            delegateAccountID: undefined,
                            isTrackIntentUser: false,
                            formatPhoneNumber,
                            rules: undefined,
                        });
                    }
                    return waitForBatchedUpdates();
                })
                .then(async () => {
                    const recentlyUsedCurrencies = await getOnyxValue(ONYXKEYS.RECENTLY_USED_CURRENCIES);
                    expect(recentlyUsedCurrencies).toEqual([CONST.CURRENCY.GBP, ...initialCurrencies]);
                });
        });
        it('correctly submits a report with Submit and Close approval mode', () => {
            const amount = 10000;
            const comment = '💸💸💸💸';
            const merchant = 'NASDAQ';
            let expenseReport: OnyxEntry<Report>;
            let chatReport: OnyxEntry<Report>;
            let policy: OnyxEntry<Policy>;

            return (
                waitForBatchedUpdates()
                    .then(() => {
                        createWorkspace({
                            conciergeChat: undefined,
                            policyOwner: {
                                email: CARLOS_EMAIL,
                                accountID: CARLOS_ACCOUNT_ID,
                            },
                            makeMeAdmin: true,
                            policyName: "Carlos's Workspace",
                            policyID: undefined,
                            engagementChoice: CONST.ONBOARDING_CHOICES.CHAT_SPLIT,
                            introSelected: {choice: CONST.ONBOARDING_CHOICES.CHAT_SPLIT},
                            currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                            currentUserEmailParam: CARLOS_EMAIL,
                            currency: undefined,
                            isSelfTourViewed: false,
                            hasActiveAdminPolicies: false,
                            hasOwnedPaidPolicy: false,
                            activePolicy: undefined,
                            delegateAccountID: undefined,
                        });
                        return waitForBatchedUpdates();
                    })
                    .then(
                        () =>
                            new Promise<void>((resolve) => {
                                const connection = Onyx.connect({
                                    key: ONYXKEYS.COLLECTION.REPORT,
                                    callback: (allReports) => {
                                        connection.unsubscribe();
                                        chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
                                        resolve();
                                    },
                                });
                            }),
                    )
                    .then(() => {
                        if (chatReport) {
                            requestMoney({
                                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                                isVendorMatchingBetaEnabled: false,
                                getCurrencyDecimals: getCurrencyDecimalsLocal,
                                conciergeChat: undefined,
                                report: chatReport,
                                participantParams: {
                                    payeeEmail: RORY_EMAIL,
                                    payeeAccountID: RORY_ACCOUNT_ID,
                                    participant: {
                                        login: CARLOS_EMAIL,
                                        accountID: CARLOS_ACCOUNT_ID,
                                        isPolicyExpenseChat: true,
                                        reportID: chatReport.reportID,
                                    },
                                },
                                transactionParams: {
                                    amount,
                                    attendees: [],
                                    currency: CONST.CURRENCY.USD,
                                    created: '',
                                    merchant,
                                    comment,
                                    reimbursable: true,
                                },
                                shouldGenerateTransactionThreadReport: true,
                                isASAPSubmitBetaEnabled: false,
                                currentUserAccountIDParam: 123,
                                currentUserEmailParam: 'existing@example.com',
                                transactionViolations: {},
                                policyRecentlyUsedCurrencies: [],
                                isSelfTourViewed: false,
                                quickAction: undefined,
                                existingTransactionDraft: undefined,
                                personalDetails: {},
                                delegateAccountID: undefined,
                                isTrackIntentUser: false,
                                formatPhoneNumber,
                                rules: undefined,
                            });
                        }
                        return waitForBatchedUpdates();
                    })
                    .then(
                        () =>
                            new Promise<void>((resolve) => {
                                const connection = Onyx.connect({
                                    key: ONYXKEYS.COLLECTION.REPORT,
                                    callback: (allReports) => {
                                        connection.unsubscribe();
                                        chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
                                        resolve();
                                    },
                                });
                            }),
                    )
                    .then(() => {
                        if (chatReport) {
                            requestMoney({
                                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                                isVendorMatchingBetaEnabled: false,
                                getCurrencyDecimals: getCurrencyDecimalsLocal,
                                conciergeChat: undefined,
                                report: chatReport,
                                participantParams: {
                                    payeeEmail: RORY_EMAIL,
                                    payeeAccountID: RORY_ACCOUNT_ID,
                                    participant: {
                                        login: CARLOS_EMAIL,
                                        accountID: CARLOS_ACCOUNT_ID,
                                        isPolicyExpenseChat: true,
                                        reportID: chatReport.reportID,
                                    },
                                },
                                transactionParams: {
                                    amount,
                                    attendees: [],
                                    currency: CONST.CURRENCY.USD,
                                    created: '',
                                    merchant,
                                    comment,
                                    reimbursable: true,
                                },
                                shouldGenerateTransactionThreadReport: true,
                                isASAPSubmitBetaEnabled: false,
                                currentUserAccountIDParam: 123,
                                currentUserEmailParam: 'existing@example.com',
                                transactionViolations: {},
                                policyRecentlyUsedCurrencies: [],
                                isSelfTourViewed: false,
                                quickAction: undefined,
                                existingTransactionDraft: undefined,
                                personalDetails: {},
                                delegateAccountID: undefined,
                                isTrackIntentUser: false,
                                formatPhoneNumber,
                                rules: undefined,
                            });
                        }
                        return waitForBatchedUpdates();
                    })
                    .then(
                        () =>
                            new Promise<void>((resolve) => {
                                const connection = Onyx.connect({
                                    key: ONYXKEYS.COLLECTION.POLICY,
                                    callback: (allPolicies) => {
                                        connection.unsubscribe();
                                        policy = Object.values(allPolicies ?? {}).find((p): p is OnyxEntry<Policy> => p?.name === "Carlos's Workspace");
                                        expect(policy).toBeTruthy();
                                        resolve();
                                    },
                                });
                            }),
                    )
                    .then(
                        () =>
                            new Promise<void>((resolve) => {
                                const connection = Onyx.connect({
                                    key: ONYXKEYS.COLLECTION.REPORT,
                                    callback: (allReports) => {
                                        connection.unsubscribe();
                                        expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);

                                        Onyx.merge(`report_${expenseReport?.reportID}`, {
                                            statusNum: 0,
                                            stateNum: 0,
                                        });
                                        resolve();
                                    },
                                });
                            }),
                    )
                    // Switch session to Carlos (admin) to test canIOUBePaid from the payer's perspective
                    .then(() =>
                        Onyx.merge(ONYXKEYS.SESSION, {
                            accountID: CARLOS_ACCOUNT_ID,
                            email: CARLOS_EMAIL,
                        }),
                    )
                    .then(() => waitForBatchedUpdates())
                    .then(() => {
                        expect(canIOUBePaid(expenseReport, chatReport, policy, {}, CARLOS_EMAIL, CARLOS_ACCOUNT_ID, [], true, false)).toBe(true);
                        expect(canIOUBePaid(expenseReport, chatReport, policy, {}, CARLOS_EMAIL, CARLOS_ACCOUNT_ID, [], false, false)).toBe(true);
                    })
                    .then(
                        () =>
                            new Promise<void>((resolve) => {
                                const connection = Onyx.connect({
                                    key: ONYXKEYS.COLLECTION.REPORT,
                                    callback: (allReports) => {
                                        connection.unsubscribe();
                                        expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);

                                        resolve();
                                        // Verify report is a draft
                                        expect(expenseReport?.stateNum).toBe(0);
                                        expect(expenseReport?.statusNum).toBe(0);

                                        expect(canIOUBePaid(expenseReport, chatReport, policy, {}, CARLOS_EMAIL, CARLOS_ACCOUNT_ID, [], true, false)).toBe(false);
                                        expect(canIOUBePaid(expenseReport, chatReport, policy, {}, CARLOS_EMAIL, CARLOS_ACCOUNT_ID, [], false, false)).toBe(false);
                                    },
                                });
                            }),
                    )
                    .then(async () => {
                        if (expenseReport) {
                            const expenseReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
                            submitReport({
                                rules: undefined,
                                getCurrencyDecimals: getCurrencyDecimalsLocal,
                                submitterLogin: undefined,
                                personalDetailsByLogins: {},
                                expenseReport,
                                expenseReportTransactions,
                                policy,
                                currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                                currentUserEmailParam: CARLOS_EMAIL,
                                hasViolations: true,
                                isASAPSubmitBetaEnabled: true,
                                userBillingGracePeriodEnds: undefined,
                                amountOwed: 0,
                                ownerBillingGracePeriodEnd: undefined,
                                delegateAccountID: undefined,
                                isTrackIntentUser: false,
                            });
                        }
                        return waitForBatchedUpdates();
                    })
                    .then(
                        () =>
                            new Promise<void>((resolve) => {
                                const connection = Onyx.connect({
                                    key: ONYXKEYS.COLLECTION.REPORT,
                                    callback: (allReports) => {
                                        connection.unsubscribe();
                                        expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);

                                        resolve();
                                        // Report is closed since the default policy settings is Submit and Close
                                        expect(expenseReport?.stateNum).toBe(2);
                                        expect(expenseReport?.statusNum).toBe(2);

                                        expect(canIOUBePaid(expenseReport, chatReport, policy, {}, CARLOS_EMAIL, CARLOS_ACCOUNT_ID, [], true, false)).toBe(true);
                                        expect(canIOUBePaid(expenseReport, chatReport, policy, {}, CARLOS_EMAIL, CARLOS_ACCOUNT_ID, [], false, false)).toBe(true);
                                    },
                                });
                            }),
                    )
                    .then(() => {
                        if (policy) {
                            const reportToArchive = [];
                            if (expenseReport) {
                                reportToArchive.push(expenseReport);
                            }
                            if (chatReport) {
                                reportToArchive.push(chatReport);
                            }

                            deleteWorkspace({
                                policies: {
                                    [`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`]: policy,
                                },
                                policyID: policy.id,
                                personalPolicyID: undefined,
                                activePolicyID: undefined,
                                policyName: policy.name,
                                lastAccessedWorkspacePolicyID: undefined,
                                policyCardFeeds: undefined,
                                lastSelectedFeed: undefined,
                                lastSelectedExpensifyCardFeed: undefined,
                                reportsToArchive: reportToArchive,
                                transactionViolations: undefined,
                                reimbursementAccountError: undefined,
                                lastUsedPaymentMethods: undefined,
                                localeCompare,
                                currentUserAccountID: CARLOS_ACCOUNT_ID,
                                currentUserLogin: CARLOS_EMAIL,
                                accountIDToLogin: {},
                            });
                        }
                        return waitForBatchedUpdates();
                    })
                    .then(() => {
                        // Delete workspace action will be replaced with archive workspace.
                        // Simulate archive workspace response with merging archivedDate to the policy.
                        return Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy?.id}`, {
                            archivedDate: DateUtils.getDBTime(),
                        });
                    })
                    .then(
                        () =>
                            new Promise<void>((resolve) => {
                                const connection = Onyx.connect({
                                    key: ONYXKEYS.COLLECTION.POLICY,
                                    callback: (allPolicies) => {
                                        connection.unsubscribe();
                                        policy = Object.values(allPolicies ?? {}).find((p): p is OnyxEntry<Policy> => p?.id === policy?.id);
                                        resolve();
                                    },
                                });
                            }),
                    )
                    .then(
                        () =>
                            new Promise<void>((resolve) => {
                                const connection = Onyx.connect({
                                    key: ONYXKEYS.COLLECTION.REPORT,
                                    callback: (allReports) => {
                                        connection.unsubscribe();
                                        chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);

                                        expect(canIOUBePaid(expenseReport, chatReport, policy, {}, CARLOS_EMAIL, CARLOS_ACCOUNT_ID, [], true, false)).toBe(false);
                                        expect(canIOUBePaid(expenseReport, chatReport, policy, {}, CARLOS_EMAIL, CARLOS_ACCOUNT_ID, [], false, false)).toBe(false);
                                        resolve();
                                    },
                                });
                            }),
                    )
            );
        });
        it('correctly implements error handling', () => {
            const amount = 10000;
            const comment = '💸💸💸💸';
            const merchant = 'NASDAQ';
            let expenseReport: OnyxEntry<Report>;
            let chatReport: OnyxEntry<Report>;
            let policy: OnyxEntry<Policy>;

            return (
                waitForBatchedUpdates()
                    .then(() => {
                        createWorkspace({
                            conciergeChat: undefined,
                            policyOwner: {
                                email: CARLOS_EMAIL,
                                accountID: CARLOS_ACCOUNT_ID,
                            },
                            makeMeAdmin: true,
                            policyName: "Carlos's Workspace",
                            policyID: undefined,
                            engagementChoice: CONST.ONBOARDING_CHOICES.CHAT_SPLIT,
                            introSelected: {choice: CONST.ONBOARDING_CHOICES.CHAT_SPLIT},
                            currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                            currentUserEmailParam: CARLOS_EMAIL,
                            currency: undefined,
                            isSelfTourViewed: false,
                            hasActiveAdminPolicies: false,
                            hasOwnedPaidPolicy: false,
                            activePolicy: undefined,
                            delegateAccountID: undefined,
                        });
                        return waitForBatchedUpdates();
                    })
                    .then(
                        () =>
                            new Promise<void>((resolve) => {
                                const connection = Onyx.connect({
                                    key: ONYXKEYS.COLLECTION.REPORT,
                                    callback: (allReports) => {
                                        connection.unsubscribe();
                                        chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
                                        resolve();
                                    },
                                });
                            }),
                    )
                    .then(() => {
                        if (chatReport) {
                            requestMoney({
                                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                                isVendorMatchingBetaEnabled: false,
                                getCurrencyDecimals: getCurrencyDecimalsLocal,
                                conciergeChat: undefined,
                                report: chatReport,
                                participantParams: {
                                    payeeEmail: RORY_EMAIL,
                                    payeeAccountID: RORY_ACCOUNT_ID,
                                    participant: {
                                        login: CARLOS_EMAIL,
                                        accountID: CARLOS_ACCOUNT_ID,
                                        isPolicyExpenseChat: true,
                                        reportID: chatReport.reportID,
                                    },
                                },
                                transactionParams: {
                                    amount,
                                    attendees: [],
                                    currency: CONST.CURRENCY.USD,
                                    created: '',
                                    merchant,
                                    comment,
                                    reimbursable: true,
                                },
                                shouldGenerateTransactionThreadReport: true,
                                isASAPSubmitBetaEnabled: false,
                                currentUserAccountIDParam: 123,
                                currentUserEmailParam: 'existing@example.com',
                                transactionViolations: {},
                                policyRecentlyUsedCurrencies: [],
                                isSelfTourViewed: false,
                                quickAction: undefined,
                                existingTransactionDraft: undefined,
                                personalDetails: {},
                                delegateAccountID: undefined,
                                isTrackIntentUser: false,
                                formatPhoneNumber,
                                rules: undefined,
                            });
                        }
                        return waitForBatchedUpdates();
                    })
                    .then(
                        () =>
                            new Promise<void>((resolve) => {
                                const connection = Onyx.connect({
                                    key: ONYXKEYS.COLLECTION.REPORT,
                                    callback: (allReports) => {
                                        connection.unsubscribe();
                                        chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
                                        resolve();
                                    },
                                });
                            }),
                    )
                    .then(() => {
                        if (chatReport) {
                            requestMoney({
                                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                                isVendorMatchingBetaEnabled: false,
                                getCurrencyDecimals: getCurrencyDecimalsLocal,
                                conciergeChat: undefined,
                                report: chatReport,
                                participantParams: {
                                    payeeEmail: RORY_EMAIL,
                                    payeeAccountID: RORY_ACCOUNT_ID,
                                    participant: {
                                        login: CARLOS_EMAIL,
                                        accountID: CARLOS_ACCOUNT_ID,
                                        isPolicyExpenseChat: true,
                                        reportID: chatReport.reportID,
                                    },
                                },
                                transactionParams: {
                                    amount,
                                    attendees: [],
                                    currency: CONST.CURRENCY.USD,
                                    created: '',
                                    merchant,
                                    comment,
                                    reimbursable: true,
                                },
                                shouldGenerateTransactionThreadReport: true,
                                isASAPSubmitBetaEnabled: false,
                                currentUserAccountIDParam: 123,
                                currentUserEmailParam: 'existing@example.com',
                                transactionViolations: {},
                                policyRecentlyUsedCurrencies: [],
                                isSelfTourViewed: false,
                                quickAction: undefined,
                                existingTransactionDraft: undefined,
                                personalDetails: {},
                                delegateAccountID: undefined,
                                isTrackIntentUser: false,
                                formatPhoneNumber,
                                rules: undefined,
                            });
                        }
                        return waitForBatchedUpdates();
                    })
                    .then(
                        () =>
                            new Promise<void>((resolve) => {
                                const connection = Onyx.connect({
                                    key: ONYXKEYS.COLLECTION.POLICY,
                                    callback: (allPolicies) => {
                                        connection.unsubscribe();
                                        policy = Object.values(allPolicies ?? {}).find((p): p is OnyxEntry<Policy> => p?.name === "Carlos's Workspace");
                                        expect(policy).toBeTruthy();
                                        resolve();
                                    },
                                });
                            }),
                    )
                    .then(
                        () =>
                            new Promise<void>((resolve) => {
                                const connection = Onyx.connect({
                                    key: ONYXKEYS.COLLECTION.REPORT,
                                    callback: (allReports) => {
                                        connection.unsubscribe();
                                        expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);

                                        Onyx.merge(`report_${expenseReport?.reportID}`, {
                                            statusNum: 0,
                                            stateNum: 0,
                                        });
                                        resolve();
                                    },
                                });
                            }),
                    )
                    // Switch session to Carlos (admin) to test canIOUBePaid from the payer's perspective
                    .then(() =>
                        Onyx.merge(ONYXKEYS.SESSION, {
                            accountID: CARLOS_ACCOUNT_ID,
                            email: CARLOS_EMAIL,
                        }),
                    )
                    .then(() => waitForBatchedUpdates())
                    .then(() => {
                        expect(canIOUBePaid(expenseReport, chatReport, policy, {}, CARLOS_EMAIL, CARLOS_ACCOUNT_ID, [], true, false)).toBe(true);
                        expect(canIOUBePaid(expenseReport, chatReport, policy, {}, CARLOS_EMAIL, CARLOS_ACCOUNT_ID, [], false, false)).toBe(true);
                    })
                    .then(
                        () =>
                            new Promise<void>((resolve) => {
                                const connection = Onyx.connect({
                                    key: ONYXKEYS.COLLECTION.REPORT,
                                    callback: (allReports) => {
                                        connection.unsubscribe();
                                        expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);

                                        // Verify report is a draft
                                        expect(expenseReport?.stateNum).toBe(0);
                                        expect(expenseReport?.statusNum).toBe(0);
                                        resolve();
                                    },
                                });
                            }),
                    )
                    .then(async () => {
                        mockFetch?.fail?.();
                        if (expenseReport) {
                            const expenseReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
                            submitReport({
                                rules: undefined,
                                getCurrencyDecimals: getCurrencyDecimalsLocal,
                                submitterLogin: undefined,
                                personalDetailsByLogins: {},
                                expenseReport,
                                expenseReportTransactions,
                                policy: undefined,
                                currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                                currentUserEmailParam: CARLOS_EMAIL,
                                hasViolations: true,
                                isASAPSubmitBetaEnabled: true,
                                userBillingGracePeriodEnds: undefined,
                                amountOwed: 0,
                                ownerBillingGracePeriodEnd: undefined,
                                delegateAccountID: undefined,
                                isTrackIntentUser: false,
                            });
                        }
                        return waitForBatchedUpdates();
                    })
                    .then(
                        () =>
                            new Promise<void>((resolve) => {
                                const connection = Onyx.connect({
                                    key: ONYXKEYS.COLLECTION.REPORT,
                                    callback: (allReports) => {
                                        connection.unsubscribe();
                                        expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);

                                        // Report was submitted with some fail
                                        expect(expenseReport?.stateNum).toBe(0);
                                        expect(expenseReport?.statusNum).toBe(0);
                                        expect(canIOUBePaid(expenseReport, chatReport, policy, {}, CARLOS_EMAIL, CARLOS_ACCOUNT_ID, [], true, false)).toBe(false);
                                        expect(canIOUBePaid(expenseReport, chatReport, policy, {}, CARLOS_EMAIL, CARLOS_ACCOUNT_ID, [], false, false)).toBe(false);
                                        resolve();
                                    },
                                });
                            }),
                    )
            );
        });

        it('should not set stateNum, statusNum, or nextStep optimistically when submitting with Dynamic External Workflow policy', () => {
            const amount = 10000;
            const comment = '💸💸💸💸';
            const merchant = 'NASDAQ';
            let expenseReport: OnyxEntry<Report>;
            let chatReport: OnyxEntry<Report>;
            let policy: OnyxEntry<Policy>;
            let nextStepBeforeSubmit: Report['nextStep'];
            const policyID = generatePolicyID();
            createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: 'Test Workspace with Dynamic External Workflow',
                policyID,
                introSelected: undefined,
                currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                currentUserEmailParam: CARLOS_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            return waitForBatchedUpdates()
                .then(async () => {
                    policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
                    setWorkspaceApprovalMode(policy, CARLOS_EMAIL, CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined, {
                        isASAPSubmitBetaEnabled: false,
                        personalDetailsByLogins: undefined,
                    });
                    return waitForBatchedUpdates();
                })
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: ONYXKEYS.COLLECTION.POLICY,
                                callback: (allPolicies) => {
                                    connection.unsubscribe();
                                    policy = Object.values(allPolicies ?? {}).find((p): p is OnyxEntry<Policy> => p?.id === policyID);
                                    expect(policy).toBeTruthy();
                                    expect(policy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL);
                                    resolve();
                                },
                            });
                        }),
                )
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: ONYXKEYS.COLLECTION.REPORT,
                                callback: (allReports) => {
                                    connection.unsubscribe();
                                    chatReport = Object.values(allReports ?? {}).find(
                                        (report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT && report.policyID === policyID,
                                    );
                                    resolve();
                                },
                            });
                        }),
                )
                .then(() => {
                    if (chatReport) {
                        requestMoney({
                            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                            isVendorMatchingBetaEnabled: false,
                            getCurrencyDecimals: getCurrencyDecimalsLocal,
                            conciergeChat: undefined,
                            report: chatReport,
                            participantParams: {
                                payeeEmail: RORY_EMAIL,
                                payeeAccountID: RORY_ACCOUNT_ID,
                                participant: {
                                    login: CARLOS_EMAIL,
                                    accountID: CARLOS_ACCOUNT_ID,
                                    isPolicyExpenseChat: true,
                                    reportID: chatReport.reportID,
                                },
                            },
                            transactionParams: {
                                amount,
                                attendees: [],
                                currency: CONST.CURRENCY.USD,
                                created: '',
                                merchant,
                                comment,
                                reimbursable: true,
                            },
                            shouldGenerateTransactionThreadReport: true,
                            isASAPSubmitBetaEnabled: false,
                            currentUserAccountIDParam: RORY_ACCOUNT_ID,
                            currentUserEmailParam: RORY_EMAIL,
                            transactionViolations: {},
                            policyRecentlyUsedCurrencies: [],
                            existingTransactionDraft: undefined,
                            isSelfTourViewed: false,
                            quickAction: undefined,
                            personalDetails: {},
                            delegateAccountID: undefined,
                            isTrackIntentUser: false,
                            formatPhoneNumber,
                            rules: undefined,
                        });
                    }
                    return waitForBatchedUpdates();
                })
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: ONYXKEYS.COLLECTION.REPORT,
                                callback: (allReports) => {
                                    connection.unsubscribe();
                                    expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE && report?.policyID === policyID);
                                    Onyx.merge(`report_${expenseReport?.reportID}`, {
                                        statusNum: 0,
                                        stateNum: 0,
                                    });
                                    resolve();
                                },
                            });
                        }),
                )
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: ONYXKEYS.COLLECTION.REPORT,
                                callback: (allReports) => {
                                    connection.unsubscribe();
                                    expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE && report?.policyID === policyID);

                                    expect(expenseReport?.stateNum).toBe(0);
                                    expect(expenseReport?.statusNum).toBe(0);
                                    nextStepBeforeSubmit = expenseReport?.nextStep;
                                    resolve();
                                },
                            });
                        }),
                )
                .then(async () => {
                    if (expenseReport) {
                        const expenseReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
                        submitReport({
                            rules: undefined,
                            getCurrencyDecimals: getCurrencyDecimalsLocal,
                            submitterLogin: undefined,
                            personalDetailsByLogins: {},
                            expenseReport,
                            expenseReportTransactions,
                            policy,
                            currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                            currentUserEmailParam: CARLOS_EMAIL,
                            hasViolations: true,
                            isASAPSubmitBetaEnabled: true,
                            userBillingGracePeriodEnds: undefined,
                            amountOwed: 0,
                            ownerBillingGracePeriodEnd: undefined,
                            delegateAccountID: undefined,
                            isTrackIntentUser: false,
                        });
                    }
                    return waitForBatchedUpdates();
                })
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: ONYXKEYS.COLLECTION.REPORT,
                                callback: (allReports) => {
                                    connection.unsubscribe();
                                    expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE && report?.policyID === policyID);

                                    expect(expenseReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.OPEN);
                                    expect(expenseReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.OPEN);
                                    expect(expenseReport?.nextStep).toEqual(nextStepBeforeSubmit);
                                    expect(expenseReport?.pendingFields?.nextStep).toBeUndefined();

                                    resolve();
                                },
                            });
                        }),
                );
        });

        it('should not submit when amountOwed triggers billing restriction', async () => {
            const policyID = generatePolicyID();
            const ownerAccountID = CARLOS_ACCOUNT_ID;

            // Set up a policy owned by the current user
            await Onyx.set(ONYXKEYS.SESSION, {
                email: CARLOS_EMAIL,
                accountID: CARLOS_ACCOUNT_ID,
            });
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                ownerAccountID,
                role: CONST.POLICY.ROLE.ADMIN,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

            // Set the owner billing grace end period to the past
            const pastDate = Math.floor(Date.now() / 1000) - 86400 * 30; // 30 days ago
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END, pastDate);
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED, 100);

            const expenseReport = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                ownerAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);

            // Clear previous Navigation.navigate calls
            jest.mocked(Navigation.navigate).mockClear();

            // Submit with amountOwed > 0 should trigger restriction
            const expenseReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
            submitReport({
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                submitterLogin: undefined,
                personalDetailsByLogins: {},
                expenseReport,
                expenseReportTransactions,
                policy,
                currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                currentUserEmailParam: CARLOS_EMAIL,
                hasViolations: false,
                isASAPSubmitBetaEnabled: true,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 100,
                ownerBillingGracePeriodEnd: pastDate,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
            });

            await waitForBatchedUpdates();

            // Verify Navigation.navigate was called with the restricted action route
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(policyID));
        });

        it('should submit successfully when amountOwed is 0', async () => {
            const policyID = generatePolicyID();

            await Onyx.set(ONYXKEYS.SESSION, {
                email: CARLOS_EMAIL,
                accountID: CARLOS_ACCOUNT_ID,
            });
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                role: CONST.POLICY.ROLE.ADMIN,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

            // Set the owner billing grace end period to the past
            const pastDate = Math.floor(Date.now() / 1000) - 86400 * 30;
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END, pastDate);
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED, 0);

            createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: "Carlos's Workspace",
                policyID,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                currentUserEmailParam: CARLOS_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });

            setWorkspaceApprovalMode(policy, CARLOS_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined, {
                isASAPSubmitBetaEnabled: false,
                personalDetailsByLogins: undefined,
            });
            await waitForBatchedUpdates();

            let chatReport: OnyxEntry<Report>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.REPORT,
                callback: (allReports) => {
                    chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT && report?.policyID === policyID);
                },
            });

            if (chatReport) {
                requestMoney({
                    personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                    isVendorMatchingBetaEnabled: false,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    conciergeChat: undefined,
                    report: chatReport,
                    participantParams: {
                        payeeEmail: RORY_EMAIL,
                        payeeAccountID: RORY_ACCOUNT_ID,
                        participant: {
                            login: CARLOS_EMAIL,
                            accountID: CARLOS_ACCOUNT_ID,
                            isPolicyExpenseChat: true,
                            reportID: chatReport.reportID,
                        },
                    },
                    transactionParams: {
                        amount: 10000,
                        attendees: [],
                        currency: CONST.CURRENCY.USD,
                        created: '',
                        merchant: 'Test',
                        comment: 'Test expense',
                    },
                    shouldGenerateTransactionThreadReport: true,
                    isASAPSubmitBetaEnabled: false,
                    currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                    currentUserEmailParam: CARLOS_EMAIL,
                    transactionViolations: {},
                    policyRecentlyUsedCurrencies: [],
                    existingTransactionDraft: undefined,
                    isSelfTourViewed: false,
                    quickAction: undefined,
                    personalDetails: {},
                    delegateAccountID: undefined,
                    isTrackIntentUser: false,
                    formatPhoneNumber,
                    rules: undefined,
                });
            }
            await waitForBatchedUpdates();

            let expenseReport: OnyxEntry<Report>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.REPORT,
                callback: (allReports) => {
                    expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE && report?.policyID === policyID);
                },
            });

            if (expenseReport) {
                await Onyx.merge(`report_${expenseReport.reportID}`, {
                    statusNum: 0,
                    stateNum: 0,
                });
                await waitForBatchedUpdates();

                jest.mocked(Navigation.navigate).mockClear();

                const ownerBillingGracePeriodEnd = Math.floor(Date.now() / 1000) - 86400 * 30;
                const expenseReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
                submitReport({
                    rules: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    submitterLogin: undefined,
                    personalDetailsByLogins: {},
                    expenseReport,
                    expenseReportTransactions,
                    policy,
                    currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                    currentUserEmailParam: CARLOS_EMAIL,
                    hasViolations: false,
                    isASAPSubmitBetaEnabled: true,
                    userBillingGracePeriodEnds: undefined,
                    amountOwed: 0,
                    ownerBillingGracePeriodEnd,
                    delegateAccountID: undefined,
                    isTrackIntentUser: false,
                });

                await waitForBatchedUpdates();

                // Should NOT navigate to restricted action
                expect(Navigation.navigate).not.toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(policyID));
            }
        });

        it('omits the API managerAccountID but keeps the existing report manager optimistically when policy employee data is missing', async () => {
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const policyID = '1';
            const submitterAccountID = 100;
            const correctManagerAccountID = 101;
            const defaultApproverAccountID = 102;
            const submitterEmail = 'submitter@example.com';
            const correctManagerEmail = 'correct-manager@example.com';
            const defaultApproverEmail = 'default-approver@example.com';

            const personalDetailsByLogins: PersonalDetailsByLogin = {
                [submitterEmail]: {accountID: submitterAccountID, login: submitterEmail},
                [correctManagerEmail]: {accountID: correctManagerAccountID, login: correctManagerEmail},
                [defaultApproverEmail]: {accountID: defaultApproverAccountID, login: defaultApproverEmail},
            };

            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: defaultApproverEmail,
                owner: defaultApproverEmail,
                employeeList: {},
            };
            const expenseReport: Report = {
                ...createRandomReport(Number(policyID), undefined),
                reportID: '1',
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: submitterAccountID,
                managerID: correctManagerAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                total: 1000,
                currency: CONST.CURRENCY.USD,
            };

            const expenseReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
            submitReport({
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                submitterLogin: submitterEmail,
                personalDetailsByLogins,
                expenseReport,
                expenseReportTransactions,
                policy,
                currentUserAccountIDParam: submitterAccountID,
                currentUserEmailParam: submitterEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
            });

            const [, parameters, onyxData] = getRequiredWriteCall(apiWriteSpy.mock.calls);
            // The client route isn't reliable here, so we let the server route the report by the live workflow.
            expect(parameters).not.toHaveProperty('managerAccountID');

            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`;
            const optimisticReportUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', reportKey, Onyx.METHOD.MERGE, true);
            expect(optimisticReportUpdate.value.managerID).toBe(correctManagerAccountID);
            // The omission is about what we let the server route by, not about what we show meanwhile: offline the report keeps
            // the manager it already had, so the next step stays consistent with it until the server answers.
            expect(optimisticReportUpdate.value.nextStep).toEqual({
                actorAccountID: correctManagerAccountID,
                icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE,
            });
        });

        it('routes to the default approver when the submitter is a policy member but their submitsTo was removed from the workspace', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls to verify submit payload and optimistic data.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const policyID = '1';
            const submitterAccountID = 100;
            const removedApproverAccountID = 101;
            const defaultApproverAccountID = 102;
            const submitterEmail = 'submitter@example.com';
            const removedApproverEmail = 'removed-approver@example.com';
            const defaultApproverEmail = 'default-approver@example.com';

            const personalDetailsByLogins: PersonalDetailsByLogin = {
                [submitterEmail]: {accountID: submitterAccountID, login: submitterEmail},
                [removedApproverEmail]: {accountID: removedApproverAccountID, login: removedApproverEmail},
                [defaultApproverEmail]: {accountID: defaultApproverAccountID, login: defaultApproverEmail},
            };

            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: defaultApproverEmail,
                owner: defaultApproverEmail,
                employeeList: {
                    [defaultApproverEmail]: {
                        email: defaultApproverEmail,
                        role: CONST.POLICY.ROLE.ADMIN,
                        submitsTo: '',
                    },
                    // The submitter is still a member, but the approver they point at was removed from the workspace.
                    [submitterEmail]: {
                        email: submitterEmail,
                        role: CONST.POLICY.ROLE.USER,
                        submitsTo: removedApproverEmail,
                    },
                },
            };
            const expenseReport: Report = {
                ...createRandomReport(Number(policyID), undefined),
                reportID: '1',
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: submitterAccountID,
                // The Classic-era manager stamped on the migrated report.
                managerID: removedApproverAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                total: 1000,
                currency: CONST.CURRENCY.USD,
            };

            const expenseReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
            submitReport({
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                submitterLogin: submitterEmail,
                personalDetailsByLogins,
                expenseReport,
                expenseReportTransactions,
                policy,
                currentUserAccountIDParam: submitterAccountID,
                currentUserEmailParam: submitterEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
            });

            const [, parameters, onyxData] = getRequiredWriteCall(apiWriteSpy.mock.calls);
            // The submitter's route is known, so the orphaned submitsTo falls back to the default approver instead of the removed member.
            expect(parameters.managerAccountID).toBe(defaultApproverAccountID);

            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`;
            const optimisticReportUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', reportKey, Onyx.METHOD.MERGE, true);
            const optimisticReportValue = optimisticReportUpdate.value;
            expect(optimisticReportValue.managerID).toBe(defaultApproverAccountID);
            expect(optimisticReportValue.nextStep).toEqual({
                actorAccountID: defaultApproverAccountID,
                icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE,
            });
        });

        it('omits the API managerAccountID but keeps the existing report manager optimistically for a retracted report when policy employee data is missing', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls to verify submit payload and optimistic data.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const policyID = '1';
            const submitterAccountID = 100;
            const correctManagerAccountID = 101;
            const defaultApproverAccountID = 102;
            const submitterEmail = 'submitter@example.com';
            const correctManagerEmail = 'correct-manager@example.com';
            const defaultApproverEmail = 'default-approver@example.com';

            const personalDetailsByLogins: PersonalDetailsByLogin = {
                [submitterEmail]: {accountID: submitterAccountID, login: submitterEmail},
                [correctManagerEmail]: {accountID: correctManagerAccountID, login: correctManagerEmail},
                [defaultApproverEmail]: {accountID: defaultApproverAccountID, login: defaultApproverEmail},
            };

            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: defaultApproverEmail,
                owner: defaultApproverEmail,
                employeeList: {},
            };
            const expenseReport: Report = {
                ...createRandomReport(Number(policyID), undefined),
                reportID: '1',
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: submitterAccountID,
                managerID: correctManagerAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                hasReportBeenRetracted: true,
                total: 1000,
                currency: CONST.CURRENCY.USD,
            };

            const expenseReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
            submitReport({
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                submitterLogin: submitterEmail,
                personalDetailsByLogins,
                expenseReport,
                expenseReportTransactions,
                policy,
                currentUserAccountIDParam: submitterAccountID,
                currentUserEmailParam: submitterEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
            });

            const [, parameters, onyxData] = getRequiredWriteCall(apiWriteSpy.mock.calls);
            // The client route isn't reliable here, so we let the server route the report by the live workflow.
            expect(parameters).not.toHaveProperty('managerAccountID');

            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`;
            const optimisticReportUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', reportKey, Onyx.METHOD.MERGE, true);
            expect(optimisticReportUpdate.value.managerID).toBe(correctManagerAccountID);
        });

        it('primes the report PDF-filename NVP when shouldExportToPDF is true', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls to verify the PDF NVP optimistic/failure data.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const policyID = '1';
            const submitterAccountID = 100;
            const submitterEmail = 'submitter@example.com';

            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.SUBMIT,
                ownerAccountID: submitterAccountID,
            };
            const expenseReport: Report = {
                ...createRandomReport(Number(policyID), undefined),
                reportID: '1',
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: submitterAccountID,
                managerID: submitterAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                total: 1000,
                currency: CONST.CURRENCY.USD,
            };

            const expenseReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
            submitReport({
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                expenseReport,
                expenseReportTransactions,
                policy,
                currentUserAccountIDParam: submitterAccountID,
                currentUserEmailParam: submitterEmail,
                hasViolations: false,
                isTrackIntentUser: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                submitterLogin: submitterEmail,
                personalDetailsByLogins: {},
                shouldExportToPDF: true,
            });

            const pdfNvpKey = `${ONYXKEYS.COLLECTION.NVP_EXPENSIFY_REPORT_PDF_FILENAME}${expenseReport.reportID}`;
            const [, parameters, onyxData] = getRequiredWriteCall(apiWriteSpy.mock.calls);
            const optimisticPdfUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', pdfNvpKey, Onyx.METHOD.SET);
            expect(optimisticPdfUpdate.onyxMethod).toBe(Onyx.METHOD.SET);
            expect(optimisticPdfUpdate.value).toBeNull();

            const failurePdfUpdate = getRequiredOnyxUpdate(onyxData, 'failureData', pdfNvpKey, Onyx.METHOD.MERGE);
            expect(failurePdfUpdate.onyxMethod).toBe(Onyx.METHOD.MERGE);
            expect(failurePdfUpdate.value).toBe(CONST.REPORT_DETAILS_MENU_ITEM.ERROR);

            // Given submission feedback starts with a pending, request-scoped outcome
            const requestData = apiWriteSpy.mock.calls.at(-1)?.[2];
            const metadataKey = `${ONYXKEYS.COLLECTION.REPORT_METADATA}${expenseReport.reportID}` as const;
            const attemptID = String(parameters.reportActionID);
            await Onyx.update(requestData?.optimisticData ?? []);
            expect((await getOnyxValue(metadataKey))?.actionFeedback?.[attemptID]?.isSettled).toBe(false);

            // When the server confirms the PDF submission
            await Onyx.update(requestData?.successData ?? []);
            await Onyx.update(requestData?.finallyData ?? []);

            // Then feedback receives explicit success, independently of PDF download completion
            expect((await getOnyxValue(metadataKey))?.actionFeedback?.[attemptID]).toEqual({isSettled: true, isSuccessful: true});
        });

        it('does not touch the PDF-filename NVP when shouldExportToPDF is not set', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls to verify the PDF NVP is absent.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const policyID = '1';
            const submitterAccountID = 100;
            const submitterEmail = 'submitter@example.com';

            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.SUBMIT,
                ownerAccountID: submitterAccountID,
            };
            const expenseReport: Report = {
                ...createRandomReport(Number(policyID), undefined),
                reportID: '1',
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: submitterAccountID,
                managerID: submitterAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                total: 1000,
                currency: CONST.CURRENCY.USD,
            };

            const expenseReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
            submitReport({
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                expenseReport,
                expenseReportTransactions,
                policy,
                currentUserAccountIDParam: submitterAccountID,
                currentUserEmailParam: submitterEmail,
                hasViolations: false,
                isTrackIntentUser: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                submitterLogin: submitterEmail,
                personalDetailsByLogins: {},
            });

            const pdfNvpKey = `${ONYXKEYS.COLLECTION.NVP_EXPENSIFY_REPORT_PDF_FILENAME}${expenseReport.reportID}`;
            const [, , onyxData] = getRequiredWriteCall(apiWriteSpy.mock.calls);
            const optimisticData = getRequiredOnyxUpdates(onyxData, 'optimisticData');
            const failureData = getRequiredOnyxUpdates(onyxData, 'failureData');
            expect(optimisticData.some((update) => isObject(update) && update.key === pdfNvpKey)).toBe(false);
            expect(failureData.some((update) => isObject(update) && update.key === pdfNvpKey)).toBe(false);
        });

        it('uses the updated policy approver when employee data is available', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls to verify submit payload and optimistic data.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const policyID = '1';
            const adminAccountID = 100;
            const submitterAccountID = 101;
            const previousApproverAccountID = 102;
            const adminEmail = 'admin@example.com';
            const submitterEmail = 'submitter@example.com';
            const previousApproverEmail = 'previous-approver@example.com';

            const personalDetailsByLogins: PersonalDetailsByLogin = {
                [adminEmail]: {accountID: adminAccountID, login: adminEmail},
                [submitterEmail]: {accountID: submitterAccountID, login: submitterEmail},
                [previousApproverEmail]: {accountID: previousApproverAccountID, login: previousApproverEmail},
            };

            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                role: CONST.POLICY.ROLE.ADMIN,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: adminEmail,
                owner: adminEmail,
                employeeList: {
                    [submitterEmail]: {
                        email: submitterEmail,
                        submitsTo: adminEmail,
                    },
                },
            };
            const expenseReport: Report = {
                ...createRandomReport(Number(policyID), undefined),
                reportID: '1',
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: submitterAccountID,
                managerID: previousApproverAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                total: 1000,
                currency: CONST.CURRENCY.USD,
            };

            const expenseReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
            submitReport({
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                submitterLogin: submitterEmail,
                personalDetailsByLogins,
                expenseReport,
                expenseReportTransactions,
                policy,
                currentUserAccountIDParam: adminAccountID,
                currentUserEmailParam: adminEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
            });

            const [, parameters, onyxData] = getRequiredWriteCall(apiWriteSpy.mock.calls);
            expect(parameters.managerAccountID).toBe(adminAccountID);

            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`;
            const optimisticReportUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', reportKey, Onyx.METHOD.MERGE, true);
            expect(optimisticReportUpdate.value.managerID).toBe(adminAccountID);
        });

        it('uses the rule approver in the optimistic next step when the existing report manager is stale', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls to verify submit payload and optimistic data.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const policyID = '1';
            const submitterAccountID = 100;
            const defaultApproverAccountID = 101;
            const ruleApproverAccountID = 102;
            const submitterEmail = 'submitter@example.com';
            const defaultApproverEmail = 'default-approver@example.com';
            const ruleApproverEmail = 'rule-approver@example.com';

            const personalDetailsByLogins: PersonalDetailsByLogin = {
                [submitterEmail]: {accountID: submitterAccountID, login: submitterEmail},
                [defaultApproverEmail]: {accountID: defaultApproverAccountID, login: defaultApproverEmail},
                [ruleApproverEmail]: {accountID: ruleApproverAccountID, login: ruleApproverEmail},
            };

            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: defaultApproverEmail,
                owner: defaultApproverEmail,
                employeeList: {
                    [submitterEmail]: {
                        email: submitterEmail,
                        submitsTo: defaultApproverEmail,
                    },
                },
                rules: {
                    approvalRules: [
                        {
                            id: 'travel-rule',
                            applyWhen: [
                                {
                                    field: CONST.POLICY.FIELDS.CATEGORY,
                                    condition: CONST.POLICY.RULE_CONDITIONS.MATCHES,
                                    value: 'Travel',
                                },
                            ],
                            approver: ruleApproverEmail,
                        },
                    ],
                },
            };
            const expenseReport: Report = {
                ...createRandomReport(Number(policyID), undefined),
                reportID: '1',
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: submitterAccountID,
                managerID: defaultApproverAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                total: 1000,
                currency: CONST.CURRENCY.USD,
            };
            const transaction: Transaction = {
                ...createRandomTransaction(1),
                reportID: expenseReport.reportID,
                category: 'Travel',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await waitForBatchedUpdates();

            const expenseReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
            submitReport({
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                expenseReport,
                expenseReportTransactions,
                policy,
                currentUserAccountIDParam: submitterAccountID,
                currentUserEmailParam: submitterEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                submitterLogin: undefined,
                personalDetailsByLogins,
                isTrackIntentUser: false,
            });

            const [, parameters, onyxData] = getRequiredWriteCall(apiWriteSpy.mock.calls);
            expect(parameters.managerAccountID).toBe(ruleApproverAccountID);

            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`;
            const optimisticReportUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', reportKey, Onyx.METHOD.MERGE, true);
            const optimisticReportValue = optimisticReportUpdate.value;
            expect(optimisticReportValue.managerID).toBe(ruleApproverAccountID);
            expect(optimisticReportValue.nextStep).toEqual({
                actorAccountID: ruleApproverAccountID,
                icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE,
            });
        });

        it('keeps the workspace chat outstanding when an admin submits after approver changes', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting optimistic parent chat data after submit from workspace chat.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const policyID = '1';
            const workspaceChatReportID = '2';
            const adminAccountID = 100;
            const submitterAccountID = 101;
            const previousApproverAccountID = 102;
            const adminEmail = 'admin@example.com';
            const submitterEmail = 'submitter@example.com';
            const previousApproverEmail = 'previous-approver@example.com';

            const personalDetailsByLogins: PersonalDetailsByLogin = {
                [adminEmail]: {accountID: adminAccountID, login: adminEmail},
                [submitterEmail]: {accountID: submitterAccountID, login: submitterEmail},
                [previousApproverEmail]: {accountID: previousApproverAccountID, login: previousApproverEmail},
            };

            const parentReport: Report = {
                ...createRandomReport(Number(workspaceChatReportID), undefined),
                reportID: workspaceChatReportID,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                policyID,
                ownerAccountID: submitterAccountID,
                managerID: adminAccountID,
                iouReportID: '1',
                hasOutstandingChildRequest: true,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${workspaceChatReportID}`, parentReport);
            await waitForBatchedUpdates();

            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                role: CONST.POLICY.ROLE.ADMIN,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: adminEmail,
                owner: adminEmail,
                employeeList: {
                    [submitterEmail]: {
                        email: submitterEmail,
                        submitsTo: adminEmail,
                    },
                },
            };
            const expenseReport: Report = {
                ...createRandomReport(Number(policyID), undefined),
                reportID: '1',
                policyID,
                parentReportID: workspaceChatReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: submitterAccountID,
                managerID: previousApproverAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                total: 1000,
                currency: CONST.CURRENCY.USD,
            };

            const expenseReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
            submitReport({
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                submitterLogin: submitterEmail,
                personalDetailsByLogins,
                expenseReport,
                expenseReportTransactions,
                policy,
                currentUserAccountIDParam: adminAccountID,
                currentUserEmailParam: adminEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
            });

            const [, parameters, onyxData] = getRequiredWriteCall(apiWriteSpy.mock.calls);
            expect(parameters.managerAccountID).toBe(adminAccountID);

            const parentReportKey = `${ONYXKEYS.COLLECTION.REPORT}${workspaceChatReportID}`;
            const optimisticParentReportUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', parentReportKey, Onyx.METHOD.MERGE, true);
            expect(optimisticParentReportUpdate.value.hasOutstandingChildRequest).toBe(true);
            expect(optimisticParentReportUpdate.value.iouReportID).toBeNull();
        });

        it('clears the workspace chat outstanding child request when a submitter submits their own report offline on a Submit workspace', async () => {
            const policyID = '1';
            const workspaceChatReportID = '2';
            const submitterAccountID = 100;
            const submitterEmail = 'submitter@example.com';

            const personalDetailsByLogins: PersonalDetailsByLogin = {
                [submitterEmail]: {accountID: submitterAccountID, login: submitterEmail},
            };

            const parentReport: Report = {
                ...createRandomReport(Number(workspaceChatReportID), undefined),
                reportID: workspaceChatReportID,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                policyID,
                ownerAccountID: submitterAccountID,
                managerID: submitterAccountID,
                iouReportID: '1',
                hasOutstandingChildRequest: true,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${workspaceChatReportID}`, parentReport);
            await waitForBatchedUpdates();

            // On a Submit workspace the submitter is also their own report manager (the policy default approver)
            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.SUBMIT,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                approver: submitterEmail,
                owner: submitterEmail,
            };
            const expenseReport: Report = {
                ...createRandomReport(Number(policyID), undefined),
                reportID: '1',
                policyID,
                parentReportID: workspaceChatReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: submitterAccountID,
                managerID: submitterAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                total: 1000,
                currency: CONST.CURRENCY.USD,
            };

            // Go offline so only the optimistic update is applied
            mockFetch?.pause?.();
            const expenseReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
            submitReport({
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                submitterLogin: submitterEmail,
                personalDetailsByLogins,
                expenseReport,
                expenseReportTransactions,
                policy,
                currentUserAccountIDParam: submitterAccountID,
                currentUserEmailParam: submitterEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
            });
            await waitForBatchedUpdates();

            // The submitter can't approve their own expense on a Submit workspace, so the green dot should be cleared
            const optimisticParentReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${workspaceChatReportID}`);
            expect(optimisticParentReport?.hasOutstandingChildRequest).toBe(false);
            // Onyx merge deletes the key when the optimistic value is null, so iouReportID is cleared
            expect(optimisticParentReport?.iouReportID).toBeUndefined();
        });

        it('keeps the workspace chat outstanding when the submitter still has an empty report', async () => {
            // Given an expense about to be submitted, and a separate empty report the submitter still has to add to
            const policyID = '1';
            const workspaceChatReportID = '2';
            const expenseReportID = '1';
            const emptyReportID = '3';
            const submitterAccountID = 100;
            const approverAccountID = 101;
            const submitterEmail = 'submitter@example.com';
            const approverEmail = 'approver@example.com';

            const personalDetailsByLogins: PersonalDetailsByLogin = {
                [submitterEmail]: {accountID: submitterAccountID, login: submitterEmail},
                [approverEmail]: {accountID: approverAccountID, login: approverEmail},
            };

            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
                role: CONST.POLICY.ROLE.USER,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                approver: approverEmail,
                owner: approverEmail,
                harvesting: {enabled: false},
                employeeList: {
                    [submitterEmail]: {
                        email: submitterEmail,
                        submitsTo: approverEmail,
                    },
                },
            };
            const parentReport: Report = {
                ...createRandomReport(Number(workspaceChatReportID), undefined),
                reportID: workspaceChatReportID,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                policyID,
                ownerAccountID: submitterAccountID,
                iouReportID: emptyReportID,
                hasOutstandingChildRequest: true,
            };
            const emptyReport: Report = {
                ...createRandomReport(Number(emptyReportID), undefined),
                reportID: emptyReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                ownerAccountID: submitterAccountID,
                parentReportID: workspaceChatReportID,
                chatReportID: workspaceChatReportID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            const emptyReportPreview: ReportAction = {
                ...createRandomReportAction(3),
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                childReportID: emptyReportID,
                // eslint-disable-next-line @typescript-eslint/no-deprecated -- hasOutstandingChildRequest reads linkedReportID from the stored preview action.
                originalMessage: {linkedReportID: emptyReportID},
            };
            const expenseReport: Report = {
                ...createRandomReport(Number(expenseReportID), undefined),
                reportID: expenseReportID,
                policyID,
                parentReportID: workspaceChatReportID,
                chatReportID: workspaceChatReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: submitterAccountID,
                managerID: approverAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                total: 1000,
                currency: CONST.CURRENCY.USD,
            };

            await Onyx.merge(ONYXKEYS.SESSION, {accountID: submitterAccountID, email: submitterEmail});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${workspaceChatReportID}`, parentReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${emptyReportID}`, emptyReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${workspaceChatReportID}`, {[emptyReportPreview.reportActionID]: emptyReportPreview});
            await waitForBatchedUpdates();

            // When the submitter submits the expense while offline, so only the optimistic parent update is applied
            mockFetch?.pause?.();
            const expenseReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
            submitReport({
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                submitterLogin: submitterEmail,
                personalDetailsByLogins,
                expenseReport,
                expenseReportTransactions,
                policy,
                currentUserAccountIDParam: submitterAccountID,
                currentUserEmailParam: submitterEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
            });
            await waitForBatchedUpdates();

            // Then the empty report keeps the chat flagged, so the Add chip is not cleared with the submitted expense
            const optimisticParentReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${workspaceChatReportID}`);
            expect(optimisticParentReport?.hasOutstandingChildRequest).toBe(true);
        });

        it('recomputes the submit approver for a retracted forwarded report', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls to verify submit payload and optimistic data.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const policyID = '1';
            const submitterAccountID = 100;
            const firstApproverAccountID = 101;
            const forwardedApproverAccountID = 102;
            const submitterEmail = 'submitter@example.com';
            const firstApproverEmail = 'first-approver@example.com';
            const forwardedApproverEmail = 'forwarded-approver@example.com';

            const personalDetailsByLogins: PersonalDetailsByLogin = {
                [submitterEmail]: {accountID: submitterAccountID, login: submitterEmail},
                [firstApproverEmail]: {accountID: firstApproverAccountID, login: firstApproverEmail},
                [forwardedApproverEmail]: {accountID: forwardedApproverAccountID, login: forwardedApproverEmail},
            };

            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: firstApproverEmail,
                owner: firstApproverEmail,
                employeeList: {
                    [submitterEmail]: {
                        email: submitterEmail,
                        submitsTo: firstApproverEmail,
                    },
                },
            };
            const expenseReport: Report = {
                ...createRandomReport(Number(policyID), undefined),
                reportID: '1',
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: submitterAccountID,
                managerID: forwardedApproverAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                hasReportBeenRetracted: true,
                total: 1000,
                currency: CONST.CURRENCY.USD,
            };

            const expenseReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
            submitReport({
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                submitterLogin: submitterEmail,
                personalDetailsByLogins,
                expenseReport,
                expenseReportTransactions,
                policy,
                currentUserAccountIDParam: submitterAccountID,
                currentUserEmailParam: submitterEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
            });

            const [, parameters, onyxData] = getRequiredWriteCall(apiWriteSpy.mock.calls);
            expect(parameters.managerAccountID).toBe(firstApproverAccountID);

            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`;
            const optimisticReportUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', reportKey, Onyx.METHOD.MERGE, true);
            expect(optimisticReportUpdate.value.managerID).toBe(firstApproverAccountID);
        });

        it('allows submit while a retract state update is pending', () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Verifying submitReport writes while offline retract is pending.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const policyID = '1';
            const submitterAccountID = 100;
            const managerAccountID = 101;
            const submitterEmail = 'submitter@example.com';
            const managerEmail = 'manager@example.com';
            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [submitterEmail]: {
                        email: submitterEmail,
                        submitsTo: managerEmail,
                    },
                },
            };
            const transaction: Transaction = {
                ...createRandomTransaction(1),
                reportID: '1',
                amount: 1000,
                merchant: 'Merchant',
            };
            const report: Report = {
                ...createRandomReport(Number(policyID), undefined),
                reportID: '1',
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: submitterAccountID,
                managerID: managerAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                hasReportBeenRetracted: true,
                pendingFields: {
                    hasReportBeenRetracted: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
                total: 1000,
                currency: CONST.CURRENCY.USD,
            };

            expect(canSubmitReport(report, submitterEmail, policy, [transaction], undefined, false, submitterEmail, submitterAccountID)).toBe(true);

            submitReport({
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                submitterLogin: undefined,
                personalDetailsByLogins: {},
                expenseReport: report,
                expenseReportTransactions: [transaction],
                policy,
                currentUserAccountIDParam: submitterAccountID,
                currentUserEmailParam: submitterEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
            });

            expect(apiWriteSpy).toHaveBeenCalledTimes(1);
        });

        it('allows submit while only nextStep is pending', () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Verifying submitReport writes when only a generic nextStep update is pending.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const policyID = '1';
            const submitterAccountID = 100;
            const managerAccountID = 101;
            const submitterEmail = 'submitter@example.com';
            const managerEmail = 'manager@example.com';
            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [submitterEmail]: {
                        email: submitterEmail,
                        submitsTo: managerEmail,
                    },
                },
            };
            const transaction: Transaction = {
                ...createRandomTransaction(1),
                reportID: '1',
                amount: 1000,
                merchant: 'Merchant',
            };
            const report: Report = {
                ...createRandomReport(Number(policyID), undefined),
                reportID: '1',
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: submitterAccountID,
                managerID: managerAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                pendingFields: {
                    nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
                total: 1000,
                currency: CONST.CURRENCY.USD,
            };

            expect(canSubmitReport(report, submitterEmail, policy, [transaction], undefined, false, submitterEmail, submitterAccountID)).toBe(true);

            submitReport({
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                submitterLogin: undefined,
                personalDetailsByLogins: {},
                expenseReport: report,
                expenseReportTransactions: [transaction],
                policy,
                currentUserAccountIDParam: submitterAccountID,
                currentUserEmailParam: submitterEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
            });

            expect(apiWriteSpy).toHaveBeenCalledTimes(1);
        });

        it('restores the original report state and manager when submit fails', () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls to verify failure rollback data.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const policyID = '1';
            const submitterAccountID = 100;
            const managerAccountID = 101;
            const expenseReport: Report = {
                ...createRandomReport(Number(policyID), undefined),
                reportID: '1',
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: submitterAccountID,
                managerID: managerAccountID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                total: 1000,
                currency: CONST.CURRENCY.USD,
            };

            submitReport({
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                submitterLogin: undefined,
                personalDetailsByLogins: {},
                expenseReport,
                expenseReportTransactions: [],
                policy: {
                    ...createRandomPolicy(Number(policyID)),
                    id: policyID,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                },
                currentUserAccountIDParam: submitterAccountID,
                currentUserEmailParam: 'submitter@example.com',
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
            });

            const [, , onyxData] = getRequiredWriteCall(apiWriteSpy.mock.calls);
            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`;
            const failureReportUpdate = getRequiredOnyxUpdate(onyxData, 'failureData', reportKey, Onyx.METHOD.MERGE, true);
            expect(failureReportUpdate.value.stateNum).toBe(CONST.REPORT.STATE_NUM.SUBMITTED);
            expect(failureReportUpdate.value.statusNum).toBe(CONST.REPORT.STATUS_NUM.SUBMITTED);
            expect(failureReportUpdate.value.managerID).toBe(managerAccountID);
        });

        it('omits the API managerAccountID from search submit when policy employee data is missing', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls to verify search submit payload.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const policyID = '1';
            const submitterAccountID = 100;
            const correctManagerAccountID = 101;
            const defaultApproverAccountID = 102;
            const submitterEmail = 'submitter@example.com';
            const correctManagerEmail = 'correct-manager@example.com';
            const defaultApproverEmail = 'default-approver@example.com';

            const personalDetailsByLogins: PersonalDetailsByLogin = {
                [submitterEmail]: {accountID: submitterAccountID, login: submitterEmail},
                [correctManagerEmail]: {accountID: correctManagerAccountID, login: correctManagerEmail},
                [defaultApproverEmail]: {accountID: defaultApproverAccountID, login: defaultApproverEmail},
            };

            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: defaultApproverEmail,
                owner: defaultApproverEmail,
                employeeList: {},
            };
            const report: Report = {
                ...createRandomReport(Number(policyID), undefined),
                reportID: '1',
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: submitterAccountID,
                managerID: correctManagerAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                total: 1000,
                currency: CONST.CURRENCY.USD,
            };

            submitMoneyRequestOnSearch({
                hash: 1,
                reportList: [report],
                policy: [policy],
                submitterLogin: submitterEmail,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                personalDetailsByLogins,
                delegateAccountID: undefined,
            });

            // The client route isn't reliable here, so we let the server route the report by the live workflow.
            const [, parameters] = getRequiredWriteCall(apiWriteSpy.mock.calls);
            expect(parameters).not.toHaveProperty('managerAccountID');
        });

        describe('self-submit explainer', () => {
            const submitPolicy: Policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.SUBMIT), employeeList: {}};
            const collectPolicy: Policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), employeeList: {}};
            const report: Report = {
                ...createRandomReport(1, undefined),
                policyID: submitPolicy.id,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: RORY_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            const personalDetailsByLogins: PersonalDetailsByLogin = {
                ...RORY_PERSONAL_DETAILS_BY_LOGINS,
                [CARLOS_EMAIL]: {accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL},
            };

            it.each([
                {name: 'asks for it when the submitter picks themselves', policy: submitPolicy, managerEmail: RORY_EMAIL, shouldExportToPDF: false, expected: true},
                {name: 'leaves it out of Submit via PDF, which is a self-submit on purpose', policy: submitPolicy, managerEmail: RORY_EMAIL, shouldExportToPDF: true, expected: undefined},
                {name: 'leaves it out when the submitter picks someone else', policy: submitPolicy, managerEmail: CARLOS_EMAIL, shouldExportToPDF: false, expected: undefined},
                {name: 'leaves it out on other plans', policy: collectPolicy, managerEmail: RORY_EMAIL, shouldExportToPDF: false, expected: undefined},
            ])('$name', ({policy, managerEmail, shouldExportToPDF, expected}) => {
                // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls to verify the submit payload.
                const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());

                // When the submitter submits their report
                submitReport({
                    rules: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    expenseReport: report,
                    expenseReportTransactions: [],
                    policy,
                    currentUserAccountIDParam: RORY_ACCOUNT_ID,
                    currentUserEmailParam: RORY_EMAIL,
                    hasViolations: false,
                    isTrackIntentUser: false,
                    isASAPSubmitBetaEnabled: false,
                    userBillingGracePeriodEnds: undefined,
                    amountOwed: 0,
                    ownerBillingGracePeriodEnd: undefined,
                    delegateAccountID: undefined,
                    submitterLogin: RORY_EMAIL,
                    personalDetailsByLogins,
                    managerEmail,
                    shouldExportToPDF,
                });

                // Then the server is only asked to save the report when the submitter may not know that they can't approve it
                const [, parameters] = getRequiredWriteCall(apiWriteSpy.mock.calls);
                expect(parameters.shouldExplainSelfSubmit).toBe(expected);
            });

            it.each([
                {name: 'asks for it when the submitter picks themselves from search', policy: submitPolicy, managerEmail: RORY_EMAIL, expected: true},
                {name: 'leaves it out when the submitter picks someone else from search', policy: submitPolicy, managerEmail: CARLOS_EMAIL, expected: undefined},
                {name: 'leaves it out on other plans from search', policy: collectPolicy, managerEmail: RORY_EMAIL, expected: undefined},
            ])('$name', ({policy, managerEmail, expected}) => {
                // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls to verify the submit payload.
                const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());

                // When the submitter submits their report from search
                submitMoneyRequestOnSearch({
                    hash: 1,
                    reportList: [report],
                    policy: [policy],
                    submitterLogin: RORY_EMAIL,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    rules: undefined,
                    personalDetailsByLogins,
                    delegateAccountID: undefined,
                    managerEmail,
                });

                // Then the server saves the report for the explainer in the same cases as from the report itself
                const [, parameters] = getRequiredWriteCall(apiWriteSpy.mock.calls);
                expect(parameters.shouldExplainSelfSubmit).toBe(expected);
            });
        });

        it('uses the popover-selected manager email for search submit managerAccountID', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls to verify search submit payload.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const policyID = '1';
            const submitterAccountID = 100;
            const defaultManagerAccountID = 101;
            const chosenManagerAccountID = 103;
            const submitterEmail = 'submitter@example.com';
            const defaultManagerEmail = 'default-manager@example.com';
            const chosenManagerEmail = 'chosen-manager@example.com';

            const personalDetailsByLogins: PersonalDetailsByLogin = {
                [submitterEmail]: {accountID: submitterAccountID, login: submitterEmail},
                [defaultManagerEmail]: {accountID: defaultManagerAccountID, login: defaultManagerEmail},
                [chosenManagerEmail]: {accountID: chosenManagerAccountID, login: chosenManagerEmail},
            };

            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: defaultManagerEmail,
                owner: defaultManagerEmail,
                employeeList: {},
            };
            const report: Report = {
                ...createRandomReport(Number(policyID), undefined),
                reportID: '1',
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: submitterAccountID,
                managerID: defaultManagerAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                total: 1000,
                currency: CONST.CURRENCY.USD,
            };

            submitMoneyRequestOnSearch({
                hash: 1,
                reportList: [report],
                policy: [policy],
                submitterLogin: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                personalDetailsByLogins,
                delegateAccountID: undefined,
                managerEmail: chosenManagerEmail,
            });

            expect(apiWriteSpy).toHaveBeenCalledWith(
                'SubmitReport',
                expect.objectContaining({
                    managerEmail: chosenManagerEmail,
                    managerAccountID: chosenManagerAccountID,
                }),
                expect.anything(),
            );
            expect(apiWriteSpy).not.toHaveBeenCalledWith(
                'SubmitReport',
                expect.objectContaining({
                    managerAccountID: defaultManagerAccountID,
                }),
                expect.anything(),
            );
        });

        it('sends the manager email alone from search submit when the chosen manager email has no accountID', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls to verify search submit payload.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const policyID = '1';
            const submitterAccountID = 100;
            const defaultManagerAccountID = 101;
            const submitterEmail = 'submitter@example.com';
            const defaultManagerEmail = 'default-manager@example.com';
            // The chosen manager is neither in personal details nor in the employee list, so it can't be resolved to an accountID.
            const chosenManagerEmail = 'chosen-manager@example.com';

            const personalDetailsByLogins: PersonalDetailsByLogin = {
                [submitterEmail]: {accountID: submitterAccountID, login: submitterEmail},
                [defaultManagerEmail]: {accountID: defaultManagerAccountID, login: defaultManagerEmail},
            };

            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: defaultManagerEmail,
                owner: defaultManagerEmail,
                employeeList: {
                    [defaultManagerEmail]: {
                        email: defaultManagerEmail,
                        role: CONST.POLICY.ROLE.ADMIN,
                        submitsTo: '',
                    },
                    [submitterEmail]: {
                        email: submitterEmail,
                        role: CONST.POLICY.ROLE.USER,
                        submitsTo: defaultManagerEmail,
                    },
                },
            };
            const report: Report = {
                ...createRandomReport(Number(policyID), undefined),
                reportID: '1',
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: submitterAccountID,
                managerID: defaultManagerAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                total: 1000,
                currency: CONST.CURRENCY.USD,
            };

            submitMoneyRequestOnSearch({
                hash: 1,
                reportList: [report],
                policy: [policy],
                submitterLogin: submitterEmail,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                personalDetailsByLogins,
                delegateAccountID: undefined,
                managerEmail: chosenManagerEmail,
            });

            const [, parameters] = getRequiredWriteCall(apiWriteSpy.mock.calls);
            expect(parameters.managerEmail).toBe(chosenManagerEmail);
            // The approval chain points at the default approver, so sending its accountID would route the report to someone
            // other than the chosen manager. Sending the email alone lets the server resolve the chosen approver instead.
            expect(parameters).not.toHaveProperty('managerAccountID');
        });

        it('resolves search submit managerAccountID from employeeList when personal details are missing', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls to verify search submit payload.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const policyID = '1';
            const submitterAccountID = 100;
            const defaultManagerAccountID = 101;
            const chosenManagerEmail = 'chosen-manager@example.com';
            const optimisticChosenManagerAccountID = generateAccountID(chosenManagerEmail);
            const submitterEmail = 'submitter@example.com';
            const defaultManagerEmail = 'default-manager@example.com';

            const personalDetailsByLogins: PersonalDetailsByLogin = {
                [submitterEmail]: {accountID: submitterAccountID, login: submitterEmail},
                [defaultManagerEmail]: {accountID: defaultManagerAccountID, login: defaultManagerEmail},
            };

            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: defaultManagerEmail,
                owner: defaultManagerEmail,
                employeeList: {
                    [chosenManagerEmail]: {
                        email: chosenManagerEmail,
                        role: CONST.POLICY.ROLE.USER,
                    },
                },
            };
            const report: Report = {
                ...createRandomReport(Number(policyID), undefined),
                reportID: '1',
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: submitterAccountID,
                managerID: defaultManagerAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                total: 1000,
                currency: CONST.CURRENCY.USD,
            };

            submitMoneyRequestOnSearch({
                hash: 1,
                reportList: [report],
                policy: [policy],
                submitterLogin: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                personalDetailsByLogins,
                delegateAccountID: undefined,
                managerEmail: chosenManagerEmail,
            });

            expect(apiWriteSpy).toHaveBeenCalledWith(
                'SubmitReport',
                expect.objectContaining({
                    managerEmail: chosenManagerEmail,
                    managerAccountID: optimisticChosenManagerAccountID,
                }),
                expect.anything(),
            );
            expect(apiWriteSpy).not.toHaveBeenCalledWith(
                'SubmitReport',
                expect.objectContaining({
                    managerAccountID: defaultManagerAccountID,
                }),
                expect.anything(),
            );
        });

        it('submits from search while a retract update is pending', () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Verifying search submit writes while offline retract is pending.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const report: Report = {
                ...createRandomReport(1, undefined),
                reportID: '1',
                type: CONST.REPORT.TYPE.EXPENSE,
                pendingFields: {
                    hasReportBeenRetracted: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            };

            submitMoneyRequestOnSearch({
                hash: 1,
                reportList: [report],
                policy: [createRandomPolicy(1)],
                submitterLogin: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                personalDetailsByLogins: {},
                delegateAccountID: undefined,
            });

            expect(apiWriteSpy).toHaveBeenCalledTimes(1);
        });

        it('submits from search while only nextStep is pending', () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Verifying search submit writes when only a generic nextStep update is pending.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const report: Report = {
                ...createRandomReport(1, undefined),
                reportID: '1',
                type: CONST.REPORT.TYPE.EXPENSE,
                pendingFields: {
                    nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            };

            submitMoneyRequestOnSearch({
                hash: 1,
                reportList: [report],
                policy: [createRandomPolicy(1)],
                submitterLogin: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                personalDetailsByLogins: {},
                delegateAccountID: undefined,
            });

            expect(apiWriteSpy).toHaveBeenCalledTimes(1);
        });

        it('optimistically updates the report status and adds a SUBMITTED action so search submit reflects while offline', () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write onyxData to verify optimistic submit payload.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const report: Report = {
                ...createRandomReport(1, undefined),
                reportID: '1',
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                total: 1000,
                currency: CONST.CURRENCY.USD,
            };
            const policy: Policy = {
                ...createRandomPolicy(1),
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            };

            submitMoneyRequestOnSearch({
                hash: 1,
                reportList: [report],
                policy: [policy],
                submitterLogin: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                personalDetailsByLogins: {},
                delegateAccountID: undefined,
            });

            const [, parameters, onyxData] = getRequiredWriteCall(apiWriteSpy.mock.calls);
            expect(typeof parameters.reportActionID).toBe('string');
            const reportActionID = String(parameters.reportActionID);
            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`;
            const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`;

            const optimisticReportUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', reportKey, Onyx.METHOD.MERGE, true);
            expect(optimisticReportUpdate.value).toEqual({
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                pendingFields: {nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            });
            const successReportUpdate = getRequiredOnyxUpdate(onyxData, 'successData', reportKey, Onyx.METHOD.MERGE, true);
            expect(successReportUpdate.value).toEqual({pendingFields: {nextStep: null}});

            const optimisticActionsUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', reportActionsKey, Onyx.METHOD.MERGE, true);
            expect(optimisticActionsUpdate.value[reportActionID]).toMatchObject({
                actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            });

            const failureReportUpdate = getRequiredOnyxUpdate(onyxData, 'failureData', reportKey, Onyx.METHOD.MERGE, true);
            expect(failureReportUpdate.value).toEqual({
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                pendingFields: {nextStep: null},
            });
            const failureActionsUpdate = getRequiredOnyxUpdate(onyxData, 'failureData', reportActionsKey, Onyx.METHOD.MERGE, true);
            expect(failureActionsUpdate.value[reportActionID]).toBeNull();
        });

        it('clears the errors of a previous failed submit when submitting from search again', () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write onyxData to verify the optimistic error reset.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());

            // Given a report whose previous submit from search failed
            const report: Report = {
                ...createRandomReport(1, undefined),
                reportID: '1',
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                errors: {submitError: 'Report failed to submit'},
            };

            // When the user submits it from search again
            submitMoneyRequestOnSearch({
                hash: 1,
                reportList: [report],
                policy: [createRandomPolicy(1)],
                submitterLogin: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                personalDetailsByLogins: {},
                delegateAccountID: undefined,
            });

            // Then the old errors are cleared optimistically, so the Search row no longer says the report has errors
            const [, , onyxData] = getRequiredWriteCall(apiWriteSpy.mock.calls);
            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`;
            const optimisticReportsUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', ONYXKEYS.COLLECTION.REPORT, Onyx.METHOD.MERGE_COLLECTION, true);
            expect(optimisticReportsUpdate.value[reportKey]).toEqual({errors: null});
        });

        it('clears the errors of a previous failed submit when submitting from the report again', () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write onyxData to verify the optimistic error reset.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const policyID = '1';

            // Given a report whose previous submit failed
            const expenseReport: Report = {
                ...createRandomReport(Number(policyID), undefined),
                reportID: '1',
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                total: 1000,
                currency: CONST.CURRENCY.USD,
                errors: {submitError: 'Report failed to submit'},
            };

            // When the user submits it from the report again
            submitReport({
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                submitterLogin: undefined,
                personalDetailsByLogins: {},
                expenseReport,
                expenseReportTransactions: [],
                policy: {
                    ...createRandomPolicy(Number(policyID)),
                    id: policyID,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                },
                currentUserAccountIDParam: 100,
                currentUserEmailParam: 'submitter@example.com',
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
            });

            // Then the old errors are cleared optimistically instead of being merged back from the report
            const [, , onyxData] = getRequiredWriteCall(apiWriteSpy.mock.calls);
            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`;
            const optimisticReportUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', reportKey, Onyx.METHOD.MERGE, true);
            expect(optimisticReportUpdate.value.errors).toBeNull();
        });
    });

    describe('delegateAccountID forwarding', () => {
        const DELEGATE_ACCOUNT_ID = 99;

        beforeEach(() => {
            jest.clearAllMocks();
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls in each delegate forwarding test.
            jest.spyOn(API, 'write');
        });

        it('submitReport includes delegateAccountID when delegateAccountID is provided', () => {
            // Given an open expense report and no personal details for the copilot, so only the passed accountID can identify them
            const expenseReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                total: 10000,
                currency: CONST.CURRENCY.USD,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            // When the copilot submits the report
            submitReport({
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                submitterLogin: undefined,
                personalDetailsByLogins: {},
                expenseReport,
                expenseReportTransactions: [],
                policy: undefined,
                currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                currentUserEmailParam: CARLOS_EMAIL,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: DELEGATE_ACCOUNT_ID,
                isTrackIntentUser: false,
            });

            // Then the optimistic SUBMITTED action carries the copilot's accountID
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting mock call args to verify optimistic data structure
            const calls = jest.mocked(API.write).mock.calls;
            const [, , onyxData] = getRequiredWriteCall(calls, 0);

            const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`;
            const reportActionsUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', reportActionsKey, Onyx.METHOD.MERGE, true);
            expect(reportActionsUpdate).toBeDefined();

            const reportAction = getRequiredReportAction(reportActionsUpdate);
            expect(reportAction.delegateAccountID).toBe(DELEGATE_ACCOUNT_ID);
        });

        it('submitReport sets delegateAccountID to undefined when delegateAccountID is undefined', () => {
            // Given an open expense report and no copilot
            const expenseReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                total: 10000,
                currency: CONST.CURRENCY.USD,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            // When the owner submits the report
            submitReport({
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                submitterLogin: undefined,
                personalDetailsByLogins: {},
                expenseReport,
                expenseReportTransactions: [],
                policy: undefined,
                currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                currentUserEmailParam: CARLOS_EMAIL,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
            });

            // Then the optimistic SUBMITTED action has no copilot
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting mock call args to verify optimistic data structure
            const calls = jest.mocked(API.write).mock.calls;
            const [, , onyxData] = getRequiredWriteCall(calls, 0);

            const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`;
            const reportActionsUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', reportActionsKey, Onyx.METHOD.MERGE, true);
            expect(reportActionsUpdate).toBeDefined();
            const reportAction = getRequiredReportAction(reportActionsUpdate);
            expect(reportAction.delegateAccountID).toBeUndefined();
        });

        it('unapproveExpenseReport includes delegateAccountID when delegateAccountID is provided', () => {
            // Given an approved expense report and no personal details for the copilot
            const expenseReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                total: 10000,
                currency: CONST.CURRENCY.USD,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            };

            // When the copilot unapproves the report
            unapproveExpenseReport({
                expenseReport,
                policy: undefined,
                currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                currentUserEmailParam: CARLOS_EMAIL,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: DELEGATE_ACCOUNT_ID,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
            });

            // Then the optimistic UNAPPROVED action carries the copilot's accountID
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting mock call args to verify optimistic data structure
            const calls = jest.mocked(API.write).mock.calls;
            const [, , onyxData] = getRequiredWriteCall(calls, 0);

            const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`;
            const reportActionsUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', reportActionsKey, Onyx.METHOD.MERGE, true);
            expect(reportActionsUpdate).toBeDefined();

            const reportAction = getRequiredReportAction(reportActionsUpdate);
            expect(reportAction.delegateAccountID).toBe(DELEGATE_ACCOUNT_ID);
        });

        it('retractReport includes delegateAccountID when delegateAccountID is provided', () => {
            // Given a submitted expense report and no personal details for the copilot
            const chatReport: Report = {
                ...createRandomReport(0, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
            };
            const expenseReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                total: 10000,
                currency: CONST.CURRENCY.USD,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            };

            // When the copilot retracts the report
            retractReport({
                expenseReport,
                chatReport,
                policy: undefined,
                currentUserAccountID: CARLOS_ACCOUNT_ID,
                currentUserEmail: CARLOS_EMAIL,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: DELEGATE_ACCOUNT_ID,
                isTrackIntentUser: false,
                rules: undefined,
            });

            // Then the optimistic RETRACTED action carries the copilot's accountID
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting mock call args to verify optimistic data structure
            const calls = jest.mocked(API.write).mock.calls;
            const [, , onyxData] = getRequiredWriteCall(calls, 0);

            const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`;
            const reportActionsUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', reportActionsKey, Onyx.METHOD.MERGE, true);
            expect(reportActionsUpdate).toBeDefined();

            const reportAction = getRequiredReportAction(reportActionsUpdate);
            expect(reportAction.delegateAccountID).toBe(DELEGATE_ACCOUNT_ID);
        });

        it('submitMoneyRequestOnSearch includes delegateAccountID when delegateAccountID is provided', () => {
            // Given an open expense report submitted from Search by a copilot
            const expenseReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                total: 10000,
                currency: CONST.CURRENCY.USD,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            const policy = {
                ...createRandomPolicy(Number(expenseReport.policyID), CONST.POLICY.TYPE.TEAM),
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            };

            // When the report is submitted with the copilot's accountID
            submitMoneyRequestOnSearch({
                hash: 1,
                reportList: [expenseReport],
                policy: [policy],
                submitterLogin: CARLOS_EMAIL,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                personalDetailsByLogins: {},
                delegateAccountID: DELEGATE_ACCOUNT_ID,
                currentUserAccountID: CARLOS_ACCOUNT_ID,
            });

            // Then the optimistic SUBMITTED action is attributed to the copilot
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting mock call args to verify optimistic data structure
            const calls = jest.mocked(API.write).mock.calls;
            const [, , onyxData] = getRequiredWriteCall(calls, 0);
            const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`;
            const reportActionsUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', reportActionsKey, Onyx.METHOD.MERGE, true);
            const reportAction = getRequiredReportAction(reportActionsUpdate);
            expect(reportAction.delegateAccountID).toBe(DELEGATE_ACCOUNT_ID);
        });

        it('approveMoneyRequest includes delegateAccountID when delegateAccountID is provided', () => {
            // Given a submitted expense report on a basic approval policy and no personal details for the copilot
            const expenseReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                total: 10000,
                currency: CONST.CURRENCY.USD,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            };
            const expenseReportPolicy = {
                ...createRandomPolicy(Number(expenseReport.policyID), CONST.POLICY.TYPE.TEAM),
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            };

            // When the copilot approves the report
            approveMoneyRequest({
                personalDetailsByLogins: {},
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                expenseReport,
                expenseReportTransactions: [],
                expenseReportPolicy,
                currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                currentUserEmailParam: CARLOS_EMAIL,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: DELEGATE_ACCOUNT_ID,
                isTrackIntentUser: false,
                allTransactionViolations: undefined,
                ownerLogin: undefined,
                isChatReportArchived: false,
            });

            // Then the optimistic APPROVED action carries the copilot's accountID
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting mock call args to verify optimistic data structure
            const calls = jest.mocked(API.write).mock.calls;
            const [, , onyxData] = getRequiredWriteCall(calls, 0);

            const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`;
            const reportActionsUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', reportActionsKey, Onyx.METHOD.MERGE, true);
            expect(reportActionsUpdate).toBeDefined();

            const reportAction = getRequiredReportAction(reportActionsUpdate);
            expect(reportAction.delegateAccountID).toBe(DELEGATE_ACCOUNT_ID);
        });

        it('approveMoneyRequest sets delegateAccountID to undefined when delegateAccountID is undefined', () => {
            // Given a submitted expense report on a basic approval policy and no copilot
            const expenseReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                total: 10000,
                currency: CONST.CURRENCY.USD,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            };
            const expenseReportPolicy = {
                ...createRandomPolicy(Number(expenseReport.policyID), CONST.POLICY.TYPE.TEAM),
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            };

            // When the approver approves the report
            approveMoneyRequest({
                personalDetailsByLogins: {},
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                expenseReport,
                expenseReportTransactions: [],
                expenseReportPolicy,
                currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                currentUserEmailParam: CARLOS_EMAIL,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                allTransactionViolations: undefined,
                ownerLogin: undefined,
                isChatReportArchived: false,
            });

            // Then the optimistic APPROVED action has no copilot
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting mock call args to verify optimistic data structure
            const calls = jest.mocked(API.write).mock.calls;
            const [, , onyxData] = getRequiredWriteCall(calls, 0);

            const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`;
            const reportActionsUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', reportActionsKey, Onyx.METHOD.MERGE, true);
            expect(reportActionsUpdate).toBeDefined();
            const reportAction = getRequiredReportAction(reportActionsUpdate);
            expect(reportAction.delegateAccountID).toBeUndefined();
        });
    });

    describe('approveMoneyRequest outstanding child request', () => {
        beforeEach(() => {
            jest.clearAllMocks();
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls to verify optimistic/failure data.
            jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
        });

        it('clears hasOutstandingChildRequest optimistically and restores it if the approve request fails', () => {
            const expenseReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                total: 10000,
                currency: CONST.CURRENCY.USD,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                // The report shows the LHN green dot before approval.
                hasOutstandingChildRequest: true,
            };
            const expenseReportPolicy: Policy = {
                ...createRandomPolicy(Number(expenseReport.policyID), CONST.POLICY.TYPE.TEAM),
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            };
            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}` as const;

            approveMoneyRequest({
                personalDetailsByLogins: {},
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                expenseReport,
                expenseReportTransactions: [],
                expenseReportPolicy,
                currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                currentUserEmailParam: CARLOS_EMAIL,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                allTransactionViolations: undefined,
                ownerLogin: undefined,
                isChatReportArchived: false,
            });

            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting mock call args to verify optimistic/failure data structure
            const onyxData: AnyOnyxData | undefined = jest.mocked(API.write).mock.calls.at(0)?.[2];

            // The green dot clears optimistically because the expense report's own flag is set to false.
            const optimisticReport: OnyxEntry<Report> = onyxData?.optimisticData?.find((update) => update.key === reportKey)?.value;
            expect(optimisticReport?.hasOutstandingChildRequest).toBe(false);

            // If the approve request fails, the flag is restored so the green dot reappears.
            const failureReport: OnyxEntry<Report> = onyxData?.failureData?.find((update) => update.key === reportKey)?.value;
            expect(failureReport?.hasOutstandingChildRequest).toBe(true);
        });
    });

    describe('approveMoneyRequest parent chat outstanding child request', () => {
        const policyID = 'parent-chat-policy';
        const chatReportID = 'parent-chat-report';
        const approvedReportID = 'approved-expense-report';
        const ownerAccountID = 5001;
        const chatKey = `${ONYXKEYS.COLLECTION.REPORT}${chatReportID}` as const;

        const buildPreviewAction = (reportID: string, created: string) => ({
            reportActionID: `preview-${reportID}`,
            actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
            created,
            childReportID: reportID,
            originalMessage: {linkedReportID: reportID},
            message: [{type: 'TEXT', html: 'Report preview', text: 'Report preview'}],
        });

        const setupChat = async (approvalMode: NonNullable<Policy['approvalMode']>, expenseReportOverrides: Partial<Report> = {}) => {
            const policy: Policy = {
                ...createRandomPolicy(Number(policyID), CONST.POLICY.TYPE.TEAM),
                id: policyID,
                approvalMode,
            };
            const chatReport: Report = {
                ...createRandomReport(Number(chatReportID.length), undefined),
                reportID: chatReportID,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                policyID,
                ownerAccountID,
                hasOutstandingChildRequest: true,
            };
            const expenseReport: Report = {
                ...createRandomReport(Number(approvedReportID.length), undefined),
                reportID: approvedReportID,
                chatReportID,
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID,
                managerID: CARLOS_ACCOUNT_ID,
                total: 10000,
                currency: CONST.CURRENCY.USD,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                ...expenseReportOverrides,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(chatKey, chatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${approvedReportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, {
                [`preview-${approvedReportID}`]: buildPreviewAction(approvedReportID, '2024-08-08 18:00:00.000'),
            });

            const approvedTransaction = buildOptimisticTransaction({
                transactionParams: {
                    amount: 10000,
                    currency: CONST.CURRENCY.USD,
                    reportID: approvedReportID,
                },
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${approvedTransaction.transactionID}`, approvedTransaction);
            await waitForBatchedUpdates();

            return {policy, expenseReport};
        };

        const approve = async (expenseReport: Report, expenseReportPolicy: Policy, full?: boolean) => {
            const expenseReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
            approveMoneyRequest({
                ...(full === undefined ? {} : {full}),
                expenseReportTransactions,
                personalDetailsByLogins: {},
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                expenseReport,
                expenseReportPolicy,
                currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                currentUserEmailParam: CARLOS_EMAIL,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                allTransactionViolations: undefined,
                ownerLogin: undefined,
                isChatReportArchived: false,
            });
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting mock call args to verify optimistic data structure
            const onyxData: AnyOnyxData | undefined = jest.mocked(API.write).mock.calls.at(0)?.[2];
            const chatUpdates = onyxData?.optimisticData?.filter((update) => update.key === chatKey) ?? [];
            const mergedChatValue: Partial<Report> = {};
            for (const update of chatUpdates) {
                Object.assign(mergedChatValue, update.value);
            }
            return mergedChatValue;
        };

        const getUpdateKeys = (updates: Array<{key: string}> | undefined) => updates?.map((update) => update.key) ?? [];

        beforeEach(() => {
            jest.clearAllMocks();
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls to verify optimistic data.
            jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
        });

        it('does not update the parent chat when a DEW approver has no access to the parent chat', async () => {
            // Given a DEW policy and an approving delegate who cannot read the parent policy expense chat
            const {policy, expenseReport} = await setupChat(CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL, {hasParentAccess: false});

            // When the delegate approves the report
            const chatValue = await approve(expenseReport, policy);

            // Then no optimistic update sets the flag on the parent chat, so the delegate cannot be left with a flag nothing resets
            expect(chatValue).not.toHaveProperty('hasOutstandingChildRequest');
        });

        it('still updates the parent chat when a DEW approver has access to the parent chat', async () => {
            // Given a DEW policy and an approver who can read the parent policy expense chat
            const {policy, expenseReport} = await setupChat(CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL, {hasParentAccess: true});

            // When the approver approves the report
            const chatValue = await approve(expenseReport, policy);

            // Then the parent chat still gets its optimistic flag update
            expect(chatValue).toHaveProperty('hasOutstandingChildRequest');
        });

        it('does not touch the parent chat when a DEW approver without parent access approves partially', async () => {
            // Given a DEW policy and an approving delegate who cannot read the parent chat
            const {policy, expenseReport} = await setupChat(CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL, {hasParentAccess: false});
            const parentChatKeys = new Set<string>([chatKey, `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`]);
            const approvedReportKey = `${ONYXKEYS.COLLECTION.REPORT}${approvedReportID}`;

            // When the delegate approves only the unheld expenses
            await approve(expenseReport, policy, false);

            // Then the split-off report is created on its own and no update targets the parent chat or its report actions
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting mock call args to verify optimistic data structure
            const onyxData: AnyOnyxData | undefined = jest.mocked(API.write).mock.calls.at(0)?.[2];
            const optimisticKeys = getUpdateKeys(onyxData?.optimisticData);
            const failureKeys = getUpdateKeys(onyxData?.failureData);
            expect(optimisticKeys.some((key) => parentChatKeys.has(key))).toBe(false);
            expect(failureKeys.some((key) => parentChatKeys.has(key))).toBe(false);
            expect(optimisticKeys.some((key) => key.startsWith(ONYXKEYS.COLLECTION.REPORT) && key !== ONYXKEYS.COLLECTION.REPORT && key !== chatKey && key !== approvedReportKey)).toBe(true);
        });

        it('still adds the held report preview to the parent chat when a DEW approver with parent access approves partially', async () => {
            // Given a DEW policy and an approver who can read the parent chat
            const {policy, expenseReport} = await setupChat(CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL, {hasParentAccess: true});

            // When the approver approves only the unheld expenses
            await approve(expenseReport, policy, false);

            // Then the parent chat report actions still receive the preview of the split-off report
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting mock call args to verify optimistic data structure
            const onyxData: AnyOnyxData | undefined = jest.mocked(API.write).mock.calls.at(0)?.[2];
            expect(onyxData?.optimisticData?.some((update) => update.key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`)).toBe(true);
        });

        it('still updates the parent chat on a BASIC policy', async () => {
            // Given a BASIC policy where the approver is the final approver of the only report in the parent chat
            const {policy, expenseReport} = await setupChat(CONST.POLICY.APPROVAL_MODE.BASIC, {hasParentAccess: true});

            // When the approver approves the report
            const chatValue = await approve(expenseReport, policy);

            // Then the parent chat is updated and the flag is false because the approved report no longer awaits the approver
            expect(chatValue).toHaveProperty('hasOutstandingChildRequest');
            expect(chatValue.hasOutstandingChildRequest).toBe(false);
        });
    });

    describe('canIOUBePaid', () => {
        it('For invoices from archived workspaces', async () => {
            const {policy, convertedInvoiceChat: chatReport}: InvoiceTestData = InvoiceData;

            const invoiceReceiverPolicyID = getInvoiceReceiverPolicyID(chatReport);
            expect(invoiceReceiverPolicyID).toBeDefined();
            if (!invoiceReceiverPolicyID) {
                throw new Error('Expected the invoice receiver to be a business policy.');
            }

            const iouReport = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.INVOICE,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            };

            const invoiceReceiverPolicy = {
                ...createRandomPolicy(Number(invoiceReceiverPolicyID), CONST.POLICY.TYPE.TEAM),
                id: invoiceReceiverPolicyID,
                role: CONST.POLICY.ROLE.ADMIN,
            };

            expect(canIOUBePaid(iouReport, chatReport, policy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], true, false, invoiceReceiverPolicy)).toBe(true);
            expect(canIOUBePaid(iouReport, chatReport, policy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], false, false, invoiceReceiverPolicy)).toBe(true);

            // When the invoice is archived
            expect(canIOUBePaid(iouReport, chatReport, policy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], true, true, invoiceReceiverPolicy)).toBe(false);
            expect(canIOUBePaid(iouReport, chatReport, policy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], false, true, invoiceReceiverPolicy)).toBe(false);
        });

        it('does not offer Pay on an invoice that the receiver pays through its linked bill', () => {
            // Given an invoice that the receiver's policy admin could pay
            const {policy, convertedInvoiceChat: chatReport}: InvoiceTestData = InvoiceData;
            const invoiceReceiverPolicyID = getInvoiceReceiverPolicyID(chatReport);
            if (!invoiceReceiverPolicyID) {
                throw new Error('Expected the invoice receiver to be a business policy.');
            }
            const invoiceReceiverPolicy = {
                ...createRandomPolicy(Number(invoiceReceiverPolicyID), CONST.POLICY.TYPE.TEAM),
                id: invoiceReceiverPolicyID,
                role: CONST.POLICY.ROLE.ADMIN,
            };
            const iouReport = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.INVOICE,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            };
            expect(canIOUBePaid(iouReport, chatReport, policy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], false, false, invoiceReceiverPolicy)).toBe(true);

            // When Auth marks the invoice hidden for the receiver because it has a linked bill
            const linkedInvoice = {...iouReport, isHiddenForBillReceiver: true};

            // Then the invoice offers no Pay, because the receiver pays the bill as in Classic
            expect(canIOUBePaid(linkedInvoice, chatReport, policy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], false, false, invoiceReceiverPolicy)).toBe(false);
            expect(canIOUBePaid(linkedInvoice, chatReport, policy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], true, false, invoiceReceiverPolicy)).toBe(false);
        });

        it('reads the archived state only from the isChatReportArchived parameter, not from Onyx', async () => {
            // Given an invoice whose chat report is marked archived in Onyx while the parameter says it is not archived
            const {policy, convertedInvoiceChat: chatReport}: InvoiceTestData = InvoiceData;
            const archivedRNVP: ReportNameValuePairs = {
                private_isArchived: DateUtils.getDBTime(),
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${chatReport.reportID}`, archivedRNVP);
            await waitForBatchedUpdates();

            const invoiceReceiverPolicyID = getInvoiceReceiverPolicyID(chatReport);
            if (!invoiceReceiverPolicyID) {
                throw new Error('Expected the invoice receiver to be a business policy.');
            }
            const iouReport = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.INVOICE,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            };
            const invoiceReceiverPolicy = {
                ...createRandomPolicy(Number(invoiceReceiverPolicyID), CONST.POLICY.TYPE.TEAM),
                id: invoiceReceiverPolicyID,
                role: CONST.POLICY.ROLE.ADMIN,
            };

            // When canIOUBePaid is called with isChatReportArchived=false
            // Then it must not fall back to the module-level Onyx cache, so the invoice is still considered payable —
            // callers are responsible for resolving the chat report's archived state and passing it explicitly
            expect(canIOUBePaid(iouReport, chatReport, policy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], false, false, invoiceReceiverPolicy)).toBe(true);

            // When the archived state is passed explicitly
            // Then paying is blocked
            expect(canIOUBePaid(iouReport, chatReport, policy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], false, true, invoiceReceiverPolicy)).toBe(false);
        });
    });

    describe('canApproveIOU', () => {
        it('should return false on a Submit workspace for a report the current user submitted', async () => {
            const policyID = '2';
            const reportID = '1';
            const submitPolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                type: CONST.POLICY.TYPE.SUBMIT,
            };
            const submittedReport: Report = {
                ...createRandomReport(Number(reportID), undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                ownerAccountID: RORY_ACCOUNT_ID,
                managerID: RORY_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            };
            const fakeTransaction: Transaction = {
                ...createRandomTransaction(0),
                reportID,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${submittedReport.reportID}`, submittedReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`, fakeTransaction);
            await waitForBatchedUpdates();

            expect(canApproveIOU(submittedReport, submitPolicy, {}, RORY_ACCOUNT_ID, [fakeTransaction])).toBeFalsy();
        });
        it('should return false if we have only pending card transactions', async () => {
            const policyID = '2';
            const reportID = '1';
            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            };
            const fakeReport: Report = {
                ...createRandomReport(Number(reportID), undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
            };
            const fakeTransaction1: Transaction = {
                ...createRandomTransaction(0),
                reportID,
                bank: CONST.EXPENSIFY_CARD.BANK,
                status: CONST.TRANSACTION.STATUS.PENDING,
            };
            const fakeTransaction2: Transaction = {
                ...createRandomTransaction(1),
                reportID,
                bank: CONST.EXPENSIFY_CARD.BANK,
                status: CONST.TRANSACTION.STATUS.PENDING,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${fakeReport.reportID}`, fakeReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction1.transactionID}`, fakeTransaction1);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction2.transactionID}`, fakeTransaction2);

            await waitForBatchedUpdates();

            // Then canApproveIOU should return false for the transactions the report hook provides
            const {result} = renderHook(() => useReportWithTransactionsAndViolations(reportID), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdatesWithAct();
            const [hookReport, hookTransactions] = result.current;
            expect(canApproveIOU(hookReport, fakePolicy, {}, RORY_ACCOUNT_ID, hookTransactions)).toBeFalsy();
        });
        it('should return false if we have only scanning transactions', async () => {
            const policyID = '2';
            const reportID = '1';
            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            };
            const fakeReport: Report = {
                ...createRandomReport(Number(reportID), undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                managerID: RORY_ACCOUNT_ID,
            };
            const fakeTransaction1: Transaction = {
                ...createRandomTransaction(0),
                reportID,
                amount: 0,
                modifiedAmount: '',
                receipt: {
                    source: 'test',
                    state: CONST.IOU.RECEIPT_STATE.SCANNING,
                },
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                modifiedMerchant: undefined,
            };
            const fakeTransaction2: Transaction = {
                ...createRandomTransaction(1),
                reportID,
                amount: 0,
                modifiedAmount: '',
                receipt: {
                    source: 'test',
                    state: CONST.IOU.RECEIPT_STATE.SCANNING,
                },
                merchant: '',
                modifiedMerchant: undefined,
            };

            await Onyx.set(ONYXKEYS.COLLECTION.REPORT, {
                [`${ONYXKEYS.COLLECTION.REPORT}${fakeReport.reportID}`]: fakeReport,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${fakeReport.reportID}`, fakeReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction1.transactionID}`, fakeTransaction1);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction2.transactionID}`, fakeTransaction2);

            await waitForBatchedUpdates();

            // Then canApproveIOU should return false for the transactions the report hook provides
            const {result} = renderHook(() => useReportWithTransactionsAndViolations(reportID), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdatesWithAct();
            const [hookReport, hookTransactions] = result.current;
            expect(canApproveIOU(hookReport, fakePolicy, {}, RORY_ACCOUNT_ID, hookTransactions)).toBeFalsy();
        });
        it('should return false if all transactions are pending card or scanning transaction', async () => {
            const policyID = '2';
            const reportID = '1';
            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            };
            const fakeReport: Report = {
                ...createRandomReport(Number(reportID), undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                managerID: RORY_ACCOUNT_ID,
            };
            const fakeTransaction1: Transaction = {
                ...createRandomTransaction(0),
                reportID,
                bank: CONST.EXPENSIFY_CARD.BANK,
                status: CONST.TRANSACTION.STATUS.PENDING,
            };
            const fakeTransaction2: Transaction = {
                ...createRandomTransaction(1),
                reportID,
                amount: 0,
                modifiedAmount: '',
                receipt: {
                    source: 'test',
                    state: CONST.IOU.RECEIPT_STATE.SCANNING,
                },
                merchant: '',
                modifiedMerchant: undefined,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${fakeReport.reportID}`, fakeReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction1.transactionID}`, fakeTransaction1);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction2.transactionID}`, fakeTransaction2);

            await waitForBatchedUpdates();

            // Then canApproveIOU should return false for the transactions the report hook provides
            const {result} = renderHook(() => useReportWithTransactionsAndViolations(reportID), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdatesWithAct();
            const [hookReport, hookTransactions] = result.current;
            expect(canApproveIOU(hookReport, fakePolicy, {}, RORY_ACCOUNT_ID, hookTransactions)).toBeFalsy();
        });
        it('should return true if at least one transaction is not pending card or scanning transaction', async () => {
            const policyID = '2';
            const reportID = '1';
            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            };
            const fakeReport: Report = {
                ...createRandomReport(Number(reportID), undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                managerID: RORY_ACCOUNT_ID,
            };
            const fakeTransaction1: Transaction = {
                ...createRandomTransaction(0),
                reportID,
                bank: CONST.EXPENSIFY_CARD.BANK,
                status: CONST.TRANSACTION.STATUS.PENDING,
            };
            const fakeTransaction2: Transaction = {
                ...createRandomTransaction(1),
                reportID,
                amount: 0,
                receipt: {
                    source: 'test',
                    state: CONST.IOU.RECEIPT_STATE.SCANNING,
                },
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                modifiedMerchant: undefined,
            };
            const fakeTransaction3: Transaction = {
                ...createRandomTransaction(2),
                reportID,
                amount: 100,
                status: CONST.TRANSACTION.STATUS.POSTED,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${fakeReport.reportID}`, fakeReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction1.transactionID}`, fakeTransaction1);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction2.transactionID}`, fakeTransaction2);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction3.transactionID}`, fakeTransaction3);

            await waitForBatchedUpdates();

            // Then canApproveIOU should return true for the transactions the report hook provides
            const {result} = renderHook(() => useReportWithTransactionsAndViolations(reportID), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdatesWithAct();
            const [hookReport, hookTransactions] = result.current;
            expect(canApproveIOU(hookReport, fakePolicy, {}, RORY_ACCOUNT_ID, hookTransactions)).toBeTruthy();
        });

        it('should return false if the report is closed', async () => {
            // Given a closed report, a policy, and a transaction
            const policyID = '2';
            const reportID = '1';
            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            };
            const fakeReport: Report = {
                ...createRandomReport(Number(reportID), undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
                managerID: RORY_ACCOUNT_ID,
            };
            const fakeTransaction: Transaction = {
                ...createRandomTransaction(1),
            };
            Onyx.multiSet({
                [ONYXKEYS.COLLECTION.REPORT]: fakeReport,
                [ONYXKEYS.COLLECTION.TRANSACTION]: fakeTransaction,
            });
            await waitForBatchedUpdates();
            // Then, canApproveIOU should return false since the report is closed
            expect(canApproveIOU(fakeReport, fakePolicy, {}, RORY_ACCOUNT_ID, [fakeTransaction])).toBeFalsy();
        });

        it('should return false on a Submit workspace when the submitter is their own report manager', async () => {
            // Given a Submit workspace report whose owner and manager are both the current user (submitter approving their own expense)
            const policyID = '2';
            const reportID = '1';
            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                type: CONST.POLICY.TYPE.SUBMIT,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
            };
            const fakeReport: Report = {
                ...createRandomReport(Number(reportID), undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: RORY_ACCOUNT_ID,
                managerID: RORY_ACCOUNT_ID,
            };
            const fakeTransaction: Transaction = {
                ...createRandomTransaction(0),
                reportID,
                amount: 100,
                status: CONST.TRANSACTION.STATUS.POSTED,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${fakeReport.reportID}`, fakeReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`, fakeTransaction);
            await waitForBatchedUpdates();

            // Then canApproveIOU should return false so no "Approve" badge is surfaced for the submitter
            expect(canApproveIOU(fakeReport, fakePolicy, {}, RORY_ACCOUNT_ID, [fakeTransaction])).toBeFalsy();
        });

        it('should return true on a Submit workspace when the approver is not the report owner', async () => {
            // Given a Submit workspace report owned by another user but managed by the current user (a real approver)
            const policyID = '2';
            const reportID = '1';
            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                type: CONST.POLICY.TYPE.SUBMIT,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
            };
            const fakeReport: Report = {
                ...createRandomReport(Number(reportID), undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                managerID: RORY_ACCOUNT_ID,
            };
            const fakeTransaction: Transaction = {
                ...createRandomTransaction(0),
                reportID,
                amount: 100,
                status: CONST.TRANSACTION.STATUS.POSTED,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${fakeReport.reportID}`, fakeReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`, fakeTransaction);
            await waitForBatchedUpdates();

            // Then canApproveIOU should still return true for the real approver
            expect(canApproveIOU(fakeReport, fakePolicy, {}, RORY_ACCOUNT_ID, [fakeTransaction])).toBeTruthy();
        });
    });

    describe('canIOUBePaid', () => {
        it('offers Pay and Pay Elsewhere for a business invoice when the sender policy has reimburseNo or only public data', () => {
            // Given a submitted business invoice, an admin receiver, and either a reimburseNo or redacted sender policy.
            const {policy, convertedInvoiceChat: chatReport}: InvoiceTestData = InvoiceData;
            const invoiceReceiverPolicyID = getInvoiceReceiverPolicyID(chatReport);
            if (!invoiceReceiverPolicyID) {
                throw new Error('Expected the invoice receiver to be a business policy.');
            }

            const invoiceReport = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.INVOICE,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            };
            const receiverPolicy = {
                ...createRandomPolicy(Number(invoiceReceiverPolicyID), CONST.POLICY.TYPE.TEAM),
                id: invoiceReceiverPolicyID,
                role: CONST.POLICY.ROLE.ADMIN,
            };
            const senderPolicyWithNoReimbursement: Policy = {
                ...createRandomPolicy(697049),
                ...policy,
                id: policy?.id ?? '697049',
                name: policy?.name ?? 'Sender Workspace',
                role: CONST.POLICY.ROLE.ADMIN,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
            };
            const publicSenderPolicy = createMock<Policy>({
                id: senderPolicyWithNoReimbursement.id,
                name: senderPolicyWithNoReimbursement.name,
                role: senderPolicyWithNoReimbursement.role,
            });

            // When the receiver requests Pay or Pay Elsewhere for either sender policy shape.
            for (const senderPolicy of [senderPolicyWithNoReimbursement, publicSenderPolicy]) {
                // Then both actions remain available because the sender's reimbursement choice does not govern invoice payment.
                expect(canIOUBePaid(invoiceReport, chatReport, senderPolicy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], false, false, receiverPolicy)).toBe(true);
                expect(canIOUBePaid(invoiceReport, chatReport, senderPolicy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], true, false, receiverPolicy)).toBe(true);
            }
            // Then a non-admin receiver cannot pay, even when the sender policy is redacted.
            expect(canIOUBePaid(invoiceReport, chatReport, publicSenderPolicy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], false, false, {...receiverPolicy, role: CONST.POLICY.ROLE.USER})).toBe(
                false,
            );
        });

        it('should return false if the report has negative total and onlyShowPayElsewhere is false', async () => {
            const policyChat = createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            const fakePolicy: Policy = {
                ...createRandomPolicy(1),
                id: 'AA',
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                role: CONST.POLICY.ROLE.ADMIN,
            };

            const fakeReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: 'AA',
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                managerID: RORY_ACCOUNT_ID,
                isWaitingOnBankAccount: false,
                total: 100, // positive amount in the DB means negative amount in the UI
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            expect(canIOUBePaid(fakeReport, policyChat, fakePolicy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], false, false)).toBeFalsy();
            expect(canIOUBePaid(fakeReport, policyChat, fakePolicy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], true, false)).toBeTruthy();
        });

        it('allows a non-payer admin to pay when a bank account is connected (reimburseYes)', async () => {
            // Given an approved expense report on a workspace with bank reimbursement enabled.
            // When an admin who is not the designated payer checks payment eligibility.
            // Then Pay is available through admin permission without making that admin the payer.
            const DESIGNATED_PAYER_EMAIL = 'designated-payer@mail.com';
            const policyChat = createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            const fakePolicy: Policy = {
                ...createRandomPolicy(1),
                id: 'AA',
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                role: CONST.POLICY.ROLE.ADMIN,
                achAccount: {
                    reimburser: DESIGNATED_PAYER_EMAIL,
                    bankAccountID: 1,
                    accountNumber: '1234567890',
                    routingNumber: '987654321',
                    addressName: 'Test Address',
                    bankName: 'Test Bank',
                },
            };

            const fakeReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: 'AA',
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                managerID: CARLOS_ACCOUNT_ID,
                isWaitingOnBankAccount: false,
                total: -100,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // Rory is an admin but not the designated reimburser, so the Pay option comes from canAdminPayReport rather than isPayer.
            expect(isPayer(RORY_ACCOUNT_ID, RORY_EMAIL, fakeReport, {}, fakePolicy, false)).toBeFalsy();
            expect(canIOUBePaid(fakeReport, policyChat, fakePolicy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], false, false)).toBeTruthy();
        });

        it('does not allow a non-payer admin to pay when reimbursementChoice is not configured', async () => {
            // Given an approved expense report on a workspace without a configured reimbursement choice.
            // When a non-payer admin checks payment eligibility.
            // Then admin permission alone cannot enable payment before reimbursement is configured.
            const DESIGNATED_PAYER_EMAIL = 'designated-payer@mail.com';
            const policyChat = createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            const fakePolicy: Policy = {
                ...createRandomPolicy(1),
                id: 'AA',
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                reimbursementChoice: undefined,
                role: CONST.POLICY.ROLE.ADMIN,
                achAccount: {
                    reimburser: DESIGNATED_PAYER_EMAIL,
                    bankAccountID: 1,
                    accountNumber: '1234567890',
                    routingNumber: '987654321',
                    addressName: 'Test Address',
                    bankName: 'Test Bank',
                },
            };

            const fakeReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: 'AA',
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                managerID: CARLOS_ACCOUNT_ID,
                isWaitingOnBankAccount: false,
                total: -100,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            expect(canIOUBePaid(fakeReport, policyChat, fakePolicy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], false, false)).toBeFalsy();
        });

        it('allows admins to mark report with only non-reimbursable expenses as paid (onlyShowPayElsewhere=true)', async () => {
            const policyChat = createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            const reportID = '999';

            const fakePolicy: Policy = {
                ...createRandomPolicy(1),
                id: 'AA',
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                role: CONST.POLICY.ROLE.ADMIN,
            };

            const fakeReport: Report = {
                ...createRandomReport(Number(reportID), undefined),
                reportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: 'AA',
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                managerID: RORY_ACCOUNT_ID,
                isWaitingOnBankAccount: false,
                total: 100,
                nonReimbursableTotal: 100,
            };

            const onlyNonReimbursableTransactions: Transaction[] = [
                {
                    ...createRandomTransaction(1),
                    reportID,
                    amount: 100,
                    currency: 'USD',
                    reimbursable: false,
                },
            ];

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            expect(canIOUBePaid(fakeReport, policyChat, fakePolicy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], false, false)).toBeFalsy();
            expect(canIOUBePaid(fakeReport, policyChat, fakePolicy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, onlyNonReimbursableTransactions, false, false)).toBeFalsy();
            expect(canIOUBePaid(fakeReport, policyChat, fakePolicy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, onlyNonReimbursableTransactions, true, false)).toBeTruthy();
        });

        it('should only allow marking as paid for report with only non-reimbursable expenses when amount is 0', async () => {
            // Given an approved $0 report whose only expense is non-reimbursable
            const policyChat = createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            const reportID = '998';

            const fakePolicy: Policy = {
                ...createRandomPolicy(1),
                id: 'AA',
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                role: CONST.POLICY.ROLE.ADMIN,
            };

            const fakeReport: Report = {
                ...createRandomReport(Number(reportID), undefined),
                reportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: 'AA',
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                managerID: RORY_ACCOUNT_ID,
                isWaitingOnBankAccount: false,
                total: 0,
                nonReimbursableTotal: 0,
            };

            const zeroAmountNonReimbursableTransactions: Transaction[] = [
                {
                    ...createRandomTransaction(1),
                    reportID,
                    amount: 0,
                    currency: 'USD',
                    reimbursable: false,
                },
            ];

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When checking whether it can be paid
            // Then a real payment is not allowed, since no money moves, but it can be marked as paid to close it out, matching Expensify Classic
            expect(canIOUBePaid(fakeReport, policyChat, fakePolicy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, zeroAmountNonReimbursableTransactions, false, false)).toBeFalsy();
            expect(canIOUBePaid(fakeReport, policyChat, fakePolicy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, zeroAmountNonReimbursableTransactions, true, false)).toBeTruthy();
        });

        it('should only allow marking as paid for report whose reimbursable expenses cancel out to 0', async () => {
            // Given an approved $0 report holding a $50 and a -$50 reimbursable expense
            const policyChat = createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            const reportID = '998';

            const fakePolicy: Policy = {
                ...createRandomPolicy(1),
                id: 'AA',
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                role: CONST.POLICY.ROLE.ADMIN,
            };

            const fakeReport: Report = {
                ...createRandomReport(Number(reportID), undefined),
                reportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: 'AA',
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                managerID: RORY_ACCOUNT_ID,
                isWaitingOnBankAccount: false,
                total: 0,
                nonReimbursableTotal: 0,
            };

            const cancellingTransactions: Transaction[] = [
                {
                    ...createRandomTransaction(1),
                    reportID,
                    amount: -5000,
                    currency: 'USD',
                    reimbursable: true,
                },
                {
                    ...createRandomTransaction(2),
                    reportID,
                    amount: 5000,
                    currency: 'USD',
                    reimbursable: true,
                },
            ];

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When checking whether it can be paid
            // Then a real payment is not allowed, since nothing is owed, but it can be marked as paid to close it out
            expect(canIOUBePaid(fakeReport, policyChat, fakePolicy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, cancellingTransactions, false, false)).toBeFalsy();
            expect(canIOUBePaid(fakeReport, policyChat, fakePolicy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, cancellingTransactions, true, false)).toBeTruthy();
        });

        it('should not allow marking as paid for a $0 report without expenses', async () => {
            // Given an approved $0 report that has no expenses
            const policyChat = createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            const reportID = '998';

            const fakePolicy: Policy = {
                ...createRandomPolicy(1),
                id: 'AA',
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                role: CONST.POLICY.ROLE.ADMIN,
            };

            const fakeReport: Report = {
                ...createRandomReport(Number(reportID), undefined),
                reportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: 'AA',
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                managerID: RORY_ACCOUNT_ID,
                isWaitingOnBankAccount: false,
                total: 0,
                nonReimbursableTotal: 0,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When checking whether it can be marked as paid
            // Then it cannot, since a zero total here does not come from expenses that cancel out
            expect(canIOUBePaid(fakeReport, policyChat, fakePolicy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], true, false)).toBeFalsy();
        });

        it('should not allow marking as paid for a $0 report while an expense failed to scan', async () => {
            // Given an approved $0 report with a $50 and a -$50 reimbursable expense plus an expense whose SmartScan failed
            const policyChat = createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            const reportID = '998';

            const fakePolicy: Policy = {
                ...createRandomPolicy(1),
                id: 'AA',
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                role: CONST.POLICY.ROLE.ADMIN,
            };

            const fakeReport: Report = {
                ...createRandomReport(Number(reportID), undefined),
                reportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: 'AA',
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                managerID: RORY_ACCOUNT_ID,
                isWaitingOnBankAccount: false,
                total: 0,
                nonReimbursableTotal: 0,
            };

            const transactions: Transaction[] = [
                {
                    ...createRandomTransaction(1),
                    reportID,
                    amount: -5000,
                    currency: 'USD',
                    reimbursable: true,
                },
                {
                    ...createRandomTransaction(2),
                    reportID,
                    amount: 5000,
                    currency: 'USD',
                    reimbursable: true,
                },
                {
                    ...createRandomTransaction(3),
                    reportID,
                    amount: 0,
                    merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                    modifiedMerchant: '',
                    reimbursable: true,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                    receipt: {
                        source: 'receipt.jpg',
                        state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED,
                    },
                },
            ];

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When checking whether it can be marked as paid
            // Then it cannot, because the failed scan's real amount is unknown, so the report may still owe money
            expect(canIOUBePaid(fakeReport, policyChat, fakePolicy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, transactions, true, false)).toBeFalsy();
        });

        it('should return false for report with only non-reimbursable expenses when preventPayoutNonReimbursableReports is true', async () => {
            const policyChat = createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            const reportID = '9981';

            const fakePolicy: Policy = {
                ...createRandomPolicy(1),
                id: 'AA',
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                role: CONST.POLICY.ROLE.ADMIN,
                preventPayoutNonReimbursableReports: true,
            };

            const fakeReport: Report = {
                ...createRandomReport(Number(reportID), undefined),
                reportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: 'AA',
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                managerID: RORY_ACCOUNT_ID,
                isWaitingOnBankAccount: false,
                total: -6500,
                nonReimbursableTotal: -6500,
            };

            const zeroAmountNonReimbursableTransactions: Transaction[] = [
                {
                    ...createRandomTransaction(1),
                    reportID,
                    amount: 0,
                    currency: 'USD',
                    reimbursable: false,
                },
            ];

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            expect(canIOUBePaid(fakeReport, policyChat, fakePolicy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, zeroAmountNonReimbursableTransactions, false, false)).toBeFalsy();
            expect(canIOUBePaid(fakeReport, policyChat, fakePolicy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, zeroAmountNonReimbursableTransactions, true, false)).toBeFalsy();
        });

        it('allows non-reimburser admin to pay in manual reimbursement mode', async () => {
            const policyChat = createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);

            const fakePolicy: Policy = {
                ...createRandomPolicy(1),
                id: 'AA',
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                role: CONST.POLICY.ROLE.ADMIN,
                achAccount: {
                    reimburser: CARLOS_EMAIL,
                    bankAccountID: 1,
                    accountNumber: '1234567890',
                    routingNumber: '987654321',
                    addressName: 'Test Address',
                    bankName: 'Test Bank',
                },
            };

            const fakeReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: 'AA',
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                managerID: RORY_ACCOUNT_ID,
                isWaitingOnBankAccount: false,
                total: -10000,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            expect(canIOUBePaid(fakeReport, policyChat, fakePolicy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], false, false)).toBeTruthy();
        });

        it('allows non-reimburser payments admin to pay in manual reimbursement mode when owner is payer', async () => {
            const paymentsAdminEmail = 'payments-admin@manual-test.com';
            const paymentsAdminAccountID = 9999;
            const ownerEmail = CARLOS_EMAIL;
            const policyChat = createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);

            const fakePolicy: Policy = {
                ...createRandomPolicy(1),
                id: 'AA',
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                owner: ownerEmail,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                role: CONST.POLICY.ROLE.PAYMENTS_ADMIN,
                reimburser: ownerEmail,
                employeeList: {
                    [paymentsAdminEmail]: {
                        role: CONST.POLICY.ROLE.PAYMENTS_ADMIN,
                    },
                    [ownerEmail]: {
                        role: CONST.POLICY.ROLE.ADMIN,
                    },
                },
            };

            const fakeReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: 'AA',
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                managerID: RORY_ACCOUNT_ID,
                isWaitingOnBankAccount: false,
                total: -10000,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            expect(canIOUBePaid(fakeReport, policyChat, fakePolicy, {}, paymentsAdminEmail, paymentsAdminAccountID, [], false, false)).toBeTruthy();
            expect(isPayer(paymentsAdminAccountID, paymentsAdminEmail, fakeReport, {}, fakePolicy, false)).toBe(false);
        });

        it('should not return PAY for the expense owner in a 1:1 IOU on a personal policy with manual reimbursement', async () => {
            const chatReport = createRandomReport(2, undefined);
            const fakePolicy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.PERSONAL),
                id: 'AA',
                type: CONST.POLICY.TYPE.PERSONAL,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                role: CONST.POLICY.ROLE.ADMIN,
                employeeList: {
                    [RORY_EMAIL]: {
                        email: RORY_EMAIL,
                        role: CONST.POLICY.ROLE.ADMIN,
                    },
                },
            };

            const fakeReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.IOU,
                policyID: 'AA',
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: RORY_ACCOUNT_ID,
                managerID: CARLOS_ACCOUNT_ID,
                isWaitingOnBankAccount: false,
                total: -10000,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            expect(canIOUBePaid(fakeReport, chatReport, fakePolicy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], false, false)).toBeFalsy();
            expect(isPayer(RORY_ACCOUNT_ID, RORY_EMAIL, fakeReport, {}, fakePolicy, false)).toBe(false);
        });
    });

    describe('retractReport', () => {
        it('optimistically requires manual submission when retracting a scheduled submit report', () => {
            // Given a submitted report with expenses that would otherwise qualify for scheduled submission
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write arguments to verify the next step before any server response.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const policy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                autoReporting: true,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.SEMI_MONTHLY,
                harvesting: {enabled: true},
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            };
            const expenseReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: policy.id,
                ownerAccountID: RORY_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                transactionCount: 1,
            };

            // When the owner retracts the report to make changes before manually submitting it again
            retractReport({
                expenseReport,
                chatReport: undefined,
                policy,
                currentUserAccountID: RORY_ACCOUNT_ID,
                currentUserEmail: RORY_EMAIL,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                rules: undefined,
            });

            // Then the optimistic next step must not promise automatic submission while the server response is pending
            const [, , onyxData] = getRequiredWriteCall(apiWriteSpy.mock.calls);
            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`;
            const optimisticReportUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', reportKey, Onyx.METHOD.MERGE, true);
            expect(optimisticReportUpdate.value).toMatchObject({
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                hasReportBeenRetracted: true,
            });
            expect(optimisticReportUpdate.value.nextStep).toEqual({
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_SUBMIT,
                icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                actorAccountID: RORY_ACCOUNT_ID,
            });
        });

        it('does not set a retract pending field that hides resubmit', () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls to verify retract optimistic data does not hide resubmit.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const policy: OnyxEntry<Policy> = createRandomPolicy(1);
            const expenseReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            retractReport({
                expenseReport,
                chatReport: undefined,
                policy,
                currentUserAccountID: 1,
                currentUserEmail: 'test@example.com',
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                rules: undefined,
            });

            const [, , onyxData] = getRequiredWriteCall(apiWriteSpy.mock.calls);
            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`;
            const optimisticReportUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', reportKey, Onyx.METHOD.MERGE, true);
            const successReportUpdate = getRequiredOnyxUpdate(onyxData, 'successData', reportKey, Onyx.METHOD.MERGE, true);
            const failureReportUpdate = getRequiredOnyxUpdate(onyxData, 'failureData', reportKey, Onyx.METHOD.MERGE, true);

            expect(optimisticReportUpdate).toBeDefined();
            expect(successReportUpdate).toBeDefined();
            expect(failureReportUpdate).toBeDefined();
            const optimisticPendingFields = optimisticReportUpdate.value.pendingFields;
            const successPendingFields = successReportUpdate.value.pendingFields;
            const failurePendingFields = failureReportUpdate.value.pendingFields;
            if (
                (optimisticPendingFields !== undefined && !isObject(optimisticPendingFields)) ||
                (successPendingFields !== undefined && !isObject(successPendingFields)) ||
                (failurePendingFields !== undefined && !isObject(failurePendingFields))
            ) {
                throw new Error('Expected retract pending fields to be objects.');
            }
            expect(optimisticPendingFields?.hasReportBeenRetracted).toBeUndefined();
            expect(successPendingFields?.hasReportBeenRetracted).toBeUndefined();
            expect(failurePendingFields?.hasReportBeenRetracted).toBeUndefined();
        });

        it.each([
            {outcome: 'succeeds', shouldFail: false, expectedReportID: '716146'},
            {outcome: 'fails', shouldFail: true, expectedReportID: undefined},
        ])('asks for the submit-to picker only when the retraction succeeds: $outcome', async ({shouldFail, expectedReportID}) => {
            // Requests that other tests leave in the queue would keep this one from being sent
            resetQueue();

            // Given a submitted report whose submitter chose to submit it to their employer instead
            const expenseReport: Report = {...createRandomReport(1, undefined), reportID: '716146', type: CONST.REPORT.TYPE.EXPENSE};
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            if (shouldFail) {
                mockFetch.fail?.();
            }

            // When the retraction is sent with the picker requested
            mockFetch.pause?.();
            retractReport({
                expenseReport,
                chatReport: undefined,
                policy: createRandomPolicy(1, CONST.POLICY.TYPE.SUBMIT),
                currentUserAccountID: RORY_ACCOUNT_ID,
                currentUserEmail: RORY_EMAIL,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                rules: undefined,
                shouldOpenSubmitToPicker: true,
            });
            await waitForBatchedUpdates();

            // Then nothing is requested before the server answers, since the retraction could still fail
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_SUBMIT_TO_EMPLOYER_REPORT_ID)).toBeUndefined();

            // Then the picker is requested only if the server confirmed that the report is open again
            await mockFetch.resume?.();
            await waitForBatchedUpdates();
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_SUBMIT_TO_EMPLOYER_REPORT_ID)).toBe(expectedReportID);
        });

        it('should restore the chat report iouReportID', async () => {
            // Given a chat report with no iouReportID
            const chatReport: Report = {
                ...createRandomReport(0, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                iouReportID: undefined,
            };
            const policy: OnyxEntry<Policy> = createRandomPolicy(1);

            const expenseReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            // When retracting the submitted expense report
            retractReport({
                expenseReport,
                chatReport,
                policy,
                currentUserAccountID: 1,
                currentUserEmail: 'test@example.com',
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                rules: undefined,
            });

            // Then the chat report iouReportID should be set back to the retracted expense report
            const iouReportID = await new Promise<string | undefined>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        resolve(report?.iouReportID);
                    },
                });
            });
            expect(iouReportID).toBe(expenseReport.reportID);
        });
    });

    describe('change approver formatter forwarding', () => {
        it('uses the injected formatter for the optimistic approver display name', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write optimistic data to verify formatter forwarding.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const approverAccountID = 8332403627;
            const approverLogin = '+18332403627@expensify.sms';
            const formatPhoneNumberSpy = jest.fn(formatPhoneNumber);
            const policy = createRandomPolicy(1);
            const report: Report = {
                ...createRandomReport(1, undefined),
                reportID: 'change-approver-report',
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: policy.id,
                managerID: CARLOS_ACCOUNT_ID,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            };

            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [approverAccountID]: {
                    accountID: approverAccountID,
                    login: approverLogin,
                    isOptimisticPersonalDetail: true,
                },
            });
            await waitForBatchedUpdates();

            addReportApprover({
                rules: undefined,
                report,
                newApproverEmail: approverLogin,
                newApproverAccountID: approverAccountID,
                accountID: RORY_ACCOUNT_ID,
                email: RORY_EMAIL,
                policy,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                isTrackIntentUser: false,
                formatPhoneNumber: formatPhoneNumberSpy,
            });

            const [, , onyxData] = getRequiredWriteCall(apiWriteSpy.mock.calls, 0);
            const reportActionsUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, Onyx.METHOD.MERGE, true);
            const reportAction = getRequiredReportAction(reportActionsUpdate);

            expect(formatPhoneNumberSpy).toHaveBeenCalledWith(approverLogin);
            expect(reportAction.message).toEqual([
                expect.objectContaining({
                    text: `changed the approver to ${formatPhoneNumber(approverLogin)}`,
                }),
            ]);
        });

        it('names the skipped approver and flags the action when the new approver is a reassignment', () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write optimistic data to verify the reassignment wording.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const policy = createRandomPolicy(1);
            const report: Report = {
                ...createRandomReport(1, undefined),
                reportID: 'reassign-approver-report',
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: policy.id,
                managerID: CARLOS_ACCOUNT_ID,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            };

            addReportApprover({
                report,
                newApproverEmail: RORY_EMAIL,
                newApproverAccountID: RORY_ACCOUNT_ID,
                accountID: CARLOS_ACCOUNT_ID,
                email: CARLOS_EMAIL,
                policy,
                rules: undefined,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                isTrackIntentUser: false,
                formatPhoneNumber,
                isReassignment: true,
            });

            const [, params, onyxData] = getRequiredWriteCall(apiWriteSpy.mock.calls, 0);
            expect(params).toEqual(expect.objectContaining({isReassignment: true}));

            const reportActionsUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, Onyx.METHOD.MERGE, true);
            const reportAction = getRequiredReportAction(reportActionsUpdate);

            expect(reportAction.message).toEqual([
                expect.objectContaining({
                    html: `changed the approver to <mention-user accountID="${RORY_ACCOUNT_ID}"/>, skipped <mention-user accountID="${CARLOS_ACCOUNT_ID}"/>`,
                }),
            ]);
            expect(reportAction.originalMessage).toEqual(
                expect.objectContaining({
                    isReassignment: true,
                    previousApproverID: CARLOS_ACCOUNT_ID,
                    mentionedAccountIDs: [RORY_ACCOUNT_ID, CARLOS_ACCOUNT_ID],
                }),
            );

            const reportActionsSuccessUpdate = getRequiredOnyxUpdate(onyxData, 'successData', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, Onyx.METHOD.MERGE, true);
            expect(getRequiredReportAction(reportActionsSuccessUpdate)).toEqual(
                expect.objectContaining({
                    pendingAction: null,
                    isOptimisticAction: null,
                    errors: null,
                }),
            );
        });
    });

    describe('failed approver change', () => {
        const newApproverAccountID = 4;
        const policy = createRandomPolicy(1);
        const report: Report = {
            ...createRandomReport(1, undefined),
            reportID: 'failed-approver-change-report',
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID: policy.id,
            managerID: CARLOS_ACCOUNT_ID,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };

        // Earlier tests can leave a request waiting for a response, which would hold up the ones sent here
        beforeEach(() => resetQueue());

        it.each([
            {
                name: 'bypassing the approvers',
                expectedManagerID: RORY_ACCOUNT_ID,
                changeApprover: () => assignReportToMe(report, RORY_ACCOUNT_ID, RORY_EMAIL, policy, false, false, false, formatPhoneNumber, undefined),
            },
            {
                name: 'adding an approver',
                expectedManagerID: newApproverAccountID,
                changeApprover: () =>
                    addReportApprover({
                        report,
                        newApproverEmail: 'new-approver@expensifail.com',
                        newApproverAccountID,
                        accountID: RORY_ACCOUNT_ID,
                        email: RORY_EMAIL,
                        policy,
                        rules: undefined,
                        hasViolations: false,
                        isASAPSubmitBetaEnabled: false,
                        isTrackIntentUser: false,
                        formatPhoneNumber,
                    }),
            },
        ])('restores the approver and shows an error on the action when $name fails', async ({expectedManagerID, changeApprover}) => {
            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}` as const;
            const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}` as const;

            // Given a submitted report and a server that will reject the change
            await Onyx.set(reportKey, report);
            mockFetch.pause();
            mockFetch.fail();

            // When the approver is changed, the action shows before the server answers
            changeApprover();
            await waitForBatchedUpdates();
            expect((await getOnyxValue(reportKey))?.managerID).toBe(expectedManagerID);
            expect(Object.values((await getOnyxValue(reportActionsKey)) ?? {})).toHaveLength(1);

            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the approver is restored and the action has an error, because without one it would look like the change went through
            expect((await getOnyxValue(reportKey))?.managerID).toBe(CARLOS_ACCOUNT_ID);
            const reportAction = Object.values((await getOnyxValue(reportActionsKey)) ?? {}).at(0);
            expect(Object.values(reportAction?.errors ?? {})).toEqual([translateLocal('iou.error.other')]);
        });

        it('shows the reason the server gives instead of the generic error', async () => {
            const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}` as const;
            const serverError = "You don't have permission to change the approver on this report.";

            // Given a server that rejects the change and puts the reason on the action, timestamped after the request was made
            const serverErrorKey = DateUtils.getMicroseconds() + CONST.MICROSECONDS_PER_MS * CONST.MILLISECONDS_PER_SECOND;
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            mockFetch.mockAPICommand(WRITE_COMMANDS.ASSIGN_REPORT_TO_ME, ({reportActionID}) => ({
                jsonCode: CONST.JSON_CODE.BAD_REQUEST,
                onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: reportActionsKey, value: {[reportActionID]: {errors: {[serverErrorKey]: serverError}}}}],
            }));

            // When the user bypasses the approvers
            assignReportToMe(report, RORY_ACCOUNT_ID, RORY_EMAIL, policy, false, false, false, formatPhoneNumber, undefined);
            await waitForBatchedUpdates();

            // Then the server's reason is the error shown, because it tells the user why the change failed
            const reportAction = Object.values((await getOnyxValue(reportActionsKey)) ?? {}).at(0);
            const errors: Errors = Object.fromEntries(Object.entries(reportAction?.errors ?? {}).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
            expect(Object.values(getLatestErrorMessageField({errors}))).toEqual([serverError]);
        });
    });

    describe('approveMoneyRequest Submit workspace upgrade', () => {
        const submitPolicyID = 'submit-policy-id';
        const teamPolicyID = 'team-policy-id';
        const upgradeFeatureAlias = CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvalSubmitReport.alias;

        const submitPolicy: Policy = {
            ...createRandomPolicy(Number(submitPolicyID), CONST.POLICY.TYPE.SUBMIT),
            id: submitPolicyID,
        };

        const teamPolicy: Policy = {
            ...createRandomPolicy(Number(teamPolicyID), CONST.POLICY.TYPE.TEAM),
            id: teamPolicyID,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
        };

        const createSubmittedExpenseReport = (policyID = submitPolicyID): Report => ({
            ...createRandomReport(1, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            total: 10000,
            currency: CONST.CURRENCY.USD,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            policyID,
        });

        const createApproveMoneyRequestParams = (expenseReport: Report, expenseReportPolicy: OnyxEntry<Policy>) => ({
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            personalDetailsByLogins: {},
            expenseReport,
            expenseReportTransactions: [] as Transaction[],
            expenseReportPolicy,
            rules: undefined,
            currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
            currentUserEmailParam: CARLOS_EMAIL,
            hasViolations: false,
            isTrackIntentUser: false,
            isASAPSubmitBetaEnabled: false,
            userBillingGracePeriodEnds: undefined,
            amountOwed: 0,
            ownerBillingGracePeriodEnd: undefined,
            delegateAccountID: undefined,
            ownerLogin: undefined,
            allTransactionViolations: undefined,
            isChatReportArchived: false,
        });

        beforeEach(() => {
            jest.mocked(Navigation.navigate).mockClear();
            jest.mocked(Navigation.getActiveRoute).mockReturnValue('');
        });

        it('navigates to workspace upgrade instead of approving when expenseReportPolicy is a Submit workspace', () => {
            const expenseReport = createSubmittedExpenseReport();
            const expectedRoute = ROUTES.WORKSPACE_UPGRADE.getRoute(submitPolicyID, upgradeFeatureAlias, ROUTES.REPORT_WITH_ID.getRoute(expenseReport.reportID), expenseReport.reportID);

            approveMoneyRequest(createApproveMoneyRequestParams(expenseReport, submitPolicy));

            expect(Navigation.navigate).toHaveBeenCalledTimes(1);
            expect(Navigation.navigate).toHaveBeenCalledWith(expectedRoute);
        });

        it('uses Navigation.getActiveRoute as backTo when available', () => {
            const expenseReport = createSubmittedExpenseReport();
            const activeRoute = `search?q=reportID%3A${expenseReport.reportID}`;
            jest.mocked(Navigation.getActiveRoute).mockReturnValue(activeRoute);

            const expectedRoute = ROUTES.WORKSPACE_UPGRADE.getRoute(submitPolicyID, upgradeFeatureAlias, activeRoute, expenseReport.reportID);

            approveMoneyRequest(createApproveMoneyRequestParams(expenseReport, submitPolicy));

            expect(Navigation.navigate).toHaveBeenCalledWith(expectedRoute);
        });

        it('does not navigate to workspace upgrade when expenseReportPolicy is not a Submit workspace', () => {
            const expenseReport = createSubmittedExpenseReport(teamPolicyID);

            approveMoneyRequest(createApproveMoneyRequestParams(expenseReport, teamPolicy));

            expect(Navigation.navigate).not.toHaveBeenCalled();
        });

        it('does not invoke onApproved when redirecting to workspace upgrade', () => {
            const onApproved = jest.fn();
            const expenseReport = createSubmittedExpenseReport();

            approveMoneyRequest({
                ...createApproveMoneyRequestParams(expenseReport, submitPolicy),
                onApproved,
            });

            expect(onApproved).not.toHaveBeenCalled();
        });

        it('invokes onApproved when approving on a non-Submit workspace', () => {
            const onApproved = jest.fn();
            const expenseReport = createSubmittedExpenseReport(teamPolicyID);

            approveMoneyRequest({
                ...createApproveMoneyRequestParams(expenseReport, teamPolicy),
                onApproved,
            });

            expect(onApproved).toHaveBeenCalledTimes(1);
        });

        it.each([true, false])('records explicit approval completion (API success: %s)', async (isSuccessful) => {
            // Given approval feedback has an identity independent of pendingExpenseAction
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Capture the request's outcome updates without sending a request.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const expenseReport = createSubmittedExpenseReport(teamPolicyID);
            const onApproved = jest.fn();
            approveMoneyRequest({...createApproveMoneyRequestParams(expenseReport, teamPolicy), onApproved});
            const [, parameters] = getRequiredWriteCall(apiWriteSpy.mock.calls);
            const attemptID = String(parameters.approvedReportActionID);
            const requestData = apiWriteSpy.mock.calls.at(-1)?.[2];
            const metadataKey = `${ONYXKEYS.COLLECTION.REPORT_METADATA}${expenseReport.reportID}` as const;
            await Onyx.update(requestData?.optimisticData ?? []);
            expect((await getOnyxValue(metadataKey))?.actionFeedback?.[attemptID]?.isSettled).toBe(false);
            expect(onApproved).toHaveBeenCalledWith({reportActionID: attemptID, requiresServerValidation: false});

            // When success data or only finally data is applied (ADMIN_REQUIRED skips failureData)
            if (isSuccessful) {
                await Onyx.update(requestData?.successData ?? []);
            }
            await Onyx.update(requestData?.finallyData ?? []);

            // Then completion cannot mistake a cleared pending action for success
            expect((await getOnyxValue(metadataKey))?.actionFeedback?.[attemptID]).toEqual({isSettled: true, isSuccessful});
        });

        it('settles approval feedback when the queue gives up and applies only failure data', async () => {
            // Given a pending approval outcome
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Capture the request's outcome updates without sending a request.
            const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
            const expenseReport = createSubmittedExpenseReport(teamPolicyID);
            approveMoneyRequest(createApproveMoneyRequestParams(expenseReport, teamPolicy));
            const [, parameters] = getRequiredWriteCall(apiWriteSpy.mock.calls);
            const attemptID = String(parameters.approvedReportActionID);
            const requestData = apiWriteSpy.mock.calls.at(-1)?.[2];
            const metadataKey = `${ONYXKEYS.COLLECTION.REPORT_METADATA}${expenseReport.reportID}` as const;
            await Onyx.update(requestData?.optimisticData ?? []);

            // When the sequential queue abandons the request, which skips finallyData
            await Onyx.update(requestData?.failureData ?? []);

            // Then the header stops waiting for validation and treats the attempt as failed
            expect((await getOnyxValue(metadataKey))?.actionFeedback?.[attemptID]).toEqual({isSettled: true, isSuccessful: false});
        });
    });

    describe('approveMoneyRequest with take control', () => {
        const adminAccountID = 1;
        const managerAccountID = 2;
        const employeeAccountID = 3;
        const seniorManagerAccountID = 4;
        const adminEmail = 'admin@test.com';
        const managerEmail = 'manager@test.com';
        const employeeEmail = 'employee@test.com';
        const seniorManagerEmail = 'seniormanager@test.com';
        const personalDetailsByLogins = {
            [adminEmail]: {accountID: adminAccountID, login: adminEmail},
            [managerEmail]: {accountID: managerAccountID, login: managerEmail},
            [employeeEmail]: {accountID: employeeAccountID, login: employeeEmail},
            [seniorManagerEmail]: {accountID: seniorManagerAccountID, login: seniorManagerEmail},
        };

        let expenseReport: Report;
        let policy: Policy;

        beforeEach(async () => {
            await Onyx.clear();

            // Set up personal details
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [adminAccountID]: {
                    accountID: adminAccountID,
                    login: adminEmail,
                    displayName: 'Admin User',
                },
                [seniorManagerAccountID]: {
                    accountID: seniorManagerAccountID,
                    login: seniorManagerEmail,
                    displayName: 'Senior Manager User',
                },
                [managerAccountID]: {
                    accountID: managerAccountID,
                    login: managerEmail,
                    displayName: 'Manager User',
                },
                [employeeAccountID]: {
                    accountID: employeeAccountID,
                    login: employeeEmail,
                    displayName: 'Employee User',
                },
            });

            // Set up session as admin (who will approve)
            await Onyx.set(ONYXKEYS.SESSION, {
                email: adminEmail,
                accountID: adminAccountID,
            });

            // Create policy with approval hierarchy
            policy = {
                id: '1',
                name: 'Test Policy',
                role: CONST.POLICY.ROLE.ADMIN,
                owner: adminEmail,
                ownerAccountID: adminAccountID,
                outputCurrency: CONST.CURRENCY.USD,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                employeeList: {
                    [employeeEmail]: {
                        email: employeeEmail,
                        role: CONST.POLICY.ROLE.USER,
                        submitsTo: managerEmail,
                    },
                    [managerEmail]: {
                        email: managerEmail,
                        role: CONST.POLICY.ROLE.USER,
                        forwardsTo: seniorManagerEmail,
                    },
                    [seniorManagerEmail]: {
                        email: seniorManagerEmail,
                        role: CONST.POLICY.ROLE.USER,
                        forwardsTo: adminEmail,
                    },
                    [adminEmail]: {
                        email: adminEmail,
                        role: CONST.POLICY.ROLE.ADMIN,
                        forwardsTo: '',
                    },
                },
            };

            // Create expense report
            expenseReport = {
                reportID: '123',
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: employeeAccountID,
                managerID: managerAccountID,
                policyID: policy.id,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                total: 1000,
                currency: 'USD',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
        });

        afterEach(async () => {
            await Onyx.clear();
        });

        it('should set report to approved when admin takes control and approves', async () => {
            // Admin takes control
            const takeControlAction = {
                reportActionID: 'takeControl1',
                actionName: CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL,
                actorAccountID: adminAccountID,
                created: '2023-01-01T10:00:00.000Z',
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, {
                [takeControlAction.reportActionID]: takeControlAction,
            });

            // Admin approves the report
            approveMoneyRequest({
                personalDetailsByLogins,
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                expenseReport,
                expenseReportTransactions: [],
                expenseReportPolicy: policy,
                currentUserAccountIDParam: adminAccountID,
                currentUserEmailParam: adminEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                allTransactionViolations: undefined,
                ownerLogin: undefined,
                isChatReportArchived: false,
            });
            await waitForBatchedUpdates();

            // Should be approved since admin took control and is the last approver
            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(updatedReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.APPROVED);
            expect(updatedReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.APPROVED);
        });

        it('should invalidate take control when report is resubmitted after take control', async () => {
            // Admin takes control first
            const takeControlAction = {
                reportActionID: 'takeControl3',
                actionName: CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL,
                actorAccountID: adminAccountID,
                created: '2023-01-01T10:00:00.000Z',
            };

            // Employee resubmits after take control (invalidates it)
            const submittedAction = {
                reportActionID: 'submitted1',
                actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                actorAccountID: employeeAccountID,
                created: '2023-01-01T11:00:00.000Z', // After take control
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, {
                [takeControlAction.reportActionID]: takeControlAction,
                [submittedAction.reportActionID]: submittedAction,
            });

            // Set session as manager (normal approver)
            await Onyx.set(ONYXKEYS.SESSION, {
                email: managerEmail,
                accountID: managerAccountID,
            });

            // Manager approves the report
            approveMoneyRequest({
                personalDetailsByLogins,
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                expenseReport,
                expenseReportTransactions: [],
                expenseReportPolicy: policy,
                currentUserAccountIDParam: managerAccountID,
                currentUserEmailParam: managerEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                allTransactionViolations: undefined,
                ownerLogin: undefined,
                isChatReportArchived: false,
            });
            await waitForBatchedUpdates();

            // Should be submitted to senior manager (normal flow) since take control was invalidated
            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(updatedReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.SUBMITTED);
            expect(updatedReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.SUBMITTED);

            // Get the report
            const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);

            // The next step should be defined
            expect(report?.nextStep).toBeDefined();

            // Since take control was invalidated by resubmission, the normal approval chain applies
            // The next step should indicate waiting for the senior manager to approve
            expect(report?.nextStep).toEqual({
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE,
                icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                actorAccountID: seniorManagerAccountID,
            });
        });

        it('should show no further action in optimistic next step message when admin takes control and approves on a manual reimbursement policy', async () => {
            // Given an admin who took control of a report on a workspace that reimburses outside Expensify (Indirect)
            const takeControlAction = {
                reportActionID: 'takeControl2',
                actionName: CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL,
                actorAccountID: adminAccountID,
                created: '2023-01-01T10:00:00.000Z',
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, {
                [takeControlAction.reportActionID]: takeControlAction,
            });

            // When the admin approves the report
            approveMoneyRequest({
                personalDetailsByLogins,
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                expenseReport,
                expenseReportTransactions: [],
                expenseReportPolicy: policy,
                currentUserAccountIDParam: adminAccountID,
                currentUserEmailParam: adminEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                allTransactionViolations: undefined,
                ownerLogin: undefined,
                isChatReportArchived: false,
            });
            await waitForBatchedUpdates();

            // Then the optimistic next step matches the server, which returns no further action because payment happens outside Expensify
            const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(report?.nextStep).toEqual({
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION,
                icon: CONST.NEXT_STEP.ICONS.CHECKMARK,
            });
        });

        it('should mention an admin to pay expenses in optimistic next step message when admin takes control and approves', async () => {
            // Given a workspace that reimburses through Expensify (Direct)
            const directPolicy = {...policy, reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${directPolicy.id}`, directPolicy);

            // Admin takes control
            const takeControlAction = {
                reportActionID: 'takeControl2',
                actionName: CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL,
                actorAccountID: adminAccountID,
                created: '2023-01-01T10:00:00.000Z',
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, {
                [takeControlAction.reportActionID]: takeControlAction,
            });

            // Admin approves the report
            const expenseReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
            approveMoneyRequest({
                expenseReportTransactions,
                personalDetailsByLogins,
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                expenseReport,
                expenseReportPolicy: directPolicy,
                currentUserAccountIDParam: adminAccountID,
                currentUserEmailParam: adminEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                allTransactionViolations: undefined,
                ownerLogin: undefined,
                isChatReportArchived: false,
            });
            await waitForBatchedUpdates();

            // Get the report
            const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);

            // The next step should be defined
            expect(report?.nextStep).toBeDefined();

            // Since the report is fully approved when admin takes control and approves,
            // the next step should be about payment, naming the policy owner as the fallback reimburser
            expect(report?.nextStep).toEqual({
                messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY,
                icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                actorAccountID: adminAccountID,
            });
        });
    });

    describe('approveMoneyRequest with normal approval chain', () => {
        const adminAccountID = 1;
        const managerAccountID = 2;
        const employeeAccountID = 3;
        const adminEmail = 'admin@test.com';
        const managerEmail = 'manager@test.com';
        const employeeEmail = 'employee@test.com';
        const personalDetailsByLogins = {
            [adminEmail]: {accountID: adminAccountID, login: adminEmail},
            [managerEmail]: {accountID: managerAccountID, login: managerEmail},
            [employeeEmail]: {accountID: employeeAccountID, login: employeeEmail},
        };

        let expenseReport: Report;
        let policy: Policy;

        beforeEach(async () => {
            await Onyx.clear();

            // Set up personal details
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [adminAccountID]: {
                    accountID: adminAccountID,
                    login: adminEmail,
                    displayName: 'Admin User',
                },
                [managerAccountID]: {
                    accountID: managerAccountID,
                    login: managerEmail,
                    displayName: 'Manager User',
                },
                [employeeAccountID]: {
                    accountID: employeeAccountID,
                    login: employeeEmail,
                    displayName: 'Employee User',
                },
            });

            // Create policy with approval hierarchy
            policy = {
                id: '1',
                name: 'Test Policy',
                role: CONST.POLICY.ROLE.ADMIN,
                owner: adminEmail,
                outputCurrency: CONST.CURRENCY.USD,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [employeeEmail]: {
                        email: employeeEmail,
                        role: CONST.POLICY.ROLE.USER,
                        submitsTo: managerEmail,
                    },
                    [managerEmail]: {
                        email: managerEmail,
                        role: CONST.POLICY.ROLE.USER,
                        submitsTo: adminEmail,
                        forwardsTo: adminEmail,
                    },
                    [adminEmail]: {
                        email: adminEmail,
                        role: CONST.POLICY.ROLE.ADMIN,
                        submitsTo: '',
                        forwardsTo: '',
                    },
                },
            };

            // Create expense report
            expenseReport = {
                reportID: '123',
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: employeeAccountID,
                managerID: managerAccountID,
                policyID: policy.id,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                total: 1000,
                currency: 'USD',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
        });

        afterEach(async () => {
            await Onyx.clear();
        });

        it('should follow normal approval chain when manager approves without take control', async () => {
            // Set session as manager (first approver in the chain)
            await Onyx.set(ONYXKEYS.SESSION, {
                email: managerEmail,
                accountID: managerAccountID,
            });

            // Manager approves the report (no take control actions)
            approveMoneyRequest({
                personalDetailsByLogins,
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                expenseReport,
                expenseReportTransactions: [],
                expenseReportPolicy: policy,
                currentUserAccountIDParam: managerAccountID,
                currentUserEmailParam: managerEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                allTransactionViolations: undefined,
                ownerLogin: undefined,
                isChatReportArchived: false,
            });
            await waitForBatchedUpdates();

            // Should be submitted to admin (next in approval chain) since manager is not the final approver
            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(updatedReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.SUBMITTED);
            expect(updatedReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.SUBMITTED);
            expect(updatedReport?.managerID).toBe(adminAccountID); // Should be forwarded to admin
        });

        it('should handle multi-step approval chain correctly', async () => {
            // First, manager approves
            await Onyx.set(ONYXKEYS.SESSION, {
                email: managerEmail,
                accountID: managerAccountID,
            });

            approveMoneyRequest({
                personalDetailsByLogins,
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                expenseReport,
                expenseReportTransactions: [],
                expenseReportPolicy: policy,
                currentUserAccountIDParam: managerAccountID,
                currentUserEmailParam: managerEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                allTransactionViolations: undefined,
                ownerLogin: undefined,
                isChatReportArchived: false,
            });
            await waitForBatchedUpdates();

            // Should be submitted to admin
            let updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(updatedReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.SUBMITTED);
            expect(updatedReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.SUBMITTED);
            expect(updatedReport?.managerID).toBe(adminAccountID);

            // Then, admin approves
            await Onyx.set(ONYXKEYS.SESSION, {
                email: adminEmail,
                accountID: adminAccountID,
            });

            approveMoneyRequest({
                personalDetailsByLogins,
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                expenseReport: updatedReport,
                expenseReportTransactions: [],
                expenseReportPolicy: policy,
                currentUserAccountIDParam: adminAccountID,
                currentUserEmailParam: adminEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                allTransactionViolations: undefined,
                ownerLogin: undefined,
                isChatReportArchived: false,
            });
            await waitForBatchedUpdates();

            // Should be fully approved
            updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(updatedReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.APPROVED);
            expect(updatedReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.APPROVED);
        });

        it('should fully approve report when single approver approves', async () => {
            // Create a policy with only one approver in the chain
            const singleApproverPolicy: Policy = {
                ...policy,
                employeeList: {
                    [employeeEmail]: {
                        email: employeeEmail,
                        role: CONST.POLICY.ROLE.USER,
                        submitsTo: managerEmail,
                    },
                    [managerEmail]: {
                        email: managerEmail,
                        role: CONST.POLICY.ROLE.ADMIN,
                        submitsTo: '',
                        forwardsTo: '',
                    },
                },
            };

            // Create expense report with manager as the only approver
            const singleApproverReport: Report = {
                ...expenseReport,
                reportID: '456',
                managerID: managerAccountID,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${singleApproverPolicy.id}`, singleApproverPolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${singleApproverReport.reportID}`, singleApproverReport);

            // Set session as the single approver (manager)
            await Onyx.set(ONYXKEYS.SESSION, {
                email: managerEmail,
                accountID: managerAccountID,
            });

            // Manager approves the report
            approveMoneyRequest({
                personalDetailsByLogins,
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                expenseReport: singleApproverReport,
                expenseReportTransactions: [],
                expenseReportPolicy: singleApproverPolicy,
                currentUserAccountIDParam: managerAccountID,
                currentUserEmailParam: managerEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                allTransactionViolations: undefined,
                ownerLogin: undefined,
                isChatReportArchived: false,
            });
            await waitForBatchedUpdates();

            // Should be fully approved since manager is the final approver in the chain
            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${singleApproverReport.reportID}`);
            expect(updatedReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.APPROVED);
            expect(updatedReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.APPROVED);
        });

        it('uses the expense report policy (not the activePolicy) to determine if it is a DEW approval', () => {
            const activeDEWPolicy: Policy = {
                ...policy,
                id: '2',
                approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
            };
            const normalReport: Report = {
                ...expenseReport,
                reportID: '789',
                managerID: managerAccountID,
            };
            const transaction = {
                ...createRandomTransaction(1),
                reportID: normalReport.reportID,
            };
            const policyCollectionDataSet: CollectionDataSet<typeof ONYXKEYS.COLLECTION.POLICY> = {
                [`${ONYXKEYS.COLLECTION.POLICY}${activeDEWPolicy.id}`]: activeDEWPolicy,
            };
            const reportCollectionDataSet: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}${normalReport.reportID}`]: normalReport,
            };
            const transactionCollectionDataSet: TransactionCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
            };

            return Onyx.multiSet({
                [ONYXKEYS.SESSION]: {
                    email: managerEmail,
                    accountID: managerAccountID,
                },
                [ONYXKEYS.NVP_ACTIVE_POLICY_ID]: activeDEWPolicy.id,
                ...policyCollectionDataSet,
                ...reportCollectionDataSet,
                ...transactionCollectionDataSet,
            })
                .then(() => {
                    approveMoneyRequest({
                        personalDetailsByLogins,
                        rules: undefined,
                        getCurrencyDecimals: getCurrencyDecimalsLocal,
                        expenseReport: normalReport,
                        expenseReportTransactions: [transaction],
                        expenseReportPolicy: policy,
                        currentUserAccountIDParam: managerAccountID,
                        currentUserEmailParam: managerEmail,
                        hasViolations: false,
                        isASAPSubmitBetaEnabled: false,
                        userBillingGracePeriodEnds: undefined,
                        amountOwed: 0,
                        ownerBillingGracePeriodEnd: undefined,
                        delegateAccountID: undefined,
                        isTrackIntentUser: false,
                        allTransactionViolations: undefined,
                        ownerLogin: undefined,
                        isChatReportArchived: false,
                    });
                    return waitForBatchedUpdates();
                })
                .then(() => getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${normalReport.reportID}`))
                .then((updatedReport) => {
                    expect(updatedReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.SUBMITTED);
                    expect(updatedReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.SUBMITTED);
                    expect(updatedReport?.managerID).toBe(adminAccountID);

                    const previewAction = getReportPreviewAction({
                        isReportArchived: false,
                        currentUserAccountID: managerAccountID,
                        currentUserLogin: managerEmail,
                        report: updatedReport,
                        policy,
                        transactions: [transaction],
                        bankAccountList: {},
                        reportMetadata: undefined,
                        ownerLogin: employeeEmail,
                        rules: undefined,
                    });
                    expect(previewAction).not.toBe(CONST.REPORT.REPORT_PREVIEW_ACTIONS.APPROVE);
                });
        });

        it.each([
            {
                description: "keeps the server's when-paid export timing on final approval",
                autoExportMessageKey: CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.REIMBURSABLE_EXPORTS_WHEN_PAID,
                expectedAutoExport: {messageKey: CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.REIMBURSABLE_EXPORTS_WHEN_PAID},
            },
            {
                description: "clears the server's after-final-approval export timing on final approval",
                autoExportMessageKey: CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.EXPORTS_AFTER_FINAL_APPROVAL,
                expectedAutoExport: undefined,
            },
        ])('$description', async ({autoExportMessageKey, expectedAutoExport}) => {
            // Given a report waiting for its final approver, whose next step from the server includes an export timing
            const reportWithAutoExport: Report = {
                ...expenseReport,
                managerID: adminAccountID,
                nextStep: {
                    messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE,
                    icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                    actorAccountID: adminAccountID,
                    autoExport: {messageKey: autoExportMessageKey},
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportWithAutoExport.reportID}`, reportWithAutoExport);
            await Onyx.set(ONYXKEYS.SESSION, {
                email: adminEmail,
                accountID: adminAccountID,
            });

            // When the admin approves it
            const expenseReportTransactions = await getReportTransactionsFromOnyx(reportWithAutoExport.reportID);
            approveMoneyRequest({
                expenseReportTransactions,
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                personalDetailsByLogins: {},
                expenseReport: reportWithAutoExport,
                expenseReportPolicy: policy,
                currentUserAccountIDParam: adminAccountID,
                currentUserEmailParam: adminEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                allTransactionViolations: undefined,
                ownerLogin: undefined,
                isChatReportArchived: false,
            });
            await waitForBatchedUpdates();

            // Then the optimistic merge keeps the timing while reimbursable spend waits for payment, and clears it otherwise
            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportWithAutoExport.reportID}`);
            expect(updatedReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.APPROVED);
            expect(updatedReport?.nextStep?.autoExport).toEqual(expectedAutoExport);
        });

        it.each([
            {approvedAccountIDs: [], expectedStateNum: CONST.REPORT.STATE_NUM.SUBMITTED, expectedManagerID: managerAccountID},
            {approvedAccountIDs: [managerAccountID], expectedStateNum: CONST.REPORT.STATE_NUM.APPROVED, expectedManagerID: adminAccountID},
        ])('should predict the approval from who Auth says is done with the report: $approvedAccountIDs', async ({approvedAccountIDs, expectedStateNum, expectedManagerID}) => {
            // Given the admin, last in the chain, holds the report, while Auth says whether the manager ahead of them
            // has approved it. A manager who hasn't approved yet can be ahead of the admin when a category rule adds
            // them after the report reached the admin.
            const reportHeldByAdmin: Report = {...expenseReport, managerID: adminAccountID, approvedAccountIDs};
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportHeldByAdmin.reportID}`, reportHeldByAdmin);
            await Onyx.set(ONYXKEYS.SESSION, {email: adminEmail, accountID: adminAccountID});

            // When the admin approves it
            approveMoneyRequest({
                personalDetailsByLogins,
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                expenseReport: reportHeldByAdmin,
                expenseReportTransactions: [],
                expenseReportPolicy: policy,
                currentUserAccountIDParam: adminAccountID,
                currentUserEmailParam: adminEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                allTransactionViolations: undefined,
                ownerLogin: undefined,
                isChatReportArchived: false,
            });
            await waitForBatchedUpdates();

            // Then the report goes on to the manager while they still have to approve it, so the admin isn't offered
            // Pay on a report that isn't fully approved, and it's approved once the manager is done with it
            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportHeldByAdmin.reportID}`);
            expect(updatedReport?.stateNum).toBe(expectedStateNum);
            expect(updatedReport?.managerID).toBe(expectedManagerID);
        });
    });

    describe('approveMoneyRequest partially', () => {
        const adminAccountID = 1;
        const employeeAccountID = 3;
        const adminEmail = 'admin@test.com';
        const employeeEmail = 'employee@test.com';

        let expenseReport: Report;
        let policy: Policy;
        let chatReport: Report;
        beforeEach(async () => {
            await Onyx.clear();

            // Set up personal details
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [adminAccountID]: {
                    accountID: adminAccountID,
                    login: adminEmail,
                    displayName: 'Admin User',
                },
                [employeeAccountID]: {
                    accountID: employeeAccountID,
                    login: employeeEmail,
                    displayName: 'Employee User',
                },
            });

            // Create policy with approval required
            policy = {
                id: '1',
                name: 'Test Policy',
                role: CONST.POLICY.ROLE.ADMIN,
                owner: adminEmail,
                outputCurrency: CONST.CURRENCY.USD,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [employeeEmail]: {
                        email: employeeEmail,
                        role: CONST.POLICY.ROLE.USER,
                        submitsTo: adminEmail,
                    },
                    [adminEmail]: {
                        email: adminEmail,
                        role: CONST.POLICY.ROLE.ADMIN,
                        submitsTo: '',
                        forwardsTo: '',
                    },
                },
            };

            // Create expense report
            expenseReport = {
                reportID: '123',
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: employeeAccountID,
                managerID: adminAccountID,
                policyID: policy.id,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                total: 1000,
                currency: 'USD',
                parentReportID: '456',
                chatReportID: '456',
            };

            chatReport = {
                reportID: '456',
                isOwnPolicyExpenseChat: true,
                ownerAccountID: employeeAccountID,
                iouReportID: expenseReport.reportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
        });

        afterEach(async () => {
            await Onyx.clear();
        });

        const getNewExpenseReport = async () => {
            const allReports = await getOnyxValue(ONYXKEYS.COLLECTION.REPORT);
            return Object.values(allReports ?? {}).find((report) => report?.chatReportID === expenseReport.chatReportID && report?.reportID !== expenseReport.reportID);
        };

        it('the new expense report should be an outstanding report when approving partially', async () => {
            // Given a submitted expense report on a workspace that requires approval
            await Onyx.set(ONYXKEYS.SESSION, {
                email: adminEmail,
                accountID: adminAccountID,
            });

            // When only part of the report is approved, which moves the rest to a new report
            approveMoneyRequest({
                personalDetailsByLogins: {},
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                expenseReport,
                expenseReportTransactions: [],
                expenseReportPolicy: policy,
                currentUserAccountIDParam: adminAccountID,
                currentUserEmailParam: adminEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                full: false,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                allTransactionViolations: undefined,
                ownerLogin: undefined,
                isChatReportArchived: false,
            });
            await waitForBatchedUpdates();

            // Then the new report is outstanding, because it still has to be approved
            const newExpenseReport = await getNewExpenseReport();
            expect(newExpenseReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.SUBMITTED);
            expect(newExpenseReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.SUBMITTED);
        });

        it('keeps only the unheld total on the approved report when the policy chat is not loaded', async () => {
            // Given a vacation delegate approving a report whose policy expense chat was never opened, with one expense on hold
            await Onyx.set(ONYXKEYS.SESSION, {
                email: adminEmail,
                accountID: adminAccountID,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, null);
            const expenseReportWithHeldAmount: Report = {
                ...expenseReport,
                total: -1000,
                nonReimbursableTotal: 0,
                unheldTotal: -600,
                unheldNonReimbursableTotal: 0,
                reimbursableTotal: -1000,
                unheldReimbursableTotal: -600,
            };
            const heldTransaction = {
                ...buildOptimisticTransaction({
                    transactionParams: {amount: -400, currency: 'USD', reportID: expenseReport.reportID},
                }),
            };
            heldTransaction.comment = {...heldTransaction.comment, hold: 'Waiting on a receipt'};
            const heldAction = buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: heldTransaction.amount,
                currency: 'USD',
                comment: '',
                participants: [],
                transactionID: heldTransaction.transactionID,
                iouReportID: expenseReport.reportID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            const reportCollection: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`]: expenseReportWithHeldAmount,
            };
            const transactionCollection: TransactionCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${heldTransaction.transactionID}`]: heldTransaction,
            };
            const actionCollection: ReportActionsCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`]: {
                    [heldAction.reportActionID]: heldAction,
                },
            };
            await Onyx.multiSet({...reportCollection, ...transactionCollection, ...actionCollection});
            await waitForBatchedUpdates();

            // When only the unheld expenses are approved
            const expenseReportTransactions = await getReportTransactionsFromOnyx(expenseReportWithHeldAmount.reportID);
            approveMoneyRequest({
                expenseReportTransactions,
                personalDetailsByLogins: {},
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                expenseReport: expenseReportWithHeldAmount,
                expenseReportPolicy: policy,
                currentUserAccountIDParam: adminAccountID,
                currentUserEmailParam: adminEmail,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                full: false,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                allTransactionViolations: undefined,
                ownerLogin: undefined,
                isChatReportArchived: false,
            });
            await waitForBatchedUpdates();

            // Then the report the approver returns to shows only the unheld total, and the held amount lives on its own expense report
            const approvedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(approvedReport?.total).toBe(-600);
            expect(approvedReport?.reimbursableTotal).toBe(-600);

            const heldReport = await getNewExpenseReport();
            expect(heldReport?.type).toBe(CONST.REPORT.TYPE.EXPENSE);
            expect(heldReport?.total).toBe(-400);
            expect(heldReport?.chatReportID).toBe(expenseReport.chatReportID);
        });
    });

    describe('approveMoneyRequest transaction violations', () => {
        const CURRENT_USER_ACCOUNT_ID = CARLOS_ACCOUNT_ID;
        const CURRENT_USER_EMAIL = CARLOS_EMAIL;

        const duplicatedViolation: TransactionViolation = {
            name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
            type: CONST.VIOLATION_TYPES.WARNING,
        };
        const missingCategoryViolation: TransactionViolation = {
            name: CONST.VIOLATIONS.MISSING_CATEGORY,
            type: CONST.VIOLATION_TYPES.VIOLATION,
        };
        const autoRejectedViolation: TransactionViolation = {
            name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE,
            type: CONST.VIOLATION_TYPES.VIOLATION,
        };

        // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Type-only reference to API.write for the spy below, not an API call.
        let writeSpy: jest.SpiedFunction<typeof API.write>;

        beforeEach(() => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls to verify optimistic/failure data.
            writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());
        });

        const getOnyxDataArg = () => getRequiredWriteCall(writeSpy.mock.calls, 0)[2];

        const findOnyxUpdate = (dataType: 'optimisticData' | 'failureData', key: string) =>
            getRequiredOnyxUpdates(getOnyxDataArg(), dataType).find((update) => isObject(update) && update.key === key);

        /**
         * Builds a policy expense chat holding two sibling expense reports:
         * - `approvedReport` is the SUBMITTED report the current user approves. Its only transaction is the one a
         *   duplicate violation can be attached to, so the tests can check the duplicate cleanup purely through the
         *   violations argument. The chat has no preview action for it, so it never affects the chat's outstanding flag.
         * - `outstandingReport` is an OPEN sibling the current user still has to submit, which is what keeps the chat's
         *   `hasOutstandingChildRequest` true. An auto-rejected violation on its transaction flips that flag.
         */
        async function setUpChatWithApprovedAndOutstandingReports() {
            const policy: Policy = {
                ...createRandomPolicy(6),
                role: CONST.POLICY.ROLE.ADMIN,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                areRulesEnabled: true,
                preventSelfApproval: false,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
                harvesting: {
                    enabled: false,
                },
            };
            const chatReport: Report = {
                ...createRandomReport(11, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                policyID: policy.id,
                hasOutstandingChildRequest: true,
                isOwnPolicyExpenseChat: true,
            };
            const approvedReport: Report = {
                ...createRandomReport(5, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                managerID: CURRENT_USER_ACCOUNT_ID,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                policyID: policy.id,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                chatReportID: chatReport.reportID,
                parentReportID: chatReport.reportID,
                total: -100,
                nonReimbursableTotal: 0,
                currency: CONST.CURRENCY.USD,
            };
            const outstandingReport: Report = {
                ...createRandomReport(6, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                managerID: CURRENT_USER_ACCOUNT_ID,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                policyID: policy.id,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                chatReportID: chatReport.reportID,
                parentReportID: chatReport.reportID,
            };
            const outstandingReportPreview: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                // eslint-disable-next-line @typescript-eslint/no-deprecated -- hasOutstandingChildRequest reads linkedReportID from the stored preview action.
                originalMessage: {
                    linkedReportID: outstandingReport.reportID,
                },
            };
            const approvedTransaction: Transaction = {
                ...createRandomTransaction(21),
                reportID: approvedReport.reportID,
            };
            const outstandingTransaction: Transaction = {
                ...createRandomTransaction(22),
                reportID: outstandingReport.reportID,
            };

            await Onyx.merge(ONYXKEYS.SESSION, {
                accountID: CURRENT_USER_ACCOUNT_ID,
                email: CURRENT_USER_EMAIL,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`, {
                [outstandingReportPreview.reportActionID]: outstandingReportPreview,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${approvedReport.reportID}`, approvedReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${outstandingReport.reportID}`, outstandingReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${approvedTransaction.transactionID}`, approvedTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${outstandingTransaction.transactionID}`, outstandingTransaction);
            await waitForBatchedUpdates();

            return {policy, chatReport, approvedReport, approvedTransaction, outstandingTransaction};
        }

        async function approve(approvedReport: Report, policy: Policy, allTransactionViolations: OnyxCollection<TransactionViolations>, transactionsFromCaller?: Transaction[]) {
            const expenseReportTransactions = transactionsFromCaller ?? (await getReportTransactionsFromOnyx(approvedReport.reportID));
            approveMoneyRequest({
                expenseReportTransactions,
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                personalDetailsByLogins: {},
                expenseReport: approvedReport,
                expenseReportPolicy: policy,
                currentUserAccountIDParam: CURRENT_USER_ACCOUNT_ID,
                currentUserEmailParam: CURRENT_USER_EMAIL,
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                ownerLogin: CURRENT_USER_EMAIL,
                full: true,
                shouldPlaySuccessSound: false,
                allTransactionViolations,
                isChatReportArchived: false,
            });
        }

        it('removes the duplicate violation from the passed violations and restores them on failure', async () => {
            // Given an approved report whose only transaction is flagged as a duplicate, per the violations passed in
            const {policy, approvedReport, approvedTransaction} = await setUpChatWithApprovedAndOutstandingReports();
            const violationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${approvedTransaction.transactionID}`;

            // When the report is approved with those violations
            await approve(approvedReport, policy, {[violationsKey]: [duplicatedViolation, missingCategoryViolation]});

            // Then approving dismisses the duplicate optimistically while keeping the other violations
            const optimisticViolations = getRequiredOnyxUpdate(getOnyxDataArg(), 'optimisticData', violationsKey, Onyx.METHOD.MERGE);
            expect(optimisticViolations.value).toEqual([missingCategoryViolation]);

            // And a failed approval puts back the violations exactly as they were passed in
            const failureViolations = getRequiredOnyxUpdate(getOnyxDataArg(), 'failureData', violationsKey, Onyx.METHOD.MERGE);
            expect(failureViolations.value).toEqual([duplicatedViolation, missingCategoryViolation]);
        });

        it('reads the duplicate violation from the passed argument and not from the global Onyx collection', async () => {
            // Given Onyx holds a duplicate violation for the approved report's transaction
            const {policy, approvedReport, approvedTransaction} = await setUpChatWithApprovedAndOutstandingReports();
            const violationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${approvedTransaction.transactionID}` as const;
            await Onyx.merge(violationsKey, [duplicatedViolation]);
            await waitForBatchedUpdates();

            // When the report is approved while an empty violations collection is passed in
            await approve(approvedReport, policy, {});

            // Then no duplicate cleanup is queued, proving the global collection is ignored
            expect(findOnyxUpdate('optimisticData', violationsKey)).toBeUndefined();
            expect(findOnyxUpdate('failureData', violationsKey)).toBeUndefined();
        });

        it('keeps the chat flagged as outstanding when the passed violations leave a sibling report actionable', async () => {
            // Given a chat that still holds an OPEN sibling report the current user has to submit
            const {policy, chatReport, approvedReport} = await setUpChatWithApprovedAndOutstandingReports();

            // When the report is approved with no violations
            await approve(approvedReport, policy, {});

            // Then the chat keeps its outstanding flag because the sibling report is still awaiting the user
            const optimisticChatReport = getRequiredOnyxUpdate(getOnyxDataArg(), 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, Onyx.METHOD.MERGE, true).value;
            expect(optimisticChatReport).toMatchObject({hasOutstandingChildRequest: true});
        });

        it('clears the chat outstanding flag when the passed violations auto-reject every sibling transaction', async () => {
            // Given the sibling report's only transaction is auto-rejected, per the violations passed in
            const {policy, chatReport, approvedReport, outstandingTransaction} = await setUpChatWithApprovedAndOutstandingReports();

            // When the report is approved with those violations
            await approve(approvedReport, policy, {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${outstandingTransaction.transactionID}`]: [autoRejectedViolation]});

            // Then nothing is left for the user to act on, so the chat's outstanding flag is cleared
            const optimisticChatReport = getRequiredOnyxUpdate(getOnyxDataArg(), 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, Onyx.METHOD.MERGE, true).value;
            expect(optimisticChatReport).toMatchObject({hasOutstandingChildRequest: false});
        });

        it('clears the hold on the held expenses from the passed transactions when approving everything', async () => {
            // Given the caller's copy of the report's only expense is on hold, while the copy in Onyx is not
            const {policy, approvedReport, approvedTransaction} = await setUpChatWithApprovedAndOutstandingReports();
            const heldTransaction: Transaction = {...approvedTransaction, comment: {...approvedTransaction.comment, hold: '1'}};
            const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${approvedTransaction.transactionID}`;

            // When the whole report is approved with the caller's transactions
            await approve(approvedReport, policy, {}, [heldTransaction]);

            // Then the hold is cleared optimistically and put back on failure, so the held expenses come from the caller and not from Onyx
            expect(getRequiredOnyxUpdate(getOnyxDataArg(), 'optimisticData', transactionKey, Onyx.METHOD.MERGE).value).toEqual({comment: {hold: ''}});
            expect(getRequiredOnyxUpdate(getOnyxDataArg(), 'failureData', transactionKey, Onyx.METHOD.MERGE).value).toEqual({comment: {hold: '1'}});
        });

        it('treats an undefined violations argument as no violations', async () => {
            // Given Onyx holds an auto-rejected violation for the sibling transaction
            const {policy, chatReport, approvedReport, outstandingTransaction} = await setUpChatWithApprovedAndOutstandingReports();
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${outstandingTransaction.transactionID}`, [autoRejectedViolation]);
            await waitForBatchedUpdates();

            // When the caller has no violations loaded yet and passes undefined
            await approve(approvedReport, policy, undefined);

            // Then it behaves like an empty collection rather than falling back to Onyx
            const optimisticChatReport = getRequiredOnyxUpdate(getOnyxDataArg(), 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, Onyx.METHOD.MERGE, true).value;
            expect(optimisticChatReport).toMatchObject({hasOutstandingChildRequest: true});
        });
    });

    describe('getReportOriginalCreationTimestamp', () => {
        it('should return undefined when report is undefined', () => {
            const result = getReportOriginalCreationTimestamp(undefined);
            expect(result).toBeUndefined();
        });

        it('should return timestamp from CREATED action when it exists', async () => {
            const createdTimestamp = '2024-01-15 12:00:00.000';
            const report = createRandomReport(1, undefined);
            const reportAction1 = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                created: createdTimestamp,
            };
            const reportAction2 = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            };
            const reportAction3 = {
                ...createRandomReportAction(3),
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            };
            const reportCollectionDataSet: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`]: report,
            };
            const reportActionsCollectionDataSet: ReportActionsCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`]: {
                    [reportAction1.reportActionID]: reportAction1,
                    [reportAction2.reportActionID]: reportAction2,
                    [reportAction3.reportActionID]: reportAction3,
                },
            };

            await Onyx.multiSet({
                ...reportCollectionDataSet,
                ...reportActionsCollectionDataSet,
            });
            await waitForBatchedUpdates();

            const result = getReportOriginalCreationTimestamp(report);
            expect(result).toBe(createdTimestamp);
        });

        it('should return report.created when CREATED action does not exist', async () => {
            const reportCreatedTimestamp = '2024-01-15 10:00:00.000';
            const report = {
                ...createRandomReport(1, undefined),
                created: reportCreatedTimestamp,
            };
            const reportAction1 = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            };
            const reportCollectionDataSet: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`]: report,
            };
            const reportActionsCollectionDataSet: ReportActionsCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`]: {
                    [reportAction1.reportActionID]: reportAction1,
                },
            };

            await Onyx.multiSet({
                ...reportCollectionDataSet,
                ...reportActionsCollectionDataSet,
            });
            await waitForBatchedUpdates();

            const result = getReportOriginalCreationTimestamp(report);
            expect(result).toBe(reportCreatedTimestamp);
        });
    });

    describe('getIOUReportActionWithBadge', () => {
        it('should exclude deleted actions', async () => {
            const chatReportID = '1';
            const iouReportID = '2';
            const policyID = '3';
            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                type: CONST.POLICY.TYPE.TEAM,
            };

            const fakeChatReport: Report = {
                ...createRandomReport(Number(chatReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: chatReportID,
                policyID,
            };

            const fakeIouReport: Report = {
                ...createRandomReport(Number(iouReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: iouReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                managerID: RORY_ACCOUNT_ID,
            };

            const fakeTransaction: Transaction = {
                ...createRandomTransaction(0),
                reportID: iouReportID,
                amount: 100,
                status: CONST.TRANSACTION.STATUS.POSTED,
                bank: '',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, fakeChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, fakeIouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`, fakeTransaction);

            const deletedReportAction = {
                reportActionID: '0',
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                created: '2024-08-08 18:00:00.000',
                childReportID: iouReportID,
            };

            const validReportAction = {
                reportActionID: iouReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                created: '2024-08-08 19:00:00.000',
                childReportID: iouReportID,
                message: [
                    {
                        type: 'TEXT',
                        text: 'Hello world!',
                    },
                ],
            };

            const MOCK_REPORT_ACTIONS: ReportActions = {
                [deletedReportAction.reportActionID]: deletedReportAction,
                [validReportAction.reportActionID]: validReportAction,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, MOCK_REPORT_ACTIONS);
            await waitForBatchedUpdates();

            const result = getIOUReportActionWithBadge({
                chatReport: fakeChatReport,
                policy: fakePolicy,
                reportMetadata: {},
                invoiceReceiverPolicy: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                chatReportActions: MOCK_REPORT_ACTIONS,
                allViolations: undefined,
                isChatReportArchived: false,
            });
            expect(result.reportAction).toMatchObject(validReportAction);
            expect(result.actionBadge).toBe(CONST.REPORT.ACTION_BADGE.APPROVE);
        });

        it('should return APPROVE actionBadge for submitted expense report when user is manager', async () => {
            const chatReportID = '100';
            const iouReportID = '101';
            const policyID = '102';

            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            };

            const fakeChatReport: Report = {
                ...createRandomReport(Number(chatReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: chatReportID,
                policyID,
            };

            const fakeIouReport: Report = {
                ...createRandomReport(Number(iouReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: iouReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                managerID: RORY_ACCOUNT_ID,
            };

            const fakeTransaction: Transaction = {
                ...createRandomTransaction(0),
                reportID: iouReportID,
                amount: 100,
                status: CONST.TRANSACTION.STATUS.POSTED,
                bank: '',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, fakeChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, fakeIouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`, fakeTransaction);

            const reportPreviewAction = {
                reportActionID: iouReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                created: '2024-08-08 19:00:00.000',
                childReportID: iouReportID,
                message: [{type: 'TEXT', text: 'Report preview'}],
            };
            const mockChatReportActions = {
                [reportPreviewAction.reportActionID]: reportPreviewAction,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, mockChatReportActions);
            await waitForBatchedUpdates();

            const result = getIOUReportActionWithBadge({
                chatReport: fakeChatReport,
                policy: fakePolicy,
                reportMetadata: {},
                invoiceReceiverPolicy: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                chatReportActions: mockChatReportActions,
                allViolations: undefined,
                isChatReportArchived: false,
            });
            expect(result.reportAction).toMatchObject(reportPreviewAction);
            expect(result.actionBadge).toBe(CONST.REPORT.ACTION_BADGE.APPROVE);
        });

        it('should return PAY actionBadge for approved expense report when user is payer', async () => {
            const chatReportID = '200';
            const iouReportID = '201';
            const policyID = '202';

            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                role: CONST.POLICY.ROLE.ADMIN,
                owner: RORY_EMAIL,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            };

            const fakeChatReport: Report = {
                ...createRandomReport(Number(chatReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: chatReportID,
                policyID,
            };

            const fakeIouReport: Report = {
                ...createRandomReport(Number(iouReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: iouReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                managerID: RORY_ACCOUNT_ID,
                total: -10000,
                nonReimbursableTotal: 0,
                isWaitingOnBankAccount: false,
            };

            const fakeTransaction: Transaction = {
                ...createRandomTransaction(0),
                reportID: iouReportID,
                amount: 100,
                status: CONST.TRANSACTION.STATUS.POSTED,
                bank: '',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, fakeChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, fakeIouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`, fakeTransaction);

            const reportPreviewAction = {
                reportActionID: iouReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                created: '2024-08-08 19:00:00.000',
                childReportID: iouReportID,
                message: [{type: 'TEXT', text: 'Report preview'}],
            };
            const mockChatReportActions = {
                [reportPreviewAction.reportActionID]: reportPreviewAction,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, mockChatReportActions);
            await waitForBatchedUpdates();

            const result = getIOUReportActionWithBadge({
                chatReport: fakeChatReport,
                policy: fakePolicy,
                reportMetadata: {},
                invoiceReceiverPolicy: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                chatReportActions: mockChatReportActions,
                allViolations: undefined,
                isChatReportArchived: false,
            });
            expect(result.reportAction).toMatchObject(reportPreviewAction);
            expect(result.actionBadge).toBe(CONST.REPORT.ACTION_BADGE.PAY);
        });

        it('should return SUBMIT actionBadge for open report waiting for submission', async () => {
            const chatReportID = '300';
            const iouReportID = '301';
            const policyID = '302';

            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                role: CONST.POLICY.ROLE.USER,
                harvesting: {enabled: false},
            };

            const fakeChatReport: Report = {
                ...createRandomReport(Number(chatReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: chatReportID,
                policyID,
                isOwnPolicyExpenseChat: true,
            };

            const fakeIouReport: Report = {
                ...createRandomReport(Number(iouReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: iouReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: RORY_ACCOUNT_ID,
                managerID: RORY_ACCOUNT_ID,
            };

            const fakeTransaction: Transaction = {
                ...createRandomTransaction(0),
                reportID: iouReportID,
                amount: 100,
                status: CONST.TRANSACTION.STATUS.POSTED,
                bank: '',
                merchant: 'TestMerchant',
                modifiedMerchant: 'TestMerchant',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, fakeChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, fakeIouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`, fakeTransaction);

            const reportPreviewAction = {
                reportActionID: iouReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                created: '2024-08-08 19:00:00.000',
                childReportID: iouReportID,
                message: [{type: 'TEXT', text: 'Report preview'}],
            };
            const mockChatReportActions = {
                [reportPreviewAction.reportActionID]: reportPreviewAction,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, mockChatReportActions);
            await waitForBatchedUpdates();

            const result = getIOUReportActionWithBadge({
                chatReport: fakeChatReport,
                policy: fakePolicy,
                reportMetadata: {},
                invoiceReceiverPolicy: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                chatReportActions: mockChatReportActions,
                allViolations: undefined,
                isChatReportArchived: false,
            });
            expect(result.reportAction).toMatchObject(reportPreviewAction);
            expect(result.actionBadge).toBe(CONST.REPORT.ACTION_BADGE.SUBMIT);
        });

        it('should not return SUBMIT actionBadge when every transaction of the report was auto-rejected', async () => {
            // Given an open expense report in the current user's own policy expense chat, owned and managed by the current user,
            // whose only expense has the auto-rejected violation. An auto-rejected expense can't be submitted.
            const chatReportID = '400';
            const iouReportID = '401';
            const policyID = '402';

            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                role: CONST.POLICY.ROLE.USER,
                harvesting: {enabled: false},
            };

            const fakeChatReport: Report = {
                ...createRandomReport(Number(chatReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: chatReportID,
                policyID,
                isOwnPolicyExpenseChat: true,
            };

            const fakeIouReport: Report = {
                ...createRandomReport(Number(iouReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: iouReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: RORY_ACCOUNT_ID,
                managerID: RORY_ACCOUNT_ID,
            };

            const fakeTransaction: Transaction = {
                ...createRandomTransaction(0),
                reportID: iouReportID,
                amount: 100,
                status: CONST.TRANSACTION.STATUS.POSTED,
                bank: '',
                merchant: 'TestMerchant',
                modifiedMerchant: 'TestMerchant',
            };

            const reportPreviewAction = {
                reportActionID: iouReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                created: '2024-08-08 19:00:00.000',
                childReportID: iouReportID,
                message: [{type: 'TEXT', text: 'Report preview'}],
            };
            const mockChatReportActions = {
                [reportPreviewAction.reportActionID]: reportPreviewAction,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, fakeChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, fakeIouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`, fakeTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, mockChatReportActions);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${fakeTransaction.transactionID}`, [
                {
                    name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE,
                    type: 'violation',
                },
            ]);
            await waitForBatchedUpdates();

            // When we get the chat's badge action, passing violations the same way the reportAttributes derived value does
            const result = getIOUReportActionWithBadge({
                chatReport: fakeChatReport,
                policy: fakePolicy,
                reportMetadata: {},
                invoiceReceiverPolicy: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                chatReportActions: mockChatReportActions,
                allViolations: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${fakeTransaction.transactionID}`]: [
                        {
                            name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE,
                            type: 'violation',
                        },
                    ],
                },
                isChatReportArchived: false,
                allReports: undefined,
            });

            // Then no report action gets a badge, since SUBMIT was the only candidate
            expect(result.reportAction).toBeUndefined();
            // Then no badge is returned either
            expect(result.actionBadge).toBeUndefined();

            // Then the chat does not require attention either: the option list and unread count take this path and must see the same violations
            expect(
                requiresAttentionFromCurrentUser(
                    fakeChatReport,
                    RORY_EMAIL,
                    RORY_ACCOUNT_ID,
                    {
                        [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${fakeTransaction.transactionID}`]: [
                            {
                                name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE,
                                type: 'violation',
                            },
                        ],
                    },
                    undefined,
                    undefined,
                    false,
                ),
            ).toBe(false);

            // Then the option list does not list the chat for a GBR when it has no pre-computed requiresAttention and computes it from the violations it passes
            expect(
                reasonForReportToBeInOptionList({
                    report: {...fakeChatReport, type: CONST.REPORT.TYPE.CHAT},
                    chatReport: undefined,
                    currentReportId: undefined,
                    isInFocusMode: false,
                    isDefaultRoomsBetaEnabled: false,
                    excludeEmptyChats: false,
                    doesReportHaveViolations: false,
                    isReportArchived: false,
                    hasDraftComment: undefined,
                    currentUserLogin: RORY_EMAIL,
                    currentUserAccountID: RORY_ACCOUNT_ID,
                    conciergeReportID: undefined,
                    transactionViolations: {
                        [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${fakeTransaction.transactionID}`]: [
                            {
                                name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE,
                                type: 'violation',
                            },
                        ],
                    },
                    derivedIsEmptyReport: undefined,
                    pendingExpenseActionMetadata: undefined,
                    hasGuidesEmails: false,
                    isOffline: false,
                }),
            ).not.toBe(CONST.REPORT_IN_LHN_REASONS.HAS_GBR);
        });

        it('should not return SUBMIT actionBadge when the open report only has pending card transactions', async () => {
            const chatReportID = '310';
            const iouReportID = '311';
            const policyID = '312';

            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                role: CONST.POLICY.ROLE.USER,
                harvesting: {enabled: false},
            };

            const fakeChatReport: Report = {
                ...createRandomReport(Number(chatReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: chatReportID,
                policyID,
                isOwnPolicyExpenseChat: true,
            };

            const fakeIouReport: Report = {
                ...createRandomReport(Number(iouReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: iouReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: RORY_ACCOUNT_ID,
                managerID: RORY_ACCOUNT_ID,
            };

            const fakeTransaction: Transaction = {
                ...createRandomTransaction(0),
                reportID: iouReportID,
                amount: 100,
                status: CONST.TRANSACTION.STATUS.PENDING,
                bank: CONST.EXPENSIFY_CARD.BANK,
                merchant: 'TestMerchant',
                modifiedMerchant: 'TestMerchant',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, fakeChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, fakeIouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`, fakeTransaction);

            const reportPreviewAction = {
                reportActionID: iouReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                created: '2024-08-08 19:00:00.000',
                childReportID: iouReportID,
                message: [{type: 'TEXT', text: 'Report preview'}],
            };
            const mockChatReportActions = {
                [reportPreviewAction.reportActionID]: reportPreviewAction,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, mockChatReportActions);
            await waitForBatchedUpdates();

            const result = getIOUReportActionWithBadge({
                chatReport: fakeChatReport,
                policy: fakePolicy,
                reportMetadata: {},
                invoiceReceiverPolicy: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                chatReportActions: mockChatReportActions,
                allViolations: undefined,
                isChatReportArchived: false,
            });
            expect(result.actionBadge).toBeUndefined();
        });

        it('should not return a badge when the expense report is pending deletion (deleted offline)', async () => {
            const chatReportID = '400';
            const iouReportID = '401';
            const policyID = '402';

            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                role: CONST.POLICY.ROLE.USER,
                harvesting: {enabled: false},
            };

            const fakeChatReport: Report = {
                ...createRandomReport(Number(chatReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: chatReportID,
                policyID,
                isOwnPolicyExpenseChat: true,
            };

            // An open report that would otherwise surface the SUBMIT/"Mark as done" badge, but is pending deletion offline.
            const fakeIouReport: Report = {
                ...createRandomReport(Number(iouReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: iouReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: RORY_ACCOUNT_ID,
                managerID: RORY_ACCOUNT_ID,
                pendingFields: {preview: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
            };

            const fakeTransaction: Transaction = {
                ...createRandomTransaction(0),
                reportID: iouReportID,
                amount: 100,
                status: CONST.TRANSACTION.STATUS.POSTED,
                bank: '',
                merchant: 'TestMerchant',
                modifiedMerchant: 'TestMerchant',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, fakeChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, fakeIouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`, fakeTransaction);

            const reportPreviewAction = {
                reportActionID: iouReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                created: '2024-08-08 19:00:00.000',
                childReportID: iouReportID,
                message: [{type: 'TEXT', text: 'Report preview'}],
            };
            const mockChatReportActions = {
                [reportPreviewAction.reportActionID]: reportPreviewAction,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, mockChatReportActions);
            await waitForBatchedUpdates();

            const result = getIOUReportActionWithBadge({
                chatReport: fakeChatReport,
                policy: fakePolicy,
                reportMetadata: {},
                invoiceReceiverPolicy: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                chatReportActions: mockChatReportActions,
                allViolations: undefined,
                isChatReportArchived: false,
            });
            expect(result.reportAction).toBeUndefined();
            expect(result.actionBadge).toBeUndefined();
        });

        it('should prefer the fresh allReports snapshot over the stale module cache for the pending-delete check', async () => {
            const chatReportID = '410';
            const iouReportID = '411';
            const policyID = '412';

            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                role: CONST.POLICY.ROLE.USER,
                harvesting: {enabled: false},
            };

            const fakeChatReport: Report = {
                ...createRandomReport(Number(chatReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: chatReportID,
                policyID,
                isOwnPolicyExpenseChat: true,
            };

            // The module-level Onyx cache still holds a non-pending version of the report (the stale state mid-recompute).
            const staleIouReport: Report = {
                ...createRandomReport(Number(iouReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: iouReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: RORY_ACCOUNT_ID,
                managerID: RORY_ACCOUNT_ID,
            };

            const fakeTransaction: Transaction = {
                ...createRandomTransaction(0),
                reportID: iouReportID,
                amount: 100,
                status: CONST.TRANSACTION.STATUS.POSTED,
                bank: '',
                merchant: 'TestMerchant',
                modifiedMerchant: 'TestMerchant',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, fakeChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, staleIouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`, fakeTransaction);

            const reportPreviewAction = {
                reportActionID: iouReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                created: '2024-08-08 19:00:00.000',
                childReportID: iouReportID,
                message: [{type: 'TEXT', text: 'Report preview'}],
            };
            const mockChatReportActions = {
                [reportPreviewAction.reportActionID]: reportPreviewAction,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, mockChatReportActions);
            await waitForBatchedUpdates();

            // The fresh snapshot reflects the optimistic offline delete (pendingFields.preview === DELETE).
            const allReports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`]: {
                    ...staleIouReport,
                    pendingFields: {
                        preview: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    },
                },
            };

            const result = getIOUReportActionWithBadge({
                chatReport: fakeChatReport,
                policy: fakePolicy,
                reportMetadata: {},
                invoiceReceiverPolicy: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                chatReportActions: mockChatReportActions,
                allViolations: undefined,
                isChatReportArchived: false,
                allReports,
            });
            expect(result.reportAction).toBeUndefined();
            expect(result.actionBadge).toBeUndefined();
        });

        it('should return PAY badge for negative expense (credit) via onlyShowPayElsewhere path', async () => {
            const chatReportID = '500';
            const iouReportID = '501';
            const policyID = '502';

            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                role: CONST.POLICY.ROLE.ADMIN,
                owner: RORY_EMAIL,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            };

            const fakeChatReport: Report = {
                ...createRandomReport(Number(chatReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: chatReportID,
                policyID,
            };

            // For a negative/credit expense, total is positive on expense reports
            // getMoneyRequestSpendBreakdown flips sign: reimbursableSpend = -total = -5000 (negative)
            // The first canIOUBePaid call (onlyShowPayElsewhere=false) returns false because reimbursableSpend < 0
            // The second canIOUBePaid call (onlyShowPayElsewhere=true) returns true via canShowMarkedAsPaidForNegativeAmount
            const fakeIouReport: Report = {
                ...createRandomReport(Number(iouReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: iouReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                managerID: RORY_ACCOUNT_ID,
                total: 5000,
                nonReimbursableTotal: 0,
                isWaitingOnBankAccount: false,
            };

            const fakeTransaction: Transaction = {
                ...createRandomTransaction(0),
                reportID: iouReportID,
                amount: 100,
                status: CONST.TRANSACTION.STATUS.POSTED,
                bank: '',
                reimbursable: true,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, fakeChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, fakeIouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`, fakeTransaction);

            const reportPreviewAction = {
                reportActionID: iouReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                created: '2024-08-08 19:00:00.000',
                childReportID: iouReportID,
                message: [{type: 'TEXT', text: 'Report preview'}],
            };
            const mockChatReportActions = {
                [reportPreviewAction.reportActionID]: reportPreviewAction,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, mockChatReportActions);
            await waitForBatchedUpdates();

            const result = getIOUReportActionWithBadge({
                chatReport: fakeChatReport,
                policy: fakePolicy,
                reportMetadata: {},
                invoiceReceiverPolicy: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                chatReportActions: mockChatReportActions,
                allViolations: undefined,
                isChatReportArchived: false,
            });
            expect(result.reportAction).toMatchObject(reportPreviewAction);
            expect(result.actionBadge).toBe(CONST.REPORT.ACTION_BADGE.PAY);
        });

        it('should return undefined actionBadge for REIMBURSEMENT_NO policy with non-SUBMITTED status', async () => {
            const chatReportID = '600';
            const iouReportID = '601';
            const policyID = '602';

            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                role: CONST.POLICY.ROLE.ADMIN,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
            };

            const fakeChatReport: Report = {
                ...createRandomReport(Number(chatReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: chatReportID,
                policyID,
            };

            // REIMBURSEMENT_NO + APPROVED (not SUBMITTED):
            // First canIOUBePaid call (onlyShowPayElsewhere=false) returns false (early-exit for REIMBURSEMENT_NO)
            // Second canIOUBePaid call (onlyShowPayElsewhere=true) also returns false (statusNum !== SUBMITTED)
            // So no PAY badge is shown
            const fakeIouReport: Report = {
                ...createRandomReport(Number(iouReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: iouReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                managerID: RORY_ACCOUNT_ID,
                total: -5000,
                nonReimbursableTotal: 0,
                isWaitingOnBankAccount: false,
            };

            const fakeTransaction: Transaction = {
                ...createRandomTransaction(0),
                reportID: iouReportID,
                amount: 100,
                status: CONST.TRANSACTION.STATUS.POSTED,
                bank: '',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, fakeChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, fakeIouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`, fakeTransaction);

            const reportPreviewAction = {
                reportActionID: iouReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                created: '2024-08-08 19:00:00.000',
                childReportID: iouReportID,
                message: [{type: 'TEXT', text: 'Report preview'}],
            };
            const mockChatReportActions = {
                [reportPreviewAction.reportActionID]: reportPreviewAction,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, mockChatReportActions);
            await waitForBatchedUpdates();

            const result = getIOUReportActionWithBadge({
                chatReport: fakeChatReport,
                policy: fakePolicy,
                reportMetadata: {},
                invoiceReceiverPolicy: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                chatReportActions: mockChatReportActions,
                allViolations: undefined,
                isChatReportArchived: false,
            });
            expect(result.reportAction).toBeUndefined();
            expect(result.actionBadge).toBeUndefined();
        });

        it('should return the oldest matching report action when multiple actions have badges', async () => {
            const chatReportID = '500';
            const olderIouReportID = '501';
            const newerIouReportID = '502';
            const policyID = '503';

            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            };

            const fakeChatReport: Report = {
                ...createRandomReport(Number(chatReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: chatReportID,
                policyID,
            };

            // Two submitted expense reports — both will produce APPROVE badges
            const olderIouReport: Report = {
                ...createRandomReport(Number(olderIouReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: olderIouReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                managerID: RORY_ACCOUNT_ID,
            };

            const newerIouReport: Report = {
                ...createRandomReport(Number(newerIouReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: newerIouReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                managerID: RORY_ACCOUNT_ID,
            };

            const olderTransaction: Transaction = {
                ...createRandomTransaction(0),
                reportID: olderIouReportID,
                amount: 100,
                status: CONST.TRANSACTION.STATUS.POSTED,
                bank: '',
            };

            const newerTransaction: Transaction = {
                ...createRandomTransaction(1),
                reportID: newerIouReportID,
                amount: 200,
                status: CONST.TRANSACTION.STATUS.POSTED,
                bank: '',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, fakeChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${olderIouReportID}`, olderIouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${newerIouReportID}`, newerIouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${olderTransaction.transactionID}`, olderTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${newerTransaction.transactionID}`, newerTransaction);

            const olderReportPreview = {
                reportActionID: 'older-preview',
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                created: '2024-08-08 18:00:00.000',
                childReportID: olderIouReportID,
                message: [{type: 'TEXT', text: 'Older report preview'}],
            };

            const newerReportPreview = {
                reportActionID: 'newer-preview',
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                created: '2024-08-08 20:00:00.000',
                childReportID: newerIouReportID,
                message: [{type: 'TEXT', text: 'Newer report preview'}],
            };

            const mockChatReportActions = {
                [newerReportPreview.reportActionID]: newerReportPreview,
                [olderReportPreview.reportActionID]: olderReportPreview,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, mockChatReportActions);
            await waitForBatchedUpdates();

            const result = getIOUReportActionWithBadge({
                chatReport: fakeChatReport,
                policy: fakePolicy,
                reportMetadata: {},
                invoiceReceiverPolicy: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                chatReportActions: mockChatReportActions,
                allViolations: undefined,
                isChatReportArchived: false,
            });
            expect(result.reportAction).toMatchObject(olderReportPreview);
            expect(result.actionBadge).toBe(CONST.REPORT.ACTION_BADGE.APPROVE);
        });

        it('should return undefined actionBadge when report is settled', async () => {
            const chatReportID = '400';
            const iouReportID = '401';
            const policyID = '402';

            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            };

            const fakeChatReport: Report = {
                ...createRandomReport(Number(chatReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: chatReportID,
                policyID,
            };

            // Settled (reimbursed) report — can't pay, can't approve, can't submit
            const fakeIouReport: Report = {
                ...createRandomReport(Number(iouReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: iouReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                managerID: RORY_ACCOUNT_ID,
            };

            const fakeTransaction: Transaction = {
                ...createRandomTransaction(0),
                reportID: iouReportID,
                amount: 100,
                status: CONST.TRANSACTION.STATUS.POSTED,
                bank: '',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, fakeChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, fakeIouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`, fakeTransaction);

            const reportPreviewAction = {
                reportActionID: iouReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                created: '2024-08-08 19:00:00.000',
                childReportID: iouReportID,
                message: [{type: 'TEXT', text: 'Report preview'}],
            };
            const mockChatReportActions = {
                [reportPreviewAction.reportActionID]: reportPreviewAction,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, mockChatReportActions);
            await waitForBatchedUpdates();

            const result = getIOUReportActionWithBadge({
                chatReport: fakeChatReport,
                policy: fakePolicy,
                reportMetadata: {},
                invoiceReceiverPolicy: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                chatReportActions: mockChatReportActions,
                allViolations: undefined,
                isChatReportArchived: false,
            });
            expect(result.reportAction).toBeUndefined();
            expect(result.actionBadge).toBeUndefined();
        });

        it('should return PAY badge for p2p IOU when IOU report is not loaded in Onyx', async () => {
            const chatReportID = '800';
            const iouReportID = '801';

            const fakeChatReport: Report = {
                ...createRandomReport(Number(chatReportID), undefined),
                reportID: chatReportID,
                iouReportID,
                hasOutstandingChildRequest: true,
            };

            // Do NOT set the IOU report in Onyx — simulates fresh login where it hasn't loaded yet

            const reportPreviewAction = {
                reportActionID: '802',
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                created: '2024-08-08 19:00:00.000',
                childReportID: iouReportID,
                childType: CONST.REPORT.TYPE.IOU,
                childManagerAccountID: RORY_ACCOUNT_ID,
                childOwnerAccountID: CARLOS_ACCOUNT_ID,
                childStatusNum: CONST.REPORT.STATUS_NUM.OPEN,
                message: [{type: 'TEXT', text: 'IOU preview'}],
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, fakeChatReport);
            const mockChatReportActions = {
                [reportPreviewAction.reportActionID]: reportPreviewAction,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, mockChatReportActions);
            await waitForBatchedUpdates();

            const result = getIOUReportActionWithBadge({
                chatReport: fakeChatReport,
                policy: undefined,
                reportMetadata: {},
                invoiceReceiverPolicy: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                chatReportActions: mockChatReportActions,
                allViolations: undefined,
                isChatReportArchived: false,
            });
            expect(result.reportAction).toMatchObject(reportPreviewAction);
            expect(result.actionBadge).toBe(CONST.REPORT.ACTION_BADGE.PAY);
        });

        it('should NOT return PAY badge fallback when IOU is already settled', async () => {
            const chatReportID = '810';
            const iouReportID = '811';

            const fakeChatReport: Report = {
                ...createRandomReport(Number(chatReportID), undefined),
                reportID: chatReportID,
                iouReportID,
                hasOutstandingChildRequest: true,
            };

            const reportPreviewAction = {
                reportActionID: '812',
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                created: '2024-08-08 19:00:00.000',
                childReportID: iouReportID,
                childType: CONST.REPORT.TYPE.IOU,
                childManagerAccountID: RORY_ACCOUNT_ID,
                childOwnerAccountID: CARLOS_ACCOUNT_ID,
                childStatusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                message: [{type: 'TEXT', text: 'IOU preview'}],
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, fakeChatReport);
            const mockChatReportActions = {
                [reportPreviewAction.reportActionID]: reportPreviewAction,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, mockChatReportActions);
            await waitForBatchedUpdates();

            const result = getIOUReportActionWithBadge({
                chatReport: fakeChatReport,
                policy: undefined,
                reportMetadata: {},
                invoiceReceiverPolicy: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                chatReportActions: mockChatReportActions,
                allViolations: undefined,
                isChatReportArchived: false,
            });
            expect(result.reportAction).toBeUndefined();
            expect(result.actionBadge).toBeUndefined();
        });

        it('should NOT return PAY badge fallback when current user is not the payer', async () => {
            const chatReportID = '820';
            const iouReportID = '821';

            const fakeChatReport: Report = {
                ...createRandomReport(Number(chatReportID), undefined),
                reportID: chatReportID,
                iouReportID,
                hasOutstandingChildRequest: true,
            };

            const reportPreviewAction = {
                reportActionID: '822',
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                created: '2024-08-08 19:00:00.000',
                childReportID: iouReportID,
                childType: CONST.REPORT.TYPE.IOU,
                childManagerAccountID: CARLOS_ACCOUNT_ID, // Someone else is the payer
                childOwnerAccountID: RORY_ACCOUNT_ID,
                childStatusNum: CONST.REPORT.STATUS_NUM.OPEN,
                message: [{type: 'TEXT', text: 'IOU preview'}],
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, fakeChatReport);
            const mockChatReportActions = {
                [reportPreviewAction.reportActionID]: reportPreviewAction,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, mockChatReportActions);
            await waitForBatchedUpdates();

            const result = getIOUReportActionWithBadge({
                chatReport: fakeChatReport,
                policy: undefined,
                reportMetadata: {},
                invoiceReceiverPolicy: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                chatReportActions: mockChatReportActions,
                allViolations: undefined,
                isChatReportArchived: false,
            });
            expect(result.reportAction).toBeUndefined();
            expect(result.actionBadge).toBeUndefined();
        });

        it('should not return a PAY badge when the invoice chat is archived', async () => {
            // Given an invoice chat whose business receiver policy the current user administers, with a payable invoice preview
            const {policy, convertedInvoiceChat: chatReport}: InvoiceTestData = InvoiceData;
            const invoiceReceiverPolicyID = getInvoiceReceiverPolicyID(chatReport);
            if (!invoiceReceiverPolicyID) {
                throw new Error('Expected the invoice receiver to be a business policy.');
            }
            const iouReport = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.INVOICE,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            };
            const invoiceReceiverPolicy = {
                ...createRandomPolicy(Number(invoiceReceiverPolicyID), CONST.POLICY.TYPE.TEAM),
                id: invoiceReceiverPolicyID,
                role: CONST.POLICY.ROLE.ADMIN,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);

            const reportPreviewAction = {
                reportActionID: iouReport.reportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                created: '2024-08-08 19:00:00.000',
                childReportID: iouReport.reportID,
                message: [{type: 'TEXT', text: 'Report preview'}],
            };
            const chatReportActions = {
                [reportPreviewAction.reportActionID]: reportPreviewAction,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`, chatReportActions);
            await waitForBatchedUpdates();

            // When the caller threads the archived state down
            const result = getIOUReportActionWithBadge({
                chatReport,
                policy,
                reportMetadata: {},
                invoiceReceiverPolicy,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                chatReportActions,
                allViolations: undefined,
                isChatReportArchived: true,
            });

            // Then the archived chat blocks paying, so no candidate action or badge is returned
            expect(result.reportAction).toBeUndefined();
            expect(result.actionBadge).toBeUndefined();
        });
    });

    describe('getBadgeFromIOUReport', () => {
        it('should return APPROVE badge for submitted expense report when user is manager', async () => {
            const iouReportID = '1100';
            const chatReportID = '1101';
            const policyID = '1102';

            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            };

            const fakeChatReport: Report = {
                ...createRandomReport(Number(chatReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: chatReportID,
                policyID,
            };

            const fakeIouReport: Report = {
                ...createRandomReport(Number(iouReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: iouReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                managerID: RORY_ACCOUNT_ID,
            };

            const fakeTransaction: Transaction = {
                ...createRandomTransaction(0),
                reportID: iouReportID,
                amount: 100,
                status: CONST.TRANSACTION.STATUS.POSTED,
                bank: '',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, fakeChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, fakeIouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`, fakeTransaction);
            await waitForBatchedUpdates();

            const result = getBadgeFromIOUReport({
                iouReport: fakeIouReport,
                chatReport: fakeChatReport,
                policy: fakePolicy,
                reportMetadata: {},
                invoiceReceiverPolicy: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                iouReportActions: undefined,
                isChatReportArchived: false,
                allViolations: undefined,
            });
            expect(result).toBe(CONST.REPORT.ACTION_BADGE.APPROVE);
        });

        it('should return PAY badge for approved expense report when user is payer', async () => {
            const iouReportID = '1200';
            const chatReportID = '1201';
            const policyID = '1202';

            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                role: CONST.POLICY.ROLE.ADMIN,
                owner: RORY_EMAIL,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            };

            const fakeChatReport: Report = {
                ...createRandomReport(Number(chatReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: chatReportID,
                policyID,
            };

            const fakeIouReport: Report = {
                ...createRandomReport(Number(iouReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: iouReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                managerID: RORY_ACCOUNT_ID,
                total: -10000,
                nonReimbursableTotal: 0,
                isWaitingOnBankAccount: false,
            };

            const fakeTransaction: Transaction = {
                ...createRandomTransaction(0),
                reportID: iouReportID,
                amount: 100,
                status: CONST.TRANSACTION.STATUS.POSTED,
                bank: '',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, fakeChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, fakeIouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`, fakeTransaction);
            await waitForBatchedUpdates();

            const result = getBadgeFromIOUReport({
                iouReport: fakeIouReport,
                chatReport: fakeChatReport,
                policy: fakePolicy,
                reportMetadata: {},
                invoiceReceiverPolicy: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                iouReportActions: undefined,
                isChatReportArchived: false,
                allViolations: undefined,
            });
            expect(result).toBe(CONST.REPORT.ACTION_BADGE.PAY);
        });

        it('should skip PAY badge for non-reimbursable-only report via pay-elsewhere path', async () => {
            const iouReportID = '1400';
            const chatReportID = '1401';
            const policyID = '1402';

            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                role: CONST.POLICY.ROLE.ADMIN,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            };

            const fakeChatReport: Report = {
                ...createRandomReport(Number(chatReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: chatReportID,
                policyID,
            };

            // Non-reimbursable-only report: total and nonReimbursableTotal are equal.
            // canBePaidElsewhere returns true (admin payer + isOnlyNonReimbursablePayElsewhere).
            // But since all transactions are non-reimbursable, PAY badge should be skipped.
            // Use a different managerID so canApproveIOU also returns false (current user is not the manager).
            const fakeIouReport: Report = {
                ...createRandomReport(Number(iouReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: iouReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                managerID: 999999,
                total: -5000,
                nonReimbursableTotal: -5000,
                isWaitingOnBankAccount: false,
            };

            const fakeTransaction: Transaction = {
                ...createRandomTransaction(0),
                reportID: iouReportID,
                amount: 5000,
                status: CONST.TRANSACTION.STATUS.POSTED,
                bank: '',
                reimbursable: false,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, fakeChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, fakeIouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`, fakeTransaction);
            await waitForBatchedUpdates();

            const result = getBadgeFromIOUReport({
                iouReport: fakeIouReport,
                chatReport: fakeChatReport,
                policy: fakePolicy,
                reportMetadata: {},
                invoiceReceiverPolicy: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                iouReportActions: undefined,
                isChatReportArchived: false,
                allViolations: undefined,
            });
            expect(result).toBeUndefined();
        });

        it('should return PAY badge for mixed reimbursable and non-reimbursable report', async () => {
            const iouReportID = '1500';
            const chatReportID = '1501';
            const policyID = '1502';

            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                role: CONST.POLICY.ROLE.ADMIN,
                owner: RORY_EMAIL,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            };

            const fakeChatReport: Report = {
                ...createRandomReport(Number(chatReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: chatReportID,
                policyID,
            };

            // Mixed report: has both reimbursable and non-reimbursable spend
            // PAY badge should still be shown because not all transactions are non-reimbursable
            const fakeIouReport: Report = {
                ...createRandomReport(Number(iouReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: iouReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                managerID: RORY_ACCOUNT_ID,
                total: -8000,
                nonReimbursableTotal: -3000,
                isWaitingOnBankAccount: false,
            };

            const fakeReimbursableTransaction: Transaction = {
                ...createRandomTransaction(0),
                reportID: iouReportID,
                amount: 5000,
                status: CONST.TRANSACTION.STATUS.POSTED,
                bank: '',
                reimbursable: true,
            };

            const fakeNonReimbursableTransaction: Transaction = {
                ...createRandomTransaction(1),
                reportID: iouReportID,
                amount: 3000,
                status: CONST.TRANSACTION.STATUS.POSTED,
                bank: '',
                reimbursable: false,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, fakeChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, fakeIouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeReimbursableTransaction.transactionID}`, fakeReimbursableTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeNonReimbursableTransaction.transactionID}`, fakeNonReimbursableTransaction);
            await waitForBatchedUpdates();

            const result = getBadgeFromIOUReport({
                iouReport: fakeIouReport,
                chatReport: fakeChatReport,
                policy: fakePolicy,
                reportMetadata: {},
                invoiceReceiverPolicy: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                iouReportActions: undefined,
                isChatReportArchived: false,
                allViolations: undefined,
            });
            expect(result).toBe(CONST.REPORT.ACTION_BADGE.PAY);
        });

        it('should return PAY badge for negative reimbursable expense via pay-elsewhere path', async () => {
            const iouReportID = '1600';
            const chatReportID = '1601';
            const policyID = '1602';

            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                role: CONST.POLICY.ROLE.ADMIN,
                owner: RORY_EMAIL,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            };

            const fakeChatReport: Report = {
                ...createRandomReport(Number(chatReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: chatReportID,
                policyID,
            };

            // Negative reimbursable expense (credit): total is positive on expense reports,
            // which flips to negative reimbursableSpend in getMoneyRequestSpendBreakdown.
            // canBePaidNow returns false (negative reimbursableSpend), but canBePaidElsewhere
            // returns true via canShowMarkedAsPaidForNegativeAmount.
            // Since the transaction IS reimbursable, hasOnlyNonReimbursableTransactions returns
            // false, so PAY badge should be shown.
            const fakeIouReport: Report = {
                ...createRandomReport(Number(iouReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: iouReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                managerID: 999999,
                total: 5000,
                nonReimbursableTotal: 0,
                isWaitingOnBankAccount: false,
            };

            const fakeTransaction: Transaction = {
                ...createRandomTransaction(0),
                reportID: iouReportID,
                amount: 5000,
                status: CONST.TRANSACTION.STATUS.POSTED,
                bank: '',
                reimbursable: true,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, fakeChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, fakeIouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`, fakeTransaction);
            await waitForBatchedUpdates();

            const result = getBadgeFromIOUReport({
                iouReport: fakeIouReport,
                chatReport: fakeChatReport,
                policy: fakePolicy,
                reportMetadata: {},
                invoiceReceiverPolicy: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                iouReportActions: undefined,
                isChatReportArchived: false,
                allViolations: undefined,
            });
            expect(result).toBe(CONST.REPORT.ACTION_BADGE.PAY);
        });

        it('should return undefined badge for settled report', async () => {
            const iouReportID = '1300';
            const chatReportID = '1301';
            const policyID = '1302';

            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
            };

            const fakeChatReport: Report = {
                ...createRandomReport(Number(chatReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: chatReportID,
                policyID,
            };

            const fakeIouReport: Report = {
                ...createRandomReport(Number(iouReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: iouReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                managerID: RORY_ACCOUNT_ID,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, fakeChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, fakeIouReport);
            await waitForBatchedUpdates();

            const result = getBadgeFromIOUReport({
                iouReport: fakeIouReport,
                chatReport: fakeChatReport,
                policy: fakePolicy,
                reportMetadata: {},
                invoiceReceiverPolicy: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                iouReportActions: undefined,
                isChatReportArchived: false,
                allViolations: undefined,
            });
            expect(result).toBeUndefined();
        });

        it('should not return PAY badge for non-reimburser admin in manual mode with designated payer', async () => {
            const iouReportID = '1700';
            const chatReportID = '1701';
            const policyID = '1702';
            const reimburserEmail = 'designated-payer@test.com';

            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                role: CONST.POLICY.ROLE.ADMIN,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                achAccount: {
                    reimburser: reimburserEmail,
                    bankAccountID: 1,
                    accountNumber: '1234567890',
                    routingNumber: '987654321',
                    addressName: 'Test Address',
                    bankName: 'Test Bank',
                },
            };

            const fakeChatReport: Report = {
                ...createRandomReport(Number(chatReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: chatReportID,
                policyID,
            };

            const fakeIouReport: Report = {
                ...createRandomReport(Number(iouReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: iouReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                managerID: RORY_ACCOUNT_ID,
                total: -10000,
                nonReimbursableTotal: 0,
                isWaitingOnBankAccount: false,
            };

            const fakeTransaction: Transaction = {
                ...createRandomTransaction(0),
                reportID: iouReportID,
                amount: 10000,
                status: CONST.TRANSACTION.STATUS.POSTED,
                bank: '',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, fakeChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, fakeIouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`, fakeTransaction);
            await waitForBatchedUpdates();

            // RORY_EMAIL is not the designated payer, so they should not get the PAY badge
            const result = getBadgeFromIOUReport({
                iouReport: fakeIouReport,
                chatReport: fakeChatReport,
                policy: fakePolicy,
                reportMetadata: {},
                invoiceReceiverPolicy: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                iouReportActions: undefined,
                isChatReportArchived: false,
                allViolations: undefined,
            });
            expect(result).toBeUndefined();
        });

        it('should not return PAY badge for an invoice when the chat report is archived', async () => {
            // Given a submitted invoice in a chat whose business receiver policy the current user administers
            const {policy, convertedInvoiceChat: chatReport}: InvoiceTestData = InvoiceData;
            const invoiceReceiverPolicyID = getInvoiceReceiverPolicyID(chatReport);
            if (!invoiceReceiverPolicyID) {
                throw new Error('Expected the invoice receiver to be a business policy.');
            }
            const iouReport = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.INVOICE,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            };
            const invoiceReceiverPolicy = {
                ...createRandomPolicy(Number(invoiceReceiverPolicyID), CONST.POLICY.TYPE.TEAM),
                id: invoiceReceiverPolicyID,
                role: CONST.POLICY.ROLE.ADMIN,
            };

            const badgeParams = {
                iouReport,
                chatReport,
                policy,
                reportMetadata: {},
                invoiceReceiverPolicy,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                iouReportActions: undefined,
                isChatReportArchived: false,
                allViolations: undefined,
            };

            // When the chat report is not archived
            // Then the invoice is payable, so the PAY badge is returned
            expect(getBadgeFromIOUReport(badgeParams)).toBe(CONST.REPORT.ACTION_BADGE.PAY);

            // When the chat report is archived in Onyx but the caller does not thread the archived state down
            // Then getBadgeFromIOUReport must not fall back to the module-level Onyx cache, so the invoice stays payable
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${chatReport.reportID}`, {private_isArchived: DateUtils.getDBTime()});
            await waitForBatchedUpdates();
            expect(getBadgeFromIOUReport(badgeParams)).toBe(CONST.REPORT.ACTION_BADGE.PAY);

            // When the caller threads the archived state down
            // Then no badge is returned because the archived chat blocks paying the invoice
            expect(getBadgeFromIOUReport({...badgeParams, isChatReportArchived: true})).toBeUndefined();
        });
    });
    describe('canIOUBePaid with a deprecated reimbursement choice', () => {
        // A deprecated value means the same as its plain counterpart, so Pay has to behave identically for both.
        function buildApprovedExpenseReportScenario(reimbursementChoice: Policy['reimbursementChoice'], seed: number) {
            const policyID = `${seed}`;
            const chatReportID = `${seed + 1}`;
            const iouReportID = `${seed + 2}`;

            const policy: Policy = {
                ...createRandomPolicy(seed),
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                role: CONST.POLICY.ROLE.ADMIN,
                owner: RORY_EMAIL,
                reimbursementChoice,
                reimburser: undefined,
                achAccount: undefined,
            };

            const chatReport: Report = {
                ...createRandomReport(seed + 1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: chatReportID,
                policyID,
            };

            const expenseReport: Report = {
                ...createRandomReport(seed + 2, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: iouReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                managerID: RORY_ACCOUNT_ID,
                total: -10000,
                nonReimbursableTotal: 0,
                isWaitingOnBankAccount: false,
            };

            return {
                policy,
                chatReport,
                expenseReport,
                policyID,
                chatReportID,
                iouReportID,
            };
        }

        it.each([
            ['the current spelling', CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL],
            ['the deprecated spelling', CONST.POLICY.DEPRECATED_REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL],
        ])('should let the workspace owner pay an approved report when indirect reimbursement uses %s', async (_label, reimbursementChoice) => {
            // Given an approved report on a workspace the current user owns, set to indirect reimbursement
            const {policy, chatReport, expenseReport, policyID, chatReportID, iouReportID} = buildApprovedExpenseReportScenario(reimbursementChoice, 4100);

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, chatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, expenseReport);
            await waitForBatchedUpdates();

            // When the owner is checked against the report
            const isReportPayer = isPayer(RORY_ACCOUNT_ID, RORY_EMAIL, expenseReport, {}, policy);

            // Then they are the payer and Pay is offered, so a deprecated value cannot block payment on an approved report
            expect(isReportPayer).toBe(true);
            expect(canIOUBePaid(expenseReport, chatReport, policy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], false, false)).toBe(true);
            expect(canIOUBePaid(expenseReport, chatReport, policy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], true, false)).toBe(true);
        });

        it.each([
            ['the current spelling', CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO],
            ['the deprecated spelling', CONST.POLICY.DEPRECATED_REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO],
        ])('should keep Pay unavailable on an approved report when reimbursement is disabled using %s', async (_label, reimbursementChoice) => {
            // Given an approved report on a workspace the current user owns, with reimbursement switched off
            const {policy, chatReport, expenseReport, policyID, chatReportID, iouReportID} = buildApprovedExpenseReportScenario(reimbursementChoice, 4200);

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, chatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, expenseReport);
            await waitForBatchedUpdates();

            // When the owner is checked against the report
            const isReportPayer = isPayer(RORY_ACCOUNT_ID, RORY_EMAIL, expenseReport, {}, policy);

            // Then Pay stays hidden, so resolving the deprecated value does not hand out Pay where it was switched off
            expect(isReportPayer).toBe(false);
            expect(canIOUBePaid(expenseReport, chatReport, policy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], false, false)).toBe(false);
            expect(canIOUBePaid(expenseReport, chatReport, policy, {}, RORY_EMAIL, RORY_ACCOUNT_ID, [], true, false)).toBe(false);
        });
    });
});
