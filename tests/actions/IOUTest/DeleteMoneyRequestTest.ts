import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import * as ClearReportActionErrorsActions from '@libs/actions/ClearReportActionErrors';
import {cleanUpMoneyRequest, deleteMoneyRequest, getCleanUpTransactionThreadReportOnyxData, getNavigationUrlOnMoneyRequestDelete} from '@libs/actions/IOU/DeleteMoneyRequest';
import {getReportPreviewReportAction} from '@libs/actions/IOU/MoneyRequestBuilder';
import {requestMoney} from '@libs/actions/IOU/TrackExpense';
import {updateMoneyRequestAmountAndCurrency} from '@libs/actions/IOU/UpdateMoneyRequest';
import initOnyxDerivedValues from '@libs/actions/OnyxDerived';
import {addComment, openReport} from '@libs/actions/Report';
import {subscribeToUserEvents} from '@libs/actions/User';
import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getOriginalMessage, getReportActionMessage, getReportActionText, isMoneyRequestAction} from '@libs/ReportActionsUtils';
import type {OptimisticChatReport} from '@libs/ReportUtils';
import {buildTransactionThread, isIOUReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import DateUtils from '@src/libs/DateUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {IntroSelected, Policy, Report, TransactionViolations} from '@src/types/onyx';
import type ReportAction from '@src/types/onyx/ReportAction';
import type {ReportActions} from '@src/types/onyx/ReportAction';
import type Transaction from '@src/types/onyx/Transaction';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type {MockFetch} from '../../utils/TestHelper';

import createRandomPolicy from '../../utils/collections/policies';
import createRandomReportAction from '../../utils/collections/reportActions';
import {createRandomReport} from '../../utils/collections/reports';
import createRandomTransaction from '../../utils/collections/transaction';
import getOnyxValue from '../../utils/getOnyxValue';
import PusherHelper from '../../utils/PusherHelper';
import {
    createGlobalFetchMock,
    formatPhoneNumber,
    getCurrencyDecimalsLocal,
    getCurrencySymbolLocal,
    getOnyxData,
    setPersonalDetails,
    signInWithTestUser,
    translateLocal,
} from '../../utils/TestHelper';
import {isObject} from '../../utils/typeGuards';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';
import waitForNetworkPromises from '../../utils/waitForNetworkPromises';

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

const TEST_INTRO_SELECTED: IntroSelected = {
    choice: CONST.ONBOARDING_CHOICES.SUBMIT,
    isInviteOnboardingComplete: false,
};

const RORY_EMAIL = 'rory@expensifail.com';
const RORY_ACCOUNT_ID = 3;
const RORY_PERSONAL_DETAILS_BY_LOGINS: PersonalDetailsByLogin = {
    [RORY_EMAIL]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
};
const CARLOS_ACCOUNT_ID = 1;

/** Reads every transaction on the report from Onyx, so a test passes deleteMoneyRequest the same list the app would. */
async function getReportTransactionsFromOnyx(reportID: string | undefined): Promise<Transaction[]> {
    const allTransactions = await getOnyxValue(ONYXKEYS.COLLECTION.TRANSACTION);
    return Object.values(allTransactions ?? {}).filter((transaction): transaction is Transaction => !!transaction && transaction.reportID === reportID);
}

OnyxUpdateManager();

describe('actions/IOU/DeleteMoneyRequest', () => {
    let mockFetch: MockFetch;

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.SESSION]: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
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
    });

    describe('deleteMoneyRequest', () => {
        const amount = 10000;
        const comment = 'Send me money please';
        let chatReport: OnyxEntry<Report>;
        let iouReport: OnyxEntry<Report>;
        let createIOUAction: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>;
        let transaction: OnyxEntry<Transaction>;
        let thread: OptimisticChatReport;
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@test.com';
        const expectedTransactionThreadParticipants = {
            [TEST_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN, role: CONST.REPORT.ROLE.ADMIN},
        };
        let IOU_REPORT_ID: string | undefined;
        let IOU_REPORT: OnyxEntry<Report>;
        let reportActionID;
        const REPORT_ACTION: OnyxEntry<ReportAction> = {
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            actorAccountID: TEST_USER_ACCOUNT_ID,
            automatic: false,
            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
            message: [{type: 'COMMENT', html: 'Testing a comment', text: 'Testing a comment', translationKey: ''}],
            person: [{type: 'TEXT', style: 'strong', text: 'Test User'}],
            shouldShow: true,
            created: DateUtils.getDBTime(),
            reportActionID: '1',
            originalMessage: {
                html: '',
                whisperedTo: [],
            },
        };

        let reportActions: OnyxCollection<ReportAction>;

        beforeEach(async () => {
            // Given mocks are cleared and helpers are set up
            jest.clearAllMocks();
            PusherHelper.setup();

            // Given a test user is signed in with Onyx setup and some initial data
            await signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            subscribeToUserEvents(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN, () => {}, formatPhoneNumber, undefined);
            await waitForBatchedUpdates();
            await setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);

            // When a submit IOU expense is made
            requestMoney({
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                isVendorMatchingBetaEnabled: false,
                conciergeChat: undefined,
                report: chatReport,
                participantParams: {
                    payeeEmail: TEST_USER_LOGIN,
                    payeeAccountID: TEST_USER_ACCOUNT_ID,
                    participant: {login: RORY_EMAIL, accountID: RORY_ACCOUNT_ID},
                },
                transactionParams: {
                    amount,
                    attendees: [],
                    currency: CONST.CURRENCY.USD,
                    created: '',
                    merchant: '',
                    comment,
                },
                shouldGenerateTransactionThreadReport: true,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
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
            await waitForBatchedUpdates();

            // When fetching all reports from Onyx
            const allReports = await new Promise<OnyxCollection<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT,
                    callback: (reports) => {
                        connection.unsubscribe();
                        resolve(reports);
                    },
                });
            });

            // Then we should have exactly 3 reports
            expect(Object.values(allReports ?? {}).length).toBe(3);

            // Then one of them should be a chat report with relevant properties
            chatReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.CHAT);
            expect(chatReport).toBeTruthy();
            expect(chatReport).toHaveProperty('reportID');
            expect(chatReport).toHaveProperty('iouReportID');

            // Then one of them should be an IOU report with relevant properties
            iouReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.IOU);
            expect(iouReport).toBeTruthy();
            expect(iouReport).toHaveProperty('reportID');
            expect(iouReport).toHaveProperty('chatReportID');

            // Then their IDs should reference each other
            expect(chatReport?.iouReportID).toBe(iouReport?.reportID);
            expect(iouReport?.chatReportID).toBe(chatReport?.reportID);

            // Storing IOU Report ID for further reference
            IOU_REPORT_ID = chatReport?.iouReportID;
            IOU_REPORT = iouReport;

            await waitForBatchedUpdates();

            // When fetching all report actions from Onyx
            const allReportActions = await new Promise<OnyxCollection<ReportActions>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                    callback: (actions) => {
                        connection.unsubscribe();
                        resolve(actions);
                    },
                });
            });

            // Then we should find an IOU action with specific properties
            const reportActionsForIOUReport = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.iouReportID}`];
            createIOUAction = Object.values(reportActionsForIOUReport ?? {}).find((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                isMoneyRequestAction(reportAction),
            );
            expect(createIOUAction).toBeTruthy();
            expect(createIOUAction?.reportID).toBe(iouReport?.reportID);
            const transactionThread = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${createIOUAction?.childReportID}`);
            if (!transactionThread) {
                throw new Error('Expected the transaction thread report to exist');
            }
            thread = transactionThread;

            // When fetching all transactions from Onyx
            let allTransactions: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (val) => {
                    allTransactions = val;
                },
            });

            // Then we should find a specific transaction with relevant properties
            transaction = Object.values(allTransactions ?? {}).find((t) => t);
            expect(transaction).toBeTruthy();
            expect(transaction?.amount).toBe(amount);
            expect(transaction?.reportID).toBe(iouReport?.reportID);
            expect(createIOUAction && getOriginalMessage(createIOUAction)?.IOUTransactionID).toBe(transaction?.transactionID);
        });

        afterEach(PusherHelper.teardown);

        it('delete an expense (IOU Action and transaction) successfully', async () => {
            // Given the fetch operations are paused and an expense is initiated
            mockFetch?.pause?.();

            if (transaction && createIOUAction) {
                // When the expense is deleted
                deleteMoneyRequest({
                    iouReportNameValuePairs: undefined,
                    isArchivedIOUReport: false,
                    transactionThreadReportActions: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    transactionID: transaction?.transactionID,
                    reportAction: createIOUAction,
                    transactions: {},
                    violations: {},
                    iouReport,
                    iouReportTransactions: transaction ? [transaction] : [],
                    chatReport,
                    transactionThreadReport: thread,
                    isChatIOUReportArchived: true,
                    allTransactionViolationsParam: {},
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    currentUserEmail: TEST_USER_LOGIN,
                });
            }
            await waitForBatchedUpdates();

            // Then we check if the IOU report action is removed from the report actions collection
            let reportActionsForReport = await new Promise<OnyxCollection<ReportAction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
                    callback: (actionsForReport) => {
                        connection.unsubscribe();
                        resolve(actionsForReport);
                    },
                });
            });

            createIOUAction = Object.values(reportActionsForReport ?? {}).find((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                isMoneyRequestAction(reportAction),
            );
            // Then the IOU Action should be truthy for offline support.
            expect(createIOUAction).toBeTruthy();

            // Then we check if the transaction is removed from the transactions collection
            const t = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction?.transactionID}`,
                    callback: (transactionResult) => {
                        connection.unsubscribe();
                        resolve(transactionResult);
                    },
                });
            });

            expect(t).toBeTruthy();
            expect(t?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

            // Given fetch operations are resumed
            mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then we recheck the IOU report action from the report actions collection
            reportActionsForReport = await new Promise<OnyxCollection<ReportAction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
                    callback: (actionsForReport) => {
                        connection.unsubscribe();
                        resolve(actionsForReport);
                    },
                });
            });

            createIOUAction = Object.values(reportActionsForReport ?? {}).find((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                isMoneyRequestAction(reportAction),
            );
            expect(createIOUAction).toBeFalsy();

            // Then we recheck the transaction from the transactions collection
            const tr = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction?.transactionID}`,
                    callback: (transactionResult) => {
                        connection.unsubscribe();
                        resolve(transactionResult);
                    },
                });
            });

            expect(tr).toBeFalsy();
        });

        it.each([
            ['right away', false],
            ['behind a write barrier that opens after the edit succeeds', true],
        ])('does not leave the expense stuck as pending when the delete sent %s fails after an earlier edit succeeded', async (_when, hasWriteBarrier) => {
            if (!transaction || !createIOUAction) {
                throw new Error('Expected the expense and its IOU action to exist');
            }

            // Given an amount edit that is still pending when the expense is deleted
            mockFetch.mockAPICommand(WRITE_COMMANDS.DELETE_MONEY_REQUEST, () => ({jsonCode: 400}));
            mockFetch.pause();
            updateMoneyRequestAmountAndCurrency({
                iouReportTransactions: [],
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                transactionID: transaction.transactionID,
                transaction,
                transactions: {},
                transactionThreadReport: thread,
                parentReport: iouReport,
                iouReportOwnerLogin: undefined,
                transactionViolations: {},
                reportPolicyTags: undefined,
                amount: 20000,
                currency: CONST.CURRENCY.USD,
                taxAmount: 0,
                taxCode: '',
                taxValue: '',
                policy: undefined,
                policyTagList: {},
                policyCategories: {},
                currentUserAccountIDParam: TEST_USER_ACCOUNT_ID,
                currentUserEmailParam: TEST_USER_LOGIN,
                delegateAccountID: undefined,
                isASAPSubmitBetaEnabled: false,
                policyRecentlyUsedCurrencies: [],
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });
            await waitForBatchedUpdates();
            const editedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
            expect(editedTransaction?.pendingFields?.amount).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the expense is deleted and the edit succeeds, before the barrier opens if there is one
            const {promise: barrierOpened, resolve: openBarrier} = Promise.withResolvers<void>();
            deleteMoneyRequest({
                iouReportNameValuePairs: undefined,
                transactionThreadReportActions: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionID: transaction.transactionID,
                reportAction: createIOUAction,
                transactions: {},
                violations: {},
                iouReport,
                iouReportTransactions: editedTransaction ? [editedTransaction] : [],
                chatReport,
                transactionThreadReport: thread,
                isChatIOUReportArchived: false,
                isArchivedIOUReport: false,
                allTransactionViolationsParam: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                currentUserEmail: TEST_USER_LOGIN,
                writeBarrier: hasWriteBarrier ? () => barrierOpened : undefined,
            });
            await waitForBatchedUpdates();
            await mockFetch.resume();
            await waitForBatchedUpdates();
            const savedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
            expect(savedTransaction?.pendingFields?.amount).toBeFalsy();

            // And the delete fails
            openBarrier();
            await waitForBatchedUpdates();

            // Then the expense is restored with the edited amount and nothing pending
            const restoredTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`);
            expect(restoredTransaction?.pendingAction).toBeFalsy();
            expect(restoredTransaction?.pendingFields?.amount).toBeFalsy();
            expect(restoredTransaction?.modifiedAmount).toBe(editedTransaction?.modifiedAmount);
        });

        it('delete the IOU report when there are no expenses left in the IOU report', async () => {
            // Given an IOU report and a paused fetch state
            mockFetch?.pause?.();

            if (transaction && createIOUAction) {
                // When the IOU expense is deleted
                deleteMoneyRequest({
                    iouReportNameValuePairs: undefined,
                    isArchivedIOUReport: false,
                    transactionThreadReportActions: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    transactionID: transaction?.transactionID,
                    reportAction: createIOUAction,
                    transactions: {},
                    violations: {},
                    iouReport,
                    iouReportTransactions: transaction ? [transaction] : [],
                    chatReport,
                    transactionThreadReport: thread,
                    isChatIOUReportArchived: true,
                    allTransactionViolationsParam: {},
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    currentUserEmail: TEST_USER_LOGIN,
                });
            }
            await waitForBatchedUpdates();

            let report = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`,
                    callback: (res) => {
                        connection.unsubscribe();
                        resolve(res);
                    },
                });
            });

            // Then the report should be truthy for offline support
            expect(report).toBeTruthy();

            // Given the resumed fetch state
            mockFetch?.resume?.();
            await waitForBatchedUpdates();

            report = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`,
                    callback: (res) => {
                        connection.unsubscribe();
                        resolve(res);
                    },
                });
            });

            // Then the report should be falsy so that there is no trace of the expense.
            expect(report).toBeFalsy();
        });

        it('does not delete the IOU report when there are expenses left in the IOU report', async () => {
            // Given multiple expenses on an IOU report
            requestMoney({
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                isVendorMatchingBetaEnabled: false,
                conciergeChat: undefined,
                report: chatReport,
                participantParams: {
                    payeeEmail: TEST_USER_LOGIN,
                    payeeAccountID: TEST_USER_ACCOUNT_ID,
                    participant: {login: RORY_EMAIL, accountID: RORY_ACCOUNT_ID},
                },
                transactionParams: {
                    amount,
                    attendees: [],
                    currency: CONST.CURRENCY.USD,
                    created: '',
                    merchant: '',
                    comment,
                },
                shouldGenerateTransactionThreadReport: true,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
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

            await waitForBatchedUpdates();

            // When we attempt to delete an expense from the IOU report
            mockFetch?.pause?.();
            if (transaction && createIOUAction) {
                deleteMoneyRequest({
                    iouReportNameValuePairs: undefined,
                    isArchivedIOUReport: false,
                    isChatIOUReportArchived: false,
                    transactionThreadReportActions: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    transactionID: transaction?.transactionID,
                    reportAction: createIOUAction,
                    transactions: {},
                    violations: {},
                    iouReport,
                    iouReportTransactions: await getReportTransactionsFromOnyx(iouReport?.reportID),
                    chatReport,
                    transactionThreadReport: thread,
                    allTransactionViolationsParam: {},
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    currentUserEmail: TEST_USER_LOGIN,
                });
            }
            await waitForBatchedUpdates();

            // Then expect that the IOU report still exists
            let allReports = await new Promise<OnyxCollection<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT,
                    callback: (reports) => {
                        connection.unsubscribe();
                        resolve(reports);
                    },
                });
            });

            await waitForBatchedUpdates();

            iouReport = Object.values(allReports ?? {}).find((report) => isIOUReport(report));
            expect(iouReport).toBeTruthy();
            expect(iouReport).toHaveProperty('reportID');
            expect(iouReport).toHaveProperty('chatReportID');

            // Given the resumed fetch state
            await mockFetch?.resume?.();

            allReports = await new Promise<OnyxCollection<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT,
                    callback: (reports) => {
                        connection.unsubscribe();
                        resolve(reports);
                    },
                });
            });
            // Then expect that the IOU report still exists
            iouReport = Object.values(allReports ?? {}).find((report) => isIOUReport(report));
            expect(iouReport).toBeTruthy();
            expect(iouReport).toHaveProperty('reportID');
            expect(iouReport).toHaveProperty('chatReportID');
        });

        it('cleanUpMoneyRequest forwards the reports and report actions parameters to clearAllRelatedReportActionErrors', async () => {
            // Given a second expense on the IOU report, so the report is not deleted and the error
            // clearing runs synchronously instead of inside the navigation transition callback
            requestMoney({
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                isVendorMatchingBetaEnabled: false,
                conciergeChat: undefined,
                report: chatReport,
                participantParams: {
                    payeeEmail: TEST_USER_LOGIN,
                    payeeAccountID: TEST_USER_ACCOUNT_ID,
                    participant: {login: RORY_EMAIL, accountID: RORY_ACCOUNT_ID},
                },
                transactionParams: {
                    amount,
                    attendees: [],
                    currency: CONST.CURRENCY.USD,
                    created: '',
                    merchant: '',
                    comment,
                },
                shouldGenerateTransactionThreadReport: true,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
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
            await waitForBatchedUpdates();

            // Given a spy on the error-clearing function and the report hierarchy and report actions a component caller would pass
            const spy = jest.spyOn(ClearReportActionErrorsActions, 'clearAllRelatedReportActionErrors');
            const parentHierarchicalReports = {
                [`${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`]: {parentReportID: iouReport?.parentReportID, parentReportActionID: iouReport?.parentReportActionID},
            };
            const relatedReportActions = createIOUAction ? {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`]: {[createIOUAction.reportActionID]: createIOUAction}} : undefined;

            // When cleaning up the expense with the parentHierarchicalReports and relatedReportActions parameters supplied
            if (transaction && createIOUAction && iouReport?.reportID) {
                cleanUpMoneyRequest({
                    transactionID: transaction.transactionID,
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    reportAction: createIOUAction,
                    reportID: iouReport.reportID,
                    transactionThreadReport: thread,
                    iouReport,
                    iouReportTransactions: await getReportTransactionsFromOnyx(iouReport.reportID),
                    chatReport,
                    isChatIOUReportArchived: false,
                    originalReportID: iouReport.reportID,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    isOffline: false,
                    isSingleTransactionView: true,
                    parentHierarchicalReports,
                    relatedReportActions,
                    iouReportNameValuePairs: undefined,
                });
            }
            await waitForBatchedUpdates();

            // Then both parameters should be forwarded so the walk reads the caller's data instead of the module-level fallback
            expect(spy).toHaveBeenCalledWith(
                expect.objectContaining({reportID: iouReport?.reportID, isOffline: false, reports: parentHierarchicalReports, reportActions: relatedReportActions}),
            );
            spy.mockRestore();
        });

        it('delete the transaction thread if there are no visible comments in the thread', async () => {
            // Given all promises are resolved
            await waitForBatchedUpdates();
            jest.advanceTimersByTime(10);

            // Given a transaction thread
            thread = buildTransactionThread(createIOUAction, iouReport, TEST_USER_ACCOUNT_ID);

            expect(thread.participants).toStrictEqual(expectedTransactionThreadParticipants);

            Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${thread.reportID}`,
                callback: (val) => (reportActions = val),
            });

            await waitForBatchedUpdates();

            jest.advanceTimersByTime(10);

            // Given User logins from the participant accounts
            const allPersonalDetails = await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST);
            const participantAccountIDs = Object.keys(thread.participants ?? {}).map(Number);
            const participants = participantAccountIDs.flatMap((accountID) => {
                const login = allPersonalDetails?.[accountID]?.login;
                return login ? [{login, accountID, accountIDForOptimisticData: accountID}] : [];
            });
            // When Opening a thread report with the given details
            openReport({
                conciergeChat: undefined,
                hasReportActions: true,
                reportID: thread.reportID,
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: undefined,
                participants,
                personalDetails: allPersonalDetails,
                newReportObject: thread,
                parentReportActionID: createIOUAction?.reportActionID,
                currentUserAccountID: RORY_ACCOUNT_ID,
            });
            await waitForBatchedUpdates();

            // Then The iou action has the transaction report id as a child report ID
            const allReportActions = await new Promise<OnyxCollection<ReportActions>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                    callback: (actions) => {
                        connection.unsubscribe();
                        resolve(actions);
                    },
                });
            });
            const reportActionsForIOUReport = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.iouReportID}`];
            createIOUAction = Object.values(reportActionsForIOUReport ?? {}).find((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                isMoneyRequestAction(reportAction),
            );
            expect(createIOUAction?.childReportID).toBe(thread.reportID);

            await waitForBatchedUpdates();

            // Given Fetch is paused and timers have advanced
            mockFetch?.pause?.();
            jest.advanceTimersByTime(10);

            if (transaction && createIOUAction) {
                // When Deleting an expense
                deleteMoneyRequest({
                    iouReportNameValuePairs: undefined,
                    isArchivedIOUReport: false,
                    isChatIOUReportArchived: false,
                    transactionThreadReportActions: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    transactionID: transaction?.transactionID,
                    reportAction: createIOUAction,
                    transactions: {},
                    violations: {},
                    iouReport,
                    iouReportTransactions: transaction ? [transaction] : [],
                    chatReport,
                    transactionThreadReport: thread,
                    allTransactionViolationsParam: {},
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    currentUserEmail: TEST_USER_LOGIN,
                });
            }
            await waitForBatchedUpdates();

            // Then The report for the given thread ID does not exist
            let report = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`,
                    callback: (reportData) => {
                        connection.unsubscribe();
                        resolve(reportData);
                    },
                });
            });

            expect(report?.reportID).toBeFalsy();
            mockFetch?.resume?.();

            // Then After resuming fetch, the report for the given thread ID still does not exist
            report = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`,
                    callback: (reportData) => {
                        connection.unsubscribe();
                        resolve(reportData);
                    },
                });
            });

            expect(report?.reportID).toBeFalsy();
        });

        it('delete the transaction thread if there are only changelogs (i.e. MODIFIED_EXPENSE actions) in the thread', async () => {
            // Given all promises are resolved
            await waitForBatchedUpdates();
            jest.advanceTimersByTime(10);

            // Given a transaction thread
            thread = buildTransactionThread(createIOUAction, iouReport, TEST_USER_ACCOUNT_ID);

            Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${thread.reportID}`,
                callback: (val) => (reportActions = val),
            });

            await waitForBatchedUpdates();

            jest.advanceTimersByTime(10);

            // Given User logins from the participant accounts
            const allPersonalDetails = await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST);
            const participantAccountIDs = Object.keys(thread.participants ?? {}).map(Number);
            const participants = participantAccountIDs.flatMap((accountID) => {
                const login = allPersonalDetails?.[accountID]?.login;
                return login ? [{login, accountID, accountIDForOptimisticData: accountID}] : [];
            });

            // When Opening a thread report with the given details
            openReport({
                conciergeChat: undefined,
                hasReportActions: true,
                reportID: thread.reportID,
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: undefined,
                participants,
                personalDetails: allPersonalDetails,
                newReportObject: thread,
                parentReportActionID: createIOUAction?.reportActionID,
                currentUserAccountID: RORY_ACCOUNT_ID,
            });
            await waitForBatchedUpdates();

            // Then The iou action has the transaction report id as a child report ID
            const allReportActions = await new Promise<OnyxCollection<ReportActions>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                    callback: (actions) => {
                        connection.unsubscribe();
                        resolve(actions);
                    },
                });
            });
            const reportActionsForIOUReport = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.iouReportID}`];
            createIOUAction = Object.values(reportActionsForIOUReport ?? {}).find((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                isMoneyRequestAction(reportAction),
            );

            expect(createIOUAction?.childReportID).toBe(thread.reportID);

            await waitForBatchedUpdates();

            jest.advanceTimersByTime(10);
            if (transaction && createIOUAction) {
                updateMoneyRequestAmountAndCurrency({
                    parentReportNameValuePairs: undefined,
                    translate: translateLocal,
                    isVendorMatchingBetaEnabled: false,
                    transactionID: transaction.transactionID,
                    transaction,
                    transactions: {},
                    transactionThreadReport: thread,
                    parentReport: iouReport,
                    iouReportOwnerLogin: undefined,
                    iouReportTransactions: [],
                    transactionViolations: {},
                    reportPolicyTags: undefined,
                    amount: 20000,
                    currency: CONST.CURRENCY.USD,
                    taxAmount: 0,
                    taxCode: '',
                    taxValue: '',
                    policy: {
                        id: '123',
                        role: CONST.POLICY.ROLE.USER,
                        type: CONST.POLICY.TYPE.TEAM,
                        name: '',
                        owner: '',
                        outputCurrency: '',
                    },
                    policyTagList: {},
                    policyCategories: {},
                    currentUserAccountIDParam: 123,
                    currentUserEmailParam: 'existing@example.com',
                    delegateAccountID: undefined,
                    isASAPSubmitBetaEnabled: false,
                    policyRecentlyUsedCurrencies: [],
                    isTrackIntentUser: false,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    getCurrencySymbol: getCurrencySymbolLocal,
                    rules: undefined,
                });
            }
            await waitForBatchedUpdates();

            // Verify there are two actions (created + changelog)
            expect(Object.values(reportActions ?? {}).length).toBe(2);

            // Fetch the updated IOU Action from Onyx
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
                    callback: (reportActionsForReport) => {
                        connection.unsubscribe();
                        createIOUAction = Object.values(reportActionsForReport ?? {}).find((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                            isMoneyRequestAction(reportAction),
                        );
                        resolve();
                    },
                });
            });

            if (transaction && createIOUAction) {
                // When Deleting an expense
                deleteMoneyRequest({
                    iouReportNameValuePairs: undefined,
                    isArchivedIOUReport: false,
                    isChatIOUReportArchived: false,
                    transactionThreadReportActions: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    transactionID: transaction?.transactionID,
                    reportAction: createIOUAction,
                    transactions: {},
                    violations: {},
                    iouReport,
                    iouReportTransactions: transaction ? [transaction] : [],
                    chatReport,
                    transactionThreadReport: thread,
                    allTransactionViolationsParam: {},
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    currentUserEmail: TEST_USER_LOGIN,
                });
            }
            await waitForBatchedUpdates();

            // Then, the report for the given thread ID does not exist
            const report = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`,
                    callback: (reportData) => {
                        connection.unsubscribe();
                        resolve(reportData);
                    },
                });
            });

            expect(report?.reportID).toBeFalsy();
        });

        it('should delete the transaction thread regardless of whether there are visible comments in the thread.', async () => {
            // Given initial environment is set up
            await waitForBatchedUpdates();

            // Given a transaction thread
            thread = buildTransactionThread(createIOUAction, iouReport, TEST_USER_ACCOUNT_ID);

            expect(thread.participants).toEqual(expectedTransactionThreadParticipants);

            const allPersonalDetails = await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST);
            const participantAccountIDs = Object.keys(thread.participants ?? {}).map(Number);
            jest.advanceTimersByTime(10);
            const participants = participantAccountIDs.flatMap((accountID) => {
                const login = allPersonalDetails?.[accountID]?.login;
                return login ? [{login, accountID, accountIDForOptimisticData: accountID}] : [];
            });
            openReport({
                conciergeChat: undefined,
                hasReportActions: true,
                reportID: thread.reportID,
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: undefined,
                participants,
                personalDetails: allPersonalDetails,
                newReportObject: thread,
                parentReportActionID: createIOUAction?.reportActionID,
                currentUserAccountID: RORY_ACCOUNT_ID,
            });
            await waitForBatchedUpdates();

            Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${thread.reportID}`,
                callback: (val) => (reportActions = val),
            });
            await waitForBatchedUpdates();

            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        expect(report).toBeTruthy();
                        resolve();
                    },
                });
            });

            jest.advanceTimersByTime(10);

            // When a comment is added
            addComment({
                report: thread,
                notifyReportID: thread.reportID,
                ancestors: [],
                text: 'Testing a comment',
                timezoneParam: CONST.DEFAULT_TIME_ZONE,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                conciergeReportID: undefined,
            });
            await waitForBatchedUpdates();

            // Then comment details should match the expected report action
            const resultAction = Object.values(reportActions ?? {}).find((reportAction) => reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT);
            reportActionID = resultAction?.reportActionID;
            expect(resultAction?.message).toEqual(REPORT_ACTION.message);
            expect(resultAction?.person).toEqual(REPORT_ACTION.person);

            await waitForBatchedUpdates();

            // Then the report should have 2 actions
            expect(Object.values(reportActions ?? {}).length).toBe(2);
            const resultActionAfter = reportActionID ? reportActions?.[reportActionID] : undefined;
            expect(resultActionAfter?.pendingAction).toBeUndefined();

            mockFetch?.pause?.();

            const allReportActions = await new Promise<OnyxCollection<ReportActions>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                    callback: (actions) => {
                        connection.unsubscribe();
                        resolve(actions);
                    },
                });
            });

            const reportActionsForIOUReport = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.iouReportID}`];
            createIOUAction = Object.values(reportActionsForIOUReport ?? {}).find(
                (reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> => reportAction.reportActionID === createIOUAction?.reportActionID,
            );

            if (transaction && createIOUAction) {
                // When deleting expense
                deleteMoneyRequest({
                    iouReportNameValuePairs: undefined,
                    isArchivedIOUReport: false,
                    isChatIOUReportArchived: false,
                    transactionThreadReportActions: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    transactionID: transaction?.transactionID,
                    reportAction: createIOUAction,
                    transactions: {},
                    violations: {},
                    iouReport,
                    iouReportTransactions: transaction ? [transaction] : [],
                    chatReport,
                    transactionThreadReport: thread,
                    allTransactionViolationsParam: {},
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    currentUserEmail: TEST_USER_LOGIN,
                });
            }
            await waitForBatchedUpdates();

            // Then the transaction thread report should be ready to be deleted
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        expect(report?.reportID).toBeFalsy();
                        resolve();
                    },
                });
            });

            // When fetch resumes
            // Then the transaction thread report should be deleted
            mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then the transaction thread report should be deleted
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        expect(report).toBeFalsy();
                        resolve();
                    },
                });
            });
        });

        it('update the moneyRequestPreview to show [Deleted expense] when appropriate', async () => {
            await waitForBatchedUpdates();

            // Given a thread report

            jest.advanceTimersByTime(10);
            thread = buildTransactionThread(createIOUAction, iouReport, TEST_USER_ACCOUNT_ID);

            expect(thread.participants).toStrictEqual(expectedTransactionThreadParticipants);

            Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${thread.reportID}`,
                callback: (val) => (reportActions = val),
            });
            await waitForBatchedUpdates();

            jest.advanceTimersByTime(10);
            const allPersonalDetails = await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST);
            const participantAccountIDs = Object.keys(thread.participants ?? {}).map(Number);
            const participants = participantAccountIDs.flatMap((accountID) => {
                const login = allPersonalDetails?.[accountID]?.login;
                return login ? [{login, accountID, accountIDForOptimisticData: accountID}] : [];
            });
            openReport({
                conciergeChat: undefined,
                hasReportActions: true,
                reportID: thread.reportID,
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: undefined,
                participants,
                personalDetails: allPersonalDetails,
                newReportObject: thread,
                parentReportActionID: createIOUAction?.reportActionID,
                currentUserAccountID: RORY_ACCOUNT_ID,
            });

            await waitForBatchedUpdates();

            const allReportActions = await new Promise<OnyxCollection<ReportActions>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                    callback: (actions) => {
                        connection.unsubscribe();
                        resolve(actions);
                    },
                });
            });

            const reportActionsForIOUReport = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.iouReportID}`];
            createIOUAction = Object.values(reportActionsForIOUReport ?? {}).find((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                isMoneyRequestAction(reportAction),
            );
            expect(createIOUAction?.childReportID).toBe(thread.reportID);

            await waitForBatchedUpdates();

            // Given an added comment to the thread report

            jest.advanceTimersByTime(10);

            addComment({
                report: thread,
                notifyReportID: thread.reportID,
                ancestors: [],
                text: 'Testing a comment',
                timezoneParam: CONST.DEFAULT_TIME_ZONE,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                conciergeReportID: undefined,
            });
            await waitForBatchedUpdates();

            // Fetch the updated IOU Action from Onyx due to addition of comment to transaction thread.
            // This needs to be fetched as `deleteMoneyRequest` depends on `childVisibleActionCount` in `createIOUAction`.
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
                    callback: (reportActionsForReport) => {
                        connection.unsubscribe();
                        createIOUAction = Object.values(reportActionsForReport ?? {}).find((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                            isMoneyRequestAction(reportAction),
                        );
                        resolve();
                    },
                });
            });

            let resultAction = Object.values(reportActions ?? {}).find((reportAction) => reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT);
            reportActionID = resultAction?.reportActionID;

            expect(resultAction?.message).toEqual(REPORT_ACTION.message);
            expect(resultAction?.person).toEqual(REPORT_ACTION.person);
            expect(resultAction?.pendingAction).toBeUndefined();

            await waitForBatchedUpdates();

            // Verify there are three actions (created + addcomment) and our optimistic comment has been removed
            expect(Object.values(reportActions ?? {}).length).toBe(2);

            let resultActionAfterUpdate = reportActionID ? reportActions?.[reportActionID] : undefined;

            // Verify that our action is no longer in the loading state
            expect(resultActionAfterUpdate?.pendingAction).toBeUndefined();

            await waitForBatchedUpdates();

            // Given an added comment to the IOU report

            Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${IOU_REPORT_ID}`,
                callback: (val) => (reportActions = val),
            });
            await waitForBatchedUpdates();

            jest.advanceTimersByTime(10);

            if (IOU_REPORT_ID) {
                addComment({
                    report: IOU_REPORT,
                    notifyReportID: IOU_REPORT_ID,
                    ancestors: [],
                    text: 'Testing a comment',
                    timezoneParam: CONST.DEFAULT_TIME_ZONE,
                    currentUserAccountID: RORY_ACCOUNT_ID,
                    delegateAccountID: undefined,
                    conciergeReportID: undefined,
                });
            }
            await waitForBatchedUpdates();

            resultAction = Object.values(reportActions ?? {}).find((reportAction) => reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT);
            reportActionID = resultAction?.reportActionID;

            expect(resultAction?.message).toEqual(REPORT_ACTION.message);
            expect(resultAction?.person).toEqual(REPORT_ACTION.person);
            expect(resultAction?.pendingAction).toBeUndefined();

            await waitForBatchedUpdates();

            // Verify there are three actions (created + iou + addcomment) and our optimistic comment has been removed
            expect(Object.values(reportActions ?? {}).length).toBe(3);

            resultActionAfterUpdate = reportActionID ? reportActions?.[reportActionID] : undefined;

            // Verify that our action is no longer in the loading state
            expect(resultActionAfterUpdate?.pendingAction).toBeUndefined();

            mockFetch?.pause?.();
            if (transaction && createIOUAction) {
                // When we delete the expense
                deleteMoneyRequest({
                    iouReportNameValuePairs: undefined,
                    isArchivedIOUReport: false,
                    transactionThreadReportActions: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    transactionID: transaction.transactionID,
                    reportAction: createIOUAction,
                    transactions: {},
                    violations: {},
                    iouReport,
                    iouReportTransactions: transaction ? [transaction] : [],
                    chatReport,
                    transactionThreadReport: thread,
                    isChatIOUReportArchived: false,
                    allTransactionViolationsParam: {},
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    currentUserEmail: TEST_USER_LOGIN,
                });
            }
            await waitForBatchedUpdates();

            // Then we expect the moneyRequestPreview to show [Deleted expense]

            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
                    callback: (reportActionsForReport) => {
                        connection.unsubscribe();
                        createIOUAction = Object.values(reportActionsForReport ?? {}).find((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                            isMoneyRequestAction(reportAction),
                        );
                        expect(getReportActionMessage(createIOUAction)?.isDeletedParentAction).toBeTruthy();
                        resolve();
                    },
                });
            });

            // When we resume fetch
            mockFetch?.resume?.();

            // Then we expect the moneyRequestPreview to show [Deleted expense]

            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
                    callback: (reportActionsForReport) => {
                        connection.unsubscribe();
                        createIOUAction = Object.values(reportActionsForReport ?? {}).find((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                            isMoneyRequestAction(reportAction),
                        );
                        expect(getReportActionMessage(createIOUAction)?.isDeletedParentAction).toBeTruthy();
                        resolve();
                    },
                });
            });
        });

        it('update IOU report and reportPreview with new totals and messages if the IOU report is not deleted', async () => {
            await waitForBatchedUpdates();
            Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`,
                callback: (val) => (iouReport = val),
            });
            await waitForBatchedUpdates();

            // Given a second expense in addition to the first one

            jest.advanceTimersByTime(10);
            const amount2 = 20000;
            const comment2 = 'Send me money please 2';
            if (chatReport) {
                requestMoney({
                    personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                    isVendorMatchingBetaEnabled: false,
                    conciergeChat: undefined,
                    report: chatReport,
                    participantParams: {
                        payeeEmail: TEST_USER_LOGIN,
                        payeeAccountID: TEST_USER_ACCOUNT_ID,
                        participant: {login: RORY_EMAIL, accountID: RORY_ACCOUNT_ID},
                    },
                    transactionParams: {
                        amount: amount2,
                        attendees: [],
                        currency: CONST.CURRENCY.USD,
                        created: '',
                        merchant: '',
                        comment: comment2,
                    },
                    shouldGenerateTransactionThreadReport: true,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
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

            await waitForBatchedUpdates();

            // Then we expect the IOU report and reportPreview to update with new totals

            expect(iouReport).toBeTruthy();
            expect(iouReport).toHaveProperty('reportID');
            expect(iouReport).toHaveProperty('chatReportID');
            expect(iouReport?.total).toBe(30000);

            const iouPreview = chatReport?.reportID && iouReport?.reportID ? getReportPreviewReportAction(chatReport.reportID, iouReport.reportID) : undefined;
            expect(iouPreview).toBeTruthy();
            expect(getReportActionText(iouPreview)).toBe('rory@expensifail.com owes $300.00');

            // When we delete the first expense
            mockFetch?.pause?.();
            jest.advanceTimersByTime(10);
            if (transaction && createIOUAction) {
                deleteMoneyRequest({
                    iouReportNameValuePairs: undefined,
                    isArchivedIOUReport: false,
                    transactionThreadReportActions: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    transactionID: transaction.transactionID,
                    reportAction: createIOUAction,
                    transactions: {},
                    violations: {},
                    iouReport,
                    iouReportTransactions: await getReportTransactionsFromOnyx(iouReport?.reportID),
                    chatReport,
                    transactionThreadReport: thread,
                    isChatIOUReportArchived: false,
                    allTransactionViolationsParam: {},
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    currentUserEmail: TEST_USER_LOGIN,
                });
            }
            await waitForBatchedUpdates();

            // Then we expect the IOU report and reportPreview to update with new totals

            expect(iouReport).toBeTruthy();
            expect(iouReport).toHaveProperty('reportID');
            expect(iouReport).toHaveProperty('chatReportID');
            expect(iouReport?.total).toBe(20000);

            // When we resume
            mockFetch?.resume?.();

            // Then we expect the IOU report and reportPreview to update with new totals
            expect(iouReport).toBeTruthy();
            expect(iouReport).toHaveProperty('reportID');
            expect(iouReport).toHaveProperty('chatReportID');
            expect(iouReport?.total).toBe(20000);
        });

        it('navigate the user correctly to the iou Report when appropriate', async () => {
            // Given multiple expenses on an IOU report
            requestMoney({
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                isVendorMatchingBetaEnabled: false,
                conciergeChat: undefined,
                report: chatReport,
                participantParams: {
                    payeeEmail: TEST_USER_LOGIN,
                    payeeAccountID: TEST_USER_ACCOUNT_ID,
                    participant: {login: RORY_EMAIL, accountID: RORY_ACCOUNT_ID},
                },
                transactionParams: {
                    amount,
                    attendees: [],
                    currency: CONST.CURRENCY.USD,
                    created: '',
                    merchant: '',
                    comment,
                },
                shouldGenerateTransactionThreadReport: true,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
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
            await waitForBatchedUpdates();

            // Given a thread report
            jest.advanceTimersByTime(10);
            thread = buildTransactionThread(createIOUAction, iouReport, TEST_USER_ACCOUNT_ID);

            expect(thread.participants).toStrictEqual(expectedTransactionThreadParticipants);

            jest.advanceTimersByTime(10);
            const allPersonalDetails = await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST);
            const participantAccountIDs = Object.keys(thread.participants ?? {}).map(Number);
            const participants = participantAccountIDs.flatMap((accountID) => {
                const login = allPersonalDetails?.[accountID]?.login;
                return login ? [{login, accountID, accountIDForOptimisticData: accountID}] : [];
            });
            openReport({
                conciergeChat: undefined,
                hasReportActions: true,
                reportID: thread.reportID,
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: undefined,
                participants,
                personalDetails: allPersonalDetails,
                newReportObject: thread,
                parentReportActionID: createIOUAction?.reportActionID,
                currentUserAccountID: RORY_ACCOUNT_ID,
            });
            await waitForBatchedUpdates();

            const allReportActions = await new Promise<OnyxCollection<ReportActions>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                    callback: (actions) => {
                        connection.unsubscribe();
                        resolve(actions);
                    },
                });
            });

            const reportActionsForIOUReport = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.iouReportID}`];
            createIOUAction = Object.values(reportActionsForIOUReport ?? {}).find((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                isMoneyRequestAction(reportAction),
            );
            expect(createIOUAction?.childReportID).toBe(thread.reportID);

            // When we delete the expense, we should not delete the IOU report
            mockFetch?.pause?.();

            let navigateToAfterDelete;
            if (transaction && createIOUAction) {
                navigateToAfterDelete = deleteMoneyRequest({
                    iouReportNameValuePairs: undefined,
                    isArchivedIOUReport: false,
                    isChatIOUReportArchived: false,
                    transactionThreadReportActions: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    transactionID: transaction.transactionID,
                    reportAction: createIOUAction,
                    transactions: {},
                    violations: {},
                    iouReport,
                    iouReportTransactions: await getReportTransactionsFromOnyx(iouReport?.reportID),
                    chatReport,
                    transactionThreadReport: thread,
                    isSingleTransactionView: true,
                    allTransactionViolationsParam: {},
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    currentUserEmail: TEST_USER_LOGIN,
                });
            }

            let allReports = await new Promise<OnyxCollection<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT,
                    callback: (reports) => {
                        connection.unsubscribe();
                        resolve(reports);
                    },
                });
            });

            iouReport = Object.values(allReports ?? {}).find((report) => isIOUReport(report));
            expect(iouReport).toBeTruthy();
            expect(iouReport).toHaveProperty('reportID');
            expect(iouReport).toHaveProperty('chatReportID');

            await mockFetch?.resume?.();

            allReports = await new Promise<OnyxCollection<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT,
                    callback: (reports) => {
                        connection.unsubscribe();
                        resolve(reports);
                    },
                });
            });

            iouReport = Object.values(allReports ?? {}).find((report) => isIOUReport(report));
            expect(iouReport).toBeTruthy();
            expect(iouReport).toHaveProperty('reportID');
            expect(iouReport).toHaveProperty('chatReportID');

            // Then we expect to navigate to the iou report
            expect(IOU_REPORT_ID).not.toBeUndefined();
            if (IOU_REPORT_ID) {
                expect(navigateToAfterDelete).toEqual(ROUTES.REPORT_WITH_ID.getRoute(IOU_REPORT_ID));
            }
        });

        it('navigate the user correctly to the chat Report when appropriate', () => {
            let navigateToAfterDelete;
            if (transaction && createIOUAction) {
                // When we delete the expense and we should delete the IOU report
                navigateToAfterDelete = deleteMoneyRequest({
                    iouReportNameValuePairs: undefined,
                    isArchivedIOUReport: false,
                    isChatIOUReportArchived: false,
                    transactionThreadReportActions: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    transactionID: transaction.transactionID,
                    reportAction: createIOUAction,
                    transactions: {},
                    violations: {},
                    iouReport,
                    iouReportTransactions: transaction ? [transaction] : [],
                    chatReport,
                    transactionThreadReport: thread,
                    allTransactionViolationsParam: {},
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    currentUserEmail: TEST_USER_LOGIN,
                });
            }
            // Then we expect to navigate to the chat report
            expect(chatReport?.reportID).not.toBeUndefined();

            if (chatReport?.reportID) {
                expect(navigateToAfterDelete).toEqual(ROUTES.REPORT_WITH_ID.getRoute(chatReport?.reportID));
            }
        });

        it('update reportPreview with childVisibleActionCount if the IOU report is not deleted', async () => {
            await waitForBatchedUpdates();
            Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`,
                callback: (val) => (iouReport = val),
            });
            await waitForBatchedUpdates();

            // Given a second expense in addition to the first one

            jest.advanceTimersByTime(10);
            const amount2 = 20000;
            const comment2 = 'Send me money please 2';
            if (chatReport) {
                requestMoney({
                    personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                    isVendorMatchingBetaEnabled: false,
                    conciergeChat: undefined,
                    report: chatReport,
                    participantParams: {
                        payeeEmail: TEST_USER_LOGIN,
                        payeeAccountID: TEST_USER_ACCOUNT_ID,
                        participant: {login: RORY_EMAIL, accountID: RORY_ACCOUNT_ID},
                    },
                    transactionParams: {
                        amount: amount2,
                        attendees: [],
                        currency: CONST.CURRENCY.USD,
                        created: '',
                        merchant: '',
                        comment: comment2,
                    },
                    shouldGenerateTransactionThreadReport: true,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    isASAPSubmitBetaEnabled: false,
                    transactionViolations: {},
                    currentUserAccountIDParam: 123,
                    currentUserEmailParam: 'existing@example.com',
                    policyRecentlyUsedCurrencies: [],
                    quickAction: undefined,
                    isSelfTourViewed: false,
                    existingTransactionDraft: undefined,
                    personalDetails: {},
                    delegateAccountID: undefined,
                    isTrackIntentUser: false,
                    formatPhoneNumber,
                    rules: undefined,
                });
            }

            await waitForBatchedUpdates();

            // Then we expect the IOU report and reportPreview to update with new totals

            expect(iouReport).toBeTruthy();
            expect(iouReport).toHaveProperty('reportID');
            expect(iouReport).toHaveProperty('chatReportID');
            expect(iouReport?.total).toBe(30000);

            await waitForBatchedUpdates();

            // Given a transaction thread
            thread = buildTransactionThread(createIOUAction, iouReport, TEST_USER_ACCOUNT_ID);

            expect(thread.participants).toEqual(expectedTransactionThreadParticipants);

            const allPersonalDetails = await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST);
            const participantAccountIDs = Object.keys(thread.participants ?? {}).map(Number);
            jest.advanceTimersByTime(10);
            const participants = participantAccountIDs.flatMap((accountID) => {
                const login = allPersonalDetails?.[accountID]?.login;
                return login ? [{login, accountID, accountIDForOptimisticData: accountID}] : [];
            });
            openReport({
                conciergeChat: undefined,
                hasReportActions: true,
                reportID: thread.reportID,
                introSelected: TEST_INTRO_SELECTED,
                hasCompletedGuidedSetupFlow: undefined,
                participants,
                personalDetails: allPersonalDetails,
                newReportObject: thread,
                parentReportActionID: createIOUAction?.reportActionID,
                currentUserAccountID: RORY_ACCOUNT_ID,
            });
            await waitForBatchedUpdates();

            Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${thread.reportID}`,
                callback: (val) => (reportActions = val),
            });
            await waitForBatchedUpdates();

            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        expect(report).toBeTruthy();
                        resolve();
                    },
                });
            });

            jest.advanceTimersByTime(10);

            // When a comment is added
            let iouPreview = getReportPreviewReportAction(chatReport?.reportID, iouReport?.reportID);
            const ancestors = [];
            ancestors.push(...(iouReport && createIOUAction ? [{report: iouReport, reportAction: createIOUAction, shouldDisplayNewMarker: false}] : []));
            ancestors.push(...(chatReport && iouPreview ? [{report: chatReport, reportAction: iouPreview, shouldDisplayNewMarker: false}] : []));
            addComment({
                report: thread,
                notifyReportID: thread.reportID,
                ancestors,
                text: 'Testing a comment',
                timezoneParam: CONST.DEFAULT_TIME_ZONE,
                currentUserAccountID: CARLOS_ACCOUNT_ID,
                delegateAccountID: undefined,
                conciergeReportID: undefined,
            });
            await waitForBatchedUpdates();

            // Then comment details should match the expected report action
            const resultAction = Object.values(reportActions ?? {}).find((reportAction) => reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT);
            reportActionID = resultAction?.reportActionID;
            expect(resultAction?.message).toEqual(REPORT_ACTION.message);
            expect(resultAction?.person).toEqual(REPORT_ACTION.person);

            await waitForBatchedUpdates();

            // Then the childVisibleActionCount of createIOUAction and iouPreview should be increased by 1
            const allReportActions = await new Promise<OnyxCollection<ReportActions>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                    callback: (actions) => {
                        connection.unsubscribe();
                        resolve(actions);
                    },
                });
            });

            const reportActionsForIOUReport = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.iouReportID}`];
            createIOUAction = Object.values(reportActionsForIOUReport ?? {}).find(
                (reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                    isMoneyRequestAction(reportAction as ReportAction) && (reportAction as ReportAction).reportActionID === createIOUAction?.reportActionID,
            );
            expect(createIOUAction).toBeTruthy();
            expect(createIOUAction?.childVisibleActionCount).toEqual(1);
            expect(createIOUAction?.childCommenterCount).toEqual(1);

            iouPreview = getReportPreviewReportAction(chatReport?.reportID, iouReport?.reportID);
            expect(iouPreview).toBeTruthy();
            expect(iouPreview?.childVisibleActionCount).toEqual(1);
            expect(iouPreview?.childCommenterCount).toEqual(1);

            // When we delete the first expense
            mockFetch?.pause?.();
            jest.advanceTimersByTime(10);
            if (transaction && createIOUAction) {
                deleteMoneyRequest({
                    iouReportNameValuePairs: undefined,
                    isArchivedIOUReport: false,
                    isChatIOUReportArchived: false,
                    transactionThreadReportActions: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    transactionID: transaction.transactionID,
                    reportAction: createIOUAction,
                    transactions: {},
                    violations: {},
                    iouReport,
                    iouReportTransactions: await getReportTransactionsFromOnyx(iouReport?.reportID),
                    chatReport,
                    transactionThreadReport: thread,
                    allTransactionViolationsParam: {},
                    currentUserAccountID: TEST_USER_ACCOUNT_ID,
                    currentUserEmail: TEST_USER_LOGIN,
                });
            }

            await waitForBatchedUpdates();

            // Then we expect the reportPreview to update with new childVisibleActionCount

            iouPreview = getReportPreviewReportAction(chatReport?.reportID, iouReport?.reportID);
            expect(iouPreview).toBeTruthy();
            expect(iouPreview?.childVisibleActionCount).toEqual(0);
            expect(iouPreview?.childCommenterCount).toEqual(0);

            // When we resume
            mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then we expect the reportPreview to update with new childVisibleActionCount
            iouPreview = getReportPreviewReportAction(chatReport?.reportID, iouReport?.reportID);
            expect(iouPreview).toBeTruthy();
            expect(iouPreview?.childVisibleActionCount).toEqual(0);
            expect(iouPreview?.childCommenterCount).toEqual(0);
        });
    });

    describe('bulk deleteMoneyRequest', () => {
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@email.com';

        it('update IOU report total properly for bulk deletion of expenses', async () => {
            const expenseReport: Report = {
                ...createRandomReport(11, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                total: 30,
                currency: CONST.CURRENCY.USD,
                unheldTotal: 20,
                unheldNonReimbursableTotal: 20,
            };
            const transaction1: Transaction = {
                ...createRandomTransaction(1),
                amount: 10,
                comment: {hold: '123'},
                currency: CONST.CURRENCY.USD,
                reportID: expenseReport.reportID,
                reimbursable: true,
            };
            const moneyRequestAction1: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportID: expenseReport.reportID,
                childReportID: '1',
                originalMessage: {
                    amount: transaction1.amount,
                    currency: transaction1.currency,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                },
                message: undefined,
                previousMessage: undefined,
            };
            const transaction2: Transaction = {...createRandomTransaction(2), amount: 10, currency: CONST.CURRENCY.USD, reportID: expenseReport.reportID, reimbursable: false};
            const moneyRequestAction2: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportID: expenseReport.reportID,
                childReportID: '2',
                originalMessage: {
                    amount: transaction2.amount,
                    currency: transaction2.currency,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                },
                message: undefined,
                previousMessage: undefined,
            };
            const transaction3: Transaction = {...createRandomTransaction(3), amount: 10, currency: CONST.CURRENCY.USD, reportID: expenseReport.reportID, reimbursable: false};

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction1.transactionID}`, transaction1);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction2.transactionID}`, transaction2);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction3.transactionID}`, transaction3);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);

            const selectedTransactionIDs = [transaction1.transactionID, transaction2.transactionID];
            deleteMoneyRequest({
                iouReportNameValuePairs: undefined,
                isArchivedIOUReport: false,
                isChatIOUReportArchived: false,
                transactionThreadReportActions: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionID: transaction1.transactionID,
                reportAction: moneyRequestAction1,
                transactions: {},
                violations: {},
                iouReport: expenseReport,
                iouReportTransactions: [transaction1, transaction2, transaction3],
                chatReport: expenseReport,
                transactionThreadReport: undefined,
                transactionIDsPendingDeletion: [],
                selectedTransactionIDs,
                allTransactionViolationsParam: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                currentUserEmail: TEST_USER_LOGIN,
            });
            deleteMoneyRequest({
                iouReportNameValuePairs: undefined,
                isArchivedIOUReport: false,
                isChatIOUReportArchived: false,
                transactionThreadReportActions: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionID: transaction2.transactionID,
                reportAction: moneyRequestAction2,
                transactions: {},
                violations: {},
                iouReport: expenseReport,
                iouReportTransactions: [transaction1, transaction2, transaction3],
                chatReport: expenseReport,
                transactionThreadReport: undefined,
                transactionIDsPendingDeletion: [transaction1.transactionID],
                selectedTransactionIDs,
                allTransactionViolationsParam: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                currentUserEmail: TEST_USER_LOGIN,
            });
            await waitForBatchedUpdates();

            const report = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
                    callback: (val) => {
                        connection.unsubscribe();
                        resolve(val);
                    },
                });
            });

            expect(report?.total).toBe(10);
            expect(report?.unheldTotal).toBe(10);
            expect(report?.unheldNonReimbursableTotal).toBe(10);
        });

        it.each([
            {pending: ['t1', 't1', 't2'], shouldDeleteReport: true, description: 'every other expense is pending deletion, listed with a duplicate'},
            {pending: ['t1', 'not-on-report'], shouldDeleteReport: false, description: 'another expense is left on the report'},
        ])('deletes the report comments only when the last expense is deleted ($description)', async ({pending, shouldDeleteReport}) => {
            // Given an expense report with three expenses and a visible comment
            const expenseReport: Report = {...createRandomReport(21, undefined), type: CONST.REPORT.TYPE.EXPENSE, total: 30, currency: CONST.CURRENCY.USD};
            const buildTransaction = (transactionID: string, index: number): Transaction => ({
                ...createRandomTransaction(index),
                transactionID,
                amount: 10,
                currency: CONST.CURRENCY.USD,
                reportID: expenseReport.reportID,
            });
            const transactions = [buildTransaction('t1', 1), buildTransaction('t2', 2), buildTransaction('t3', 3)];
            const commentAction: ReportAction = {
                ...createRandomReportAction(21),
                reportActionID: 'comment',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                reportID: expenseReport.reportID,
                message: [{type: 'COMMENT', html: 'Hello', text: 'Hello'}],
                pendingAction: null,
            };
            for (const transaction of transactions) {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            }
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, {[commentAction.reportActionID]: commentAction});
            await waitForBatchedUpdates();
            mockFetch?.pause?.();

            // When the third expense is deleted during a bulk delete with the given pending list
            deleteMoneyRequest({
                iouReportNameValuePairs: undefined,
                isArchivedIOUReport: false,
                isChatIOUReportArchived: false,
                transactionThreadReportActions: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionID: 't3',
                reportAction: undefined,
                transactions: {},
                violations: {},
                iouReport: expenseReport,
                iouReportTransactions: transactions,
                chatReport: expenseReport,
                transactionThreadReport: undefined,
                transactionIDsPendingDeletion: pending,
                selectedTransactionIDs: ['t1', 't2', 't3'],
                allTransactionViolationsParam: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                currentUserEmail: TEST_USER_LOGIN,
            });
            await waitForBatchedUpdates();

            // Then the comment is deleted with the report only when no other expense is left on it
            const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`);
            expect(reportActions?.[commentAction.reportActionID]?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE).toBe(shouldDeleteReport);
            mockFetch?.resume?.();
        });
    });

    describe('deleteMoneyRequest report preview message wording', () => {
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@email.com';

        it('uses "spent" wording in the report preview when a remaining transaction is non-reimbursable', async () => {
            const chatReport: Report = {...createRandomReport(40, undefined)};
            const expenseReport: Report = {
                ...createRandomReport(41, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                chatReportID: chatReport.reportID,
                total: 20,
                currency: CONST.CURRENCY.USD,
            };
            const transactionToDelete: Transaction = {
                ...createRandomTransaction(40),
                amount: 10,
                currency: CONST.CURRENCY.USD,
                reportID: expenseReport.reportID,
                reimbursable: true,
            };
            const remainingTransaction: Transaction = {
                ...createRandomTransaction(41),
                amount: 10,
                currency: CONST.CURRENCY.USD,
                reportID: expenseReport.reportID,
                reimbursable: false,
            };
            const moneyRequestAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
                ...createRandomReportAction(40),
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportID: expenseReport.reportID,
                childReportID: '40',
                originalMessage: {
                    amount: transactionToDelete.amount,
                    currency: transactionToDelete.currency,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                },
                message: undefined,
                previousMessage: undefined,
            };
            const reportPreviewAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW> = {
                ...createRandomReportAction(42),
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                reportID: chatReport.reportID,
                originalMessage: {linkedReportID: expenseReport.reportID},
                message: [{type: 'COMMENT', html: 'test@email.com owes $20.00', text: 'test@email.com owes $20.00'}],
                previousMessage: undefined,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionToDelete.transactionID}`, transactionToDelete);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${remainingTransaction.transactionID}`, remainingTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`, {[reportPreviewAction.reportActionID]: reportPreviewAction});
            await waitForBatchedUpdates();

            deleteMoneyRequest({
                iouReportNameValuePairs: undefined,
                isArchivedIOUReport: false,
                isChatIOUReportArchived: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionID: transactionToDelete.transactionID,
                reportAction: moneyRequestAction,
                transactions: {},
                violations: {},
                iouReport: expenseReport,
                iouReportTransactions: [transactionToDelete, remainingTransaction],
                chatReport,
                transactionThreadReport: undefined,
                transactionThreadReportActions: undefined,
                transactionIDsPendingDeletion: [],
                selectedTransactionIDs: undefined,
                allTransactionViolationsParam: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                currentUserEmail: TEST_USER_LOGIN,
            });
            await waitForBatchedUpdates();

            const iouPreview = getReportPreviewReportAction(chatReport.reportID, expenseReport.reportID);
            expect(getReportActionText(iouPreview)).toContain('spent');
        });
    });

    describe('deleteMoneyRequest with allTransactionViolationsParam', () => {
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@email.com';
        it('should pass transaction violations to hasOutstandingChildRequest correctly', async () => {
            // Given an expense report with a transaction
            const expenseReport: Report = {
                ...createRandomReport(20, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                total: 100,
                currency: CONST.CURRENCY.USD,
            };

            const transaction1: Transaction = {
                ...createRandomTransaction(20),
                amount: 100,
                currency: CONST.CURRENCY.USD,
                reportID: expenseReport.reportID,
                reimbursable: true,
            };

            const moneyRequestAction1: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
                ...createRandomReportAction(20),
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportID: expenseReport.reportID,
                childReportID: '20',
                originalMessage: {
                    amount: transaction1.amount,
                    currency: transaction1.currency,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                },
                message: undefined,
                previousMessage: undefined,
            };

            // When we set up the transaction and report in Onyx
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction1.transactionID}`, transaction1);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);

            // And we call deleteMoneyRequest with transaction violations
            const transactionViolations = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction1.transactionID}`]: [
                    {
                        name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE,
                        type: CONST.VIOLATION_TYPES.VIOLATION,
                    },
                ],
            };

            deleteMoneyRequest({
                iouReportNameValuePairs: undefined,
                isArchivedIOUReport: false,
                isChatIOUReportArchived: false,
                transactionThreadReportActions: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionID: transaction1.transactionID,
                reportAction: moneyRequestAction1,
                transactions: {},
                violations: {},
                iouReport: expenseReport,
                iouReportTransactions: [transaction1],
                chatReport: expenseReport,
                transactionThreadReport: undefined,
                allTransactionViolationsParam: transactionViolations,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                currentUserEmail: TEST_USER_LOGIN,
            });

            await waitForBatchedUpdates();

            // Then the transaction should be deleted
            const deletedTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction1.transactionID}`,
                    callback: (val) => {
                        connection.unsubscribe();
                        resolve(val);
                    },
                });
            });

            expect(deletedTransaction).toBeUndefined();
        });

        it('should handle empty transaction violations correctly', async () => {
            // Given an expense report with a transaction
            const expenseReport: Report = {
                ...createRandomReport(21, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                total: 50,
                currency: CONST.CURRENCY.USD,
            };

            const transaction1: Transaction = {
                ...createRandomTransaction(21),
                amount: 50,
                currency: CONST.CURRENCY.USD,
                reportID: expenseReport.reportID,
                reimbursable: true,
            };

            const moneyRequestAction1: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
                ...createRandomReportAction(21),
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportID: expenseReport.reportID,
                childReportID: '21',
                originalMessage: {
                    amount: transaction1.amount,
                    currency: transaction1.currency,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                },
                message: undefined,
                previousMessage: undefined,
            };

            // When we set up the transaction and report in Onyx
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction1.transactionID}`, transaction1);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);

            // And we call deleteMoneyRequest with empty transaction violations
            deleteMoneyRequest({
                iouReportNameValuePairs: undefined,
                isArchivedIOUReport: false,
                isChatIOUReportArchived: false,
                transactionThreadReportActions: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionID: transaction1.transactionID,
                reportAction: moneyRequestAction1,
                transactions: {},
                violations: {},
                iouReport: expenseReport,
                iouReportTransactions: [transaction1],
                chatReport: expenseReport,
                transactionThreadReport: undefined,
                allTransactionViolationsParam: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                currentUserEmail: TEST_USER_LOGIN,
            });

            await waitForBatchedUpdates();

            // Then the transaction should be deleted
            const deletedTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction1.transactionID}`,
                    callback: (val) => {
                        connection.unsubscribe();
                        resolve(val);
                    },
                });
            });

            expect(deletedTransaction).toBeUndefined();
        });
    });

    describe('deleteMoneyRequest failureData for the deleted transaction violations', () => {
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@email.com';

        // eslint-disable-next-line rulesdir/no-multiple-api-calls -- This is a spy type, not an API command call.
        let writeSpy: jest.SpiedFunction<typeof API.writeWhenReady> | undefined;

        afterEach(() => {
            writeSpy?.mockRestore();
            writeSpy = undefined;
        });

        function spyOnWrite() {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Installing a test spy blocks the request; it does not execute an API command.
            writeSpy = jest.spyOn(API, 'writeWhenReady').mockImplementation(() => Promise.resolve());
        }

        function buildDeleteFixtures(id: number) {
            const expenseReport: Report = {
                ...createRandomReport(id, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                total: 100,
                currency: CONST.CURRENCY.USD,
            };
            const transaction: Transaction = {
                ...createRandomTransaction(id),
                amount: 100,
                currency: CONST.CURRENCY.USD,
                reportID: expenseReport.reportID,
                reimbursable: true,
            };
            const moneyRequestAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
                ...createRandomReportAction(id),
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportID: expenseReport.reportID,
                childReportID: undefined,
                originalMessage: {
                    amount: transaction.amount,
                    currency: transaction.currency,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    IOUTransactionID: transaction.transactionID,
                },
                message: undefined,
                previousMessage: undefined,
            };
            return {expenseReport, transaction, moneyRequestAction, violationsKey: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}` as const};
        }

        function callDeleteMoneyRequest(
            {expenseReport, transaction, moneyRequestAction}: ReturnType<typeof buildDeleteFixtures>,
            allTransactionViolationsParam: OnyxCollection<TransactionViolations>,
        ) {
            deleteMoneyRequest({
                iouReportNameValuePairs: undefined,
                isArchivedIOUReport: false,
                isChatIOUReportArchived: false,
                transactionThreadReportActions: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionID: transaction.transactionID,
                reportAction: moneyRequestAction,
                transactions: {},
                violations: {},
                iouReport: expenseReport,
                iouReportTransactions: [transaction],
                chatReport: expenseReport,
                transactionThreadReport: undefined,
                allTransactionViolationsParam,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                currentUserEmail: TEST_USER_LOGIN,
            });
        }

        function getViolationsFailureUpdate(violationsKey: string) {
            const deleteCall = writeSpy?.mock.calls.find(([command]) => command === WRITE_COMMANDS.DELETE_MONEY_REQUEST);
            return deleteCall?.[2]?.failureData?.find((update) => update.key === violationsKey);
        }

        it('restores the violations from allTransactionViolationsParam instead of the ones stored in Onyx', async () => {
            // Given a transaction whose violations in Onyx differ from the ones the caller passes in
            const fixtures = buildDeleteFixtures(30);
            const onyxViolations: TransactionViolations = [{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION}];
            const paramViolations: TransactionViolations = [{name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE, type: CONST.VIOLATION_TYPES.VIOLATION}];
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${fixtures.transaction.transactionID}`, fixtures.transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${fixtures.expenseReport.reportID}`, fixtures.expenseReport);
            await Onyx.set(fixtures.violationsKey, onyxViolations);
            await waitForBatchedUpdates();
            spyOnWrite();

            // When the expense is deleted with the caller's violations collection
            callDeleteMoneyRequest(fixtures, {[fixtures.violationsKey]: paramViolations});

            // Then the rollback for the deleted transaction's violations uses the caller's data, because the action no longer reads violations from Onyx directly
            const violationsFailureUpdate = getViolationsFailureUpdate(fixtures.violationsKey);
            expect(violationsFailureUpdate?.onyxMethod).toBe(Onyx.METHOD.SET);
            expect(violationsFailureUpdate?.value).toEqual(paramViolations);
        });

        it('sets the violations to null on failure when allTransactionViolationsParam has no entry for the transaction', async () => {
            // Given violations stored in Onyx for the transaction, but a caller collection that only has another transaction's violations
            const fixtures = buildDeleteFixtures(31);
            const otherTransactionViolationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}otherTransaction`;
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${fixtures.transaction.transactionID}`, fixtures.transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${fixtures.expenseReport.reportID}`, fixtures.expenseReport);
            await Onyx.set(fixtures.violationsKey, [{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION}]);
            await waitForBatchedUpdates();
            spyOnWrite();

            // When the expense is deleted
            callDeleteMoneyRequest(fixtures, {[otherTransactionViolationsKey]: [{name: CONST.VIOLATIONS.MISSING_TAG, type: CONST.VIOLATION_TYPES.VIOLATION}]});

            // Then only the deleted transaction's entry is read from the caller's collection, so there is nothing to restore and the rollback clears the key
            const violationsFailureUpdate = getViolationsFailureUpdate(fixtures.violationsKey);
            expect(violationsFailureUpdate?.onyxMethod).toBe(Onyx.METHOD.SET);
            expect(violationsFailureUpdate?.value).toBeNull();
        });

        it('sets the violations to null on failure when allTransactionViolationsParam is undefined', async () => {
            // Given violations stored in Onyx for the transaction, but the caller has not loaded the violations collection
            const fixtures = buildDeleteFixtures(32);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${fixtures.transaction.transactionID}`, fixtures.transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${fixtures.expenseReport.reportID}`, fixtures.expenseReport);
            await Onyx.set(fixtures.violationsKey, [{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION}]);
            await waitForBatchedUpdates();
            spyOnWrite();

            // When the expense is deleted without a violations collection
            callDeleteMoneyRequest(fixtures, undefined);

            // Then the rollback still targets the deleted transaction's violations key, falling back to null instead of crashing
            const violationsFailureUpdate = getViolationsFailureUpdate(fixtures.violationsKey);
            expect(violationsFailureUpdate?.onyxMethod).toBe(Onyx.METHOD.SET);
            expect(violationsFailureUpdate?.value).toBeNull();
        });

        it('rolls the violations back to the caller-provided ones when the DeleteMoneyRequest request fails', async () => {
            // Given a transaction whose violations in Onyx differ from the ones in the caller's collection
            const fixtures = buildDeleteFixtures(33);
            const onyxViolations: TransactionViolations = [{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION}];
            const paramViolations: TransactionViolations = [{name: CONST.VIOLATIONS.MISSING_TAG, type: CONST.VIOLATION_TYPES.VIOLATION}];
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${fixtures.transaction.transactionID}`, fixtures.transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${fixtures.expenseReport.reportID}`, fixtures.expenseReport);
            await Onyx.set(fixtures.violationsKey, onyxViolations);
            await waitForBatchedUpdates();

            // When the delete request fails on the server
            mockFetch.fail();
            callDeleteMoneyRequest(fixtures, {[fixtures.violationsKey]: paramViolations});
            await waitForNetworkPromises();

            // Then the violations of the deleted transaction are restored from the caller's collection, so the user still sees them after the failed delete
            const restoredViolations = await getOnyxValue(fixtures.violationsKey);
            expect(restoredViolations).toEqual(paramViolations);
        });
    });

    describe('deleteMoneyRequest with chatReportActions', () => {
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@email.com';
        const PREVIEW_ACTION_ID = 'report-preview-action-threading-test';

        function buildDeleteScenario(seed: number) {
            const chatReport: Report = {
                ...createRandomReport(seed, undefined),
                type: CONST.REPORT.TYPE.CHAT,
            };
            const expenseReport: Report = {
                ...createRandomReport(seed + 1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                chatReportID: chatReport.reportID,
                total: 100,
                currency: CONST.CURRENCY.USD,
            };
            const transaction: Transaction = {
                ...createRandomTransaction(seed),
                amount: 100,
                currency: CONST.CURRENCY.USD,
                reportID: expenseReport.reportID,
                reimbursable: true,
            };
            const moneyRequestAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
                ...createRandomReportAction(seed),
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportID: expenseReport.reportID,
                childReportID: String(seed),
                originalMessage: {
                    amount: transaction.amount,
                    currency: transaction.currency,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                },
                message: undefined,
                previousMessage: undefined,
            };
            const reportPreviewAction = {
                ...createRandomReportAction(seed + 1),
                reportActionID: PREVIEW_ACTION_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                reportID: chatReport.reportID,
                originalMessage: {linkedReportID: expenseReport.reportID},
                message: undefined,
                previousMessage: undefined,
            } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>;
            return {chatReport, expenseReport, transaction, moneyRequestAction, reportPreviewAction};
        }

        it('updates the report preview action supplied via chatReportActions', async () => {
            // Given a chat report whose REPORT_PREVIEW action exists only in the `chatReportActions` param and is
            // deliberately never written to Onyx, so the deprecated `getAllReportActionsFromIOU` fallback inside
            // `getReportPreviewReportAction` cannot be its source.
            const {chatReport, expenseReport, transaction, moneyRequestAction, reportPreviewAction} = buildDeleteScenario(70);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await waitForBatchedUpdates();

            // When the last expense on the report is deleted with the threaded chatReportActions.
            mockFetch?.pause?.();
            deleteMoneyRequest({
                iouReportNameValuePairs: undefined,
                isArchivedIOUReport: false,
                isChatIOUReportArchived: false,
                transactionThreadReportActions: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionID: transaction.transactionID,
                reportAction: moneyRequestAction,
                transactions: {},
                violations: {},
                iouReport: expenseReport,
                iouReportTransactions: [transaction],
                chatReport,
                transactionThreadReport: undefined,
                allTransactionViolationsParam: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                currentUserEmail: TEST_USER_LOGIN,
                chatReportActions: {[reportPreviewAction.reportActionID]: reportPreviewAction},
            });
            await waitForBatchedUpdates();

            // Then the supplied preview action is found and optimistically marked for deletion on the chat report,
            // proving the threaded param is used instead of the deprecated connection cache.
            const chatReportActionsInOnyx = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`);
            expect(chatReportActionsInOnyx?.[PREVIEW_ACTION_ID]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
            mockFetch?.resume?.();
        });

        it('leaves the chat report actions untouched when chatReportActions is not passed and Onyx has none', async () => {
            // Given the same scenario but without the chatReportActions param, and no report actions in Onyx,
            // so neither the param nor the deprecated fallback can find the preview action.
            const {chatReport, expenseReport, transaction, moneyRequestAction} = buildDeleteScenario(73);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await waitForBatchedUpdates();

            // When the expense is deleted without the threaded data.
            mockFetch?.pause?.();
            deleteMoneyRequest({
                iouReportNameValuePairs: undefined,
                isArchivedIOUReport: false,
                isChatIOUReportArchived: false,
                transactionThreadReportActions: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionID: transaction.transactionID,
                reportAction: moneyRequestAction,
                transactions: {},
                violations: {},
                iouReport: expenseReport,
                iouReportTransactions: [transaction],
                chatReport,
                transactionThreadReport: undefined,
                allTransactionViolationsParam: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                currentUserEmail: TEST_USER_LOGIN,
            });
            await waitForBatchedUpdates();

            // Then no preview action update is written for the chat report, confirming the first test's
            // update really came from the threaded param.
            const chatReportActionsInOnyx = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`);
            expect(chatReportActionsInOnyx?.[PREVIEW_ACTION_ID]).toBeUndefined();
            mockFetch?.resume?.();
        });
    });

    describe('deleteMoneyRequest formula title recompute', () => {
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@email.com';

        type TripFixtureTxnSpec = {n: number; created: string; amount?: number; currency?: string; merchant?: string};
        type TripFixtureArgs = {
            policyID: string;
            reportSeed: number;
            titleFormula: string;
            reportCurrency?: string;
            reportTotal?: number;
            reportName?: string;
            autoReportingFrequency?: Policy['autoReportingFrequency'];
            transactionSpecs: TripFixtureTxnSpec[];
            actionsFor?: number[];

            /** Leaves the report's RNVP out of Onyx, so only an RNVP passed by the caller can mark the title as a formula */
            shouldSkipReportNameValuePairsInOnyx?: boolean;
        };
        const buildTripFixture = async ({
            policyID,
            reportSeed,
            titleFormula,
            reportCurrency = CONST.CURRENCY.USD,
            reportTotal = 0,
            reportName = 'Original title',
            autoReportingFrequency = CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP,
            transactionSpecs,
            actionsFor,
            shouldSkipReportNameValuePairsInOnyx = false,
        }: TripFixtureArgs) => {
            const titleField = {
                fieldID: CONST.REPORT_FIELD_TITLE_FIELD_ID,
                name: 'Title',
                type: CONST.REPORT_FIELD_TYPES.FORMULA,
                defaultValue: titleFormula,
                deletable: false,
                target: CONST.POLICY.DEFAULT_FIELD_LIST_TARGET,
                values: [],
                keys: [],
                externalIDs: [],
                disabledOptions: [],
                orderWeight: 1,
                isTax: false,
            };
            const policy: Policy = {
                ...createRandomPolicy(reportSeed, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                autoReportingFrequency,
                fieldList: {[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: titleField},
            };
            const expenseReport: Report = {
                ...createRandomReport(reportSeed, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                total: reportTotal,
                currency: reportCurrency,
                reportName,
            };
            const transactions = transactionSpecs.map((spec) => ({
                ...createRandomTransaction(reportSeed * 10 + spec.n),
                amount: spec.amount ?? -10000,
                currency: spec.currency ?? CONST.CURRENCY.USD,
                reportID: expenseReport.reportID,
                created: spec.created,
                merchant: spec.merchant ?? `Expense ${spec.n}`,
                reimbursable: true,
            }));
            const activeActionSet = actionsFor ? new Set(actionsFor) : new Set(transactionSpecs.map((t) => t.n));
            const actions: Record<string, ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>> = {};
            for (const [i, txn] of transactions.entries()) {
                if (!activeActionSet.has(transactionSpecs.at(i)?.n ?? -1)) {
                    continue;
                }
                const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
                    ...createRandomReportAction(reportSeed * 10 + (transactionSpecs.at(i)?.n ?? 0)),
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    reportID: expenseReport.reportID,
                    originalMessage: {amount: txn.amount, currency: txn.currency, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: txn.transactionID},
                    message: undefined,
                    previousMessage: undefined,
                };
                actions[action.reportActionID] = action;
            }

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            for (const txn of transactions) {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${txn.transactionID}`, txn);
            }
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, actions);
            if (!shouldSkipReportNameValuePairsInOnyx) {
                // eslint-disable-next-line @typescript-eslint/naming-convention
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${expenseReport.reportID}`, {expensify_text_title: titleField});
            }
            await waitForBatchedUpdates();

            return {policy, expenseReport, transactions, actions, titleField};
        };

        it('recomputes the title from the RNVP passed by the caller when Onyx has none', async () => {
            // Given a TRIP report with a formula title whose RNVP is not in Onyx, so the title can only be recalculated from the RNVP the caller passes
            const {policy, expenseReport, transactions, actions, titleField} = await buildTripFixture({
                policyID: 'policy-trip-passed-rnvp',
                reportSeed: 301,
                titleFormula: 'Trip from {report:autoreporting:start:MMM dd} to {report:autoreporting:end:MMM dd, yyyy}',
                reportTotal: -20000,
                reportName: 'Trip from Jun 21 to Jun 25, 2025',
                transactionSpecs: [
                    {n: 1, created: '2025-06-21'},
                    {n: 2, created: '2025-06-25'},
                ],
                shouldSkipReportNameValuePairsInOnyx: true,
            });
            const [oldest] = transactions;
            const [oldestAction] = Object.values(actions);

            // When the oldest expense is deleted offline with the report's RNVP passed in
            mockFetch?.pause?.();
            deleteMoneyRequest({
                isArchivedIOUReport: false,
                isChatIOUReportArchived: false,
                transactionThreadReportActions: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionID: oldest.transactionID,
                reportAction: oldestAction,
                transactions: {},
                violations: {},
                iouReport: expenseReport,
                iouReportTransactions: transactions,
                chatReport: expenseReport,
                transactionThreadReport: undefined,
                allTransactionViolationsParam: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                currentUserEmail: TEST_USER_LOGIN,
                policy,
                // eslint-disable-next-line @typescript-eslint/naming-convention
                iouReportNameValuePairs: {expensify_text_title: titleField},
            });
            await waitForBatchedUpdates();

            const updatedReport = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
                    callback: (val) => {
                        connection.unsubscribe();
                        resolve(val);
                    },
                });
            });

            // Then the title is recalculated from the passed RNVP, so its start date moves to the remaining expense
            expect(updatedReport?.reportName).toBe('Trip from Jun 25 to Jun 25, 2025');

            mockFetch?.resume?.();
        });

        it('recomputes the title from the RNVP passed to cleanUpMoneyRequest when Onyx has none', async () => {
            // Given a TRIP report with a formula title whose RNVP is not in Onyx, so the title can only be recalculated from the RNVP the caller passes
            const {policy, expenseReport, transactions, actions, titleField} = await buildTripFixture({
                policyID: 'policy-trip-clean-up-passed-rnvp',
                reportSeed: 302,
                titleFormula: 'Trip from {report:autoreporting:start:MMM dd} to {report:autoreporting:end:MMM dd, yyyy}',
                reportTotal: -20000,
                reportName: 'Trip from Jun 21 to Jun 25, 2025',
                transactionSpecs: [
                    {n: 1, created: '2025-06-21'},
                    {n: 2, created: '2025-06-25'},
                ],
                shouldSkipReportNameValuePairsInOnyx: true,
            });
            const [oldest] = transactions;
            const [oldestAction] = Object.values(actions);

            // When the oldest expense is cleaned up, as when dismissing the error of an expense that failed to be created, with the report's RNVP passed in
            cleanUpMoneyRequest({
                transactionID: oldest.transactionID,
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                reportAction: oldestAction,
                reportID: expenseReport.reportID,
                transactionThreadReport: undefined,
                iouReport: expenseReport,
                iouReportTransactions: transactions,
                chatReport: expenseReport,
                isChatIOUReportArchived: false,
                originalReportID: expenseReport.reportID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                isOffline: true,
                policy,
                parentHierarchicalReports: {},
                relatedReportActions: {},
                // eslint-disable-next-line @typescript-eslint/naming-convention
                iouReportNameValuePairs: {expensify_text_title: titleField},
            });
            await waitForBatchedUpdates();

            const updatedReport = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
                    callback: (val) => {
                        connection.unsubscribe();
                        resolve(val);
                    },
                });
            });

            // Then the title is recalculated from the passed RNVP, so its start date moves to the remaining expense
            expect(updatedReport?.reportName).toBe('Trip from Jun 25 to Jun 25, 2025');
        });

        it('recomputes title after deleting BOTH the first AND the last expense in a TRIP report (offline)', async () => {
            const {policy, expenseReport, transactions, actions} = await buildTripFixture({
                policyID: 'policy-trip-multi-delete',
                reportSeed: 201,
                titleFormula: 'Trip from {report:autoreporting:start:MMM dd} to {report:autoreporting:end:MMM dd, yyyy}',
                reportTotal: -50000,
                reportName: 'Trip from Jun 21 to Jun 25, 2025',
                transactionSpecs: [
                    {n: 1, created: '2025-06-21'},
                    {n: 2, created: '2025-06-22'},
                    {n: 3, created: '2025-06-23'},
                    {n: 4, created: '2025-06-24'},
                    {n: 5, created: '2025-06-25'},
                ],
                actionsFor: [1, 5],
            });
            const [t21, , , , t25] = transactions;
            const [a21, a25] = Object.values(actions);

            mockFetch?.pause?.();

            deleteMoneyRequest({
                iouReportNameValuePairs: undefined,
                isArchivedIOUReport: false,
                isChatIOUReportArchived: false,
                transactionThreadReportActions: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionID: t21.transactionID,
                reportAction: a21,
                transactions: {},
                violations: {},
                iouReport: expenseReport,
                iouReportTransactions: transactions,
                chatReport: expenseReport,
                transactionThreadReport: undefined,
                allTransactionViolationsParam: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                currentUserEmail: TEST_USER_LOGIN,
                policy,
            });
            await waitForBatchedUpdates();

            const afterFirstDelete = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
                    callback: (val) => {
                        connection.unsubscribe();
                        resolve(val);
                    },
                });
            });

            deleteMoneyRequest({
                iouReportNameValuePairs: undefined,
                isArchivedIOUReport: false,
                isChatIOUReportArchived: false,
                transactionThreadReportActions: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionID: t25.transactionID,
                reportAction: a25,
                transactions: {},
                violations: {},
                iouReport: afterFirstDelete,
                iouReportTransactions: transactions,
                chatReport: expenseReport,
                transactionThreadReport: undefined,
                allTransactionViolationsParam: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                currentUserEmail: TEST_USER_LOGIN,
                policy,
            });
            await waitForBatchedUpdates();

            const afterSecondDelete = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
                    callback: (val) => {
                        connection.unsubscribe();
                        resolve(val);
                    },
                });
            });

            expect(afterFirstDelete?.reportName).toBe('Trip from Jun 22 to Jun 25, 2025');
            expect(afterSecondDelete?.reportName).toBe('Trip from Jun 22 to Jun 24, 2025');

            mockFetch?.resume?.();
        });

        it('recomputes {report:autoreporting:start/end} when the oldest expense in a TRIP report is deleted (offline)', async () => {
            const {policy, expenseReport, transactions, actions} = await buildTripFixture({
                policyID: 'policy-trip-delete',
                reportSeed: 101,
                titleFormula: 'Trip from {report:autoreporting:start:MMM dd} to {report:autoreporting:end:MMM dd, yyyy}',
                reportTotal: -20000,
                reportName: 'Trip from Jan 05 to Jan 15, 2025',
                transactionSpecs: [
                    {n: 1, created: '2025-01-05', merchant: 'Hotel'},
                    {n: 2, created: '2025-01-15', merchant: 'Restaurant'},
                ],
            });
            const [oldest] = transactions;
            const [oldestAction] = Object.values(actions);

            // Pause the fetch so the delete stays in the optimistic (offline) state.
            mockFetch?.pause?.();
            deleteMoneyRequest({
                iouReportNameValuePairs: undefined,
                isArchivedIOUReport: false,
                isChatIOUReportArchived: false,
                transactionThreadReportActions: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionID: oldest.transactionID,
                reportAction: oldestAction,
                transactions: {},
                violations: {},
                iouReport: expenseReport,
                iouReportTransactions: transactions,
                chatReport: expenseReport,
                transactionThreadReport: undefined,
                allTransactionViolationsParam: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                currentUserEmail: TEST_USER_LOGIN,
                policy,
            });
            await waitForBatchedUpdates();

            const updatedReport = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
                    callback: (val) => {
                        connection.unsubscribe();
                        resolve(val);
                    },
                });
            });

            expect(updatedReport?.reportName).toBe('Trip from Jan 15 to Jan 15, 2025');
            mockFetch?.resume?.();
        });

        it('preserves the stored title on cross-currency delete (indeterminate total gate)', async () => {
            const ORIGINAL_TITLE = 'Trip $100.00';
            const {policy, expenseReport, transactions, actions} = await buildTripFixture({
                policyID: 'policy-trip-cross-currency-delete',
                reportSeed: 301,
                titleFormula: 'Trip {report:total}',
                reportTotal: -10000,
                reportName: ORIGINAL_TITLE,
                transactionSpecs: [{n: 1, created: '2025-06-21', currency: CONST.CURRENCY.EUR, amount: -8500, merchant: 'Cross-currency purchase'}],
            });
            const [eurTxn] = transactions;
            const [eurAction] = Object.values(actions);

            mockFetch?.pause?.();
            deleteMoneyRequest({
                iouReportNameValuePairs: undefined,
                isArchivedIOUReport: false,
                isChatIOUReportArchived: false,
                transactionThreadReportActions: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionID: eurTxn.transactionID,
                reportAction: eurAction,
                transactions: {},
                violations: {},
                iouReport: expenseReport,
                iouReportTransactions: transactions,
                chatReport: expenseReport,
                transactionThreadReport: undefined,
                allTransactionViolationsParam: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                currentUserEmail: TEST_USER_LOGIN,
                policy,
            });
            await waitForBatchedUpdates();

            const updatedReport = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
                    callback: (val) => {
                        connection.unsubscribe();
                        resolve(val);
                    },
                });
            });

            expect(updatedReport?.reportName).toBe(ORIGINAL_TITLE);
            mockFetch?.resume?.();
        });

        it('excludes prior-iteration pending-deletes when useDeleteTransactions bulk-loops synchronously', async () => {
            const {policy, expenseReport, transactions, actions} = await buildTripFixture({
                policyID: 'policy-trip-bulk-loop',
                reportSeed: 401,
                titleFormula: 'Trip from {report:autoreporting:start:MMM dd} to {report:autoreporting:end:MMM dd, yyyy}',
                reportTotal: -50000,
                reportName: 'Trip from Jun 21 to Jun 25, 2025',
                transactionSpecs: [
                    {n: 1, created: '2025-06-21'},
                    {n: 2, created: '2025-06-22'},
                    {n: 3, created: '2025-06-23'},
                    {n: 4, created: '2025-06-24'},
                    {n: 5, created: '2025-06-25'},
                ],
                actionsFor: [5],
            });
            const [t21, , , , t25] = transactions;
            const [a25] = Object.values(actions);

            mockFetch?.pause?.();
            deleteMoneyRequest({
                iouReportNameValuePairs: undefined,
                isArchivedIOUReport: false,
                isChatIOUReportArchived: false,
                transactionThreadReportActions: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionID: t25.transactionID,
                reportAction: a25,
                transactions: {},
                violations: {},
                iouReport: expenseReport,
                iouReportTransactions: transactions,
                chatReport: expenseReport,
                transactionThreadReport: undefined,
                transactionIDsPendingDeletion: [t21.transactionID],
                selectedTransactionIDs: [t21.transactionID, t25.transactionID],
                allTransactionViolationsParam: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                currentUserEmail: TEST_USER_LOGIN,
                policy,
            });
            await waitForBatchedUpdates();

            const updatedReport = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
                    callback: (val) => {
                        connection.unsubscribe();
                        resolve(val);
                    },
                });
            });

            expect(updatedReport?.reportName).toBe('Trip from Jun 22 to Jun 24, 2025');
            mockFetch?.resume?.();
        });

        it('persists the pending-total marker on cross-currency delete so a follow-up same-currency delete inherits sticky-indeterminate', async () => {
            const ORIGINAL_TITLE = 'Trip $100.00';
            const {policy, expenseReport, transactions, actions} = await buildTripFixture({
                policyID: 'policy-cross-currency-persist',
                reportSeed: 501,
                titleFormula: 'Trip {report:total}',
                reportTotal: -10000,
                reportName: ORIGINAL_TITLE,
                transactionSpecs: [
                    {n: 1, created: '2025-06-21', currency: CONST.CURRENCY.EUR, amount: -8500, merchant: 'Cross-currency purchase'},
                    {n: 2, created: '2025-06-22', amount: -2000, merchant: 'USD purchase'},
                ],
            });
            const [eurTxn, usdTxn] = transactions;
            const [eurAction, usdAction] = Object.values(actions);

            mockFetch?.pause?.();
            // Iter 1: cross-currency delete → total unchanged → marker must be persisted to Onyx.
            deleteMoneyRequest({
                iouReportNameValuePairs: undefined,
                isArchivedIOUReport: false,
                isChatIOUReportArchived: false,
                transactionThreadReportActions: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionID: eurTxn.transactionID,
                reportAction: eurAction,
                transactions: {},
                violations: {},
                iouReport: expenseReport,
                iouReportTransactions: transactions,
                chatReport: expenseReport,
                transactionThreadReport: undefined,
                allTransactionViolationsParam: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                currentUserEmail: TEST_USER_LOGIN,
                policy,
            });
            await waitForBatchedUpdates();

            const afterFirst = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
                    callback: (val) => {
                        connection.unsubscribe();
                        resolve(val);
                    },
                });
            });

            expect(afterFirst?.pendingFields?.total).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(afterFirst?.reportName).toBe(ORIGINAL_TITLE);

            // Iter 2: same-currency delete. Its own totals would be computable, but the sticky marker
            // from iter 1 must make it inherit indeterminate → recompute skipped → title preserved.
            deleteMoneyRequest({
                iouReportNameValuePairs: undefined,
                isArchivedIOUReport: false,
                isChatIOUReportArchived: false,
                transactionThreadReportActions: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionID: usdTxn.transactionID,
                reportAction: usdAction,
                transactions: {},
                violations: {},
                iouReport: afterFirst,
                iouReportTransactions: transactions,
                chatReport: expenseReport,
                transactionThreadReport: undefined,
                allTransactionViolationsParam: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                currentUserEmail: TEST_USER_LOGIN,
                policy,
            });
            await waitForBatchedUpdates();

            const afterSecond = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`,
                    callback: (val) => {
                        connection.unsubscribe();
                        resolve(val);
                    },
                });
            });

            expect(afterSecond?.reportName).toBe(ORIGINAL_TITLE);
            mockFetch?.resume?.();
        });
    });

    describe('getCleanUpTransactionThreadReportOnyxData', () => {
        it('uses transactionThreadReportActionsParam for the failureData rollback when provided', () => {
            const transactionThreadID = 'thread-1';
            const passedInReportActions: ReportActions = {action1: createRandomReportAction(1)};

            const result = getCleanUpTransactionThreadReportOnyxData({
                transactionThreadID,
                shouldDeleteTransactionThread: true,
                currentUserAccountID: RORY_ACCOUNT_ID,
                transactionThreadReportActionsParam: passedInReportActions,
            });

            const failureReportActionsEntry = result.failureData.find((entry) => entry.key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadID}`);
            expect(failureReportActionsEntry?.value).toEqual(passedInReportActions);
        });

        it('uses only the passed param and ignores the cached report actions (no fallback to the deprecated cache)', async () => {
            const transactionThreadID = 'thread-2';
            const cachedReportActions: ReportActions = {cachedAction: createRandomReportAction(2)};
            const passedInReportActions: ReportActions = {passedAction: createRandomReportAction(4)};
            // Seed a DIFFERENT value in the deprecated REPORT_ACTIONS cache; it must be ignored now that the param is required.
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadID}`, cachedReportActions);
            await waitForBatchedUpdates();

            const result = getCleanUpTransactionThreadReportOnyxData({
                transactionThreadID,
                shouldDeleteTransactionThread: true,
                currentUserAccountID: RORY_ACCOUNT_ID,
                transactionThreadReportActionsParam: passedInReportActions,
            });

            const failureReportActionsEntry = result.failureData.find((entry) => entry.key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadID}`);
            expect(failureReportActionsEntry?.value).toEqual(passedInReportActions);
            expect(failureReportActionsEntry?.value).not.toEqual(cachedReportActions);
        });

        it('does not push transaction-thread report/report-action data when shouldDeleteTransactionThread is false', () => {
            const result = getCleanUpTransactionThreadReportOnyxData({
                shouldDeleteTransactionThread: false,
                currentUserAccountID: RORY_ACCOUNT_ID,
                transactionThreadReportActionsParam: {action1: createRandomReportAction(3)},
            });

            expect(result.optimisticData.some((entry) => entry.key.startsWith(ONYXKEYS.COLLECTION.REPORT_ACTIONS))).toBe(false);
            expect(result.failureData.some((entry) => entry.key.startsWith(ONYXKEYS.COLLECTION.REPORT_ACTIONS))).toBe(false);
        });

        it("resolves the report preview's last visible action from the acting user's own visibility", async () => {
            const CHAT_REPORT_ID = '70001';
            const IOU_REPORT_ID = '70002';
            const WHISPER_TARGET_ACCOUNT_ID = 808;
            const ACTIONABLE_WHISPER_TARGET_ACCOUNT_ID = WHISPER_TARGET_ACCOUNT_ID + 1;
            const UNRELATED_ACCOUNT_ID = WHISPER_TARGET_ACCOUNT_ID + 2;

            const olderIOUAction: ReportAction = {
                ...createRandomReportAction(10),
                reportActionID: 'deleteOlderAction',
                reportID: IOU_REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                created: '2026-10-01 10:00:00.000',
                message: [{type: 'COMMENT', html: 'Older comment', text: 'Older comment'}],
                originalMessage: {html: 'Older comment'},
            };
            /** Newer than `olderIOUAction`, and only the whispered-to account can see it. */
            const whisper: ReportAction = {
                ...createRandomReportAction(11),
                reportActionID: 'deleteWhisper',
                reportID: IOU_REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                created: '2026-10-01 12:00:00.000',
                message: [{type: 'COMMENT', html: 'changed the amount', text: 'changed the amount', whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]}],
                originalMessage: {whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]},
            };
            /** Newer than `olderIOUAction`, and only visible to the whispered-to account while they can write. */
            const actionableWhisper: ReportAction = {
                ...createRandomReportAction(14),
                reportActionID: 'deleteActionableWhisper',
                reportID: IOU_REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                created: '2026-10-01 13:00:00.000',
                message: [{type: 'COMMENT', html: 'mentioned you', text: 'mentioned you', whisperedTo: [ACTIONABLE_WHISPER_TARGET_ACCOUNT_ID]}],
                originalMessage: {whisperedTo: [ACTIONABLE_WHISPER_TARGET_ACCOUNT_ID]},
            };
            const previewAction: ReportAction = {
                ...createRandomReportAction(12),
                reportActionID: 'deletePreview',
                reportID: CHAT_REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                childVisibleActionCount: 2,
                originalMessage: {linkedReportID: IOU_REPORT_ID},
            };
            // The money-request action being deleted. Its reportID is what resolves the IOU report below.
            const deletedIOUAction: ReportAction = {
                ...createRandomReportAction(13),
                reportActionID: 'deletedIOU',
                reportID: IOU_REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                childVisibleActionCount: 1,
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: '70003', amount: 100, currency: 'USD', IOUReportID: IOU_REPORT_ID},
            };

            const chatReport: Report = {...createRandomReport(70001, undefined), reportID: CHAT_REPORT_ID, type: CONST.REPORT.TYPE.CHAT};
            const iouReport: Report = {
                ...createRandomReport(70002, undefined),
                reportID: IOU_REPORT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                chatReportID: CHAT_REPORT_ID,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${CHAT_REPORT_ID}`, chatReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${IOU_REPORT_ID}`, iouReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${CHAT_REPORT_ID}`, {[previewAction.reportActionID]: previewAction});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${IOU_REPORT_ID}`, {
                [olderIOUAction.reportActionID]: olderIOUAction,
                [whisper.reportActionID]: whisper,
                [actionableWhisper.reportActionID]: actionableWhisper,
                [deletedIOUAction.reportActionID]: deletedIOUAction,
            });
            await waitForBatchedUpdates();

            const getPreviewCreated = (currentUserAccountID: number, isArchivedIOUReport = false) => {
                const result = getCleanUpTransactionThreadReportOnyxData({
                    shouldDeleteTransactionThread: false,
                    reportAction: deletedIOUAction,
                    iouReport,
                    chatReport,
                    currentUserAccountID,
                    isArchivedIOUReport,
                });
                const entry = result.optimisticData.find((update) => update.key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${CHAT_REPORT_ID}`);
                const value: unknown = entry && 'value' in entry ? entry.value : undefined;
                if (!isObject(value)) {
                    return undefined;
                }
                const updatedPreview = value[previewAction.reportActionID];
                if (!isObject(updatedPreview) || typeof updatedPreview.childLastVisibleActionCreated !== 'string') {
                    return undefined;
                }
                return updatedPreview.childLastVisibleActionCreated;
            };

            // Given the whisper targets the deleting user, it is the newest action they can see
            expect(getPreviewCreated(WHISPER_TARGET_ACCOUNT_ID)).toBe(whisper.created);

            // Given the actionable whisper targets the deleting user, it is the newest action they can see while they can write
            expect(getPreviewCreated(ACTIONABLE_WHISPER_TARGET_ACCOUNT_ID)).toBe(actionableWhisper.created);

            // Given the whispers target somebody else, they are invisible and the older comment wins
            expect(getPreviewCreated(UNRELATED_ACCOUNT_ID)).toBe(olderIOUAction.created);

            // Given the IOU report is archived, the user can't write, so the actionable whisper is hidden
            expect(getPreviewCreated(ACTIONABLE_WHISPER_TARGET_ACCOUNT_ID, true)).toBe(olderIOUAction.created);
        });

        it('falls back to isArchivedIOUReport when isChatIOUReportArchived is not passed', async () => {
            const CHAT_REPORT_ID = '71001';
            const IOU_REPORT_ID = '71002';
            const WHISPER_TARGET_ACCOUNT_ID = 811;

            const olderComment: ReportAction = {
                ...createRandomReportAction(20),
                reportActionID: 'archivedFallbackOlderComment',
                reportID: IOU_REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                created: '2026-10-01 10:00:00.000',
                message: [{type: 'COMMENT', html: 'Older comment', text: 'Older comment'}],
                originalMessage: {html: 'Older comment'},
            };
            /** Newer than `olderComment`, and only visible to the whispered-to account while they can write. */
            const actionableWhisper: ReportAction = {
                ...createRandomReportAction(21),
                reportActionID: 'archivedFallbackActionableWhisper',
                reportID: IOU_REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                created: '2026-10-01 12:00:00.000',
                message: [{type: 'COMMENT', html: 'mentioned you', text: 'mentioned you', whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]}],
                originalMessage: {whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]},
            };
            const previewAction: ReportAction = {
                ...createRandomReportAction(22),
                reportActionID: 'archivedFallbackPreview',
                reportID: CHAT_REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                childVisibleActionCount: 2,
                originalMessage: {linkedReportID: IOU_REPORT_ID},
            };
            const deletedIOUAction: ReportAction = {
                ...createRandomReportAction(23),
                reportActionID: 'archivedFallbackDeletedIOU',
                reportID: IOU_REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                childVisibleActionCount: 1,
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: '71003', amount: 100, currency: 'USD', IOUReportID: IOU_REPORT_ID},
            };

            const chatReport: Report = {...createRandomReport(71001, undefined), reportID: CHAT_REPORT_ID, type: CONST.REPORT.TYPE.CHAT};
            const iouReport: Report = {
                ...createRandomReport(71002, undefined),
                reportID: IOU_REPORT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                chatReportID: CHAT_REPORT_ID,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${CHAT_REPORT_ID}`, chatReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${IOU_REPORT_ID}`, iouReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${CHAT_REPORT_ID}`, {[previewAction.reportActionID]: previewAction});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${IOU_REPORT_ID}`, {
                [olderComment.reportActionID]: olderComment,
                [actionableWhisper.reportActionID]: actionableWhisper,
                [deletedIOUAction.reportActionID]: deletedIOUAction,
            });
            await waitForBatchedUpdates();

            const getPreviewCreated = (isArchivedIOUReport: boolean) => {
                // isChatIOUReportArchived is intentionally omitted so the fallback to isArchivedIOUReport is exercised.
                const result = getCleanUpTransactionThreadReportOnyxData({
                    shouldDeleteTransactionThread: false,
                    reportAction: deletedIOUAction,
                    iouReport,
                    chatReport,
                    currentUserAccountID: WHISPER_TARGET_ACCOUNT_ID,
                    isArchivedIOUReport,
                });
                const entry = result.optimisticData.find((update) => update.key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${CHAT_REPORT_ID}`);
                const value: unknown = entry && 'value' in entry ? entry.value : undefined;
                if (!isObject(value)) {
                    return undefined;
                }
                const updatedPreview = value[previewAction.reportActionID];
                if (!isObject(updatedPreview) || typeof updatedPreview.childLastVisibleActionCreated !== 'string') {
                    return undefined;
                }
                return updatedPreview.childLastVisibleActionCreated;
            };

            // Given the fallback marks the IOU report as archived, the user can't write, so the actionable whisper is hidden
            expect(getPreviewCreated(true)).toBe(olderComment.created);

            // Given the fallback marks the IOU report as not archived, the actionable whisper is the newest action they can see
            expect(getPreviewCreated(false)).toBe(actionableWhisper.created);
        });
    });

    describe('deleteMoneyRequest last visible action', () => {
        it("resolves the IOU report's last visible action from the deleting user's own visibility", async () => {
            const WHISPER_TARGET_ACCOUNT_ID = 909;

            const deleteAs = async (currentUserAccountID: number, idBase: number) => {
                const chatReportID = `${idBase + 1}`;
                const iouReportID = `${idBase + 2}`;
                const deletedTransactionID = `${idBase + 3}`;
                const remainingTransactionID = `${idBase + 4}`;

                const olderComment: ReportAction = {
                    ...createRandomReportAction(idBase + 5),
                    reportActionID: `${idBase + 5}`,
                    reportID: iouReportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    created: '2026-10-01 10:00:00.000',
                    message: [{type: 'COMMENT', html: 'Older comment', text: 'Older comment'}],
                    originalMessage: {html: 'Older comment'},
                };
                /** Newer than `olderComment`, and only the whispered-to account can see it. */
                const whisper: ReportAction = {
                    ...createRandomReportAction(idBase + 6),
                    reportActionID: `${idBase + 6}`,
                    reportID: iouReportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                    created: '2026-10-01 12:00:00.000',
                    message: [{type: 'COMMENT', html: 'changed the amount', text: 'changed the amount', whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]}],
                    originalMessage: {whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]},
                };
                const deletedIOUAction: ReportAction = {
                    ...createRandomReportAction(idBase + 7),
                    reportActionID: `${idBase + 7}`,
                    reportID: iouReportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    created: '2026-10-01 08:00:00.000',
                    originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: deletedTransactionID, amount: 100, currency: CONST.CURRENCY.USD, IOUReportID: iouReportID},
                };

                const chatReport: Report = {...createRandomReport(idBase + 1, undefined), reportID: chatReportID, type: CONST.REPORT.TYPE.CHAT};
                const iouReport: Report = {
                    ...createRandomReport(idBase + 2, undefined),
                    reportID: iouReportID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    chatReportID,
                    currency: CONST.CURRENCY.USD,
                    total: -200,
                };
                const deletedTransaction: Transaction = {
                    ...createRandomTransaction(idBase + 3),
                    transactionID: deletedTransactionID,
                    reportID: iouReportID,
                    amount: -100,
                    currency: CONST.CURRENCY.USD,
                };
                const remainingTransaction: Transaction = {
                    ...createRandomTransaction(idBase + 4),
                    transactionID: remainingTransactionID,
                    reportID: iouReportID,
                    amount: -100,
                    currency: CONST.CURRENCY.USD,
                };

                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, chatReport);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, iouReport);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${deletedTransactionID}`, deletedTransaction);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${remainingTransactionID}`, remainingTransaction);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`, {
                    [olderComment.reportActionID]: olderComment,
                    [whisper.reportActionID]: whisper,
                    [deletedIOUAction.reportActionID]: deletedIOUAction,
                });
                await waitForBatchedUpdates();

                deleteMoneyRequest({
                    iouReportNameValuePairs: undefined,
                    isArchivedIOUReport: false,
                    transactionThreadReportActions: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    transactionID: deletedTransactionID,
                    reportAction: deletedIOUAction,
                    transactions: {},
                    violations: {},
                    iouReport,
                    iouReportTransactions: [deletedTransaction, remainingTransaction],
                    chatReport,
                    transactionThreadReport: undefined,
                    isChatIOUReportArchived: false,
                    allTransactionViolationsParam: {},
                    currentUserAccountID,
                    currentUserEmail: RORY_EMAIL,
                });
                await waitForBatchedUpdates();

                return {
                    lastVisibleActionCreated: (await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`))?.lastVisibleActionCreated,
                    olderComment,
                    whisper,
                };
            };

            // Given an expense report that keeps one expense, whose newest remaining action is a whisper aimed at the deleting user
            // When that user deletes the other expense
            const targeted = await deleteAs(WHISPER_TARGET_ACCOUNT_ID, 71000);

            // Then the report tracks the whisper, which that user can see
            expect(targeted.lastVisibleActionCreated).toBe(targeted.whisper.created);

            // Given the same setup, but the deleting user is not the whisper's target
            // When they delete the other expense
            const nonTarget = await deleteAs(WHISPER_TARGET_ACCOUNT_ID + 1, 72000);

            // Then the whisper is invisible to them and the older comment is tracked instead
            expect(nonTarget.lastVisibleActionCreated).toBe(nonTarget.olderComment.created);
        });
    });

    describe('getNavigationUrlOnMoneyRequestDelete', () => {
        it("resolves the IOU report's last visible action for the given current user", async () => {
            const CHAT_REPORT_ID = '73001';
            const IOU_REPORT_ID = '73002';
            const DELETED_TRANSACTION_ID = '73003';
            const REMAINING_TRANSACTION_ID = '73004';
            const CURRENT_USER_ACCOUNT_ID = 919;

            const deletedIOUAction: ReportAction = {
                ...createRandomReportAction(73005),
                reportActionID: '73005',
                reportID: IOU_REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: DELETED_TRANSACTION_ID, amount: 100, currency: CONST.CURRENCY.USD, IOUReportID: IOU_REPORT_ID},
            };
            const chatReport: Report = {...createRandomReport(73001, undefined), reportID: CHAT_REPORT_ID, type: CONST.REPORT.TYPE.CHAT};
            const iouReport: Report = {
                ...createRandomReport(73002, undefined),
                reportID: IOU_REPORT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                chatReportID: CHAT_REPORT_ID,
                currency: CONST.CURRENCY.USD,
                total: -200,
            };

            // Given an expense report that keeps another expense after this one is deleted, so its last visible action gets recomputed
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${CHAT_REPORT_ID}`, chatReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${IOU_REPORT_ID}`, iouReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${DELETED_TRANSACTION_ID}`, {
                ...createRandomTransaction(73003),
                transactionID: DELETED_TRANSACTION_ID,
                reportID: IOU_REPORT_ID,
                amount: -100,
                currency: CONST.CURRENCY.USD,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${REMAINING_TRANSACTION_ID}`, {
                ...createRandomTransaction(73004),
                transactionID: REMAINING_TRANSACTION_ID,
                reportID: IOU_REPORT_ID,
                amount: -100,
                currency: CONST.CURRENCY.USD,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${IOU_REPORT_ID}`, {[deletedIOUAction.reportActionID]: deletedIOUAction});
            await waitForBatchedUpdates();
            const getLastVisibleActionSpy = jest.spyOn(require('@libs/ReportActionsUtils'), 'getLastVisibleAction');

            // When the navigation URL is calculated for the current user
            getNavigationUrlOnMoneyRequestDelete({
                transactionID: DELETED_TRANSACTION_ID,
                reportAction: deletedIOUAction,
                transactionThreadReport: undefined,
                iouReport,
                iouReportTransactions: await getReportTransactionsFromOnyx(IOU_REPORT_ID),
                chatReport,
                isChatReportArchived: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                isSingleTransactionView: false,
            });

            // Then the last visible action is resolved with that user's whisper visibility instead of the session fallback
            expect(getLastVisibleActionSpy).toHaveBeenCalledWith(IOU_REPORT_ID, expect.anything(), expect.anything(), undefined, undefined, CURRENT_USER_ACCOUNT_ID);
            getLastVisibleActionSpy.mockRestore();
        });
    });

    describe('archived invoice chat handling', () => {
        it('clears hasOutstandingChildRequest when deleting an invoice in an archived invoice chat with a remaining sibling invoice', async () => {
            // Given an archived individual invoice chat holding two submitted invoices, where the first invoice's only transaction is deleted
            const invoiceChatReportID = '84001';
            const deletedInvoiceReportID = '84002';
            const siblingInvoiceReportID = '84003';
            const deletedTransactionID = '84004';

            const invoiceChatReport: Report = {
                ...createRandomReport(84001, CONST.REPORT.CHAT_TYPE.INVOICE),
                reportID: invoiceChatReportID,
                type: CONST.REPORT.TYPE.CHAT,
                hasOutstandingChildRequest: true,
                invoiceReceiver: {type: CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL, accountID: RORY_ACCOUNT_ID},
            };
            const deletedInvoiceReport: Report = {
                ...createRandomReport(84002, undefined),
                reportID: deletedInvoiceReportID,
                type: CONST.REPORT.TYPE.INVOICE,
                chatReportID: invoiceChatReportID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                total: 1000,
                currency: CONST.CURRENCY.USD,
            };
            const siblingInvoiceReport: Report = {
                ...createRandomReport(84003, undefined),
                reportID: siblingInvoiceReportID,
                type: CONST.REPORT.TYPE.INVOICE,
                chatReportID: invoiceChatReportID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                total: 2000,
                currency: CONST.CURRENCY.USD,
            };
            const deletedTransaction: Transaction = {
                ...createRandomTransaction(84004),
                transactionID: deletedTransactionID,
                reportID: deletedInvoiceReportID,
                amount: 1000,
                currency: CONST.CURRENCY.USD,
            };
            const deletedIOUAction: ReportAction = {
                ...createRandomReportAction(84005),
                reportActionID: '84005',
                reportID: deletedInvoiceReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    IOUTransactionID: deletedTransactionID,
                    IOUReportID: deletedInvoiceReportID,
                    amount: 1000,
                    currency: CONST.CURRENCY.USD,
                },
            };
            const deletedPreview: ReportAction = {
                ...createRandomReportAction(84006),
                reportActionID: '84006',
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                childReportID: deletedInvoiceReportID,
                originalMessage: {linkedReportID: deletedInvoiceReportID},
            };
            const siblingPreview: ReportAction = {
                ...createRandomReportAction(84007),
                reportActionID: '84007',
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                childReportID: siblingInvoiceReportID,
                originalMessage: {linkedReportID: siblingInvoiceReportID},
            };
            const chatReportActions: ReportActions = {
                [deletedPreview.reportActionID]: deletedPreview,
                [siblingPreview.reportActionID]: siblingPreview,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${invoiceChatReportID}`, invoiceChatReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${deletedInvoiceReportID}`, deletedInvoiceReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${siblingInvoiceReportID}`, siblingInvoiceReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${deletedTransactionID}`, deletedTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${deletedInvoiceReportID}`, {[deletedIOUAction.reportActionID]: deletedIOUAction});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${invoiceChatReportID}`, chatReportActions);
            await waitForBatchedUpdates();

            // When deleting the invoice's only transaction while offline with isChatIOUReportArchived set to true
            mockFetch?.pause?.();
            deleteMoneyRequest({
                iouReportNameValuePairs: undefined,
                isChatIOUReportArchived: true,
                isArchivedIOUReport: true,
                transactionThreadReportActions: undefined,
                chatReportActions,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionID: deletedTransactionID,
                reportAction: deletedIOUAction,
                transactions: {},
                violations: {},
                iouReport: deletedInvoiceReport,
                iouReportTransactions: [deletedTransaction],
                chatReport: invoiceChatReport,
                transactionThreadReport: undefined,
                allTransactionViolationsParam: {},
                currentUserAccountID: RORY_ACCOUNT_ID,
                currentUserEmail: RORY_EMAIL,
                policy: undefined,
            });
            await waitForBatchedUpdates();

            // Then the archived chat clears hasOutstandingChildRequest because the remaining sibling invoice is not payable
            const updatedChatReport = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${invoiceChatReportID}`,
                    callback: (val) => {
                        connection.unsubscribe();
                        resolve(val);
                    },
                });
            });
            expect(updatedChatReport?.hasOutstandingChildRequest).toBe(false);
            mockFetch?.resume?.();
        });
    });
});
