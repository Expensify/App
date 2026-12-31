import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import {putOnHold} from '@libs/actions/IOU/Hold';
import {cancelPayment, completePaymentOnboarding, markReportPaymentReceived, payInvoice, payMoneyRequest, payViaABA, payViaABAOnSearch} from '@libs/actions/IOU/PayMoneyRequest';
import type {PayMoneyRequestFunctionParams} from '@libs/actions/IOU/PayMoneyRequest';
import {requestMoney} from '@libs/actions/IOU/TrackExpense';
import initOnyxDerivedValues from '@libs/actions/OnyxDerived';
import {settlePaymentWithoutWiseQuote, takePaymentsToPayWithQuote} from '@libs/actions/PaymentsWithoutWiseQuote';
import {createWorkspace, generatePolicyID} from '@libs/actions/Policy/Policy';
import {notifyNewAction} from '@libs/actions/Report/reportActionSubscribers';
import * as APIActions from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import type * as PolicyUtils from '@libs/PolicyUtils';
import {getOriginalMessage, getReportActionHtml, getReportActionText, isMoneyRequestAction} from '@libs/ReportActionsUtils';
import {buildOptimisticIOUReport, buildOptimisticIOUReportAction, canMergeReports} from '@libs/ReportUtils';
import {isSearchReportWaitingOnBankAccount} from '@libs/SearchUIUtils';
import {buildOptimisticTransaction} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import DateUtils from '@src/libs/DateUtils';
import Navigation from '@src/libs/Navigation/Navigation';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {BankAccountList, IntroSelected, Policy, Report, TransactionViolation} from '@src/types/onyx';
import type ReportAction from '@src/types/onyx/ReportAction';
import type {ReportActions, ReportActionsCollectionDataSet} from '@src/types/onyx/ReportAction';
import type {SearchReport, SearchResultDataType} from '@src/types/onyx/SearchResults';
import type Transaction from '@src/types/onyx/Transaction';
import type {TransactionCollectionDataSet} from '@src/types/onyx/Transaction';
import type WiseQuote from '@src/types/onyx/WiseQuote';
import type {WiseQuoteRequest} from '@src/types/onyx/WiseQuote';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry, OnyxInputValue} from 'react-native-onyx';

import {format} from 'date-fns';
import Onyx from 'react-native-onyx';

import type {MockFetch} from '../../utils/TestHelper';

import createRandomPolicy from '../../utils/collections/policies';
import createRandomReportAction from '../../utils/collections/reportActions';
import {createRandomReport} from '../../utils/collections/reports';
import createRandomTransaction from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';
import getOnyxValue from '../../utils/getOnyxValue';
import {createGlobalFetchMock, formatPhoneNumber, getCurrencyDecimalsLocal, getOnyxData, getRequiredOnyxUpdate, getRequiredWriteCall, translateLocal} from '../../utils/TestHelper';
import {readProperty, requireRecordArrayProperty, requireStringProperty} from '../../utils/typeGuards';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const topMostReportID = '23423423';

function chatReportPolicyFromChat(chatReport: OnyxEntry<Report>): Policy {
    return {
        ...createRandomPolicy(0),
        id: chatReport?.policyID ?? CONST.POLICY.ID_FAKE,
    };
}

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

jest.mock('@src/libs/actions/Report/reportActionSubscribers', () => ({
    ...jest.requireActual<Record<string, unknown>>('@src/libs/actions/Report/reportActionSubscribers'),
    notifyNewAction: jest.fn(),
}));
jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => jest.fn());
jest.mock('@libs/Navigation/helpers/isReportTopmostSplitNavigator', () => jest.fn());
jest.mock('@hooks/useCardFeedsForDisplay', () => jest.fn(() => ({defaultCardFeed: null, cardFeedsByPolicy: {}})));

jest.mock('@libs/PolicyUtils', () => ({
    ...jest.requireActual<typeof PolicyUtils>('@libs/PolicyUtils'),
    isPaidGroupPolicy: jest.fn().mockReturnValue(true),
    isPolicyOwner: jest.fn().mockImplementation((policy?: OnyxEntry<Policy>, currentUserAccountID?: number) => !!currentUserAccountID && policy?.ownerAccountID === currentUserAccountID),
}));

const CARLOS_EMAIL = 'cmartins@expensifail.com';
const CARLOS_ACCOUNT_ID = 1;
const RORY_EMAIL = 'rory@expensifail.com';
const RORY_ACCOUNT_ID = 3;
const RORY_PERSONAL_DETAILS_BY_LOGINS: PersonalDetailsByLogin = {
    [RORY_EMAIL]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
};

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

describe('actions/IOU/PayMoneyRequest', () => {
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

    let mockFetch: MockFetch;
    beforeEach(() => {
        jest.clearAllTimers();
        mockFetch = createGlobalFetchMock();
        global.fetch = mockFetch;
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('payMoneyRequestElsewhere', () => {
        it('clears outstanding IOUReport', () => {
            const amount = 10000;
            const comment = 'Giv money plz';
            const currentUserAccountID = 123;
            const currentUserLogin = 'existing@example.com';
            let chatReport: OnyxEntry<Report>;
            let iouReport: OnyxEntry<Report>;
            let createIOUAction: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>;
            let payIOUAction: OnyxEntry<ReportAction>;
            let transaction: OnyxEntry<Transaction>;
            requestMoney({
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                isVendorMatchingBetaEnabled: false,
                conciergeChat: undefined,
                report: {reportID: ''},
                participantParams: {
                    payeeEmail: RORY_EMAIL,
                    payeeAccountID: RORY_ACCOUNT_ID,
                    participant: {login: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID},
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
                isASAPSubmitBetaEnabled: false,
                currentUserAccountIDParam: currentUserAccountID,
                currentUserEmailParam: currentUserLogin,
                transactionViolations: {},
                policyRecentlyUsedCurrencies: [],
                existingTransactionDraft: undefined,
                isSelfTourViewed: false,
                quickAction: undefined,
                personalDetails: {},
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
            });
            return waitForBatchedUpdates()
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: ONYXKEYS.COLLECTION.REPORT,
                                callback: (allReports) => {
                                    connection.unsubscribe();

                                    expect(Object.values(allReports ?? {}).length).toBe(3);

                                    const chatReports = Object.values(allReports ?? {}).filter((report) => report?.type === CONST.REPORT.TYPE.CHAT);
                                    chatReport = chatReports.at(0);
                                    expect(chatReport).toBeTruthy();
                                    expect(chatReport).toHaveProperty('reportID');
                                    expect(chatReport).toHaveProperty('iouReportID');

                                    iouReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.IOU);
                                    expect(iouReport).toBeTruthy();
                                    expect(iouReport).toHaveProperty('reportID');
                                    expect(iouReport).toHaveProperty('chatReportID');

                                    expect(chatReport?.iouReportID).toBe(iouReport?.reportID);
                                    expect(iouReport?.chatReportID).toBe(chatReport?.reportID);

                                    expect(chatReport?.pendingFields).toBeFalsy();
                                    expect(iouReport?.pendingFields).toBeFalsy();

                                    resolve();
                                },
                            });
                        }),
                )
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                                callback: (allReportActions) => {
                                    connection.unsubscribe();

                                    const reportActionsForIOUReport = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.iouReportID}`];

                                    createIOUAction = Object.values(reportActionsForIOUReport ?? {}).find(
                                        (reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> => isMoneyRequestAction(reportAction),
                                    );
                                    expect(createIOUAction).toBeTruthy();
                                    expect(createIOUAction?.reportID).toBe(iouReport?.reportID);

                                    resolve();
                                },
                            });
                        }),
                )
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: ONYXKEYS.COLLECTION.TRANSACTION,
                                callback: (allTransactions) => {
                                    connection.unsubscribe();
                                    expect(Object.values(allTransactions ?? {}).length).toBe(1);
                                    transaction = Object.values(allTransactions ?? {}).find((t) => t);
                                    expect(transaction).toBeTruthy();
                                    expect(transaction?.amount).toBe(amount);
                                    expect(transaction?.reportID).toBe(iouReport?.reportID);
                                    expect(createIOUAction && getOriginalMessage(createIOUAction)?.IOUTransactionID).toBe(transaction?.transactionID);
                                    resolve();
                                },
                            });
                        }),
                )
                .then(async () => {
                    mockFetch?.pause?.();
                    if (!chatReport || !iouReport) {
                        return waitForBatchedUpdates();
                    }
                    const iouReportTransactions = await getReportTransactionsFromOnyx(iouReport.reportID);
                    payMoneyRequest({
                        isChatIOUReportArchived: false,
                        personalDetailsByLogins: {},
                        bankAccountList: undefined,
                        isWiseReimbursementsBetaEnabled: false,
                        isASAPSubmitBetaEnabled: false,
                        conciergeChat: undefined,
                        paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                        chatReport,
                        iouReport,
                        iouReportTransactions,
                        introSelected: undefined,
                        currentUserAccountID,
                        currentUserLogin,
                        isSelfTourViewed: false,
                        userBillingGracePeriodEnds: undefined,
                        amountOwed: 0,
                        chatReportPolicy: chatReportPolicyFromChat(chatReport),
                        chatReportActions: undefined,
                        delegateAccountID: undefined,
                        isTrackIntentUser: false,
                        getCurrencyDecimals: getCurrencyDecimalsLocal,
                        rules: undefined,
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

                                    expect(Object.values(allReports ?? {}).length).toBe(3);

                                    chatReport = Object.values(allReports ?? {}).find((r) => r?.type === CONST.REPORT.TYPE.CHAT);
                                    iouReport = Object.values(allReports ?? {}).find((r) => r?.type === CONST.REPORT.TYPE.IOU);

                                    expect(chatReport?.iouReportID).toBeFalsy();

                                    // expect(iouReport.status).toBe(CONST.REPORT.STATUS_NUM.REIMBURSED);
                                    // expect(iouReport.stateNum).toBe(CONST.REPORT.STATE_NUM.APPROVED);

                                    resolve();
                                },
                            });
                        }),
                )
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                                callback: (allReportActions) => {
                                    connection.unsubscribe();

                                    const reportActionsForIOUReport = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`];
                                    expect(Object.values(reportActionsForIOUReport ?? {}).length).toBe(3);

                                    payIOUAction = Object.values(reportActionsForIOUReport ?? {}).find(
                                        (reportAction) => isMoneyRequestAction(reportAction) && getOriginalMessage(reportAction)?.type === CONST.IOU.REPORT_ACTION_TYPE.PAY,
                                    );
                                    expect(payIOUAction).toBeTruthy();
                                    expect(payIOUAction?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);

                                    resolve();
                                },
                            });
                        }),
                )
                .then(mockFetch?.resume)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: ONYXKEYS.COLLECTION.REPORT,
                                callback: (allReports) => {
                                    connection.unsubscribe();

                                    expect(Object.values(allReports ?? {}).length).toBe(3);

                                    chatReport = Object.values(allReports ?? {}).find((r) => r?.type === CONST.REPORT.TYPE.CHAT);
                                    iouReport = Object.values(allReports ?? {}).find((r) => r?.type === CONST.REPORT.TYPE.IOU);

                                    expect(chatReport?.iouReportID).toBeFalsy();

                                    // expect(iouReport.status).toBe(CONST.REPORT.STATUS_NUM.REIMBURSED);
                                    // expect(iouReport.stateNum).toBe(CONST.REPORT.STATE_NUM.APPROVED);

                                    resolve();
                                },
                            });
                        }),
                )
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                                callback: (allReportActions) => {
                                    connection.unsubscribe();

                                    const reportActionsForIOUReport = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`];
                                    expect(Object.values(reportActionsForIOUReport ?? {}).length).toBe(3);

                                    payIOUAction = Object.values(reportActionsForIOUReport ?? {}).find(
                                        (reportAction) => isMoneyRequestAction(reportAction) && getOriginalMessage(reportAction)?.type === CONST.IOU.REPORT_ACTION_TYPE.PAY,
                                    );
                                    resolve();

                                    expect(payIOUAction).toBeTruthy();
                                    expect(payIOUAction?.pendingAction).toBeFalsy();
                                },
                            });
                        }),
                );
        });
    });

    describe('pay expense report via ACH', () => {
        const amount = 10000;
        const comment = '💸💸💸💸';
        const merchant = 'NASDAQ';

        afterEach(() => {
            mockFetch?.resume?.();
        });

        it('updates the expense request and expense report when paid while offline', () => {
            let expenseReport: OnyxEntry<Report>;
            let chatReport: OnyxEntry<Report>;

            mockFetch?.pause?.();
            Onyx.set(ONYXKEYS.SESSION, {
                email: CARLOS_EMAIL,
                accountID: CARLOS_ACCOUNT_ID,
            });
            return waitForBatchedUpdates()
                .then(() => {
                    createWorkspace({
                        conciergeChat: undefined,
                        policyOwner: {email: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID},
                        makeMeAdmin: true,
                        policyName: "Carlos's Workspace",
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
                            conciergeChat: undefined,
                            report: chatReport,
                            participantParams: {
                                payeeEmail: RORY_EMAIL,
                                payeeAccountID: RORY_ACCOUNT_ID,
                                participant: {
                                    login: CARLOS_EMAIL,
                                    accountID: CARLOS_ACCOUNT_ID,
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
                            getCurrencyDecimals: getCurrencyDecimalsLocal,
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
                                    expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.IOU);

                                    resolve();
                                },
                            });
                        }),
                )
                .then(async () => {
                    if (!chatReport || !expenseReport) {
                        return waitForBatchedUpdates();
                    }
                    const iouReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
                    payMoneyRequest({
                        isChatIOUReportArchived: false,
                        personalDetailsByLogins: {},
                        bankAccountList: undefined,
                        isWiseReimbursementsBetaEnabled: false,
                        isASAPSubmitBetaEnabled: false,
                        conciergeChat: undefined,
                        paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
                        chatReport,
                        iouReport: expenseReport,
                        iouReportTransactions,
                        introSelected: undefined,
                        currentUserAccountID: CARLOS_ACCOUNT_ID,
                        currentUserLogin: CARLOS_EMAIL,
                        isSelfTourViewed: false,
                        userBillingGracePeriodEnds: undefined,
                        amountOwed: 0,
                        chatReportPolicy: chatReportPolicyFromChat(chatReport),
                        chatReportActions: undefined,
                        delegateAccountID: undefined,
                        isTrackIntentUser: false,
                        getCurrencyDecimals: getCurrencyDecimalsLocal,
                        rules: undefined,
                    });
                    return waitForBatchedUpdates();
                })
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
                                callback: (allActions) => {
                                    connection.unsubscribe();
                                    expect(Object.values(allActions ?? {})).toEqual(
                                        expect.arrayContaining([
                                            expect.objectContaining({
                                                message: expect.arrayContaining([
                                                    expect.objectContaining({
                                                        html: `paid $${amount / 100}.00 with Expensify`,
                                                        text: `paid $${amount / 100}.00 with Expensify`,
                                                    }),
                                                ]),
                                                originalMessage: expect.objectContaining({
                                                    amount,
                                                    paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
                                                    type: 'pay',
                                                }),
                                            }),
                                        ]),
                                    );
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
                                    const updatedIOUReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.IOU);
                                    const updatedChatReport = Object.values(allReports ?? {}).find((report) => report?.reportID === expenseReport?.chatReportID);
                                    expect(updatedIOUReport).toEqual(
                                        expect.objectContaining({
                                            lastMessageHtml: `paid $${amount / 100}.00 with Expensify`,
                                            lastMessageText: `paid $${amount / 100}.00 with Expensify`,
                                            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                                            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                                        }),
                                    );
                                    expect(updatedChatReport).toEqual(
                                        expect.objectContaining({
                                            lastMessageHtml: `paid $${amount / 100}.00 with Expensify`,
                                            lastMessageText: `paid $${amount / 100}.00 with Expensify`,
                                        }),
                                    );
                                    resolve();
                                },
                            });
                        }),
                );
        });

        it('shows an error when paying results in an error', () => {
            let expenseReport: OnyxEntry<Report>;
            let chatReport: OnyxEntry<Report>;

            Onyx.set(ONYXKEYS.SESSION, {
                email: CARLOS_EMAIL,
                accountID: CARLOS_ACCOUNT_ID,
            });
            return waitForBatchedUpdates()
                .then(() => {
                    createWorkspace({
                        conciergeChat: undefined,
                        policyOwner: {email: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID},
                        makeMeAdmin: true,
                        policyName: "Carlos's Workspace",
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
                            conciergeChat: undefined,
                            report: chatReport,
                            participantParams: {
                                payeeEmail: RORY_EMAIL,
                                payeeAccountID: RORY_ACCOUNT_ID,
                                participant: {
                                    login: CARLOS_EMAIL,
                                    accountID: CARLOS_ACCOUNT_ID,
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
                            getCurrencyDecimals: getCurrencyDecimalsLocal,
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
                                    expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.IOU);

                                    resolve();
                                },
                            });
                        }),
                )
                .then(async () => {
                    mockFetch?.fail?.();
                    if (!chatReport || !expenseReport) {
                        return waitForBatchedUpdates();
                    }
                    const iouReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
                    payMoneyRequest({
                        isChatIOUReportArchived: false,
                        personalDetailsByLogins: {},
                        bankAccountList: undefined,
                        isWiseReimbursementsBetaEnabled: false,
                        isASAPSubmitBetaEnabled: false,
                        conciergeChat: undefined,
                        paymentType: 'ACH',
                        chatReport,
                        iouReport: expenseReport,
                        iouReportTransactions,
                        introSelected: undefined,
                        currentUserAccountID: CARLOS_ACCOUNT_ID,
                        currentUserLogin: CARLOS_EMAIL,
                        isSelfTourViewed: false,
                        userBillingGracePeriodEnds: undefined,
                        amountOwed: 0,
                        chatReportPolicy: chatReportPolicyFromChat(chatReport),
                        chatReportActions: undefined,
                        delegateAccountID: undefined,
                        isTrackIntentUser: false,
                        getCurrencyDecimals: getCurrencyDecimalsLocal,
                        rules: undefined,
                    });
                    return waitForBatchedUpdates();
                })
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
                                callback: (allActions) => {
                                    connection.unsubscribe();
                                    const erroredAction = Object.values(allActions ?? {}).find((action) => !isEmptyObject(action?.errors));
                                    expect(Object.values(erroredAction?.errors ?? {}).at(0)).toEqual(translateLocal('iou.error.other'));
                                    resolve();
                                },
                            });
                        }),
                );
        });
    });

    describe('payMoneyRequest', () => {
        it('should apply optimistic data correctly', async () => {
            // Given an outstanding IOU report
            const chatReport = {
                ...createRandomReport(0, undefined),
                lastReadTime: DateUtils.getDBTime(),
                lastVisibleActionCreated: DateUtils.getDBTime(),
            };
            const iouReport = {
                ...createRandomReport(1, undefined),
                chatType: undefined,
                type: CONST.REPORT.TYPE.IOU,
                total: 10,
            };
            mockFetch?.pause?.();

            jest.advanceTimersByTime(10);

            // When paying the IOU report
            const chatReportPolicy = chatReportPolicyFromChat(chatReport);
            payMoneyRequest({
                isChatIOUReportArchived: false,
                personalDetailsByLogins: {},
                bankAccountList: undefined,
                isWiseReimbursementsBetaEnabled: false,
                isASAPSubmitBetaEnabled: false,
                conciergeChat: undefined,
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                chatReport,
                iouReport,
                iouReportTransactions: [],
                introSelected: undefined,
                currentUserAccountID: CARLOS_ACCOUNT_ID,
                currentUserLogin: CARLOS_EMAIL,
                isSelfTourViewed: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                chatReportPolicy,
                chatReportActions: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
            });

            await waitForBatchedUpdates();

            // Then the optimistic data should be applied correctly
            const payReportAction = await new Promise<ReportAction | undefined>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`,
                    callback: (reportActions) => {
                        connection.unsubscribe();
                        resolve(Object.values(reportActions ?? {}).pop());
                    },
                });
            });

            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        expect(report?.lastVisibleActionCreated).toBe(chatReport.lastVisibleActionCreated);
                        expect(report?.hasOutstandingChildRequest).toBe(false);
                        expect(report?.iouReportID).toBeUndefined();
                        expect(new Date(report?.lastReadTime ?? '').getTime()).toBeGreaterThan(new Date(chatReport?.lastReadTime ?? '').getTime());
                        expect(report?.lastMessageText).toBe(getReportActionText(payReportAction));
                        expect(report?.lastMessageHtml).toBe(getReportActionHtml(payReportAction));
                        resolve();
                    },
                });
            });

            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        expect(report?.hasOutstandingChildRequest).toBe(false);
                        expect(report?.statusNum).toBe(CONST.REPORT.STATUS_NUM.REIMBURSED);
                        expect(report?.lastVisibleActionCreated).toBe(payReportAction?.created);
                        expect(report?.lastMessageText).toBe(getReportActionText(payReportAction));
                        expect(report?.lastMessageHtml).toBe(getReportActionHtml(payReportAction));
                        expect(report?.pendingFields).toEqual({
                            preview: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            reimbursed: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                        });
                        resolve();
                    },
                });
            });

            mockFetch?.resume?.();
        });

        it('puts the payment failure error on the chat report preview, not only inside the expense report', async () => {
            // Given an outstanding IOU report that is previewed in the chat the payer is looking at
            const chatReport = {
                ...createRandomReport(20, undefined),
                lastReadTime: DateUtils.getDBTime(),
                lastVisibleActionCreated: DateUtils.getDBTime(),
            };
            const iouReport = {
                ...createRandomReport(21, undefined),
                chatType: undefined,
                type: CONST.REPORT.TYPE.IOU,
                chatReportID: chatReport.reportID,
                total: 10,
            };
            const reportPreviewAction: ReportAction = {
                ...createRandomReportAction(22),
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                originalMessage: {linkedReportID: iouReport.reportID},
            };
            const chatReportActions: ReportActions = {[reportPreviewAction.reportActionID]: reportPreviewAction};

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`, chatReportActions);
            await waitForBatchedUpdates();

            // When the server rejects the payment, which is what happens to a payment queued offline against an
            // expense the requestor deleted in the meantime
            mockFetch?.fail?.();
            payMoneyRequest({
                isChatIOUReportArchived: false,
                personalDetailsByLogins: {},
                bankAccountList: undefined,
                isWiseReimbursementsBetaEnabled: false,
                isASAPSubmitBetaEnabled: false,
                conciergeChat: undefined,
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                chatReport,
                iouReport,
                iouReportTransactions: [],
                introSelected: undefined,
                currentUserAccountID: CARLOS_ACCOUNT_ID,
                currentUserLogin: CARLOS_EMAIL,
                isSelfTourViewed: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                chatReportPolicy: chatReportPolicyFromChat(chatReport),
                chatReportActions,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            // Then the error is on the preview in the chat. The pay action also carries it, but that action lives in
            // the expense report, which the payer can no longer reach once it has been deleted.
            const updatedChatActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}` as const);
            expect(updatedChatActions?.[reportPreviewAction.reportActionID]?.errors).toBeTruthy();

            mockFetch?.succeed?.();
        });

        describe('delegateAccountID forwarding', () => {
            it('sets delegateAccountID on the pay IOU action when delegateAccountID is provided', async () => {
                const DELEGATE_ACCOUNT_ID = 999;
                const chatReport = {
                    ...createRandomReport(0, undefined),
                    lastReadTime: DateUtils.getDBTime(),
                    lastVisibleActionCreated: DateUtils.getDBTime(),
                };
                const iouReport = {
                    ...createRandomReport(1, undefined),
                    chatType: undefined,
                    type: CONST.REPORT.TYPE.IOU,
                    total: 10,
                };
                mockFetch?.pause?.();

                payMoneyRequest({
                    isChatIOUReportArchived: false,
                    personalDetailsByLogins: {},
                    bankAccountList: undefined,
                    isWiseReimbursementsBetaEnabled: false,
                    isASAPSubmitBetaEnabled: false,
                    conciergeChat: undefined,
                    paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                    chatReport,
                    iouReport,
                    iouReportTransactions: [],
                    introSelected: undefined,
                    currentUserAccountID: CARLOS_ACCOUNT_ID,
                    currentUserLogin: CARLOS_EMAIL,
                    isSelfTourViewed: false,
                    userBillingGracePeriodEnds: undefined,
                    amountOwed: 0,
                    chatReportPolicy: chatReportPolicyFromChat(chatReport),
                    chatReportActions: undefined,
                    delegateAccountID: DELEGATE_ACCOUNT_ID,
                    isTrackIntentUser: false,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    rules: undefined,
                });

                await waitForBatchedUpdates();

                const payReportAction = await new Promise<ReportAction | undefined>((resolve) => {
                    const connection = Onyx.connect({
                        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`,
                        callback: (reportActions) => {
                            connection.unsubscribe();
                            resolve(Object.values(reportActions ?? {}).pop());
                        },
                    });
                });

                expect(payReportAction?.delegateAccountID).toBe(DELEGATE_ACCOUNT_ID);

                mockFetch?.resume?.();
            });
            it('records the caller’s bank account details on an expense payment instead of reading cached accounts', async () => {
                // Given an expense report and an account whose cached number differs from the caller’s snapshot.
                const bankAccountID = 999;
                await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, {[bankAccountID]: {bankCurrency: CONST.CURRENCY.USD, bankCountry: CONST.COUNTRY.US, accountData: {accountNumber: 'XXXX1111'}}});
                const chatReport = {
                    ...createRandomReport(0, undefined),
                    lastReadTime: DateUtils.getDBTime(),
                    lastVisibleActionCreated: DateUtils.getDBTime(),
                };
                const iouReport = {
                    ...createRandomReport(1, undefined),
                    chatType: undefined,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    total: 10,
                };
                mockFetch?.pause?.();

                // When paying with the account provided by the caller.
                payMoneyRequest({
                    isChatIOUReportArchived: false,
                    personalDetailsByLogins: {},
                    bankAccountList: {[bankAccountID]: {bankCurrency: CONST.CURRENCY.USD, bankCountry: CONST.COUNTRY.US, accountData: {accountNumber: 'XXXX9876'}}},
                    isWiseReimbursementsBetaEnabled: false,
                    methodID: bankAccountID,
                    isASAPSubmitBetaEnabled: false,
                    conciergeChat: undefined,
                    paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
                    chatReport,
                    iouReport,
                    iouReportTransactions: [],
                    introSelected: undefined,
                    currentUserAccountID: CARLOS_ACCOUNT_ID,
                    currentUserLogin: CARLOS_EMAIL,
                    isSelfTourViewed: false,
                    userBillingGracePeriodEnds: undefined,
                    amountOwed: 0,
                    chatReportPolicy: chatReportPolicyFromChat(chatReport),
                    chatReportActions: undefined,
                    delegateAccountID: undefined,
                    isTrackIntentUser: false,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    rules: undefined,
                });

                await waitForBatchedUpdates();

                const payReportAction = await new Promise<ReportAction | undefined>((resolve) => {
                    const connection = Onyx.connect({
                        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`,
                        callback: (reportActions) => {
                            connection.unsubscribe();
                            resolve(Object.values(reportActions ?? {}).pop());
                        },
                    });
                });

                // Then the action records the selected account and its current number for every viewer.
                expect(payReportAction && isMoneyRequestAction(payReportAction) ? getOriginalMessage(payReportAction) : undefined).toEqual(
                    expect.objectContaining({bankAccountID, accountNumber: 'XXXX9876'}),
                );

                mockFetch?.resume?.();
            });
        });

        function buildWisePayment(iouReport: Report): PayMoneyRequestFunctionParams {
            const bankAccountID = 999;
            const chatReport = {...createRandomReport(0, undefined), lastReadTime: DateUtils.getDBTime(), lastVisibleActionCreated: DateUtils.getDBTime()};
            return {
                bankAccountList: {
                    [bankAccountID]: {
                        bankCurrency: CONST.CURRENCY.USD,
                        bankCountry: CONST.COUNTRY.US,
                        accountData: {additionalData: {isGlobalReimbursementEnabled: true, globalReimbursementProvider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.WISE}},
                    },
                },
                isWiseReimbursementsBetaEnabled: true,
                methodID: bankAccountID,
                isASAPSubmitBetaEnabled: false,
                conciergeChat: undefined,
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
                chatReport,
                iouReport,
                iouReportTransactions: [],
                introSelected: undefined,
                currentUserAccountID: CARLOS_ACCOUNT_ID,
                currentUserLogin: CARLOS_EMAIL,
                isSelfTourViewed: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                chatReportPolicy: chatReportPolicyFromChat(chatReport),
                chatReportActions: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                isChatIOUReportArchived: false,
                personalDetailsByLogins: {},
            };
        }

        it('keeps a payment sent from a Wise account without a quote, so it can be paid again with one', async () => {
            // Given a Wise account set up for global reimbursements
            const iouReport = {...createRandomReport(1, undefined), chatType: undefined, type: CONST.REPORT.TYPE.EXPENSE, total: 10};
            const payment = buildWisePayment(iouReport);
            mockFetch?.pause?.();

            // When the admin pays from it without a quote, the backend asks for one, and the admin pays again with the confirmed quote
            payMoneyRequest(payment);
            settlePaymentWithoutWiseQuote(iouReport.reportID, true);
            const keptPayments = takePaymentsToPayWithQuote();
            payMoneyRequest({...payment, wiseQuoteID: 'quote'});
            await waitForBatchedUpdates();

            // Then only the payment without a quote is kept, since the backend can ask a quote only for that one
            expect(keptPayments).toEqual([payment]);
            expect(settlePaymentWithoutWiseQuote(iouReport.reportID, true)).toBe(false);

            mockFetch?.resume?.();
        });

        it('does not keep a payment the admin sent from the Wise quote modal without a quote', async () => {
            // Given a Wise account whose quote request the server answered with no quote
            const iouReport = {...createRandomReport(1, undefined), chatType: undefined, type: CONST.REPORT.TYPE.EXPENSE, total: 10};
            const payment = buildWisePayment(iouReport);
            mockFetch?.pause?.();

            // When the admin pays from the quote modal without a quote and the backend asks for one
            payMoneyRequest({...payment, isPaidFromWiseQuote: true});
            await waitForBatchedUpdates();

            // Then the payment isn't paid again with a quote, since the quote would answer with no quote again and open with no end
            expect(settlePaymentWithoutWiseQuote(iouReport.reportID, true)).toBe(false);
            expect(takePaymentsToPayWithQuote()).toEqual([]);

            mockFetch?.resume?.();
        });

        it('calls notifyNewAction for the top most report', () => {
            // Given two expenses in an iou report where one of them held
            const iouReport = buildOptimisticIOUReport(1, 2, 100, '1', 'USD', getCurrencyDecimalsLocal);
            const transaction1 = buildOptimisticTransaction({
                transactionParams: {
                    amount: 100,
                    currency: 'USD',
                    reportID: iouReport.reportID,
                },
            });
            const transaction2 = buildOptimisticTransaction({
                transactionParams: {
                    amount: 100,
                    currency: 'USD',
                    reportID: iouReport.reportID,
                },
            });
            const transactionCollectionDataSet: TransactionCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction1.transactionID}`]: transaction1,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction2.transactionID}`]: transaction2,
            };
            const iouActions: ReportAction[] = [];
            for (const transaction of [transaction1, transaction2]) {
                iouActions.push(
                    buildOptimisticIOUReportAction({
                        getCurrencyDecimals: getCurrencyDecimalsLocal,
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                        amount: transaction.amount,
                        currency: transaction.currency,
                        comment: '',
                        participants: [],
                        transactionID: transaction.transactionID,
                    }),
                );
            }
            const actions: OnyxInputValue<ReportActions> = {};
            for (const iouAction of iouActions) {
                actions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouAction.reportActionID}`] = iouAction;
            }
            const actionCollectionDataSet: ReportActionsCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`]: actions,
            };

            return waitForBatchedUpdates()
                .then(() =>
                    Onyx.multiSet({
                        ...transactionCollectionDataSet,
                        ...actionCollectionDataSet,
                    }),
                )
                .then(() => {
                    putOnHold({
                        transactionID: transaction1.transactionID,
                        transaction: transaction1,
                        comment: 'comment',
                        initialReportID: iouReport.reportID,
                        initialReport: iouReport,
                        transactionReport: iouReport,
                        transactionReportActions: undefined,
                        isOffline: false,
                        currentUserLogin: RORY_EMAIL,
                        currentUserAccountID: RORY_ACCOUNT_ID,
                        transactionViolations: undefined,
                        isTrackIntentUser: false,
                        delegateAccountID: undefined,
                        rules: undefined,
                        ancestors: [],
                    });
                    return waitForBatchedUpdates();
                })
                .then(() => {
                    // When partially paying  an iou report from the chat report via the report preview
                    const partialPayChatReport = {
                        reportID: topMostReportID,
                        policyID: CONST.POLICY.ID_FAKE,
                    };
                    payMoneyRequest({
                        isChatIOUReportArchived: false,
                        personalDetailsByLogins: {},
                        bankAccountList: undefined,
                        isWiseReimbursementsBetaEnabled: false,
                        isASAPSubmitBetaEnabled: false,
                        conciergeChat: undefined,
                        paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                        chatReport: partialPayChatReport,
                        iouReport,
                        iouReportTransactions: [transaction1, transaction2],
                        introSelected: undefined,
                        currentUserAccountID: CARLOS_ACCOUNT_ID,
                        currentUserLogin: CARLOS_EMAIL,
                        full: false,
                        isSelfTourViewed: false,
                        userBillingGracePeriodEnds: undefined,
                        amountOwed: 0,
                        chatReportPolicy: chatReportPolicyFromChat(partialPayChatReport),
                        chatReportActions: undefined,
                        delegateAccountID: undefined,
                        isTrackIntentUser: false,
                        getCurrencyDecimals: getCurrencyDecimalsLocal,
                        rules: undefined,
                    });
                    return waitForBatchedUpdates();
                })
                .then(() => {
                    // Then notifyNewAction should be called on the top most report.
                    expect(notifyNewAction).toHaveBeenCalledWith(topMostReportID, undefined, true);
                });
        });

        const getNewExpenseReport = async (paidReport: Pick<Report, 'reportID' | 'chatReportID'>) => {
            const allReports = await getOnyxValue(ONYXKEYS.COLLECTION.REPORT);
            return Object.values(allReports ?? {}).find((report) => report?.chatReportID === paidReport.chatReportID && report?.reportID !== paidReport.reportID);
        };

        it('new expense report should be a draft report when paying partially and the approval is disabled', async () => {
            // Given an expense report on a workspace that doesn't require approval
            const adminAccountID = 1;
            const employeeAccountID = 3;
            const adminEmail = 'admin@test.com';
            const employeeEmail = 'employee@test.com';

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

            // Create policy with no approval required
            const policy = {
                id: '1',
                name: 'Test Policy',
                role: CONST.POLICY.ROLE.ADMIN,
                owner: adminEmail,
                outputCurrency: CONST.CURRENCY.USD,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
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
            const expenseReport = {
                reportID: '123',
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: employeeAccountID,
                managerID: adminAccountID,
                policyID: policy.id,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
                total: 1000,
                currency: 'USD',
                parentReportID: '456',
                chatReportID: '456',
            };

            const chatReport = {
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

            // When only part of the report is paid, which moves the rest to a new report
            payMoneyRequest({
                isChatIOUReportArchived: false,
                personalDetailsByLogins: {[adminEmail]: {accountID: adminAccountID, login: adminEmail, displayName: 'Admin User'}},
                bankAccountList: undefined,
                isWiseReimbursementsBetaEnabled: false,
                isASAPSubmitBetaEnabled: false,
                conciergeChat: undefined,
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                chatReport,
                iouReport: expenseReport,
                iouReportTransactions: [],
                introSelected: undefined,
                currentUserAccountID: CARLOS_ACCOUNT_ID,
                currentUserLogin: CARLOS_EMAIL,
                full: false,
                policy,
                chatReportPolicy: policy,
                isSelfTourViewed: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                chatReportActions: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            // Then the new report is a draft, because nobody has to approve it
            const newExpenseReport = await getNewExpenseReport(expenseReport);
            expect(newExpenseReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.OPEN);
            expect(newExpenseReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.OPEN);
        });
        describe('scan-failed expenses', () => {
            const employeeAccountID = 3;
            const scanFailedPolicy: Policy = {
                ...createRandomPolicy(0),
                id: '1',
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                role: CONST.POLICY.ROLE.ADMIN,
                // Rory approves the report, so the new report the scan-failed expense moves to gets Rory as its manager
                approver: RORY_EMAIL,
            };
            const chatReport = {
                reportID: '456',
                isOwnPolicyExpenseChat: true,
                ownerAccountID: employeeAccountID,
                iouReportID: '123',
                policyID: scanFailedPolicy.id,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            } as Report;

            const buildTransaction = (transactionID: string, amount: number, isScanFailed: boolean): Transaction => ({
                ...buildOptimisticTransaction({
                    transactionParams: {
                        amount,
                        currency: 'USD',
                        reportID: '123',
                        merchant: 'Valid merchant',
                    },
                }),
                transactionID,
                ...(isScanFailed
                    ? {
                          merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                          iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                          receipt: {
                              state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED,
                              source: 'receipt.jpg',
                          },
                      }
                    : {}),
            });

            const setUpReport = async (transactions: Transaction[]) => {
                const expenseReport = {
                    reportID: '123',
                    type: CONST.REPORT.TYPE.EXPENSE,
                    ownerAccountID: employeeAccountID,
                    managerID: RORY_ACCOUNT_ID,
                    policyID: scanFailedPolicy.id,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                    total: transactions.reduce((sum, transaction) => sum + (transaction.amount ?? 0), 0),
                    currency: 'USD',
                    parentReportID: chatReport.reportID,
                    chatReportID: chatReport.reportID,
                } as Report;

                const reportActions: ReportActions = {};
                for (const transaction of transactions) {
                    const action = buildOptimisticIOUReportAction({
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                        amount: transaction.amount,
                        currency: 'USD',
                        comment: '',
                        participants: [],
                        transactionID: transaction.transactionID,
                        getCurrencyDecimals: getCurrencyDecimalsLocal,
                    });
                    reportActions[action.reportActionID] = action as ReportAction;
                }

                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${scanFailedPolicy.id}`, scanFailedPolicy);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, reportActions);
                await Onyx.multiSet(
                    Object.fromEntries(transactions.map((transaction) => [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction])) as TransactionCollectionDataSet,
                );
                await waitForBatchedUpdates();

                return expenseReport;
            };

            const pay = (expenseReport: Report, iouReportTransactions: Transaction[]) =>
                payMoneyRequest({
                    isChatIOUReportArchived: false,
                    personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                    bankAccountList: undefined,
                    isWiseReimbursementsBetaEnabled: false,
                    paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                    chatReport,
                    iouReport: expenseReport,
                    iouReportTransactions,
                    introSelected: undefined,
                    currentUserAccountID: RORY_ACCOUNT_ID,
                    currentUserLogin: RORY_EMAIL,
                    full: true,
                    policy: scanFailedPolicy,
                    chatReportPolicy: scanFailedPolicy,
                    isASAPSubmitBetaEnabled: true,
                    isSelfTourViewed: false,
                    userBillingGracePeriodEnds: undefined,
                    amountOwed: 0,
                    chatReportActions: undefined,
                    delegateAccountID: undefined,
                    isTrackIntentUser: false,
                    conciergeChat: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    rules: undefined,
                });

            it('moves the scan-failed expense to a new report when another expense is being paid', async () => {
                // Given a report with a payable expense and an expense whose scan failed without an amount
                const validTransaction = buildTransaction('valid1', -3000, false);
                const scanFailedTransaction = buildTransaction('scanFailed1', 0, true);
                const expenseReport = await setUpReport([validTransaction, scanFailedTransaction]);

                // When the report is paid
                pay(expenseReport, [validTransaction, scanFailedTransaction]);
                await waitForBatchedUpdates();

                // Then only the scan-failed expense moves to a new report, because it has nothing to pay yet
                const newReport = await getNewExpenseReport(expenseReport);
                expect(newReport).toBeDefined();
                const movedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${scanFailedTransaction.transactionID}`);
                expect(movedTransaction?.reportID).toBe(newReport?.reportID);
                const paidTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${validTransaction.transactionID}`);
                expect(paidTransaction?.reportID).toBe(expenseReport.reportID);

                const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`);
                const payAction = Object.values(reportActions ?? {}).find((action) => isMoneyRequestAction(action) && getOriginalMessage(action)?.type === CONST.IOU.REPORT_ACTION_TYPE.PAY);
                expect(payAction && isMoneyRequestAction(payAction) ? getOriginalMessage(payAction)?.amount : undefined).toBe(3000);
            });

            it('does not create a new report when every expense in the report is scan-failed', async () => {
                // Given a report whose only expense failed to scan
                const scanFailedTransaction = buildTransaction('scanFailed1', 0, true);
                const expenseReport = await setUpReport([scanFailedTransaction]);

                // When the report is paid
                pay(expenseReport, [scanFailedTransaction]);
                await waitForBatchedUpdates();

                // Then the expense stays where it is, because moving it would leave the paid report empty
                expect(await getNewExpenseReport(expenseReport)).toBeUndefined();
                const transaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${scanFailedTransaction.transactionID}`);
                expect(transaction?.reportID).toBe(expenseReport.reportID);
            });

            it('does not move a scan-failed expense that has an amount, so the payment total stays in sync with the backend', async () => {
                // Given a report with a payable expense and a scan-failed expense that has an amount
                const validTransaction = buildTransaction('valid1', -3000, false);
                const scanFailedTransaction = buildTransaction('scanFailed1', -5000, true);
                const expenseReport = await setUpReport([validTransaction, scanFailedTransaction]);

                // When the report is paid
                pay(expenseReport, [validTransaction, scanFailedTransaction]);
                await waitForBatchedUpdates();

                // Then no new report is created and both amounts are paid
                expect(await getNewExpenseReport(expenseReport)).toBeUndefined();
                const transaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${scanFailedTransaction.transactionID}`);
                expect(transaction?.reportID).toBe(expenseReport.reportID);

                const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`);
                const payAction = Object.values(reportActions ?? {}).find((action) => isMoneyRequestAction(action) && getOriginalMessage(action)?.type === CONST.IOU.REPORT_ACTION_TYPE.PAY);
                expect(payAction && isMoneyRequestAction(payAction) ? getOriginalMessage(payAction)?.amount : undefined).toBe(8000);
            });
        });

        it('should accept isSelfTourViewed as true and apply optimistic data correctly', async () => {
            const chatReport = {
                ...createRandomReport(0, undefined),
                lastReadTime: DateUtils.getDBTime(),
                lastVisibleActionCreated: DateUtils.getDBTime(),
            };
            const iouReport = {
                ...createRandomReport(1, undefined),
                chatType: undefined,
                type: CONST.REPORT.TYPE.IOU,
                total: 10,
            };
            mockFetch?.pause?.();

            jest.advanceTimersByTime(10);

            const chatReportPolicyTrueTour = chatReportPolicyFromChat(chatReport);
            payMoneyRequest({
                isChatIOUReportArchived: false,
                personalDetailsByLogins: {},
                bankAccountList: undefined,
                isWiseReimbursementsBetaEnabled: false,
                isASAPSubmitBetaEnabled: false,
                conciergeChat: undefined,
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                chatReport,
                iouReport,
                iouReportTransactions: [],
                introSelected: undefined,
                currentUserAccountID: CARLOS_ACCOUNT_ID,
                currentUserLogin: CARLOS_EMAIL,
                isSelfTourViewed: true,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                chatReportPolicy: chatReportPolicyTrueTour,
                chatReportActions: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
            });

            await waitForBatchedUpdates();

            // The IOU report should be settled with optimistic data regardless of isSelfTourViewed
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        expect(report?.hasOutstandingChildRequest).toBe(false);
                        expect(report?.statusNum).toBe(CONST.REPORT.STATUS_NUM.REIMBURSED);
                        resolve();
                    },
                });
            });

            mockFetch?.resume?.();
        });

        it('should accept isSelfTourViewed as false and apply optimistic data correctly', async () => {
            const chatReport = {
                ...createRandomReport(0, undefined),
                lastReadTime: DateUtils.getDBTime(),
                lastVisibleActionCreated: DateUtils.getDBTime(),
            };
            const iouReport = {
                ...createRandomReport(1, undefined),
                chatType: undefined,
                type: CONST.REPORT.TYPE.IOU,
                total: 10,
            };
            mockFetch?.pause?.();

            jest.advanceTimersByTime(10);

            const chatReportPolicyFalseTour = chatReportPolicyFromChat(chatReport);
            payMoneyRequest({
                isChatIOUReportArchived: false,
                personalDetailsByLogins: {},
                bankAccountList: undefined,
                isWiseReimbursementsBetaEnabled: false,
                isASAPSubmitBetaEnabled: false,
                conciergeChat: undefined,
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                chatReport,
                iouReport,
                iouReportTransactions: [],
                introSelected: undefined,
                currentUserAccountID: CARLOS_ACCOUNT_ID,
                currentUserLogin: CARLOS_EMAIL,
                isSelfTourViewed: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                chatReportPolicy: chatReportPolicyFalseTour,
                chatReportActions: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
            });

            await waitForBatchedUpdates();

            // The IOU report should be settled with optimistic data regardless of isSelfTourViewed
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        expect(report?.hasOutstandingChildRequest).toBe(false);
                        expect(report?.statusNum).toBe(CONST.REPORT.STATUS_NUM.REIMBURSED);
                        resolve();
                    },
                });
            });

            mockFetch?.resume?.();
        });

        it('should preserve chatReport hasOutstandingChildRequest if another child report is still outstanding', async () => {
            const currentUserAccountID = CARLOS_ACCOUNT_ID;
            const currentUserEmail = CARLOS_EMAIL;
            const fakePolicy: Policy = {
                ...createRandomPolicy(6),
                role: CONST.POLICY.ROLE.ADMIN,
                ownerAccountID: currentUserAccountID,
                areRulesEnabled: true,
                preventSelfApproval: false,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
                harvesting: {
                    enabled: false,
                },
            };
            const chatReport: Report = {
                ...createRandomReport(11, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                policyID: fakePolicy.id,
                hasOutstandingChildRequest: true,
                isOwnPolicyExpenseChat: true,
            };
            const reimbursedReport: Report = {
                ...createRandomReport(5, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                managerID: currentUserAccountID,
                ownerAccountID: currentUserAccountID,
                policyID: fakePolicy.id,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                chatReportID: chatReport.reportID,
                parentReportID: chatReport.reportID,
                total: -100,
                nonReimbursableTotal: 0,
            };
            const outstandingReport: Report = {
                ...createRandomReport(6, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                managerID: currentUserAccountID,
                ownerAccountID: currentUserAccountID,
                policyID: fakePolicy.id,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                chatReportID: chatReport.reportID,
                parentReportID: chatReport.reportID,
            };
            const reportPreview1: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                originalMessage: {
                    linkedReportID: reimbursedReport.reportID,
                },
            };
            const reportPreview2: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                originalMessage: {
                    linkedReportID: outstandingReport.reportID,
                },
            };
            const outstandingTransaction: Transaction = {
                ...createRandomTransaction(22),
                reportID: outstandingReport.reportID,
            };

            const mockChatReportActions = {
                [reportPreview1.reportActionID]: reportPreview1,
                [reportPreview2.reportActionID]: reportPreview2,
            };
            await Onyx.merge(ONYXKEYS.SESSION, {
                accountID: currentUserAccountID,
                email: currentUserEmail,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`, mockChatReportActions);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reimbursedReport.reportID}`, reimbursedReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${outstandingReport.reportID}`, outstandingReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${outstandingTransaction.transactionID}`, outstandingTransaction);

            mockFetch?.pause?.();

            markReportPaymentReceived({
                chatReport,
                iouReport: reimbursedReport,
                currentUserAccountID,
                currentUserEmail,
                chatReportActions: mockChatReportActions,
                isTrackIntentUser: false,
                allTransactionViolations: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                isChatReportArchived: false,
            });
            await waitForBatchedUpdates();

            const updatedChatReport = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            expect(updatedChatReport?.hasOutstandingChildRequest).toBe(true);

            mockFetch?.resume?.();
        });

        it('should not pay when amountOwed triggers billing restriction', async () => {
            const policyID = generatePolicyID();
            const ownerAccountID = CARLOS_ACCOUNT_ID;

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
            const pastDate = Math.floor(Date.now() / 1000) - 86400 * 30;
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END, pastDate);
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED, 100);

            const chatReport = {
                ...createRandomReport(0, undefined),
                policyID,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            };
            const iouReport = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.IOU,
                total: 10,
                policyID,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);

            jest.mocked(Navigation.navigate).mockClear();

            payMoneyRequest({
                isChatIOUReportArchived: false,
                personalDetailsByLogins: {},
                bankAccountList: undefined,
                isWiseReimbursementsBetaEnabled: false,
                isASAPSubmitBetaEnabled: false,
                conciergeChat: undefined,
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                chatReport,
                iouReport,
                iouReportTransactions: [],
                introSelected: undefined,
                currentUserAccountID: CARLOS_ACCOUNT_ID,
                currentUserLogin: CARLOS_EMAIL,
                isSelfTourViewed: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 100,
                ownerBillingGracePeriodEnd: pastDate,
                policy,
                chatReportPolicy: policy,
                chatReportActions: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
            });

            await waitForBatchedUpdates();

            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(policyID));
        });

        it('should navigate to restricted using chatReportPolicy when IOU policy id differs from chat workspace policy id', async () => {
            const workspacePolicyID = generatePolicyID();
            const expensePolicyID = generatePolicyID();

            await Onyx.set(ONYXKEYS.SESSION, {
                email: CARLOS_EMAIL,
                accountID: CARLOS_ACCOUNT_ID,
            });

            const workspacePolicy = {
                ...createRandomPolicy(9001),
                id: workspacePolicyID,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                role: CONST.POLICY.ROLE.ADMIN,
            };
            const expensePolicy = {
                ...createRandomPolicy(9002),
                id: expensePolicyID,
                ownerAccountID: 999,
                role: CONST.POLICY.ROLE.ADMIN,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${workspacePolicyID}`, workspacePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${expensePolicyID}`, expensePolicy);

            const pastDate = Math.floor(Date.now() / 1000) - 86400 * 30;
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END, pastDate);
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED, 100);

            const chatReport = {
                ...createRandomReport(0, undefined),
                policyID: workspacePolicyID,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            };
            const iouReport = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.IOU,
                total: 10,
                policyID: expensePolicyID,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);

            jest.mocked(Navigation.navigate).mockClear();

            payMoneyRequest({
                isChatIOUReportArchived: false,
                personalDetailsByLogins: {},
                bankAccountList: undefined,
                isWiseReimbursementsBetaEnabled: false,
                isASAPSubmitBetaEnabled: false,
                conciergeChat: undefined,
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                chatReport,
                iouReport,
                iouReportTransactions: [],
                introSelected: undefined,
                currentUserAccountID: CARLOS_ACCOUNT_ID,
                currentUserLogin: CARLOS_EMAIL,
                isSelfTourViewed: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 100,
                ownerBillingGracePeriodEnd: pastDate,
                policy: expensePolicy,
                chatReportPolicy: workspacePolicy,
                chatReportActions: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
            });

            await waitForBatchedUpdates();

            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(workspacePolicyID));
        });

        it('should not navigate to restricted when chatReportPolicy passes billing check with future owner grace period', async () => {
            const policyID = generatePolicyID();

            await Onyx.set(ONYXKEYS.SESSION, {
                email: CARLOS_EMAIL,
                accountID: CARLOS_ACCOUNT_ID,
            });
            const workspacePolicy = {
                ...createRandomPolicy(9003),
                id: policyID,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                role: CONST.POLICY.ROLE.ADMIN,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, workspacePolicy);

            const futureGraceEnd = Math.floor(Date.now() / 1000) + 86400 * 30;
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END, futureGraceEnd);
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED, 100);

            const chatReport = {
                ...createRandomReport(0, undefined),
                policyID,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            };
            const iouReport = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.IOU,
                total: 10,
                policyID,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);

            jest.mocked(Navigation.navigate).mockClear();

            payMoneyRequest({
                isChatIOUReportArchived: false,
                personalDetailsByLogins: {},
                bankAccountList: undefined,
                isWiseReimbursementsBetaEnabled: false,
                isASAPSubmitBetaEnabled: false,
                conciergeChat: undefined,
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                chatReport,
                iouReport,
                iouReportTransactions: [],
                introSelected: undefined,
                currentUserAccountID: CARLOS_ACCOUNT_ID,
                currentUserLogin: CARLOS_EMAIL,
                isSelfTourViewed: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 100,
                ownerBillingGracePeriodEnd: futureGraceEnd,
                chatReportPolicy: workspacePolicy,
                policy: workspacePolicy,
                chatReportActions: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
            });

            await waitForBatchedUpdates();

            expect(Navigation.navigate).not.toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(policyID));
        });

        it('should pay successfully when amountOwed is 0', async () => {
            const chatReport = {
                ...createRandomReport(0, undefined),
                lastReadTime: DateUtils.getDBTime(),
                lastVisibleActionCreated: DateUtils.getDBTime(),
            };
            const iouReport = {
                ...createRandomReport(1, undefined),
                chatType: undefined,
                type: CONST.REPORT.TYPE.IOU,
                total: 10,
            };
            mockFetch?.pause?.();
            jest.advanceTimersByTime(10);

            const chatReportPolicyAmountZero = chatReportPolicyFromChat(chatReport);
            payMoneyRequest({
                isChatIOUReportArchived: false,
                personalDetailsByLogins: {},
                bankAccountList: undefined,
                isWiseReimbursementsBetaEnabled: false,
                isASAPSubmitBetaEnabled: false,
                conciergeChat: undefined,
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                chatReport,
                iouReport,
                iouReportTransactions: [],
                introSelected: undefined,
                currentUserAccountID: CARLOS_ACCOUNT_ID,
                currentUserLogin: CARLOS_EMAIL,
                isSelfTourViewed: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                chatReportPolicy: chatReportPolicyAmountZero,
                chatReportActions: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
            });

            await waitForBatchedUpdates();

            // The IOU report should be settled optimistically since amountOwed is 0 (no restriction)
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        expect(report?.hasOutstandingChildRequest).toBe(false);
                        expect(report?.statusNum).toBe(CONST.REPORT.STATUS_NUM.REIMBURSED);
                        resolve();
                    },
                });
            });

            mockFetch?.resume?.();
        });
    });
    describe('markReportPaymentReceived', () => {
        const CURRENT_USER_ACCOUNT_ID = CARLOS_ACCOUNT_ID;
        const CURRENT_USER_EMAIL = CARLOS_EMAIL;

        const autoRejectedViolation: TransactionViolation = {
            name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE,
            type: CONST.VIOLATION_TYPES.VIOLATION,
        };

        let writeSpy: jest.SpiedFunction<typeof APIActions.write>;

        beforeEach(() => {
            writeSpy = jest.spyOn(APIActions, 'write').mockImplementation(jest.fn());
        });

        afterEach(() => {
            writeSpy.mockRestore();
        });

        const getOnyxDataArg = () => getRequiredWriteCall(writeSpy.mock.calls, 0)[2];

        /**
         * Builds a policy expense chat holding two sibling expense reports:
         * - `reimbursedReport` is the approved report that gets marked as paid.
         * - `outstandingReport` is an OPEN sibling the current user still has to submit, which is what keeps the
         *   chat's `hasOutstandingChildRequest` true. Its single transaction is the one an auto-rejected violation
         *   can be attached to, so the tests can flip `hasOutstandingChildRequest` purely through the violations
         *   argument without touching any other input.
         */
        async function setUpChatWithOutstandingSibling() {
            const policy: Policy = {
                ...createRandomPolicy(6),
                role: CONST.POLICY.ROLE.ADMIN,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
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
            const reimbursedReport: Report = {
                ...createRandomReport(5, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                managerID: CURRENT_USER_ACCOUNT_ID,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                policyID: policy.id,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                chatReportID: chatReport.reportID,
                parentReportID: chatReport.reportID,
                total: -100,
                nonReimbursableTotal: 0,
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
            const reimbursedReportPreview: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                originalMessage: {
                    linkedReportID: reimbursedReport.reportID,
                },
            };
            const outstandingReportPreview: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                originalMessage: {
                    linkedReportID: outstandingReport.reportID,
                },
            };
            const outstandingTransaction: Transaction = {
                ...createRandomTransaction(22),
                reportID: outstandingReport.reportID,
            };
            const chatReportActions: ReportActions = {
                [reimbursedReportPreview.reportActionID]: reimbursedReportPreview,
                [outstandingReportPreview.reportActionID]: outstandingReportPreview,
            };

            await Onyx.merge(ONYXKEYS.SESSION, {
                accountID: CURRENT_USER_ACCOUNT_ID,
                email: CURRENT_USER_EMAIL,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`, chatReportActions);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reimbursedReport.reportID}`, reimbursedReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${outstandingReport.reportID}`, outstandingReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${outstandingTransaction.transactionID}`, outstandingTransaction);
            await waitForBatchedUpdates();

            return {
                chatReport,
                reimbursedReport,
                outstandingReport,
                outstandingTransaction,
                chatReportActions,
            };
        }

        const getOptimisticChatReportValue = (chatReportID: string) =>
            getRequiredOnyxUpdate(getOnyxDataArg(), 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, Onyx.METHOD.MERGE, true).value;

        it('does nothing when the chat report is missing', () => {
            markReportPaymentReceived({
                chatReport: undefined,
                iouReport: {
                    ...createRandomReport(1, undefined),
                    type: CONST.REPORT.TYPE.EXPENSE,
                },
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserEmail: CURRENT_USER_EMAIL,
                chatReportActions: undefined,
                isTrackIntentUser: false,
                allTransactionViolations: {},
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                isChatReportArchived: false,
            });

            expect(writeSpy).not.toHaveBeenCalled();
        });

        it('does nothing when the IOU report is missing', () => {
            markReportPaymentReceived({
                chatReport: createRandomReport(1, undefined),
                iouReport: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserEmail: CURRENT_USER_EMAIL,
                chatReportActions: undefined,
                isTrackIntentUser: false,
                allTransactionViolations: {},
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                isChatReportArchived: false,
            });

            expect(writeSpy).not.toHaveBeenCalled();
        });

        it('marks the report as reimbursed and detaches it from the chat report', async () => {
            // Given a chat report holding an approved expense report
            const {chatReport, reimbursedReport, chatReportActions} = await setUpChatWithOutstandingSibling();

            // When the submitter marks the payment as received
            markReportPaymentReceived({
                chatReport,
                iouReport: reimbursedReport,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserEmail: CURRENT_USER_EMAIL,
                chatReportActions,
                isTrackIntentUser: false,
                allTransactionViolations: {},
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                isChatReportArchived: false,
            });

            // Then the expense report optimistically moves to the reimbursed state and the chat drops its iouReportID
            const [command, parameters] = getRequiredWriteCall(writeSpy.mock.calls, 0);
            expect(command).toBe(WRITE_COMMANDS.MARK_REPORT_PAYMENT_RECEIVED);
            expect(parameters.reportID).toBe(reimbursedReport.reportID);

            const optimisticIOUReport = getRequiredOnyxUpdate(getOnyxDataArg(), 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT}${reimbursedReport.reportID}`, Onyx.METHOD.MERGE, true).value;
            expect(optimisticIOUReport).toMatchObject({
                statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                hasOutstandingChildRequest: false,
            });
            expect(getOptimisticChatReportValue(chatReport.reportID)).toMatchObject({
                iouReportID: null,
            });
        });

        it('adds an optimistic PAY report action carrying the "received payment" copy', async () => {
            // Given a chat report holding an approved expense report
            const {chatReport, reimbursedReport, chatReportActions} = await setUpChatWithOutstandingSibling();

            // When the submitter marks the payment as received
            markReportPaymentReceived({
                chatReport,
                iouReport: reimbursedReport,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserEmail: CURRENT_USER_EMAIL,
                chatReportActions,
                isTrackIntentUser: false,
                allTransactionViolations: {},
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                isChatReportArchived: false,
            });

            // Then a PAY action is added to the expense report, reported to the API and pending
            const [, parameters] = getRequiredWriteCall(writeSpy.mock.calls, 0);
            const payActionID = requireStringProperty(parameters, 'reportActionID');
            const optimisticReportActions = getRequiredOnyxUpdate(
                getOnyxDataArg(),
                'optimisticData',
                `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reimbursedReport.reportID}`,
                Onyx.METHOD.MERGE,
                true,
            ).value;
            const payAction = optimisticReportActions[payActionID];
            expect(readProperty(payAction, 'actionName')).toBe(CONST.REPORT.ACTIONS.TYPE.IOU);
            expect(readProperty(readProperty(payAction, 'originalMessage'), 'type')).toBe(CONST.IOU.REPORT_ACTION_TYPE.PAY);
            expect(readProperty(payAction, 'pendingAction')).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);

            // And its message uses the "received payment" copy rather than the default "paid elsewhere" copy,
            // so the chat and report previews that derive their last message from this action read correctly.
            const [messageFragment] = requireRecordArrayProperty(payAction, 'message');
            const receivedPaymentMessage = translateLocal('iou.receivedPaymentReportAction', undefined);
            expect(requireStringProperty(messageFragment, 'text')).toBe(receivedPaymentMessage);
            expect(getOptimisticChatReportValue(chatReport.reportID)).toMatchObject({
                lastMessageText: receivedPaymentMessage,
                lastMessageHtml: receivedPaymentMessage,
            });
        });

        it('keeps the chat flagged as outstanding when the passed violations leave a sibling report actionable', async () => {
            // Given a chat that still holds an OPEN sibling report the current user has to submit
            const {chatReport, reimbursedReport, chatReportActions} = await setUpChatWithOutstandingSibling();

            // When the payment is marked as received with no violations
            markReportPaymentReceived({
                chatReport,
                iouReport: reimbursedReport,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserEmail: CURRENT_USER_EMAIL,
                chatReportActions,
                isTrackIntentUser: false,
                allTransactionViolations: {},
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                isChatReportArchived: false,
            });

            // Then the chat keeps its outstanding flag because the sibling report is still awaiting the user
            expect(getOptimisticChatReportValue(chatReport.reportID)).toMatchObject({
                hasOutstandingChildRequest: true,
            });
        });

        it('clears the chat outstanding flag when the passed violations auto-reject every sibling transaction', async () => {
            // Given the sibling report's only transaction is auto-rejected, per the violations passed in
            const {chatReport, reimbursedReport, outstandingTransaction, chatReportActions} = await setUpChatWithOutstandingSibling();

            // When the payment is marked as received with those violations
            markReportPaymentReceived({
                chatReport,
                iouReport: reimbursedReport,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserEmail: CURRENT_USER_EMAIL,
                chatReportActions,
                isTrackIntentUser: false,
                allTransactionViolations: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${outstandingTransaction.transactionID}`]: [autoRejectedViolation],
                },
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                isChatReportArchived: false,
            });

            // Then nothing is left for the user to act on, so the chat's outstanding flag is cleared
            expect(getOptimisticChatReportValue(chatReport.reportID)).toMatchObject({
                hasOutstandingChildRequest: false,
            });
        });

        it('reads violations from the passed argument and not from the global Onyx collection', async () => {
            // Given Onyx holds the auto-rejected violation for the sibling transaction
            const {chatReport, reimbursedReport, outstandingTransaction, chatReportActions} = await setUpChatWithOutstandingSibling();
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${outstandingTransaction.transactionID}`, [autoRejectedViolation]);
            await waitForBatchedUpdates();

            // When the payment is marked as received while an empty violations collection is passed in
            markReportPaymentReceived({
                chatReport,
                iouReport: reimbursedReport,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserEmail: CURRENT_USER_EMAIL,
                chatReportActions,
                isTrackIntentUser: false,
                allTransactionViolations: {},
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                isChatReportArchived: false,
            });

            // Then the outstanding flag still reflects the argument (no auto-rejection), proving the global collection is ignored
            expect(getOptimisticChatReportValue(chatReport.reportID)).toMatchObject({
                hasOutstandingChildRequest: true,
            });
        });

        it('treats an undefined violations argument as no violations', async () => {
            // Given a chat that still holds an OPEN sibling report, and Onyx holding an auto-rejected violation for it
            const {chatReport, reimbursedReport, outstandingTransaction, chatReportActions} = await setUpChatWithOutstandingSibling();
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${outstandingTransaction.transactionID}`, [autoRejectedViolation]);
            await waitForBatchedUpdates();

            // When the caller has no violations loaded yet and passes undefined
            markReportPaymentReceived({
                chatReport,
                iouReport: reimbursedReport,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserEmail: CURRENT_USER_EMAIL,
                chatReportActions,
                isTrackIntentUser: false,
                allTransactionViolations: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                isChatReportArchived: false,
            });

            // Then it behaves like an empty collection rather than falling back to Onyx
            expect(getOptimisticChatReportValue(chatReport.reportID)).toMatchObject({
                hasOutstandingChildRequest: true,
            });
        });

        it('clears the report pending fields in successData and restores the previous reports in failureData', async () => {
            // Given a chat report holding an approved expense report
            const {chatReport, reimbursedReport, chatReportActions} = await setUpChatWithOutstandingSibling();

            // When the submitter marks the payment as received
            markReportPaymentReceived({
                chatReport,
                iouReport: reimbursedReport,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserEmail: CURRENT_USER_EMAIL,
                chatReportActions,
                isTrackIntentUser: false,
                allTransactionViolations: {},
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                isChatReportArchived: false,
            });

            // Then a server confirmation clears the pending fields
            const successReport = getRequiredOnyxUpdate(getOnyxDataArg(), 'successData', `${ONYXKEYS.COLLECTION.REPORT}${reimbursedReport.reportID}`, Onyx.METHOD.MERGE, true).value;
            expect(successReport).toMatchObject({
                pendingFields: {
                    preview: null,
                    reimbursed: null,
                    partial: null,
                    nextStep: null,
                },
            });

            // And a server rejection rolls both reports back to what they were before the optimistic write
            const failureIOUReport = getRequiredOnyxUpdate(getOnyxDataArg(), 'failureData', `${ONYXKEYS.COLLECTION.REPORT}${reimbursedReport.reportID}`, Onyx.METHOD.MERGE, true).value;
            expect(failureIOUReport).toMatchObject({
                statusNum: reimbursedReport.statusNum,
                stateNum: reimbursedReport.stateNum,
            });

            const failureChatReport = getRequiredOnyxUpdate(getOnyxDataArg(), 'failureData', `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, Onyx.METHOD.MERGE, true).value;
            expect(failureChatReport).toMatchObject({
                hasOutstandingChildRequest: true,
            });
        });
    });

    describe('a expense chat with a cancelled payment', () => {
        const amount = 10000;
        const comment = '💸💸💸💸';
        const merchant = 'NASDAQ';

        afterEach(() => {
            mockFetch?.resume?.();
        });

        it("has an iouReportID of the cancelled payment's expense report", () => {
            let expenseReport: OnyxEntry<Report>;
            let chatReport: OnyxEntry<Report>;

            // Given a signed in account, which owns a workspace, and has a policy expense chat
            Onyx.set(ONYXKEYS.SESSION, {
                email: CARLOS_EMAIL,
                accountID: CARLOS_ACCOUNT_ID,
            });
            return waitForBatchedUpdates()
                .then(() => {
                    // Which owns a workspace
                    createWorkspace({
                        conciergeChat: undefined,
                        policyOwner: {email: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID},
                        makeMeAdmin: true,
                        policyName: "Carlos's Workspace",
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
                    return waitForBatchedUpdates();
                })
                .then(() =>
                    getOnyxData({
                        key: ONYXKEYS.COLLECTION.REPORT,
                        callback: (allReports) => {
                            chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
                        },
                    }),
                )
                .then(() => {
                    if (chatReport) {
                        // When an IOU expense is submitted to that policy expense chat
                        requestMoney({
                            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                            isVendorMatchingBetaEnabled: false,
                            conciergeChat: undefined,
                            report: chatReport,
                            participantParams: {
                                payeeEmail: RORY_EMAIL,
                                payeeAccountID: RORY_ACCOUNT_ID,
                                participant: {
                                    login: CARLOS_EMAIL,
                                    accountID: CARLOS_ACCOUNT_ID,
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
                            getCurrencyDecimals: getCurrencyDecimalsLocal,
                            rules: undefined,
                        });
                    }
                    return waitForBatchedUpdates();
                })
                .then(() =>
                    // And given an expense report has now been created which holds the IOU
                    getOnyxData({
                        key: ONYXKEYS.COLLECTION.REPORT,
                        callback: (allReports) => {
                            expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.IOU);
                        },
                    }),
                )
                .then(async () => {
                    // When the expense report is paid elsewhere (but really, any payment option would work)
                    if (!chatReport || !expenseReport) {
                        return waitForBatchedUpdates();
                    }
                    const iouReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
                    payMoneyRequest({
                        isChatIOUReportArchived: false,
                        personalDetailsByLogins: {},
                        bankAccountList: undefined,
                        isWiseReimbursementsBetaEnabled: false,
                        isASAPSubmitBetaEnabled: false,
                        conciergeChat: undefined,
                        paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                        chatReport,
                        iouReport: expenseReport,
                        iouReportTransactions,
                        introSelected: undefined,
                        currentUserAccountID: CARLOS_ACCOUNT_ID,
                        currentUserLogin: CARLOS_EMAIL,
                        isSelfTourViewed: false,
                        userBillingGracePeriodEnds: undefined,
                        amountOwed: 0,
                        chatReportPolicy: chatReportPolicyFromChat(chatReport),
                        chatReportActions: undefined,
                        delegateAccountID: undefined,
                        isTrackIntentUser: false,
                        getCurrencyDecimals: getCurrencyDecimalsLocal,
                        rules: undefined,
                    });
                    return waitForBatchedUpdates();
                })
                .then(() => {
                    if (chatReport && expenseReport) {
                        // And when the payment is cancelled
                        cancelPayment(expenseReport, chatReport, createMock<Policy>({}), true, CARLOS_ACCOUNT_ID, CARLOS_EMAIL, true, false, undefined, undefined);
                    }
                    return waitForBatchedUpdates();
                })
                .then(() =>
                    getOnyxData({
                        key: ONYXKEYS.COLLECTION.REPORT,
                        callback: (allReports) => {
                            const chatReportData = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${chatReport?.reportID}`];
                            // Then the policy expense chat report has the iouReportID of the IOU expense report
                            expect(chatReportData?.iouReportID).toBe(expenseReport?.reportID);
                        },
                    }),
                );
        });
    });

    describe('cancelPayment', () => {
        const amount = 10000;
        const comment = '💸💸💸💸';
        const merchant = 'NASDAQ';

        afterEach(() => {
            mockFetch?.resume?.();
        });

        it('sends a cancellation request for a bill without a chat report', async () => {
            // Given a paid bill, which has no parent chat
            const policy: Policy = {
                ...createRandomPolicy(100),
                role: CONST.POLICY.ROLE.ADMIN,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
            };
            const billReport: Report = {
                ...createRandomReport(100, undefined),
                type: CONST.REPORT.TYPE.BILL,
                policyID: policy.id,
                managerID: CARLOS_ACCOUNT_ID,
                ownerAccountID: RORY_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                total: -amount,
                nonReimbursableTotal: 0,
                canCancelReimbursement: true,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${billReport.reportID}`, billReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await waitForBatchedUpdates();

            const writeSpy = jest.spyOn(APIActions, 'write').mockImplementation(jest.fn());
            try {
                // When the payer confirms the cancellation
                cancelPayment(billReport, undefined, policy, false, CARLOS_ACCOUNT_ID, CARLOS_EMAIL, false, false, undefined, undefined);

                // Then the app sends CancelPayment for the bill without a chat report
                const [command, parameters] = getRequiredWriteCall(writeSpy.mock.calls, 0);
                expect(command).toBe(WRITE_COMMANDS.CANCEL_PAYMENT);
                expect(parameters).toMatchObject({iouReportID: billReport.reportID});
                expect(parameters).not.toHaveProperty('chatReportID');

                // And pendingFields.reimbursed stays set until the cancellation succeeds or fails
                const onyxData = getRequiredWriteCall(writeSpy.mock.calls, 0)[2];
                const optimisticReport = getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT}${billReport.reportID}`, Onyx.METHOD.MERGE, true).value;
                const successReport = getRequiredOnyxUpdate(onyxData, 'successData', `${ONYXKEYS.COLLECTION.REPORT}${billReport.reportID}`, Onyx.METHOD.MERGE, true).value;
                const reportRollback = getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.REPORT}${billReport.reportID}`, Onyx.METHOD.MERGE, true).value;
                expect(optimisticReport).toMatchObject({pendingFields: {reimbursed: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}});
                expect(successReport).toMatchObject({pendingFields: {reimbursed: null}});
                expect(reportRollback).toMatchObject({
                    stateNum: billReport.stateNum,
                    statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                    pendingFields: {reimbursed: null},
                });
            } finally {
                writeSpy.mockRestore();
            }
        });

        it('restores the status and next step of a bill whose payment waits on the vendor when canceling fails', () => {
            // Given a bill whose ACH payment waits on the vendor's bank account, so it isn't reimbursed yet
            const policy: Policy = {...createRandomPolicy(102), approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC};
            const nextStep = {messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY, icon: CONST.NEXT_STEP.ICONS.HOURGLASS, actorAccountID: CARLOS_ACCOUNT_ID};
            const waitingBill = createMock<Report>({
                ...createRandomReport(102, undefined),
                type: CONST.REPORT.TYPE.BILL,
                policyID: policy.id,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                canCancelReimbursement: true,
                total: -amount,
                nonReimbursableTotal: 0,
                nextStep,
            });
            const waitingOnEmployeeBankAccount = true;
            const writeSpy = jest.spyOn(APIActions, 'write').mockImplementation(jest.fn());
            try {
                // When the payer cancels the payment
                cancelPayment(waitingBill, undefined, policy, false, CARLOS_ACCOUNT_ID, CARLOS_EMAIL, false, false, undefined, waitingOnEmployeeBankAccount);

                // Then the bill stops waiting on the bank account right away
                const onyxData = getRequiredWriteCall(writeSpy.mock.calls, 0)[2];
                const nameValuePairsKey = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${waitingBill.reportID}`;
                const optimisticNameValuePairs = getRequiredOnyxUpdate(onyxData, 'optimisticData', nameValuePairsKey, Onyx.METHOD.MERGE, true).value;
                // eslint-disable-next-line hosted/naming-convention -- Auth stores this NVP under the key expensify_waitingOnEmployeeBankAccount
                expect(optimisticNameValuePairs).toEqual({expensify_waitingOnEmployeeBankAccount: null});

                // And a failed cancellation puts back the bill's status, next step and waiting state instead of showing it as paid
                const reportRollback = getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.REPORT}${waitingBill.reportID}`, Onyx.METHOD.MERGE, true).value;
                expect(reportRollback).toMatchObject({statusNum: CONST.REPORT.STATUS_NUM.APPROVED, nextStep});
                const nameValuePairsRollback = getRequiredOnyxUpdate(onyxData, 'failureData', nameValuePairsKey, Onyx.METHOD.MERGE, true).value;
                // eslint-disable-next-line hosted/naming-convention -- Auth stores this NVP under the key expensify_waitingOnEmployeeBankAccount
                expect(nameValuePairsRollback).toEqual({expensify_waitingOnEmployeeBankAccount: waitingOnEmployeeBankAccount});
            } finally {
                writeSpy.mockRestore();
            }
        });

        it('leaves the workspace chat of an older bill alone when canceling its payment', () => {
            // Given a paid bill that still has a workspace chat showing another expense report
            const policy: Policy = {...createRandomPolicy(103), approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC};
            const chatReport: Report = {...createRandomReport(104, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT), policyID: policy.id, iouReportID: 'currentExpenseReport'};
            const paidBill = createMock<Report>({
                ...createRandomReport(103, undefined),
                type: CONST.REPORT.TYPE.BILL,
                policyID: policy.id,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                total: -amount,
                nonReimbursableTotal: 0,
            });
            const writeSpy = jest.spyOn(APIActions, 'write').mockImplementation(jest.fn());
            try {
                // When the payer cancels the payment
                cancelPayment(paidBill, chatReport, policy, false, CARLOS_ACCOUNT_ID, CARLOS_EMAIL, false, false, undefined, undefined);

                // Then the request and its Onyx data skip the chat, so the chat keeps its current expense report
                const [, parameters, onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
                expect(parameters).not.toHaveProperty('chatReportID');
                const chatKey = `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`;
                expect(() => getRequiredOnyxUpdate(onyxData, 'optimisticData', chatKey, Onyx.METHOD.MERGE)).toThrow();
                expect(() => getRequiredOnyxUpdate(onyxData, 'failureData', chatKey, Onyx.METHOD.MERGE)).toThrow();
            } finally {
                writeSpy.mockRestore();
            }
        });

        it.each([
            ['a bill with a payment in flight', CONST.REPORT.TYPE.BILL, CONST.REPORT.STATE_NUM.BILLING, true],
            ['a bill marked as paid', CONST.REPORT.TYPE.BILL, CONST.REPORT.STATE_NUM.APPROVED, false],
            ['an expense report', CONST.REPORT.TYPE.EXPENSE, CONST.REPORT.STATE_NUM.APPROVED, false],
        ] as const)('replaces the optimistic cancellation action of %s only when Auth saves its own', (_, type, stateNum, shouldRemoveAction) => {
            // Given a paid report. Auth saves a payment in flight on the vendor's invoice, and adds a separate cancellation action to the bill.
            const policy: Policy = {...createRandomPolicy(105), approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC};
            const paidReport = createMock<Report>({
                ...createRandomReport(105, undefined),
                type,
                policyID: policy.id,
                stateNum,
                statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                total: -amount,
                nonReimbursableTotal: 0,
            });
            const writeSpy = jest.spyOn(APIActions, 'write').mockImplementation(jest.fn());
            try {
                // When the payer cancels the payment
                cancelPayment(paidReport, undefined, policy, false, CARLOS_ACCOUNT_ID, CARLOS_EMAIL, false, false, undefined, undefined);

                // Then the optimistic action is removed once the request succeeds, so the bill doesn't show the cancellation twice
                const [, parameters, onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
                const actionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${paidReport.reportID}`;
                const successActions = getRequiredOnyxUpdate(onyxData, 'successData', actionsKey, Onyx.METHOD.MERGE, true).value;
                const optimisticActionID = String(parameters.reportActionID);
                expect(successActions[optimisticActionID]).toEqual(shouldRemoveAction ? null : {pendingAction: null});
            } finally {
                writeSpy.mockRestore();
            }
        });

        it.each([
            ['a bill', CONST.REPORT.TYPE.BILL, CONST.POLICY.APPROVAL_MODE.OPTIONAL, false, CONST.REPORT.STATE_NUM.SUBMITTED, CONST.REPORT.STATUS_NUM.CLOSED],
            ['a bill', CONST.REPORT.TYPE.BILL, CONST.POLICY.APPROVAL_MODE.OPTIONAL, true, CONST.REPORT.STATE_NUM.SUBMITTED, CONST.REPORT.STATUS_NUM.CLOSED],
            ['a bill', CONST.REPORT.TYPE.BILL, CONST.POLICY.APPROVAL_MODE.BASIC, false, CONST.REPORT.STATE_NUM.APPROVED, CONST.REPORT.STATUS_NUM.APPROVED],
            ['an expense report', CONST.REPORT.TYPE.EXPENSE, CONST.POLICY.APPROVAL_MODE.OPTIONAL, false, CONST.REPORT.STATE_NUM.APPROVED, CONST.REPORT.STATUS_NUM.CLOSED],
            ['an expense report', CONST.REPORT.TYPE.EXPENSE, CONST.POLICY.APPROVAL_MODE.OPTIONAL, true, CONST.REPORT.STATE_NUM.SUBMITTED, CONST.REPORT.STATUS_NUM.SUBMITTED],
            ['an expense report', CONST.REPORT.TYPE.EXPENSE, CONST.POLICY.APPROVAL_MODE.BASIC, true, CONST.REPORT.STATE_NUM.APPROVED, CONST.REPORT.STATUS_NUM.APPROVED],
            ['an expense report', CONST.REPORT.TYPE.EXPENSE, CONST.POLICY.APPROVAL_MODE.BASIC, false, CONST.REPORT.STATE_NUM.APPROVED, CONST.REPORT.STATUS_NUM.APPROVED],
        ] as const)(
            'moves %s with approval mode %s and instant submit %s to the state Auth gives it when canceling a payment',
            (_, type, approvalMode, isInstantSubmit, expectedStateNum, expectedStatusNum) => {
                // Given a report paid elsewhere on a policy with the given approval mode and instant submit setting.
                // It is not waiting on a bank account, because Auth cancels that kind of payment as an ACH payment.
                const policy: Policy = {
                    ...createRandomPolicy(101),
                    approvalMode,
                    autoReporting: isInstantSubmit,
                    autoReportingFrequency: isInstantSubmit ? CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT : CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY,
                };
                const paidReport: Report = {
                    ...createRandomReport(101, undefined),
                    type,
                    policyID: policy.id,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                    total: -amount,
                    nonReimbursableTotal: 0,
                };
                const writeSpy = jest.spyOn(APIActions, 'write').mockImplementation(jest.fn());
                try {
                    // When the payer cancels the payment
                    cancelPayment(paidReport, undefined, policy, false, CARLOS_ACCOUNT_ID, CARLOS_EMAIL, false, false, undefined, undefined);

                    // Then the report shows the state that Auth's CancelReimbursement sets right away.
                    const optimisticReport = getRequiredOnyxUpdate(
                        getRequiredWriteCall(writeSpy.mock.calls, 0)[2],
                        'optimisticData',
                        `${ONYXKEYS.COLLECTION.REPORT}${paidReport.reportID}`,
                        Onyx.METHOD.MERGE,
                        true,
                    ).value;
                    expect(optimisticReport).toMatchObject({stateNum: expectedStateNum, statusNum: expectedStatusNum});
                } finally {
                    writeSpy.mockRestore();
                }
            },
        );

        it('pendingAction is not null after canceling the payment failed', async () => {
            let expenseReport: OnyxEntry<Report>;
            let chatReport: OnyxEntry<Report>;

            // Given a signed in account, which owns a workspace, and has a policy expense chat
            Onyx.set(ONYXKEYS.SESSION, {
                email: CARLOS_EMAIL,
                accountID: CARLOS_ACCOUNT_ID,
            });
            // Which owns a workspace
            await waitForBatchedUpdates();
            createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: "Carlos's Workspace",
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
            await waitForBatchedUpdates();

            // Get the policy expense chat report
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.REPORT,
                callback: (allReports) => {
                    chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
                },
            });

            if (chatReport) {
                // When an IOU expense is submitted to that policy expense chat
                requestMoney({
                    personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                    isVendorMatchingBetaEnabled: false,
                    conciergeChat: undefined,
                    report: chatReport,
                    participantParams: {
                        payeeEmail: RORY_EMAIL,
                        payeeAccountID: RORY_ACCOUNT_ID,
                        participant: {login: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID},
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
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    rules: undefined,
                });
            }
            await waitForBatchedUpdates();

            // And given an expense report has now been created which holds the IOU
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.REPORT,
                callback: (allReports) => {
                    expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.IOU);
                },
            });

            if (chatReport && expenseReport) {
                mockFetch?.pause?.();
                // And when the payment is cancelled
                cancelPayment(expenseReport, chatReport, createMock<Policy>({}), true, CARLOS_ACCOUNT_ID, CARLOS_EMAIL, true, false, undefined, undefined);
            }
            await waitForBatchedUpdates();

            mockFetch?.fail?.();

            await mockFetch?.resume?.();

            await getOnyxData({
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
                callback: (allReportActions) => {
                    const action = Object.values(allReportActions ?? {}).find((a) => a?.actionName === CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED);
                    expect(action?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                },
            });
        });

        it('cancels a pending P2P wallet payment and optimistically marks the IOU report cancelled', async () => {
            // Given a P2P "send money" IOU report that is waiting for the receiver to set up their wallet
            const chatReportID = '7777';
            const iouReportID = '8888';
            const chatReport: Report = {
                ...createRandomReport(7777, undefined),
                reportID: chatReportID,
            };
            const iouReport: Report = {
                ...createRandomReport(8888, undefined),
                reportID: iouReportID,
                chatReportID,
                type: CONST.REPORT.TYPE.IOU,
                managerID: CARLOS_ACCOUNT_ID,
                ownerAccountID: RORY_ACCOUNT_ID,
                total: -amount,
                currency: CONST.CURRENCY.USD,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            };
            const waitingOnEmployeeBankAccount = true;
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, chatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, iouReport);
            // eslint-disable-next-line hosted/naming-convention -- Auth stores this NVP under the key expensify_waitingOnEmployeeBankAccount
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${iouReportID}`, {expensify_waitingOnEmployeeBankAccount: waitingOnEmployeeBankAccount});
            await waitForBatchedUpdates();

            // When the payer cancels the pending payment
            cancelPayment(iouReport, chatReport, undefined, true, CARLOS_ACCOUNT_ID, CARLOS_EMAIL, true, false, undefined, waitingOnEmployeeBankAccount);
            await waitForBatchedUpdates();

            // Then the IOU report is optimistically marked cancelled and no longer waiting on the bank account
            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`);
            const updatedNameValuePairs = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${iouReportID}`);
            expect(updatedReport?.isCancelledIOU).toBe(true);
            expect(updatedNameValuePairs?.expensify_waitingOnEmployeeBankAccount).toBeUndefined();
            expect(updatedReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.SUBMITTED);
            expect(updatedReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.CLOSED);

            // And a reimbursement-dequeued cancel action is added to the IOU report
            const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`);
            const cancelAction = Object.values(reportActions ?? {}).find((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED);
            expect(cancelAction).toBeTruthy();
        });

        it('optimistic nextStep shows waiting to pay when approvals are disabled and bank account is connected', async () => {
            const adminEmail = 'admin@expensifail.com';
            const adminAccountID = 10;
            const employeeEmail = 'employee@expensifail.com';
            const employeeAccountID = 11;

            await Onyx.set(ONYXKEYS.SESSION, {
                email: adminEmail,
                accountID: adminAccountID,
            });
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

            const policy = {
                id: 'cancelOptionalPolicy',
                name: 'Test Policy',
                role: CONST.POLICY.ROLE.ADMIN,
                owner: adminEmail,
                ownerAccountID: adminAccountID,
                outputCurrency: CONST.CURRENCY.USD,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                achAccount: {
                    bankAccountID: 1,
                    accountNumber: '123456789',
                    routingNumber: '011000015',
                    addressName: 'Test User',
                    bankName: 'Test Bank',
                    reimburser: 'admin@expensifail.com',
                },
            };

            const expenseReport = {
                reportID: 'cancelOptionalExpense',
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: employeeAccountID,
                managerID: adminAccountID,
                policyID: policy.id,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                total: -1000,
                nonReimbursableTotal: 0,
                currency: 'USD',
                parentReportID: 'cancelOptionalChat',
                chatReportID: 'cancelOptionalChat',
            };

            const chatReport = {
                reportID: 'cancelOptionalChat',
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

            mockFetch?.pause?.();

            cancelPayment(expenseReport, chatReport, policy, true, adminAccountID, adminEmail, false, false, undefined, undefined);
            await waitForBatchedUpdates();

            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(updatedReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.CLOSED);
            expect(updatedReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.APPROVED);
            expect(updatedReport?.nextStep?.messageKey).toBe(CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY);
        });

        it('optimistic nextStep shows no further action when approvals are disabled and no bank account is connected', async () => {
            const adminEmail = 'admin2@expensifail.com';
            const adminAccountID = 20;
            const employeeEmail = 'employee2@expensifail.com';
            const employeeAccountID = 21;

            await Onyx.set(ONYXKEYS.SESSION, {
                email: adminEmail,
                accountID: adminAccountID,
            });
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [adminAccountID]: {
                    accountID: adminAccountID,
                    login: adminEmail,
                    displayName: 'Admin User 2',
                },
                [employeeAccountID]: {
                    accountID: employeeAccountID,
                    login: employeeEmail,
                    displayName: 'Employee User 2',
                },
            });

            const policy = {
                id: 'cancelOptionalNoBankPolicy',
                name: 'Test Policy No Bank',
                role: CONST.POLICY.ROLE.ADMIN,
                owner: adminEmail,
                ownerAccountID: adminAccountID,
                outputCurrency: CONST.CURRENCY.USD,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
            };

            const expenseReport = {
                reportID: 'cancelNoBankExpense',
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: employeeAccountID,
                managerID: adminAccountID,
                policyID: policy.id,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                total: -1000,
                nonReimbursableTotal: 0,
                currency: 'USD',
                parentReportID: 'cancelNoBankChat',
                chatReportID: 'cancelNoBankChat',
            };

            const chatReport = {
                reportID: 'cancelNoBankChat',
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

            mockFetch?.pause?.();

            cancelPayment(expenseReport, chatReport, policy, true, adminAccountID, adminEmail, false, false, undefined, undefined);
            await waitForBatchedUpdates();

            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(updatedReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.CLOSED);
            expect(updatedReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.APPROVED);
            expect(updatedReport?.nextStep?.messageKey).toBe(CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION);
        });

        it('moves the report to Submitted and Closed when canceling an ACH payment on a policy with optional approval', async () => {
            const adminEmail = 'admin4@expensifail.com';
            const adminAccountID = 50;
            const employeeAccountID = 51;
            const parentReportActionID = 'cancelACHPreviewAction';

            // Given a report on a policy with optional approval, with an ACH payment that has not settled yet
            await Onyx.set(ONYXKEYS.SESSION, {email: adminEmail, accountID: adminAccountID});
            const policy = {
                id: 'cancelACHOptionalPolicy',
                name: 'Test Policy',
                role: CONST.POLICY.ROLE.ADMIN,
                owner: adminEmail,
                ownerAccountID: adminAccountID,
                outputCurrency: CONST.CURRENCY.USD,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                achAccount: {
                    bankAccountID: 1,
                    accountNumber: '123456789',
                    routingNumber: '011000015',
                    addressName: 'Test User',
                    bankName: 'Test Bank',
                    reimburser: adminEmail,
                },
            };
            const expenseReport = {
                reportID: 'cancelACHOptionalExpense',
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: employeeAccountID,
                managerID: adminAccountID,
                policyID: policy.id,
                stateNum: CONST.REPORT.STATE_NUM.BILLING,
                statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                canCancelReimbursement: true,
                total: -1000,
                nonReimbursableTotal: 0,
                currency: 'USD',
                parentReportID: 'cancelACHOptionalChat',
                parentReportActionID,
                chatReportID: 'cancelACHOptionalChat',
            };
            const chatReport = {
                reportID: 'cancelACHOptionalChat',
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

            // When the admin cancels the payment while the request is still pending
            mockFetch?.pause?.();
            cancelPayment(expenseReport, chatReport, policy, true, adminAccountID, adminEmail, false, false, undefined, undefined);
            await waitForBatchedUpdates();

            // Then the report and its preview are Submitted and Closed, matching what Auth sets when it cancels an ACH payment
            const optimisticReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(optimisticReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.SUBMITTED);
            expect(optimisticReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.CLOSED);
            expect(optimisticReport?.nextStep?.messageKey).toBe(CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY);
            const optimisticPreview = (await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`))?.[parentReportActionID];
            expect(optimisticPreview?.childStateNum).toBe(CONST.REPORT.STATE_NUM.SUBMITTED);
            expect(optimisticPreview?.childStatusNum).toBe(CONST.REPORT.STATUS_NUM.CLOSED);
        });

        it('keeps an ACH payment cancellation Submitted and Closed on an instant submit policy with optional approval', async () => {
            const adminEmail = 'admin5@expensifail.com';
            const adminAccountID = 52;
            const employeeAccountID = 53;

            // Given a report on a policy with optional approval and instant submit, with an ACH payment still in flight
            await Onyx.set(ONYXKEYS.SESSION, {email: adminEmail, accountID: adminAccountID});
            const policy = {
                id: 'cancelACHInstantOptionalPolicy',
                name: 'Test Policy',
                role: CONST.POLICY.ROLE.ADMIN,
                owner: adminEmail,
                ownerAccountID: adminAccountID,
                outputCurrency: CONST.CURRENCY.USD,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                autoReporting: true,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                achAccount: {
                    bankAccountID: 1,
                    accountNumber: '123456789',
                    routingNumber: '011000015',
                    addressName: 'Test User',
                    bankName: 'Test Bank',
                    reimburser: adminEmail,
                },
            };
            const expenseReport = {
                reportID: 'cancelACHInstantOptionalExpense',
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: employeeAccountID,
                managerID: adminAccountID,
                policyID: policy.id,
                stateNum: CONST.REPORT.STATE_NUM.BILLING,
                statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                canCancelReimbursement: true,
                total: -1000,
                nonReimbursableTotal: 0,
                currency: CONST.CURRENCY.USD,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);

            // When the admin cancels the ACH payment while the request is still pending
            mockFetch?.pause?.();
            cancelPayment(expenseReport, undefined, policy, true, adminAccountID, adminEmail, false, false, undefined, undefined);
            await waitForBatchedUpdates();

            // Then the report is Submitted and Closed, because Auth cancels ACH payments through ACHReimbursement::cancel
            const optimisticReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(optimisticReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.SUBMITTED);
            expect(optimisticReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.CLOSED);
            expect(optimisticReport?.nextStep?.messageKey).toBe(CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY);
        });

        it.each([
            ['with a connected bank account', true, false, false, CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY],
            ['without a connected bank account or violations', false, false, false, CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION],
            ['without a connected bank account and with violations', false, true, false, CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_FIX_ISSUES],
            ['without a connected bank account and with violations on the ASAP submit beta', false, true, true, CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION],
        ] as const)(
            'moves a paid elsewhere expense report to Outstanding on an instant submit policy with optional approval %s',
            async (_, hasBankAccount, hasViolations, isASAPSubmitBetaEnabled, expectedNextStepKey) => {
                const adminEmail = 'admin6@expensifail.com';
                const adminAccountID = 54;
                const employeeAccountID = 55;
                const parentReportActionID = 'cancelInstantOptionalPreviewAction';

                // Given an expense report marked as paid elsewhere on a policy with optional approval and instant submit
                await Onyx.set(ONYXKEYS.SESSION, {email: adminEmail, accountID: adminAccountID});
                const policy = {
                    id: 'cancelInstantOptionalPolicy',
                    name: 'Test Policy',
                    role: CONST.POLICY.ROLE.ADMIN,
                    owner: adminEmail,
                    ownerAccountID: adminAccountID,
                    outputCurrency: CONST.CURRENCY.USD,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                    autoReporting: true,
                    autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                    ...(hasBankAccount
                        ? {
                              achAccount: {
                                  bankAccountID: 1,
                                  accountNumber: '123456789',
                                  routingNumber: '011000015',
                                  addressName: 'Test User',
                                  bankName: 'Test Bank',
                                  reimburser: adminEmail,
                              },
                          }
                        : {}),
                };
                const expenseReport = {
                    reportID: 'cancelInstantOptionalExpense',
                    type: CONST.REPORT.TYPE.EXPENSE,
                    ownerAccountID: employeeAccountID,
                    managerID: adminAccountID,
                    policyID: policy.id,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                    total: -1000,
                    nonReimbursableTotal: 0,
                    currency: CONST.CURRENCY.USD,
                    parentReportID: 'cancelInstantOptionalChat',
                    parentReportActionID,
                    chatReportID: 'cancelInstantOptionalChat',
                };
                const chatReport = {
                    reportID: 'cancelInstantOptionalChat',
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

                // When the admin cancels the payment while the request is still pending
                mockFetch?.pause?.();
                cancelPayment(expenseReport, chatReport, policy, isASAPSubmitBetaEnabled, adminAccountID, adminEmail, hasViolations, false, undefined, undefined);
                await waitForBatchedUpdates();

                // Then the report and its preview move to Submitted and Submitted (Outstanding) with the matching next step
                const optimisticReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
                expect(optimisticReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.SUBMITTED);
                expect(optimisticReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.SUBMITTED);
                expect(optimisticReport?.nextStep?.messageKey).toBe(expectedNextStepKey);
                const optimisticPreview = (await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`))?.[parentReportActionID];
                expect(optimisticPreview?.childStateNum).toBe(CONST.REPORT.STATE_NUM.SUBMITTED);
                expect(optimisticPreview?.childStatusNum).toBe(CONST.REPORT.STATUS_NUM.SUBMITTED);
            },
        );

        it.each([true, false])('restores cached Search eligibility during offline cancellation (request succeeds: %s)', async (succeeds) => {
            // Given two approved reports in one workspace, only the pending payment blocks a merge
            const policy = {...createRandomPolicy(101), role: CONST.POLICY.ROLE.ADMIN, approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC, type: CONST.POLICY.TYPE.CORPORATE};
            const report: Report = {
                reportID: '4200',
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: RORY_ACCOUNT_ID,
                managerID: CARLOS_ACCOUNT_ID,
                policyID: policy.id,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                total: -4200,
                currency: CONST.CURRENCY.USD,
                canCancelReimbursement: true,
            };
            const otherReport = {...report, reportID: '3100', total: -3100};
            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}` as const;
            const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}4200` as const;
            const waitingReport: SearchReport = {...report, isWaitingOnBankAccount: true};
            const data: SearchResultDataType = {};
            data[reportKey] = waitingReport;
            data[`${ONYXKEYS.COLLECTION.REPORT}${otherReport.reportID}`] = otherReport;
            await Onyx.set(snapshotKey, {search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT}, data});
            await Onyx.set(reportKey, report);
            const otherSnapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}3100` as const;
            const otherData: SearchResultDataType = {};
            otherData[reportKey] = report;
            await Onyx.set(otherSnapshotKey, {data: otherData});
            await waitForBatchedUpdates();
            const canMerge = (snapshot: SearchResultDataType) =>
                canMergeReports([otherReport, snapshot[reportKey]], CARLOS_ACCOUNT_ID, undefined, undefined, undefined, undefined, policy, snapshot);
            expect(canMerge(data)).toBe(false);

            // When the admin cancels before the server can refresh Search
            mockFetch.pause?.();
            cancelPayment(report, undefined, policy, false, CARLOS_ACCOUNT_ID, CARLOS_EMAIL, false, false, undefined, true);
            await waitForBatchedUpdates();
            const optimistic = await getOnyxValue(snapshotKey);
            expect(await getOnyxValue(reportKey)).not.toHaveProperty('isWaitingOnBankAccount');

            // Then Search allows Pay and merging immediately and restores the restrictions only if cancellation fails
            if (!succeeds) {
                mockFetch.fail?.();
            }
            await mockFetch.resume?.();
            await waitForBatchedUpdates();
            const settled = await getOnyxValue(snapshotKey);
            expect(await getOnyxValue(reportKey)).not.toHaveProperty('isWaitingOnBankAccount');
            expect((await getOnyxValue(otherSnapshotKey))?.data?.[reportKey]).not.toHaveProperty('isWaitingOnBankAccount');
            expect(isSearchReportWaitingOnBankAccount(optimistic?.data, report.reportID)).toBe(false);
            expect(canMerge(optimistic?.data ?? {})).toBe(true);
            expect(isSearchReportWaitingOnBankAccount(settled?.data, report.reportID)).toBe(!succeeds);
            expect(canMerge(settled?.data ?? {})).toBe(succeeds);
        });

        it('clears canCancelReimbursement optimistically and restores it when the cancellation fails', async () => {
            const adminEmail = 'admin3@expensifail.com';
            const adminAccountID = 30;

            await Onyx.set(ONYXKEYS.SESSION, {email: adminEmail, accountID: adminAccountID});

            const policy = {
                id: 'cancelReimbursementPolicy',
                name: 'Test Policy',
                role: CONST.POLICY.ROLE.ADMIN,
                owner: adminEmail,
                ownerAccountID: adminAccountID,
                outputCurrency: CONST.CURRENCY.USD,
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
            };

            const expenseReport = {
                reportID: 'cancelReimbursementExpense',
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: adminAccountID,
                managerID: adminAccountID,
                policyID: policy.id,
                stateNum: CONST.REPORT.STATE_NUM.BILLING,
                statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                canCancelReimbursement: true,
                total: -1000,
                nonReimbursableTotal: 0,
                currency: 'USD',
                parentReportID: 'cancelReimbursementChat',
                chatReportID: 'cancelReimbursementChat',
            };

            const chatReport = {
                reportID: 'cancelReimbursementChat',
                isOwnPolicyExpenseChat: true,
                ownerAccountID: adminAccountID,
                iouReportID: expenseReport.reportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);

            mockFetch?.pause?.();

            cancelPayment(expenseReport, chatReport, policy, true, adminAccountID, adminEmail, false, false, undefined, undefined);
            await waitForBatchedUpdates();

            const optimisticReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(optimisticReport?.canCancelReimbursement).toBe(false);

            mockFetch?.fail?.();
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            const restoredReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(restoredReport?.canCancelReimbursement).toBe(true);
        });

        it('returns a Submit workspace report to Outstanding and restores Paid when undoing Received payment fails', async () => {
            const submitterEmail = 'submitter@expensifail.com';
            const submitterAccountID = 40;
            const parentReportActionID = 'submitPreviewAction';

            // Given a submitter who confirmed Received payment on a Submit workspace report, which has payments turned off,
            // after sending it to a recipient who isn't in the workspace's approval chain
            await Onyx.set(ONYXKEYS.SESSION, {email: submitterEmail, accountID: submitterAccountID});
            const policy = {
                id: 'cancelSubmitPolicy',
                name: 'Submit Workspace',
                role: CONST.POLICY.ROLE.EDITOR,
                owner: submitterEmail,
                ownerAccountID: submitterAccountID,
                outputCurrency: CONST.CURRENCY.USD,
                type: CONST.POLICY.TYPE.SUBMIT,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
            };
            const expenseReport = {
                reportID: 'cancelSubmitExpense',
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: submitterAccountID,
                managerID: 41,
                policyID: policy.id,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                total: -1000,
                nonReimbursableTotal: 0,
                currency: 'USD',
                parentReportID: 'cancelSubmitChat',
                parentReportActionID,
                chatReportID: 'cancelSubmitChat',
            };
            const chatReport = {
                reportID: 'cancelSubmitChat',
                isOwnPolicyExpenseChat: true,
                ownerAccountID: submitterAccountID,
                iouReportID: expenseReport.reportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);

            // When the submitter undoes the confirmation while the request is still pending
            mockFetch?.pause?.();
            cancelPayment(expenseReport, chatReport, policy, true, submitterAccountID, submitterEmail, false, false, undefined, undefined);
            await waitForBatchedUpdates();

            // Then the report and its preview go back to Outstanding, matching Auth, because Submit workspaces can't approve reports,
            // and the next step still waits on the recipient the submitter picked
            const optimisticReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(optimisticReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.SUBMITTED);
            expect(optimisticReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.SUBMITTED);
            expect(optimisticReport?.nextStep?.messageKey).toBe(CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE);
            expect(optimisticReport?.nextStep?.actorAccountID).toBe(expenseReport.managerID);
            const optimisticPreview = (await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`))?.[parentReportActionID];
            expect(optimisticPreview?.childStateNum).toBe(CONST.REPORT.STATE_NUM.SUBMITTED);
            expect(optimisticPreview?.childStatusNum).toBe(CONST.REPORT.STATUS_NUM.SUBMITTED);

            // When the request fails
            mockFetch?.fail?.();
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then the report and its preview are Paid again
            const restoredReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(restoredReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.APPROVED);
            expect(restoredReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.REIMBURSED);
            const restoredPreview = (await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport.reportID}`))?.[parentReportActionID];
            expect(restoredPreview?.childStateNum).toBe(CONST.REPORT.STATE_NUM.APPROVED);
            expect(restoredPreview?.childStatusNum).toBe(CONST.REPORT.STATUS_NUM.REIMBURSED);
        });

        it('keeps the approval of a report approved on another workspace when undoing Received payment on a Submit workspace', async () => {
            const submitterEmail = 'submitter@expensifail.com';
            const submitterAccountID = 40;

            // Given a report approved on another workspace, moved into a Submit workspace, and then confirmed as paid by its submitter
            await Onyx.set(ONYXKEYS.SESSION, {email: submitterEmail, accountID: submitterAccountID});
            const policy = {
                id: 'cancelMovedSubmitPolicy',
                name: 'Submit Workspace',
                role: CONST.POLICY.ROLE.EDITOR,
                owner: submitterEmail,
                ownerAccountID: submitterAccountID,
                outputCurrency: CONST.CURRENCY.USD,
                type: CONST.POLICY.TYPE.SUBMIT,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
            };
            const expenseReport = {
                reportID: 'cancelMovedSubmitExpense',
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: submitterAccountID,
                managerID: submitterAccountID,
                policyID: policy.id,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                total: -1000,
                nonReimbursableTotal: 0,
                currency: 'USD',
                chatReportID: 'cancelMovedSubmitChat',
            };
            const chatReport = {
                reportID: 'cancelMovedSubmitChat',
                isOwnPolicyExpenseChat: true,
                ownerAccountID: submitterAccountID,
                iouReportID: expenseReport.reportID,
                policyID: policy.id,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, {
                submittedAction: createMock<ReportAction>({reportActionID: 'submittedAction', actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED, created: '2026-10-14 10:00:00.000'}),
                approvedAction: createMock<ReportAction>({reportActionID: 'approvedAction', actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED, created: '2026-10-14 11:00:00.000'}),
            });

            // When the submitter undoes the confirmation
            mockFetch?.pause?.();
            cancelPayment(expenseReport, chatReport, policy, true, submitterAccountID, submitterEmail, false, false, undefined, undefined);
            await waitForBatchedUpdates();

            // Then the report goes back to Approved, matching Auth, because the approval from the other workspace still stands
            const optimisticReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(optimisticReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.APPROVED);
            expect(optimisticReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.APPROVED);
        });
    });

    describe('payMoneyRequest', () => {
        const amount = 10000;
        const comment = '💸💸💸💸';
        const merchant = 'NASDAQ';

        afterEach(() => {
            mockFetch?.resume?.();
        });

        it('pendingAction is not null after paying the money request', async () => {
            let expenseReport: OnyxEntry<Report>;
            let chatReport: OnyxEntry<Report>;

            // Given a signed in account, which owns a workspace, and has a policy expense chat
            Onyx.set(ONYXKEYS.SESSION, {
                email: CARLOS_EMAIL,
                accountID: CARLOS_ACCOUNT_ID,
            });
            // Which owns a workspace
            await waitForBatchedUpdates();
            createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: "Carlos's Workspace",
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                currentUserEmailParam: CARLOS_EMAIL,
                currency: undefined,
                activePolicy: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                delegateAccountID: undefined,
                hasOwnedPaidPolicy: false,
            });
            await waitForBatchedUpdates();

            // Get the policy expense chat report
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.REPORT,
                callback: (allReports) => {
                    chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
                },
            });

            if (chatReport) {
                // When an IOU expense is submitted to that policy expense chat
                requestMoney({
                    personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                    isVendorMatchingBetaEnabled: false,
                    conciergeChat: undefined,
                    report: chatReport,
                    participantParams: {
                        payeeEmail: RORY_EMAIL,
                        payeeAccountID: RORY_ACCOUNT_ID,
                        participant: {login: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID},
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
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    rules: undefined,
                });
            }
            await waitForBatchedUpdates();

            // And given an expense report has now been created which holds the IOU
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.REPORT,
                callback: (allReports) => {
                    expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.IOU);
                },
            });

            // When the expense report is paid elsewhere (but really, any payment option would work)
            if (chatReport && expenseReport) {
                mockFetch?.pause?.();
                const iouReportTransactions = await getReportTransactionsFromOnyx(expenseReport.reportID);
                payMoneyRequest({
                    isChatIOUReportArchived: false,
                    personalDetailsByLogins: {},
                    bankAccountList: undefined,
                    isWiseReimbursementsBetaEnabled: false,
                    isASAPSubmitBetaEnabled: false,
                    conciergeChat: undefined,
                    paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                    chatReport,
                    iouReport: expenseReport,
                    iouReportTransactions,
                    introSelected: undefined,
                    currentUserAccountID: CARLOS_ACCOUNT_ID,
                    currentUserLogin: CARLOS_EMAIL,
                    isSelfTourViewed: false,
                    userBillingGracePeriodEnds: undefined,
                    amountOwed: 0,
                    chatReportPolicy: chatReportPolicyFromChat(chatReport),
                    chatReportActions: undefined,
                    delegateAccountID: undefined,
                    isTrackIntentUser: false,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    rules: undefined,
                });
            }
            await waitForBatchedUpdates();

            mockFetch?.fail?.();

            await mockFetch?.resume?.();

            await getOnyxData({
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
                callback: (allReportActions) => {
                    const action = Object.values(allReportActions ?? {}).find((a) => {
                        const originalMessage = isMoneyRequestAction(a) ? getOriginalMessage(a) : undefined;
                        return originalMessage?.type === 'pay';
                    });
                    expect(action?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                },
            });
        });
    });

    describe('completePaymentOnboarding', () => {
        let completeOnboardingSpy: jest.SpyInstance;

        beforeEach(async () => {
            completeOnboardingSpy = jest.spyOn(require('@libs/actions/Report'), 'completeOnboarding').mockImplementation(jest.fn());
            await Onyx.set(ONYXKEYS.SESSION, {
                email: CARLOS_EMAIL,
                accountID: CARLOS_ACCOUNT_ID,
            });
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [CARLOS_ACCOUNT_ID]: {
                    accountID: CARLOS_ACCOUNT_ID,
                    firstName: 'Carlos',
                    lastName: 'Test',
                },
            });
            await waitForBatchedUpdates();
        });

        afterEach(() => {
            completeOnboardingSpy.mockRestore();
        });

        it('should not call completeOnboarding when introSelected is undefined', () => {
            completePaymentOnboarding(CONST.PAYMENT_SELECTED.BBA, undefined, false, CARLOS_ACCOUNT_ID, undefined, undefined);
            expect(completeOnboardingSpy).not.toHaveBeenCalled();
        });

        it('should not call completeOnboarding when isInviteOnboardingComplete is true', () => {
            completePaymentOnboarding(
                CONST.PAYMENT_SELECTED.BBA,
                {
                    choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                    inviteType: CONST.ONBOARDING_INVITE_TYPES.IOU,
                    isInviteOnboardingComplete: true,
                },
                false,
                CARLOS_ACCOUNT_ID,
                undefined,
                undefined,
            );
            expect(completeOnboardingSpy).not.toHaveBeenCalled();
        });

        it('should not call completeOnboarding when choice is missing', () => {
            completePaymentOnboarding(
                CONST.PAYMENT_SELECTED.BBA,
                {
                    inviteType: CONST.ONBOARDING_INVITE_TYPES.IOU,
                },
                false,
                CARLOS_ACCOUNT_ID,
                undefined,
                undefined,
            );
            expect(completeOnboardingSpy).not.toHaveBeenCalled();
        });

        it('should not call completeOnboarding when inviteType is missing', () => {
            completePaymentOnboarding(
                CONST.PAYMENT_SELECTED.BBA,
                {
                    choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                },
                false,
                CARLOS_ACCOUNT_ID,
                undefined,
                undefined,
            );
            expect(completeOnboardingSpy).not.toHaveBeenCalled();
        });

        it('should override purpose to MANAGE_TEAM for IOU invite with BBA payment', () => {
            const introSelected: IntroSelected = {
                choice: CONST.ONBOARDING_CHOICES.SUBMIT,
                inviteType: CONST.ONBOARDING_INVITE_TYPES.IOU,
                companySize: CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO,
            };
            completePaymentOnboarding(CONST.PAYMENT_SELECTED.BBA, introSelected, false, CARLOS_ACCOUNT_ID, undefined, undefined);

            expect(completeOnboardingSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                    paymentSelected: CONST.PAYMENT_SELECTED.BBA,
                    wasInvited: true,
                    companySize: CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO,
                    introSelected,
                    isSelfTourViewed: false,
                }),
            );
        });

        it('should override purpose to CHAT_SPLIT for INVOICE invite with PBA payment', () => {
            const introSelected: IntroSelected = {
                choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                inviteType: CONST.ONBOARDING_INVITE_TYPES.INVOICE,
                companySize: CONST.ONBOARDING_COMPANY_SIZE.SMALL,
            };
            completePaymentOnboarding(CONST.PAYMENT_SELECTED.PBA, introSelected, false, CARLOS_ACCOUNT_ID, undefined, undefined);

            expect(completeOnboardingSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    engagementChoice: CONST.ONBOARDING_CHOICES.CHAT_SPLIT,
                    paymentSelected: CONST.PAYMENT_SELECTED.PBA,
                    wasInvited: true,
                    companySize: CONST.ONBOARDING_COMPANY_SIZE.SMALL,
                    introSelected,
                    isSelfTourViewed: false,
                }),
            );
        });

        it('should keep original purpose for INVOICE invite with BBA payment', () => {
            const introSelected: IntroSelected = {
                choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                inviteType: CONST.ONBOARDING_INVITE_TYPES.INVOICE,
            };
            completePaymentOnboarding(CONST.PAYMENT_SELECTED.BBA, introSelected, false, CARLOS_ACCOUNT_ID, undefined, undefined);

            expect(completeOnboardingSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                    introSelected,
                    isSelfTourViewed: false,
                }),
            );
        });

        it('should keep original purpose for IOU invite with PBA payment', () => {
            const introSelected: IntroSelected = {
                choice: CONST.ONBOARDING_CHOICES.SUBMIT,
                inviteType: CONST.ONBOARDING_INVITE_TYPES.IOU,
            };
            completePaymentOnboarding(CONST.PAYMENT_SELECTED.PBA, introSelected, false, CARLOS_ACCOUNT_ID, undefined, undefined);

            expect(completeOnboardingSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    engagementChoice: CONST.ONBOARDING_CHOICES.SUBMIT,
                    introSelected,
                    isSelfTourViewed: false,
                }),
            );
        });

        it('should pass introSelected and optional params through to completeOnboarding', () => {
            const introSelected: IntroSelected = {
                choice: CONST.ONBOARDING_CHOICES.CHAT_SPLIT,
                inviteType: CONST.ONBOARDING_INVITE_TYPES.CHAT,
                companySize: CONST.ONBOARDING_COMPANY_SIZE.MEDIUM,
            };
            completePaymentOnboarding(CONST.PAYMENT_SELECTED.PBA, introSelected, false, CARLOS_ACCOUNT_ID, undefined, undefined, 'adminsChatReport123', 'policyID456');

            expect(completeOnboardingSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    engagementChoice: CONST.ONBOARDING_CHOICES.CHAT_SPLIT,
                    adminsChatReportID: 'adminsChatReport123',
                    onboardingPolicyID: 'policyID456',
                    introSelected,
                    isSelfTourViewed: false,
                }),
            );
        });

        it('should pass isSelfTourViewed=true through to completeOnboarding when tour was viewed', () => {
            const introSelected: IntroSelected = {
                choice: CONST.ONBOARDING_CHOICES.SUBMIT,
                inviteType: CONST.ONBOARDING_INVITE_TYPES.IOU,
                companySize: CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO,
            };
            completePaymentOnboarding(CONST.PAYMENT_SELECTED.BBA, introSelected, true, CARLOS_ACCOUNT_ID, undefined, undefined);

            expect(completeOnboardingSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    isSelfTourViewed: true,
                    introSelected,
                }),
            );
        });

        it('should thread the conciergeChat report through to completeOnboarding', () => {
            const introSelected: IntroSelected = {
                choice: CONST.ONBOARDING_CHOICES.SUBMIT,
                inviteType: CONST.ONBOARDING_INVITE_TYPES.IOU,
                companySize: CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO,
            };
            const conciergeChat = {reportID: 'concierge-onboarding-1'};
            completePaymentOnboarding(CONST.PAYMENT_SELECTED.BBA, introSelected, false, CARLOS_ACCOUNT_ID, conciergeChat, undefined);

            expect(completeOnboardingSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    conciergeChat,
                    introSelected,
                }),
            );
        });
    });

    describe('global reimbursements onboarding before paying', () => {
        const BANK_ACCOUNT_ID = 9053192;
        const OTHER_WORKSPACE_BANK_ACCOUNT_ID = 9053193;
        const WISE_QUOTE: WiseQuote = {
            wiseQuoteID: 'quote',
            debitedAmount: 100,
            creditedAmount: 92,
            fee: 1,
            rate: 0.92,
            currency: CONST.CURRENCY.USD,
            paymentCurrency: CONST.CURRENCY.EUR,
            expectedDate: '2026-12-01',
            expiresAt: '2026-12-01 10:00:00',
        };
        const WISE_QUOTE_REQUEST: WiseQuoteRequest = {full: true, amount: 100, bankAccountID: BANK_ACCOUNT_ID};

        function buildBankAccountList(isGlobalReimbursementEnabled: boolean, isWiseAccount = false): BankAccountList {
            return {
                [BANK_ACCOUNT_ID]: {
                    bankCurrency: CONST.CURRENCY.USD,
                    bankCountry: CONST.COUNTRY.US,
                    accountData: {
                        bankAccountID: BANK_ACCOUNT_ID,
                        type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        additionalData: {
                            currency: CONST.CURRENCY.USD,
                            isGlobalReimbursementEnabled,
                            ...(isWiseAccount ? {globalReimbursementProvider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.WISE} : {}),
                        },
                    },
                },
            };
        }

        function payWithBusinessBankAccount(
            bankAccountList: BankAccountList,
            isWiseReimbursementsBetaEnabled: boolean,
            requiresGlobalReimbursement = true,
            workspaceBankAccountID = BANK_ACCOUNT_ID,
            wisePayment?: {full?: boolean},
        ) {
            const chatReport = {
                ...createRandomReport(0, undefined),
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            };
            const expenseReport = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                chatReportID: chatReport.reportID,
                total: -100,
                currency: CONST.CURRENCY.USD,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                nextStep: {messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY, icon: CONST.NEXT_STEP.ICONS.HOURGLASS, requiresGlobalReimbursement},
                ...(wisePayment ? {wiseQuote: WISE_QUOTE, wiseQuoteRequest: WISE_QUOTE_REQUEST} : {}),
            };

            payMoneyRequest({
                isChatIOUReportArchived: false,
                personalDetailsByLogins: {},
                bankAccountList,
                isWiseReimbursementsBetaEnabled,
                isASAPSubmitBetaEnabled: false,
                conciergeChat: undefined,
                paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
                chatReport,
                iouReport: expenseReport,
                iouReportTransactions: [],
                introSelected: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                currentUserLogin: RORY_EMAIL,
                isSelfTourViewed: false,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                policy: {...createRandomPolicy(2), achAccount: {bankAccountID: workspaceBankAccountID, accountNumber: '', routingNumber: '', addressName: '', bankName: '', reimburser: ''}},
                chatReportPolicy: undefined,
                methodID: BANK_ACCOUNT_ID,
                chatReportActions: undefined,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                full: wisePayment?.full,
                wiseQuoteID: wisePayment ? WISE_QUOTE.wiseQuoteID : undefined,
            });
            return expenseReport;
        }

        it('opens the onboarding instead of paying when the business bank account is not set up for global reimbursements', async () => {
            // Given an admin in the Wise beta paying a report the backend flags for global reimbursements from a USD business account that has not enabled them
            const writeSpy = jest.spyOn(APIActions, 'write');

            // When they pay a report with it
            payWithBusinessBankAccount(buildBankAccountList(false), true);
            await waitForBatchedUpdates();

            // Then no payment is sent, because the backend would reject it, and the onboarding signal is raised right away instead
            expect(writeSpy).not.toHaveBeenCalledWith(WRITE_COMMANDS.PAY_MONEY_REQUEST, expect.anything(), expect.anything());
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_ENABLE_GLOBAL_REIMBURSEMENTS_MODAL)).toEqual({
                bankAccountID: BANK_ACCOUNT_ID,
                bankCountry: CONST.COUNTRY.US,
                bankCurrency: CONST.CURRENCY.USD,
            });
        });

        it.each([
            ['the admin is not in the Wise beta', false, false, true],
            ['the account already has global reimbursements enabled', true, true, true],
            ['the backend does not flag the report for global reimbursements', true, false, false],
        ])('pays as usual when %s', async (_label, isWiseReimbursementsBetaEnabled, isGlobalReimbursementEnabled, requiresGlobalReimbursement) => {
            // Given an admin whose payment the backend accepts from this account
            const writeSpy = jest.spyOn(APIActions, 'write');

            // When they pay a report with it
            payWithBusinessBankAccount(buildBankAccountList(isGlobalReimbursementEnabled), isWiseReimbursementsBetaEnabled, requiresGlobalReimbursement);
            await waitForBatchedUpdates();

            // Then the payment is sent and no onboarding opens
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.PAY_MONEY_REQUEST, expect.anything(), expect.anything());
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_ENABLE_GLOBAL_REIMBURSEMENTS_MODAL)).toBeUndefined();
        });

        it('sends the payment when the report is flagged but the admin pays from an account other than the workspace one', async () => {
            // Given a report the backend flags for global reimbursements, which describes a payment from the workspace account only
            const writeSpy = jest.spyOn(APIActions, 'write');

            // When the admin pays it from another account that has not enabled global reimbursements
            payWithBusinessBankAccount(buildBankAccountList(false), true, true, OTHER_WORKSPACE_BANK_ACCOUNT_ID);
            await waitForBatchedUpdates();

            // Then the payment is sent and the backend decides, because the flag says nothing about this account
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.PAY_MONEY_REQUEST, expect.anything(), expect.anything());
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_ENABLE_GLOBAL_REIMBURSEMENTS_MODAL)).toBeUndefined();
        });

        it('keeps the report unpaid with a loading state until the backend answers a payment it may still reject', async () => {
            // Given a payment the pre-check can't stop, from a USD business account other than the workspace one that has not enabled global reimbursements, so the backend may reject it
            mockFetch?.pause?.();

            // When the admin pays the report
            const expenseReport = payWithBusinessBankAccount(buildBankAccountList(false), true, false, OTHER_WORKSPACE_BANK_ACCOUNT_ID);
            await waitForBatchedUpdates();

            // Then the report isn't shown as paid yet, because rolling a rejected payment back makes it drop out of the lists and come back, and it shows a loading state instead
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`))?.statusNum).not.toBe(CONST.REPORT.STATUS_NUM.REIMBURSED);
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${expenseReport.reportID}`))?.isActionLoading).toBe(true);

            // When the backend rejects the payment
            mockFetch?.fail?.();
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then the loading state ends and the payment shows the same error it would have after an optimistic payment
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${expenseReport.reportID}`))?.isActionLoading).toBe(false);
            const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`);
            const payAction = Object.values(reportActions ?? {}).find((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU);
            expect(payAction?.errors).toBeTruthy();
        });

        it('ends the loading state when the backend accepts a held payment', async () => {
            // Given a held payment from an account other than the workspace one that has not enabled global reimbursements
            mockFetch?.pause?.();
            const expenseReport = payWithBusinessBankAccount(buildBankAccountList(false), true, false, OTHER_WORKSPACE_BANK_ACCOUNT_ID);
            await waitForBatchedUpdates();

            // When the backend accepts it
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then the loading state ends, and the last used payment method is saved since the backend doesn't send it back
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${expenseReport.reportID}`))?.isActionLoading).toBe(false);
            expect(await getOnyxValue(ONYXKEYS.NVP_LAST_PAYMENT_METHOD)).toBeTruthy();
        });

        it('shows the report as paid right away when the backend does not flag a report paid from the workspace account', async () => {
            // Given a report the backend does not flag for global reimbursements, like one for a US employee, and a workspace USD account that has not enabled them
            mockFetch?.pause?.();
            const writeSpy = jest.spyOn(APIActions, 'write');

            // When the admin pays the report from the workspace account
            const expenseReport = payWithBusinessBankAccount(buildBankAccountList(false), true, false);
            await waitForBatchedUpdates();

            // Then the report is shown as paid before the backend answers, because the flag already says the backend won't reject it, and there is no loading state
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.PAY_MONEY_REQUEST, expect.anything(), expect.anything());
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`))?.statusNum).toBe(CONST.REPORT.STATUS_NUM.REIMBURSED);
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${expenseReport.reportID}`))?.isActionLoading).toBeUndefined();
            await mockFetch?.resume?.();
        });

        /** Pays report 1 with the quote the admin confirmed, which is already on the report in Onyx and in the report passed to the action */
        async function payWithWiseQuote(full = true) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {wiseQuote: WISE_QUOTE, wiseQuoteRequest: WISE_QUOTE_REQUEST});
            const expenseReport = payWithBusinessBankAccount(buildBankAccountList(true), true, false, BANK_ACCOUNT_ID, {full});
            await waitForBatchedUpdates();
            return expenseReport;
        }

        it('shows the report as paid right away, waiting for the Wise transfer, when the admin pays with a Wise quote', async () => {
            // Given an account the backend won't reject for global reimbursements, and a Wise quote the admin confirmed
            mockFetch?.pause?.();

            // When the admin pays the report with the quote
            const expenseReport = await payWithWiseQuote();

            // Then the report is paid before the backend answers, with no loading state, because creating the Wise transfer takes several seconds,
            // and the next step says the payment is still on its way instead of that nothing is left to do
            const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(report?.statusNum).toBe(CONST.REPORT.STATUS_NUM.REIMBURSED);
            expect(report?.nextStep?.messageKey).toBe(CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_PAYMENT);
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${expenseReport.reportID}`))?.isActionLoading).toBeUndefined();
            await mockFetch?.resume?.();
        });

        it('shows the report as paid right away, waiting for the Wise transfer, when Wise pays without a quote to confirm', async () => {
            // Given a workspace account that pays through Wise, and a report the backend flags for global reimbursements in the account currency, so there is no quote to confirm
            mockFetch?.pause?.();

            // When the admin pays the report from the workspace account
            const expenseReport = payWithBusinessBankAccount(buildBankAccountList(true, true), true, true);
            await waitForBatchedUpdates();

            // Then the report is paid right away and waits for the Wise transfer, because the backend creates the transfer before it answers here too
            const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(report?.statusNum).toBe(CONST.REPORT.STATUS_NUM.REIMBURSED);
            expect(report?.nextStep?.messageKey).toBe(CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_PAYMENT);
            await mockFetch?.resume?.();
        });

        it('shows no further action right away when a Wise account pays a report the backend does not flag', async () => {
            // Given a workspace account that pays through Wise, and a domestic report the backend does not flag, which doesn't go through Wise
            mockFetch?.pause?.();

            // When the admin pays the report from the workspace account
            const expenseReport = payWithBusinessBankAccount(buildBankAccountList(true, true), true, false);
            await waitForBatchedUpdates();

            // Then the report is paid with nothing left to do, as for any other payment, because there is no Wise transfer to wait for
            const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(report?.statusNum).toBe(CONST.REPORT.STATUS_NUM.REIMBURSED);
            expect(report?.nextStep?.messageKey).toBe(CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION);
            await mockFetch?.resume?.();
        });

        it('clears the used Wise quote as soon as the payment starts', async () => {
            // Given a payment with a Wise quote the backend hasn't answered yet
            mockFetch?.pause?.();

            // When the admin pays the report with the quote
            const expenseReport = await payWithWiseQuote();

            // Then the quote is gone while the payment is in flight, because Wise takes a quote for one transfer only and another payment must not reuse it
            const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(report?.wiseQuote).toBeUndefined();
            expect(report?.wiseQuoteRequest).toBeUndefined();
            await mockFetch?.resume?.();
        });

        it('rolls the payment back with an error and keeps the used Wise quote cleared when the backend rejects the payment', async () => {
            // Given a payment with a Wise quote the backend hasn't answered yet
            mockFetch?.pause?.();
            const expenseReport = await payWithWiseQuote();

            // When the backend rejects it
            mockFetch?.fail?.();
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then the report is unpaid again and the pay action shows the error, so the admin sees the payment didn't go through
            const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(report?.statusNum).not.toBe(CONST.REPORT.STATUS_NUM.REIMBURSED);
            const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`);
            const payAction = Object.values(reportActions ?? {}).find((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU);
            expect(payAction?.errors).toBeTruthy();

            // And the rollback, which restores the report as it was before paying, doesn't bring the used quote back, so a retry asks for a new one
            expect(report?.wiseQuote).toBeUndefined();
            expect(report?.wiseQuoteRequest).toBeUndefined();
        });

        it('shows the report as paid right away, waiting for the Wise transfer, when the admin pays only the expenses that are not on hold with a Wise quote', async () => {
            // Given a payment the backend hasn't answered yet
            mockFetch?.pause?.();

            // When the admin pays only the expenses that are not on hold with a Wise quote
            const expenseReport = await payWithWiseQuote(false);

            // Then it behaves like paying the whole report: paid right away and waiting for the Wise transfer
            const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
            expect(report?.statusNum).toBe(CONST.REPORT.STATUS_NUM.REIMBURSED);
            expect(report?.nextStep?.messageKey).toBe(CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_PAYMENT);
            await mockFetch?.resume?.();
        });

        it('shows the report as paid right away when the account has global reimbursements enabled', async () => {
            // Given an account the backend won't reject for global reimbursements
            mockFetch?.pause?.();

            // When the admin pays the report with it
            const expenseReport = payWithBusinessBankAccount(buildBankAccountList(true), true, false);
            await waitForBatchedUpdates();

            // Then the report is shown as paid before the backend answers, as for any other payment
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`))?.statusNum).toBe(CONST.REPORT.STATUS_NUM.REIMBURSED);
            await mockFetch?.resume?.();
        });
    });

    describe('payViaABA', () => {
        const payViaABAParams = {
            introSelected: undefined,
            isSelfTourViewed: false,
            currentUserAccountID: CARLOS_ACCOUNT_ID,
            conciergeChat: undefined,
            delegateAccountID: undefined,
        };
        const abaFileResponse = {ok: true, headers: new Headers([['content-type', 'text/plain']]), text: () => Promise.resolve('ABA file')};
        let appendSpy: jest.SpyInstance;

        const mockPayViaABAResponse = (response: Partial<Response>) => {
            const defaultImplementation = mockFetch.getMockImplementation();
            mockFetch.mockImplementation((input, options) => {
                if (typeof input === 'string' && input.includes(WRITE_COMMANDS.PAY_VIA_ABA)) {
                    return Promise.resolve(createMock<Response>(response));
                }
                return defaultImplementation ? defaultImplementation(input, options) : Promise.reject(new Error('No fetch mock'));
            });
        };
        const getPayViaABACalls = () => mockFetch.mock.calls.filter(([input]) => typeof input === 'string' && input.includes(WRITE_COMMANDS.PAY_VIA_ABA));

        beforeEach(() => {
            appendSpy = jest.spyOn(FormData.prototype, 'append');
            mockPayViaABAResponse(abaFileResponse);
        });

        afterEach(() => {
            appendSpy.mockRestore();
        });

        it('returns the ABA file for a single report, named the way Classic names it', async () => {
            // Given a single report to pay
            // When it's paid via ABA
            const result = await payViaABA({...payViaABAParams, reportIDs: ['123']});

            // Then the PayViaABA command is posted for that report, paying held expenses too by default, and its response is returned as the report's ABA file
            expect(appendSpy).toHaveBeenCalledWith('reportIDList', '123');
            expect(appendSpy).toHaveBeenCalledWith('shouldReimburseHeldTransactions', 'true');
            const [, payViaABARequest] = getPayViaABACalls().at(0) ?? [];
            expect(payViaABARequest?.method).toBe(CONST.NETWORK.METHOD.POST);
            expect(result).toEqual({abaFile: {fileName: 'ABA_Report_123.aba', content: 'ABA file'}, skippedReportIDs: {}});
        });

        it('sends a JWT authToken in the Authorization header only', async () => {
            // Given a session whose authToken is a JWT
            const jwtAuthToken = 'eyJhbGciOiJFUzI1NiJ9.eyJzdWIiOiIxIn0.c2Vzc2lvbg';
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: jwtAuthToken});
            await waitForBatchedUpdates();

            // When a report is paid via ABA, which fetches the file outside the API queue
            await payViaABA({...payViaABAParams, reportIDs: ['123']});

            // Then the JWT travels in the header, where Cloudflare can validate it at the edge, and not in the body
            expect(appendSpy).not.toHaveBeenCalledWith('authToken', expect.anything());
            expect(getPayViaABACalls()).toHaveLength(1);
            const [, payViaABARequest] = getPayViaABACalls().at(0) ?? [];
            expect(payViaABARequest?.headers).toEqual({Authorization: `Bearer ${jwtAuthToken}`});
        });

        it('returns the ABA file when the API sends its text in JSON', async () => {
            // Given an API that sends the ABA file's text inside its JSON response instead of as a file, with an empty array when it skipped no reports
            mockPayViaABAResponse({
                ok: true,
                headers: new Headers([['content-type', 'application/json']]),
                json: () => Promise.resolve({jsonCode: CONST.JSON_CODE.SUCCESS, aba: 'ABA file\r\n', skippedReportIDs: []}),
            });
            const onPaid = jest.fn();

            // When a report is paid via ABA
            const result = await payViaABA({...payViaABAParams, reportIDs: ['123'], onPaid});

            // Then that text is returned as the report's ABA file, the same as when the API sends the file itself, with no reports skipped
            expect(result).toEqual({abaFile: {fileName: 'ABA_Report_123.aba', content: 'ABA file\r\n'}, skippedReportIDs: {}});
            expect(onPaid).toHaveBeenCalled();
        });

        it('shows the reports as paid once their ABA file has downloaded', async () => {
            // Given two approved reports
            for (const reportID of ['123', '456']) {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {reportID, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED});
            }

            // When their ABA file downloads
            const onPaid = jest.fn();
            await payViaABA({...payViaABAParams, reportIDs: ['123', '456'], onPaid});
            await waitForBatchedUpdates();

            // Then they're shown as paid straight away, and the caller is told they're paid, since the backend only sends the file once it has paid them
            for (const reportID of ['123', '456']) {
                const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
                expect(report?.statusNum).toBe(CONST.REPORT.STATUS_NUM.REIMBURSED);
            }
            expect(onPaid).toHaveBeenCalled();
        });

        it('shows the report as paid in Search results once its ABA file has downloaded', async () => {
            // Given an approved report that's in Search results, which rows read instead of the report itself
            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}123` as const;
            const approvedReport = {reportID: '123', stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED};
            await Onyx.set(reportKey, approvedReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}1`, {data: {[reportKey]: approvedReport}});

            // When its ABA file downloads
            await payViaABA({...payViaABAParams, reportIDs: ['123']});
            await waitForBatchedUpdates();

            // Then its Search row is shown as paid too, so the Pay button doesn't reappear there
            const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}1`);
            expect(snapshot?.data?.[reportKey]).toMatchObject({statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED});
        });

        it('leaves the report unpaid when the backend returns an error instead of its ABA file', async () => {
            // Given an approved report the backend won't pay, so it responds with an error instead of the file
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}123`, {reportID: '123', stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED});
            mockPayViaABAResponse({
                ok: true,
                headers: new Headers([['content-type', 'application/json']]),
                json: () => Promise.resolve({jsonCode: 402, message: CONST.ERROR.MISSING_ABA_DEPOSIT_ACCOUNT}),
            });
            const onPaid = jest.fn();

            // When it's paid via ABA
            const abaFileRequest = payViaABA({...payViaABAParams, reportIDs: ['123'], onPaid});

            // Then it fails with the backend's error, so the user can be told why, and the report isn't shown as paid
            await expect(abaFileRequest).rejects.toMatchObject({message: CONST.ERROR.MISSING_ABA_DEPOSIT_ACCOUNT});
            await waitForBatchedUpdates();
            expect(onPaid).not.toHaveBeenCalled();
            const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}123`);
            expect(report?.statusNum).toBe(CONST.REPORT.STATUS_NUM.APPROVED);
        });

        it('leaves the report unpaid when the ABA file request fails', async () => {
            // Given an approved report whose ABA file request fails before reaching the API, e.g. on a server error
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}123`, {reportID: '123', stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED});
            mockPayViaABAResponse({ok: false, headers: new Headers([['content-type', 'text/html']])});
            const onPaid = jest.fn();

            // When it's paid via ABA
            const abaFileRequest = payViaABA({...payViaABAParams, reportIDs: ['123'], onPaid});

            // Then it fails, so the download modal can say so, and the report isn't shown as paid
            await expect(abaFileRequest).rejects.toThrow();
            await waitForBatchedUpdates();
            expect(onPaid).not.toHaveBeenCalled();
            const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}123`);
            expect(report?.statusNum).toBe(CONST.REPORT.STATUS_NUM.APPROVED);
        });

        it('returns one ABA file for several reports, named with the date', async () => {
            // Given several reports to pay, leaving their held expenses for later
            const reportIDs = ['123', '456'];

            // When they're paid via ABA
            const result = await payViaABA({...payViaABAParams, reportIDs, shouldReimburseHeldTransactions: false});

            // Then one file pays them all, named the way Classic names a bulk ABA file
            expect(appendSpy).toHaveBeenCalledWith('reportIDList', '123,456');
            expect(appendSpy).toHaveBeenCalledWith('shouldReimburseHeldTransactions', 'false');
            expect(result?.abaFile.fileName).toBe(`ABA_Report_Bulk_${format(new Date(), CONST.DATE.FNS_FORMAT_STRING)}.aba`);
        });

        it('leaves the reports the backend skipped unpaid, and returns them with the reason', async () => {
            // Given three approved reports, where the backend can only pay one because two submitters have no AUD bank account
            for (const reportID of ['123', '456', '789']) {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {reportID, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED});
            }
            mockPayViaABAResponse({
                ok: true,
                headers: new Headers([['content-type', 'application/json']]),
                json: () =>
                    Promise.resolve({
                        jsonCode: CONST.JSON_CODE.SUCCESS,
                        aba: 'ABA file',
                        skippedReportIDs: {[CONST.ABA_SKIPPED_REPORT_REASON.MISSING_DEPOSIT_ACCOUNT]: [456, '789'], nothingToPay: []},
                    }),
            });

            // When they're paid via ABA
            const result = await payViaABA({...payViaABAParams, reportIDs: ['123', '456', '789']});
            await waitForBatchedUpdates();

            // Then only the report in the file is shown as paid, since the backend sends no updates for the skipped ones
            const paidReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}123`);
            expect(paidReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.REIMBURSED);
            for (const reportID of ['456', '789']) {
                const skippedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
                expect(skippedReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.APPROVED);
            }

            // And the skipped reports are returned as string IDs by reason, leaving out reasons without reports, so the user can be told which weren't paid
            expect(result?.skippedReportIDs).toEqual({[CONST.ABA_SKIPPED_REPORT_REASON.MISSING_DEPOSIT_ACCOUNT]: ['456', '789']});
        });
    });

    describe('payViaABAOnSearch', () => {
        const jsonQuery = '{"type":"expense-report","policyID":"ABC"}';

        const getExportDownloads = async () => Object.values((await getOnyxValue(ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD)) ?? {});

        it('sends the search with an export ID and shows the ABA file as preparing', async () => {
            // Given the request is still on its way to the server
            const writeSpy = jest.spyOn(APIActions, 'write');
            mockFetch.pause();

            // When every report matching the search is paid via ABA
            payViaABAOnSearch(jsonQuery);
            await waitForBatchedUpdates();

            // Then the export shows the ABA file as preparing, so the export download modal opens straight away
            const exportDownloads = (await getOnyxValue(ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD)) ?? {};
            expect(Object.values(exportDownloads)).toEqual([{state: CONST.EXPORT_DOWNLOAD.STATE.PREPARING, exportType: CONST.EXPORT_DOWNLOAD.TYPE.ABA}]);

            // And the search is sent with that export's ID, so the backend reports the ABA file's progress on it
            const exportID = Object.keys(exportDownloads).at(0)?.replace(ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD, '');
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.PAY_VIA_ABA_ON_SEARCH, {jsonQuery, exportID}, expect.anything());

            mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('shows the ABA file as failed when the request fails', async () => {
            // Given the backend rejects the request, as it does for a search that isn't for expense reports
            mockFetch.fail();

            // When every report matching the search is paid via ABA
            payViaABAOnSearch(jsonQuery);
            await waitForBatchedUpdates();

            // Then the export shows the ABA file as failed, so the modal tells the user instead of waiting forever
            expect(await getExportDownloads()).toEqual([{state: CONST.EXPORT_DOWNLOAD.STATE.FAILED, exportType: CONST.EXPORT_DOWNLOAD.TYPE.ABA}]);
        });
    });

    describe('payInvoice archived chat handling', () => {
        let writeSpy: jest.SpiedFunction<typeof APIActions.write>;

        beforeEach(() => {
            writeSpy = jest.spyOn(APIActions, 'write').mockImplementation(jest.fn());
        });

        afterEach(() => {
            writeSpy.mockRestore();
        });

        it('clears hasOutstandingChildRequest when isChatIOUReportArchived is true even if a sibling invoice remains', async () => {
            // Given an archived individual invoice chat with a paid invoice and an unpaid sibling invoice preview
            const invoiceChatReport: Report = {
                ...createRandomReport(901, CONST.REPORT.CHAT_TYPE.INVOICE),
                type: CONST.REPORT.TYPE.CHAT,
                hasOutstandingChildRequest: true,
                invoiceReceiver: {type: CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL, accountID: CARLOS_ACCOUNT_ID},
            };
            const paidInvoiceReport: Report = {
                ...createRandomReport(902, undefined),
                type: CONST.REPORT.TYPE.INVOICE,
                chatReportID: invoiceChatReport.reportID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                total: 1000,
                currency: CONST.CURRENCY.USD,
            };
            const siblingInvoiceReport: Report = {
                ...createRandomReport(903, undefined),
                type: CONST.REPORT.TYPE.INVOICE,
                chatReportID: invoiceChatReport.reportID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                total: 2000,
                currency: CONST.CURRENCY.USD,
            };
            const siblingPreview: ReportAction = {
                ...createRandomReportAction(904),
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                originalMessage: {linkedReportID: siblingInvoiceReport.reportID},
            };
            const chatReportActions: ReportActions = {[siblingPreview.reportActionID]: siblingPreview};

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${invoiceChatReport.reportID}`, invoiceChatReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${paidInvoiceReport.reportID}`, paidInvoiceReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${siblingInvoiceReport.reportID}`, siblingInvoiceReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${invoiceChatReport.reportID}`, chatReportActions);
            await waitForBatchedUpdates();

            // When paying the first invoice while the invoice chat is archived
            payInvoice({
                paymentMethodType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                chatReport: invoiceChatReport,
                invoiceReport: paidInvoiceReport,
                invoiceReportTransactions: [],
                introSelected: undefined,
                currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                currentUserEmailParam: CARLOS_EMAIL,
                currentUserLocalCurrency: CONST.CURRENCY.USD,
                isASAPSubmitBetaEnabled: false,
                isSelfTourViewed: false,
                defaultWorkspaceName: 'Test Workspace',
                conciergeChat: undefined,
                chatReportActions,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                bankAccountList: undefined,
                rules: undefined,
                isChatIOUReportArchived: true,
            });

            // Then the sibling invoice cannot be paid in an archived chat, so hasOutstandingChildRequest is false
            const onyxData = getRequiredWriteCall(writeSpy.mock.calls, 0)[2];
            const optimisticChat = getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT}${invoiceChatReport.reportID}`, Onyx.METHOD.MERGE, true).value;
            expect(optimisticChat).toMatchObject({hasOutstandingChildRequest: false});
        });

        it('treats existingB2BInvoiceReport as unarchived when paying an archived individual invoice room as business', async () => {
            // Given an archived individual invoice room and an active B2B invoice room that holds an unpaid sibling invoice
            const receiverPolicy: Policy = {
                ...createRandomPolicy(905),
                type: CONST.POLICY.TYPE.TEAM,
                role: CONST.POLICY.ROLE.ADMIN,
            };
            const individualInvoiceChat: Report = {
                ...createRandomReport(906, CONST.REPORT.CHAT_TYPE.INVOICE),
                type: CONST.REPORT.TYPE.CHAT,
                invoiceReceiver: {type: CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL, accountID: CARLOS_ACCOUNT_ID},
            };
            const existingB2BInvoiceReport: Report = {
                ...createRandomReport(907, CONST.REPORT.CHAT_TYPE.INVOICE),
                type: CONST.REPORT.TYPE.CHAT,
                invoiceReceiver: {type: CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS, policyID: receiverPolicy.id},
            };
            const paidInvoiceReport: Report = {
                ...createRandomReport(908, undefined),
                type: CONST.REPORT.TYPE.INVOICE,
                chatReportID: individualInvoiceChat.reportID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                total: 1000,
                currency: CONST.CURRENCY.USD,
            };
            const siblingB2BInvoice: Report = {
                ...createRandomReport(909, undefined),
                type: CONST.REPORT.TYPE.INVOICE,
                chatReportID: existingB2BInvoiceReport.reportID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                total: 2500,
                currency: CONST.CURRENCY.USD,
            };
            const siblingPreview: ReportAction = {
                ...createRandomReportAction(910),
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                originalMessage: {linkedReportID: siblingB2BInvoice.reportID},
            };
            const b2bChatActions: ReportActions = {[siblingPreview.reportActionID]: siblingPreview};

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${receiverPolicy.id}`, receiverPolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${existingB2BInvoiceReport.reportID}`, existingB2BInvoiceReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${siblingB2BInvoice.reportID}`, siblingB2BInvoice);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${existingB2BInvoiceReport.reportID}`, b2bChatActions);
            await waitForBatchedUpdates();

            // When paying as a business so the payment targets existingB2BInvoiceReport instead of the archived individual room
            payInvoice({
                paymentMethodType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                chatReport: individualInvoiceChat,
                invoiceReport: paidInvoiceReport,
                invoiceReportTransactions: [],
                introSelected: undefined,
                currentUserAccountIDParam: CARLOS_ACCOUNT_ID,
                currentUserEmailParam: CARLOS_EMAIL,
                currentUserLocalCurrency: CONST.CURRENCY.USD,
                payAsBusiness: true,
                existingB2BInvoiceReport,
                activePolicy: receiverPolicy,
                isASAPSubmitBetaEnabled: false,
                isSelfTourViewed: false,
                defaultWorkspaceName: 'Test Workspace',
                conciergeChat: undefined,
                chatReportActions: b2bChatActions,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                bankAccountList: undefined,
                rules: undefined,
                isChatIOUReportArchived: true,
            });

            // Then the active B2B room keeps hasOutstandingChildRequest true for its unpaid sibling invoice
            const onyxData = getRequiredWriteCall(writeSpy.mock.calls, 0)[2];
            const optimisticB2BChat = getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT}${existingB2BInvoiceReport.reportID}`, Onyx.METHOD.MERGE, true).value;
            expect(optimisticB2BChat).toMatchObject({hasOutstandingChildRequest: true});
        });
    });
});
