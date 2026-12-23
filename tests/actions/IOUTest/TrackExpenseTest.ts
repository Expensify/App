/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import type {RenderAPI} from '@testing-library/react-native';

import {
    commitTrackExpense,
    convertBulkTrackedExpensesToIOU,
    deleteTrackExpense,
    getDeleteTrackExpenseInformation,
    getTrackExpenseInformation,
    hasManualDistanceOverride,
    planTrackExpense,
    trackExpense,
} from '@libs/actions/IOU/TrackExpense';
import initOnyxDerivedValues from '@libs/actions/OnyxDerived';
import '@libs/actions/replaceOptimisticReportWithActualReport';
import {addComment, deleteAppReport, openReport} from '@libs/actions/Report';
import {subscribeToUserEvents} from '@libs/actions/User';
import {WRITE_COMMANDS} from '@libs/API/types';
import {isReceiptError} from '@libs/ErrorUtils';
import GoogleTagManager from '@libs/GoogleTagManager';
import type * as PolicyUtils from '@libs/PolicyUtils';
import {getOriginalMessage, isActionableTrackExpense, isMoneyRequestAction} from '@libs/ReportActionsUtils';
import {getParsedComment} from '@libs/ReportUtils';
import type {OptimisticChatReport} from '@libs/ReportUtils';
import {buildCannedSearchQuery, buildSearchQueryJSON} from '@libs/SearchQueryUtils';
import SidebarUtils from '@libs/SidebarUtils';
import {getValidWaypoints, isDistanceRequest as isDistanceRequestUtil} from '@libs/TransactionUtils';

import {createDraftTransactionAndNavigateToParticipantSelector} from '@userActions/IOU/StartExpenseFlows';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import * as API from '@src/libs/API';
import DateUtils from '@src/libs/DateUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {IntroSelected, PersonalDetailsList, Policy, Report, SearchResults} from '@src/types/onyx';
import type {Accountant} from '@src/types/onyx/IOU';
import type ReportAction from '@src/types/onyx/ReportAction';
import type {ReportActions} from '@src/types/onyx/ReportAction';
import type Transaction from '@src/types/onyx/Transaction';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {format} from 'date-fns';
import Onyx from 'react-native-onyx';

import type {MockFetch} from '../../utils/TestHelper';

import createRandomPolicy from '../../utils/collections/policies';
import createRandomPolicyCategories from '../../utils/collections/policyCategory';
import {createRandomReport} from '../../utils/collections/reports';
import createRandomTransaction, {createRandomDistanceRequestTransaction} from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';
import getOnyxValue from '../../utils/getOnyxValue';
import initCurrencyListContext from '../../utils/initCurrencyListContext';
import PusherHelper from '../../utils/PusherHelper';
import * as TestHelper from '../../utils/TestHelper';
import {formatPhoneNumber, getCurrencyDecimalsLocal, getOnyxData, setPersonalDetails, signInWithTestUser} from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@src/libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    dismissModal: jest.fn(),
    dismissToPreviousRHP: jest.fn(),
    dismissToSuperWideRHP: jest.fn(),
    navigateBackToLastSuperWideRHPScreen: jest.fn(),
    dismissModalWithReport: jest.fn(),
    goBack: jest.fn(),
    getTopmostReportId: jest.fn(() => '23423423'),
    setNavigationActionToMicrotaskQueue: jest.fn(),
    removeScreenByKey: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    getReportRouteByID: jest.fn(),
    getActiveRouteWithoutParams: jest.fn(),
    getActiveRoute: jest.fn(),
    navigationRef: {
        getRootState: jest.fn(),
        isReady: jest.fn(() => false),
    },
}));

jest.mock('@react-navigation/native');

jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => jest.fn());
jest.mock('@libs/Navigation/helpers/isReportTopmostSplitNavigator', () => jest.fn());
jest.mock('@hooks/useCardFeedsForDisplay', () => jest.fn(() => ({defaultCardFeed: null, cardFeedsByPolicy: {}})));
jest.mock('@expensify/react-native-hybrid-app', () => ({
    __esModule: true,
    default: {
        isHybridApp: jest.fn(),
    },
}));

jest.mock('@libs/PolicyUtils', () => ({
    ...jest.requireActual<typeof PolicyUtils>('@libs/PolicyUtils'),
    // This factory runs while PolicyUtils is still loading inside an import cycle, so the barrel's `export *` helpers
    // aren't on it yet. Spread them from their own modules, which load fully.
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils/customUnits'),
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils/tax'),
    isPaidGroupPolicy: jest.fn().mockReturnValue(true),
    isPolicyOwner: jest.fn().mockImplementation((policy?: OnyxEntry<Policy>, currentUserAccountID?: number) => !!currentUserAccountID && policy?.ownerAccountID === currentUserAccountID),
}));

const CARLOS_EMAIL = 'cmartins@expensifail.com';
const CARLOS_ACCOUNT_ID = 1;
const RORY_EMAIL = 'rory@expensifail.com';
const RORY_ACCOUNT_ID = 3;
const VIT_EMAIL = 'vit@expensifail.com';
const VIT_ACCOUNT_ID = 4;

const TEST_INTRO_SELECTED: IntroSelected = {
    choice: CONST.ONBOARDING_CHOICES.SUBMIT,
    isInviteOnboardingComplete: false,
};

// These watchers live at module scope because no-multiple-api-calls counts API tokens in every enclosing function, and the
// describe below already has one. None replaces the method, so a committed write still applies its optimistic data to Onyx.

/** Watches API.write, which moving a tracked expense out of the self DM goes through. */
function watchWrite() {
    return jest.spyOn(API, 'write');
}

/** Watches API.writeWhenReady, which tracking an expense goes through. */
function watchWriteWhenReady() {
    return jest.spyOn(API, 'writeWhenReady');
}

/** Watches API.makeRequestWithSideEffects, so a plan is also shown not to send a request that answers with data. */
function watchSideEffectRequest() {
    return jest.spyOn(API, 'makeRequestWithSideEffects');
}

OnyxUpdateManager();

describe('actions/IOU/TrackExpense', () => {
    let mockFetch: MockFetch;
    let currencyListProvider: RenderAPI;

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        initOnyxDerivedValues();
        IntlStore.load(CONST.LOCALES.EN);
        return waitForBatchedUpdates();
    });

    beforeEach(async () => {
        jest.clearAllTimers();
        mockFetch = TestHelper.createGlobalFetchMock();
        global.fetch = mockFetch;
        await Onyx.clear();
        currencyListProvider = await initCurrencyListContext({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.SESSION]: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    [RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                },
            },
        });
    });

    afterEach(async () => {
        currencyListProvider.unmount();
        await mockFetch?.resume?.();
        await waitForBatchedUpdates();
        jest.clearAllMocks();
    });

    describe('trackExpense', () => {
        it('makes a hidden Self DM visible when tracking a distance expense optimistically', async () => {
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                type: CONST.REPORT.TYPE.CHAT,
                // createRandomReport randomizes isPinned/isOwnPolicyExpenseChat; either being true would force a hidden
                // report to display in the LHN (shouldOverrideHidden), so pin them down to keep this test deterministic.
                isPinned: false,
                isOwnPolicyExpenseChat: false,
                participants: {
                    [RORY_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN},
                },
            };
            const selfDMReportKey = `${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`;
            const distanceTransaction = createRandomDistanceRequestTransaction(1, true);
            const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];
            const hiddenReportsToDisplay = SidebarUtils.getReportsToDisplayInLHN({
                currentReportId: undefined,
                policies: {},
                reports: {[selfDMReportKey]: selfDMReport},
                isDefaultRoomsBetaEnabled: false,
                priorityMode: CONST.PRIORITY_MODE.DEFAULT,
                draftComments: {},
                transactionViolations: {},
                transactions: {},
                isOffline: false,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                reportNameValuePairs: {},
                reportAttributes: undefined,
                guideAccountIDs: [],
                conciergeReportID: undefined,
                session: undefined,
            });

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${distanceTransaction.transactionID}`, distanceTransaction);
            mockFetch?.pause?.();

            trackExpense({
                personalDetailsByLogins: {},
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                report: selfDMReport,
                isDraftPolicy: true,
                action: CONST.IOU.ACTION.CREATE,
                participantParams: {
                    payeeEmail: RORY_EMAIL,
                    payeeAccountID: RORY_ACCOUNT_ID,
                    participant: {accountID: RORY_ACCOUNT_ID},
                },
                transactionParams: {
                    amount: distanceTransaction.amount,
                    currency: distanceTransaction.currency,
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: distanceTransaction.merchant,
                    billable: false,
                    validWaypoints: getValidWaypoints(distanceTransaction.comment?.waypoints, true),
                    customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID,
                },
                existingTransaction: distanceTransaction,
                isASAPSubmitBetaEnabled: false,
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,
                quickAction: undefined,
                recentWaypoints,
                isSelfTourViewed: false,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                reportActionsList: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            const optimisticSelfDMReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`);
            if (!optimisticSelfDMReport) {
                throw new Error('Expected optimistic Self DM report to exist.');
            }

            const optimisticReportsToDisplay = SidebarUtils.getReportsToDisplayInLHN({
                currentReportId: 'different-report-id',
                policies: {},
                reports: {[selfDMReportKey]: optimisticSelfDMReport},
                isDefaultRoomsBetaEnabled: false,
                priorityMode: CONST.PRIORITY_MODE.DEFAULT,
                draftComments: {},
                transactionViolations: {},
                transactions: {},
                isOffline: false,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                reportNameValuePairs: {},
                reportAttributes: undefined,
                guideAccountIDs: [],
                conciergeReportID: undefined,
                session: undefined,
            });

            expect(hiddenReportsToDisplay).not.toHaveProperty(selfDMReportKey);
            expect(optimisticSelfDMReport?.participants?.[RORY_ACCOUNT_ID]?.notificationPreference).toBe(CONST.REPORT.NOTIFICATION_PREFERENCE.MUTE);
            expect(optimisticReportsToDisplay).toHaveProperty(selfDMReportKey);

            await mockFetch?.resume?.();
        });

        it('builds the tracked expense from the given draft when no existing transaction is given', async () => {
            // Given a Self DM and a distance draft, with no existing transaction
            const selfDMReport: Report = {...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM), type: CONST.REPORT.TYPE.CHAT};
            const existingTransactionDraft = {...createRandomDistanceRequestTransaction(1, true), transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID};
            mockFetch?.pause?.();

            // When the expense is tracked
            const plan = planTrackExpense({
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                report: selfDMReport,
                isDraftPolicy: true,
                action: CONST.IOU.ACTION.CREATE,
                participantParams: {
                    payeeEmail: RORY_EMAIL,
                    payeeAccountID: RORY_ACCOUNT_ID,
                    participant: {accountID: RORY_ACCOUNT_ID},
                },
                transactionParams: {
                    amount: existingTransactionDraft.amount,
                    currency: existingTransactionDraft.currency,
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: existingTransactionDraft.merchant,
                    billable: false,
                    validWaypoints: getValidWaypoints(existingTransactionDraft.comment?.waypoints, true),
                    customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID,
                },
                existingTransactionDraft,
                isASAPSubmitBetaEnabled: false,
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,
                quickAction: undefined,
                recentWaypoints: [],
                isSelfTourViewed: false,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                reportActionsList: undefined,
                rules: undefined,
                personalDetailsByLogins: {},
            });
            if (!plan) {
                throw new Error('Expected the expense to be planned');
            }
            commitTrackExpense(plan);
            await waitForBatchedUpdates();

            // Then the tracked expense is a distance request like the draft
            const trackedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${plan.transactionID}`);
            expect(trackedTransaction?.iouRequestType).toBe(existingTransactionDraft.iouRequestType);
            expect(trackedTransaction?.comment?.customUnit?.name).toBe(CONST.CUSTOM_UNITS.NAME_DISTANCE);

            await mockFetch?.resume?.();
        });

        it('category a distance expense of selfDM report', async () => {
            /*
             * This step simulates the following steps:
             *   - Go to self DM
             *   - Track a distance expense
             *   - Go to Troubleshoot > Clear cache and restart > Reset and refresh
             *   - Go to self DM
             *   - Click Categorize it (click Upgrade if there is no workspace)
             *   - Select category and submit the expense to the workspace
             */

            // Given a participant of the report
            const participant = {login: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID};

            // Given valid waypoints of the transaction
            const fakeWayPoints = {
                waypoint0: {
                    keyForList: '88 Kearny Street_1735023533854',
                    lat: 37.7886378,
                    lng: -122.4033442,
                    address: '88 Kearny Street, San Francisco, CA, USA',
                    name: '88 Kearny Street',
                },
                waypoint1: {
                    keyForList: 'Golden Gate Bridge Vista Point_1735023537514',
                    lat: 37.8077876,
                    lng: -122.4752007,
                    address: 'Golden Gate Bridge Vista Point, San Francisco, CA, USA',
                    name: 'Golden Gate Bridge Vista Point',
                },
            };

            // Given a selfDM report
            const selfDMReport = createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM);

            // Given a policyExpenseChat report
            const policyExpenseChat = createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);

            // Given policy categories and a policy
            const fakeCategories = createRandomPolicyCategories(3);
            const fakePolicy = createRandomPolicy(1);

            // Given a transaction with a distance request type and valid waypoints
            const fakeTransaction = {
                ...createRandomTransaction(1),
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {
                    ...createRandomTransaction(1).comment,
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    },
                    waypoints: fakeWayPoints,
                },
            };

            // When the transaction is saved to draft before being submitted
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${fakeTransaction.transactionID}`, fakeTransaction);
            mockFetch?.pause?.();

            const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

            // When the user submits the transaction to the selfDM report
            trackExpense({
                personalDetailsByLogins: {},
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                report: selfDMReport,
                isDraftPolicy: true,
                action: CONST.IOU.ACTION.CREATE,
                participantParams: {
                    payeeEmail: participant.login,
                    payeeAccountID: participant.accountID,
                    participant,
                },
                transactionParams: {
                    amount: fakeTransaction.amount,
                    currency: fakeTransaction.currency,
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: fakeTransaction.merchant,
                    billable: false,
                    validWaypoints: fakeWayPoints,
                    actionableWhisperReportActionID: fakeTransaction?.actionableWhisperReportActionID,
                    linkedTrackedExpenseReportAction: fakeTransaction?.linkedTrackedExpenseReportAction,
                    linkedTrackedExpenseReportID: fakeTransaction?.linkedTrackedExpenseReportID,
                    customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID,
                },
                isASAPSubmitBetaEnabled: false,
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,
                quickAction: undefined,
                recentWaypoints,
                isSelfTourViewed: false,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                reportActionsList: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();
            await mockFetch?.resume?.();

            // Given transaction after tracked expense
            const transaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.TRANSACTION,
                    callback: (transactions) => {
                        connection.unsubscribe();
                        const trackedExpenseTransaction = Object.values(transactions ?? {}).at(0);

                        // Then the transaction must remain a distance request
                        const isDistanceRequest = isDistanceRequestUtil(trackedExpenseTransaction);
                        expect(isDistanceRequest).toBe(true);
                        resolve(trackedExpenseTransaction);
                    },
                });
            });

            // Given all report actions of the selfDM report
            const allReportActions = await new Promise<OnyxCollection<ReportActions>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                    callback: (reportActions) => {
                        connection.unsubscribe();
                        resolve(reportActions);
                    },
                });
            });

            // Then the selfDM report should have an actionable track expense whisper action and an IOU action
            const selfDMReportActions = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`];
            expect(Object.values(selfDMReportActions ?? {}).length).toBe(2);

            // When the cache is cleared before categorizing the tracked expense
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction?.transactionID}`, {
                iouRequestType: null,
            });

            // When the transaction is saved to draft by selecting a category in the selfDM report
            const reportActionableTrackExpense = Object.values(selfDMReportActions ?? {}).find((reportAction) => isActionableTrackExpense(reportAction));
            createDraftTransactionAndNavigateToParticipantSelector({
                reportID: selfDMReport.reportID,
                reportActions: selfDMReportActions,
                actionName: CONST.IOU.ACTION.CATEGORIZE,
                reportActionID: reportActionableTrackExpense?.reportActionID,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                draftTransactionIDs: [],
                activePolicy: undefined,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                transaction,
                currentUserAccountID: RORY_ACCOUNT_ID,
                currentUserEmail: RORY_EMAIL,
                currentUserLocalCurrency: '',
                filteredPoliciesCount: 0,
                firstPolicy: undefined,
            });
            await waitForBatchedUpdates();

            // Then the transaction draft should be saved successfully
            let allTransactionsDraft: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
                callback: (val) => {
                    allTransactionsDraft = val;
                },
            });
            const transactionDraft = allTransactionsDraft?.[`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction?.transactionID}`];

            // When the user confirms the category for the tracked expense
            trackExpense({
                personalDetailsByLogins: {},
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                report: policyExpenseChat,
                isDraftPolicy: false,
                action: CONST.IOU.ACTION.CATEGORIZE,
                participantParams: {
                    payeeEmail: participant.login,
                    payeeAccountID: participant.accountID,
                    participant: {...participant, isPolicyExpenseChat: true},
                },
                policyParams: {
                    policy: fakePolicy,
                    policyCategories: fakeCategories,
                },
                transactionParams: {
                    amount: transactionDraft?.amount ?? fakeTransaction.amount,
                    currency: transactionDraft?.currency ?? fakeTransaction.currency,
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: transactionDraft?.merchant ?? fakeTransaction.merchant,
                    category: Object.keys(fakeCategories).at(0) ?? '',
                    validWaypoints: Object.keys(transactionDraft?.comment?.waypoints ?? {}).length ? getValidWaypoints(transactionDraft?.comment?.waypoints, true) : undefined,
                    actionableWhisperReportActionID: transactionDraft?.actionableWhisperReportActionID,
                    linkedTrackedExpenseReportAction: transactionDraft?.linkedTrackedExpenseReportAction,
                    linkedTrackedExpenseReportID: transactionDraft?.linkedTrackedExpenseReportID,
                    customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID,
                },
                optimisticTransactionID: 'optimistic-ignored-for-move-from-track',
                isASAPSubmitBetaEnabled: false,
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,
                quickAction: undefined,
                recentWaypoints,
                isSelfTourViewed: false,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                reportActionsList: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();
            await mockFetch?.resume?.();

            // Then the expense should be categorized successfully
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.TRANSACTION,
                    callback: (transactions) => {
                        connection.unsubscribe();
                        const categorizedTransaction = transactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction?.transactionID}`];

                        // Then the transaction must remain a distance request, ensuring that the optimistic data is correctly built and the transaction type remains accurate.
                        const isDistanceRequest = isDistanceRequestUtil(categorizedTransaction);
                        expect(isDistanceRequest).toBe(true);

                        // Move-from-track must keep the tracked transaction id, not the UI-provided optimisticTransactionID.
                        expect(transactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}optimistic-ignored-for-move-from-track`]).toBeUndefined();

                        // Then the transaction category must match the original category
                        expect(categorizedTransaction?.category).toBe(Object.keys(fakeCategories).at(0) ?? '');
                        resolve();
                    },
                });
            });

            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
                    callback: (quickAction) => {
                        connection.unsubscribe();
                        resolve();

                        // Then the quickAction.action should be set to REQUEST_DISTANCE
                        expect(quickAction?.action).toBe(CONST.QUICK_ACTIONS.REQUEST_DISTANCE);
                        // Then the quickAction.chatReportID should be set to the given policyExpenseChat reportID
                        expect(quickAction?.chatReportID).toBe(policyExpenseChat.reportID);
                    },
                });
            });
        });

        it('share with accountant', async () => {
            const accountant: Required<Accountant> = {login: VIT_EMAIL, accountID: VIT_ACCOUNT_ID};
            const policy: Policy = {...createRandomPolicy(1), id: 'ABC'};
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: '10',
                isPinned: false,
                isOwnPolicyExpenseChat: false,
            };
            const policyExpenseChat: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: '123',
                policyID: policy.id,
                type: CONST.REPORT.TYPE.CHAT,
                isOwnPolicyExpenseChat: true,
            };
            const transaction: Transaction = {...createRandomTransaction(1), transactionID: '555'};

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${policyExpenseChat.reportID}`, policyExpenseChat);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction.transactionID}`, transaction);

            const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

            // Create a tracked expense
            trackExpense({
                personalDetailsByLogins: {},
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                report: selfDMReport,
                isDraftPolicy: true,
                action: CONST.IOU.ACTION.CREATE,
                participantParams: {
                    payeeEmail: RORY_EMAIL,
                    payeeAccountID: RORY_ACCOUNT_ID,
                    participant: {accountID: RORY_ACCOUNT_ID},
                },
                transactionParams: {
                    amount: transaction.amount,
                    currency: transaction.currency,
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: transaction.merchant,
                    billable: false,
                },
                isASAPSubmitBetaEnabled: false,
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,
                quickAction: undefined,
                recentWaypoints,
                isSelfTourViewed: false,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                reportActionsList: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            const selfDMReportActionsOnyx = await new Promise<OnyxEntry<ReportActions>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });
            expect(Object.values(selfDMReportActionsOnyx ?? {}).length).toBe(2);

            const linkedTrackedExpenseReportAction = Object.values(selfDMReportActionsOnyx ?? {}).find((reportAction) => isMoneyRequestAction(reportAction));
            const reportActionableTrackExpense = Object.values(selfDMReportActionsOnyx ?? {}).find((reportAction) => isActionableTrackExpense(reportAction));

            mockFetch?.pause?.();

            // Share the tracked expense with an accountant
            trackExpense({
                personalDetailsByLogins: {},
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                report: policyExpenseChat,
                isDraftPolicy: false,
                action: CONST.IOU.ACTION.SHARE,
                participantParams: {
                    payeeEmail: RORY_EMAIL,
                    payeeAccountID: RORY_ACCOUNT_ID,
                    participant: {reportID: policyExpenseChat.reportID, isPolicyExpenseChat: true},
                },
                policyParams: {
                    policy,
                },
                transactionParams: {
                    amount: transaction.amount,
                    currency: transaction.currency,
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: transaction.merchant,
                    billable: false,
                    actionableWhisperReportActionID: reportActionableTrackExpense?.reportActionID,
                    linkedTrackedExpenseReportAction,
                    linkedTrackedExpenseReportID: selfDMReport.reportID,
                },
                accountantParams: {
                    accountant,
                    newAccountIDs: [],
                    newLogins: [],
                    formatPhoneNumber,
                },
                isASAPSubmitBetaEnabled: false,
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,
                quickAction: undefined,
                recentWaypoints,
                isSelfTourViewed: false,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                reportActionsList: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            const policyExpenseChatOnyx = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${policyExpenseChat.reportID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });
            const policyOnyx = await new Promise<OnyxEntry<Policy>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            await mockFetch?.resume?.();

            // Accountant should be invited to the expense report
            expect(policyExpenseChatOnyx?.participants?.[accountant.accountID]).toBeTruthy();

            // Accountant should be added to the workspace as an admin
            expect(policyOnyx?.employeeList?.[accountant.login].role).toBe(CONST.POLICY.ROLE.ADMIN);
        });

        it('share with accountant who is already a member', async () => {
            const accountant: Required<Accountant> = {login: VIT_EMAIL, accountID: VIT_ACCOUNT_ID};
            const policy: Policy = {...createRandomPolicy(1), id: 'ABC', employeeList: {[accountant.login]: {email: accountant.login, role: CONST.POLICY.ROLE.USER}}};
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: '10',
                isPinned: false,
                isOwnPolicyExpenseChat: false,
            };
            const policyExpenseChat: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: '123',
                policyID: policy.id,
                type: CONST.REPORT.TYPE.CHAT,
                isOwnPolicyExpenseChat: true,
                participants: {[accountant.accountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}},
            };
            const transaction: Transaction = {...createRandomTransaction(1), transactionID: '555'};

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${policyExpenseChat.reportID}`, policyExpenseChat);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction.transactionID}`, transaction);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[accountant.accountID]: accountant});

            const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

            // Create a tracked expense
            trackExpense({
                personalDetailsByLogins: {},
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                report: selfDMReport,
                isDraftPolicy: true,
                action: CONST.IOU.ACTION.CREATE,
                participantParams: {
                    payeeEmail: RORY_EMAIL,
                    payeeAccountID: RORY_ACCOUNT_ID,
                    participant: {accountID: RORY_ACCOUNT_ID},
                },
                transactionParams: {
                    amount: transaction.amount,
                    currency: transaction.currency,
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: transaction.merchant,
                    billable: false,
                },
                isASAPSubmitBetaEnabled: false,
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,
                quickAction: undefined,
                recentWaypoints,
                isSelfTourViewed: false,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                reportActionsList: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            const selfDMReportActionsOnyx = await new Promise<OnyxEntry<ReportActions>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });
            expect(Object.values(selfDMReportActionsOnyx ?? {}).length).toBe(2);

            const linkedTrackedExpenseReportAction = Object.values(selfDMReportActionsOnyx ?? {}).find((reportAction) => isMoneyRequestAction(reportAction));
            const reportActionableTrackExpense = Object.values(selfDMReportActionsOnyx ?? {}).find((reportAction) => isActionableTrackExpense(reportAction));

            mockFetch?.pause?.();

            // Share the tracked expense with an accountant
            trackExpense({
                personalDetailsByLogins: {},
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                report: policyExpenseChat,
                isDraftPolicy: false,
                action: CONST.IOU.ACTION.SHARE,
                participantParams: {
                    payeeEmail: RORY_EMAIL,
                    payeeAccountID: RORY_ACCOUNT_ID,
                    participant: {reportID: policyExpenseChat.reportID, isPolicyExpenseChat: true},
                },
                policyParams: {
                    policy,
                },
                transactionParams: {
                    amount: transaction.amount,
                    currency: transaction.currency,
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: transaction.merchant,
                    billable: false,
                    actionableWhisperReportActionID: reportActionableTrackExpense?.reportActionID,
                    linkedTrackedExpenseReportAction,
                    linkedTrackedExpenseReportID: selfDMReport.reportID,
                },
                accountantParams: {
                    accountant,
                    newAccountIDs: [],
                    newLogins: [],
                    formatPhoneNumber,
                },
                isASAPSubmitBetaEnabled: false,
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,
                quickAction: undefined,
                recentWaypoints,
                isSelfTourViewed: false,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                reportActionsList: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            const policyExpenseChatOnyx = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${policyExpenseChat.reportID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });
            const policyOnyx = await new Promise<OnyxEntry<Policy>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            await mockFetch?.resume?.();

            // Accountant should be still a participant in the expense report
            expect(policyExpenseChatOnyx?.participants?.[accountant.accountID]).toBeTruthy();

            // Accountant role should change to admin
            expect(policyOnyx?.employeeList?.[accountant.login].role).toBe(CONST.POLICY.ROLE.ADMIN);
        });

        it('share with accountant who is already an admin does not update their role or re-add them', async () => {
            const accountant: Required<Accountant> = {login: VIT_EMAIL, accountID: VIT_ACCOUNT_ID};
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: 'ABC',
                employeeList: {[accountant.login]: {email: accountant.login, role: CONST.POLICY.ROLE.ADMIN}},
            };
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: '10',
                isPinned: false,
                isOwnPolicyExpenseChat: false,
            };
            const policyExpenseChat: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: '123',
                policyID: policy.id,
                type: CONST.REPORT.TYPE.CHAT,
                isOwnPolicyExpenseChat: true,
                participants: {[accountant.accountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}},
            };
            const transaction: Transaction = {...createRandomTransaction(1), transactionID: '555'};

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${policyExpenseChat.reportID}`, policyExpenseChat);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction.transactionID}`, transaction);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[accountant.accountID]: accountant});

            const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

            trackExpense({
                personalDetailsByLogins: {},
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                report: selfDMReport,
                isDraftPolicy: true,
                action: CONST.IOU.ACTION.CREATE,
                participantParams: {
                    payeeEmail: RORY_EMAIL,
                    payeeAccountID: RORY_ACCOUNT_ID,
                    participant: {accountID: RORY_ACCOUNT_ID},
                },
                transactionParams: {
                    amount: transaction.amount,
                    currency: transaction.currency,
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: transaction.merchant,
                    billable: false,
                },
                isASAPSubmitBetaEnabled: false,
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,
                quickAction: undefined,
                recentWaypoints,
                draftTransactionIDs: [transaction.transactionID],
                isSelfTourViewed: false,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                reportActionsList: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            const selfDMReportActionsOnyx = await new Promise<OnyxEntry<ReportActions>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            const linkedTrackedExpenseReportAction = Object.values(selfDMReportActionsOnyx ?? {}).find((reportAction) => isMoneyRequestAction(reportAction));
            const reportActionableTrackExpense = Object.values(selfDMReportActionsOnyx ?? {}).find((reportAction) => isActionableTrackExpense(reportAction));

            mockFetch?.pause?.();

            trackExpense({
                personalDetailsByLogins: {},
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                report: policyExpenseChat,
                isDraftPolicy: false,
                action: CONST.IOU.ACTION.SHARE,
                participantParams: {
                    payeeEmail: RORY_EMAIL,
                    payeeAccountID: RORY_ACCOUNT_ID,
                    participant: {reportID: policyExpenseChat.reportID, isPolicyExpenseChat: true},
                },
                policyParams: {
                    policy,
                },
                transactionParams: {
                    amount: transaction.amount,
                    currency: transaction.currency,
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: transaction.merchant,
                    billable: false,
                    actionableWhisperReportActionID: reportActionableTrackExpense?.reportActionID,
                    linkedTrackedExpenseReportAction,
                    linkedTrackedExpenseReportID: selfDMReport.reportID,
                },
                accountantParams: {
                    accountant,
                    newAccountIDs: [],
                    newLogins: [],
                    formatPhoneNumber,
                },
                isASAPSubmitBetaEnabled: false,
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,

                quickAction: undefined,
                recentWaypoints,
                draftTransactionIDs: [],
                isSelfTourViewed: false,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                reportActionsList: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            const policyOnyx = await new Promise<OnyxEntry<Policy>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });
            await mockFetch?.resume?.();

            // Accountant is already an admin so the role should stay ADMIN
            expect(policyOnyx?.employeeList?.[accountant.login].role).toBe(CONST.POLICY.ROLE.ADMIN);
            // And the share command should still have fired
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.SHARE_TRACKED_EXPENSE, 1);
        });

        it('share with accountant on a policy with existing members creates the optimistic announce chat', async () => {
            const existingMemberA = 'member-a@expensifail.com';
            const existingMemberAID = 100;
            const existingMemberB = 'member-b@expensifail.com';
            const existingMemberBID = 101;
            const accountant: Required<Accountant> = {login: VIT_EMAIL, accountID: VIT_ACCOUNT_ID};
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: 'ABC',
                employeeList: {
                    [existingMemberA]: {email: existingMemberA, role: CONST.POLICY.ROLE.USER},
                    [existingMemberB]: {email: existingMemberB, role: CONST.POLICY.ROLE.USER},
                },
            };
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: '10',
            };
            const policyExpenseChat: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: '123',
                policyID: policy.id,
                type: CONST.REPORT.TYPE.CHAT,
                isOwnPolicyExpenseChat: true,
            };
            const transaction: Transaction = {...createRandomTransaction(1), transactionID: '555'};

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${policyExpenseChat.reportID}`, policyExpenseChat);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction.transactionID}`, transaction);

            const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

            trackExpense({
                personalDetailsByLogins: {},
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                report: selfDMReport,
                isDraftPolicy: true,
                action: CONST.IOU.ACTION.CREATE,
                participantParams: {
                    payeeEmail: RORY_EMAIL,
                    payeeAccountID: RORY_ACCOUNT_ID,
                    participant: {accountID: RORY_ACCOUNT_ID},
                },
                transactionParams: {
                    amount: transaction.amount,
                    currency: transaction.currency,
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: transaction.merchant,
                    billable: false,
                },
                isASAPSubmitBetaEnabled: false,
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,

                quickAction: undefined,
                recentWaypoints,
                draftTransactionIDs: [transaction.transactionID],
                isSelfTourViewed: false,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                reportActionsList: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            const selfDMReportActionsOnyx = await new Promise<OnyxEntry<ReportActions>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            const linkedTrackedExpenseReportAction = Object.values(selfDMReportActionsOnyx ?? {}).find((reportAction) => isMoneyRequestAction(reportAction));
            const reportActionableTrackExpense = Object.values(selfDMReportActionsOnyx ?? {}).find((reportAction) => isActionableTrackExpense(reportAction));

            mockFetch?.pause?.();

            trackExpense({
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                report: policyExpenseChat,
                isDraftPolicy: false,
                action: CONST.IOU.ACTION.SHARE,
                participantParams: {
                    payeeEmail: RORY_EMAIL,
                    payeeAccountID: RORY_ACCOUNT_ID,
                    participant: {reportID: policyExpenseChat.reportID, isPolicyExpenseChat: true},
                },
                policyParams: {
                    policy,
                },
                transactionParams: {
                    amount: transaction.amount,
                    currency: transaction.currency,
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: transaction.merchant,
                    billable: false,
                    actionableWhisperReportActionID: reportActionableTrackExpense?.reportActionID,
                    linkedTrackedExpenseReportAction,
                    linkedTrackedExpenseReportID: selfDMReport.reportID,
                },
                accountantParams: {
                    accountant,
                    newAccountIDs: [],
                    newLogins: [],
                    formatPhoneNumber,
                },
                isASAPSubmitBetaEnabled: false,
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,

                quickAction: undefined,
                recentWaypoints,
                draftTransactionIDs: [],
                isSelfTourViewed: false,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                reportActionsList: undefined,
                rules: undefined,
                personalDetailsByLogins: {
                    [existingMemberA]: {accountID: existingMemberAID, login: existingMemberA},
                    [existingMemberB]: {accountID: existingMemberBID, login: existingMemberB},
                },
            });
            await waitForBatchedUpdates();

            const allReports = await new Promise<OnyxCollection<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT,
                    callback: (reports) => {
                        connection.unsubscribe();
                        resolve(reports);
                    },
                });
            });

            await mockFetch?.resume?.();

            // With 2 existing policy members + the new accountant there are 3 participants, so the #announce room should be created for this policy
            const announceChat = Object.values(allReports ?? {}).find((report) => report?.policyID === policy.id && report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_ANNOUNCE);
            expect(announceChat).toBeTruthy();
            expect(announceChat?.writeCapability).toBe(CONST.REPORT.WRITE_CAPABILITIES.ADMINS);
        });

        it('share with accountant not archived existing expense report via the explicit reportActionsList param (not the deprecated onyx fallback)', async () => {
            // Given a policy without the accountant + an existing (orphaned) archived expense chat for the accountant + an archived nested expense report.
            // The REPORT_PREVIEW action that links the chat to the expense report is supplied via the explicit reportActionsList,
            // not seeded into ONYXKEYS.COLLECTION.REPORT_ACTIONS. Proves the explicit param wins over the deprecatedAllReportActions Onyx fallback.
            const accountant: Required<Accountant> = {login: VIT_EMAIL, accountID: VIT_ACCOUNT_ID};
            const policy: Policy = {...createRandomPolicy(1), id: 'ABC', employeeList: {}};
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: '10',
            };
            const ownPolicyExpenseChat: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: '123',
                policyID: policy.id,
                type: CONST.REPORT.TYPE.CHAT,
                isOwnPolicyExpenseChat: true,
            };
            // Orphaned policy expense chat for the accountant: the accountant was removed from the workspace but the chat still exists.
            const accountantExpenseChatID = '777';
            const accountantExpenseChat: Report = {
                ...createRandomReport(2, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: accountantExpenseChatID,
                policyID: policy.id,
                ownerAccountID: accountant.accountID,
                type: CONST.REPORT.TYPE.CHAT,
            };
            const archivedExpenseReportID = '888';
            const transaction: Transaction = {...createRandomTransaction(1), transactionID: '555'};

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${ownPolicyExpenseChat.reportID}`, ownPolicyExpenseChat);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${accountantExpenseChat.reportID}`, accountantExpenseChat);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${accountantExpenseChatID}`, {private_isArchived: DateUtils.getDBTime()});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${archivedExpenseReportID}`, {private_isArchived: DateUtils.getDBTime()});
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction.transactionID}`, transaction);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[accountant.accountID]: accountant});

            // Build the REPORT_PREVIEW action OUTSIDE Onyx and pass it explicitly.
            // If the implementation falls back to deprecatedAllReportActions (Onyx) instead of using this explicit param,
            // the unarchive failure-data entry will not be generated and the assertion below will fail.
            const reportPreviewAction = createMock<ReportAction>({
                reportActionID: 'preview-1',
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                childReportID: archivedExpenseReportID,
                created: DateUtils.getDBTime(),
                message: [],
            });
            const explicitReportActionsList = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${accountantExpenseChatID}`]: {
                    [reportPreviewAction.reportActionID]: reportPreviewAction,
                },
            };

            const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

            // Create the tracked expense first
            trackExpense({
                personalDetailsByLogins: {},
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                report: selfDMReport,
                isDraftPolicy: true,
                action: CONST.IOU.ACTION.CREATE,
                participantParams: {
                    payeeEmail: RORY_EMAIL,
                    payeeAccountID: RORY_ACCOUNT_ID,
                    participant: {accountID: RORY_ACCOUNT_ID},
                },
                transactionParams: {
                    amount: transaction.amount,
                    currency: transaction.currency,
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: transaction.merchant,
                    billable: false,
                },
                isASAPSubmitBetaEnabled: false,
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,
                quickAction: undefined,
                recentWaypoints,
                draftTransactionIDs: [transaction.transactionID],
                isSelfTourViewed: false,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                reportActionsList: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            const selfDMReportActionsOnyx = await new Promise<OnyxEntry<ReportActions>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            const linkedTrackedExpenseReportAction = Object.values(selfDMReportActionsOnyx ?? {}).find((reportAction) => isMoneyRequestAction(reportAction));
            const reportActionableTrackExpense = Object.values(selfDMReportActionsOnyx ?? {}).find((reportAction) => isActionableTrackExpense(reportAction));

            mockFetch?.pause?.();

            // When sharing the tracked expense with the accountant, passing the explicit reportActionsList
            trackExpense({
                personalDetailsByLogins: {},
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                report: ownPolicyExpenseChat,
                isDraftPolicy: false,
                action: CONST.IOU.ACTION.SHARE,
                participantParams: {
                    payeeEmail: RORY_EMAIL,
                    payeeAccountID: RORY_ACCOUNT_ID,
                    participant: {reportID: ownPolicyExpenseChat.reportID, isPolicyExpenseChat: true},
                },
                policyParams: {
                    policy,
                },
                transactionParams: {
                    amount: transaction.amount,
                    currency: transaction.currency,
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: transaction.merchant,
                    billable: false,
                    actionableWhisperReportActionID: reportActionableTrackExpense?.reportActionID,
                    linkedTrackedExpenseReportAction,
                    linkedTrackedExpenseReportID: selfDMReport.reportID,
                },
                accountantParams: {
                    accountant,
                    newAccountIDs: [],
                    newLogins: [],
                    formatPhoneNumber,
                },
                reportActionsList: explicitReportActionsList,
                rules: undefined,
                isASAPSubmitBetaEnabled: false,
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,
                quickAction: undefined,
                recentWaypoints,
                draftTransactionIDs: [],
                isSelfTourViewed: false,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            // Then the orphaned accountant expense chat AND the nested expense report should both be optimistically not archived
            const accountantChatNvpAfter = await new Promise<OnyxEntry<{private_isArchived?: string | null}>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${accountantExpenseChatID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });
            const expenseReportNvpAfter = await new Promise<OnyxEntry<{private_isArchived?: string | null}>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${archivedExpenseReportID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            await mockFetch?.resume?.();

            expect(accountantChatNvpAfter?.private_isArchived).toBeFalsy();
            expect(expenseReportNvpAfter?.private_isArchived).toBeFalsy();
        });

        /**
         * Creates default trackExpense parameters - only override what's needed for each test
         */
        function getDefaultTrackExpenseParams(
            report: Report | undefined,
            transactionOverrides: Partial<Parameters<typeof trackExpense>[0]['transactionParams']> = {},
        ): Parameters<typeof trackExpense>[0] {
            return {
                personalDetailsByLogins: {},
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                report,
                isDraftPolicy: false,
                action: CONST.IOU.ACTION.CREATE,
                participantParams: {
                    payeeEmail: RORY_EMAIL,
                    payeeAccountID: RORY_ACCOUNT_ID,
                    participant: {accountID: RORY_ACCOUNT_ID},
                },
                transactionParams: {
                    amount: 10000,
                    currency: 'USD',
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: 'Test Merchant',
                    billable: false,
                    ...transactionOverrides,
                },
                isASAPSubmitBetaEnabled: false,
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,
                quickAction: undefined,
                recentWaypoints: [],
                isSelfTourViewed: false,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                reportActionsList: undefined,
                rules: undefined,
            };
        }

        it('should post onboarding tasks to the threaded conciergeChat instead of the deprecated CONCIERGE_REPORT_ID fallback when tracking to a draft workspace', async () => {
            mockFetch?.pause?.();
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, 'deprecated-fallback-track');

            // And a draft workspace expense chat (getTrackExpenseInformation only creates the workspace for draft reports)
            const draftPolicy = createRandomPolicy(7);
            const draftExpenseChat: Report = {
                ...createRandomReport(7, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: 'draft-expense-chat-1',
                policyID: draftPolicy.id,
                type: CONST.REPORT.TYPE.CHAT,
                isOwnPolicyExpenseChat: true,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${draftExpenseChat.reportID}`, draftExpenseChat);
            await waitForBatchedUpdates();

            const threadedConciergeChat: Report = {
                ...createRandomReport(8, undefined),
                reportID: 'threaded-concierge-track',
            };

            // When tracking an expense to the draft workspace with an explicitly threaded conciergeChat
            trackExpense({
                ...getDefaultTrackExpenseParams(draftExpenseChat),
                isDraftPolicy: true,
                isDraftChatReport: true,
                policyParams: {policy: draftPolicy},
                // introSelected with no choice yet — the only state in which buildPolicyData adds onboarding tasks
                introSelected: {},
                conciergeChat: threadedConciergeChat,
            });
            await waitForBatchedUpdates();

            // Then the onboarding task actions are written optimistically to the threaded report, never the fallback report
            const threadedReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadedConciergeChat.reportID}`);
            expect(Object.keys(threadedReportActions ?? {}).length).toBeGreaterThan(0);

            const fallbackReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}deprecated-fallback-track`);
            expect(fallbackReportActions).toBeUndefined();
        });

        it('sends the unit the odometer readings were entered in, so the backend can convert them to the rate unit', async () => {
            // Given a selfDM report and an odometer expense whose readings were entered in km
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-odometer-unit',
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);

            // When the expense is tracked
            trackExpense({
                ...getDefaultTrackExpenseParams(selfDMReport, {
                    amount: 1500,
                    distance: 2.49,
                    odometerStart: 2,
                    odometerEnd: 6,
                    odometerUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
                }),
                existingTransaction: {
                    transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
                    reportID: selfDMReport.reportID,
                    amount: 1500,
                    currency: 'USD',
                    created: '',
                    merchant: '',
                    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER,
                    comment: {type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT, customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE}},
                },
            });
            await waitForBatchedUpdates();

            // Then the TrackExpense request carries the readings' unit alongside the readings
            const requestBody = TestHelper.getFetchMockCalls(WRITE_COMMANDS.TRACK_EXPENSE).at(0)?.[1]?.body;
            const requestParams = requestBody instanceof FormData ? Object.fromEntries(requestBody) : {};
            expect(requestParams).toEqual(expect.objectContaining({odometerStart: '2', odometerEnd: '6', odometerUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS}));
        });

        it('should create optimistic transaction with correct amount and currency', async () => {
            // Given a selfDM report and transaction data
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-unit-1',
            };
            const testAmount = 15000; // $150.00
            const testCurrency = 'USD';
            const testMerchant = 'Unit Test Merchant';

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);

            // When trackExpense is called with specific amount and currency
            trackExpense(getDefaultTrackExpenseParams(selfDMReport, {amount: testAmount, currency: testCurrency, merchant: testMerchant}));
            await waitForBatchedUpdates();

            // Then transaction should be created with correct values
            let transactions: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (val) => {
                    transactions = val;
                },
            });

            const createdTransaction = Object.values(transactions ?? {}).at(0);
            expect(createdTransaction).toBeTruthy();
            // Amount is stored as negative for track expenses
            expect(Math.abs(createdTransaction?.amount ?? 0)).toBe(testAmount);
            expect(createdTransaction?.currency).toBe(testCurrency);
            expect(createdTransaction?.merchant).toBe(testMerchant);
        });

        it('should use the passed currentUserPersonalDetails in the optimistic search snapshot instead of the Onyx personal details', async () => {
            // Given a self-DM and Onyx personal details that differ from the details the caller passes in
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-current-user-details',
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL, displayName: 'Onyx Display Name', avatar: 'https://example.com/onyx-avatar.png'},
            });
            await waitForBatchedUpdates();

            const passedPersonalDetails = {
                accountID: RORY_ACCOUNT_ID,
                login: RORY_EMAIL,
                displayName: 'Passed Display Name',
                avatar: 'https://example.com/passed-avatar.png',
            };

            // When tracking an expense while passing the current user's details explicitly
            trackExpense({
                ...getDefaultTrackExpenseParams(selfDMReport),
                currentUserPersonalDetails: passedPersonalDetails,
            });
            await waitForBatchedUpdates();

            // Then the default Spend > Expenses optimistic snapshot uses the passed details, not the ones from Onyx.
            // getSearchOnyxUpdate silently falls back to the Onyx subscription, so without this assertion a dropped
            // pass-through would only show up as stale avatars/names in search results.
            const searchHash = buildSearchQueryJSON(buildCannedSearchQuery())?.hash;
            const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${searchHash}`);
            const optimisticPersonalDetails = snapshot?.data?.[ONYXKEYS.PERSONAL_DETAILS_LIST]?.[RORY_ACCOUNT_ID];
            expect(optimisticPersonalDetails?.displayName).toBe(passedPersonalDetails.displayName);
            expect(optimisticPersonalDetails?.avatar).toBe(passedPersonalDetails.avatar);
        });

        it('should create actionable track expense whisper for selfDM reports', async () => {
            // Given a selfDM report
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-unit-2',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);

            // When trackExpense is called on selfDM
            trackExpense(getDefaultTrackExpenseParams(selfDMReport, {amount: 5000}));
            await waitForBatchedUpdates();

            // Then an actionable track expense whisper should be created
            const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`);

            const actionableWhisper = Object.values(reportActions ?? {}).find((action) => isActionableTrackExpense(action));
            expect(actionableWhisper).toBeTruthy();
        });

        it('reuses the failed IOU action and thread on a receipt retry, and clears the thread creation error', async () => {
            // Given a self-DM and the thread a failed track left behind, still carrying its creation error
            mockFetch?.pause?.();
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-retry',
            };
            const failedIOUActionID = '1111111111111111';
            const failedThreadReportID = '2222222222222222';
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${failedThreadReportID}`, {
                reportID: failedThreadReportID,
                parentReportID: selfDMReport.reportID,
                parentReportActionID: failedIOUActionID,
                errorFields: {createChat: {error: 'report.genericCreateReportFailureMessage'}},
            });

            // When the receipt retry calls trackExpense with the failed attempt's IDs
            trackExpense({
                ...getDefaultTrackExpenseParams(selfDMReport, {amount: 1200}),
                optimisticTransactionID: '3333333333333333',
                currentReportActionID: failedIOUActionID,
                existingTransactionThreadReportID: failedThreadReportID,
                isRetry: true,
            });
            await waitForBatchedUpdates();

            // Then the self-DM holds one IOU action under the failed ID, linked to the same thread, so no second expense or thread appears
            const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`);
            const iouActions = Object.values(reportActions ?? {}).filter((action) => isMoneyRequestAction(action));
            expect(iouActions).toHaveLength(1);
            expect(iouActions.at(0)?.reportActionID).toBe(failedIOUActionID);
            expect(iouActions.at(0)?.childReportID).toBe(failedThreadReportID);

            // And the thread no longer shows the creation error from the failed attempt
            const threadReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${failedThreadReportID}`);
            expect(threadReport?.errorFields?.createChat).toBeFalsy();
        });

        it('rebuilds the failed thread CREATED action on a receipt retry, so the success clears its pending state and errors', async () => {
            // Given a self-DM, and the thread and CREATED action a failed track left behind, still pending and carrying an error
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-retry-created',
            };
            const failedIOUActionID = '4444444444444444';
            const failedThreadReportID = '5555555555555555';
            const failedThreadCreatedActionID = '6666666666666666';
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${failedThreadReportID}`, {
                reportID: failedThreadReportID,
                parentReportID: selfDMReport.reportID,
                parentReportActionID: failedIOUActionID,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${failedThreadReportID}`, {
                [failedThreadCreatedActionID]: {
                    reportActionID: failedThreadCreatedActionID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                    created: '2026-10-01 00:00:00.000',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    errors: {genericCreateFailure: 'iou.error.genericCreateFailureMessage'},
                } as ReportAction,
            });

            // When the receipt retry calls trackExpense with the failed attempt's IDs, and the request succeeds
            trackExpense({
                ...getDefaultTrackExpenseParams(selfDMReport, {amount: 1200}),
                optimisticTransactionID: '7777777777777777',
                currentReportActionID: failedIOUActionID,
                existingTransactionThreadReportID: failedThreadReportID,
                existingTransactionThreadCreatedReportActionID: failedThreadCreatedActionID,
                isRetry: true,
            });
            await waitForBatchedUpdates();

            // Then the backend gets the same CREATED action ID, so it doesn't add a second one to the thread
            const requestBody = TestHelper.getFetchMockCalls(WRITE_COMMANDS.TRACK_EXPENSE).at(0)?.[1]?.body;
            const requestParams = requestBody instanceof FormData ? Object.fromEntries(requestBody) : {};
            expect(requestParams).toEqual(expect.objectContaining({createdReportActionIDForThread: failedThreadCreatedActionID}));

            // And the failed CREATED action loses its pending state and error, so the expense no longer looks unsaved
            const threadReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${failedThreadReportID}`);
            expect(threadReportActions?.[failedThreadCreatedActionID]?.pendingAction).toBeFalsy();
            expect(threadReportActions?.[failedThreadCreatedActionID]?.errors).toBeFalsy();
        });

        it('keeps one whisper after a receipt retry, because the retry reuses the whisper ID the failure saved', async () => {
            // Given a scan tracked in the self-DM whose request fails, which deletes the whisper locally
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-retry-whisper',
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
            const scanParams = {
                ...getDefaultTrackExpenseParams(selfDMReport, {amount: 0, merchant: '', receipt: {source: 'file:///receipt.jpg', state: CONST.IOU.RECEIPT_STATE.SCAN_READY}}),
                existingTransaction: createMock<Transaction>({iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN}),
                optimisticTransactionID: '8888888888888888',
            };
            mockFetch?.fail?.();
            trackExpense(scanParams);
            await waitForBatchedUpdates();

            const failedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}8888888888888888`);
            const receiptError = Object.values(failedTransaction?.errors ?? {}).find((error) => isReceiptError(error));
            const storedRetryParams: unknown = isReceiptError(receiptError) && typeof receiptError.retryParams === 'string' ? JSON.parse(receiptError.retryParams) : undefined;
            const failedWhisperID =
                !!storedRetryParams &&
                typeof storedRetryParams === 'object' &&
                'actionableWhisperReportActionID' in storedRetryParams &&
                typeof storedRetryParams.actionableWhisperReportActionID === 'string'
                    ? storedRetryParams.actionableWhisperReportActionID
                    : undefined;
            const selfDMActionsAfterFailure = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`);
            const failedIOUAction = Object.values(selfDMActionsAfterFailure ?? {}).find((action) => isMoneyRequestAction(action));
            expect(failedWhisperID).toBeTruthy();
            if (!failedWhisperID) {
                throw new Error('The failure did not save the whisper ID with the receipt error');
            }

            // And the server, which already handled the first request, sends its copy of that whisper back
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`, {
                [failedWhisperID]: createMock<ReportAction>({
                    reportActionID: failedWhisperID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_TRACK_EXPENSE_WHISPER,
                    created: '2026-10-01 00:00:00.000',
                    originalMessage: {transactionID: '8888888888888888'},
                }),
            });

            // When the receipt retry calls trackExpense with the failed attempt's IDs, and the request succeeds
            mockFetch?.succeed?.();
            trackExpense({
                ...scanParams,
                currentReportActionID: failedIOUAction?.reportActionID,
                existingTransactionThreadReportID: failedIOUAction?.childReportID,
                existingActionableWhisperReportActionID: failedWhisperID,
                isRetry: true,
            });
            await waitForBatchedUpdates();

            // Then the self-DM shows one whisper, under the original ID, instead of a second set next to the server's copy
            const selfDMActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`);
            const whispers = Object.values(selfDMActions ?? {}).filter((action) => isActionableTrackExpense(action));
            expect(whispers).toHaveLength(1);
            expect(whispers.at(0)?.reportActionID).toBe(failedWhisperID);
        });

        it('should set correct tax fields when tax parameters are provided', async () => {
            // Given a selfDM report and transaction with tax
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-unit-3',
            };
            const testTaxCode = 'TAX_CODE_1';
            const testTaxAmount = 500; // $5.00 tax

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);

            // When trackExpense is called with tax parameters
            trackExpense(getDefaultTrackExpenseParams(selfDMReport, {merchant: 'Tax Test Merchant', taxCode: testTaxCode, taxAmount: testTaxAmount}));
            await waitForBatchedUpdates();

            // Then transaction should have correct tax fields
            let transactions: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (val) => {
                    transactions = val;
                },
            });

            const createdTransaction = Object.values(transactions ?? {}).at(0);
            expect(createdTransaction?.taxCode).toBe(testTaxCode);
            expect(createdTransaction?.taxAmount).toBe(-testTaxAmount);
        });

        it('should set billable and reimbursable flags correctly', async () => {
            // Given a selfDM report
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-unit-4',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);

            // When trackExpense is called with billable=true and reimbursable=true
            trackExpense(getDefaultTrackExpenseParams(selfDMReport, {amount: 7500, merchant: 'Billable Test', billable: true, reimbursable: true}));
            await waitForBatchedUpdates();

            // Then transaction should have correct billable and reimbursable flags
            let transactions: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (val) => {
                    transactions = val;
                },
            });

            const createdTransaction = Object.values(transactions ?? {}).at(0);
            expect(createdTransaction?.billable).toBe(true);
            expect(createdTransaction?.reimbursable).toBe(true);
        });

        it('should complete full track expense flow: create -> categorize -> submit to workspace', async () => {
            // Given a selfDM report, policy, and expense chat
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-func-1',
            };
            const policy = createRandomPolicy(1);
            const policyExpenseChat: Report = {
                ...createRandomReport(2, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: 'expense-chat-func-1',
                policyID: policy.id,
                type: CONST.REPORT.TYPE.CHAT,
                isOwnPolicyExpenseChat: true,
            };
            const policyCategories = createRandomPolicyCategories(3);
            const selectedCategory = Object.keys(policyCategories).at(0) ?? '';

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${policyExpenseChat.reportID}`, policyExpenseChat);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When trackExpense is called to create a tracked expense in selfDM
            trackExpense(getDefaultTrackExpenseParams(selfDMReport, {amount: 25000, merchant: 'Functional Test Restaurant'}));
            await waitForBatchedUpdates();

            // Then the initial expense should be created with report actions
            const selfDMReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`);

            expect(Object.values(selfDMReportActions ?? {}).length).toBe(2);
            const moneyRequestAction = Object.values(selfDMReportActions ?? {}).find((action) => isMoneyRequestAction(action));
            const actionableWhisper = Object.values(selfDMReportActions ?? {}).find((action) => isActionableTrackExpense(action));
            expect(moneyRequestAction).toBeTruthy();
            expect(actionableWhisper).toBeTruthy();

            let transactions: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (val) => {
                    transactions = val;
                },
            });
            const createdTransaction = Object.values(transactions ?? {}).at(0);
            expect(createdTransaction).toBeTruthy();

            // When a draft is created for categorization
            createDraftTransactionAndNavigateToParticipantSelector({
                reportID: selfDMReport.reportID,
                reportActions: selfDMReportActions,
                actionName: CONST.IOU.ACTION.CATEGORIZE,
                reportActionID: actionableWhisper?.reportActionID,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                draftTransactionIDs: [],
                activePolicy: undefined,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                transaction: createdTransaction,
                currentUserAccountID: RORY_ACCOUNT_ID,
                currentUserEmail: RORY_EMAIL,
                currentUserLocalCurrency: '',
                filteredPoliciesCount: 1,
                firstPolicy: policy,
            });
            await waitForBatchedUpdates();

            // Then the draft should be created
            let transactionDrafts: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
                callback: (val) => {
                    transactionDrafts = val;
                },
            });
            const draftTransaction = transactionDrafts?.[`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${createdTransaction?.transactionID}`];
            expect(draftTransaction).toBeTruthy();

            // When the expense is categorized and submitted to workspace
            trackExpense({
                personalDetailsByLogins: {},
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                report: policyExpenseChat,
                isDraftPolicy: false,
                action: CONST.IOU.ACTION.CATEGORIZE,
                participantParams: {
                    payeeEmail: RORY_EMAIL,
                    payeeAccountID: RORY_ACCOUNT_ID,
                    participant: {reportID: policyExpenseChat.reportID, isPolicyExpenseChat: true},
                },
                policyParams: {
                    policy,
                    policyCategories,
                },
                transactionParams: {
                    amount: draftTransaction?.amount ?? 25000,
                    currency: draftTransaction?.currency ?? 'USD',
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: draftTransaction?.merchant ?? 'Functional Test Restaurant',
                    category: selectedCategory,
                    actionableWhisperReportActionID: draftTransaction?.actionableWhisperReportActionID,
                    linkedTrackedExpenseReportAction: moneyRequestAction,
                    linkedTrackedExpenseReportID: selfDMReport.reportID,
                },
                isASAPSubmitBetaEnabled: false,
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,
                quickAction: undefined,
                recentWaypoints: [],
                isSelfTourViewed: false,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                reportActionsList: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            // Then the transaction should be categorized
            let finalTransactions: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (val) => {
                    finalTransactions = val;
                },
            });
            const categorizedTransaction = finalTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${createdTransaction?.transactionID}`];
            expect(categorizedTransaction?.category).toBe(selectedCategory);
        });

        it('should handle expense with attendees correctly', async () => {
            // Given a selfDM report with attendees data
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-func-2',
            };
            const testAttendees = [
                {email: 'attendee1@test.com', displayName: 'Attendee One', avatarUrl: ''},
                {email: 'attendee2@test.com', displayName: 'Attendee Two', avatarUrl: ''},
            ];

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);

            // When trackExpense is called with attendees
            trackExpense(getDefaultTrackExpenseParams(selfDMReport, {amount: 30000, merchant: 'Team Lunch', attendees: testAttendees}));
            await waitForBatchedUpdates();

            // Then transaction should have attendees
            let transactions: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (val) => {
                    transactions = val;
                },
            });

            const createdTransaction = Object.values(transactions ?? {}).at(0);
            expect(createdTransaction?.comment?.attendees).toHaveLength(2);
            expect(createdTransaction?.comment?.attendees?.at(0)?.email).toBe('attendee1@test.com');
        });

        it('should update quick action when tracking expense to policy expense chat', async () => {
            // Given a policy expense chat
            const policy = createRandomPolicy(1);
            const policyExpenseChat: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: 'expense-chat-func-2',
                policyID: policy.id,
                type: CONST.REPORT.TYPE.CHAT,
                isOwnPolicyExpenseChat: true,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${policyExpenseChat.reportID}`, policyExpenseChat);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When trackExpense is called on policy expense chat
            trackExpense({
                personalDetailsByLogins: {},
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                report: policyExpenseChat,
                isDraftPolicy: false,
                action: CONST.IOU.ACTION.CREATE,
                participantParams: {
                    payeeEmail: RORY_EMAIL,
                    payeeAccountID: RORY_ACCOUNT_ID,
                    participant: {reportID: policyExpenseChat.reportID, isPolicyExpenseChat: true},
                },
                policyParams: {
                    policy,
                },
                transactionParams: {
                    amount: 12000,
                    currency: 'USD',
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: 'Quick Action Test',
                    billable: false,
                },
                isASAPSubmitBetaEnabled: false,
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,
                quickAction: undefined,
                recentWaypoints: [],
                isSelfTourViewed: false,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                reportActionsList: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            // Then quick action should be updated
            const quickAction = await getOnyxValue(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE);
            expect(quickAction).toBeTruthy();
            expect(quickAction?.chatReportID).toBe(policyExpenseChat.reportID);
        });

        it('should handle tracking expense without merchant gracefully', async () => {
            // Given a selfDM report
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-qa-1',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);

            // When trackExpense is called without merchant
            trackExpense(getDefaultTrackExpenseParams(selfDMReport, {amount: 5000, merchant: ''}));
            await waitForBatchedUpdates();

            // Then transaction should still be created
            let transactions: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (val) => {
                    transactions = val;
                },
            });

            expect(Object.values(transactions ?? {}).length).toBeGreaterThan(0);
        });

        it('should handle zero amount expense', async () => {
            // Given a selfDM report
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-qa-2',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);

            // When trackExpense is called with zero amount
            trackExpense(getDefaultTrackExpenseParams(selfDMReport, {amount: 0, merchant: 'Zero Amount Test'}));
            await waitForBatchedUpdates();

            // Then transaction should be created with zero amount
            let transactions: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (val) => {
                    transactions = val;
                },
            });

            const createdTransaction = Object.values(transactions ?? {}).at(0);
            // trackExpense negates the amount, so 0 becomes -0, defaults to 1 to be able to use Math.abs
            expect(createdTransaction).toBeTruthy();
            expect(Object.is(Math.abs(createdTransaction?.amount ?? 1), 0)).toBe(true);
        });

        it('should handle different currency codes correctly', async () => {
            // Given a selfDM report
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-qa-3',
            };
            const testCurrency = 'EUR';

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);

            // When trackExpense is called with EUR currency
            trackExpense(getDefaultTrackExpenseParams(selfDMReport, {amount: 8500, currency: testCurrency, merchant: 'European Merchant'}));
            await waitForBatchedUpdates();

            // Then transaction should have correct currency
            let transactions: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (val) => {
                    transactions = val;
                },
            });

            const createdTransaction = Object.values(transactions ?? {}).at(0);
            expect(createdTransaction?.currency).toBe(testCurrency);
        });

        it('should send the preexisting self-DM ID for an expense tracked before the queue drains', async () => {
            // Given no self-DM on the device, while the server answers the first expense with the self-DM it already has
            const selfDMReportID = '5555555555555555';
            const sentChatReportIDs: Array<string | undefined> = [];
            mockFetch.mockAPICommand(WRITE_COMMANDS.TRACK_EXPENSE, ({chatReportID, optimisticReportID}) => {
                sentChatReportIDs.push(chatReportID);
                if (optimisticReportID) {
                    return {onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, value: {preexistingReportID: selfDMReportID}}]};
                }
                if (sentChatReportIDs.length === 2) {
                    // And a third one is tracked while the second one is still being sent
                    trackExpense(getDefaultTrackExpenseParams(undefined, {merchant: 'Third'}));
                }
                return {onyxData: []};
            });

            // When a second expense is tracked after the server answered the first one, because only then is the real self-DM known
            trackExpense(getDefaultTrackExpenseParams(undefined, {merchant: 'First'}));
            await waitForBatchedUpdates();
            trackExpense(getDefaultTrackExpenseParams(undefined, {merchant: 'Second'}));
            await waitForBatchedUpdates();

            // Then both later expenses go to the server's self-DM, because it returns a 404 for the optimistic ID sent as an existing chat
            expect(sentChatReportIDs).toEqual([undefined, selfDMReportID, selfDMReportID]);
        });

        /** Answers like the server: an unknown ID sent as an existing chat fails, and an optimistic one is answered with the real self-DM. */
        function mockServerSelfDM(selfDMReportID: string) {
            const sentReportIDs: Array<{chatReportID?: unknown; optimisticReportID?: unknown}> = [];
            mockFetch.mockAPICommand(WRITE_COMMANDS.TRACK_EXPENSE, ({chatReportID, optimisticReportID}) => {
                sentReportIDs.push({chatReportID, optimisticReportID});
                return {
                    onyxData: optimisticReportID
                        ? [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, value: {preexistingReportID: selfDMReportID}}]
                        : [],
                };
            });
            return sentReportIDs;
        }

        /** Deletes a report on a device that does not know the self-DM, so an optimistic one is created for its expenses. */
        function deleteReportWithoutSelfDM() {
            deleteAppReport({
                report: {...createRandomReport(1, undefined), type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID: RORY_ACCOUNT_ID},
                reportActions: {},
                parentReportAction: undefined,
                selfDMReport: undefined,
                currentUserEmailParam: RORY_EMAIL,
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                reportTransactions: {},
                allTransactionViolations: {},
                bankAccountList: {},
                delegateAccountID: undefined,
                isChatReportArchived: false,
            });
        }

        it('should let the server resolve the self-DM that deleting a report created', async () => {
            // Given a deleted report that created an optimistic self-DM, while the DeleteAppReport response never names the real one
            const sentReportIDs = mockServerSelfDM('5555555555555555');
            mockFetch.mockAPICommand(WRITE_COMMANDS.DELETE_APP_REPORT, () => ({onyxData: []}));
            deleteReportWithoutSelfDM();
            await waitForBatchedUpdates();
            const optimisticSelfDMReportID = await getOnyxValue(ONYXKEYS.SELF_DM_REPORT_ID);

            // When two expenses are tracked one after the other
            trackExpense(getDefaultTrackExpenseParams(undefined, {merchant: 'First'}));
            await waitForBatchedUpdates();
            trackExpense(getDefaultTrackExpenseParams(undefined, {merchant: 'Second'}));
            await waitForBatchedUpdates();

            // Then the first one sends the ID as optimistic, because the server returns a 404 for it as an existing chat, and the second one uses the server's answer
            expect(sentReportIDs).toEqual([
                {chatReportID: undefined, optimisticReportID: optimisticSelfDMReportID},
                {chatReportID: '5555555555555555', optimisticReportID: undefined},
            ]);
        });

        it('should let the server resolve the self-DM of an expense queued behind the report deletion', async () => {
            // Given a report deletion that waits for the network and created an optimistic self-DM
            const sentReportIDs = mockServerSelfDM('5555555555555555');
            mockFetch.mockAPICommand(WRITE_COMMANDS.DELETE_APP_REPORT, () => ({onyxData: []}));
            mockFetch.pause();
            deleteReportWithoutSelfDM();
            await waitForBatchedUpdates();
            const optimisticSelfDMReportID = await getOnyxValue(ONYXKEYS.SELF_DM_REPORT_ID);

            // When an expense is tracked before the deletion is sent
            trackExpense(getDefaultTrackExpenseParams(undefined));
            await waitForBatchedUpdates();
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then it sends the ID as optimistic, because the deletion in front of it does not make the server know the ID
            expect(sentReportIDs).toEqual([{chatReportID: undefined, optimisticReportID: optimisticSelfDMReportID}]);
        });

        it('should let the server resolve the self-DM after the report deletion failed', async () => {
            // Given a report deletion that the server rejected, which leaves the optimistic self-DM on the device
            const sentReportIDs = mockServerSelfDM('5555555555555555');
            mockFetch.mockAPICommand(WRITE_COMMANDS.DELETE_APP_REPORT, () => ({jsonCode: 401, onyxData: []}));
            deleteReportWithoutSelfDM();
            await waitForBatchedUpdates();
            const optimisticSelfDMReportID = await getOnyxValue(ONYXKEYS.SELF_DM_REPORT_ID);

            // When an expense is tracked
            trackExpense(getDefaultTrackExpenseParams(undefined));
            await waitForBatchedUpdates();

            // Then it sends the ID as optimistic, because the server never got to know it
            expect(sentReportIDs).toEqual([{chatReportID: undefined, optimisticReportID: optimisticSelfDMReportID}]);
        });

        it('should let the server pick the self-DM when the user has two on the device', async () => {
            // Given a leftover optimistic self-DM that is stored and looks confirmed, next to the real one
            const selfDMReportID = '5555555555555555';
            const leftoverSelfDMReportID = '4444444444444444';
            const sentReportIDs = mockServerSelfDM(selfDMReportID);
            for (const reportID of [leftoverSelfDMReportID, selfDMReportID]) {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM), reportID, ownerAccountID: RORY_ACCOUNT_ID});
            }
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${leftoverSelfDMReportID}`, {isOptimisticReport: false});
            await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, leftoverSelfDMReportID);
            await waitForBatchedUpdates();

            // When an expense is tracked
            trackExpense(getDefaultTrackExpenseParams(undefined));
            await waitForBatchedUpdates();

            // Then the stored ID becomes the server's one, because nothing on the device tells the two apart
            expect(sentReportIDs).toEqual([{chatReportID: undefined, optimisticReportID: leftoverSelfDMReportID}]);
            expect(await getOnyxValue(ONYXKEYS.SELF_DM_REPORT_ID)).toBe(selfDMReportID);
        });

        it.each([
            ["another user's self-DM", {ownerAccountID: RORY_ACCOUNT_ID + 1}],
            ['a thread in the self-DM', {ownerAccountID: RORY_ACCOUNT_ID, parentReportID: '5555555555555555', parentReportActionID: '10'}],
        ])('should send the self-DM as an existing chat next to %s', async (_description, otherReport) => {
            // Given the user's self-DM and a report with the same chat type that is not a second self-DM of the user
            const selfDMReportID = '5555555555555555';
            const sentReportIDs = mockServerSelfDM(selfDMReportID);
            const selfDMReport: Report = {...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM), reportID: selfDMReportID, ownerAccountID: RORY_ACCOUNT_ID};
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`, selfDMReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}2`, {...createRandomReport(2, CONST.REPORT.CHAT_TYPE.SELF_DM), ...otherReport});
            await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, selfDMReportID);
            await waitForBatchedUpdates();

            // When an expense is tracked
            trackExpense(getDefaultTrackExpenseParams(undefined));
            await waitForBatchedUpdates();

            // Then it goes to that chat, because the user has only one self-DM on the device
            expect(sentReportIDs).toEqual([{chatReportID: selfDMReportID, optimisticReportID: undefined}]);
        });

        it('should send a thread in the self-DM as an existing chat', async () => {
            // Given a thread in the self-DM, which has the same chat type and stands next to it
            const sentReportIDs = mockServerSelfDM('5555555555555555');
            const thread: Report = {
                ...createRandomReport(2, CONST.REPORT.CHAT_TYPE.SELF_DM),
                ownerAccountID: RORY_ACCOUNT_ID,
                parentReportID: '5555555555555555',
                parentReportActionID: '10',
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}5555555555555555`, {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: '5555555555555555',
                ownerAccountID: RORY_ACCOUNT_ID,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`, thread);
            await waitForBatchedUpdates();

            // When an expense is tracked in the thread
            trackExpense(getDefaultTrackExpenseParams(thread));
            await waitForBatchedUpdates();

            // Then it goes to the thread, because sending it as an optimistic self-DM would move the expense out of it
            expect(sentReportIDs).toEqual([{chatReportID: thread.reportID, optimisticReportID: undefined}]);
        });

        it('should let the server resolve a self-DM whose creation was never confirmed', async () => {
            // Given an optimistic self-DM that still looks like it is being created, which is what killing the app after the server's answer leaves
            const selfDMReportID = '6666666666666666';
            const sentReportIDs = mockServerSelfDM('5555555555555555');
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`, {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: selfDMReportID,
                ownerAccountID: RORY_ACCOUNT_ID,
                pendingFields: {createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${selfDMReportID}`, {isOptimisticReport: true});
            await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, selfDMReportID);
            await waitForBatchedUpdates();

            // When another expense is tracked
            trackExpense(getDefaultTrackExpenseParams(undefined));
            await waitForBatchedUpdates();

            // Then its ID is sent as optimistic, because the server may not know it, and the stored ID becomes the server's one
            expect(sentReportIDs).toEqual([{chatReportID: undefined, optimisticReportID: selfDMReportID}]);
            expect(await getOnyxValue(ONYXKEYS.SELF_DM_REPORT_ID)).toBe('5555555555555555');
        });

        it('should send the only self-DM as an existing chat', async () => {
            // Given one self-DM on the device that came from the server
            const selfDMReportID = '5555555555555555';
            const sentReportIDs = mockServerSelfDM(selfDMReportID);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`, {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: selfDMReportID,
                ownerAccountID: RORY_ACCOUNT_ID,
            });
            await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, selfDMReportID);
            await waitForBatchedUpdates();

            // When an expense is tracked
            trackExpense(getDefaultTrackExpenseParams(undefined));
            await waitForBatchedUpdates();

            // Then it goes to that chat, because there is nothing for the server to resolve
            expect(sentReportIDs).toEqual([{chatReportID: selfDMReportID, optimisticReportID: undefined}]);
        });

        it('should create optimistic selfDM report when none exists', async () => {
            // Given no selfDM report exists

            // When trackExpense is called with undefined report
            trackExpense(getDefaultTrackExpenseParams(undefined, {amount: 3000, merchant: 'Optimistic SelfDM Test'}));
            await waitForBatchedUpdates();

            // Then a selfDM report should be created optimistically
            const reports = await new Promise<OnyxCollection<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT,
                    callback: (val) => {
                        connection.unsubscribe();
                        resolve(val);
                    },
                });
            });

            const selfDMReports = Object.values(reports ?? {}).filter((r) => r?.chatType === CONST.REPORT.CHAT_TYPE.SELF_DM);
            expect(selfDMReports.length).toBeGreaterThan(0);
        });

        it('should use optimisticChatReportID as the new self-DM reportID when no self-DM exists', async () => {
            const optimisticSelfDMReportID = 'optimistic-self-dm-42';

            trackExpense({
                ...getDefaultTrackExpenseParams(undefined, {amount: 3000, merchant: 'Optimistic SelfDM ID Test'}),
                optimisticChatReportID: optimisticSelfDMReportID,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();
            const reports = await new Promise<OnyxCollection<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT,
                    callback: (val) => {
                        connection.unsubscribe();
                        resolve(val);
                    },
                });
            });

            expect(reports?.[`${ONYXKEYS.COLLECTION.REPORT}${optimisticSelfDMReportID}`]?.chatType).toBe(CONST.REPORT.CHAT_TYPE.SELF_DM);
        });

        it('should create the optimistic transaction under the UI-provided optimisticTransactionID when there is no existing transaction', async () => {
            const optimisticTransactionID = 'optimistic-txn-99';

            trackExpense({
                ...getDefaultTrackExpenseParams(undefined, {amount: 3000, merchant: 'Optimistic Txn ID Test'}),
                optimisticTransactionID,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            let transactions: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (val) => {
                    transactions = val;
                },
            });

            expect(transactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${optimisticTransactionID}`]?.merchant).toBe('Optimistic Txn ID Test');
        });

        it('should handle API failure gracefully with failure data', async () => {
            // Given a selfDM report
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-qa-5',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
            mockFetch?.fail?.();

            // When trackExpense is called and the API fails
            trackExpense(getDefaultTrackExpenseParams(selfDMReport, {amount: 5000, merchant: 'Failure Test'}));
            await waitForBatchedUpdates();

            // Then optimistic data should still be created initially
            let transactions: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (val) => {
                    transactions = val;
                },
            });

            expect(Object.values(transactions ?? {}).length).toBeGreaterThan(0);

            mockFetch?.succeed?.();
        });

        it('should handle category and tag together correctly', async () => {
            // Given a selfDM report with category and tag
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-qa-6',
            };
            const testCategory = 'Travel';
            const testTag = 'Business Trip';

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);

            // When trackExpense is called with category and tag
            trackExpense(getDefaultTrackExpenseParams(selfDMReport, {amount: 50000, merchant: 'Airline', category: testCategory, tag: testTag}));
            await waitForBatchedUpdates();

            // Then transaction should have correct category and tag
            let transactions: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (val) => {
                    transactions = val;
                },
            });

            const createdTransaction = Object.values(transactions ?? {}).at(0);
            expect(createdTransaction?.category).toBe(testCategory);
            expect(createdTransaction?.tag).toBe(testTag);
        });

        it('should handle very large expense amounts', async () => {
            // Given a selfDM report
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-qa-7',
            };
            const largeAmount = 99999999; // Large amount in cents

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);

            // When trackExpense is called with very large amount
            trackExpense(getDefaultTrackExpenseParams(selfDMReport, {amount: largeAmount, merchant: 'Large Purchase'}));
            await waitForBatchedUpdates();

            // Then transaction should handle large amount correctly
            let transactions: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (val) => {
                    transactions = val;
                },
            });

            const createdTransaction = Object.values(transactions ?? {}).at(0);
            expect(Math.abs(createdTransaction?.amount ?? 0)).toBe(largeAmount);
        });

        it('should handle expense with special characters in merchant name', async () => {
            // Given a selfDM report
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-qa-8',
            };
            const specialMerchant = "McDonald's & Café ñ 日本語";

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);

            // When trackExpense is called with special characters in merchant
            trackExpense(getDefaultTrackExpenseParams(selfDMReport, {amount: 1500, merchant: specialMerchant}));
            await waitForBatchedUpdates();

            // Then transaction should preserve special characters
            let transactions: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (val) => {
                    transactions = val;
                },
            });

            const createdTransaction = Object.values(transactions ?? {}).at(0);
            expect(createdTransaction?.merchant).toBe(specialMerchant);
        });

        it('should pass isSelfTourViewed true to trackExpense and create transaction successfully', async () => {
            // Given a selfDM report
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-tour-1',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);

            // When trackExpense is called with isSelfTourViewed: true
            trackExpense({
                ...getDefaultTrackExpenseParams(selfDMReport, {amount: 12000, merchant: 'Tour Viewed Merchant'}),
                isSelfTourViewed: true,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                reportActionsList: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            // Then the transaction should be created with correct values
            let transactions: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (val) => {
                    transactions = val;
                },
            });

            const createdTransactionResult = Object.values(transactions ?? {}).at(0);
            expect(createdTransactionResult).toBeTruthy();
            expect(Math.abs(createdTransactionResult?.amount ?? 0)).toBe(12000);
            expect(createdTransactionResult?.merchant).toBe('Tour Viewed Merchant');
        });

        it('should pass isSelfTourViewed false to trackExpense and create transaction successfully', async () => {
            // Given a selfDM report
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-tour-2',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);

            // When trackExpense is called with isSelfTourViewed: false
            trackExpense({
                ...getDefaultTrackExpenseParams(selfDMReport, {amount: 9000, merchant: 'Tour Not Viewed Merchant'}),
                isSelfTourViewed: false,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                reportActionsList: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            // Then the transaction should be created with correct values
            let transactions: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (val) => {
                    transactions = val;
                },
            });

            const createdTransactionResult = Object.values(transactions ?? {}).at(0);
            expect(createdTransactionResult).toBeTruthy();
            expect(Math.abs(createdTransactionResult?.amount ?? 0)).toBe(9000);
            expect(createdTransactionResult?.merchant).toBe('Tour Not Viewed Merchant');
        });

        it('should return valid track expense information from getTrackExpenseInformation with isSelfTourViewed true', () => {
            // Given a selfDM report
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-info-1',
            };

            // When getTrackExpenseInformation is called with isSelfTourViewed: true
            const result = getTrackExpenseInformation({
                personalDetailsByLogins: {},
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                parentChatReport: selfDMReport,
                participantParams: {
                    payeeEmail: RORY_EMAIL,
                    payeeAccountID: RORY_ACCOUNT_ID,
                    participant: {accountID: RORY_ACCOUNT_ID},
                },
                policyParams: {
                    policy: undefined,
                    policyCategories: undefined,
                    policyTagList: undefined,
                },
                transactionParams: {
                    amount: 5000,
                    currency: 'USD',
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: 'Info Test Merchant',
                    comment: 'test comment',
                    receipt: undefined,
                },
                isASAPSubmitBetaEnabled: false,
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,
                quickAction: undefined,
                isSelfTourViewed: true,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                rules: undefined,
            });

            // Then the result should contain valid track expense data
            expect(result).toBeDefined();
            expect(result.chatReport).toBeDefined();
            expect(result.transaction).toBeDefined();
            expect(result.iouAction).toBeDefined();
            expect(result.onyxData).toBeDefined();
        });

        it('should return valid track expense information from getTrackExpenseInformation with isSelfTourViewed false', () => {
            // Given a selfDM report
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-info-2',
            };

            // When getTrackExpenseInformation is called with isSelfTourViewed: false
            const result = getTrackExpenseInformation({
                personalDetailsByLogins: {},
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                parentChatReport: selfDMReport,
                participantParams: {
                    payeeEmail: RORY_EMAIL,
                    payeeAccountID: RORY_ACCOUNT_ID,
                    participant: {accountID: RORY_ACCOUNT_ID},
                },
                policyParams: {
                    policy: undefined,
                    policyCategories: undefined,
                    policyTagList: undefined,
                },
                transactionParams: {
                    amount: 7000,
                    currency: 'USD',
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: 'Info Test Merchant False',
                    comment: 'test comment false',
                    receipt: undefined,
                },
                isASAPSubmitBetaEnabled: false,
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,
                quickAction: undefined,
                isSelfTourViewed: false,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                rules: undefined,
            });

            // Then the result should contain valid track expense data
            expect(result).toBeDefined();
            expect(result.chatReport).toBeDefined();
            expect(result.transaction).toBeDefined();
            expect(result.iouAction).toBeDefined();
            expect(result.onyxData).toBeDefined();
        });

        it('should return valid track expense information for policy expense chat with both isSelfTourViewed values', () => {
            // Given a policy expense chat report
            const policy = createRandomPolicy(1);
            const policyExpenseChat: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: 'policy-chat-tour-test',
                policyID: policy.id,
            };

            // When getTrackExpenseInformation is called with isSelfTourViewed: true
            const resultWithTourViewed = getTrackExpenseInformation({
                personalDetailsByLogins: {},
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                parentChatReport: policyExpenseChat,
                participantParams: {
                    payeeEmail: RORY_EMAIL,
                    payeeAccountID: RORY_ACCOUNT_ID,
                    participant: {accountID: RORY_ACCOUNT_ID, isPolicyExpenseChat: true},
                },
                policyParams: {
                    policy,
                    policyCategories: undefined,
                    policyTagList: undefined,
                },
                transactionParams: {
                    amount: 3000,
                    currency: 'USD',
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: 'Policy Chat Merchant',
                    comment: '',
                    receipt: undefined,
                },
                isASAPSubmitBetaEnabled: false,
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,
                quickAction: undefined,
                isSelfTourViewed: true,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                rules: undefined,
            });

            // Then result should be valid
            expect(resultWithTourViewed).toBeDefined();
            expect(resultWithTourViewed.chatReport).toBeDefined();
            expect(resultWithTourViewed.transaction).toBeDefined();

            // When getTrackExpenseInformation is called with isSelfTourViewed: false
            const resultWithoutTourViewed = getTrackExpenseInformation({
                personalDetailsByLogins: {},
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                parentChatReport: {
                    ...policyExpenseChat,
                    reportID: 'policy-chat-tour-test-2',
                },
                participantParams: {
                    payeeEmail: RORY_EMAIL,
                    payeeAccountID: RORY_ACCOUNT_ID,
                    participant: {accountID: RORY_ACCOUNT_ID, isPolicyExpenseChat: true},
                },
                policyParams: {
                    policy,
                    policyCategories: undefined,
                    policyTagList: undefined,
                },
                transactionParams: {
                    amount: 3000,
                    currency: 'USD',
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: 'Policy Chat Merchant',
                    comment: '',
                    receipt: undefined,
                },
                isASAPSubmitBetaEnabled: false,
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,
                quickAction: undefined,
                isSelfTourViewed: false,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                rules: undefined,
            });

            expect(resultWithoutTourViewed).toBeDefined();
            expect(resultWithoutTourViewed.chatReport).toBeDefined();
            expect(resultWithoutTourViewed.transaction).toBeDefined();
        });

        describe('delegateAccountID forwarding', () => {
            it('sets delegateAccountID on the IOU action when delegateAccountID is provided', async () => {
                const DELEGATE_ACCOUNT_ID = 999;
                const selfDMReport: Report = {
                    ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                    reportID: 'selfDM-delegate-forward',
                };

                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);

                trackExpense({
                    ...getDefaultTrackExpenseParams(selfDMReport),
                    delegateAccountID: DELEGATE_ACCOUNT_ID,
                });
                await waitForBatchedUpdates();

                const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`);
                const iouAction = Object.values(reportActions ?? {}).find((action) => isMoneyRequestAction(action));
                expect(iouAction?.delegateAccountID).toBe(DELEGATE_ACCOUNT_ID);
            });
        });

        it('getTrackExpenseInformation with isDraftChatReport:true should produce createdWorkspaceParams', () => {
            // Given a selfDM report that is a draft (not yet committed to the server)
            const draftSelfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-draft-flag-true',
            };
            const policy = createRandomPolicy(10);

            // When getTrackExpenseInformation is called with isDraftChatReport: true
            const result = getTrackExpenseInformation({
                personalDetailsByLogins: {},
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                parentChatReport: draftSelfDMReport,
                participantParams: {
                    payeeEmail: RORY_EMAIL,
                    payeeAccountID: RORY_ACCOUNT_ID,
                    participant: {accountID: RORY_ACCOUNT_ID},
                },
                policyParams: {
                    policy,
                    policyCategories: undefined,
                    policyTagList: undefined,
                },
                transactionParams: {
                    amount: 5000,
                    currency: 'USD',
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: 'Draft Flag True Merchant',
                    comment: '',
                    receipt: undefined,
                },
                isASAPSubmitBetaEnabled: false,
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,
                quickAction: undefined,
                isSelfTourViewed: false,
                currentUserLocalCurrency: 'USD',
                delegateAccountID: undefined,
                isDraftChatReport: true,
                rules: undefined,
            });

            // Then createdWorkspaceParams should be defined because the report is a draft
            expect(result).toBeDefined();
            expect(result.createdWorkspaceParams).toBeDefined();
            expect(result.chatReport).toBeDefined();
            expect(result.transaction).toBeDefined();
        });

        it('getTrackExpenseInformation with isDraftChatReport:false should not produce createdWorkspaceParams', () => {
            // Given a selfDM report that is NOT a draft
            const liveSelfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'selfDM-draft-flag-false',
            };

            // When getTrackExpenseInformation is called with isDraftChatReport: false
            const result = getTrackExpenseInformation({
                personalDetailsByLogins: {},
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                parentChatReport: liveSelfDMReport,
                participantParams: {
                    payeeEmail: RORY_EMAIL,
                    payeeAccountID: RORY_ACCOUNT_ID,
                    participant: {accountID: RORY_ACCOUNT_ID},
                },
                policyParams: {
                    policy: undefined,
                    policyCategories: undefined,
                    policyTagList: undefined,
                },
                transactionParams: {
                    amount: 3000,
                    currency: 'USD',
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: 'Draft Flag False Merchant',
                    comment: '',
                    receipt: undefined,
                },
                isASAPSubmitBetaEnabled: false,
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,
                quickAction: undefined,
                isSelfTourViewed: false,
                currentUserLocalCurrency: 'USD',
                delegateAccountID: undefined,
                isDraftChatReport: false,
                rules: undefined,
            });

            // Then createdWorkspaceParams should be undefined because the report is not a draft
            expect(result).toBeDefined();
            expect(result.createdWorkspaceParams).toBeUndefined();
            expect(result.chatReport).toBeDefined();
            expect(result.transaction).toBeDefined();
        });

        describe('planTrackExpense and commitTrackExpense', () => {
            const policy: Policy = {...createRandomPolicy(41), id: 'plan-track-policy'};
            const policyExpenseChat: Report = {
                ...createRandomReport(41, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: 'plan-track-policy-chat',
                policyID: policy.id,
                type: CONST.REPORT.TYPE.CHAT,
                isOwnPolicyExpenseChat: true,
            };
            const selfDMReport: Report = {...createRandomReport(42, CONST.REPORT.CHAT_TYPE.SELF_DM), reportID: 'plan-track-self-dm'};
            const linkedTrackedExpenseReportAction: ReportAction = {actionName: CONST.REPORT.ACTIONS.TYPE.IOU, reportActionID: 'plan-track-linked-action', created: '2024-10-30'};

            /** Builds the information for moving an expense tracked in the self DM into the workspace chat. */
            function getMoveTrackedExpenseParams(
                action: Parameters<typeof planTrackExpense>[0]['action'],
                transactionOverrides: Partial<Parameters<typeof planTrackExpense>[0]['transactionParams']> = {},
            ): Parameters<typeof planTrackExpense>[0] {
                return {
                    ...getDefaultTrackExpenseParams(policyExpenseChat, transactionOverrides),
                    action,
                    participantParams: {
                        payeeEmail: RORY_EMAIL,
                        payeeAccountID: RORY_ACCOUNT_ID,
                        participant: {reportID: policyExpenseChat.reportID, isPolicyExpenseChat: true},
                    },
                    policyParams: {policy},
                };
            }

            beforeEach(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${policyExpenseChat.reportID}`, policyExpenseChat);
                await waitForBatchedUpdates();
            });

            it('writes nothing while planning, and writes the expense at the planned transaction ID once the plan is committed', async () => {
                // Given an expense tracked in the self DM
                const trackExpenseParams = getDefaultTrackExpenseParams(selfDMReport);
                const writeSpy = watchWrite();
                const writeWhenReadySpy = watchWriteWhenReady();
                const sideEffectRequestSpy = watchSideEffectRequest();
                const onyxWriteSpies = [
                    jest.spyOn(Onyx, 'merge'),
                    jest.spyOn(Onyx, 'set'),
                    jest.spyOn(Onyx, 'update'),
                    jest.spyOn(Onyx, 'multiSet'),
                    jest.spyOn(Onyx, 'mergeCollection'),
                    jest.spyOn(Onyx, 'setCollection'),
                ];

                try {
                    // When it is only planned
                    const plan = planTrackExpense(trackExpenseParams);
                    await waitForBatchedUpdates();
                    if (!plan) {
                        throw new Error('Expected the expense to be planned');
                    }

                    // Then no request is queued and nothing is in Onyx yet, so planning has no effect a caller could depend on
                    expect(writeSpy).not.toHaveBeenCalled();
                    expect(writeWhenReadySpy).not.toHaveBeenCalled();
                    expect(sideEffectRequestSpy).not.toHaveBeenCalled();
                    for (const onyxWriteSpy of onyxWriteSpies) {
                        expect(onyxWriteSpy).not.toHaveBeenCalled();
                    }
                    expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${plan.transactionID}`)).toBeUndefined();

                    // When the plan is committed
                    commitTrackExpense(plan);
                    await waitForBatchedUpdates();

                    // Then exactly one TrackExpense request goes out with the planned parameters, and the optimistic transaction lands at the planned ID
                    expect(writeWhenReadySpy).toHaveBeenCalledTimes(1);
                    expect(writeWhenReadySpy.mock.calls.at(0)?.at(0)).toBe(WRITE_COMMANDS.TRACK_EXPENSE);
                    expect(writeWhenReadySpy.mock.calls.at(0)?.at(1)).toBe(plan.write.parameters);
                    expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${plan.transactionID}`))?.transactionID).toBe(plan.transactionID);
                } finally {
                    writeSpy.mockRestore();
                    writeWhenReadySpy.mockRestore();
                    sideEffectRequestSpy.mockRestore();
                    for (const onyxWriteSpy of onyxWriteSpies) {
                        onyxWriteSpy.mockRestore();
                    }
                }
            });

            it('parses the comment into the plan without changing the information it was given', () => {
                // Given expense information whose comment has markdown in it
                const trackExpenseParams = getDefaultTrackExpenseParams(selfDMReport, {comment: '**Client lunch**'});

                // When it is planned, which parses the comment for the request
                const plan = planTrackExpense(trackExpenseParams);

                // Then the request carries the parsed comment while the caller keeps what the user typed, so the same information can be planned again
                expect(plan?.write.parameters.comment).toBe(getParsedComment('**Client lunch**'));
                expect(trackExpenseParams.transactionParams.comment).toBe('**Client lunch**');
            });

            it.each([CONST.IOU.ACTION.CATEGORIZE, CONST.IOU.ACTION.SHARE])('plans and writes nothing for %s when there is no tracked expense to move', async (action) => {
                // Given a move into the workspace chat that names no tracked expense in the self DM
                const trackExpenseParams = getMoveTrackedExpenseParams(action);
                const writeSpy = watchWrite();
                const writeWhenReadySpy = watchWriteWhenReady();

                try {
                    // When it is planned, and then sent through the one-shot action that the other callers use
                    const plan = planTrackExpense(trackExpenseParams);
                    trackExpense(trackExpenseParams);
                    await waitForBatchedUpdates();

                    // Then there is no plan to commit and no request goes out, so the caller can tell the expense was not moved
                    expect(plan).toBeUndefined();
                    expect(writeSpy).not.toHaveBeenCalled();
                    expect(writeWhenReadySpy).not.toHaveBeenCalled();
                } finally {
                    writeSpy.mockRestore();
                    writeWhenReadySpy.mockRestore();
                }
            });

            it('plans and writes nothing for a share that has no accountant to share with', async () => {
                // Given a share of a tracked expense into a workspace chat, without the accountant it should go to
                const trackExpenseParams = getMoveTrackedExpenseParams(CONST.IOU.ACTION.SHARE, {linkedTrackedExpenseReportAction, linkedTrackedExpenseReportID: selfDMReport.reportID});
                const writeSpy = watchWrite();

                try {
                    // When it is planned, and then sent through the one-shot action that the other callers use
                    const plan = planTrackExpense(trackExpenseParams);
                    trackExpense(trackExpenseParams);
                    await waitForBatchedUpdates();

                    // Then there is no plan to commit and no ShareTrackedExpense request goes out, since there is nobody to share the expense with
                    expect(plan).toBeUndefined();
                    expect(writeSpy).not.toHaveBeenCalled();
                } finally {
                    writeSpy.mockRestore();
                }
            });

            it('records the workspace creation only once a categorize plan from a draft workspace is committed', async () => {
                // Given a tracked expense moved into a draft workspace, which the request turns into a real one
                const trackExpenseParams = {
                    ...getMoveTrackedExpenseParams(CONST.IOU.ACTION.CATEGORIZE, {linkedTrackedExpenseReportAction, linkedTrackedExpenseReportID: selfDMReport.reportID}),
                    isDraftPolicy: true,
                };
                const writeSpy = watchWrite();
                const publishEventSpy = jest.spyOn(GoogleTagManager, 'publishEvent');

                try {
                    // When it is only planned
                    const plan = planTrackExpense(trackExpenseParams);
                    if (!plan) {
                        throw new Error('Expected the move to be planned');
                    }

                    // Then nothing is recorded yet, since the workspace is only created once the request is sent
                    expect(publishEventSpy).not.toHaveBeenCalled();

                    // When the plan is committed
                    commitTrackExpense(plan);
                    await waitForBatchedUpdates();

                    // Then the CategorizeTrackedExpense request goes out and the workspace creation is recorded once, for the current user
                    expect(writeSpy).toHaveBeenCalledTimes(1);
                    expect(writeSpy.mock.calls.at(0)?.at(0)).toBe(WRITE_COMMANDS.CATEGORIZE_TRACKED_EXPENSE);
                    expect(publishEventSpy).toHaveBeenCalledTimes(1);
                    expect(publishEventSpy).toHaveBeenCalledWith(CONST.ANALYTICS.EVENT.WORKSPACE_CREATED.NAME, RORY_ACCOUNT_ID, RORY_EMAIL);
                } finally {
                    writeSpy.mockRestore();
                    publishEventSpy.mockRestore();
                }
            });

            it('waits for the commit to flag the "Expense added" message', async () => {
                // Given a global-create expense, which takes the message branch
                const trackExpenseParams = getDefaultTrackExpenseParams(selfDMReport, {isFromGlobalCreate: true});

                // When it is only planned
                const plan = planTrackExpense(trackExpenseParams);
                await waitForBatchedUpdates();
                if (!plan) {
                    throw new Error('Expected the expense to be planned');
                }

                // Then the message is not flagged yet, so a caller that plans without committing leaves no trace
                expect((await getOnyxValue(ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS))?.[plan.transactionID]).toBeUndefined();

                // When the plan is committed
                commitTrackExpense(plan);
                await waitForBatchedUpdates();

                // Then the new expense is flagged for the message
                expect((await getOnyxValue(ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS))?.[plan.transactionID]).toBe(CONST.SEARCH.DATA_TYPES.EXPENSE);
            });
        });
    });

    describe('getDeleteTrackExpenseInformation', () => {
        const amount = 10000;
        const comment = 'Send me money please';
        let selfDMReport: Report;
        let createIOUAction: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>;
        let transaction: OnyxEntry<Transaction>;
        let thread: OptimisticChatReport;
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@test.com';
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
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: TEST_USER_ACCOUNT_ID, email: TEST_USER_LOGIN});
            await setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);

            selfDMReport = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: '10',
                isPinned: false,
                isOwnPolicyExpenseChat: false,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
            const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

            // Create a tracked expense
            trackExpense({
                personalDetailsByLogins: {},
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                report: selfDMReport,
                isDraftPolicy: true,
                action: CONST.IOU.ACTION.CREATE,
                participantParams: {
                    payeeEmail: TEST_USER_LOGIN,
                    payeeAccountID: TEST_USER_ACCOUNT_ID,
                    participant: {login: RORY_EMAIL, accountID: RORY_ACCOUNT_ID},
                },
                transactionParams: {
                    amount,
                    currency: 'USD',
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: comment,
                    billable: false,
                },
                isASAPSubmitBetaEnabled: false,
                currentUser: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                introSelected: undefined,
                quickAction: undefined,
                recentWaypoints,
                isSelfTourViewed: false,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                reportActionsList: undefined,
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

            // Then we should have exactly 2 reports
            expect(Object.values(allReports ?? {}).length).toBe(2);

            // Then one of them should be a chat report with relevant properties
            const transactionThreadReport = Object.values(allReports ?? {}).find(
                (report) => report?.type === CONST.REPORT.TYPE.CHAT && report?.parentReportID === selfDMReport.reportID && report?.reportID !== selfDMReport.reportID,
            );
            if (transactionThreadReport) {
                thread = transactionThreadReport;
            }
            expect(thread).toBeTruthy();
            expect(thread).toHaveProperty('reportID');
            expect(thread?.parentReportID).toBe(selfDMReport.reportID);
            expect(thread).toHaveProperty('parentReportActionID');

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
            const reportActionsForIOUReport = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`];
            createIOUAction = Object.values(reportActionsForIOUReport ?? {}).find(
                (reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> => reportAction.reportActionID === thread?.parentReportActionID,
            );
            expect(createIOUAction).toBeTruthy();
            expect(createIOUAction?.childReportID).toBe(thread?.reportID);

            // When fetching all transactions from Onyx
            const allTransactions = await new Promise<OnyxCollection<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.TRANSACTION,
                    callback: (transactions) => {
                        connection.unsubscribe();
                        resolve(transactions);
                    },
                });
            });

            // Then we should find a specific transaction with relevant properties
            transaction = Object.values(allTransactions ?? {}).find((t) => t);
            expect(transaction).toBeTruthy();
            expect(transaction?.amount).toBe(-amount);
            expect(transaction?.reportID).toBe(CONST.REPORT.UNREPORTED_REPORT_ID);
            expect(createIOUAction && getOriginalMessage(createIOUAction)?.IOUTransactionID).toBe(transaction?.transactionID);
        });

        afterEach(PusherHelper.teardown);

        it('should delete the transaction thread regardless of whether there are visible comments in the thread, if isMovingTransactionFromTrackExpense equals false.', async () => {
            // Given initial environment is set up
            await waitForBatchedUpdates();

            expect(thread.participants).toEqual({
                [RORY_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN, role: CONST.REPORT.ROLE.ADMIN},
                [CARLOS_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN, role: CONST.REPORT.ROLE.MEMBER},
            });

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
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${thread?.reportID}`,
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

            // Then the report should have 2 actions
            expect(Object.values(reportActions ?? {}).length).toBe(2);
            const resultActionAfter = reportActionID ? reportActions?.[reportActionID] : undefined;
            expect(resultActionAfter?.pendingAction).toBeUndefined();

            const allReportActions = await new Promise<OnyxCollection<ReportActions>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                    callback: (actions) => {
                        connection.unsubscribe();
                        resolve(actions);
                    },
                });
            });

            const reportActionsForIOUReport = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`];
            createIOUAction = Object.values(reportActionsForIOUReport ?? {}).find(
                (reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> => reportAction.reportActionID === createIOUAction?.reportActionID,
            );
            expect(createIOUAction).toBeTruthy();
            const passedThreadReportActions = {[REPORT_ACTION?.reportActionID ?? '1']: REPORT_ACTION} as ReportActions;

            // When deleting expense
            const {optimisticData, successData, failureData, shouldDeleteTransactionThread} = getDeleteTrackExpenseInformation({
                chatReport: selfDMReport,
                transactionID: transaction?.transactionID,
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                reportAction: createIOUAction!,
                isChatReportArchived: false,
                currentUserAccountID: RORY_ACCOUNT_ID,
                transactionThreadReportActions: passedThreadReportActions,
                transactionThread: thread,
            });
            await waitForBatchedUpdates();

            // Then the transaction thread report should be ready to be deleted
            expect(shouldDeleteTransactionThread).toBe(true);
            expect(optimisticData).toEqual(
                expect.arrayContaining([expect.objectContaining({key: `${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`, value: expect.objectContaining({reportID: null})})]),
            );
            expect(optimisticData).toEqual(expect.arrayContaining([expect.objectContaining({key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${thread.reportID}`, value: null})]));
            expect(successData).toEqual(expect.arrayContaining([expect.objectContaining({key: `${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`, value: null})]));
            // And the failure rollback restores the report actions passed in as a param
            expect(failureData).toEqual(
                expect.arrayContaining([expect.objectContaining({key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${thread.reportID}`, value: passedThreadReportActions})]),
            );
        });

        it('should NOT delete the transaction thread regardless of whether there are no visible comments in the thread, if isMovingTransactionFromTrackExpense equals true.', async () => {
            // Given initial environment is set up
            await waitForBatchedUpdates();

            expect(thread.participants).toEqual({
                [RORY_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN, role: CONST.REPORT.ROLE.ADMIN},
                [CARLOS_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN, role: CONST.REPORT.ROLE.MEMBER},
            });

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
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${thread?.reportID}`,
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

            // When deleting expense
            const {optimisticData, successData, shouldDeleteTransactionThread} = getDeleteTrackExpenseInformation({
                chatReport: selfDMReport,
                transactionID: transaction?.transactionID,
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                reportAction: createIOUAction!,
                isChatReportArchived: false,
                currentUserAccountID: RORY_ACCOUNT_ID,
                transactionThreadReportActions: undefined,
                transactionThread: undefined,
                isMovingTransactionFromTrackExpense: true,
            });
            await waitForBatchedUpdates();

            // Then the transaction thread report should be ready to be deleted
            expect(shouldDeleteTransactionThread).toBe(false);
            expect(optimisticData).not.toEqual(
                expect.arrayContaining([expect.objectContaining({key: `${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`, value: expect.objectContaining({reportID: null})})]),
            );
            expect(optimisticData).not.toEqual(expect.arrayContaining([expect.objectContaining({key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${thread.reportID}`, value: null})]));
            expect(successData).not.toEqual(expect.arrayContaining([expect.objectContaining({key: `${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`, value: null})]));
        });

        it("resolves the chat report's last visible action from the acting user's own visibility", async () => {
            const CHAT_REPORT_ID = '80101';
            const WHISPER_TARGET_ACCOUNT_ID = 909;

            const chatReport: Report = {...createRandomReport(80101, undefined), reportID: CHAT_REPORT_ID, type: CONST.REPORT.TYPE.CHAT};
            const olderComment: ReportAction = {
                ...REPORT_ACTION,
                reportActionID: 'trackOlderComment',
                reportID: CHAT_REPORT_ID,
                created: '2026-11-01 10:00:00.000',
                message: [{type: 'COMMENT', html: 'Older comment', text: 'Older comment'}],
                originalMessage: {html: 'Older comment'},
            };
            /** Newer than `olderComment`, and only the whispered-to account can see it. */
            const whisper: ReportAction = {
                ...REPORT_ACTION,
                reportActionID: 'trackWhisper',
                reportID: CHAT_REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                created: '2026-11-01 12:00:00.000',
                message: [{type: 'COMMENT', html: 'changed the amount', text: 'changed the amount', whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]}],
                originalMessage: {whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]},
            };
            // The tracked-expense action being deleted. It lives on the chat report too, so it is excluded by its own DELETE pending action.
            const trackedExpenseAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
                reportActionID: 'trackedExpense',
                reportID: CHAT_REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID: TEST_USER_ACCOUNT_ID,
                created: '2026-11-01 09:00:00.000',
                message: [{type: 'COMMENT', html: 'tracked expense', text: 'tracked expense'}],
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.TRACK, IOUTransactionID: '80102', amount, currency: 'USD'},
            };

            // Given a chat report whose newest action is a whisper aimed at one account
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${CHAT_REPORT_ID}`, chatReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${CHAT_REPORT_ID}`, {
                [olderComment.reportActionID]: olderComment,
                [whisper.reportActionID]: whisper,
                [trackedExpenseAction.reportActionID]: trackedExpenseAction,
            });
            await waitForBatchedUpdates();

            const getRestoredCreated = (currentUserAccountID: number) => {
                const {optimisticData} = getDeleteTrackExpenseInformation({
                    chatReport,
                    transactionID: '80102',
                    reportAction: trackedExpenseAction,
                    isChatReportArchived: false,
                    currentUserAccountID,
                    transactionThreadReportActions: {},
                    transactionThread: undefined,
                });
                const update = optimisticData.find((entry) => entry.key === `${ONYXKEYS.COLLECTION.REPORT}${CHAT_REPORT_ID}`);
                const {value} = update ?? {};
                if (!value || typeof value !== 'object' || !('lastVisibleActionCreated' in value)) {
                    return undefined;
                }
                return value.lastVisibleActionCreated;
            };

            // When the whispered-to account deletes the expense, the whisper is the newest action they can see
            expect(getRestoredCreated(WHISPER_TARGET_ACCOUNT_ID)).toBe(whisper.created);

            // When somebody the whisper does not target deletes it, the whisper is invisible and the older comment wins
            expect(getRestoredCreated(WHISPER_TARGET_ACCOUNT_ID + 1)).toBe(olderComment.created);
        });
    });

    describe('deleteTrackExpense', () => {
        const amount = 10000;
        const TEST_USER_ACCOUNT_ID = 1;
        const TEST_USER_LOGIN = 'test@test.com';
        let selfDMReport: Report;
        let iouReportAction: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>;
        let transaction: OnyxEntry<Transaction>;
        let thread: OptimisticChatReport;

        beforeEach(async () => {
            jest.clearAllMocks();
            PusherHelper.setup();

            await signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
            subscribeToUserEvents(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN, () => {}, formatPhoneNumber, undefined);
            await waitForBatchedUpdates();
            await setPersonalDetails(TEST_USER_LOGIN, TEST_USER_ACCOUNT_ID);

            selfDMReport = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: '20',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
            const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

            trackExpense({
                personalDetailsByLogins: {},
                isDraftChatReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                conciergeChat: undefined,
                report: selfDMReport,
                isDraftPolicy: true,
                action: CONST.IOU.ACTION.CREATE,
                participantParams: {
                    payeeEmail: TEST_USER_LOGIN,
                    payeeAccountID: TEST_USER_ACCOUNT_ID,
                    participant: {login: RORY_EMAIL, accountID: RORY_ACCOUNT_ID},
                },
                transactionParams: {
                    amount,
                    currency: 'USD',
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: 'Delete tracked expense test',
                    billable: false,
                },
                isASAPSubmitBetaEnabled: false,
                currentUser: {accountID: TEST_USER_ACCOUNT_ID, email: TEST_USER_LOGIN},
                currentUserPersonalDetails: {accountID: TEST_USER_ACCOUNT_ID, login: TEST_USER_LOGIN},
                introSelected: undefined,

                quickAction: undefined,
                recentWaypoints,
                isSelfTourViewed: false,
                currentUserLocalCurrency: undefined,
                delegateAccountID: undefined,
                reportActionsList: undefined,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            const allReports = await new Promise<OnyxCollection<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT,
                    callback: (actions) => {
                        connection.unsubscribe();
                        resolve(actions);
                    },
                });
            });

            const allReportActions = await new Promise<OnyxCollection<ReportActions>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                    callback: (actions) => {
                        connection.unsubscribe();
                        resolve(actions);
                    },
                });
            });

            const allTransactions = await new Promise<OnyxCollection<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.TRANSACTION,
                    callback: (actions) => {
                        connection.unsubscribe();
                        resolve(actions);
                    },
                });
            });

            const transactionThreadReport = Object.values(allReports ?? {}).find(
                (report) => report?.type === CONST.REPORT.TYPE.CHAT && report?.parentReportID === selfDMReport.reportID && report?.reportID !== selfDMReport.reportID,
            );
            if (transactionThreadReport) {
                thread = transactionThreadReport;
            }

            iouReportAction = Object.values(allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`] ?? {}).find(
                (reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> => reportAction.reportActionID === thread?.parentReportActionID,
            );
            transaction = Object.values(allTransactions ?? {}).find((trackedTransaction) => trackedTransaction);

            expect(thread).toBeTruthy();
            expect(iouReportAction).toBeTruthy();
            expect(transaction).toBeTruthy();
        });

        afterEach(PusherHelper.teardown);

        it('should call API.writeWhenReady with delete money request onyx data for selfDM track expenses and return the parent report route in single transaction view', () => {
            const writeSpy = jest.spyOn(API, 'writeWhenReady').mockImplementation(jest.fn());

            const result = deleteTrackExpense({
                isArchivedIOUReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionThreadReport: thread,
                transactionThreadReportActions: undefined,
                chatReportID: selfDMReport.reportID,
                chatReport: selfDMReport,
                chatReportActions: undefined,
                transactionID: transaction?.transactionID,
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                reportAction: iouReportAction!,
                iouReport: undefined,
                iouReportTransactions: [],
                chatIOUReport: undefined,
                transactions: {},
                violations: {},
                isSingleTransactionView: true,
                isChatReportArchived: false,
                isChatIOUReportArchived: false,
                allTransactionViolationsParam: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                currentUserEmail: TEST_USER_LOGIN,
            });

            expect(result).toBe(ROUTES.REPORT_WITH_ID.getRoute(selfDMReport.reportID));
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.DELETE_MONEY_REQUEST,
                expect.objectContaining({
                    transactionID: transaction?.transactionID,
                    reportActionID: iouReportAction?.reportActionID,
                }),
                expect.objectContaining({
                    optimisticData: expect.any(Array),
                    successData: expect.any(Array),
                    failureData: expect.any(Array),
                }),
                expect.any(Function),
            );

            // Then: the passed thread is cleared on success and restored on failure, so a failed delete doesn't lose it
            const [, , onyxData] = writeSpy.mock.calls.at(0) ?? [];
            const threadKey = `${ONYXKEYS.COLLECTION.REPORT}${thread?.reportID}`;
            expect(onyxData?.successData).toEqual(expect.arrayContaining([expect.objectContaining({key: threadKey, value: null})]));
            expect(onyxData?.failureData).toEqual(expect.arrayContaining([expect.objectContaining({key: threadKey, value: thread})]));
            writeSpy.mockRestore();
        });

        it('should use the passed transaction thread for non-selfDM track expenses and return the IOU report route in single transaction view', () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Each test spies on API.writeWhenReady once; the rule's ancestor scan combines sibling tests. The spy blocks requests and doesn't chain API calls.
            const writeSpy = jest.spyOn(API, 'writeWhenReady').mockImplementation(jest.fn());

            // Given: a policy expense chat (not a self DM) with an expense report holding two expenses, so the report itself is kept.
            // The thread is only passed as a param, which is the branch where getNavigationUrlAfterTrackExpenseDelete used to look it up itself.
            const policyExpenseChat: Report = {
                ...createRandomReport(2, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: '30',
            };
            const expenseReport: Report = {
                ...createRandomReport(3, undefined),
                reportID: '31',
                type: CONST.REPORT.TYPE.EXPENSE,
                chatReportID: policyExpenseChat.reportID,
            };
            const otherTransaction: Transaction = {...createRandomTransaction(2), transactionID: 'otherTransaction', reportID: expenseReport.reportID};

            // When: the track expense is deleted from the single transaction view
            const result = deleteTrackExpense({
                isArchivedIOUReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionThreadReport: thread,
                transactionThreadReportActions: undefined,
                chatReportID: policyExpenseChat.reportID,
                chatReport: policyExpenseChat,
                chatReportActions: undefined,
                transactionID: transaction?.transactionID,
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                reportAction: iouReportAction!,
                iouReport: expenseReport,
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                iouReportTransactions: [transaction!, otherTransaction],
                chatIOUReport: policyExpenseChat,
                transactions: {},
                violations: {},
                isSingleTransactionView: true,
                isChatReportArchived: false,
                isChatIOUReportArchived: false,
                allTransactionViolationsParam: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                currentUserEmail: TEST_USER_LOGIN,
            });

            // Then: the user goes back to the expense report, which only happens when the thread is known to be deleted
            expect(result).toBe(ROUTES.REPORT_WITH_ID.getRoute(expenseReport.reportID));

            // Then: the passed thread is cleared on success and restored on failure
            const [, , onyxData] = writeSpy.mock.calls.at(0) ?? [];
            const threadKey = `${ONYXKEYS.COLLECTION.REPORT}${thread?.reportID}`;
            expect(onyxData?.successData).toEqual(expect.arrayContaining([expect.objectContaining({key: threadKey, value: null})]));
            expect(onyxData?.failureData).toEqual(expect.arrayContaining([expect.objectContaining({key: threadKey, value: thread})]));
            writeSpy.mockRestore();
        });

        it('should make the delete of a non-selfDM track expense wait on the passed write barrier', () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Each test spies on API.writeWhenReady once; the rule's ancestor scan combines sibling tests. The spy blocks requests and doesn't chain API calls.
            const writeSpy = jest.spyOn(API, 'writeWhenReady').mockImplementation(jest.fn());

            // Given: a track expense in a policy expense chat, which deleteTrackExpense deletes through deleteMoneyRequest
            const policyExpenseChat: Report = {
                ...createRandomReport(2, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: '30',
            };
            const expenseReport: Report = {
                ...createRandomReport(3, undefined),
                reportID: '31',
                type: CONST.REPORT.TYPE.EXPENSE,
                chatReportID: policyExpenseChat.reportID,
            };
            const writeBarrier = () => Promise.resolve();

            // When: it is deleted by a caller that passes a write barrier
            deleteTrackExpense({
                isArchivedIOUReport: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionThreadReport: thread,
                transactionThreadReportActions: undefined,
                chatReportID: policyExpenseChat.reportID,
                chatReport: policyExpenseChat,
                chatReportActions: undefined,
                transactionID: transaction?.transactionID,
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                reportAction: iouReportAction!,
                iouReport: expenseReport,
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                iouReportTransactions: [transaction!],
                chatIOUReport: policyExpenseChat,
                transactions: {},
                violations: {},
                isSingleTransactionView: false,
                isChatReportArchived: false,
                isChatIOUReportArchived: false,
                allTransactionViolationsParam: {},
                currentUserAccountID: TEST_USER_ACCOUNT_ID,
                currentUserEmail: TEST_USER_LOGIN,
                writeBarrier,
            });

            // Then: the request waits on that same barrier, because losing it on the way would send the delete right away
            expect(writeSpy).toHaveBeenCalledTimes(1);
            expect(writeSpy.mock.calls.at(0)?.at(3)).toBe(writeBarrier);
            writeSpy.mockRestore();
        });
    });

    describe('convertBulkTrackedExpensesToIOU', () => {
        it('should accept personalDetails as a required parameter', async () => {
            const currentUserAccountID = 1;
            const currentUserEmail = 'user@test.com';
            const payerAccountID = 2;
            const payerEmail = 'payer@test.com';
            const selfDMReportID = 'selfDM123';
            const targetReportID = 'iouReport456';
            const chatReportID = 'chatReport789';
            const transactionID = 'transaction001';

            // Setup personal details
            const testPersonalDetails: PersonalDetailsList = {
                [currentUserAccountID]: {
                    accountID: currentUserAccountID,
                    displayName: 'Current User',
                    login: currentUserEmail,
                },
                [payerAccountID]: {
                    accountID: payerAccountID,
                    displayName: 'Payer User',
                    login: payerEmail,
                },
            };

            // Setup self DM report
            const selfDMReport: Report = {
                reportID: selfDMReportID,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
                ownerAccountID: currentUserAccountID,
                participants: {
                    [currentUserAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            // Setup IOU report (target)
            const iouReport: Report = {
                reportID: targetReportID,
                type: CONST.REPORT.TYPE.IOU,
                chatReportID,
                ownerAccountID: currentUserAccountID,
                managerID: payerAccountID,
                participants: {
                    [currentUserAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [payerAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            // Setup chat report
            const chatReport: Report = {
                reportID: chatReportID,
                type: CONST.REPORT.TYPE.CHAT,
                iouReportID: targetReportID,
                ownerAccountID: currentUserAccountID,
                participants: {
                    [currentUserAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [payerAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            // Setup transaction
            const transaction: Transaction = {
                transactionID,
                reportID: selfDMReportID,
                amount: 1000,
                currency: 'USD',
                merchant: 'Test Merchant',
                created: DateUtils.getDBTime(),
                comment: {comment: 'Test expense'},
            };

            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, testPersonalDetails);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`, selfDMReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${targetReportID}`, iouReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, chatReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            await waitForBatchedUpdates();

            // Call should not throw when personalDetails is provided
            expect(() => {
                convertBulkTrackedExpensesToIOU({
                    isVendorMatchingBetaEnabled: false,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    transactions: [transaction],
                    iouReport,
                    chatReport,
                    isASAPSubmitBetaEnabled: false,
                    currentUserAccountIDParam: currentUserAccountID,
                    currentUserEmailParam: currentUserEmail,
                    transactionViolations: {},
                    policyRecentlyUsedCurrencies: [],
                    quickAction: undefined,
                    personalDetails: testPersonalDetails,
                    policyTagList: undefined,
                    selfDMReportActions: undefined,
                    delegateAccountID: undefined,
                    isTrackIntentUser: false,
                    formatPhoneNumber,
                    rules: undefined,
                    chatReportActions: undefined,
                    currentUserPersonalDetails: {accountID: currentUserAccountID, login: currentUserEmail},
                });
            }).not.toThrow();
        });

        it('should use personalDetails to look up payer email', async () => {
            const currentUserAccountID = 10;
            const currentUserEmail = 'current@test.com';
            const payerAccountID = 20;
            const payerEmail = 'payer@test.com';
            const targetReportID = 'iouReport200';
            const chatReportID = 'chatReport200';

            // Personal details with payer information
            const testPersonalDetails: PersonalDetailsList = {
                [currentUserAccountID]: {
                    accountID: currentUserAccountID,
                    displayName: 'Current User',
                    login: currentUserEmail,
                },
                [payerAccountID]: {
                    accountID: payerAccountID,
                    displayName: 'Payer From PersonalDetails',
                    login: payerEmail,
                },
            };

            // Setup IOU report
            const iouReport: Report = {
                reportID: targetReportID,
                type: CONST.REPORT.TYPE.IOU,
                chatReportID,
                ownerAccountID: currentUserAccountID,
                managerID: payerAccountID,
                participants: {
                    [currentUserAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [payerAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            // Setup chat report
            const chatReport: Report = {
                reportID: chatReportID,
                type: CONST.REPORT.TYPE.CHAT,
                iouReportID: targetReportID,
                participants: {
                    [currentUserAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [payerAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };

            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, testPersonalDetails);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${targetReportID}`, iouReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, chatReport);
            await waitForBatchedUpdates();

            // The function should be able to look up payer email from personalDetails
            // Even if no transactions are provided, it should not throw
            expect(() => {
                convertBulkTrackedExpensesToIOU({
                    isVendorMatchingBetaEnabled: false,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    transactions: [],
                    iouReport,
                    chatReport,
                    isASAPSubmitBetaEnabled: false,
                    currentUserAccountIDParam: currentUserAccountID,
                    currentUserEmailParam: currentUserEmail,
                    transactionViolations: {},
                    policyRecentlyUsedCurrencies: [],
                    quickAction: undefined,
                    personalDetails: testPersonalDetails,
                    policyTagList: undefined,
                    selfDMReportActions: undefined,
                    delegateAccountID: undefined,
                    isTrackIntentUser: false,
                    formatPhoneNumber,
                    rules: undefined,
                    chatReportActions: undefined,
                    currentUserPersonalDetails: {accountID: currentUserAccountID, login: currentUserEmail},
                });
            }).not.toThrow();
        });

        it('should handle empty personalDetails gracefully', async () => {
            const currentUserAccountID = 30;
            const currentUserEmail = 'user30@test.com';
            const targetReportID = 'iouReport300';
            const chatReportID = 'chatReport300';

            // Setup minimal IOU report
            const iouReport: Report = {
                reportID: targetReportID,
                type: CONST.REPORT.TYPE.IOU,
                chatReportID,
            };

            const chatReport: Report = {
                reportID: chatReportID,
                type: CONST.REPORT.TYPE.CHAT,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${targetReportID}`, iouReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, chatReport);
            await waitForBatchedUpdates();

            // Should not throw even with empty personalDetails
            expect(() => {
                convertBulkTrackedExpensesToIOU({
                    isVendorMatchingBetaEnabled: false,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    transactions: [],
                    iouReport,
                    chatReport,
                    isASAPSubmitBetaEnabled: false,
                    currentUserAccountIDParam: currentUserAccountID,
                    currentUserEmailParam: currentUserEmail,
                    transactionViolations: {},
                    policyRecentlyUsedCurrencies: [],
                    quickAction: undefined,
                    personalDetails: undefined,
                    policyTagList: undefined,
                    selfDMReportActions: undefined,
                    delegateAccountID: undefined,
                    isTrackIntentUser: false,
                    formatPhoneNumber,
                    rules: undefined,
                    chatReportActions: undefined,
                    currentUserPersonalDetails: {accountID: currentUserAccountID, login: currentUserEmail},
                });
            }).not.toThrow();
        });

        it('should handle undefined personalDetails gracefully', async () => {
            const currentUserAccountID = 40;
            const currentUserEmail = 'user40@test.com';
            const targetReportID = 'iouReport400';
            const chatReportID = 'chatReport400';

            // Setup minimal IOU report
            const iouReport: Report = {
                reportID: targetReportID,
                type: CONST.REPORT.TYPE.IOU,
                chatReportID,
            };

            const chatReport: Report = {
                reportID: chatReportID,
                type: CONST.REPORT.TYPE.CHAT,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${targetReportID}`, iouReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, chatReport);
            await waitForBatchedUpdates();

            // Should not throw even with undefined personalDetails
            expect(() => {
                convertBulkTrackedExpensesToIOU({
                    isVendorMatchingBetaEnabled: false,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    transactions: [],
                    iouReport,
                    chatReport,
                    isASAPSubmitBetaEnabled: false,
                    currentUserAccountIDParam: currentUserAccountID,
                    currentUserEmailParam: currentUserEmail,
                    transactionViolations: {},
                    policyRecentlyUsedCurrencies: [],
                    quickAction: undefined,
                    personalDetails: undefined,
                    policyTagList: undefined,
                    selfDMReportActions: undefined,
                    delegateAccountID: undefined,
                    isTrackIntentUser: false,
                    formatPhoneNumber,
                    rules: undefined,
                    chatReportActions: undefined,
                    currentUserPersonalDetails: {accountID: currentUserAccountID, login: currentUserEmail},
                });
            }).not.toThrow();
        });

        it('should reuse the report preview action passed via chatReportActions', async () => {
            // Given a tracked expense in the self DM and a target IOU report whose REPORT_PREVIEW action is supplied
            // only through the chatReportActions param. It is deliberately never written to Onyx, so the deprecated
            // report actions fallback inside getReportPreviewReportAction cannot be its source.
            const currentUserAccountID = 40;
            const currentUserEmail = 'user4@test.com';
            const payerAccountID = 41;
            const payerEmail = 'payer4@test.com';
            const selfDMReportID = 'selfDM400';
            const targetReportID = 'iouReport400';
            const chatReportID = 'chatReport400';
            const transactionID = 'transaction400';
            const trackExpenseActionID = 'trackExpenseAction400';
            const reportPreviewActionID = 'reportPreviewAction400';

            const participants = {
                [currentUserAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                [payerAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            };
            const selfDMReport: Report = {
                reportID: selfDMReportID,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
                ownerAccountID: currentUserAccountID,
                participants: {
                    [currentUserAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };
            const iouReport: Report = {
                reportID: targetReportID,
                type: CONST.REPORT.TYPE.IOU,
                chatReportID,
                ownerAccountID: currentUserAccountID,
                managerID: payerAccountID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                currency: 'USD',
                total: 0,
                participants,
            };
            const chatReport: Report = {
                reportID: chatReportID,
                type: CONST.REPORT.TYPE.CHAT,
                iouReportID: targetReportID,
                participants,
            };
            const transaction: Transaction = {
                transactionID,
                reportID: selfDMReportID,
                amount: 1000,
                currency: 'USD',
                merchant: 'Test Merchant',
                created: DateUtils.getDBTime(),
                comment: {comment: 'Test expense'},
            };
            const selfDMReportActions: ReportActions = {
                [trackExpenseActionID]: {
                    reportActionID: trackExpenseActionID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    created: DateUtils.getDBTime(),
                    childReportID: 'transactionThread400',
                    originalMessage: {IOUTransactionID: transactionID, type: CONST.IOU.REPORT_ACTION_TYPE.TRACK, amount: 1000, currency: 'USD'},
                } as ReportAction,
            };
            const chatReportActions: ReportActions = {
                [reportPreviewActionID]: {
                    reportActionID: reportPreviewActionID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                    created: '2024-01-02 00:00:00',
                    message: [{type: 'COMMENT', html: '', text: ''}],
                    originalMessage: {linkedReportID: targetReportID},
                } as ReportAction,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`, selfDMReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${targetReportID}`, iouReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, chatReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            await waitForBatchedUpdates();

            // When the tracked expense is moved to the IOU report.
            convertBulkTrackedExpensesToIOU({
                isVendorMatchingBetaEnabled: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactions: [transaction],
                iouReport,
                chatReport,
                isASAPSubmitBetaEnabled: false,
                currentUserAccountIDParam: currentUserAccountID,
                currentUserEmailParam: currentUserEmail,
                transactionViolations: {},
                policyRecentlyUsedCurrencies: [],
                quickAction: undefined,
                personalDetails: {[payerAccountID]: {accountID: payerAccountID, login: payerEmail}},
                policyTagList: undefined,
                selfDMReportActions,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                rules: undefined,
                chatReportActions,
                currentUserPersonalDetails: {accountID: currentUserAccountID, login: currentUserEmail},
            });

            await waitForBatchedUpdates();

            // Then the chat report ends up with a single preview action, the supplied one, instead of a new optimistic one,
            // proving chatReportActions reaches getMoneyRequestInformation as the actions of the chat report it resolves.
            const updatedChatReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`);
            const reportPreviewActions = Object.values(updatedChatReportActions ?? {}).filter((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW);
            expect(reportPreviewActions).toHaveLength(1);
            expect(reportPreviewActions.at(0)?.reportActionID).toBe(reportPreviewActionID);
        });

        it('writes the given current user details as the sender of the moved expense in the expense search snapshot', async () => {
            // Given a tracked expense in the self DM, a target IOU report, and current user details with a display name and avatar
            const currentUserAccountID = 50;
            const currentUserEmail = 'user5@test.com';
            const payerAccountID = 51;
            const payerEmail = 'payer5@test.com';
            const selfDMReportID = 'selfDM500';
            const targetReportID = 'iouReport500';
            const chatReportID = 'chatReport500';
            const transactionID = 'transaction500';
            const trackExpenseActionID = 'trackExpenseAction500';

            const currentUserPersonalDetails = {accountID: currentUserAccountID, login: currentUserEmail, displayName: 'Current Mover', avatar: 'https://example.com/mover.png'};

            const participants = {
                [currentUserAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                [payerAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            };
            const selfDMReport: Report = {
                reportID: selfDMReportID,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
                ownerAccountID: currentUserAccountID,
                participants: {
                    [currentUserAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            };
            const iouReport: Report = {
                reportID: targetReportID,
                type: CONST.REPORT.TYPE.IOU,
                chatReportID,
                ownerAccountID: currentUserAccountID,
                managerID: payerAccountID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                currency: 'USD',
                total: 0,
                participants,
            };
            const chatReport: Report = {
                reportID: chatReportID,
                type: CONST.REPORT.TYPE.CHAT,
                iouReportID: targetReportID,
                participants,
            };
            const transaction: Transaction = {
                transactionID,
                reportID: selfDMReportID,
                amount: 1000,
                currency: 'USD',
                merchant: 'Test Merchant',
                created: DateUtils.getDBTime(),
                comment: {comment: 'Test expense'},
            };
            const selfDMReportActions: ReportActions = {
                [trackExpenseActionID]: {
                    reportActionID: trackExpenseActionID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    created: DateUtils.getDBTime(),
                    childReportID: 'transactionThread500',
                    originalMessage: {IOUTransactionID: transactionID, type: CONST.IOU.REPORT_ACTION_TYPE.TRACK, amount: 1000, currency: 'USD'},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`, selfDMReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${targetReportID}`, iouReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, chatReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            await waitForBatchedUpdates();

            // When the tracked expense is moved to the IOU report.
            convertBulkTrackedExpensesToIOU({
                isVendorMatchingBetaEnabled: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactions: [transaction],
                iouReport,
                chatReport,
                isASAPSubmitBetaEnabled: false,
                currentUserAccountIDParam: currentUserAccountID,
                currentUserEmailParam: currentUserEmail,
                transactionViolations: {},
                policyRecentlyUsedCurrencies: [],
                quickAction: undefined,
                personalDetails: {[payerAccountID]: {accountID: payerAccountID, login: payerEmail}},
                policyTagList: undefined,
                selfDMReportActions,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                rules: undefined,
                chatReportActions: undefined,
                currentUserPersonalDetails,
            });

            await waitForBatchedUpdates();

            // Then the expense search snapshots list the current user with the given display name, avatar and login
            let snapshots: OnyxCollection<SearchResults>;
            await getOnyxData({key: ONYXKEYS.COLLECTION.SNAPSHOT, callback: (value) => (snapshots = value)});
            const senders = Object.values(snapshots ?? {}).map((snapshot) => snapshot?.data?.[ONYXKEYS.PERSONAL_DETAILS_LIST]?.[currentUserAccountID]);
            expect(senders.length).toBeGreaterThan(0);
            for (const sender of senders) {
                expect(sender).toEqual({
                    accountID: currentUserAccountID,
                    avatar: 'https://example.com/mover.png',
                    displayName: 'Current Mover',
                    login: currentUserEmail,
                });
            }
        });
    });

    describe('hasManualDistanceOverride', () => {
        const KM_5_IN_METERS = 5000;

        function buildDistanceTransaction(overrides: Partial<Transaction> = {}): Transaction {
            return {
                transactionID: 'distance_txn',
                amount: 1000,
                currency: CONST.CURRENCY.USD,
                merchant: 'Test',
                created: DateUtils.getDBTime(),
                reportID: 'r1',
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        quantity: 5,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
                        routeDistanceMeters: KM_5_IN_METERS,
                    },
                },
                ...overrides,
            } as Transaction;
        }

        function withCustomUnit(overrides: Record<string, unknown>): Partial<Transaction> {
            return {
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        quantity: 5,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
                        routeDistanceMeters: KM_5_IN_METERS,
                        ...overrides,
                    },
                },
            } as Partial<Transaction>;
        }

        it('returns false when quantity matches the route distance (GPS-tracked expense)', () => {
            // 5 km display vs 5000 m route → 0 diff in display units.
            expect(hasManualDistanceOverride(buildDistanceTransaction())).toBe(false);
        });

        it('returns false when quantity is at the 2dp rounding boundary (unedited GPS expense)', () => {
            // `customUnit.quantity` is stored at 2dp via `roundToTwoDecimalPlaces`. A 5005 m route
            // is 5.005 km in display units, well within the 0.01 km tolerance.
            const transaction = buildDistanceTransaction(withCustomUnit({routeDistanceMeters: 5005}));
            expect(hasManualDistanceOverride(transaction)).toBe(false);
        });

        it('returns true when quantity diverges from the route distance (manual override on map)', () => {
            // 5 km display vs 10000 m (10 km) route → diff of 5 km, well above tolerance.
            const transaction = buildDistanceTransaction(withCustomUnit({routeDistanceMeters: 10000}));
            expect(hasManualDistanceOverride(transaction)).toBe(true);
        });

        it('returns false when transaction has no route distance (pure manual expense)', () => {
            const transaction = buildDistanceTransaction(withCustomUnit({routeDistanceMeters: 0}));
            expect(hasManualDistanceOverride(transaction)).toBe(false);
        });

        it('returns false when transaction has no customUnit.quantity', () => {
            const transaction = buildDistanceTransaction({
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
                        routeDistanceMeters: KM_5_IN_METERS,
                    },
                },
            });
            expect(hasManualDistanceOverride(transaction)).toBe(false);
        });

        it('returns false when transaction has no distanceUnit', () => {
            const transaction = buildDistanceTransaction({
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        quantity: 5,
                        routeDistanceMeters: KM_5_IN_METERS,
                    },
                },
            });
            expect(hasManualDistanceOverride(transaction)).toBe(false);
        });

        it('returns false when transaction is undefined', () => {
            expect(hasManualDistanceOverride(undefined)).toBe(false);
        });
    });
});
