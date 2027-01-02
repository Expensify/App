import type {RenderAPI} from '@testing-library/react-native';

/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';
import {buildPersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';
import type {SearchGroupBy} from '@components/Search/types';

import {putOnHold} from '@libs/actions/IOU/Hold';
import {getReportPreviewReportAction} from '@libs/actions/IOU/MoneyRequestBuilder';
import {requestMoney} from '@libs/actions/IOU/TrackExpense';
import type * as UpdateMoneyRequest from '@libs/actions/IOU/UpdateMoneyRequest';
import initOnyxDerivedValues from '@libs/actions/OnyxDerived';
import {createWorkspace, generatePolicyID, setWorkspaceApprovalMode} from '@libs/actions/Policy/Policy';
import {addComment} from '@libs/actions/Report';
import {notifyNewAction} from '@libs/actions/Report/reportActionSubscribers';
import initSplitExpense from '@libs/actions/SplitExpenses';
import type * as API from '@libs/API';
import type {WriteCommand} from '@libs/API/types';
import {WRITE_COMMANDS} from '@libs/API/types';
import {createTransitionBarrier, writeWhenReady} from '@libs/API/writeWhenReady';
import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import {rand64} from '@libs/NumberUtils';
import {getIOUActionForReportID, getIOUActionForTransactionID, getOriginalMessage, isActionOfType, isAddCommentAction, isDeletedAction, isMoneyRequestAction} from '@libs/ReportActionsUtils';
import {buildOptimisticIOUReportAction, getAncestors, getParsedComment, getReportOrDraftReport} from '@libs/ReportUtils';
import * as SearchQueryUtils from '@libs/SearchQueryUtils';
import {getAmount} from '@libs/TransactionUtils';
import * as TransactionUtils from '@libs/TransactionUtils/getUpdatedTransaction';

import updateSplitTransactionsFromSplitExpensesFlow from '@pages/iou/updateSplitTransactionsFromSplitExpensesFlow';

import * as SearchUpdate from '@userActions/IOU/SearchUpdate';
import {
    commitDistanceRequest,
    completeSplitBill,
    planDistanceRequest,
    resolveOptimisticSplitChatReportID,
    setDraftSplitTransaction,
    splitBill,
    splitBillAndOpenReport,
    startSplitBill,
} from '@userActions/IOU/Split';
import type {CreateDistanceRequestInformation} from '@userActions/IOU/Split';
import {
    addSplitExpenseField,
    evenlyDistributeSplitExpenseAmounts,
    initDraftSplitExpenseDataForEdit,
    initSplitExpenseItemData,
    removeSplitExpenseField,
    resetSplitExpensesByDateRange,
    updateSplitExpenseAmountField,
    updateSplitExpenseField,
} from '@userActions/IOU/SplitExpenseItems';
import type {UpdateSplitTransactionsData} from '@userActions/IOU/SplitTransactionUpdate';
import {getExpenseReportIDsEmptiedBySplitUpdate, updateSplitTransactions, willSplitUpdateEmptyExpenseReport} from '@userActions/IOU/SplitTransactionUpdate';
import {CAROUSEL_SOURCE, clearActiveTransactionIDs, getActiveTransactionIDs, setActiveTransactionIDs} from '@userActions/TransactionThreadNavigation';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import DateUtils from '@src/libs/DateUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy, PolicyTagLists, RecentlyUsedTags, Report, ReportActions, ReportNameValuePairs, SearchResults} from '@src/types/onyx';
import type {Attendee, Participant as IOUParticipant, SplitExpense} from '@src/types/onyx/IOU';
import type {Errors} from '@src/types/onyx/OnyxCommon';
import type {CurrentUserPersonalDetails, PersonalDetailsList} from '@src/types/onyx/PersonalDetails';
import type {Participant} from '@src/types/onyx/Report';
import type ReportAction from '@src/types/onyx/ReportAction';
import type Transaction from '@src/types/onyx/Transaction';
import type {TransactionCustomUnit, WaypointCollection} from '@src/types/onyx/Transaction';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {NullishDeep, OnyxCollection, OnyxEntry, OnyxMergeCollectionInput} from 'react-native-onyx';

import {deepEqual} from 'fast-equals';
import Onyx from 'react-native-onyx';

import type {MockFetch} from '../../utils/TestHelper';

import createPersonalDetails from '../../utils/collections/personalDetails';
import createRandomPolicy, {createCategoryTaxRulesCollection} from '../../utils/collections/policies';
import createRandomReportAction from '../../utils/collections/reportActions';
import {createRandomReport, createSelfDM} from '../../utils/collections/reports';
import createRandomTransaction from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';
import getOnyxValue from '../../utils/getOnyxValue';
import initCurrencyListContext from '../../utils/initCurrencyListContext';
import getFlaggedTransactionIDs from '../../utils/pendingNewTransactionFlags';
import {
    createGlobalFetchMock,
    formatPhoneNumber,
    getCurrencyDecimalsLocal,
    getCurrencySymbolLocal,
    getFetchMockCalls,
    getOnyxData,
    getRequiredOnyxUpdates,
    getRequiredWriteCall,
    translateLocal,
} from '../../utils/TestHelper';
import {isObject, parseJSONRecord} from '../../utils/typeGuards';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';
import waitForNetworkPromises from '../../utils/waitForNetworkPromises';

const APIlib = jest.requireActual<typeof API>('@libs/API');

jest.mock('@src/libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    dismissModal: jest.fn(),
    dismissModalWithReport: jest.fn(),
    dismissToPreviousRHP: jest.fn(),
    dismissToSuperWideRHP: jest.fn(),
    navigateBackToLastSuperWideRHPScreen: jest.fn(),
    getTopmostSuperWideRHPReportID: jest.fn(),
    goBack: jest.fn(),
    getTopmostReportId: jest.fn(() => '23423423'),
    setNavigationActionToMicrotaskQueue: jest.fn(),
    removeScreenByKey: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    getReportRouteByID: jest.fn(),
    getActiveRouteWithoutParams: jest.fn(),
    getActiveRoute: jest.fn(),
    getIsFullscreenPreInsertedUnderRHP: jest.fn(() => false),
    clearFullscreenPreInsertedFlag: jest.fn(),
    revealRouteBeforeDismissingModal: jest.fn(),
    navigationRef: {
        getRootState: jest.fn(),
        isReady: jest.fn(() => true),
    },
}));

jest.mock('@react-navigation/native');

jest.mock('@src/libs/actions/Report', () => {
    const originalModule = jest.requireActual('@src/libs/actions/Report');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...originalModule,
        setDeleteTransactionNavigateBackUrl: jest.fn(),
    };
});

jest.mock('@src/libs/actions/Report/reportActionSubscribers', () => ({
    ...jest.requireActual<Record<string, unknown>>('@src/libs/actions/Report/reportActionSubscribers'),
    notifyNewAction: jest.fn(),
}));

jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => jest.fn());
jest.mock('@libs/Navigation/helpers/isReportTopmostSplitNavigator', () => jest.fn());
jest.mock('@libs/API/writeWhenReady');
jest.mock('@hooks/useCardFeedsForDisplay', () => jest.fn(() => ({defaultCardFeed: null, cardFeedsByPolicy: {}})));

const unapprovedCashHash = 71801560;
jest.mock('@src/libs/SearchQueryUtils', () => {
    const actual = jest.requireActual('@src/libs/SearchQueryUtils');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        getCurrentSearchQueryJSON: jest.fn().mockImplementation(() => ({
            hash: unapprovedCashHash,
            query: 'test',
            type: 'expense',
            status: ['drafts', 'outstanding'],
            filters: {operator: 'eq', left: 'reimbursable', right: 'yes'},
            flatFilters: [{key: 'reimbursable', filters: [{operator: 'eq', value: 'yes'}]}],
            inputQuery: '',
            recentSearchHash: 89,
            similarSearchHash: 1832274510,
            sortBy: 'tag',
            sortOrder: 'asc',
        })),
        buildCannedSearchQuery: jest.fn(),
    };
});

// Test user constants
const CARLOS_EMAIL = 'cmartins@expensifail.com';
const CARLOS_ACCOUNT_ID = 1;
const CARLOS_PARTICIPANT: Participant = {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS, role: 'member'};
const JULES_EMAIL = 'jules@expensifail.com';
const JULES_ACCOUNT_ID = 2;
const JULES_PARTICIPANT: Participant = {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS, role: 'member'};
const RORY_EMAIL = 'rory@expensifail.com';
const RORY_ACCOUNT_ID = 3;
const RORY_PERSONAL_DETAILS_BY_LOGINS: PersonalDetailsByLogin = {
    [RORY_EMAIL]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
};
const RORY_PARTICIPANT: Participant = {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS, role: 'admin'};
const VIT_EMAIL = 'vit@expensifail.com';
const VIT_ACCOUNT_ID = 4;
const VIT_PARTICIPANT: Participant = {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS, role: 'member'};

const currentUserPersonalDetails: CurrentUserPersonalDetails = {
    ...createPersonalDetails(RORY_ACCOUNT_ID),
    login: RORY_EMAIL,
    email: RORY_EMAIL,
    displayName: RORY_EMAIL,
    avatar: 'https://example.com/avatar.jpg',
};

const mockPersonalDetails: PersonalDetailsList = {
    [RORY_ACCOUNT_ID]: {
        accountID: RORY_ACCOUNT_ID,
        login: RORY_EMAIL,
        displayName: RORY_EMAIL,
    },
    [CARLOS_ACCOUNT_ID]: {
        accountID: CARLOS_ACCOUNT_ID,
        login: CARLOS_EMAIL,
        displayName: CARLOS_EMAIL,
    },
    [JULES_ACCOUNT_ID]: {
        accountID: JULES_ACCOUNT_ID,
        login: JULES_EMAIL,
        displayName: JULES_EMAIL,
    },
    [VIT_ACCOUNT_ID]: {
        accountID: VIT_ACCOUNT_ID,
        login: VIT_EMAIL,
        displayName: VIT_EMAIL,
    },
};
const mockPersonalDetailsByLogins = buildPersonalDetailsByLogin(mockPersonalDetails);

const getAllPolicyTags = async (): Promise<OnyxCollection<PolicyTagLists>> => {
    let allPolicyTags: OnyxCollection<PolicyTagLists>;
    await getOnyxData({
        key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}`,
        callback: (value) => {
            allPolicyTags = value;
        },
    });
    return allPolicyTags;
};
const getParticipantsPolicyTags = async (participants: IOUParticipant[]) => {
    let participantsPolicyTags: Record<string, PolicyTagLists> = {};
    await getOnyxData({
        key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}`,
        callback: (tags) => {
            participantsPolicyTags = participants.reduce<Record<string, PolicyTagLists>>((acc, participant) => {
                if (participant.policyID) {
                    acc[participant.policyID] = tags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${participant.policyID}`] ?? {};
                }
                return acc;
            }, {});
        },
    });
    return participantsPolicyTags;
};

const getTransactionAndExpenseReports = (reportID: string) => {
    const transactionReport = getReportOrDraftReport({reportID});
    const parentTransactionReport = getReportOrDraftReport({reportID: transactionReport?.parentReportID});
    const expenseReport = transactionReport?.type === CONST.REPORT.TYPE.EXPENSE ? transactionReport : parentTransactionReport;
    return {transactionReport, expenseReport};
};

let mockFetch: MockFetch;
let currencyListProvider: RenderAPI;

beforeAll(() => {
    Onyx.init({keys: ONYXKEYS});
    initOnyxDerivedValues();
    IntlStore.load(CONST.LOCALES.EN);
    return waitForBatchedUpdates();
});

// startSplitBill no longer returns the id, so find the one split transaction it wrote. Onyx is cleared per test.
async function getScanSplitTransaction(): Promise<OnyxEntry<Transaction>> {
    const transactions = await getOnyxValue(ONYXKEYS.COLLECTION.TRANSACTION);
    return Object.values(transactions ?? {}).find((transaction) => transaction?.reportID === CONST.REPORT.SPLIT_REPORT_ID);
}

// Starts a scan split in a group chat with Carlos while requests are paused, so tests can complete it and then let the request succeed or fail.
async function startScanSplitWhilePaused(reportID: string): Promise<{splitTransaction: OnyxEntry<Transaction>; iouAction: OnyxEntry<ReportAction>}> {
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
        reportID,
        type: CONST.REPORT.TYPE.CHAT,
        chatType: CONST.REPORT.CHAT_TYPE.GROUP,
        participants: {
            [RORY_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            [CARLOS_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
        },
    });

    const participants: IOUParticipant[] = [{accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL}];
    const participantsPolicyTags = await getParticipantsPolicyTags(participants);

    mockFetch?.pause?.();

    startSplitBill({
        isFirstSplitInBatch: true,
        getCurrencyDecimals: getCurrencyDecimalsLocal,
        participants,
        currentUserLogin: RORY_EMAIL,
        currentUserAccountID: RORY_ACCOUNT_ID,
        comment: '',
        currency: CONST.CURRENCY.USD,
        existingSplitChatReportID: reportID,
        receipt: {source: 'file://receipt.jpg', filename: 'receipt.jpg', state: CONST.IOU.RECEIPT_STATE.SCAN_READY},
        category: undefined,
        tag: undefined,
        taxCode: '',
        taxAmount: 0,
        quickAction: undefined,
        policyRecentlyUsedCurrencies: [],
        policyRecentlyUsedTags: undefined,
        participantsPolicyTags,
        delegateAccountID: undefined,
        formatPhoneNumber,
    });

    await waitForBatchedUpdates();

    const splitTransaction = await getScanSplitTransaction();
    const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
    const iouAction = Object.values(reportActions ?? {}).find((action) => isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.IOU));
    return {splitTransaction, iouAction};
}

beforeEach(async () => {
    jest.clearAllTimers();
    mockFetch = createGlobalFetchMock();
    global.fetch = mockFetch;
    await Onyx.clear();
    currencyListProvider = await initCurrencyListContext({
        keys: ONYXKEYS,
        initialKeyStates: {
            [ONYXKEYS.SESSION]: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
        },
    });
});

afterEach(() => {
    currencyListProvider.unmount();
    jest.clearAllMocks();
});

describe('split expense', () => {
    it('creates and updates new chats and IOUs as needed', () => {
        jest.setTimeout(10 * 1000);
        /*
         * Given that:
         *   - Rory and Carlos have chatted before
         *   - Rory and Jules have chatted before and have an active IOU report
         *   - Rory and Vit have never chatted together before
         *   - There is no existing group chat with the four of them
         */
        const amount = 400;
        const comment = 'Yes, I am splitting a bill for $4 USD';
        const merchant = 'Yema Kitchen';
        let carlosChatReport: OnyxEntry<Report> = {
            reportID: rand64(),
            type: CONST.REPORT.TYPE.CHAT,
            participants: {[RORY_ACCOUNT_ID]: RORY_PARTICIPANT, [CARLOS_ACCOUNT_ID]: CARLOS_PARTICIPANT},
        };
        const carlosCreatedAction: OnyxEntry<ReportAction> = {
            reportActionID: rand64(),
            actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
            created: DateUtils.getDBTime(),
            reportID: carlosChatReport.reportID,
        };
        const julesIOUReportID = rand64();
        let julesChatReport: OnyxEntry<Report> = {
            reportID: rand64(),
            type: CONST.REPORT.TYPE.CHAT,
            iouReportID: julesIOUReportID,
            participants: {[RORY_ACCOUNT_ID]: RORY_PARTICIPANT, [JULES_ACCOUNT_ID]: JULES_PARTICIPANT},
        };
        const julesChatCreatedAction: OnyxEntry<ReportAction> = {
            reportActionID: rand64(),
            actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
            created: DateUtils.getDBTime(),
            reportID: julesChatReport.reportID,
        };
        const julesCreatedAction: OnyxEntry<ReportAction> = {
            reportActionID: rand64(),
            actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
            created: DateUtils.getDBTime(),
            reportID: julesIOUReportID,
        };
        jest.advanceTimersByTime(200);
        const julesExistingTransaction: OnyxEntry<Transaction> = {
            transactionID: rand64(),
            amount: 1000,
            comment: {
                comment: 'This is an existing transaction',
                attendees: [{email: 'text@expensify.com', displayName: 'Test User', avatarUrl: ''}],
            },
            created: DateUtils.getDBTime(),
            currency: '',
            merchant: '',
            reportID: '',
        };
        let julesIOUReport: OnyxEntry<Report> = {
            reportID: julesIOUReportID,
            chatReportID: julesChatReport.reportID,
            type: CONST.REPORT.TYPE.IOU,
            ownerAccountID: RORY_ACCOUNT_ID,
            managerID: JULES_ACCOUNT_ID,
            currency: CONST.CURRENCY.USD,
            total: julesExistingTransaction?.amount,
        };
        const julesExistingIOUAction: OnyxEntry<ReportAction> = {
            reportActionID: rand64(),
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            actorAccountID: RORY_ACCOUNT_ID,
            created: DateUtils.getDBTime(),
            originalMessage: {
                IOUTransactionID: julesExistingTransaction?.transactionID,
                amount: julesExistingTransaction?.amount ?? 0,
                currency: CONST.CURRENCY.USD,
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                participantAccountIDs: [RORY_ACCOUNT_ID, JULES_ACCOUNT_ID],
            },
            reportID: julesIOUReportID,
        };

        let carlosIOUReport: OnyxEntry<Report>;
        let carlosIOUAction: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>;
        let carlosIOUCreatedAction: OnyxEntry<ReportAction>;
        let carlosTransaction: OnyxEntry<Transaction>;

        let julesIOUAction: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>;
        let julesIOUCreatedAction: OnyxEntry<ReportAction>;
        let julesTransaction: OnyxEntry<Transaction>;

        let vitChatReport: OnyxEntry<Report>;
        let vitIOUReport: OnyxEntry<Report>;
        let vitCreatedAction: OnyxEntry<ReportAction>;
        let vitIOUAction: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>;
        let vitTransaction: OnyxEntry<Transaction>;

        let groupChat: OnyxEntry<Report>;
        let groupCreatedAction: OnyxEntry<ReportAction>;
        let groupIOUAction: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>;
        let groupTransaction: OnyxEntry<Transaction>;

        if (!carlosChatReport || !julesChatReport || !julesIOUReport || !carlosCreatedAction || !julesCreatedAction || !julesChatCreatedAction || !julesExistingIOUAction) {
            throw new Error('Expected initial split fixtures to be present.');
        }

        const reportCollectionDataSet = {
            [`${ONYXKEYS.COLLECTION.REPORT}${carlosChatReport.reportID}`]: carlosChatReport,
            [`${ONYXKEYS.COLLECTION.REPORT}${julesChatReport.reportID}`]: julesChatReport,
            [`${ONYXKEYS.COLLECTION.REPORT}${julesIOUReport.reportID}`]: julesIOUReport,
        } satisfies OnyxMergeCollectionInput<typeof ONYXKEYS.COLLECTION.REPORT>;

        const reportActionsCollectionDataSet = {
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${carlosCreatedAction.reportID}`]: {
                [carlosCreatedAction.reportActionID]: carlosCreatedAction,
            },
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${julesChatCreatedAction.reportID}`]: {
                [julesChatCreatedAction.reportActionID]: julesChatCreatedAction,
            },
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${julesCreatedAction.reportID}`]: {
                [julesCreatedAction.reportActionID]: julesCreatedAction,
                [julesExistingIOUAction.reportActionID]: julesExistingIOUAction,
            },
        } satisfies OnyxMergeCollectionInput<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>;

        return Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT, reportCollectionDataSet)
            .then(() => Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, reportActionsCollectionDataSet))
            .then(() => Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${julesExistingTransaction?.transactionID}`, julesExistingTransaction))
            .then(() => {
                // When we split a bill offline
                mockFetch?.pause?.();
                splitBill(
                    // TODO: Migrate after the backend accepts accountIDs
                    {
                        existingTransactionDraft: undefined,
                        personalDetailsByLogins: mockPersonalDetailsByLogins,
                        isVendorMatchingBetaEnabled: false,
                        getCurrencyDecimals: getCurrencyDecimalsLocal,
                        participants: [
                            [CARLOS_EMAIL, String(CARLOS_ACCOUNT_ID)],
                            [JULES_EMAIL, String(JULES_ACCOUNT_ID)],
                            [VIT_EMAIL, String(VIT_ACCOUNT_ID)],
                        ].map(([email, accountID]) => ({login: email, accountID: Number(accountID)})),
                        currentUserLogin: RORY_EMAIL,
                        currentUserAccountID: RORY_ACCOUNT_ID,
                        currentUserPersonalDetails,
                        amount,
                        comment,
                        currency: CONST.CURRENCY.USD,
                        merchant,
                        created: '',
                        tag: '',
                        existingSplitChatReportID: '',
                        isASAPSubmitBetaEnabled: false,
                        transactionViolations: {},
                        quickAction: undefined,
                        policyRecentlyUsedCurrencies: [],
                        policyRecentlyUsedTags: undefined,
                        personalDetails: mockPersonalDetails,
                        delegateAccountID: undefined,
                        isTrackIntentUser: false,
                        formatPhoneNumber,
                        participantsPolicyTags: {},
                        rules: undefined,
                    },
                );
                return waitForBatchedUpdates();
            })
            .then(
                () =>
                    new Promise<void>((resolve) => {
                        const connection = Onyx.connect({
                            key: ONYXKEYS.COLLECTION.REPORT,
                            callback: (allReports) => {
                                connection.unsubscribe();

                                // There should now be 10 reports
                                expect(Object.values(allReports ?? {}).length).toBe(10);

                                // 1. The chat report with Rory + Carlos
                                carlosChatReport = Object.values(allReports ?? {}).find((report) => report?.reportID === carlosChatReport?.reportID);
                                expect(isEmptyObject(carlosChatReport)).toBe(false);
                                expect(carlosChatReport?.pendingFields).toBeFalsy();

                                // 2. The IOU report with Rory + Carlos (new)
                                carlosIOUReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.IOU && report.managerID === CARLOS_ACCOUNT_ID);
                                expect(isEmptyObject(carlosIOUReport)).toBe(false);
                                expect(carlosIOUReport?.total).toBe(amount / 4);

                                // 3. The chat report with Rory + Jules
                                julesChatReport = Object.values(allReports ?? {}).find((report) => report?.reportID === julesChatReport?.reportID);
                                expect(isEmptyObject(julesChatReport)).toBe(false);
                                expect(julesChatReport?.pendingFields).toBeFalsy();

                                // 4. The IOU report with Rory + Jules
                                julesIOUReport = Object.values(allReports ?? {}).find((report) => report?.reportID === julesIOUReport?.reportID);
                                expect(isEmptyObject(julesIOUReport)).toBe(false);
                                expect(julesChatReport?.pendingFields).toBeFalsy();
                                expect(julesIOUReport?.total).toBe((julesExistingTransaction?.amount ?? 0) + amount / 4);

                                // 5. The chat report with Rory + Vit (new)
                                vitChatReport = Object.values(allReports ?? {}).find(
                                    (report) =>
                                        report?.type === CONST.REPORT.TYPE.CHAT && deepEqual(report.participants, {[RORY_ACCOUNT_ID]: RORY_PARTICIPANT, [VIT_ACCOUNT_ID]: VIT_PARTICIPANT}),
                                );
                                expect(isEmptyObject(vitChatReport)).toBe(false);
                                expect(vitChatReport?.pendingFields).toStrictEqual({createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD});

                                // 6. The IOU report with Rory + Vit (new)
                                vitIOUReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.IOU && report.managerID === VIT_ACCOUNT_ID);
                                expect(isEmptyObject(vitIOUReport)).toBe(false);
                                expect(vitIOUReport?.total).toBe(amount / 4);

                                // 7. The group chat with everyone
                                groupChat = Object.values(allReports ?? {}).find(
                                    (report) =>
                                        report?.type === CONST.REPORT.TYPE.CHAT &&
                                        deepEqual(report.participants, {
                                            [CARLOS_ACCOUNT_ID]: CARLOS_PARTICIPANT,
                                            [JULES_ACCOUNT_ID]: JULES_PARTICIPANT,
                                            [VIT_ACCOUNT_ID]: VIT_PARTICIPANT,
                                            [RORY_ACCOUNT_ID]: RORY_PARTICIPANT,
                                        }),
                                );
                                expect(isEmptyObject(groupChat)).toBe(false);
                                expect(groupChat?.pendingFields).toStrictEqual({createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD});

                                // The 1:1 chat reports and the IOU reports should be linked together
                                expect(carlosChatReport?.iouReportID).toBe(carlosIOUReport?.reportID);
                                expect(carlosIOUReport?.chatReportID).toBe(carlosChatReport?.reportID);
                                for (const participant of Object.values(carlosIOUReport?.participants ?? {})) {
                                    expect(participant.notificationPreference).toBe(CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN);
                                }

                                expect(julesChatReport?.iouReportID).toBe(julesIOUReport?.reportID);
                                expect(julesIOUReport?.chatReportID).toBe(julesChatReport?.reportID);

                                expect(vitChatReport?.iouReportID).toBe(vitIOUReport?.reportID);
                                expect(vitIOUReport?.chatReportID).toBe(vitChatReport?.reportID);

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

                                // There should be reportActions on all 7 chat reports + 3 IOU reports in each 1:1 chat
                                expect(Object.values(allReportActions ?? {}).length).toBe(10);

                                const carlosReportActions = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${carlosChatReport?.iouReportID}`];
                                const julesReportActions = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${julesChatReport?.iouReportID}`];
                                const vitReportActions = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${vitChatReport?.iouReportID}`];
                                const groupReportActions = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${groupChat?.reportID}`];

                                // Carlos DM should have two reportActions – the existing CREATED action and a pending IOU action
                                expect(Object.values(carlosReportActions ?? {}).length).toBe(2);
                                carlosIOUCreatedAction = Object.values(carlosReportActions ?? {}).find(
                                    (reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> => reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED,
                                );
                                carlosIOUAction = Object.values(carlosReportActions ?? {}).find((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                                    isMoneyRequestAction(reportAction),
                                );
                                const carlosOriginalMessage = carlosIOUAction ? getOriginalMessage(carlosIOUAction) : undefined;

                                expect(carlosIOUAction?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                                expect(carlosIOUAction?.reportID).toBe(carlosIOUReport?.reportID);
                                expect(carlosOriginalMessage?.comment).toBe(comment);
                                expect(carlosOriginalMessage?.type).toBe(CONST.IOU.REPORT_ACTION_TYPE.CREATE);
                                expect(Date.parse(carlosIOUCreatedAction?.created ?? '')).toBeLessThan(Date.parse(carlosIOUAction?.created ?? ''));

                                // Jules DM should have three reportActions, the existing CREATED action, the existing IOU action, and a new pending IOU action
                                expect(Object.values(julesReportActions ?? {}).length).toBe(3);
                                expect(julesReportActions?.[julesCreatedAction.reportActionID]).toStrictEqual(julesCreatedAction);
                                julesIOUCreatedAction = Object.values(julesReportActions ?? {}).find(
                                    (reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> => reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED,
                                );
                                julesIOUAction = Object.values(julesReportActions ?? {}).find(
                                    (reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                                        reportAction.reportActionID !== julesCreatedAction.reportActionID && reportAction.reportActionID !== julesExistingIOUAction.reportActionID,
                                );
                                const julesOriginalMessage = julesIOUAction ? getOriginalMessage(julesIOUAction) : undefined;

                                expect(julesIOUAction?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                                expect(julesIOUAction?.reportID).toBe(julesIOUReport?.reportID);
                                expect(julesOriginalMessage?.comment).toBe(comment);
                                expect(julesOriginalMessage?.type).toBe(CONST.IOU.REPORT_ACTION_TYPE.CREATE);
                                expect(Date.parse(julesIOUCreatedAction?.created ?? '')).toBeLessThan(Date.parse(julesIOUAction?.created ?? ''));

                                // Vit DM should have two reportActions – a pending CREATED action and a pending IOU action
                                expect(Object.values(vitReportActions ?? {}).length).toBe(2);
                                vitCreatedAction = Object.values(vitReportActions ?? {}).find(
                                    (reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> => reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED,
                                );
                                vitIOUAction = Object.values(vitReportActions ?? {}).find((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                                    isMoneyRequestAction(reportAction),
                                );
                                const vitOriginalMessage = vitIOUAction ? getOriginalMessage(vitIOUAction) : undefined;

                                expect(vitCreatedAction?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                                expect(vitIOUAction?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                                expect(vitIOUAction?.reportID).toBe(vitIOUReport?.reportID);
                                expect(vitOriginalMessage?.comment).toBe(comment);
                                expect(vitOriginalMessage?.type).toBe(CONST.IOU.REPORT_ACTION_TYPE.CREATE);
                                expect(Date.parse(vitCreatedAction?.created ?? '')).toBeLessThan(Date.parse(vitIOUAction?.created ?? ''));

                                // Group chat should have two reportActions – a pending CREATED action and a pending IOU action w/ type SPLIT
                                expect(Object.values(groupReportActions ?? {}).length).toBe(2);
                                groupCreatedAction = Object.values(groupReportActions ?? {}).find((reportAction) => reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED);
                                groupIOUAction = Object.values(groupReportActions ?? {}).find((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                                    isMoneyRequestAction(reportAction),
                                );
                                const groupOriginalMessage = groupIOUAction ? getOriginalMessage(groupIOUAction) : undefined;

                                expect(groupCreatedAction?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                                expect(groupIOUAction?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                                expect(groupOriginalMessage).not.toHaveProperty('IOUReportID');
                                expect(groupOriginalMessage?.type).toBe(CONST.IOU.REPORT_ACTION_TYPE.SPLIT);
                                expect(Date.parse(groupCreatedAction?.created ?? '')).toBeLessThanOrEqual(Date.parse(groupIOUAction?.created ?? ''));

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

                                /* There should be 5 transactions
                                 *   – one existing one with Jules
                                 *   - one for each of the three IOU reports
                                 *   - one on the group chat w/ deleted report
                                 */
                                expect(Object.values(allTransactions ?? {}).length).toBe(5);
                                expect(allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${julesExistingTransaction?.transactionID}`]).toBeTruthy();

                                carlosTransaction = Object.values(allTransactions ?? {}).find(
                                    (transaction) => carlosIOUAction && transaction?.transactionID === getOriginalMessage(carlosIOUAction)?.IOUTransactionID,
                                );
                                julesTransaction = Object.values(allTransactions ?? {}).find(
                                    (transaction) => julesIOUAction && transaction?.transactionID === getOriginalMessage(julesIOUAction)?.IOUTransactionID,
                                );
                                vitTransaction = Object.values(allTransactions ?? {}).find(
                                    (transaction) => vitIOUAction && transaction?.transactionID === getOriginalMessage(vitIOUAction)?.IOUTransactionID,
                                );
                                groupTransaction = Object.values(allTransactions ?? {}).find((transaction) => transaction?.reportID === CONST.REPORT.SPLIT_REPORT_ID);

                                expect(carlosTransaction?.reportID).toBe(carlosIOUReport?.reportID);
                                expect(julesTransaction?.reportID).toBe(julesIOUReport?.reportID);
                                expect(vitTransaction?.reportID).toBe(vitIOUReport?.reportID);
                                expect(groupTransaction).toBeTruthy();

                                expect(carlosTransaction?.amount).toBe(amount / 4);
                                expect(julesTransaction?.amount).toBe(amount / 4);
                                expect(vitTransaction?.amount).toBe(amount / 4);
                                expect(groupTransaction?.amount).toBe(amount);

                                expect(carlosTransaction?.comment?.comment).toBe(comment);
                                expect(julesTransaction?.comment?.comment).toBe(comment);
                                expect(vitTransaction?.comment?.comment).toBe(comment);
                                expect(groupTransaction?.comment?.comment).toBe(comment);

                                expect(carlosTransaction?.merchant).toBe(merchant);
                                expect(julesTransaction?.merchant).toBe(merchant);
                                expect(vitTransaction?.merchant).toBe(merchant);
                                expect(groupTransaction?.merchant).toBe(merchant);

                                expect(carlosTransaction?.comment?.source).toBe(CONST.IOU.TYPE.SPLIT);
                                expect(julesTransaction?.comment?.source).toBe(CONST.IOU.TYPE.SPLIT);
                                expect(vitTransaction?.comment?.source).toBe(CONST.IOU.TYPE.SPLIT);

                                expect(carlosTransaction?.comment?.originalTransactionID).toBe(groupTransaction?.transactionID);
                                expect(julesTransaction?.comment?.originalTransactionID).toBe(groupTransaction?.transactionID);
                                expect(vitTransaction?.comment?.originalTransactionID).toBe(groupTransaction?.transactionID);

                                expect(carlosTransaction?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                                expect(julesTransaction?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                                expect(vitTransaction?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                                expect(groupTransaction?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);

                                resolve();
                            },
                        });
                    }),
            )
            .then(
                () =>
                    new Promise<void>((resolve) => {
                        const connection = Onyx.connect({
                            key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                            callback: (allPersonalDetails) => {
                                connection.unsubscribe();
                                expect(allPersonalDetails).toMatchObject({
                                    [VIT_ACCOUNT_ID]: {
                                        accountID: VIT_ACCOUNT_ID,
                                        displayName: VIT_EMAIL,
                                        login: VIT_EMAIL,
                                    },
                                });
                                resolve();
                            },
                        });
                    }),
            )
            .then(mockFetch?.resume)
            .then(waitForNetworkPromises)
            .then(
                () =>
                    new Promise<void>((resolve) => {
                        const connection = Onyx.connect({
                            key: ONYXKEYS.COLLECTION.REPORT,
                            callback: (allReports) => {
                                connection.unsubscribe();
                                for (const report of Object.values(allReports ?? {})) {
                                    if (!report?.pendingFields) {
                                        continue;
                                    }
                                    for (const pendingField of Object.values(report?.pendingFields)) {
                                        expect(pendingField).toBeFalsy();
                                    }
                                }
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
                                for (const reportAction of Object.values(allReportActions ?? {})) {
                                    expect(reportAction?.pendingAction).toBeFalsy();
                                }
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
                                for (const transaction of Object.values(allTransactions ?? {})) {
                                    expect(transaction?.pendingAction).toBeFalsy();
                                }
                                resolve();
                            },
                        });
                    }),
            );
    });

    it('should update split chat report lastVisibleActionCreated to the report preview action', async () => {
        // Given a expense chat with no expenses
        const workspaceReportID = '1';
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${workspaceReportID}`, {reportID: workspaceReportID, isOwnPolicyExpenseChat: true});

        // When the user split bill on the workspace
        splitBill({
            existingTransactionDraft: undefined,
            personalDetailsByLogins: mockPersonalDetailsByLogins,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants: [{reportID: workspaceReportID}],
            currentUserLogin: RORY_EMAIL,
            currentUserAccountID: RORY_ACCOUNT_ID,
            currentUserPersonalDetails,
            comment: '',
            amount: 100,
            currency: CONST.CURRENCY.USD,
            merchant: 'test',
            created: '',
            existingSplitChatReportID: workspaceReportID,
            isASAPSubmitBetaEnabled: false,
            transactionViolations: {},
            quickAction: undefined,
            policyRecentlyUsedCurrencies: [],
            policyRecentlyUsedTags: undefined,
            personalDetails: mockPersonalDetails,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            participantsPolicyTags: {},
            rules: undefined,
        });

        await waitForBatchedUpdates();

        // Then the expense chat lastVisibleActionCreated should be updated to the report preview action created
        const reportPreviewAction = await new Promise<OnyxEntry<ReportAction>>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${workspaceReportID}`,
                callback: (reportActions) => {
                    connection.unsubscribe();
                    resolve(Object.values(reportActions ?? {}).find((action) => action.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW));
                },
            });
        });

        await new Promise<OnyxEntry<Report>>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT}${workspaceReportID}`,
                callback: (report) => {
                    connection.unsubscribe();
                    expect(report?.lastVisibleActionCreated).toBe(reportPreviewAction?.created);
                    resolve(report);
                },
            });
        });
    });

    it("should pass the current user's details to the search snapshot update when splitting a bill", async () => {
        // Given current user details with a display name and avatar that differ from the ones stored in Onyx
        const splitterPersonalDetails: CurrentUserPersonalDetails = {...currentUserPersonalDetails, displayName: 'Rory Splitter', avatar: 'https://example.com/rory-splitter.png'};
        const getSearchOnyxUpdateSpy = jest.spyOn(SearchUpdate, 'getSearchOnyxUpdate');

        // When the user splits a bill with another user
        splitBill({
            existingTransactionDraft: undefined,
            personalDetailsByLogins: mockPersonalDetailsByLogins,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants: [{accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL}],
            currentUserLogin: RORY_EMAIL,
            currentUserAccountID: RORY_ACCOUNT_ID,
            currentUserPersonalDetails: splitterPersonalDetails,
            comment: '',
            amount: 100,
            currency: CONST.CURRENCY.USD,
            merchant: 'test',
            created: '',
            isASAPSubmitBetaEnabled: false,
            transactionViolations: {},
            quickAction: undefined,
            policyRecentlyUsedCurrencies: [],
            policyRecentlyUsedTags: undefined,
            personalDetails: mockPersonalDetails,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            participantsPolicyTags: {},
            rules: undefined,
        });
        await waitForBatchedUpdates();

        // Then the search snapshot update gets the passed details rather than falling back to the ones stored in Onyx
        expect(getSearchOnyxUpdateSpy).toHaveBeenCalledWith(expect.objectContaining({currentUserPersonalDetails: splitterPersonalDetails}));
        getSearchOnyxUpdateSpy.mockRestore();
    });

    it('correctly sets quickAction', async () => {
        // Given a expense chat with no expenses
        const workspaceReportID = '1';
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${workspaceReportID}`, {reportID: workspaceReportID, isOwnPolicyExpenseChat: true});

        splitBill({
            existingTransactionDraft: undefined,
            personalDetailsByLogins: mockPersonalDetailsByLogins,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants: [{reportID: workspaceReportID}],
            currentUserLogin: RORY_EMAIL,
            currentUserAccountID: RORY_ACCOUNT_ID,
            currentUserPersonalDetails,
            comment: '',
            amount: 100,
            currency: CONST.CURRENCY.USD,
            merchant: 'test',
            created: '',
            existingSplitChatReportID: workspaceReportID,
            isASAPSubmitBetaEnabled: false,
            transactionViolations: {},
            quickAction: undefined,
            policyRecentlyUsedCurrencies: [],
            policyRecentlyUsedTags: undefined,
            personalDetails: mockPersonalDetails,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            participantsPolicyTags: {},
            rules: undefined,
        });

        await waitForBatchedUpdates();

        expect(await getOnyxValue(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE)).toHaveProperty('isFirstQuickAction', true);

        splitBill({
            existingTransactionDraft: undefined,
            personalDetailsByLogins: mockPersonalDetailsByLogins,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants: [{reportID: workspaceReportID}],
            currentUserLogin: RORY_EMAIL,
            currentUserAccountID: RORY_ACCOUNT_ID,
            currentUserPersonalDetails,
            comment: '',
            amount: 100,
            currency: CONST.CURRENCY.USD,
            merchant: 'test',
            created: '',
            existingSplitChatReportID: workspaceReportID,
            isASAPSubmitBetaEnabled: false,
            transactionViolations: {},
            quickAction: {action: CONST.QUICK_ACTIONS.SEND_MONEY, chatReportID: '456'},
            policyRecentlyUsedCurrencies: [],
            policyRecentlyUsedTags: undefined,
            personalDetails: mockPersonalDetails,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            participantsPolicyTags: {},
            rules: undefined,
        });
        await waitForBatchedUpdates();

        expect(await getOnyxValue(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE)).toMatchObject({
            action: CONST.QUICK_ACTIONS.SPLIT_MANUAL,
            isFirstQuickAction: false,
        });
    });

    it('merges policyRecentlyUsedCurrencies when splitting a bill', async () => {
        const initialCurrencies = [CONST.CURRENCY.USD];
        await Onyx.set(ONYXKEYS.RECENTLY_USED_CURRENCIES, initialCurrencies);

        splitBill({
            existingTransactionDraft: undefined,
            personalDetailsByLogins: mockPersonalDetailsByLogins,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants: [{accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL}],
            currentUserLogin: RORY_EMAIL,
            currentUserAccountID: RORY_ACCOUNT_ID,
            currentUserPersonalDetails,
            comment: '',
            amount: 100,
            currency: CONST.CURRENCY.EUR,
            merchant: 'test',
            created: '',
            existingSplitChatReportID: '',
            isASAPSubmitBetaEnabled: false,
            transactionViolations: {},
            quickAction: undefined,
            policyRecentlyUsedCurrencies: initialCurrencies,
            policyRecentlyUsedTags: undefined,
            personalDetails: mockPersonalDetails,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            participantsPolicyTags: {},
            rules: undefined,
        });

        await waitForBatchedUpdates();

        const recentlyUsedCurrencies = await getOnyxValue(ONYXKEYS.RECENTLY_USED_CURRENCIES);
        expect(recentlyUsedCurrencies).toEqual([CONST.CURRENCY.EUR, ...initialCurrencies]);
    });

    it('should update split chat report lastVisibleActionCreated to the latest IOU action when split bill in a DM', async () => {
        // Given a DM chat with no expenses
        const reportID = '1';
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
            reportID,
            type: CONST.REPORT.TYPE.CHAT,
            participants: {[RORY_ACCOUNT_ID]: RORY_PARTICIPANT, [CARLOS_ACCOUNT_ID]: CARLOS_PARTICIPANT},
        });

        // When the user split bill twice on the DM
        splitBill({
            existingTransactionDraft: undefined,
            personalDetailsByLogins: mockPersonalDetailsByLogins,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants: [{accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL}],
            currentUserLogin: RORY_EMAIL,
            currentUserAccountID: RORY_ACCOUNT_ID,
            currentUserPersonalDetails,
            comment: '',
            amount: 100,
            currency: CONST.CURRENCY.USD,
            merchant: 'test',
            created: '',
            existingSplitChatReportID: reportID,
            isASAPSubmitBetaEnabled: false,
            transactionViolations: {},
            quickAction: undefined,
            policyRecentlyUsedCurrencies: [],
            policyRecentlyUsedTags: undefined,
            personalDetails: mockPersonalDetails,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            participantsPolicyTags: {},
            rules: undefined,
        });

        await waitForBatchedUpdates();

        splitBill({
            existingTransactionDraft: undefined,
            personalDetailsByLogins: mockPersonalDetailsByLogins,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants: [{accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL}],
            currentUserLogin: RORY_EMAIL,
            currentUserAccountID: RORY_ACCOUNT_ID,
            currentUserPersonalDetails,
            comment: '',
            amount: 200,
            currency: CONST.CURRENCY.USD,
            merchant: 'test',
            created: '',
            existingSplitChatReportID: reportID,
            isASAPSubmitBetaEnabled: false,
            transactionViolations: {},
            quickAction: undefined,
            policyRecentlyUsedCurrencies: [],
            policyRecentlyUsedTags: undefined,
            personalDetails: mockPersonalDetails,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            participantsPolicyTags: {},
            rules: undefined,
        });

        await waitForBatchedUpdates();

        // Then the DM lastVisibleActionCreated should be updated to the second IOU action created
        const iouAction = await new Promise<OnyxEntry<ReportAction>>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
                callback: (reportActions) => {
                    connection.unsubscribe();
                    resolve(
                        Object.values(reportActions ?? {})
                            .filter((action) => isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.IOU))
                            .sort((a, b) => (a.created ?? '').localeCompare(b.created ?? ''))
                            .at(-1),
                    );
                },
            });
        });

        const report = await new Promise<OnyxEntry<Report>>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
                callback: (reportVal) => {
                    connection.unsubscribe();
                    resolve(reportVal);
                },
            });
        });
        expect(report?.lastVisibleActionCreated).toBe(iouAction?.created);
    });

    it('optimistic transaction should be merged with the draft transaction if it is a distance request', async () => {
        // Given a workspace expense chat and a draft split transaction
        const workspaceReportID = '1';
        const transactionAmount = 100;
        const draftTransaction = {
            amount: transactionAmount,
            currency: CONST.CURRENCY.USD,
            merchant: 'test',
            created: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
            splitShares: {
                [workspaceReportID]: {amount: 100},
            },
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${workspaceReportID}`, {reportID: workspaceReportID, isOwnPolicyExpenseChat: true});

        // When doing a distance split expense
        splitBill({
            existingTransactionDraft: {
                ...draftTransaction,
                transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
                reportID: workspaceReportID,
                comment: {},
            },
            personalDetailsByLogins: mockPersonalDetailsByLogins,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants: [{reportID: workspaceReportID}],
            currentUserLogin: RORY_EMAIL,
            currentUserAccountID: RORY_ACCOUNT_ID,
            currentUserPersonalDetails,
            existingSplitChatReportID: workspaceReportID,
            ...draftTransaction,
            comment: '',
            isASAPSubmitBetaEnabled: false,
            transactionViolations: {},
            quickAction: undefined,
            policyRecentlyUsedCurrencies: [],
            policyRecentlyUsedTags: undefined,
            personalDetails: mockPersonalDetails,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            participantsPolicyTags: {},
            rules: undefined,
        });

        await waitForBatchedUpdates();

        const optimisticTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
            const connection = Onyx.connect({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (transactions) => {
                    connection.unsubscribe();
                    resolve(Object.values(transactions ?? {}).find((transaction) => transaction?.amount === -(transactionAmount / 2)));
                },
            });
        });

        // Then the data from the transaction draft should be merged into the optimistic transaction
        expect(optimisticTransaction?.iouRequestType).toBe(CONST.IOU.REQUEST_TYPE.DISTANCE);
    });

    it('optimistic transaction should not be a distance request if there is no draft transaction', async () => {
        // Given a workspace expense chat and no draft transaction
        const workspaceReportID = '1';
        const transactionAmount = 100;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${workspaceReportID}`, {reportID: workspaceReportID, isOwnPolicyExpenseChat: true});

        // When doing a manual split expense
        splitBill({
            existingTransactionDraft: undefined,
            personalDetailsByLogins: mockPersonalDetailsByLogins,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants: [{reportID: workspaceReportID}],
            currentUserLogin: RORY_EMAIL,
            currentUserAccountID: RORY_ACCOUNT_ID,
            currentUserPersonalDetails,
            existingSplitChatReportID: workspaceReportID,
            amount: transactionAmount,
            currency: CONST.CURRENCY.USD,
            merchant: 'test',
            created: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
            splitShares: {
                [workspaceReportID]: {amount: transactionAmount},
            },
            comment: '',
            isASAPSubmitBetaEnabled: false,
            transactionViolations: {},
            quickAction: undefined,
            policyRecentlyUsedCurrencies: [],
            policyRecentlyUsedTags: undefined,
            personalDetails: mockPersonalDetails,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            participantsPolicyTags: {},
            rules: undefined,
        });

        await waitForBatchedUpdates();

        const optimisticTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
            const connection = Onyx.connect({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (transactions) => {
                    connection.unsubscribe();
                    resolve(Object.values(transactions ?? {}).find((transaction) => transaction?.amount === -(transactionAmount / 2)));
                },
            });
        });

        // Then the optimistic transaction is created as a non-distance request
        expect(optimisticTransaction).toBeDefined();
        expect(optimisticTransaction?.iouRequestType).not.toBe(CONST.IOU.REQUEST_TYPE.DISTANCE);
    });

    it("should update the notification preference of the report to ALWAYS if it's previously hidden", async () => {
        // Given a group chat with hidden notification preference
        const reportID = '1';
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
            reportID,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.GROUP,
            participants: {
                [RORY_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN},
                [CARLOS_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN},
            },
        });

        // When the user split bill on the group chat
        splitBill({
            existingTransactionDraft: undefined,
            personalDetailsByLogins: mockPersonalDetailsByLogins,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants: [{accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL}],
            currentUserLogin: RORY_EMAIL,
            currentUserAccountID: RORY_ACCOUNT_ID,
            currentUserPersonalDetails,
            comment: '',
            amount: 100,
            currency: CONST.CURRENCY.USD,
            merchant: 'test',
            created: '',
            existingSplitChatReportID: reportID,
            isASAPSubmitBetaEnabled: false,
            transactionViolations: {},
            quickAction: undefined,
            policyRecentlyUsedCurrencies: [],
            policyRecentlyUsedTags: undefined,
            personalDetails: mockPersonalDetails,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            participantsPolicyTags: {},
            rules: undefined,
        });

        await waitForBatchedUpdates();

        // Then the DM notification preference should be updated to ALWAYS
        const report = await new Promise<OnyxEntry<Report>>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
                callback: (reportVal) => {
                    connection.unsubscribe();
                    resolve(reportVal);
                },
            });
        });
        expect(report?.participants?.[RORY_ACCOUNT_ID].notificationPreference).toBe(CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS);
    });

    it('should update the policyRecentlyUsedTags when tag is provided', async () => {
        // Given a policy recently used tags
        const policyID = 'A';
        const transactionTag = 'new tag';
        const tagName = 'Tag';
        const policyRecentlyUsedTags: OnyxEntry<RecentlyUsedTags> = {
            [tagName]: ['old tag'],
        };

        const policyExpenseChat = {
            reportID: '2',
            policyID,
            isPolicyExpenseChat: true,
            isOwnPolicyExpenseChat: true,
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${policyExpenseChat.reportID}`, policyExpenseChat);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, {
            [tagName]: {name: tagName},
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS}${policyID}`, policyRecentlyUsedTags);

        // When doing a split bill
        splitBill({
            existingTransactionDraft: undefined,
            personalDetailsByLogins: mockPersonalDetailsByLogins,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants: [{isPolicyExpenseChat: true, policyID}],
            existingSplitChatReportID: policyExpenseChat.reportID,
            currentUserLogin: currentUserPersonalDetails.login ?? '',
            currentUserAccountID: currentUserPersonalDetails.accountID,
            currentUserPersonalDetails,
            amount: 1,
            created: '',
            comment: '',
            merchant: '',
            transactionViolations: undefined,
            category: undefined,
            tag: transactionTag,
            currency: CONST.CURRENCY.USD,
            taxCode: '',
            taxAmount: 0,
            isASAPSubmitBetaEnabled: false,
            policyRecentlyUsedTags,
            quickAction: {},
            policyRecentlyUsedCurrencies: [],
            personalDetails: mockPersonalDetails,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            participantsPolicyTags: {
                [policyID]: {
                    [tagName]: {
                        name: tagName,
                        required: false,
                        orderWeight: 0,
                        tags: {[tagName]: {name: tagName, enabled: true}},
                    },
                },
            },
            rules: undefined,
        });

        waitForBatchedUpdates();

        // Then the transaction tag should be added to the recently used tags collection
        const newPolicyRecentlyUsedTags: RecentlyUsedTags = await new Promise((resolve) => {
            const connection = Onyx.connectWithoutView({
                key: `${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS}${policyID}`,
                callback: (recentlyUsedTags) => {
                    resolve(recentlyUsedTags ?? {});
                    connection.unsubscribe();
                },
            });
        });
        expect(newPolicyRecentlyUsedTags[tagName].length).toBe(2);
        expect(newPolicyRecentlyUsedTags[tagName].at(0)).toBe(transactionTag);
    });

    it('the description should not be parsed again after completing the scan split bill without changing the description', async () => {
        const reportID = '1';
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
            reportID,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.GROUP,
            participants: {
                [RORY_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                [CARLOS_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            },
        });

        const participants: IOUParticipant[] = [{accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL}];
        const participantsPolicyTags = await getParticipantsPolicyTags(participants);

        // Start a scan split bill
        startSplitBill({
            isFirstSplitInBatch: true,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants: [{accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL}],
            currentUserLogin: RORY_EMAIL,
            currentUserAccountID: RORY_ACCOUNT_ID,
            comment: '# test',
            currency: CONST.CURRENCY.USD,
            existingSplitChatReportID: reportID,
            receipt: {},
            category: undefined,
            tag: undefined,
            taxCode: '',
            taxAmount: 0,
            quickAction: undefined,
            policyRecentlyUsedCurrencies: [],
            policyRecentlyUsedTags: undefined,
            participantsPolicyTags,
            delegateAccountID: undefined,
            formatPhoneNumber,
        });

        await waitForBatchedUpdates();

        let splitTransaction = await getScanSplitTransaction();
        const splitTransactionID = splitTransaction?.transactionID;

        // Then the description should be parsed correctly
        expect(splitTransaction?.comment?.comment).toBe('<h1>test</h1>');

        const updatedSplitTransaction = splitTransaction
            ? {
                  ...splitTransaction,
                  amount: 100,
              }
            : undefined;

        const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
        const iouAction = Object.values(reportActions ?? {}).find((action) => isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.IOU));

        expect(iouAction).toBeTruthy();

        // Complete this split bill without changing the description
        completeSplitBill({
            personalDetailsByLogins: mockPersonalDetailsByLogins,
            allReports: await getOnyxValue(ONYXKEYS.COLLECTION.REPORT),
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            chatReportID: reportID,
            reportAction: iouAction,
            updatedTransaction: updatedSplitTransaction,
            unmodifiedTransaction: await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID}`),
            sessionAccountID: RORY_ACCOUNT_ID,
            currentUserPersonalDetails,
            isASAPSubmitBetaEnabled: false,
            quickAction: undefined,
            transactionViolations: {},
            personalDetails: mockPersonalDetails,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            sessionEmail: RORY_EMAIL,
            formatPhoneNumber,
            rules: undefined,
            policyDraft: undefined,
        });

        await waitForBatchedUpdates();

        splitTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID}`);

        // Then the description should be the same since it was not changed
        expect(splitTransaction?.comment?.comment).toBe('<h1>test</h1>');
    });

    it('should stop treating the split as a scan request once it is completed while offline', async () => {
        // Given a scan split bill started offline, so it is marked as a scan request
        const reportID = '1';
        const {splitTransaction: startedSplitTransaction, iouAction} = await startScanSplitWhilePaused(reportID);
        let splitTransaction = startedSplitTransaction;
        const splitTransactionID = splitTransaction?.transactionID;
        const transactionBeforeCompleting = splitTransaction;
        expect(splitTransaction?.iouRequestType).toBe(CONST.IOU.REQUEST_TYPE.SCAN);

        // When the user fills the fields in by hand and completes the split while still offline
        completeSplitBill({
            personalDetailsByLogins: mockPersonalDetailsByLogins,
            allReports: await getOnyxValue(ONYXKEYS.COLLECTION.REPORT),
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            chatReportID: reportID,
            reportAction: iouAction,
            updatedTransaction: splitTransaction ? {...splitTransaction, amount: 100, modifiedAmount: 100, modifiedCurrency: CONST.CURRENCY.USD, isMerchantSet: true} : undefined,
            unmodifiedTransaction: await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID}`),
            sessionAccountID: RORY_ACCOUNT_ID,
            currentUserPersonalDetails,
            isASAPSubmitBetaEnabled: false,
            quickAction: undefined,
            transactionViolations: {},
            personalDetails: mockPersonalDetails,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            sessionEmail: RORY_EMAIL,
            formatPhoneNumber,
            rules: undefined,
            policyDraft: undefined,
        });

        await waitForBatchedUpdates();

        // Then the optimistic transaction is no longer a scan request, so the split details page renders the
        // manual layout right away instead of waiting for the server response to arrive
        splitTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID}`);
        expect(splitTransaction?.iouRequestType).toBe(CONST.IOU.REQUEST_TYPE.MANUAL);

        // When the CompleteSplitBill request fails
        mockFetch?.fail?.();
        await mockFetch?.resume?.();
        await waitForBatchedUpdates();

        // Then the split goes back to being a scan request so the user can retry from the original state, without the draft's typed-merchant flag, which a scan would read as an unconfirmed amount
        splitTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID}`);
        expect(splitTransaction?.iouRequestType).toBe(CONST.IOU.REQUEST_TYPE.SCAN);
        expect(splitTransaction?.isMerchantSet).toBeUndefined();
        expect(splitTransaction?.errors).toBeTruthy();
        expect(splitTransaction?.modifiedAmount).toBe(transactionBeforeCompleting?.modifiedAmount);
        expect(splitTransaction?.modifiedCurrency).toBe(transactionBeforeCompleting?.modifiedCurrency);
        expect(splitTransaction?.receipt?.state).toBe(CONST.IOU.RECEIPT_STATE.SCAN_READY);
    });

    it('should roll the split back to the unmodified transaction it is given when completing it fails', async () => {
        // Given a scan split bill started offline
        const reportID = '1';
        const {splitTransaction, iouAction} = await startScanSplitWhilePaused(reportID);
        const splitTransactionID = splitTransaction?.transactionID;

        // And an unmodified transaction from the caller whose merchant differs from the stored copy,
        // so the rollback shows which of the two the split goes back to
        const passedMerchant = 'Merchant from the caller';
        const unmodifiedTransaction = splitTransaction ? {...splitTransaction, merchant: passedMerchant} : undefined;

        // When the user changes the merchant, completes the split and the request fails
        completeSplitBill({
            personalDetailsByLogins: mockPersonalDetailsByLogins,
            allReports: await getOnyxValue(ONYXKEYS.COLLECTION.REPORT),
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            chatReportID: reportID,
            reportAction: iouAction,
            updatedTransaction: splitTransaction
                ? {...splitTransaction, amount: 100, modifiedAmount: 100, modifiedCurrency: CONST.CURRENCY.USD, merchant: 'Merchant typed by the user'}
                : undefined,
            unmodifiedTransaction,
            sessionAccountID: RORY_ACCOUNT_ID,
            currentUserPersonalDetails,
            isASAPSubmitBetaEnabled: false,
            quickAction: undefined,
            transactionViolations: {},
            personalDetails: mockPersonalDetails,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            sessionEmail: RORY_EMAIL,
            formatPhoneNumber,
            rules: undefined,
            policyDraft: undefined,
        });
        await waitForBatchedUpdates();
        mockFetch?.fail?.();
        await mockFetch?.resume?.();
        await waitForBatchedUpdates();

        // Then the merchant is restored from the passed-in transaction rather than the stored one
        const rolledBackTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID}`);
        expect(rolledBackTransaction?.merchant).toBe(passedMerchant);
    });

    it('creates a submitted expense report when completing a workspace split whose workspace draft has instant submit enabled', async () => {
        // Given a workspace expense chat whose workspace only exists as a draft with instant submit and approvals
        const policyID = 'complete_split_policy_draft';
        const expenseChatReportID = rand64();
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseChatReportID}`, {
            reportID: expenseChatReportID,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            policyID,
            isOwnPolicyExpenseChat: true,
            participants: {[RORY_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}},
        });
        await waitForBatchedUpdates();
        const policyDraft = createMock<Policy>({
            id: policyID,
            type: CONST.POLICY.TYPE.TEAM,
            autoReporting: true,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
        });

        // And a scanned split with that workspace whose amount was filled in by hand
        const splitTransaction: Transaction = {
            ...createRandomTransaction(1),
            reportID: CONST.REPORT.SPLIT_REPORT_ID,
            modifiedAmount: 100,
            modifiedCurrency: CONST.CURRENCY.USD,
            comment: {splits: [{email: RORY_EMAIL}, {email: 'workspace@expensify.com', policyID, chatReportID: expenseChatReportID}]},
        };
        const splitAction = createMock<ReportAction>({reportActionID: rand64(), actionName: CONST.REPORT.ACTIONS.TYPE.IOU});

        // When the split is completed without the ASAP submit beta
        completeSplitBill({
            personalDetailsByLogins: mockPersonalDetailsByLogins,
            allReports: await getOnyxValue(ONYXKEYS.COLLECTION.REPORT),
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            chatReportID: expenseChatReportID,
            reportAction: splitAction,
            updatedTransaction: splitTransaction,
            unmodifiedTransaction: await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransaction.transactionID}`),
            sessionAccountID: RORY_ACCOUNT_ID,
            currentUserPersonalDetails,
            isASAPSubmitBetaEnabled: false,
            quickAction: undefined,
            transactionViolations: {},
            personalDetails: mockPersonalDetails,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            sessionEmail: RORY_EMAIL,
            formatPhoneNumber,
            rules: undefined,
            policyDraft,
        });
        await waitForBatchedUpdates();

        // Then the new expense report for the workspace is submitted right away, because instant submit comes from the draft workspace settings
        const allReports = await getOnyxValue(ONYXKEYS.COLLECTION.REPORT);
        const expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE && report.policyID === policyID);
        expect(expenseReport).toMatchObject({
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });
    });

    it('reuses the existing 1:1 chat from the passed reports when completing a split with an individual participant', async () => {
        // Given Carlos has real personal details, so completeSplitBill looks for an existing 1:1 chat with him
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, mockPersonalDetails);
        await waitForBatchedUpdates();

        // And a 1:1 chat with Carlos that is only in the passed reports and not in Onyx, so a lookup that ignores the param can't find it
        const oneOnOneChatReportID = rand64();
        const oneOnOneChatReport: Report = {
            reportID: oneOnOneChatReportID,
            type: CONST.REPORT.TYPE.CHAT,
            participants: {
                [RORY_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                [CARLOS_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            },
        };

        // And a scanned split with Carlos whose amount was filled in by hand
        const splitTransaction: Transaction = {
            ...createRandomTransaction(1),
            reportID: CONST.REPORT.SPLIT_REPORT_ID,
            modifiedAmount: 100,
            modifiedCurrency: CONST.CURRENCY.USD,
            comment: {splits: [{email: RORY_EMAIL}, {email: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID}]},
        };
        const splitAction = createMock<ReportAction>({reportActionID: rand64(), actionName: CONST.REPORT.ACTIONS.TYPE.IOU});

        // When the split is completed with that chat in the passed reports
        completeSplitBill({
            personalDetailsByLogins: mockPersonalDetailsByLogins,
            allReports: {[`${ONYXKEYS.COLLECTION.REPORT}${oneOnOneChatReportID}`]: oneOnOneChatReport},
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            chatReportID: rand64(),
            reportAction: splitAction,
            updatedTransaction: splitTransaction,
            unmodifiedTransaction: undefined,
            sessionAccountID: RORY_ACCOUNT_ID,
            currentUserPersonalDetails,
            isASAPSubmitBetaEnabled: false,
            quickAction: undefined,
            transactionViolations: {},
            personalDetails: mockPersonalDetails,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            sessionEmail: RORY_EMAIL,
            formatPhoneNumber,
            rules: undefined,
            policyDraft: undefined,
        });
        await waitForBatchedUpdates();

        // Then Carlos's expense goes into that existing chat instead of a new optimistic one, which links it to the new IOU report
        const updatedOneOnOneChat = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${oneOnOneChatReportID}`);
        expect(updatedOneOnOneChat?.iouReportID).toBeTruthy();
    });

    it('should calculate proportional convertedAmount for split transactions with foreign currency', async () => {
        jest.setTimeout(10 * 1000);

        // Given: An expense report with AED currency and a USD transaction with convertedAmount
        const originalAmount = -1000;
        const originalConvertedAmount = -3673;
        const reportID = rand64();
        const originalTransactionID = rand64();

        const expenseReport: Report = {
            reportID,
            type: CONST.REPORT.TYPE.EXPENSE,
            currency: 'AED',
            ownerAccountID: RORY_ACCOUNT_ID,
            total: originalAmount,
        };

        const originalTransaction = createMock<Transaction>({
            transactionID: originalTransactionID,
            amount: originalAmount,
            modifiedAmount: '', // Empty string - the edge case that was causing the bug
            currency: 'USD',
            modifiedCurrency: '',
            convertedAmount: originalConvertedAmount,
            created: DateUtils.getDBTime(),
            merchant: 'Test Merchant',
            reportID,
            comment: {},
        });

        const transactionThread: Report = {
            reportID: rand64(),
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: reportID,
            parentReportActionID: rand64(),
        };

        const iouAction: ReportAction = {
            ...buildOptimisticIOUReportAction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: Math.abs(originalAmount),
                currency: 'USD',
                comment: '',
                participants: [],
                transactionID: originalTransactionID,
                iouReportID: reportID,
            }),
            childReportID: transactionThread.reportID,
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}`, transactionThread);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, {
            [iouAction.reportActionID]: iouAction,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, originalTransaction);

        const splitExpenses: SplitExpense[] = [
            {
                transactionID: rand64(),
                amount: -500,
                created: DateUtils.getDBTime(),
                merchant: 'Test Merchant',
            },
            {
                transactionID: rand64(),
                amount: -500,
                created: DateUtils.getDBTime(),
                merchant: 'Test Merchant',
            },
        ];

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (value) => {
                allTransactions = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (value) => {
                allReports = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
            callback: (value) => {
                allReportNameValuePairs = value;
            },
        });

        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(reportID);

        // When splitting the expense
        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID,
                originalTransactionID,
                splitExpenses,
                splitExpensesTotal: -1000,
            },
            searchContext: {
                currentSearchHash: -1,
            },
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: iouAction,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });

        await waitForBatchedUpdates();

        // Then each split transaction should have proportional convertedAmount
        // Formula: Math.round((originalConvertedAmount * splitAmount) / originalAmount)
        const expectedProportionalConvertedAmount = -1836;

        const splitTransactions = await new Promise<Transaction[]>((resolve) => {
            const connection = Onyx.connect({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (transactions) => {
                    connection.unsubscribe();
                    const splits = Object.values(transactions ?? {}).filter((t) => t?.transactionID !== originalTransactionID && t?.comment?.originalTransactionID === originalTransactionID);
                    resolve(splits.filter((split): split is Transaction => split != null));
                },
            });
        });

        expect(splitTransactions.length).toBe(2);

        for (const splitTransaction of splitTransactions) {
            expect(splitTransaction.convertedAmount).toBe(expectedProportionalConvertedAmount);
        }
    });

    it('should use personalDetails parameter to create split transactions', async () => {
        // Given a DM chat and personalDetails passed explicitly
        const reportID = '1';
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
            reportID,
            type: CONST.REPORT.TYPE.CHAT,
            participants: {[RORY_ACCOUNT_ID]: RORY_PARTICIPANT, [CARLOS_ACCOUNT_ID]: CARLOS_PARTICIPANT},
        });

        const testPersonalDetails: PersonalDetailsList = {
            [RORY_ACCOUNT_ID]: {
                accountID: RORY_ACCOUNT_ID,
                login: RORY_EMAIL,
                displayName: 'Rory Test',
            },
            [CARLOS_ACCOUNT_ID]: {
                accountID: CARLOS_ACCOUNT_ID,
                login: CARLOS_EMAIL,
                displayName: 'Carlos Test',
            },
        };
        const testPersonalDetailsByLogins = buildPersonalDetailsByLogin(testPersonalDetails);

        // When splitting a bill with explicit personalDetails
        splitBill({
            existingTransactionDraft: undefined,
            personalDetailsByLogins: testPersonalDetailsByLogins,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants: [{accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL}],
            currentUserLogin: RORY_EMAIL,
            currentUserAccountID: RORY_ACCOUNT_ID,
            currentUserPersonalDetails,
            comment: '',
            amount: 300,
            currency: CONST.CURRENCY.USD,
            merchant: 'personalDetails test',
            created: '',
            existingSplitChatReportID: reportID,
            isASAPSubmitBetaEnabled: false,
            transactionViolations: {},
            quickAction: undefined,
            policyRecentlyUsedCurrencies: [],
            policyRecentlyUsedTags: undefined,
            personalDetails: testPersonalDetails,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            participantsPolicyTags: {},
            rules: undefined,
        });

        await waitForBatchedUpdates();

        // Then the split should be created successfully with the correct amount
        const transactions = await new Promise<OnyxCollection<Transaction>>((resolve) => {
            const connection = Onyx.connect({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (value) => {
                    connection.unsubscribe();
                    resolve(value);
                },
            });
        });

        const splitTransactions = Object.values(transactions ?? {}).filter((t) => t?.merchant === 'personalDetails test');
        expect(splitTransactions.length).toBeGreaterThan(0);
    });

    it('should create split bill with personalDetails containing all participants', async () => {
        // Given personal details for multiple participants
        const participantPersonalDetails: PersonalDetailsList = {
            [RORY_ACCOUNT_ID]: {
                accountID: RORY_ACCOUNT_ID,
                login: RORY_EMAIL,
                displayName: 'Rory',
            },
            [CARLOS_ACCOUNT_ID]: {
                accountID: CARLOS_ACCOUNT_ID,
                login: CARLOS_EMAIL,
                displayName: 'Carlos',
            },
            [JULES_ACCOUNT_ID]: {
                accountID: JULES_ACCOUNT_ID,
                login: JULES_EMAIL,
                displayName: 'Jules',
            },
        };
        const participantPersonalDetailsByLogins = buildPersonalDetailsByLogin(participantPersonalDetails);

        // When splitting a bill among multiple participants with explicit personalDetails
        splitBill({
            existingTransactionDraft: undefined,
            personalDetailsByLogins: participantPersonalDetailsByLogins,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants: [
                {accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL},
                {accountID: JULES_ACCOUNT_ID, login: JULES_EMAIL},
            ],
            currentUserLogin: RORY_EMAIL,
            currentUserAccountID: RORY_ACCOUNT_ID,
            currentUserPersonalDetails,
            comment: 'multi-participant split',
            amount: 600,
            currency: CONST.CURRENCY.USD,
            merchant: 'multi split merchant',
            created: '',
            existingSplitChatReportID: '',
            isASAPSubmitBetaEnabled: false,
            transactionViolations: {},
            quickAction: undefined,
            policyRecentlyUsedCurrencies: [],
            policyRecentlyUsedTags: undefined,
            personalDetails: participantPersonalDetails,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            participantsPolicyTags: {},
            rules: undefined,
        });

        await waitForBatchedUpdates();

        // Then reports and transactions should be created
        const allReports = await new Promise<OnyxCollection<Report>>((resolve) => {
            const connection = Onyx.connect({
                key: ONYXKEYS.COLLECTION.REPORT,
                callback: (reports) => {
                    connection.unsubscribe();
                    resolve(reports);
                },
            });
        });

        // There should be reports created for the split
        expect(Object.values(allReports ?? {}).length).toBeGreaterThan(0);

        const transactions = await new Promise<OnyxCollection<Transaction>>((resolve) => {
            const connection = Onyx.connect({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (value) => {
                    connection.unsubscribe();
                    resolve(value);
                },
            });
        });

        const splitTransactions = Object.values(transactions ?? {}).filter((t) => t?.merchant === 'multi split merchant');
        expect(splitTransactions.length).toBeGreaterThan(0);
    });

    it('should pass personalDetails to completeSplitBill and create split transactions', async () => {
        // Given a group chat report and a started split bill
        const reportID = '1';
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
            reportID,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.GROUP,
            participants: {
                [RORY_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                [CARLOS_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            },
        });

        const participants: IOUParticipant[] = [{accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL}];
        const participantsPolicyTags = await getParticipantsPolicyTags(participants);

        startSplitBill({
            isFirstSplitInBatch: true,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants,
            currentUserLogin: RORY_EMAIL,
            currentUserAccountID: RORY_ACCOUNT_ID,
            comment: 'completeSplitBill personalDetails test',
            receipt: {source: 'abc', state: CONST.IOU.RECEIPT_STATE.SCAN_READY},
            existingSplitChatReportID: reportID,
            billable: false,
            reimbursable: true,
            category: '',
            tag: '',
            currency: CONST.CURRENCY.USD,
            taxCode: '',
            taxAmount: 0,
            policyRecentlyUsedCategories: undefined,
            policyRecentlyUsedTags: undefined,
            quickAction: undefined,
            policyRecentlyUsedCurrencies: [],
            participantsPolicyTags,
            delegateAccountID: undefined,
            formatPhoneNumber,
        });

        await waitForBatchedUpdates();

        // Find the split transaction
        const allTransactions = await new Promise<OnyxCollection<Transaction>>((resolve) => {
            const connection = Onyx.connect({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (transactions) => {
                    connection.unsubscribe();
                    resolve(transactions);
                },
            });
        });

        const splitTransaction = Object.values(allTransactions ?? {}).find((t) => t?.comment?.comment === 'completeSplitBill personalDetails test');
        expect(splitTransaction).toBeTruthy();

        // Find the IOU action
        const allReportActions = await new Promise<OnyxCollection<Record<string, ReportAction>>>((resolve) => {
            const connection = Onyx.connect({
                key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                callback: (actions) => {
                    connection.unsubscribe();
                    resolve(actions);
                },
            });
        });

        const reportActions = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`];
        const iouAction = Object.values(reportActions ?? {}).find((action) => isMoneyRequestAction(action));
        expect(iouAction).toBeTruthy();

        // When completing the split bill with explicit personalDetails
        const updatedSplitTransaction: OnyxEntry<Transaction> = splitTransaction
            ? {
                  ...splitTransaction,
                  amount: -200,
                  currency: CONST.CURRENCY.USD,
                  merchant: 'completeSplitBill test merchant',
              }
            : undefined;

        const completeSplitPersonalDetails: PersonalDetailsList = {
            [RORY_ACCOUNT_ID]: {
                accountID: RORY_ACCOUNT_ID,
                login: RORY_EMAIL,
                displayName: 'Rory Complete',
            },
            [CARLOS_ACCOUNT_ID]: {
                accountID: CARLOS_ACCOUNT_ID,
                login: CARLOS_EMAIL,
                displayName: 'Carlos Complete',
            },
        };
        const completeSplitPersonalDetailsByLogins = buildPersonalDetailsByLogin(completeSplitPersonalDetails);

        completeSplitBill({
            personalDetailsByLogins: completeSplitPersonalDetailsByLogins,
            allReports: await getOnyxValue(ONYXKEYS.COLLECTION.REPORT),
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            chatReportID: reportID,
            reportAction: iouAction,
            updatedTransaction: updatedSplitTransaction,
            unmodifiedTransaction: await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransaction?.transactionID}`),
            sessionAccountID: RORY_ACCOUNT_ID,
            currentUserPersonalDetails,
            isASAPSubmitBetaEnabled: false,
            quickAction: undefined,
            transactionViolations: {},
            personalDetails: completeSplitPersonalDetails,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            sessionEmail: RORY_EMAIL,
            formatPhoneNumber,
            rules: undefined,
            policyDraft: undefined,
        });

        await waitForBatchedUpdates();

        // Then the split transaction should be updated
        const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransaction?.transactionID}`);
        expect(updatedTransaction).toBeTruthy();
        expect(updatedTransaction?.merchant).toBe('completeSplitBill test merchant');
    });
});

describe('startSplitBill', () => {
    it('builds the split chat under the UI-provided optimisticSplitChatReportID when no chat exists yet', async () => {
        const brandNewParticipantAccountID = 987321;
        const participants: IOUParticipant[] = [{accountID: brandNewParticipantAccountID, login: 'brand-new-scan@test.com'}];
        const optimisticSplitChatReportID = 'optimistic-scan-split-chat';

        startSplitBill({
            isFirstSplitInBatch: true,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants,
            currentUserLogin: currentUserPersonalDetails.login ?? '',
            currentUserAccountID: currentUserPersonalDetails.accountID,
            comment: '',
            receipt: {},
            category: undefined,
            tag: undefined,
            currency: CONST.CURRENCY.USD,
            taxCode: '',
            taxAmount: 0,
            optimisticSplitChatReportID,
            policyRecentlyUsedTags: undefined,
            quickAction: {},
            policyRecentlyUsedCurrencies: [],
            participantsPolicyTags: {},
            delegateAccountID: undefined,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        const splitChatReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${optimisticSplitChatReportID}`);
        expect(splitChatReport?.reportID).toBe(optimisticSplitChatReportID);
    });

    it('sends the entered amount, merchant and date with StartSplitBill and shows them on the optimistic split', async () => {
        // Given a scan split whose amount, merchant and date the user typed in on the confirmation page
        const participants: IOUParticipant[] = [{accountID: 987330, login: 'entered-fields@test.com'}];
        const optimisticSplitChatReportID = 'optimistic-entered-fields-chat';
        const writeWhenReadySpy = jest.spyOn(APIlib, 'writeWhenReady');

        // When the split is started with those values
        startSplitBill({
            isFirstSplitInBatch: true,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants,
            currentUserLogin: currentUserPersonalDetails.login ?? '',
            currentUserAccountID: currentUserPersonalDetails.accountID,
            comment: '',
            receipt: {source: 'file://receipt.jpg'},
            category: undefined,
            tag: undefined,
            currency: CONST.CURRENCY.EUR,
            amount: 3000,
            merchant: 'Bakery',
            created: '2026-09-01',
            taxCode: '',
            taxAmount: 0,
            optimisticSplitChatReportID,
            policyRecentlyUsedTags: undefined,
            quickAction: {},
            policyRecentlyUsedCurrencies: [],
            participantsPolicyTags: {},
            delegateAccountID: undefined,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // Then the values go out with StartSplitBill itself rather than through a CompleteSplitBill afterwards
        const startSplitBillCall = writeWhenReadySpy.mock.calls.find(([command]) => command === WRITE_COMMANDS.START_SPLIT_BILL);
        const hasCompleteSplitBillCall = writeWhenReadySpy.mock.calls.some(([command]) => command === WRITE_COMMANDS.COMPLETE_SPLIT_BILL);
        writeWhenReadySpy.mockRestore();
        expect(startSplitBillCall?.[1]).toEqual(expect.objectContaining({amount: 3000, currency: CONST.CURRENCY.EUR, merchant: 'Bakery', created: '2026-09-01'}));
        expect(hasCompleteSplitBillCall).toBe(false);

        // And the optimistic split carries them too, with the receipt kept as an attachment instead of shown as scanning
        const startSplitBillParams: unknown = startSplitBillCall?.[1];
        const transactionID = isObject(startSplitBillParams) && typeof startSplitBillParams.transactionID === 'string' ? startSplitBillParams.transactionID : undefined;
        const splitTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
        expect(splitTransaction?.amount).toBe(3000);
        expect(splitTransaction?.merchant).toBe('Bakery');
        expect(splitTransaction?.created).toBe('2026-09-01');
        expect(splitTransaction?.receipt?.state).toBe(CONST.IOU.RECEIPT_STATE.OPEN);
    });

    it('builds the group split chat under the UI-provided optimisticSplitChatReportID for multiple participants', async () => {
        const participants: IOUParticipant[] = [
            {accountID: 987322, login: 'brand-new-group-1@test.com'},
            {accountID: 987323, login: 'brand-new-group-2@test.com'},
        ];
        const optimisticSplitChatReportID = 'optimistic-scan-group-chat';

        startSplitBill({
            isFirstSplitInBatch: true,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants,
            currentUserLogin: currentUserPersonalDetails.login ?? '',
            currentUserAccountID: currentUserPersonalDetails.accountID,
            comment: '',
            receipt: {},
            category: undefined,
            tag: undefined,
            currency: CONST.CURRENCY.USD,
            taxCode: '',
            taxAmount: 0,
            optimisticSplitChatReportID,
            policyRecentlyUsedTags: undefined,
            quickAction: {},
            policyRecentlyUsedCurrencies: [],
            participantsPolicyTags: {},
            delegateAccountID: undefined,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        const splitChatReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${optimisticSplitChatReportID}`);
        expect(splitChatReport?.reportID).toBe(optimisticSplitChatReportID);
        expect(splitChatReport?.chatType).toBe(CONST.REPORT.CHAT_TYPE.GROUP);
    });

    it('keeps every scan when several receipts are split into one new group chat', async () => {
        const participants: IOUParticipant[] = [
            {accountID: 987400, login: 'multi-scan-1@test.com'},
            {accountID: 987401, login: 'multi-scan-2@test.com'},
        ];
        const optimisticSplitChatReportID = 'optimistic-multi-scan-chat';
        const baseParams = {
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants,
            currentUserLogin: currentUserPersonalDetails.login ?? '',
            currentUserAccountID: currentUserPersonalDetails.accountID,
            receipt: {},
            category: undefined,
            tag: undefined,
            currency: CONST.CURRENCY.USD,
            taxCode: '',
            taxAmount: 0,
            optimisticSplitChatReportID,
            policyRecentlyUsedTags: undefined,
            quickAction: {},
            policyRecentlyUsedCurrencies: [],
            participantsPolicyTags: {},
            delegateAccountID: undefined,
            formatPhoneNumber,
        };

        // Fire back-to-back like the scan loop, before the first write lands. Awaiting between would mask the overwrite.
        startSplitBill({...baseParams, comment: 'first scan', isFirstSplitInBatch: true});
        startSplitBill({...baseParams, comment: 'second scan', isFirstSplitInBatch: false});
        await waitForBatchedUpdates();

        const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticSplitChatReportID}`);
        const actions = Object.values(reportActions ?? {});
        const splitActions = actions.filter((action) => isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.IOU) && getOriginalMessage(action)?.type === CONST.IOU.REPORT_ACTION_TYPE.SPLIT);
        const createdActions = actions.filter((action) => isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.CREATED));

        expect(splitActions).toHaveLength(2);
        expect(createdActions).toHaveLength(1);
    });

    it('creates the chat for a later split that was given no optimistic chat ID, rather than merging into one nothing created', async () => {
        const participants: IOUParticipant[] = [
            {accountID: 987500, login: 'orphan-guard-1@test.com'},
            {accountID: 987501, login: 'orphan-guard-2@test.com'},
        ];

        // isFirstSplitInBatch:false says "the chat already exists", but with no ID there is no such chat, so this split has to create its own.
        startSplitBill({
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants,
            currentUserLogin: currentUserPersonalDetails.login ?? '',
            currentUserAccountID: currentUserPersonalDetails.accountID,
            comment: 'orphan guard',
            receipt: {},
            category: undefined,
            tag: undefined,
            currency: CONST.CURRENCY.USD,
            taxCode: '',
            taxAmount: 0,
            policyRecentlyUsedTags: undefined,
            quickAction: {},
            policyRecentlyUsedCurrencies: [],
            participantsPolicyTags: {},
            delegateAccountID: undefined,
            formatPhoneNumber,
            isFirstSplitInBatch: false,
        });
        await waitForBatchedUpdates();

        const allReportActions = await getOnyxValue(ONYXKEYS.COLLECTION.REPORT_ACTIONS);
        const splitChatActions = Object.values(allReportActions ?? {}).find((reportActions) =>
            Object.values(reportActions ?? {}).some((action) => isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.IOU) && getOriginalMessage(action)?.comment === 'orphan guard'),
        );
        const createdActions = Object.values(splitChatActions ?? {}).filter((action) => isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.CREATED));

        expect(createdActions).toHaveLength(1);
    });

    it('should update the policyRecentlyUsedTags when tag is provided', async () => {
        // Given a policy recently used tags
        const policyID = 'A';
        const transactionTag = 'new tag';
        const tagName = 'Tag';
        const policyRecentlyUsedTags: OnyxEntry<RecentlyUsedTags> = {
            [tagName]: ['old tag'],
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, {
            [tagName]: {name: tagName},
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS}${policyID}`, policyRecentlyUsedTags);

        const participants: IOUParticipant[] = [{isPolicyExpenseChat: true, policyID}];
        const participantsPolicyTags = await getParticipantsPolicyTags(participants);

        // When doing a split bill with a receipt
        startSplitBill({
            isFirstSplitInBatch: true,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants,
            currentUserLogin: currentUserPersonalDetails.login ?? '',
            currentUserAccountID: currentUserPersonalDetails.accountID,
            comment: '',
            receipt: {},
            category: undefined,
            tag: transactionTag,
            currency: CONST.CURRENCY.USD,
            taxCode: '',
            taxAmount: 0,
            policyRecentlyUsedTags,
            quickAction: {},
            policyRecentlyUsedCurrencies: [],
            participantsPolicyTags,
            delegateAccountID: undefined,
            formatPhoneNumber,
        });

        waitForBatchedUpdates();

        // Then the transaction tag should be added to the recently used tags collection
        const newPolicyRecentlyUsedTags: RecentlyUsedTags = await new Promise((resolve) => {
            const connection = Onyx.connectWithoutView({
                key: `${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS}${policyID}`,
                callback: (recentlyUsedTags) => {
                    resolve(recentlyUsedTags ?? {});
                    connection.unsubscribe();
                },
            });
        });
        expect(newPolicyRecentlyUsedTags[tagName].length).toBe(2);
        expect(newPolicyRecentlyUsedTags[tagName].at(0)).toBe(transactionTag);
    });

    it('creates the split transaction in Onyx with correct values', async () => {
        // Given a participant
        const policyID = 'A';
        const testComment = 'Test split comment';
        const testCategory = 'Food';
        const testCurrency = CONST.CURRENCY.USD;

        const participants: IOUParticipant[] = [{isPolicyExpenseChat: true, policyID, accountID: RORY_ACCOUNT_ID}];
        const participantsPolicyTags = await getParticipantsPolicyTags(participants);

        // When starting a split bill
        startSplitBill({
            isFirstSplitInBatch: true,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants,
            currentUserLogin: currentUserPersonalDetails.login ?? '',
            currentUserAccountID: currentUserPersonalDetails.accountID,
            comment: testComment,
            receipt: {},
            category: testCategory,
            tag: '',
            currency: testCurrency,
            taxCode: '',
            taxAmount: 0,
            quickAction: undefined,
            policyRecentlyUsedCurrencies: [],
            policyRecentlyUsedTags: undefined,
            participantsPolicyTags,
            delegateAccountID: undefined,
            formatPhoneNumber,
        });

        await waitForBatchedUpdates();

        // Then the transaction should be created in Onyx with correct values
        const createdTransaction = await getScanSplitTransaction();
        expect(createdTransaction).toBeDefined();
        expect(createdTransaction?.transactionID).toBeDefined();
        expect(createdTransaction?.comment?.comment).toBe(testComment);
        expect(createdTransaction?.category).toBe(testCategory);
        expect(createdTransaction?.currency).toBe(testCurrency);
        expect(createdTransaction?.merchant).toBe(CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT);
        expect(createdTransaction?.reportID).toBe(CONST.REPORT.SPLIT_REPORT_ID);
    });

    it('should update NVP_QUICK_ACTION_GLOBAL_CREATE with SPLIT_SCAN action', async () => {
        // Given an existing quick action
        const policyID = 'B';
        const existingQuickAction = {
            action: CONST.QUICK_ACTIONS.REQUEST_MANUAL,
            chatReportID: '12345',
        };

        await Onyx.merge(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE, existingQuickAction);

        const participants: IOUParticipant[] = [{isPolicyExpenseChat: true, policyID, accountID: RORY_ACCOUNT_ID}];
        const participantsPolicyTags = await getParticipantsPolicyTags(participants);

        // When starting a split bill
        startSplitBill({
            isFirstSplitInBatch: true,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants,
            currentUserLogin: currentUserPersonalDetails.login ?? '',
            currentUserAccountID: currentUserPersonalDetails.accountID,
            comment: '',
            receipt: {},
            category: '',
            tag: '',
            currency: CONST.CURRENCY.USD,
            taxCode: '',
            taxAmount: 0,
            quickAction: existingQuickAction,
            policyRecentlyUsedCurrencies: [],
            policyRecentlyUsedTags: undefined,
            participantsPolicyTags,
            delegateAccountID: undefined,
            formatPhoneNumber,
        });

        await waitForBatchedUpdates();

        // Then NVP_QUICK_ACTION_GLOBAL_CREATE should be updated with SPLIT_SCAN action
        const quickAction = await getOnyxValue(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE);
        expect(quickAction?.action).toBe(CONST.QUICK_ACTIONS.SPLIT_SCAN);
        expect(quickAction?.chatReportID).toBeDefined();
        expect(quickAction?.isFirstQuickAction).toBe(false);
    });
});

describe('updateSplitTransactionsFromSplitExpensesFlow', () => {
    it('should delete the original transaction thread report', async () => {
        const expenseReport: Report = {
            ...createRandomReport(1, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
        };
        const transaction: Transaction = {
            amount: 100,
            currency: 'USD',
            transactionID: '1',
            reportID: expenseReport.reportID,
            created: DateUtils.getDBTime(),
            merchant: 'test',
        };
        const transactionThread: Report = {
            ...createRandomReport(2, undefined),
        };
        const iouAction: ReportAction = {
            ...buildOptimisticIOUReportAction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: transaction.amount,
                currency: transaction.currency,
                comment: '',
                participants: [],
                transactionID: transaction.transactionID,
                iouReportID: expenseReport.reportID,
            }),
            childReportID: transactionThread.reportID,
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}`, transactionThread);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, {
            [iouAction.reportActionID]: iouAction,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
        const draftTransaction: OnyxEntry<Transaction> = {
            ...transaction,
            comment: {
                originalTransactionID: transaction.transactionID,
            },
        };

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (value) => {
                allTransactions = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (value) => {
                allReports = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
            callback: (value) => {
                allReportNameValuePairs = value;
            },
        });

        const reportID = draftTransaction?.reportID ?? String(CONST.DEFAULT_NUMBER_ID);
        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(reportID);

        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID,
                originalTransactionID: draftTransaction?.comment?.originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                splitExpenses: draftTransaction?.comment?.splitExpenses ?? [],
                splitExpensesTotal: draftTransaction?.comment?.splitExpensesTotal,
            },
            searchContext: {
                currentSearchHash: -2,
            },
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: iouAction,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });

        await waitForBatchedUpdates();

        const originalTransactionThread = await new Promise<OnyxEntry<Report>>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT}${iouAction.childReportID}`,
                callback: (val) => {
                    connection.unsubscribe();
                    resolve(val);
                },
            });
        });
        expect(originalTransactionThread).toBe(undefined);
    });

    it('should remove the original transaction from the search snapshot data', async () => {
        // Given a single expense
        const expenseReport: Report = {
            ...createRandomReport(1, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
        };
        const transaction: Transaction = {
            amount: 100,
            currency: 'USD',
            transactionID: '1',
            reportID: expenseReport.reportID,
            created: DateUtils.getDBTime(),
            merchant: 'test',
        };
        const transactionThread: Report = {
            ...createRandomReport(2, undefined),
        };
        const iouAction: ReportAction = {
            ...buildOptimisticIOUReportAction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: transaction.amount,
                currency: transaction.currency,
                comment: '',
                participants: [],
                transactionID: transaction.transactionID,
                iouReportID: expenseReport.reportID,
            }),
            childReportID: transactionThread.reportID,
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}`, transactionThread);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, {
            [iouAction.reportActionID]: iouAction,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
        const draftTransaction: OnyxEntry<Transaction> = {
            ...transaction,
            comment: {
                originalTransactionID: transaction.transactionID,
            },
        };

        // When splitting the expense
        const hash = 1;

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (value) => {
                allTransactions = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (value) => {
                allReports = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
            callback: (value) => {
                allReportNameValuePairs = value;
            },
        });

        const reportID = draftTransaction?.reportID ?? String(CONST.DEFAULT_NUMBER_ID);
        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(reportID);

        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID,
                originalTransactionID: draftTransaction?.comment?.originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                splitExpenses: draftTransaction?.comment?.splitExpenses ?? [],
                splitExpensesTotal: draftTransaction?.comment?.splitExpensesTotal,
            },
            searchContext: {
                currentSearchHash: hash,
            },
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });

        await waitForBatchedUpdates();

        // Then the original expense/transaction should be removed from the search snapshot data
        const searchSnapshot = await new Promise<OnyxEntry<SearchResults>>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`,
                callback: (val) => {
                    connection.unsubscribe();
                    resolve(val);
                },
            });
        });
        expect(searchSnapshot?.data[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]).toBe(undefined);
    });

    it('should add split transactions optimistically on search snapshot when current search filter is on unapprovedCash', async () => {
        const chatReport: Report = createRandomReport(7, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
        // Given a single expense
        const expenseReport: Report = {
            ...createRandomReport(1, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            chatReportID: chatReport.reportID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };
        const transaction: Transaction = {
            amount: 100,
            currency: 'USD',
            transactionID: '1',
            reportID: expenseReport.reportID,
            created: DateUtils.getDBTime(),
            merchant: 'test',
        };
        const transactionThread: Report = {
            ...createRandomReport(2, undefined),
        };
        const iouAction: ReportAction = {
            ...buildOptimisticIOUReportAction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: transaction.amount,
                currency: transaction.currency,
                comment: '',
                participants: [],
                transactionID: transaction.transactionID,
                iouReportID: expenseReport.reportID,
            }),
            childReportID: transactionThread.reportID,
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}`, transactionThread);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, {
            [iouAction.reportActionID]: iouAction,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
        const splitTransactionID1 = '34';
        const splitTransactionID2 = '35';
        const draftTransaction: OnyxEntry<Transaction> = {
            ...transaction,
            comment: {
                originalTransactionID: transaction.transactionID,
                splitExpenses: [
                    {amount: transaction.amount / 2, transactionID: splitTransactionID1, created: ''},
                    {amount: transaction.amount / 2, transactionID: splitTransactionID2, created: ''},
                ],
            },
        };

        // When splitting the expense
        const hash = unapprovedCashHash;

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (value) => {
                allTransactions = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (value) => {
                allReports = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
            callback: (value) => {
                allReportNameValuePairs = value;
            },
        });

        const reportID = draftTransaction?.reportID ?? String(CONST.DEFAULT_NUMBER_ID);
        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(reportID);

        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID,
                originalTransactionID: draftTransaction?.comment?.originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                splitExpenses: draftTransaction?.comment?.splitExpenses ?? [],
                splitExpensesTotal: draftTransaction?.comment?.splitExpensesTotal,
            },
            searchContext: {
                currentSearchHash: hash,
            },
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });

        await waitForBatchedUpdates();

        // Then the split expenses/transactions should be added on the search snapshot data
        const searchSnapshot = await new Promise<OnyxEntry<SearchResults>>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${unapprovedCashHash}`,
                callback: (val) => {
                    connection.unsubscribe();
                    resolve(val);
                },
            });
        });
        expect(searchSnapshot?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID1}`]).toBeDefined();
        expect(searchSnapshot?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID2}`]).toBeDefined();
    });

    it('should replace the original transaction with the splits in the expanded group snapshot of a group-by search', async () => {
        // Given an expense shown inside an expanded group of a group-by search. The group rows come from the group's own
        // snapshot, which is different from the current (parent grouped) search snapshot.
        const expenseReport: Report = {
            ...createRandomReport(1, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
        };
        const transaction: Transaction = {
            amount: 100,
            currency: 'USD',
            transactionID: '1',
            reportID: expenseReport.reportID,
            created: DateUtils.getDBTime(),
            merchant: 'test',
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
        const parentGroupHash = 11;
        const groupHash = 12;
        const groupSnapshotData: SearchResults['data'] = {};
        groupSnapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`] = transaction;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${groupHash}`, {
            data: groupSnapshotData,
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE, isLoading: false},
        });
        await waitForBatchedUpdates();
        const splitTransactionID1 = '44';
        const splitTransactionID2 = '45';
        const splitExpenses = [
            {amount: transaction.amount / 2, transactionID: splitTransactionID1, created: ''},
            {amount: transaction.amount / 2, transactionID: splitTransactionID2, created: ''},
        ];

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        let allSnapshots: OnyxCollection<SearchResults>;
        await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (allTransactions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (value) => (allReports = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, callback: (value) => (allReportNameValuePairs = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.SNAPSHOT, callback: (value) => (allSnapshots = value)});

        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(expenseReport.reportID);

        // When splitting the expense while the current search is the parent grouped search
        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            allReportNameValuePairsList: allReportNameValuePairs,
            allSnapshots,
            transactionData: {
                reportID: expenseReport.reportID,
                originalTransactionID: transaction.transactionID,
                splitExpenses,
                splitExpensesTotal: transaction.amount,
            },
            searchContext: {
                currentSearchHash: parentGroupHash,
                activeGroupSearchHashes: [groupHash],
            },
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: true,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });

        await waitForBatchedUpdates();

        // Then the group snapshot should no longer hold the original (which would show as "Unreported" offline) and should hold the splits instead
        const groupSnapshot = await new Promise<OnyxEntry<SearchResults>>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${groupHash}`,
                callback: (val) => {
                    connection.unsubscribe();
                    resolve(val);
                },
            });
        });
        expect(groupSnapshot?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]).toBeUndefined();
        expect(groupSnapshot?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID1}`]).toBeDefined();
        expect(groupSnapshot?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID2}`]).toBeDefined();
    });

    it.each<{
        scenario: string;
        groupBy: SearchGroupBy;
        original: Partial<Transaction>;
        sameGroupSplit: Partial<SplitExpense>;
        otherGroupSplit: Partial<SplitExpense>;
        groupQuery: string | undefined;
    }>([
        {
            scenario: 'grouped by category',
            groupBy: CONST.SEARCH.GROUP_BY.CATEGORY,
            original: {category: 'Meals'},
            sameGroupSplit: {category: 'Meals'},
            otherGroupSplit: {category: 'Travel'},
            groupQuery: undefined,
        },
        {
            // A split without a category gets the default "Uncategorized" one, which stays in the original's no-category group
            scenario: 'grouped by category and the expense has no category',
            groupBy: CONST.SEARCH.GROUP_BY.CATEGORY,
            original: {category: ''},
            sameGroupSplit: {},
            otherGroupSplit: {category: 'Travel'},
            groupQuery: undefined,
        },
        {
            scenario: 'grouped by month',
            groupBy: CONST.SEARCH.GROUP_BY.MONTH,
            original: {created: '2026-01-10'},
            sameGroupSplit: {created: '2026-01-20'},
            otherGroupSplit: {created: '2026-02-05'},
            // Date groups are drilled into with an explicit date range, which the group snapshot records as its query
            groupQuery: 'type:expense date>=2026-01-01 date<=2026-01-31',
        },
    ])('should only add the splits still in the expanded group to its snapshot when $scenario', async ({groupBy, original, sameGroupSplit, otherGroupSplit, groupQuery}) => {
        // Given an expense shown inside an expanded group of a group-by search, whose group snapshot holds the original expense
        const expenseReport: Report = {
            ...createRandomReport(1, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
        };
        const transaction: Transaction = {
            amount: 100,
            currency: 'USD',
            transactionID: '1',
            reportID: expenseReport.reportID,
            created: DateUtils.getDBTime(),
            merchant: 'test',
            ...original,
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
        const parentGroupHash = 11;
        const groupHash = 12;
        const groupSnapshotData: SearchResults['data'] = {};
        groupSnapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`] = transaction;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${groupHash}`, {
            data: groupSnapshotData,
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE, isLoading: false, inputQuery: groupQuery},
        });
        await waitForBatchedUpdates();

        // And a split that keeps the group's value while the other split is given a value of another group
        const sameGroupSplitTransactionID = '44';
        const otherGroupSplitTransactionID = '45';
        const splitExpenses = [
            {amount: transaction.amount / 2, transactionID: sameGroupSplitTransactionID, created: '', ...sameGroupSplit},
            {amount: transaction.amount / 2, transactionID: otherGroupSplitTransactionID, created: '', ...otherGroupSplit},
        ];

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        let allSnapshots: OnyxCollection<SearchResults>;
        await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (allTransactions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (value) => (allReports = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, callback: (value) => (allReportNameValuePairs = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.SNAPSHOT, callback: (value) => (allSnapshots = value)});

        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(expenseReport.reportID);

        // When splitting the expense while the current search is the parent grouped search
        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            allReportNameValuePairsList: allReportNameValuePairs,
            allSnapshots,
            transactionData: {
                reportID: expenseReport.reportID,
                originalTransactionID: transaction.transactionID,
                splitExpenses,
                splitExpensesTotal: transaction.amount,
            },
            searchContext: {
                currentSearchHash: parentGroupHash,
                currentSearchQueryJSON: SearchQueryUtils.buildSearchQueryJSON(`type:expense group-by:${groupBy}`),
                activeGroupSearchHashes: [groupHash],
            },
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: true,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });

        await waitForBatchedUpdates();

        // Then the group snapshot should hold only the split that still belongs to the group, so the moved split isn't shown under the wrong group
        const groupSnapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${groupHash}`);
        expect(groupSnapshot?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]).toBeUndefined();
        expect(groupSnapshot?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${sameGroupSplitTransactionID}`]).toBeDefined();
        expect(groupSnapshot?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${otherGroupSplitTransactionID}`]).toBeUndefined();
    });

    it('should mark the report for deletion when reverting a split and the single expense moves to a different report', async () => {
        const amount = 10000;
        let expenseReport: OnyxEntry<Report>;
        let chatReport: OnyxEntry<Report>;
        let originalTransactionID: string | undefined;

        // Create workspace and expense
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
        setWorkspaceApprovalMode(policy, CARLOS_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined);
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            },
        });

        requestMoney({
            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            conciergeChat: undefined,
            report: chatReport,
            participantParams: {
                payeeEmail: RORY_EMAIL,
                payeeAccountID: RORY_ACCOUNT_ID,
                participant: {login: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID, isPolicyExpenseChat: true, reportID: chatReport?.reportID},
            },
            transactionParams: {
                amount,
                attendees: [],
                currency: CONST.CURRENCY.USD,
                created: '',
                merchant: 'TestMerchant',
                comment: 'test comment',
            },
            shouldGenerateTransactionThreadReport: true,
            isASAPSubmitBetaEnabled: false,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            transactionViolations: {},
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
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);
            },
        });
        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
            callback: (allReportActions) => {
                const iouActions = Object.values(allReportActions ?? {}).filter((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                    isMoneyRequestAction(reportAction),
                );
                const originalMessage = isMoneyRequestAction(iouActions?.at(0)) ? getOriginalMessage(iouActions?.at(0)) : undefined;
                originalTransactionID = originalMessage?.IOUTransactionID;
            },
        });

        const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        const originalReportID = originalTransaction?.reportID;

        // Step 1: Split into 2 (creates child transactions via creation path)
        const splitTransactionID1 = rand64();
        const splitTransactionID2 = rand64();

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (value) => {
                allTransactions = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (value) => {
                allReports = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
            callback: (value) => {
                allReportNameValuePairs = value;
            },
        });

        const reportID = originalReportID ?? String(CONST.DEFAULT_NUMBER_ID);
        const allPolicyTags = await getAllPolicyTags();
        let reports = getTransactionAndExpenseReports(reportID);

        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID,
                originalTransactionID: originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                splitExpenses: [
                    {transactionID: splitTransactionID1, amount: amount / 2, created: DateUtils.getDBTime()},
                    {transactionID: splitTransactionID2, amount: amount / 2, created: DateUtils.getDBTime()},
                ],
                splitExpensesTotal: undefined,
            },
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // Verify child transactions were created (prerequisite for isReverseSplitOperation in step 2)
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (value) => {
                allTransactions = value;
            },
        });
        const childTxs = Object.values(allTransactions ?? {}).filter((tx) => tx?.comment?.originalTransactionID === originalTransactionID);
        expect(childTxs.length).toBeGreaterThan(0);

        // Step 2: Revert to 1 split expense, moving it to a different report
        // This should trigger isReverseSplitOperation (1 split + existing children)
        const differentReportID = rand64();
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (value) => {
                allReports = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
            callback: (value) => {
                allReportNameValuePairs = value;
            },
        });

        reports = getTransactionAndExpenseReports(reportID);

        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID,
                originalTransactionID: originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                splitExpenses: [{transactionID: splitTransactionID1, amount, created: DateUtils.getDBTime(), reportID: differentReportID}],
                splitExpensesTotal: undefined,
            },
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // After success, the report should be removed (set to null) since no split expenses remain in the same report
        const report = await new Promise<OnyxEntry<Report>>((resolve) => {
            const connection = Onyx.connect({
                key: `${ONYXKEYS.COLLECTION.REPORT}${differentReportID}`,
                callback: (val) => {
                    connection.unsubscribe();
                    resolve(val);
                },
            });
        });
        // The report should be null/undefined (removed by successData) or marked for deletion (optimistic)
        const isDeleted = report === null || report === undefined || report?.pendingFields?.preview === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
        expect(isDeleted).toBe(true);
    });

    it('should keep the expense report totals unchanged when a split is reverted while offline', async () => {
        const amount = 10000;
        let expenseReport: OnyxEntry<Report>;
        let chatReport: OnyxEntry<Report>;
        let originalTransactionID: string | undefined;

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
        setWorkspaceApprovalMode(policy, CARLOS_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined);
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            },
        });

        requestMoney({
            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            conciergeChat: undefined,
            report: chatReport,
            participantParams: {
                payeeEmail: RORY_EMAIL,
                payeeAccountID: RORY_ACCOUNT_ID,
                participant: {login: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID, isPolicyExpenseChat: true, reportID: chatReport?.reportID},
            },
            transactionParams: {
                amount,
                attendees: [],
                currency: CONST.CURRENCY.USD,
                created: '',
                merchant: 'TestMerchant',
                comment: '',
            },
            shouldGenerateTransactionThreadReport: true,
            isASAPSubmitBetaEnabled: false,
            isVendorMatchingBetaEnabled: false,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            transactionViolations: {},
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
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);
            },
        });
        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
            callback: (allReportActions) => {
                const iouAction = Object.values(allReportActions ?? {}).find((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                    isMoneyRequestAction(reportAction),
                );
                originalTransactionID = iouAction ? getOriginalMessage(iouAction)?.IOUTransactionID : undefined;
            },
        });

        const expenseReportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseReport?.reportID}` as const;
        const draftKey = `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}` as const;
        const getTotals = async () => {
            const report = await getOnyxValue(expenseReportKey);
            return {
                total: report?.total,
                unheldTotal: report?.unheldTotal,
                reimbursableTotal: report?.reimbursableTotal,
                unheldReimbursableTotal: report?.unheldReimbursableTotal,
            };
        };
        const totalsBeforeSplit = await getTotals();

        const saveSplitExpenses = async (splitExpenses: SplitExpense[], splitExpensesTotal: number) => {
            let allTransactions: OnyxCollection<Transaction>;
            let allReports: OnyxCollection<Report>;
            let allReportActions: OnyxCollection<ReportActions>;
            let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
            await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (allTransactions = value)});
            await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (value) => (allReports = value)});
            await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_ACTIONS, callback: (value) => (allReportActions = value)});
            await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, callback: (value) => (allReportNameValuePairs = value)});
            const allPolicyTags = await getAllPolicyTags();
            const currentExpenseReport = await getOnyxValue(expenseReportKey);
            const {transactionReport} = getTransactionAndExpenseReports(splitExpenses.at(0)?.reportID ?? String(CONST.DEFAULT_NUMBER_ID));

            updateSplitTransactionsFromSplitExpensesFlow({
                translate: translateLocal,
                personalDetailsByLogins: {},
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                isVendorMatchingBetaEnabled: false,
                allTransactionsList: allTransactions,
                reportTransactionsAndViolations: undefined,
                allReportsList: allReports,
                reportDrafts: {},
                allReportActionsList: allReportActions,
                allReportNameValuePairsList: allReportNameValuePairs,
                transactionData: {
                    reportID: expenseReport?.reportID ?? String(CONST.DEFAULT_NUMBER_ID),
                    originalTransactionID: originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                    splitExpenses,
                    splitExpensesTotal,
                },
                policyCategories: undefined,
                policy,
                policyRecentlyUsedCategories: [],
                iouReport: currentExpenseReport,
                firstIOU: undefined,
                isASAPSubmitBetaEnabled: false,
                currentUserPersonalDetails,
                transactionViolations: {},
                policyRecentlyUsedCurrencies: [],
                quickAction: undefined,
                allPolicyTags,
                personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
                transactionReport,
                expenseReport: currentExpenseReport,
                isOffline: true,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                rules: undefined,
            });
            await waitForBatchedUpdates();
        };

        mockFetch?.pause?.();

        const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        initSplitExpense(originalTransaction, expenseReport, policy, undefined, undefined, undefined, getCurrencyDecimalsLocal, getCurrencySymbolLocal);
        await waitForBatchedUpdates();
        let draftTransaction = await getOnyxValue(draftKey);
        await saveSplitExpenses(draftTransaction?.comment?.splitExpenses ?? [], draftTransaction?.comment?.splitExpensesTotal ?? 0);

        expect(await getTotals()).toEqual(totalsBeforeSplit);

        let childTransactions: Array<OnyxEntry<Transaction>> = [];
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (allTransactions) => {
                childTransactions = Object.values(allTransactions ?? {}).filter((transaction) => transaction?.comment?.originalTransactionID === originalTransactionID);
            },
        });
        expect(childTransactions.length).toBe(2);

        initSplitExpense(childTransactions.at(0), expenseReport, policy, undefined, undefined, undefined, getCurrencyDecimalsLocal, getCurrencySymbolLocal);
        await waitForBatchedUpdates();
        draftTransaction = await getOnyxValue(draftKey);
        const removedSplitTransactionID = childTransactions.at(1)?.transactionID;
        expect(removedSplitTransactionID).toBeDefined();
        removeSplitExpenseField(
            draftTransaction,
            await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${draftTransaction?.comment?.originalTransactionID}`),
            removedSplitTransactionID ?? CONST.DEFAULT_NUMBER_ID.toString(),
            getCurrencyDecimalsLocal,
        );
        await waitForBatchedUpdates();
        draftTransaction = await getOnyxValue(draftKey);
        await saveSplitExpenses(draftTransaction?.comment?.splitExpenses ?? [], draftTransaction?.comment?.splitExpensesTotal ?? 0);

        expect(await getTotals()).toEqual(totalsBeforeSplit);

        // Resume the paused requests so they don't block the request queue for later tests
        await mockFetch?.resume?.();
    });

    it.each([
        {redistributeAmounts: true, shouldFail: false},
        {redistributeAmounts: false, shouldFail: false},
        {redistributeAmounts: false, shouldFail: true},
        {redistributeAmounts: false, shouldFail: false, holdSurvivor: true},
        {redistributeAmounts: false, shouldFail: false, foreignCurrency: true},
        {redistributeAmounts: false, shouldFail: true, foreignCurrency: true},
    ])('should preserve report counts and financial totals when splits are removed while offline (%j)', async (testCase) => {
        const {redistributeAmounts, shouldFail, holdSurvivor = false, foreignCurrency = false} = testCase;
        // Given a workspace expense report that holds one expense
        let expenseReport: OnyxEntry<Report>;
        let chatReport: OnyxEntry<Report>;
        let originalTransactionID: string | undefined;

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
        setWorkspaceApprovalMode(policy, CARLOS_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined);
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            },
        });

        requestMoney({
            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            conciergeChat: undefined,
            report: chatReport,
            participantParams: {
                payeeEmail: RORY_EMAIL,
                payeeAccountID: RORY_ACCOUNT_ID,
                participant: {login: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID, isPolicyExpenseChat: true, reportID: chatReport?.reportID},
            },
            transactionParams: {
                amount: 12000,
                attendees: [],
                currency: CONST.CURRENCY.USD,
                created: '',
                merchant: 'TestMerchant',
                comment: '',
            },
            shouldGenerateTransactionThreadReport: true,
            isASAPSubmitBetaEnabled: false,
            isVendorMatchingBetaEnabled: false,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            transactionViolations: {},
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
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);
            },
        });
        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
            callback: (allReportActions) => {
                const iouAction = Object.values(allReportActions ?? {}).find((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                    isMoneyRequestAction(reportAction),
                );
                originalTransactionID = iouAction ? getOriginalMessage(iouAction)?.IOUTransactionID : undefined;
            },
        });

        const expenseReportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseReport?.reportID}` as const;
        const snapshotKeys = [`${ONYXKEYS.COLLECTION.SNAPSHOT}-51`, `${ONYXKEYS.COLLECTION.SNAPSHOT}-52`] as const;
        const draftKey = `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}` as const;
        const titleField = {
            fieldID: CONST.REPORT_FIELD_TITLE_FIELD_ID,
            name: 'Title',
            type: CONST.REPORT_FIELD_TYPES.FORMULA,
            defaultValue: 'Total: {report:total}',
            deletable: false,
            target: CONST.POLICY.DEFAULT_FIELD_LIST_TARGET,
            values: [],
            keys: [],
            externalIDs: [],
            disabledOptions: [],
            orderWeight: 1,
            isTax: false,
        };
        const formulaPolicy = policy && {...policy, fieldList: {...policy.fieldList, [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: titleField}};
        const expectFinancialTotals = async (expectedAmount: number) => {
            const totals = {
                total: -expectedAmount,
                reimbursableTotal: -expectedAmount,
                unheldTotal: -(expectedAmount - (holdSurvivor ? 4000 : 0)) || 0,
                unheldReimbursableTotal: -(expectedAmount - (holdSurvivor ? 4000 : 0)) || 0,
                reportName: `Total: $${(expectedAmount / 100).toFixed(2)}`,
            };
            const reportsToCheck = [await getOnyxValue(expenseReportKey)];
            for (const snapshotKey of snapshotKeys) {
                reportsToCheck.push((await getOnyxValue(snapshotKey))?.data?.[expenseReportKey]);
            }
            for (const reportToCheck of reportsToCheck) {
                expect(reportToCheck).toMatchObject(totals);
                // Zero subtotals may be signed after expense-report arithmetic.
                expect(Number(reportToCheck?.nonReimbursableTotal) + 0).toBe(0);
                expect(Number(reportToCheck?.unheldNonReimbursableTotal) + 0).toBe(0);
            }
        };
        let totalBeforeRemoval: number | undefined;
        let releaseSecondResponse: (() => void) | undefined;
        const expectTotalPending = async (isPending: boolean) => {
            const reportStates = [await getOnyxValue(expenseReportKey)];
            for (const snapshotKey of snapshotKeys) {
                reportStates.push((await getOnyxValue(snapshotKey))?.data?.[expenseReportKey]);
            }
            for (const reportState of reportStates) {
                if (isPending) {
                    expect(reportState?.pendingFields?.total).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                } else {
                    expect(reportState?.pendingFields?.total).toBeFalsy();
                }
            }
        };
        const getTransactionCount = async () => (await getOnyxValue(expenseReportKey))?.transactionCount;
        const getReportRowCounts = async () => {
            let reportRows: Array<OnyxEntry<Transaction>> = [];
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (allTransactions) => {
                    reportRows = Object.values(allTransactions ?? {}).filter((transaction) => transaction?.reportID === expenseReport?.reportID);
                },
            });
            return {
                rowCount: reportRows.length,
                pendingDeleteRowCount: reportRows.filter((transaction) => transaction?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE).length,
            };
        };
        const getActiveSplits = async () => {
            let activeSplits: Array<OnyxEntry<Transaction>> = [];
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (allTransactions) => {
                    activeSplits = Object.values(allTransactions ?? {}).filter(
                        (transaction) => transaction?.comment?.originalTransactionID === originalTransactionID && transaction?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    );
                },
            });
            return activeSplits;
        };
        const saveSplitExpenses = async () => {
            const draftTransaction = await getOnyxValue(draftKey);
            const splitExpenses = draftTransaction?.comment?.splitExpenses ?? [];
            let allTransactions: OnyxCollection<Transaction>;
            let allReports: OnyxCollection<Report>;
            let allReportActions: OnyxCollection<ReportActions>;
            let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
            await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (allTransactions = value)});
            await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (value) => (allReports = value)});
            await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_ACTIONS, callback: (value) => (allReportActions = value)});
            await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, callback: (value) => (allReportNameValuePairs = value)});
            const allPolicyTags = await getAllPolicyTags();
            const currentExpenseReport = await getOnyxValue(expenseReportKey);
            const {transactionReport} = getTransactionAndExpenseReports(splitExpenses.at(0)?.reportID ?? String(CONST.DEFAULT_NUMBER_ID));

            updateSplitTransactionsFromSplitExpensesFlow({
                translate: translateLocal,
                personalDetailsByLogins: {},
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                isVendorMatchingBetaEnabled: false,
                allTransactionsList: allTransactions,
                reportTransactionsAndViolations: undefined,
                allReportsList: allReports,
                reportDrafts: {},
                allReportActionsList: allReportActions,
                allReportNameValuePairsList: allReportNameValuePairs,
                transactionData: {
                    reportID: expenseReport?.reportID ?? String(CONST.DEFAULT_NUMBER_ID),
                    originalTransactionID: originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                    splitExpenses,
                    splitExpensesTotal: totalBeforeRemoval ?? draftTransaction?.comment?.splitExpensesTotal ?? 0,
                },
                policyCategories: undefined,
                policy: formulaPolicy,
                policyRecentlyUsedCategories: [],
                iouReport: currentExpenseReport,
                firstIOU: undefined,
                isASAPSubmitBetaEnabled: false,
                currentUserPersonalDetails,
                transactionViolations: {},
                policyRecentlyUsedCurrencies: [],
                quickAction: undefined,
                allPolicyTags,
                personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
                transactionReport,
                expenseReport: currentExpenseReport,
                isOffline: true,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                rules: undefined,
            });
            await waitForBatchedUpdates();
        };
        const removeOneSplitAndSave = async () => {
            const activeSplits = await getActiveSplits();
            totalBeforeRemoval = activeSplits.reduce((total, transaction) => total + getAmount(transaction, true), 0);
            initSplitExpense(activeSplits.at(0), expenseReport, policy, undefined, undefined, undefined, getCurrencyDecimalsLocal, getCurrencySymbolLocal);
            await waitForBatchedUpdates();
            const draftTransaction = await getOnyxValue(draftKey);
            removeSplitExpenseField(
                draftTransaction,
                await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${draftTransaction?.comment?.originalTransactionID}`),
                activeSplits.at(-1)?.transactionID ?? CONST.DEFAULT_NUMBER_ID.toString(),
                getCurrencyDecimalsLocal,
            );
            await waitForBatchedUpdates();
            if (!redistributeAmounts) {
                // Expense deletion retains the other amounts; removing a row in the split editor redistributes them.
                const draft = await getOnyxValue(draftKey);
                await Onyx.merge(draftKey, {
                    comment: {
                        splitExpenses: draft?.comment?.splitExpenses?.map((split) => ({
                            ...split,
                            amount: getAmount(
                                activeSplits.find((transaction) => transaction?.transactionID === split.transactionID),
                                true,
                            ),
                        })),
                    },
                });
                await waitForBatchedUpdates();
            }
            await saveSplitExpenses();
        };
        expect(await getTransactionCount()).toBe(1);

        mockFetch?.pause?.();
        try {
            // When the expense is split three ways while offline
            const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
            initSplitExpense(originalTransaction, expenseReport, policy, undefined, undefined, undefined, getCurrencyDecimalsLocal, getCurrencySymbolLocal);
            await waitForBatchedUpdates();
            addSplitExpenseField(originalTransaction, await getOnyxValue(draftKey), expenseReport, policy, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
            await waitForBatchedUpdates();
            await saveSplitExpenses();

            // Then the report counts the three splits in place of the expense
            expect(await getActiveSplits()).toHaveLength(3);
            expect(await getReportRowCounts()).toEqual({rowCount: 3, pendingDeleteRowCount: 0});
            expect(await getTransactionCount()).toBe(3);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${expenseReport?.reportID}`, {[`expensify_${titleField.fieldID}`]: titleField});
            await Onyx.merge(expenseReportKey, {reportName: 'Total: $120.00'});
            if (holdSurvivor) {
                const heldTransaction = (await getActiveSplits()).at(0);
                const heldAction = getIOUActionForReportID(expenseReport?.reportID, heldTransaction?.transactionID);
                const threadID = heldAction?.childReportID;
                if (!heldTransaction || !threadID) {
                    throw new Error('Missing split transaction to hold');
                }
                putOnHold({
                    transactionID: heldTransaction.transactionID,
                    transaction: heldTransaction,
                    comment: 'Keep this split on hold',
                    initialReportID: threadID,
                    initialReport: await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${threadID}`),
                    transactionReport: await getOnyxValue(expenseReportKey),
                    transactionReportActions: undefined,
                    isOffline: true,
                    currentUserLogin: RORY_EMAIL,
                    currentUserAccountID: RORY_ACCOUNT_ID,
                    transactionViolations: undefined,
                    isTrackIntentUser: false,
                    delegateAccountID: undefined,
                    rules: undefined,
                    ancestors: [],
                });
                await waitForBatchedUpdates();
            }
            if (shouldFail || foreignCurrency) {
                await mockFetch?.resume?.();
                mockFetch?.pause?.();
            }
            if (foreignCurrency) {
                // The server must convert these amounts; each queued deletion makes the USD report total pending.
                for (const child of await getActiveSplits()) {
                    if (child) {
                        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${child.transactionID}`, {currency: CONST.CURRENCY.EUR});
                    }
                }
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, {currency: CONST.CURRENCY.EUR});
                await waitForBatchedUpdates();
            }
            const snapshotData: NullishDeep<SearchResults['data']> = {};
            snapshotData[expenseReportKey] = (await getOnyxValue(expenseReportKey)) ?? null;
            for (const snapshotKey of snapshotKeys) {
                await Onyx.merge(snapshotKey, {data: snapshotData});
            }
            await waitForBatchedUpdates();
            await expectFinancialTotals(12000);

            // When one split is removed
            await removeOneSplitAndSave();

            // Then the removed split stays counted as a row pending deletion, as any offline delete does, so the count less pending deletions is the two splits left
            expect(await getActiveSplits()).toHaveLength(2);
            expect(await getReportRowCounts()).toEqual({rowCount: 3, pendingDeleteRowCount: 1});
            expect(await getTransactionCount()).toBe(3);
            await expectFinancialTotals(foreignCurrency || redistributeAmounts ? 12000 : 8000);
            if (foreignCurrency) {
                await expectTotalPending(true);
            }
            if (shouldFail) {
                // A rejected deletion restores both the live report and its embedded search totals.
                mockFetch?.fail?.();
                await mockFetch?.resume?.();
                await waitForBatchedUpdates();
                await expectFinancialTotals(12000);
                await expectTotalPending(false);
                return;
            }

            // When another split is removed, which puts the original expense back
            await removeOneSplitAndSave();

            // Then the count matches the rows the report holds: the original and the two splits pending deletion.
            // A count above those rows would keep a reopened report table from ever seeing all of its expenses, so it would miss the next one added.
            expect(await getReportRowCounts()).toEqual({rowCount: 3, pendingDeleteRowCount: 2});
            expect(await getTransactionCount()).toBe(3);
            await expectFinancialTotals(foreignCurrency || redistributeAmounts ? 12000 : 4000);
            if (foreignCurrency) {
                await expectTotalPending(true);
                const snapshotPendingData: NullishDeep<SearchResults['data']> = {};
                snapshotPendingData[expenseReportKey] = {pendingFields: {isPinned: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}};
                for (const snapshotKey of snapshotKeys) {
                    await Onyx.merge(snapshotKey, {data: snapshotPendingData});
                }
                const secondResponse = new Promise<Response>((resolve) => {
                    releaseSecondResponse = () => resolve(createMock<Response>({ok: true, json: () => Promise.resolve({jsonCode: 200})}));
                });
                mockFetch?.mockImplementationOnce(() => secondResponse);
                await mockFetch?.resume?.();
                await waitForBatchedUpdates();
                // A completed first request must not clear the marker while the second request is still pending.
                await expectTotalPending(true);
                releaseSecondResponse?.();
                await waitForBatchedUpdates();
                // The final success clears the marker rather than restoring the first request's optimistic marker.
                await expectTotalPending(false);
                for (const snapshotKey of snapshotKeys) {
                    expect((await getOnyxValue(snapshotKey))?.data?.[expenseReportKey]?.pendingFields?.isPinned).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                }
            }
        } finally {
            // Resume the paused requests even when an assertion fails, so they don't block the request queue for later tests
            releaseSecondResponse?.();
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
        }
    });

    it('should not count held expenses in the unheld totals when an expense is split while offline', async () => {
        const amount = 20000;
        const heldAmount = 10000;
        let expenseReport: OnyxEntry<Report>;
        let chatReport: OnyxEntry<Report>;
        let originalTransactionID: string | undefined;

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
        setWorkspaceApprovalMode(policy, CARLOS_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined);
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            },
        });

        requestMoney({
            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            conciergeChat: undefined,
            report: chatReport,
            participantParams: {
                payeeEmail: RORY_EMAIL,
                payeeAccountID: RORY_ACCOUNT_ID,
                participant: {login: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID, isPolicyExpenseChat: true, reportID: chatReport?.reportID},
            },
            transactionParams: {
                amount,
                attendees: [],
                currency: CONST.CURRENCY.USD,
                created: '',
                merchant: 'TestMerchant',
                comment: '',
            },
            shouldGenerateTransactionThreadReport: true,
            isASAPSubmitBetaEnabled: false,
            isVendorMatchingBetaEnabled: false,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            transactionViolations: {},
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
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);
            },
        });
        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
            callback: (allReportActions) => {
                const iouAction = Object.values(allReportActions ?? {}).find((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                    isMoneyRequestAction(reportAction),
                );
                originalTransactionID = iouAction ? getOriginalMessage(iouAction)?.IOUTransactionID : undefined;
            },
        });

        // Given the report also holds a $100 expense, so it counts in the totals but not in the unheld totals
        const expenseReportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseReport?.reportID}` as const;
        await Onyx.merge(expenseReportKey, {
            total: -(amount + heldAmount),
            reimbursableTotal: -(amount + heldAmount),
            unheldTotal: -amount,
            unheldReimbursableTotal: -amount,
        });
        await waitForBatchedUpdates();

        mockFetch?.pause?.();

        // When the unheld $200 expense is split into two halves while offline
        const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        initSplitExpense(originalTransaction, expenseReport, policy, undefined, undefined, undefined, getCurrencyDecimalsLocal, getCurrencySymbolLocal);
        await waitForBatchedUpdates();
        const draftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportActions: OnyxCollection<ReportActions>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (allTransactions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (value) => (allReports = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_ACTIONS, callback: (value) => (allReportActions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, callback: (value) => (allReportNameValuePairs = value)});
        const allPolicyTags = await getAllPolicyTags();
        const currentExpenseReport = await getOnyxValue(expenseReportKey);
        const splitExpenses = draftTransaction?.comment?.splitExpenses ?? [];
        const {transactionReport} = getTransactionAndExpenseReports(splitExpenses.at(0)?.reportID ?? String(CONST.DEFAULT_NUMBER_ID));

        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            isVendorMatchingBetaEnabled: false,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: allReportActions,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID: expenseReport?.reportID ?? String(CONST.DEFAULT_NUMBER_ID),
                originalTransactionID: originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                splitExpenses,
                splitExpensesTotal: draftTransaction?.comment?.splitExpensesTotal ?? 0,
            },
            policyCategories: undefined,
            policy,
            policyRecentlyUsedCategories: [],
            iouReport: currentExpenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport,
            expenseReport: currentExpenseReport,
            isOffline: true,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            rules: undefined,
        });
        await waitForBatchedUpdates();

        // Then the held expense stays out of the unheld totals, so "Approve only" still excludes it
        const report = await getOnyxValue(expenseReportKey);
        expect(report?.total).toBe(-(amount + heldAmount));
        expect(report?.reimbursableTotal).toBe(-(amount + heldAmount));
        expect(report?.unheldTotal).toBe(-amount);
        expect(report?.unheldReimbursableTotal).toBe(-amount);

        // Resume the paused requests so they don't block the request queue for later tests
        await mockFetch?.resume?.();
    });

    it('should not change the unheld totals when a held expense is split into a lower total while offline', async () => {
        const heldAmount = 10000;
        const unheldAmount = 2000;
        const splitAmount = 3000;
        let expenseReport: OnyxEntry<Report>;
        let chatReport: OnyxEntry<Report>;
        let originalTransactionID: string | undefined;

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
        setWorkspaceApprovalMode(policy, CARLOS_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined);
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            },
        });

        requestMoney({
            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            conciergeChat: undefined,
            report: chatReport,
            participantParams: {
                payeeEmail: RORY_EMAIL,
                payeeAccountID: RORY_ACCOUNT_ID,
                participant: {login: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID, isPolicyExpenseChat: true, reportID: chatReport?.reportID},
            },
            transactionParams: {
                amount: heldAmount,
                attendees: [],
                currency: CONST.CURRENCY.USD,
                created: '',
                merchant: 'TestMerchant',
                comment: '',
            },
            shouldGenerateTransactionThreadReport: true,
            isASAPSubmitBetaEnabled: false,
            isVendorMatchingBetaEnabled: false,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            transactionViolations: {},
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
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);
            },
        });
        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
            callback: (allReportActions) => {
                const iouAction = Object.values(allReportActions ?? {}).find((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                    isMoneyRequestAction(reportAction),
                );
                originalTransactionID = iouAction ? getOriginalMessage(iouAction)?.IOUTransactionID : undefined;
            },
        });

        // Given the $100 expense is held and the report also has an unheld $20 expense, so only $20 is unheld
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, {comment: {hold: 'holdReportActionID'}});
        const expenseReportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseReport?.reportID}` as const;
        await Onyx.merge(expenseReportKey, {
            total: -(heldAmount + unheldAmount),
            reimbursableTotal: -(heldAmount + unheldAmount),
            unheldTotal: -unheldAmount,
            unheldReimbursableTotal: -unheldAmount,
        });
        await waitForBatchedUpdates();

        mockFetch?.pause?.();

        // When the held $100 expense is split into two $30 parts while offline, lowering the report total by $40
        const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        initSplitExpense(originalTransaction, expenseReport, policy, undefined, undefined, undefined, getCurrencyDecimalsLocal, getCurrencySymbolLocal);
        await waitForBatchedUpdates();
        const draftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportActions: OnyxCollection<ReportActions>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (allTransactions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (value) => (allReports = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_ACTIONS, callback: (value) => (allReportActions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, callback: (value) => (allReportNameValuePairs = value)});
        const allPolicyTags = await getAllPolicyTags();
        const currentExpenseReport = await getOnyxValue(expenseReportKey);
        const splitExpenses = (draftTransaction?.comment?.splitExpenses ?? []).map((splitExpense) => ({...splitExpense, amount: splitAmount}));
        const {transactionReport} = getTransactionAndExpenseReports(splitExpenses.at(0)?.reportID ?? String(CONST.DEFAULT_NUMBER_ID));

        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            isVendorMatchingBetaEnabled: false,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: allReportActions,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID: expenseReport?.reportID ?? String(CONST.DEFAULT_NUMBER_ID),
                originalTransactionID: originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                splitExpenses,
                splitExpensesTotal: draftTransaction?.comment?.splitExpensesTotal ?? 0,
            },
            policyCategories: undefined,
            policy,
            policyRecentlyUsedCategories: [],
            iouReport: currentExpenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport,
            expenseReport: currentExpenseReport,
            isOffline: true,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            rules: undefined,
        });
        await waitForBatchedUpdates();

        // Then the total drops to $80, but the whole drop is held spend, so "Approve only" stays at $20
        const report = await getOnyxValue(expenseReportKey);
        expect(report?.total).toBe(-(splitAmount * 2 + unheldAmount));
        expect(report?.unheldTotal).toBe(-unheldAmount);
        expect(report?.unheldReimbursableTotal).toBe(-unheldAmount);

        // Resume the paused requests so they don't block the request queue for later tests
        await mockFetch?.resume?.();
    });

    it('should not leave a duplicate IOU action behind when a transaction is split, reverted, split again, and reverted again', async () => {
        const amount = 10000;
        let expenseReport: OnyxEntry<Report>;
        let chatReport: OnyxEntry<Report>;
        let originalTransactionID: string | undefined;

        // Create workspace and expense
        const policyID = generatePolicyID();
        createWorkspace({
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
            conciergeChat: undefined,
            delegateAccountID: undefined,
        });
        const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
        setWorkspaceApprovalMode(policy, CARLOS_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined);
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            },
        });

        requestMoney({
            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            conciergeChat: undefined,
            report: chatReport,
            participantParams: {
                payeeEmail: RORY_EMAIL,
                payeeAccountID: RORY_ACCOUNT_ID,
                participant: {login: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID, isPolicyExpenseChat: true, reportID: chatReport?.reportID},
            },
            transactionParams: {
                amount,
                attendees: [],
                currency: CONST.CURRENCY.USD,
                created: '',
                merchant: 'TestMerchant',
                comment: 'test comment',
            },
            shouldGenerateTransactionThreadReport: true,
            isASAPSubmitBetaEnabled: false,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            transactionViolations: {},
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
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);
            },
        });
        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
            callback: (allReportActions) => {
                const iouActions = Object.values(allReportActions ?? {}).filter((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                    isMoneyRequestAction(reportAction),
                );
                const originalMessage = isMoneyRequestAction(iouActions?.at(0)) ? getOriginalMessage(iouActions?.at(0)) : undefined;
                originalTransactionID = originalMessage?.IOUTransactionID;
            },
        });

        const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        const originalReportID = originalTransaction?.reportID;
        const reportID = originalReportID ?? String(CONST.DEFAULT_NUMBER_ID);
        const allPolicyTags = await getAllPolicyTags();

        // A selfDM report to receive one of the split children, per the QA repro ("move one of the split
        // transactions to your self-DM").
        const selfDMReport = createSelfDM(9, RORY_ACCOUNT_ID);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
        await waitForBatchedUpdates();

        const getLatestCollections = async () => {
            let allTransactions: OnyxCollection<Transaction>;
            let allReports: OnyxCollection<Report>;
            let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
            let allReportActions: OnyxCollection<ReportActions>;
            let allSnapshots: OnyxCollection<SearchResults>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (value) => {
                    allTransactions = value;
                },
            });
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.REPORT,
                callback: (value) => {
                    allReports = value;
                },
            });
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
                callback: (value) => {
                    allReportNameValuePairs = value;
                },
            });
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                callback: (value) => {
                    allReportActions = value;
                },
            });
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.SNAPSHOT,
                callback: (value) => {
                    allSnapshots = value;
                },
            });
            return {allTransactions, allReports, allReportNameValuePairs, allReportActions, allSnapshots};
        };

        // Step 1: Split the original expense into 2 (creation path). One split stays in the workspace
        // report, the other is routed to the selfDM/unreported context (mirrors "move one of the split
        // transactions to your self-DM").
        // `firstIOU` is resolved exactly like the real caller (SplitExpensePage) resolves it:
        // the IOU action for the original transaction in the expense report.
        const splitTransactionID1 = rand64();
        const splitTransactionID2 = rand64();

        let {allTransactions, allReports, allReportNameValuePairs, allReportActions} = await getLatestCollections();
        let reports = getTransactionAndExpenseReports(reportID);
        let firstIOU = getIOUActionForReportID(reports.expenseReport?.reportID, originalTransactionID);

        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: allReportActions,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID,
                originalTransactionID: originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                splitExpenses: [
                    {transactionID: splitTransactionID1, amount: amount / 2, created: DateUtils.getDBTime(), reportID: expenseReport?.reportID},
                    {transactionID: splitTransactionID2, amount: amount / 2, created: DateUtils.getDBTime(), reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
                ],
                splitExpensesTotal: undefined,
            },
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // The "Spend > Expenses" page has finished loading (prerequisite from the bug report): seed a
        // search snapshot that currently shows both live split children.
        const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${unapprovedCashHash}` as const;
        const split1SnapshotKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID1}` as const;
        const split2SnapshotKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID2}` as const;
        const split1TransactionForSnapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID1}`);
        const split2TransactionForSnapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID2}`);
        const snapshotData: SearchResults['data'] = {};
        if (split1TransactionForSnapshot) {
            snapshotData[split1SnapshotKey] = split1TransactionForSnapshot;
        }
        if (split2TransactionForSnapshot) {
            snapshotData[split2SnapshotKey] = split2TransactionForSnapshot;
        }
        await Onyx.merge(snapshotKey, {
            data: snapshotData,
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE, isLoading: false},
        });
        await waitForBatchedUpdates();

        // Step 2: Revert - remove the selfDM split (opened from within selfDM, per the repro), leaving the
        // workspace split as the sole remaining split. This merges the remaining split's data back into the
        // original transaction (reverse split #1).
        const latestCollectionsBeforeFirstRevert = await getLatestCollections();
        ({allTransactions, allReports, allReportNameValuePairs, allReportActions} = latestCollectionsBeforeFirstRevert);
        const {allSnapshots} = latestCollectionsBeforeFirstRevert;
        reports = getTransactionAndExpenseReports(reportID);

        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: allReportActions,
            allReportNameValuePairsList: allReportNameValuePairs,
            allSnapshots,
            transactionData: {
                reportID,
                originalTransactionID: originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                splitExpenses: [{transactionID: splitTransactionID1, amount, created: DateUtils.getDBTime(), reportID: expenseReport?.reportID}],
                splitExpensesTotal: undefined,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: selfDMReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // The deletion of the selfDM split (splitTransactionID2) is later confirmed by the backend, so its
        // transaction record is fully removed from the live TRANSACTION collection (not just optimistically
        // marked pendingAction: DELETE). Only a stale copy in the search snapshot can still reference it.
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID2}`, null);
        await waitForBatchedUpdates();

        // Step 3: Split the now-reverted original transaction into 2 again, initiated from "Spend > Expenses".
        // `SplitExpensePage` reads transactions via `useAllTransactions()`, which merges the (possibly stale)
        // search snapshot underneath the live transactions collection: `{...snapshotTransactions,
        // ...liveTransactions}`. Reproduce that merge here exactly.
        ({allTransactions, allReports, allReportNameValuePairs, allReportActions} = await getLatestCollections());
        const latestSnapshot = await getOnyxValue(snapshotKey);

        // Reference the specific transaction keys we seeded the snapshot with directly (rather than a generic
        // `Object.entries` walk) so this stays type-safe without narrowing the wide `SearchResultDataType` union.
        const mergedTransactionsFromSearchPage: OnyxCollection<Transaction> = {
            [split1SnapshotKey]: latestSnapshot?.data?.[split1SnapshotKey],
            [split2SnapshotKey]: latestSnapshot?.data?.[split2SnapshotKey],
            ...allTransactions,
        };

        reports = getTransactionAndExpenseReports(reportID);
        firstIOU = getIOUActionForReportID(reports.expenseReport?.reportID, originalTransactionID);

        const splitTransactionID3 = rand64();
        const splitTransactionID4 = rand64();

        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            // Use the search-page-merged view (live data plus any stale snapshot-only ghosts) exactly as
            // `SplitExpensePage` would pass it via `useAllTransactions()` when opened from Spend > Expenses.
            allTransactionsList: mergedTransactionsFromSearchPage,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: allReportActions,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID,
                originalTransactionID: originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                splitExpenses: [
                    {transactionID: splitTransactionID3, amount: amount / 2, created: DateUtils.getDBTime(), reportID: expenseReport?.reportID},
                    {transactionID: splitTransactionID4, amount: amount / 2, created: DateUtils.getDBTime(), reportID: expenseReport?.reportID},
                ],
                splitExpensesTotal: undefined,
            },
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // Step 3b: Remove splitTransactionID4 from the report - move it out of the workspace report into the selfDM report.
        // This mirrors what `changeTransactionsReport` does: a brand-new IOU action is created in the
        // destination report, and the old IOU action in the workspace report is blanked out (its
        // `IOUTransactionID` cleared) rather than removed.
        ({allReportActions} = await getLatestCollections());
        const workspaceActionsBeforeRemoval = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`] ?? {};
        const splitTransactionID4Action = getIOUActionForTransactionID(Object.values(workspaceActionsBeforeRemoval), splitTransactionID4);

        const unreportedIOUAction = {
            ...buildOptimisticIOUReportAction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                amount: amount / 2,
                currency: CONST.CURRENCY.USD,
                comment: '',
                participants: [{accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}],
                transactionID: splitTransactionID4,
                isPersonalTrackingExpense: true,
            }),
        } as ReportAction;

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID4}`, {reportID: CONST.REPORT.UNREPORTED_REPORT_ID});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`, {
            [unreportedIOUAction.reportActionID]: unreportedIOUAction,
        });
        if (splitTransactionID4Action) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`, {
                [splitTransactionID4Action.reportActionID]: {
                    previousMessage: splitTransactionID4Action.message,
                    message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: '', text: '', isEdited: true, isDeletedParentAction: false}],
                    originalMessage: {IOUTransactionID: null},
                },
            });
        }
        await waitForBatchedUpdates();

        // Step 4: Revert a second time - remove one of the second-round splits, leaving the other as the sole
        // remaining split. This merges back into the original transaction again (reverse split #2).
        ({allTransactions, allReports, allReportNameValuePairs, allReportActions} = await getLatestCollections());
        reports = getTransactionAndExpenseReports(reportID);

        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: allReportActions,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID,
                originalTransactionID: originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                splitExpenses: [{transactionID: splitTransactionID3, amount, created: DateUtils.getDBTime(), reportID: expenseReport?.reportID}],
                splitExpensesTotal: undefined,
            },
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // Then the expense report should show exactly ONE non-deleted IOU action for the original transaction,
        // not two (i.e. no leftover IOU action from the first reverse split).
        const finalReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`);
        const nonDeletedIOUActionsForOriginalTransaction = Object.values(finalReportActions ?? {}).filter((action): action is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> => {
            if (!isMoneyRequestAction(action) || isDeletedAction(action) || action?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
                return false;
            }
            return getOriginalMessage(action)?.IOUTransactionID === originalTransactionID;
        });
        expect(nonDeletedIOUActionsForOriginalTransaction).toHaveLength(1);
    });

    it('should remove ALL split children (including selfDM/unreported ones) from search snapshots when reverting a mixed split', async () => {
        // Given a workspace expense report and a selfDM report
        const expenseReport: Report = {
            ...createRandomReport(1, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
        };
        const selfDMReport = createSelfDM(2, RORY_ACCOUNT_ID);
        const originalTransactionID = 'mixed-revert-original';
        const workspaceChildTransactionID = 'mixed-revert-workspace-child';
        const selfDMChildTransactionID = 'mixed-revert-selfDM-child';

        const originalTransaction: Transaction = {
            transactionID: originalTransactionID,
            amount: -10000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {comment: 'Original expense'},
            created: DateUtils.getDBTime(),
            // Hidden while split into children, same as `updateSplitTransactions` leaves it after creation
            reportID: CONST.REPORT.SPLIT_REPORT_ID,
        };
        const workspaceChildTransaction: Transaction = {
            transactionID: workspaceChildTransactionID,
            amount: -5000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {originalTransactionID, source: CONST.IOU.TYPE.SPLIT},
            created: DateUtils.getDBTime(),
            reportID: expenseReport.reportID,
        };
        const selfDMChildTransaction: Transaction = {
            transactionID: selfDMChildTransactionID,
            amount: -5000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {originalTransactionID, source: CONST.IOU.TYPE.SPLIT},
            created: DateUtils.getDBTime(),
            // Split children that live in the selfDM/unreported context use UNREPORTED_REPORT_ID
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
        };

        const workspaceChildIOUAction: ReportAction = {
            ...buildOptimisticIOUReportAction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: 5000,
                currency: 'USD',
                comment: '',
                participants: [],
                transactionID: workspaceChildTransactionID,
                iouReportID: expenseReport.reportID,
            }),
        };
        const selfDMChildIOUAction: ReportAction = {
            ...buildOptimisticIOUReportAction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                amount: 5000,
                currency: 'USD',
                comment: '',
                participants: [{accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}],
                transactionID: selfDMChildTransactionID,
                isPersonalTrackingExpense: true,
            }),
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, originalTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${workspaceChildTransactionID}`, workspaceChildTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${selfDMChildTransactionID}`, selfDMChildTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, {
            [workspaceChildIOUAction.reportActionID]: workspaceChildIOUAction,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`, {
            [selfDMChildIOUAction.reportActionID]: selfDMChildIOUAction,
        });

        // And a search snapshot (e.g. "Spend > Expenses") that has already loaded and shows both split children
        const workspaceChildSnapshotKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${workspaceChildTransactionID}` as const;
        const selfDMChildSnapshotKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${selfDMChildTransactionID}` as const;
        const originalTransactionSnapshotKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}` as const;
        const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${unapprovedCashHash}` as const;
        const snapshotData: SearchResults['data'] = {};
        snapshotData[workspaceChildSnapshotKey] = workspaceChildTransaction;
        snapshotData[selfDMChildSnapshotKey] = selfDMChildTransaction;
        await Onyx.merge(snapshotKey, {
            data: snapshotData,
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE, isLoading: false},
        });
        await waitForBatchedUpdates();

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        let allReportActions: OnyxCollection<ReportActions>;
        let allSnapshots: OnyxCollection<SearchResults>;
        await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (allTransactions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (value) => (allReports = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, callback: (value) => (allReportNameValuePairs = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_ACTIONS, callback: (value) => (allReportActions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.SNAPSHOT, callback: (value) => (allSnapshots = value)});

        // When the user removes the selfDM split (from within the selfDM transaction's own split-edit screen),
        // leaving the workspace split as the sole remaining split — this triggers a reverse split that merges
        // the workspace split's data back into the original transaction.
        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: allReportActions,
            allReportNameValuePairsList: allReportNameValuePairs,
            allSnapshots,
            transactionData: {
                reportID: selfDMReport.reportID,
                originalTransactionID,
                splitExpenses: [{transactionID: workspaceChildTransactionID, amount: 10000, created: DateUtils.getDBTime(), reportID: expenseReport.reportID}],
                splitExpensesTotal: undefined,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags: {},
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: selfDMReport,
            expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // Then BOTH split children should be removed from the snapshot (not just the workspace one),
        // and the revived original transaction should take their place.
        const snapshotAfter = (await getOnyxValue(snapshotKey)) as SearchResults | undefined;
        const snapshotDataAfter = snapshotAfter?.data ?? {};
        expect(snapshotDataAfter[workspaceChildSnapshotKey]).toBeFalsy();
        expect(snapshotDataAfter[selfDMChildSnapshotKey]).toBeFalsy();
        expect(snapshotDataAfter[originalTransactionSnapshotKey]).toBeTruthy();
    });

    it('does not revert the remaining split when its report is Approved but only present in the search snapshot, not in Onyx', async () => {
        // Given an expense report that is Approved, but - as can happen when this flow is opened from
        // Search/Spend - the report record itself never made it into the Onyx REPORT collection, only into
        // the loaded search snapshot.
        const approvedReport: Report = {
            ...createRandomReport(1, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };
        const originalTransactionID = 'search-only-report-original';
        const approvedChildTransactionID = 'search-only-report-approved-child';

        const originalTransaction: Transaction = {
            transactionID: originalTransactionID,
            amount: -5000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {comment: 'Original expense'},
            created: DateUtils.getDBTime(),
            // Hidden while split into children, same as `updateSplitTransactions` leaves it after creation
            reportID: CONST.REPORT.SPLIT_REPORT_ID,
        };
        const approvedChildTransaction: Transaction = {
            transactionID: approvedChildTransactionID,
            amount: -5000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {originalTransactionID, source: CONST.IOU.TYPE.SPLIT},
            created: DateUtils.getDBTime(),
            reportID: approvedReport.reportID,
        };

        // Note: `approvedReport` is intentionally never merged into ONYXKEYS.COLLECTION.REPORT.
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, originalTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${approvedChildTransactionID}`, approvedChildTransaction);

        // And a search snapshot that has already loaded the Approved report.
        const reportSnapshotKey = `${ONYXKEYS.COLLECTION.REPORT}${approvedReport.reportID}` as const;
        const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${unapprovedCashHash}` as const;
        const snapshotData: SearchResults['data'] = {};
        snapshotData[reportSnapshotKey] = approvedReport;
        await Onyx.merge(snapshotKey, {
            data: snapshotData,
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE, isLoading: false},
        });
        await waitForBatchedUpdates();

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        let allReportActions: OnyxCollection<ReportActions>;
        let allSnapshots: OnyxCollection<SearchResults>;
        await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (allTransactions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (value) => (allReports = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, callback: (value) => (allReportNameValuePairs = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_ACTIONS, callback: (value) => (allReportActions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.SNAPSHOT, callback: (value) => (allSnapshots = value)});

        // When saving with a single split left (the Approved one) - which would normally look like a
        // reverse-split (1 split + existing children) - but the Approved status should be picked up from
        // the search snapshot and block treating it as a reverse split.
        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: allReportActions,
            allReportNameValuePairsList: allReportNameValuePairs,
            allSnapshots,
            transactionData: {
                reportID: approvedReport.reportID,
                originalTransactionID,
                splitExpenses: [{transactionID: approvedChildTransactionID, amount: 5000, created: DateUtils.getDBTime(), reportID: approvedReport.reportID}],
                splitExpensesTotal: 5000,
            },
            searchContext: {currentSearchHash: unapprovedCashHash},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: approvedReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags: {},
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: approvedReport,
            expenseReport: approvedReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // Then the Approved split is not reverted/deleted, and the original transaction is not revived -
        // both of which would happen if this were wrongly treated as a reverse-split operation.
        const approvedChildAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${approvedChildTransactionID}`);
        expect(approvedChildAfter).toBeTruthy();
        const originalTransactionAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        expect(originalTransactionAfter?.reportID).toBe(CONST.REPORT.SPLIT_REPORT_ID);
    });

    it('does not revert the remaining split when its draft reportID is stale but the live transaction moved to an Approved report', async () => {
        // Given an expense report that is Approved and present in Onyx.
        const approvedReport: Report = {
            ...createRandomReport(1, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };
        const originalTransactionID = 'stale-draft-report-original';
        const approvedChildTransactionID = 'stale-draft-report-approved-child';
        const staleOpenReportID = 'stale-draft-report-open-report-id';

        const originalTransaction: Transaction = {
            transactionID: originalTransactionID,
            amount: -5000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {comment: 'Original expense'},
            created: DateUtils.getDBTime(),
            // Hidden while split into children, same as `updateSplitTransactions` leaves it after creation
            reportID: CONST.REPORT.SPLIT_REPORT_ID,
        };
        // The transaction has since moved to the Approved report - this is the live source of truth.
        const approvedChildTransaction: Transaction = {
            transactionID: approvedChildTransactionID,
            amount: -5000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {originalTransactionID, source: CONST.IOU.TYPE.SPLIT},
            created: DateUtils.getDBTime(),
            reportID: approvedReport.reportID,
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${approvedReport.reportID}`, approvedReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, originalTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${approvedChildTransactionID}`, approvedChildTransaction);
        await waitForBatchedUpdates();

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        let allReportActions: OnyxCollection<ReportActions>;
        await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (allTransactions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (value) => (allReports = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, callback: (value) => (allReportNameValuePairs = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_ACTIONS, callback: (value) => (allReportActions = value)});

        // When saving with a single split left (the Approved one) - which would normally look like a
        // reverse-split (1 split + existing children) - while the draft's own cached `reportID` still points
        // at a stale, never-submitted report (e.g. because the split moved reports while the editor was open).
        // The live transaction's Approved report must be used instead of that stale cached field.
        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: allReportActions,
            allReportNameValuePairsList: allReportNameValuePairs,
            allSnapshots: undefined,
            transactionData: {
                reportID: approvedReport.reportID,
                originalTransactionID,
                splitExpenses: [{transactionID: approvedChildTransactionID, amount: 5000, created: DateUtils.getDBTime(), reportID: staleOpenReportID}],
                splitExpensesTotal: 5000,
            },
            searchContext: {currentSearchHash: unapprovedCashHash},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: approvedReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags: {},
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: approvedReport,
            expenseReport: approvedReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // Then the Approved split is not reverted/deleted, and the original transaction is not revived -
        // both of which would happen if the stale cached `reportID` were used to decide reversal.
        const approvedChildAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${approvedChildTransactionID}`);
        expect(approvedChildAfter).toBeTruthy();
        const originalTransactionAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        expect(originalTransactionAfter?.reportID).toBe(CONST.REPORT.SPLIT_REPORT_ID);
    });

    it('does not revert the remaining split when its child transaction is only present in the search snapshot, not in Onyx', async () => {
        // Given an expense report that is Approved and present in Onyx.
        const approvedReport: Report = {
            ...createRandomReport(1, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };
        const originalTransactionID = 'snapshot-only-transaction-original';
        const approvedChildTransactionID = 'snapshot-only-transaction-approved-child';
        const staleOpenReportID = 'snapshot-only-transaction-open-report-id';

        const originalTransaction: Transaction = {
            transactionID: originalTransactionID,
            amount: -5000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {comment: 'Original expense'},
            created: DateUtils.getDBTime(),
            // Hidden while split into children, same as `updateSplitTransactions` leaves it after creation
            reportID: CONST.REPORT.SPLIT_REPORT_ID,
        };
        // Note: the child transaction is intentionally never merged into Onyx - only into the search snapshot,
        // as can happen when this flow is opened from Search/Spend before the transaction has synced locally.
        const approvedChildTransaction: Transaction = {
            transactionID: approvedChildTransactionID,
            amount: -5000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {originalTransactionID, source: CONST.IOU.TYPE.SPLIT},
            created: DateUtils.getDBTime(),
            reportID: approvedReport.reportID,
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${approvedReport.reportID}`, approvedReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, originalTransaction);

        // And a search snapshot that has already loaded the Approved child transaction.
        const transactionSnapshotKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${approvedChildTransactionID}` as const;
        const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${unapprovedCashHash}` as const;
        const snapshotData: SearchResults['data'] = {};
        snapshotData[transactionSnapshotKey] = approvedChildTransaction;
        await Onyx.merge(snapshotKey, {
            data: snapshotData,
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE, isLoading: false},
        });
        await waitForBatchedUpdates();

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        let allReportActions: OnyxCollection<ReportActions>;
        let allSnapshots: OnyxCollection<SearchResults>;
        await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (allTransactions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (value) => (allReports = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, callback: (value) => (allReportNameValuePairs = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_ACTIONS, callback: (value) => (allReportActions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.SNAPSHOT, callback: (value) => (allSnapshots = value)});

        // When saving with a single split left (the Approved one) - which would normally look like a
        // reverse-split (1 split + existing children) - while the draft's own cached `reportID` still points
        // at a stale, never-submitted report, and the child transaction itself is only known via the search
        // snapshot (not yet in Onyx). The snapshot transaction's live reportID must still be used.
        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: allReportActions,
            allReportNameValuePairsList: allReportNameValuePairs,
            allSnapshots,
            transactionData: {
                reportID: approvedReport.reportID,
                originalTransactionID,
                splitExpenses: [{transactionID: approvedChildTransactionID, amount: 5000, created: DateUtils.getDBTime(), reportID: staleOpenReportID}],
                splitExpensesTotal: 5000,
            },
            searchContext: {currentSearchHash: unapprovedCashHash},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: approvedReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags: {},
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: approvedReport,
            expenseReport: approvedReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // Then the Approved split is not reverted/deleted, and the original transaction is not revived -
        // both of which would happen if the stale cached `reportID` were used because the snapshot-only
        // transaction was skipped.
        const approvedChildAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${approvedChildTransactionID}`);
        expect(approvedChildAfter).toBeTruthy();
        const originalTransactionAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        expect(originalTransactionAfter?.reportID).toBe(CONST.REPORT.SPLIT_REPORT_ID);
    });

    it('should show the reverted transaction in search snapshots (not stale children) when reverting a pure selfDM split', async () => {
        // Given a selfDM report with an unreported expense that was split into two selfDM children
        const selfDMReport = createSelfDM(2, RORY_ACCOUNT_ID);
        const originalTransactionID = 'pure-selfDM-revert-original';
        const childTransactionID1 = 'pure-selfDM-revert-child-1';
        const childTransactionID2 = 'pure-selfDM-revert-child-2';

        const originalTransaction: Transaction = {
            transactionID: originalTransactionID,
            amount: -10000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {comment: 'Original expense'},
            created: DateUtils.getDBTime(),
            // Hidden while split into children, same as `updateSplitTransactions` leaves it after creation
            reportID: CONST.REPORT.SPLIT_REPORT_ID,
        };
        const childTransaction1: Transaction = {
            transactionID: childTransactionID1,
            amount: -5000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {originalTransactionID, source: CONST.IOU.TYPE.SPLIT},
            created: DateUtils.getDBTime(),
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
        };
        const childTransaction2: Transaction = {
            transactionID: childTransactionID2,
            amount: -5000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {originalTransactionID, source: CONST.IOU.TYPE.SPLIT},
            created: DateUtils.getDBTime(),
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
        };

        const child1IOUAction: ReportAction = {
            ...buildOptimisticIOUReportAction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                amount: 5000,
                currency: 'USD',
                comment: '',
                participants: [{accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}],
                transactionID: childTransactionID1,
                isPersonalTrackingExpense: true,
            }),
        };
        const child2IOUAction: ReportAction = {
            ...buildOptimisticIOUReportAction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                amount: 5000,
                currency: 'USD',
                comment: '',
                participants: [{accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}],
                transactionID: childTransactionID2,
                isPersonalTrackingExpense: true,
            }),
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, originalTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID1}`, childTransaction1);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID2}`, childTransaction2);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`, {
            [child1IOUAction.reportActionID]: child1IOUAction,
            [child2IOUAction.reportActionID]: child2IOUAction,
        });

        // And a search snapshot (e.g. "Spend > Expenses") that has already loaded and shows both split children,
        // per the bug report's prerequisite step: "Go to Spend > Expenses and verify that both split transactions
        // are displayed."
        const child1SnapshotKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID1}` as const;
        const child2SnapshotKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID2}` as const;
        const originalTransactionSnapshotKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}` as const;
        const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${unapprovedCashHash}` as const;
        const snapshotData: SearchResults['data'] = {};
        snapshotData[child1SnapshotKey] = childTransaction1;
        snapshotData[child2SnapshotKey] = childTransaction2;
        await Onyx.merge(snapshotKey, {
            data: snapshotData,
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE, isLoading: false},
        });
        await waitForBatchedUpdates();

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        let allReportActions: OnyxCollection<ReportActions>;
        let allSnapshots: OnyxCollection<SearchResults>;
        await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (allTransactions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (value) => (allReports = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, callback: (value) => (allReportNameValuePairs = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_ACTIONS, callback: (value) => (allReportActions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.SNAPSHOT, callback: (value) => (allSnapshots = value)});

        // When the user (from within the selfDM, per the bug repro) removes one of the two selfDM splits,
        // leaving the other as the sole remaining split — this triggers a reverse split that merges it back
        // into the original transaction.
        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: allReportActions,
            allReportNameValuePairsList: allReportNameValuePairs,
            allSnapshots,
            transactionData: {
                reportID: selfDMReport.reportID,
                originalTransactionID,
                splitExpenses: [{transactionID: childTransactionID1, amount: 10000, created: DateUtils.getDBTime(), reportID: CONST.REPORT.UNREPORTED_REPORT_ID}],
                splitExpensesTotal: undefined,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: undefined,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags: {},
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: selfDMReport,
            expenseReport: undefined,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // Then BOTH split children should be removed from the snapshot, and the revived original transaction
        // should take their place — so "Spend > Expenses" shows the reverted expense instead of nothing
        // (bug step 9) and doesn't show stale children on a subsequent re-split (bug step 12).
        const snapshotAfter = (await getOnyxValue(snapshotKey)) as SearchResults | undefined;
        const snapshotDataAfter = snapshotAfter?.data ?? {};
        expect(snapshotDataAfter[child1SnapshotKey]).toBeFalsy();
        expect(snapshotDataAfter[child2SnapshotKey]).toBeFalsy();
        expect(snapshotDataAfter[originalTransactionSnapshotKey]).toBeTruthy();
    });

    it('should keep the snapshot grouping currency when creating splits of a foreign-currency expense', async () => {
        // Given an EUR expense that a search snapshot has already converted into its USD grouping currency
        const expenseReport: Report = {
            ...createRandomReport(31, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
        };
        const transaction: Transaction = {
            amount: 10000,
            currency: 'EUR',
            transactionID: 'group-currency-split-original',
            reportID: expenseReport.reportID,
            created: DateUtils.getDBTime(),
            merchant: 'test',
        };
        const transactionThread: Report = {...createRandomReport(32, undefined)};
        const iouAction: ReportAction = {
            ...buildOptimisticIOUReportAction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: transaction.amount,
                currency: transaction.currency,
                comment: '',
                participants: [],
                transactionID: transaction.transactionID,
                iouReportID: expenseReport.reportID,
            }),
            childReportID: transactionThread.reportID,
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}`, transactionThread);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, {[iouAction.reportActionID]: iouAction});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);

        const originalTransactionSnapshotKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}` as const;
        const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${unapprovedCashHash}` as const;
        const snapshotData: SearchResults['data'] = {};
        snapshotData[originalTransactionSnapshotKey] = {
            ...transaction,
            groupAmount: 11000,
            groupCurrency: 'USD',
            groupExchangeRate: 1.1,
        };
        await Onyx.merge(snapshotKey, {
            data: snapshotData,
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE, isLoading: false},
        });
        await waitForBatchedUpdates();

        const splitTransactionID1 = 'group-currency-split-child-1';
        const splitTransactionID2 = 'group-currency-split-child-2';

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        let allSnapshots: OnyxCollection<SearchResults>;
        await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (allTransactions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (value) => (allReports = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, callback: (value) => (allReportNameValuePairs = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.SNAPSHOT, callback: (value) => (allSnapshots = value)});

        const transactionReportID = transaction.reportID ?? String(CONST.DEFAULT_NUMBER_ID);
        const reports = getTransactionAndExpenseReports(transactionReportID);

        // When the expense is split in half
        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            allReportNameValuePairsList: allReportNameValuePairs,
            allSnapshots,
            transactionData: {
                reportID: transactionReportID,
                originalTransactionID: transaction.transactionID,
                splitExpenses: [
                    {amount: transaction.amount / 2, transactionID: splitTransactionID1, created: ''},
                    {amount: transaction.amount / 2, transactionID: splitTransactionID2, created: ''},
                ],
                splitExpensesTotal: undefined,
            },
            searchContext: {currentSearchHash: unapprovedCashHash},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags: await getAllPolicyTags(),
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // Then each split keeps the snapshot's USD grouping instead of switching to the expense's own EUR,
        // so the Search selection total stays in a single currency while the request is pending.
        const snapshotAfter = await getOnyxValue(snapshotKey);
        const snapshotDataAfter = snapshotAfter?.data ?? {};
        const split1 = snapshotDataAfter[`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID1}`];
        const split2 = snapshotDataAfter[`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID2}`];

        expect(split1?.groupCurrency).toBe('USD');
        expect(split2?.groupCurrency).toBe('USD');
        expect(split1?.groupExchangeRate).toBe(1.1);
        expect(split2?.groupExchangeRate).toBe(1.1);
        expect(Math.abs(split1?.groupAmount ?? 0) + Math.abs(split2?.groupAmount ?? 0)).toBe(11000);
    });

    it('should keep the snapshot grouping currency for the reverted transaction when reverting a foreign-currency split', async () => {
        // Given a selfDM EUR expense split into two children that the snapshot converted into USD
        const selfDMReport = createSelfDM(33, RORY_ACCOUNT_ID);
        const originalTransactionID = 'group-currency-revert-original';
        const childTransactionID1 = 'group-currency-revert-child-1';
        const childTransactionID2 = 'group-currency-revert-child-2';

        const originalTransaction: Transaction = {
            transactionID: originalTransactionID,
            amount: -10000,
            currency: 'EUR',
            merchant: 'Test Merchant',
            comment: {comment: 'Original expense'},
            created: DateUtils.getDBTime(),
            reportID: CONST.REPORT.SPLIT_REPORT_ID,
        };
        const childTransaction1: Transaction = {
            transactionID: childTransactionID1,
            amount: -5000,
            currency: 'EUR',
            merchant: 'Test Merchant',
            comment: {originalTransactionID, source: CONST.IOU.TYPE.SPLIT},
            created: DateUtils.getDBTime(),
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
        };
        const childTransaction2: Transaction = {...childTransaction1, transactionID: childTransactionID2};

        const child1IOUAction: ReportAction = {
            ...buildOptimisticIOUReportAction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                amount: 5000,
                currency: 'EUR',
                comment: '',
                participants: [{accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}],
                transactionID: childTransactionID1,
                isPersonalTrackingExpense: true,
            }),
        };
        const child2IOUAction: ReportAction = {
            ...buildOptimisticIOUReportAction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                amount: 5000,
                currency: 'EUR',
                comment: '',
                participants: [{accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}],
                transactionID: childTransactionID2,
                isPersonalTrackingExpense: true,
            }),
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, originalTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID1}`, childTransaction1);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID2}`, childTransaction2);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`, {
            [child1IOUAction.reportActionID]: child1IOUAction,
            [child2IOUAction.reportActionID]: child2IOUAction,
        });

        const child1SnapshotKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID1}` as const;
        const child2SnapshotKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID2}` as const;
        const originalTransactionSnapshotKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}` as const;
        const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${unapprovedCashHash}` as const;
        const snapshotData: SearchResults['data'] = {};
        snapshotData[child1SnapshotKey] = {...childTransaction1, groupAmount: -5500, groupCurrency: 'USD', groupExchangeRate: 1.1};
        snapshotData[child2SnapshotKey] = {...childTransaction2, groupAmount: -5500, groupCurrency: 'USD', groupExchangeRate: 1.1};
        await Onyx.merge(snapshotKey, {
            data: snapshotData,
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE, isLoading: false},
        });
        await waitForBatchedUpdates();

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        let allReportActions: OnyxCollection<ReportActions>;
        let allSnapshots: OnyxCollection<SearchResults>;
        await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (allTransactions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (value) => (allReports = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, callback: (value) => (allReportNameValuePairs = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_ACTIONS, callback: (value) => (allReportActions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.SNAPSHOT, callback: (value) => (allSnapshots = value)});

        // When one of the two splits is removed, reverting the split back into a single expense
        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: allReportActions,
            allReportNameValuePairsList: allReportNameValuePairs,
            allSnapshots,
            transactionData: {
                reportID: selfDMReport.reportID,
                originalTransactionID,
                splitExpenses: [{transactionID: childTransactionID1, amount: 10000, created: DateUtils.getDBTime(), reportID: CONST.REPORT.UNREPORTED_REPORT_ID}],
                splitExpensesTotal: undefined,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: undefined,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags: {},
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: selfDMReport,
            expenseReport: undefined,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // Then the restored expense is converted from the removed children's rate against the amount it was
        // actually reverted to (10000 EUR-cents), not left in EUR and not scaled from a single child's amount.
        const snapshotAfter = await getOnyxValue(snapshotKey);
        const revertedTransaction = snapshotAfter?.data?.[originalTransactionSnapshotKey];

        expect(revertedTransaction?.groupCurrency).toBe('USD');
        expect(revertedTransaction?.groupExchangeRate).toBe(1.1);
        expect(Math.abs(revertedTransaction?.groupAmount ?? 0)).toBe(11000);
    });

    it('should keep the snapshot grouping currency when editing existing foreign-currency splits', async () => {
        // Given a selfDM EUR expense already split into two children that the snapshot converted into USD.
        // The original is no longer in the snapshot — creating the splits removed it.
        const selfDMReport = createSelfDM(34, RORY_ACCOUNT_ID);
        const originalTransactionID = 'group-currency-edit-original';
        const childTransactionID1 = 'group-currency-edit-child-1';
        const childTransactionID2 = 'group-currency-edit-child-2';

        const originalTransaction: Transaction = {
            transactionID: originalTransactionID,
            amount: -10000,
            currency: 'EUR',
            merchant: 'Test Merchant',
            comment: {comment: 'Original expense'},
            created: DateUtils.getDBTime(),
            reportID: CONST.REPORT.SPLIT_REPORT_ID,
        };
        const childTransaction1: Transaction = {
            transactionID: childTransactionID1,
            amount: -5000,
            currency: 'EUR',
            merchant: 'Test Merchant',
            comment: {originalTransactionID, source: CONST.IOU.TYPE.SPLIT},
            created: DateUtils.getDBTime(),
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
        };
        const childTransaction2: Transaction = {...childTransaction1, transactionID: childTransactionID2};

        const child1IOUAction: ReportAction = {
            ...buildOptimisticIOUReportAction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                amount: 5000,
                currency: 'EUR',
                comment: '',
                participants: [{accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}],
                transactionID: childTransactionID1,
                isPersonalTrackingExpense: true,
            }),
        };
        const child2IOUAction: ReportAction = {
            ...buildOptimisticIOUReportAction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                amount: 5000,
                currency: 'EUR',
                comment: '',
                participants: [{accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}],
                transactionID: childTransactionID2,
                isPersonalTrackingExpense: true,
            }),
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, originalTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID1}`, childTransaction1);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID2}`, childTransaction2);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`, {
            [child1IOUAction.reportActionID]: child1IOUAction,
            [child2IOUAction.reportActionID]: child2IOUAction,
        });

        const child1SnapshotKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID1}` as const;
        const child2SnapshotKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID2}` as const;
        const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${unapprovedCashHash}` as const;
        const snapshotData: SearchResults['data'] = {};
        snapshotData[child1SnapshotKey] = {...childTransaction1, groupAmount: -5500, groupCurrency: 'USD', groupExchangeRate: 1.1};
        snapshotData[child2SnapshotKey] = {...childTransaction2, groupAmount: -5500, groupCurrency: 'USD', groupExchangeRate: 1.1};
        await Onyx.merge(snapshotKey, {
            data: snapshotData,
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE, isLoading: false},
        });
        await waitForBatchedUpdates();

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        let allReportActions: OnyxCollection<ReportActions>;
        let allSnapshots: OnyxCollection<SearchResults>;
        await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (allTransactions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (value) => (allReports = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, callback: (value) => (allReportNameValuePairs = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_ACTIONS, callback: (value) => (allReportActions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.SNAPSHOT, callback: (value) => (allSnapshots = value)});

        // When the amounts of both splits are edited
        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: allReportActions,
            allReportNameValuePairsList: allReportNameValuePairs,
            allSnapshots,
            transactionData: {
                reportID: selfDMReport.reportID,
                originalTransactionID,
                splitExpenses: [
                    {transactionID: childTransactionID1, amount: 7000, created: DateUtils.getDBTime(), reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
                    {transactionID: childTransactionID2, amount: 3000, created: DateUtils.getDBTime(), reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
                ],
                splitExpensesTotal: undefined,
            },
            searchContext: {currentSearchHash: unapprovedCashHash},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: undefined,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags: {},
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: selfDMReport,
            expenseReport: undefined,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // Then the edited splits stay converted into the snapshot's USD grouping
        const snapshotAfter = await getOnyxValue(snapshotKey);
        const editedSplit1 = snapshotAfter?.data?.[child1SnapshotKey];
        const editedSplit2 = snapshotAfter?.data?.[child2SnapshotKey];

        expect(editedSplit1?.groupCurrency).toBe('USD');
        expect(editedSplit2?.groupCurrency).toBe('USD');
        expect(editedSplit1?.groupExchangeRate).toBe(1.1);
        expect(editedSplit2?.groupExchangeRate).toBe(1.1);
        expect(Math.abs(editedSplit1?.groupAmount ?? 0)).toBe(7700);
        expect(Math.abs(editedSplit2?.groupAmount ?? 0)).toBe(3300);
    });

    /**
     * Sets up a selfDM EUR expense already split into `childTransactionIDs`, each worth 5000 EUR-cents, plus a
     * search snapshot holding those children. With `shouldConvertInSnapshot` the snapshot converts them to USD.
     */
    async function setUpConvertedSelfDMSplits(selfDMReportNumber: number, originalTransactionID: string, childTransactionIDs: string[], shouldConvertInSnapshot: boolean) {
        const selfDMReport = createSelfDM(selfDMReportNumber, RORY_ACCOUNT_ID);
        const originalTransaction: Transaction = {
            transactionID: originalTransactionID,
            amount: -5000 * childTransactionIDs.length,
            currency: 'EUR',
            merchant: 'Test Merchant',
            comment: {comment: 'Original expense'},
            created: DateUtils.getDBTime(),
            reportID: CONST.REPORT.SPLIT_REPORT_ID,
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, originalTransaction);

        const snapshotData: SearchResults['data'] = {};
        const childIOUActions: Record<string, ReportAction> = {};
        for (const childTransactionID of childTransactionIDs) {
            const childTransaction: Transaction = {
                transactionID: childTransactionID,
                amount: -5000,
                currency: 'EUR',
                merchant: 'Test Merchant',
                comment: {originalTransactionID, source: CONST.IOU.TYPE.SPLIT},
                created: DateUtils.getDBTime(),
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID}`, childTransaction);

            const childIOUAction: ReportAction = {
                ...buildOptimisticIOUReportAction({
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                    amount: 5000,
                    currency: 'EUR',
                    comment: '',
                    participants: [{accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}],
                    transactionID: childTransactionID,
                    isPersonalTrackingExpense: true,
                }),
            };
            childIOUActions[childIOUAction.reportActionID] = childIOUAction;
            snapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID}`] = shouldConvertInSnapshot
                ? {...childTransaction, groupAmount: -5500, groupCurrency: 'USD', groupExchangeRate: 1.1}
                : childTransaction;
        }
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`, childIOUActions);

        const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${unapprovedCashHash}` as const;
        await Onyx.merge(snapshotKey, {
            data: snapshotData,
            search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE, isLoading: false},
        });
        await waitForBatchedUpdates();

        return {selfDMReport, snapshotKey};
    }

    /** Runs the split-expenses flow against the scenario built by `setUpConvertedSelfDMSplits`. */
    async function runSelfDMSplitExpensesFlow(selfDMReport: Report, originalTransactionID: string, splitExpenses: SplitExpense[]) {
        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        let allReportActions: OnyxCollection<ReportActions>;
        let allSnapshots: OnyxCollection<SearchResults>;
        await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (allTransactions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (value) => (allReports = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, callback: (value) => (allReportNameValuePairs = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_ACTIONS, callback: (value) => (allReportActions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.SNAPSHOT, callback: (value) => (allSnapshots = value)});

        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: allReportActions,
            allReportNameValuePairsList: allReportNameValuePairs,
            allSnapshots,
            transactionData: {
                reportID: selfDMReport.reportID,
                originalTransactionID,
                splitExpenses,
                splitExpensesTotal: undefined,
            },
            searchContext: {currentSearchHash: unapprovedCashHash},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: undefined,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags: {},
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: selfDMReport,
            expenseReport: undefined,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();
    }

    it('should keep the snapshot grouping currency for a split added to an existing foreign-currency split set', async () => {
        // Given two existing EUR splits that the snapshot converted into USD
        const originalTransactionID = 'group-currency-add-original';
        const childTransactionID1 = 'group-currency-add-child-1';
        const childTransactionID2 = 'group-currency-add-child-2';
        const addedTransactionID = 'group-currency-add-child-3';
        const {selfDMReport, snapshotKey} = await setUpConvertedSelfDMSplits(35, originalTransactionID, [childTransactionID1, childTransactionID2], true);

        // When a third split is added, so the new split has no entry of its own in the snapshot yet
        await runSelfDMSplitExpensesFlow(selfDMReport, originalTransactionID, [
            {transactionID: childTransactionID1, amount: 4000, created: DateUtils.getDBTime(), reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
            {transactionID: childTransactionID2, amount: 3000, created: DateUtils.getDBTime(), reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
            {transactionID: addedTransactionID, amount: 3000, created: DateUtils.getDBTime(), reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
        ]);

        // Then it borrows the conversion of its siblings instead of falling back to the expense's own EUR
        const snapshotAfter = await getOnyxValue(snapshotKey);
        const addedSplit = snapshotAfter?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${addedTransactionID}`];

        expect(addedSplit?.groupCurrency).toBe('USD');
        expect(addedSplit?.groupExchangeRate).toBe(1.1);
        expect(Math.abs(addedSplit?.groupAmount ?? 0)).toBe(3300);
    });

    it('should keep the snapshot grouping currency for the splits left after deleting one of them', async () => {
        // Given three existing EUR splits that the snapshot converted into USD
        const originalTransactionID = 'group-currency-delete-original';
        const childTransactionID1 = 'group-currency-delete-child-1';
        const childTransactionID2 = 'group-currency-delete-child-2';
        const childTransactionID3 = 'group-currency-delete-child-3';
        const {selfDMReport, snapshotKey} = await setUpConvertedSelfDMSplits(36, originalTransactionID, [childTransactionID1, childTransactionID2, childTransactionID3], true);

        // When one of them is deleted and the remaining two absorb its amount
        await runSelfDMSplitExpensesFlow(selfDMReport, originalTransactionID, [
            {transactionID: childTransactionID1, amount: 10000, created: DateUtils.getDBTime(), reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
            {transactionID: childTransactionID2, amount: 5000, created: DateUtils.getDBTime(), reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
        ]);

        // Then the surviving splits stay converted and the deleted one is gone from the snapshot
        const snapshotAfter = await getOnyxValue(snapshotKey);
        const survivingSplit1 = snapshotAfter?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID1}`];
        const survivingSplit2 = snapshotAfter?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID2}`];

        expect(survivingSplit1?.groupCurrency).toBe('USD');
        expect(survivingSplit2?.groupCurrency).toBe('USD');
        expect(Math.abs(survivingSplit1?.groupAmount ?? 0)).toBe(11000);
        expect(Math.abs(survivingSplit2?.groupAmount ?? 0)).toBe(5500);
        expect(snapshotAfter?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID3}`]).toBeFalsy();
    });

    it('should fall back to the expense currency when the snapshot holds no conversion', async () => {
        // Given two existing EUR splits that the snapshot stores without any grouping conversion
        const originalTransactionID = 'no-conversion-original';
        const childTransactionID1 = 'no-conversion-child-1';
        const childTransactionID2 = 'no-conversion-child-2';
        const {selfDMReport, snapshotKey} = await setUpConvertedSelfDMSplits(37, originalTransactionID, [childTransactionID1, childTransactionID2], false);

        // When the splits are edited
        await runSelfDMSplitExpensesFlow(selfDMReport, originalTransactionID, [
            {transactionID: childTransactionID1, amount: 7000, created: DateUtils.getDBTime(), reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
            {transactionID: childTransactionID2, amount: 3000, created: DateUtils.getDBTime(), reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
        ]);

        // Then each split is grouped by its own currency, with no invented exchange rate
        const snapshotAfter = await getOnyxValue(snapshotKey);
        const editedSplit1 = snapshotAfter?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID1}`];
        const editedSplit2 = snapshotAfter?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID2}`];

        expect(editedSplit1?.groupCurrency).toBe('EUR');
        expect(editedSplit2?.groupCurrency).toBe('EUR');
        expect(editedSplit1?.groupExchangeRate).toBeUndefined();
        expect(editedSplit2?.groupExchangeRate).toBeUndefined();
        expect(Math.abs(editedSplit1?.groupAmount ?? 0)).toBe(7000);
        expect(Math.abs(editedSplit2?.groupAmount ?? 0)).toBe(3000);
    });

    it('should migrate split thread comments to the original transaction thread when reverting a split', async () => {
        const amount = 10000;
        let expenseReport: OnyxEntry<Report>;
        let chatReport: OnyxEntry<Report>;
        let originalTransactionID: string | undefined;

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
        setWorkspaceApprovalMode(policy, CARLOS_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined);
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            },
        });

        requestMoney({
            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            conciergeChat: undefined,
            report: chatReport,
            participantParams: {
                payeeEmail: RORY_EMAIL,
                payeeAccountID: RORY_ACCOUNT_ID,
                participant: {login: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID, isPolicyExpenseChat: true, reportID: chatReport?.reportID},
            },
            transactionParams: {
                amount,
                attendees: [],
                currency: CONST.CURRENCY.USD,
                created: '',
                merchant: 'TestMerchant',
                comment: 'test comment',
            },
            shouldGenerateTransactionThreadReport: true,
            isASAPSubmitBetaEnabled: false,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            transactionViolations: {},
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
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);
            },
        });
        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
            callback: (allReportActions) => {
                const iouActions = Object.values(allReportActions ?? {}).filter((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                    isMoneyRequestAction(reportAction),
                );
                const originalMessage = isMoneyRequestAction(iouActions?.at(0)) ? getOriginalMessage(iouActions?.at(0)) : undefined;
                originalTransactionID = originalMessage?.IOUTransactionID;
            },
        });

        const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        const originalReportID = originalTransaction?.reportID;

        // Step 1: Split into 2 child transactions
        const splitTransactionID1 = rand64();
        const splitTransactionID2 = rand64();

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        let allReportActions: OnyxCollection<ReportActions>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (value) => {
                allTransactions = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (value) => {
                allReports = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
            callback: (value) => {
                allReportNameValuePairs = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
            callback: (value) => {
                allReportActions = value;
            },
        });

        const reportID = originalReportID ?? String(CONST.DEFAULT_NUMBER_ID);
        const allPolicyTags = await getAllPolicyTags();
        let reports = getTransactionAndExpenseReports(reportID);

        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: allReportActions,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID,
                originalTransactionID: originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                splitExpenses: [
                    {transactionID: splitTransactionID1, amount: amount / 2, created: DateUtils.getDBTime()},
                    {transactionID: splitTransactionID2, amount: amount / 2, created: DateUtils.getDBTime()},
                ],
                splitExpensesTotal: undefined,
            },
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // Verify child transactions were created
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (value) => {
                allTransactions = value;
            },
        });
        const childTxs = Object.values(allTransactions ?? {}).filter((tx) => tx?.comment?.originalTransactionID === originalTransactionID);
        expect(childTxs.length).toBeGreaterThan(0);

        // Step 2: Find the split's transaction thread and add a comment to it
        let splitThreadReportID: string | undefined;
        const splitTx1 = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID1}`];
        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${splitTx1?.reportID}`,
            callback: (reportActions) => {
                const iouAction = Object.values(reportActions ?? {}).find(
                    (action): action is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                        isMoneyRequestAction(action) && getOriginalMessage(action)?.IOUTransactionID === splitTransactionID1,
                );
                splitThreadReportID = iouAction?.childReportID;
            },
        });

        expect(splitThreadReportID).toBeDefined();

        const commentReportActionID = rand64();
        const commentCreated = DateUtils.getDBTime();

        const reportAction = {
            ...createRandomReportAction(1),
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            reportActionID: commentReportActionID,
            reportID: splitThreadReportID,
            actorAccountID: RORY_ACCOUNT_ID,
            created: commentCreated,
            message: [{type: 'COMMENT', html: 'Test comment to preserve', text: 'Test comment to preserve'}],
            originalMessage: {html: 'Test comment to preserve', whisperedTo: []},
            shouldShow: true,
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${splitThreadReportID}`, {
            [commentReportActionID]: reportAction,
        });
        await waitForBatchedUpdates();

        // Verify comment was written to the split thread
        const splitThreadActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${splitThreadReportID}`);
        expect(splitThreadActions?.[commentReportActionID]).toBeDefined();
        expect(splitThreadActions?.[commentReportActionID]?.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT);

        // Step 3: Revert to 1 split (triggers isReverseSplitOperation)
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (value) => {
                allTransactions = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (value) => {
                allReports = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
            callback: (value) => {
                allReportNameValuePairs = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
            callback: (value) => {
                allReportActions = value;
            },
        });

        reports = getTransactionAndExpenseReports(reportID);

        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: allReportActions,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID,
                originalTransactionID: originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                splitExpenses: [{transactionID: splitTransactionID1, amount, created: DateUtils.getDBTime()}],
                splitExpensesTotal: undefined,
            },
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // Step 4: Verify the original transaction is restored with correct data
        const restoredTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        expect(restoredTransaction).toBeDefined();
        expect(restoredTransaction?.transactionID).toBe(originalTransactionID);
        expect(restoredTransaction?.amount).toBe(-amount);
        expect(restoredTransaction?.currency).toBe(CONST.CURRENCY.USD);

        // The chosen split (split1) is force-deleted
        const deletedSplit1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID1}`);
        expect(deletedSplit1).toBeFalsy();

        // The other split (split2) is marked pendingAction: delete
        const deletedSplit2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID2}`);
        expect(deletedSplit2?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

        // Step 5: Verify the new IOU action for the restored original transaction
        const revertExpenseReportID = reports.expenseReport?.reportID;
        let newIOUAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> | undefined;
        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${revertExpenseReportID}`,
            callback: (reportActions) => {
                newIOUAction = Object.values(reportActions ?? {}).findLast(
                    (action): action is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                        isMoneyRequestAction(action) && getOriginalMessage(action)?.IOUTransactionID === originalTransactionID,
                );
            },
        });

        expect(newIOUAction).toBeDefined();
        expect(newIOUAction?.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.IOU);
        if (!newIOUAction) {
            throw new Error('Expected to find the new IOU action.');
        }
        const newIOUOriginalMessage = getOriginalMessage(newIOUAction);
        expect(newIOUOriginalMessage?.IOUTransactionID).toBe(originalTransactionID);
        expect(newIOUOriginalMessage?.type).toBe(CONST.IOU.REPORT_ACTION_TYPE.CREATE);

        // Verify the IOU action child counts
        expect(newIOUAction?.childCommenterCount).toBe(1);
        expect(newIOUAction?.childOldestFourAccountIDs).toBe(`${RORY_ACCOUNT_ID}`);
        expect(newIOUAction?.childVisibleActionCount).toBe(1);
        expect(newIOUAction?.childLastVisibleActionCreated).toBe(commentCreated);

        const newThreadReportID = newIOUAction?.childReportID;
        expect(newThreadReportID).toBeDefined();
        expect(newThreadReportID).not.toBe(splitThreadReportID);

        // Step 6: Verify the new transaction thread report exists
        const newThreadReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${newThreadReportID}`);
        expect(newThreadReport).toBeDefined();
        expect(newThreadReport?.reportID).toBe(newThreadReportID);

        // Step 7: Verify the comment was migrated to the new thread
        const newThreadActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${newThreadReportID}`);
        expect(newThreadActions?.[commentReportActionID]).toBeDefined();
        expect(newThreadActions?.[commentReportActionID]?.reportID).toBe(newThreadReportID);
        expect(newThreadActions?.[commentReportActionID]?.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT);
        expect(newThreadActions?.[commentReportActionID]?.actorAccountID).toBe(RORY_ACCOUNT_ID);
        expect(newThreadActions?.[commentReportActionID]?.created).toBe(commentCreated);
        expect(newThreadActions?.[commentReportActionID]?.message).toEqual(reportAction.message);

        // The comment should no longer be accessible from the old split thread (thread is deleted during revert)
        const updatedSplitThreadActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${splitThreadReportID}`);
        expect(updatedSplitThreadActions?.[commentReportActionID] ?? null).toBeFalsy();
    });

    it('should set navigate-back URL and use backward navigation pattern when reverse-split deletes the last transaction in expense report', async () => {
        const Navigation = jest.requireMock('@src/libs/Navigation/Navigation');

        const Report = jest.requireMock('@src/libs/actions/Report');

        // Given an expense report that is the only transaction in its parent chat,
        // with an existing child transaction from a previous split (in a different report),
        // so the expense report will be deleted when the reverse split happens
        const chatReport: Report = {
            ...createRandomReport(10, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
        };
        const expenseReport: Report = {
            ...createRandomReport(11, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            chatReportID: chatReport.reportID,
            parentReportID: chatReport.reportID,
        };

        const originalTransaction: Transaction = {
            amount: 10000,
            currency: 'USD',
            transactionID: 'orig-nav-1',
            reportID: expenseReport.reportID,
            created: DateUtils.getDBTime(),
            merchant: 'test',
        };
        const childReport: Report = {
            ...createRandomReport(12, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
        };
        const childTransaction: Transaction = {
            amount: 5000,
            currency: 'USD',
            transactionID: 'child-nav-1',
            reportID: childReport.reportID,
            created: DateUtils.getDBTime(),
            merchant: 'test',
            comment: {
                originalTransactionID: originalTransaction.transactionID,
                source: CONST.IOU.TYPE.SPLIT,
            },
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${childReport.reportID}`, childReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransaction.transactionID}`, originalTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${childTransaction.transactionID}`, childTransaction);

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (value) => {
                allTransactions = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (value) => {
                allReports = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
            callback: (value) => {
                allReportNameValuePairs = value;
            },
        });

        const reportID1 = expenseReport.reportID;
        const allPolicyTags1 = await getAllPolicyTags();
        const reports1 = getTransactionAndExpenseReports(reportID1);

        // When the user reduces splits to 1 (triggering a reverse-split that will delete the expense report)
        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID: reportID1,
                originalTransactionID: originalTransaction.transactionID,
                splitExpenses: [{transactionID: childTransaction.transactionID, amount: 10000, created: DateUtils.getDBTime()}],
                splitExpensesTotal: undefined,
            },
            searchContext: {
                currentSearchHash: -2,
            },
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags: allPolicyTags1,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports1.transactionReport,
            expenseReport: reports1.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });

        await waitForBatchedUpdates();

        // Then setDeleteTransactionNavigateBackUrl should be called with the parent chat route
        // because the expense report is being deleted and we need to suppress the "Not here" page

        expect(Report.setDeleteTransactionNavigateBackUrl).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(chatReport.reportID));

        // Then navigateBackOnDeleteTransaction should be used (which calls dismissToSuperWideRHP + goBack)
        // instead of dismissModalWithReport

        expect(Navigation.dismissToSuperWideRHP).toHaveBeenCalled();

        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(chatReport.reportID));

        expect(Navigation.dismissModalWithReport).not.toHaveBeenCalled();
    });

    it('should navigate to expense report normally when reverse-split is not the last transaction', async () => {
        const Navigation = jest.requireMock('@src/libs/Navigation/Navigation');

        const Report = jest.requireMock('@src/libs/actions/Report');

        // Given an expense report with two transactions (so it won't be deleted by the reverse split),
        // and one of those transactions has an existing child from a previous split
        const chatReport: Report = {
            ...createRandomReport(20, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
        };
        const expenseReport: Report = {
            ...createRandomReport(21, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            chatReportID: chatReport.reportID,
            parentReportID: chatReport.reportID,
        };
        const originalTransaction: Transaction = {
            amount: 10000,
            currency: 'USD',
            transactionID: 'orig-nav-2',
            reportID: expenseReport.reportID,
            created: DateUtils.getDBTime(),
            merchant: 'test',
        };
        const otherTransaction: Transaction = {
            amount: 5000,
            currency: 'USD',
            transactionID: 'other-nav-2',
            reportID: expenseReport.reportID,
            created: DateUtils.getDBTime(),
            merchant: 'other test',
        };
        const childReport: Report = {
            ...createRandomReport(22, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
        };
        const childTransaction: Transaction = {
            amount: 5000,
            currency: 'USD',
            transactionID: 'child-nav-2',
            reportID: childReport.reportID,
            created: DateUtils.getDBTime(),
            merchant: 'test',
            comment: {
                originalTransactionID: originalTransaction.transactionID,
                source: CONST.IOU.TYPE.SPLIT,
            },
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, chatReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${childReport.reportID}`, childReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransaction.transactionID}`, originalTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${otherTransaction.transactionID}`, otherTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${childTransaction.transactionID}`, childTransaction);

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (value) => {
                allTransactions = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (value) => {
                allReports = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
            callback: (value) => {
                allReportNameValuePairs = value;
            },
        });

        const reportID2 = expenseReport.reportID;
        const allPolicyTags2 = await getAllPolicyTags();
        const reports2 = getTransactionAndExpenseReports(reportID2);

        // When the user reduces splits to 1 (triggering a reverse-split, but the expense report still has another transaction)
        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID: reportID2,
                originalTransactionID: originalTransaction.transactionID,
                splitExpenses: [{transactionID: childTransaction.transactionID, amount: 10000, created: DateUtils.getDBTime()}],
                splitExpensesTotal: undefined,
            },
            searchContext: {
                currentSearchHash: -2,
            },
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags: allPolicyTags2,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports2.transactionReport,
            expenseReport: reports2.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });

        await waitForBatchedUpdates();

        // Then setDeleteTransactionNavigateBackUrl should not be called because the expense report
        // still has other transactions and won't be deleted

        expect(Report.setDeleteTransactionNavigateBackUrl).not.toHaveBeenCalled();

        // Then navigation should go to the expense report since it still exists

        expect(Navigation.dismissModalWithReport).toHaveBeenCalledWith({reportID: expenseReport.reportID}, expect.anything(), {forceReplace: false});
    });
});

describe('updateSplitTransactionsFromSplitExpensesFlow', () => {
    it("should update split transaction's description correctly ", async () => {
        const amount = 10000;
        let expenseReport: OnyxEntry<Report>;
        let chatReport: OnyxEntry<Report>;
        let originalTransactionID;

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
        await waitForBatchedUpdates();
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            },
        });
        requestMoney({
            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            conciergeChat: undefined,
            report: chatReport,
            participantParams: {
                payeeEmail: RORY_EMAIL,
                payeeAccountID: RORY_ACCOUNT_ID,
                participant: {login: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID, isPolicyExpenseChat: true, reportID: chatReport?.reportID},
            },
            transactionParams: {
                amount,
                attendees: [],
                currency: CONST.CURRENCY.USD,
                created: '',
                merchant: 'NASDAQ',
                comment: '*hey* `hey`',
            },
            shouldGenerateTransactionThreadReport: true,
            isASAPSubmitBetaEnabled: false,
            currentUserAccountIDParam: 123,
            currentUserEmailParam: 'existing@example.com',
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            existingTransactionDraft: undefined,
            isSelfTourViewed: false,
            personalDetails: {},
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            rules: undefined,
        });
        await waitForBatchedUpdates();
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);
            },
        });
        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
            callback: (allReportsAction) => {
                const iouActions = Object.values(allReportsAction ?? {}).filter((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                    isMoneyRequestAction(reportAction),
                );
                const originalMessage = isMoneyRequestAction(iouActions?.at(0)) ? getOriginalMessage(iouActions?.at(0)) : undefined;
                originalTransactionID = originalMessage?.IOUTransactionID;
            },
        });

        const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        const draftTransaction: Transaction = {
            reportID: originalTransaction?.reportID ?? '456',
            transactionID: originalTransaction?.transactionID ?? '234',
            amount,
            created: originalTransaction?.created ?? DateUtils.getDBTime(),
            currency: CONST.CURRENCY.USD,
            merchant: originalTransaction?.merchant ?? '',
            comment: {
                originalTransactionID,
                comment: originalTransaction?.comment?.comment ?? '',
                splitExpenses: [
                    {
                        transactionID: '235',
                        amount: amount / 2,
                        description: '<strong>hey</strong><br /><code>hey</code>',
                        created: DateUtils.getDBTime(),
                    },
                    {
                        transactionID: '234',
                        amount: amount / 2,
                        description: '*hey1* `hey`',
                        created: DateUtils.getDBTime(),
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
        };

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (value) => {
                allTransactions = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (value) => {
                allReports = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
            callback: (value) => {
                allReportNameValuePairs = value;
            },
        });

        const reportID = draftTransaction?.reportID ?? String(CONST.DEFAULT_NUMBER_ID);
        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(reportID);

        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID,
                originalTransactionID: draftTransaction?.comment?.originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                splitExpenses: draftTransaction?.comment?.splitExpenses ?? [],
                splitExpensesTotal: draftTransaction?.comment?.splitExpensesTotal,
            },
            searchContext: {
                currentSearchHash: -2,
            },
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        const split1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}235`);
        expect(split1?.comment?.comment).toBe('<strong>hey</strong><br /><code>hey</code>');
        const split2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}234`);
        expect(split2?.comment?.comment).toBe('<strong>hey1</strong> <code>hey</code>');
    });

    it("should not create new expense report if the admin split the employee's expense", async () => {
        const amount = 10000;
        let expenseReport: OnyxEntry<Report>;
        let chatReport: OnyxEntry<Report>;
        let originalTransactionID;

        const policyID = generatePolicyID();
        createWorkspace({
            conciergeChat: undefined,
            policyOwner: {email: RORY_EMAIL, accountID: RORY_ACCOUNT_ID},
            makeMeAdmin: true,
            policyName: "Rory's Workspace",
            policyID,
            introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            currency: undefined,
            isSelfTourViewed: false,
            hasActiveAdminPolicies: false,
            hasOwnedPaidPolicy: false,
            activePolicy: undefined,
            delegateAccountID: undefined,
        });

        const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
        // Change the approval mode for the policy since default is Submit and Close
        setWorkspaceApprovalMode(policy, RORY_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined);
        await waitForBatchedUpdates();
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            },
        });
        requestMoney({
            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            conciergeChat: undefined,
            report: chatReport,
            participantParams: {
                payeeEmail: CARLOS_EMAIL,
                payeeAccountID: CARLOS_ACCOUNT_ID,
                participant: {login: RORY_EMAIL, accountID: RORY_ACCOUNT_ID, isPolicyExpenseChat: true, reportID: chatReport?.reportID},
            },
            transactionParams: {
                amount,
                attendees: [],
                currency: CONST.CURRENCY.USD,
                created: '',
                merchant: 'NASDAQ',
                comment: '*hey* `hey`',
            },
            shouldGenerateTransactionThreadReport: true,
            isASAPSubmitBetaEnabled: false,
            currentUserAccountIDParam: 123,
            currentUserEmailParam: 'existing@example.com',
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            existingTransactionDraft: undefined,
            isSelfTourViewed: false,
            personalDetails: {},
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            rules: undefined,
        });
        await waitForBatchedUpdates();
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);
            },
        });
        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
            callback: (allReportsAction) => {
                const iouActions = Object.values(allReportsAction ?? {}).filter((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                    isMoneyRequestAction(reportAction),
                );
                const originalMessage = isMoneyRequestAction(iouActions?.at(0)) ? getOriginalMessage(iouActions?.at(0)) : undefined;
                originalTransactionID = originalMessage?.IOUTransactionID;
            },
        });

        const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        const draftTransaction: Transaction = {
            reportID: originalTransaction?.reportID ?? '456',
            transactionID: originalTransaction?.transactionID ?? '234',
            amount,
            created: originalTransaction?.created ?? DateUtils.getDBTime(),
            currency: CONST.CURRENCY.USD,
            merchant: originalTransaction?.merchant ?? '',
            comment: {
                originalTransactionID,
                comment: originalTransaction?.comment?.comment ?? '',
                splitExpenses: [
                    {
                        transactionID: '235',
                        amount: amount / 2,
                        description: '<strong>hey</strong><br /><code>hey</code>',
                        created: DateUtils.getDBTime(),
                    },
                    {
                        transactionID: '234',
                        amount: amount / 2,
                        description: '*hey1* `hey`',
                        created: DateUtils.getDBTime(),
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
        };

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (value) => {
                allTransactions = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (value) => {
                allReports = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
            callback: (value) => {
                allReportNameValuePairs = value;
            },
        });

        const reportID = draftTransaction?.reportID ?? String(CONST.DEFAULT_NUMBER_ID);
        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(reportID);

        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID,
                originalTransactionID: draftTransaction?.comment?.originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                splitExpenses: draftTransaction?.comment?.splitExpenses ?? [],
                splitExpensesTotal: draftTransaction?.comment?.splitExpensesTotal,
            },
            searchContext: {
                currentSearchHash: -2,
            },
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        const split1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}235`);
        expect(split1?.reportID).toBe(expenseReport?.reportID);
        const split2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}234`);
        expect(split2?.reportID).toBe(expenseReport?.reportID);
    });

    it('keeps a submitted report waiting on its approver after its expense is split', async () => {
        const amount = 10000;
        let expenseReport: OnyxEntry<Report>;
        let chatReport: OnyxEntry<Report>;
        let originalTransactionID: string | undefined;
        let firstIOU: ReportAction | undefined;

        // Given a workspace with approvals, where Rory submits to Carlos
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
        setWorkspaceApprovalMode(policy, CARLOS_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined);
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            },
        });

        // And Rory's expense on a report that was submitted to Carlos
        requestMoney({
            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            conciergeChat: undefined,
            report: chatReport,
            participantParams: {
                payeeEmail: RORY_EMAIL,
                payeeAccountID: RORY_ACCOUNT_ID,
                participant: {login: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID, isPolicyExpenseChat: true, reportID: chatReport?.reportID},
            },
            transactionParams: {amount, attendees: [], currency: CONST.CURRENCY.USD, created: '', merchant: 'Test'},
            shouldGenerateTransactionThreadReport: true,
            isASAPSubmitBetaEnabled: false,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            isSelfTourViewed: false,
            personalDetails: {},
            existingTransactionDraft: undefined,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            rules: undefined,
        });
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport?.reportID}`, {
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            nextStep: null,
        });
        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
            callback: (allReportsAction) => {
                const iouActions = Object.values(allReportsAction ?? {}).filter((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                    isMoneyRequestAction(reportAction),
                );
                firstIOU = iouActions?.at(0);
                originalTransactionID = isMoneyRequestAction(firstIOU) ? getOriginalMessage(firstIOU)?.IOUTransactionID : undefined;
            },
        });
        await waitForBatchedUpdates();

        const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        const allTransactions = await getOnyxValue(ONYXKEYS.COLLECTION.TRANSACTION);
        const allReports = await getOnyxValue(ONYXKEYS.COLLECTION.REPORT);
        const allReportNameValuePairs = await getOnyxValue(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
        const reportID = originalTransaction?.reportID ?? String(CONST.DEFAULT_NUMBER_ID);
        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(reportID);

        // When the expense is split in two
        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {[CARLOS_EMAIL]: {accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL}},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID,
                originalTransactionID: originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                splitExpenses: [
                    {transactionID: 'split-1', amount: amount / 2, description: 'Split 1', created: DateUtils.getDBTime()},
                    {transactionID: 'split-2', amount: amount / 2, description: 'Split 2', created: DateUtils.getDBTime()},
                ],
                splitExpensesTotal: amount,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: reports.expenseReport,
            firstIOU,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // Then the report still waits on Carlos, since splitting doesn't change who approves it
        const updatedExpenseReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport?.reportID}`);
        expect(updatedExpenseReport?.nextStep).toMatchObject({
            messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE,
            actorAccountID: CARLOS_ACCOUNT_ID,
        });
    });

    it('should use splitExpensesTotal in calculation when editing splits', async () => {
        // The fix ensures we rely on splitExpensesTotal rather than potentially incorrect backend reportTotal
        // This prevents scenarios where backend sends wrong total (e.g., -$2 instead of -$10)
        // from causing incorrect report totals (e.g., $24 instead of correct -$10)

        const amount = -10000;
        let expenseReport: OnyxEntry<Report>;
        let chatReport: OnyxEntry<Report>;
        let originalTransactionID;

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
        setWorkspaceApprovalMode(policy, CARLOS_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined);
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            },
        });

        requestMoney({
            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            conciergeChat: undefined,
            report: chatReport,
            participantParams: {
                payeeEmail: RORY_EMAIL,
                payeeAccountID: RORY_ACCOUNT_ID,
                participant: {login: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID, isPolicyExpenseChat: true, reportID: chatReport?.reportID},
            },
            transactionParams: {
                amount,
                attendees: [],
                currency: CONST.CURRENCY.USD,
                created: '',
                merchant: 'Test Merchant',
                comment: 'Test expense',
            },
            shouldGenerateTransactionThreadReport: true,
            isASAPSubmitBetaEnabled: false,
            currentUserAccountIDParam: 123,
            currentUserEmailParam: 'existing@example.com',
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            existingTransactionDraft: undefined,
            isSelfTourViewed: false,
            personalDetails: {},
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            rules: undefined,
        });
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);
            },
        });

        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
            callback: (allReportsAction) => {
                const iouActions = Object.values(allReportsAction ?? {}).filter((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                    isMoneyRequestAction(reportAction),
                );
                const originalMessage = isMoneyRequestAction(iouActions?.at(0)) ? getOriginalMessage(iouActions?.at(0)) : undefined;
                originalTransactionID = originalMessage?.IOUTransactionID;
            },
        });

        const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);

        // Set up split expenses with explicit splitExpensesTotal
        // Using negative amounts to get positive transaction amounts (expense reports store as negative)
        const splitExpensesTotal = -8000; // -$80 total for splits
        const draftTransaction: Transaction = {
            reportID: originalTransaction?.reportID ?? '456',
            transactionID: originalTransaction?.transactionID ?? '234',
            amount,
            created: originalTransaction?.created ?? DateUtils.getDBTime(),
            currency: CONST.CURRENCY.USD,
            merchant: originalTransaction?.merchant ?? '',
            comment: {
                originalTransactionID,
                comment: originalTransaction?.comment?.comment ?? '',
                splitExpenses: [
                    {
                        transactionID: '235',
                        amount: -5000,
                        description: 'Split 1',
                        created: DateUtils.getDBTime(),
                    },
                    {
                        transactionID: '236',
                        amount: -3000,
                        description: 'Split 2',
                        created: DateUtils.getDBTime(),
                    },
                ],
                splitExpensesTotal,
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
        };

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (value) => {
                allTransactions = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (value) => {
                allReports = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
            callback: (value) => {
                allReportNameValuePairs = value;
            },
        });

        const reportID = draftTransaction?.reportID ?? String(CONST.DEFAULT_NUMBER_ID);
        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(reportID);

        // it should use splitExpensesTotal in its calculation
        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID,
                originalTransactionID: draftTransaction?.comment?.originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                splitExpenses: draftTransaction?.comment?.splitExpenses ?? [],
                splitExpensesTotal: draftTransaction?.comment?.splitExpensesTotal,
            },
            searchContext: {
                currentSearchHash: -2,
            },
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        const split1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}235`);
        const split2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}236`);

        expect(split1).toBeDefined();
        expect(split2).toBeDefined();
    });

    it('should create hold report actions for split transactions when original transaction is on hold', async () => {
        // Given an expense that is on hold
        const amount = 10000;
        let expenseReport: OnyxEntry<Report>;
        let chatReport: OnyxEntry<Report>;
        let originalTransactionID: string | undefined;
        let transactionThreadReportID: string | undefined;

        const policyID = generatePolicyID();
        createWorkspace({
            conciergeChat: undefined,
            policyOwner: {email: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID},
            makeMeAdmin: true,
            policyName: "Carlos's Workspace for Hold Test",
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
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            },
        });

        // Create the initial expense
        requestMoney({
            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            conciergeChat: undefined,
            report: chatReport,
            participantParams: {
                payeeEmail: RORY_EMAIL,
                payeeAccountID: RORY_ACCOUNT_ID,
                participant: {login: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID, isPolicyExpenseChat: true, reportID: chatReport?.reportID},
            },
            transactionParams: {
                amount,
                attendees: [],
                currency: CONST.CURRENCY.USD,
                created: '',
                merchant: 'Test Merchant',
                comment: 'Original expense',
            },
            shouldGenerateTransactionThreadReport: true,
            isASAPSubmitBetaEnabled: false,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            existingTransactionDraft: undefined,
            isSelfTourViewed: false,
            personalDetails: {},
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            rules: undefined,
        });
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);
            },
        });

        // Get the original transaction ID and transaction thread report ID
        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
            callback: (allReportsAction) => {
                const iouActions = Object.values(allReportsAction ?? {}).filter((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                    isMoneyRequestAction(reportAction),
                );
                const iouAction = iouActions?.at(0);
                const originalMessage = isMoneyRequestAction(iouAction) ? getOriginalMessage(iouAction) : undefined;
                originalTransactionID = originalMessage?.IOUTransactionID;
                transactionThreadReportID = iouAction?.childReportID;
            },
        });

        // Put the expense on hold
        if (originalTransactionID && transactionThreadReportID) {
            const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
            const transactionThreadReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`);
            const transactionReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${originalTransaction?.reportID}`);
            putOnHold({
                transactionID: originalTransactionID,
                transaction: originalTransaction,
                comment: 'Test hold reason',
                initialReportID: transactionThreadReportID,
                initialReport: transactionThreadReport,
                transactionReport,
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
        }
        await waitForBatchedUpdates();

        // Verify the transaction is on hold
        const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        expect(originalTransaction?.comment?.hold).toBeDefined();

        // Get the first IOU action for the split flow
        let firstIOU: ReportAction | undefined;
        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
            callback: (allReportsAction) => {
                const iouActions = Object.values(allReportsAction ?? {}).filter((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                    isMoneyRequestAction(reportAction),
                );
                firstIOU = iouActions?.at(0);
            },
        });

        // Create the draft transaction with split expenses
        const draftTransaction: Transaction = {
            reportID: originalTransaction?.reportID ?? '456',
            transactionID: originalTransaction?.transactionID ?? '234',
            amount,
            created: originalTransaction?.created ?? DateUtils.getDBTime(),
            currency: CONST.CURRENCY.USD,
            merchant: originalTransaction?.merchant ?? '',
            comment: {
                originalTransactionID,
                comment: originalTransaction?.comment?.comment ?? '',
                hold: originalTransaction?.comment?.hold,
                splitExpenses: [
                    {
                        transactionID: 'split-held-tx-1',
                        amount: amount / 2,
                        description: 'Split 1',
                        created: DateUtils.getDBTime(),
                    },
                    {
                        transactionID: 'split-held-tx-2',
                        amount: amount / 2,
                        description: 'Split 2',
                        created: DateUtils.getDBTime(),
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
        };

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        let allReportActions: OnyxCollection<ReportActions>;

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (value) => {
                allTransactions = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (value) => {
                allReports = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
            callback: (value) => {
                allReportNameValuePairs = value;
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
            callback: (value) => {
                allReportActions = value;
            },
        });

        const reportID = draftTransaction?.reportID ?? String(CONST.DEFAULT_NUMBER_ID);
        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(reportID);

        // When splitting the held expense
        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: allReportActions,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID,
                originalTransactionID: draftTransaction?.comment?.originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                splitExpenses: draftTransaction?.comment?.splitExpenses ?? [],
                splitExpensesTotal: draftTransaction?.comment?.splitExpensesTotal,
            },
            searchContext: {
                currentSearchHash: -2,
            },
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });

        await waitForBatchedUpdates();

        // Then verify the split transactions were created
        const split1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}split-held-tx-1`);
        const split2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}split-held-tx-2`);

        expect(split1).toBeDefined();
        expect(split2).toBeDefined();

        // Find the transaction thread reports for each split by looking at the IOU actions
        let split1ThreadReportID: string | undefined;
        let split2ThreadReportID: string | undefined;

        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
            callback: (allReportsAction) => {
                const iouActions = Object.values(allReportsAction ?? {}).filter((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                    isMoneyRequestAction(reportAction),
                );
                for (const action of iouActions) {
                    const message = isMoneyRequestAction(action) ? getOriginalMessage(action) : undefined;
                    if (message?.IOUTransactionID === 'split-held-tx-1') {
                        split1ThreadReportID = action.childReportID;
                    } else if (message?.IOUTransactionID === 'split-held-tx-2') {
                        split2ThreadReportID = action.childReportID;
                    }
                }
            },
        });

        // Verify that split transaction thread IDs exist
        expect(split1ThreadReportID).toBeDefined();
        expect(split2ThreadReportID).toBeDefined();

        // Verify each split transaction thread has hold report actions
        // When splitting a held expense, new hold report actions should be created for each split
        if (split1ThreadReportID) {
            const split1ReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${split1ThreadReportID}`);
            const split1HoldActions = Object.values(split1ReportActions ?? {}).filter((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.HOLD);
            const split1CommentActions = Object.values(split1ReportActions ?? {}).filter((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT);

            // Should have at least one HOLD action and one ADD_COMMENT action (the hold comment)
            // The hold actions are created optimistically with pendingAction: ADD, but this
            // may be cleared to null after the API call succeeds
            expect(split1HoldActions.length).toBeGreaterThanOrEqual(1);
            expect(split1CommentActions.length).toBeGreaterThanOrEqual(1);
        }

        if (split2ThreadReportID) {
            const split2ReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${split2ThreadReportID}`);
            const split2HoldActions = Object.values(split2ReportActions ?? {}).filter((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.HOLD);
            const split2CommentActions = Object.values(split2ReportActions ?? {}).filter((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT);

            // Should have at least one HOLD action and one ADD_COMMENT action (the hold comment)
            expect(split2HoldActions.length).toBeGreaterThanOrEqual(1);
            expect(split2CommentActions.length).toBeGreaterThanOrEqual(1);
        }
    });
});

describe('updateSplitTransactions', () => {
    it('should create split transactions and move original to SPLIT_REPORT_ID', async () => {
        const amount = 10000;
        let expenseReport: OnyxEntry<Report>;
        let chatReport: OnyxEntry<Report>;
        let originalTransactionID: string | undefined;
        let firstIOU: ReportAction | undefined;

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
        setWorkspaceApprovalMode(policy, CARLOS_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined);
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            },
        });

        requestMoney({
            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            conciergeChat: undefined,
            report: chatReport,
            participantParams: {
                payeeEmail: RORY_EMAIL,
                payeeAccountID: RORY_ACCOUNT_ID,
                participant: {login: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID, isPolicyExpenseChat: true, reportID: chatReport?.reportID},
            },
            transactionParams: {amount, attendees: [], currency: CONST.CURRENCY.USD, created: '', merchant: 'Test'},
            shouldGenerateTransactionThreadReport: true,
            isASAPSubmitBetaEnabled: false,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            isSelfTourViewed: false,
            personalDetails: {},
            existingTransactionDraft: undefined,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            rules: undefined,
        });
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);
            },
        });
        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
            callback: (allReportsAction) => {
                const iouActions = Object.values(allReportsAction ?? {}).filter((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                    isMoneyRequestAction(reportAction),
                );
                firstIOU = iouActions?.at(0);
                originalTransactionID = isMoneyRequestAction(firstIOU) ? getOriginalMessage(firstIOU)?.IOUTransactionID : undefined;
            },
        });

        const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        expect(originalTransaction?.reportID).not.toBe(CONST.REPORT.SPLIT_REPORT_ID);

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (v) => (allTransactions = v)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (v) => (allReports = v)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, callback: (v) => (allReportNameValuePairs = v)});

        const reportID = originalTransaction?.reportID ?? String(CONST.DEFAULT_NUMBER_ID);
        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(reportID);

        updateSplitTransactions({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            shouldFlagNewSplitsForReportTable: true,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID,
                originalTransactionID: originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                splitExpenses: [
                    {transactionID: 'split-1', amount: amount / 2, description: 'Split 1', created: DateUtils.getDBTime()},
                    {transactionID: 'split-2', amount: amount / 2, description: 'Split 2', created: DateUtils.getDBTime()},
                ],
                splitExpensesTotal: undefined,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        const updatedOriginal = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        expect(updatedOriginal?.reportID).toBe(CONST.REPORT.SPLIT_REPORT_ID);

        const split1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}split-1`);
        const split2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}split-2`);
        expect(split1).toBeDefined();
        expect(split2).toBeDefined();
    });

    it('writes the given current user details as the sender of the new splits in the expense search snapshot', async () => {
        const amount = 10000;
        let expenseReport: OnyxEntry<Report>;
        let chatReport: OnyxEntry<Report>;
        let originalTransactionID: string | undefined;
        let firstIOU: ReportAction | undefined;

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
        setWorkspaceApprovalMode(policy, CARLOS_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined);
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            },
        });

        requestMoney({
            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            conciergeChat: undefined,
            report: chatReport,
            participantParams: {
                payeeEmail: RORY_EMAIL,
                payeeAccountID: RORY_ACCOUNT_ID,
                participant: {login: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID, isPolicyExpenseChat: true, reportID: chatReport?.reportID},
            },
            transactionParams: {amount, attendees: [], currency: CONST.CURRENCY.USD, created: '', merchant: 'Test'},
            shouldGenerateTransactionThreadReport: true,
            isASAPSubmitBetaEnabled: false,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            isSelfTourViewed: false,
            personalDetails: {},
            existingTransactionDraft: undefined,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            rules: undefined,
        });
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);
            },
        });
        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
            callback: (allReportsAction) => {
                const iouActions = Object.values(allReportsAction ?? {}).filter((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                    isMoneyRequestAction(reportAction),
                );
                firstIOU = iouActions?.at(0);
                originalTransactionID = isMoneyRequestAction(firstIOU) ? getOriginalMessage(firstIOU)?.IOUTransactionID : undefined;
            },
        });

        const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (v) => (allTransactions = v)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (v) => (allReports = v)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, callback: (v) => (allReportNameValuePairs = v)});

        const reportID = originalTransaction?.reportID ?? String(CONST.DEFAULT_NUMBER_ID);
        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(reportID);

        // Given an expense split by Rory whose current user details have a display name and avatar
        const splitterPersonalDetails: CurrentUserPersonalDetails = {...currentUserPersonalDetails, displayName: 'Rory Splitter', avatar: 'https://example.com/rory-splitter.png'};

        // When the expense is split into two
        updateSplitTransactions({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            shouldFlagNewSplitsForReportTable: true,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            allReportNameValuePairsList: allReportNameValuePairs,
            reportTransactionsAndViolations: undefined,
            transactionData: {
                reportID,
                originalTransactionID: originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                splitExpenses: [
                    {transactionID: 'split-1', amount: amount / 2, description: 'Split 1', created: DateUtils.getDBTime()},
                    {transactionID: 'split-2', amount: amount / 2, description: 'Split 2', created: DateUtils.getDBTime()},
                ],
                splitExpensesTotal: undefined,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails: splitterPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // Then the expense search snapshot lists Rory with the given display name, avatar and login
        const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${unapprovedCashHash}`);
        expect(snapshot?.data?.[ONYXKEYS.PERSONAL_DETAILS_LIST]?.[RORY_ACCOUNT_ID]).toEqual({
            accountID: RORY_ACCOUNT_ID,
            avatar: 'https://example.com/rory-splitter.png',
            displayName: 'Rory Splitter',
            login: RORY_EMAIL,
        });
    });

    it('flags new splits for the report table, but not the original expense that a reverse split brings back', async () => {
        // Given a workspace expense report that holds one expense
        const amount = 10000;
        let expenseReport: OnyxEntry<Report>;
        let chatReport: OnyxEntry<Report>;
        let originalTransactionID: string | undefined;
        let firstIOU: ReportAction | undefined;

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
        setWorkspaceApprovalMode(policy, CARLOS_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined);
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            },
        });

        requestMoney({
            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            conciergeChat: undefined,
            report: chatReport,
            participantParams: {
                payeeEmail: RORY_EMAIL,
                payeeAccountID: RORY_ACCOUNT_ID,
                participant: {login: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID, isPolicyExpenseChat: true, reportID: chatReport?.reportID},
            },
            transactionParams: {amount, attendees: [], currency: CONST.CURRENCY.USD, created: '', merchant: 'Test'},
            shouldGenerateTransactionThreadReport: true,
            isASAPSubmitBetaEnabled: false,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            isSelfTourViewed: false,
            personalDetails: {},
            existingTransactionDraft: undefined,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            rules: undefined,
        });
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);
            },
        });
        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
            callback: (allReportsAction) => {
                const iouActions = Object.values(allReportsAction ?? {}).filter((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                    isMoneyRequestAction(reportAction),
                );
                firstIOU = iouActions?.at(0);
                originalTransactionID = isMoneyRequestAction(firstIOU) ? getOriginalMessage(firstIOU)?.IOUTransactionID : undefined;
            },
        });

        const reportID = expenseReport?.reportID ?? String(CONST.DEFAULT_NUMBER_ID);
        const originalTransactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}` as const;
        const getFlaggedIDs = async () => getFlaggedTransactionIDs((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`))?.pendingNewTransactionIDs);
        const getActiveReportTransactionIDs = async () => {
            let activeTransactionIDs: string[] = [];
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (allTransactions) => {
                    activeTransactionIDs = Object.values(allTransactions ?? {}).flatMap((transaction) =>
                        transaction?.reportID === reportID && transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE ? [transaction.transactionID] : [],
                    );
                },
            });
            return activeTransactionIDs;
        };
        const saveSplits = async (splitExpenses: Parameters<typeof updateSplitTransactions>[0]['transactionData']['splitExpenses']) => {
            let allTransactions: OnyxCollection<Transaction>;
            let allReports: OnyxCollection<Report>;
            let allReportActions: OnyxCollection<ReportActions>;
            let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
            await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (allTransactions = value)});
            await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (value) => (allReports = value)});
            await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_ACTIONS, callback: (value) => (allReportActions = value)});
            await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, callback: (value) => (allReportNameValuePairs = value)});
            const reports = getTransactionAndExpenseReports(reportID);
            updateSplitTransactions({
                translate: translateLocal,
                personalDetailsByLogins: {},
                isVendorMatchingBetaEnabled: false,
                shouldFlagNewSplitsForReportTable: true,
                rules: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                allTransactionsList: allTransactions,
                reportTransactionsAndViolations: undefined,
                allReportsList: allReports,
                reportDrafts: {},
                allReportActionsList: allReportActions,
                allReportNameValuePairsList: allReportNameValuePairs,
                transactionData: {reportID, originalTransactionID: originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID), splitExpenses, splitExpensesTotal: undefined},
                searchContext: {currentSearchHash: -2},
                policyCategories: undefined,
                policy: undefined,
                policyRecentlyUsedCategories: [],
                iouReport: await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`),
                firstIOU,
                isASAPSubmitBetaEnabled: false,
                currentUserPersonalDetails,
                transactionViolations: {},
                policyRecentlyUsedCurrencies: [],
                quickAction: undefined,
                allPolicyTags: await getAllPolicyTags(),
                personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
                transactionReport: reports.transactionReport,
                expenseReport: reports.expenseReport,
                isOffline: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
            });
            await waitForBatchedUpdates();
        };

        // When the expense is split in two
        await saveSplits([
            {transactionID: 'split-1', amount: amount / 2, description: 'Split 1', created: DateUtils.getDBTime()},
            {transactionID: 'split-2', amount: amount / 2, description: 'Split 2', created: DateUtils.getDBTime()},
        ]);

        // Then both splits are flagged, since they are new rows in a report that already showed one
        expect(await getFlaggedIDs()).toEqual(expect.arrayContaining(['split-1', 'split-2']));

        // When one split is removed, so the other is merged back into the original expense, from a flow that flags new splits
        await saveSplits([{transactionID: 'split-2', amount, description: 'Split 2', created: DateUtils.getDBTime()}]);

        // Then the original expense is the report's only active expense again and isn't flagged, since the report held it before it was split and nothing was added
        expect((await getOnyxValue(originalTransactionKey))?.reportID).toBe(reportID);
        expect(await getActiveReportTransactionIDs()).toEqual([originalTransactionID]);
        expect(await getFlaggedIDs()).not.toContain(originalTransactionID);
    });

    it('should create split transactions when called with isOffline=true', async () => {
        const amount = 10000;
        let expenseReport: OnyxEntry<Report>;
        let chatReport: OnyxEntry<Report>;
        let originalTransactionID: string | undefined;
        let firstIOU: ReportAction | undefined;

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
        setWorkspaceApprovalMode(policy, CARLOS_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined);
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            },
        });

        requestMoney({
            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            conciergeChat: undefined,
            report: chatReport,
            participantParams: {
                payeeEmail: RORY_EMAIL,
                payeeAccountID: RORY_ACCOUNT_ID,
                participant: {login: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID, isPolicyExpenseChat: true, reportID: chatReport?.reportID},
            },
            transactionParams: {amount, attendees: [], currency: CONST.CURRENCY.USD, created: '', merchant: 'Test'},
            shouldGenerateTransactionThreadReport: true,
            isASAPSubmitBetaEnabled: false,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            isSelfTourViewed: false,
            personalDetails: {},
            existingTransactionDraft: undefined,
            draftTransactionIDs: [],
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            rules: undefined,
        });
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);
            },
        });
        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
            callback: (allReportsAction) => {
                const iouActions = Object.values(allReportsAction ?? {}).filter((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                    isMoneyRequestAction(reportAction),
                );
                firstIOU = iouActions?.at(0);
                originalTransactionID = isMoneyRequestAction(firstIOU) ? getOriginalMessage(firstIOU)?.IOUTransactionID : undefined;
            },
        });

        const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        expect(originalTransaction?.reportID).not.toBe(CONST.REPORT.SPLIT_REPORT_ID);

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (v) => (allTransactions = v)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (v) => (allReports = v)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, callback: (v) => (allReportNameValuePairs = v)});

        const reportID = originalTransaction?.reportID ?? String(CONST.DEFAULT_NUMBER_ID);
        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(reportID);

        updateSplitTransactions({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            shouldFlagNewSplitsForReportTable: true,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID,
                originalTransactionID: originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                splitExpenses: [
                    {transactionID: 'offline-split-1', amount: amount / 2, description: 'Offline Split 1', created: DateUtils.getDBTime()},
                    {transactionID: 'offline-split-2', amount: amount / 2, description: 'Offline Split 2', created: DateUtils.getDBTime()},
                ],
                splitExpensesTotal: undefined,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: true,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        const updatedOriginal = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        expect(updatedOriginal?.reportID).toBe(CONST.REPORT.SPLIT_REPORT_ID);

        const split1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}offline-split-1`);
        const split2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}offline-split-2`);
        expect(split1).toBeDefined();
        expect(split2).toBeDefined();
    });

    it('should preserve category and tag in split transactions', async () => {
        const amount = 10000;
        const testCategory = 'Travel';
        const testTag = 'business-trip';
        let expenseReport: OnyxEntry<Report>;
        let chatReport: OnyxEntry<Report>;
        let originalTransactionID: string | undefined;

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
        setWorkspaceApprovalMode(policy, CARLOS_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined);
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            },
        });

        requestMoney({
            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            conciergeChat: undefined,
            report: chatReport,
            participantParams: {
                payeeEmail: RORY_EMAIL,
                payeeAccountID: RORY_ACCOUNT_ID,
                participant: {login: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID, isPolicyExpenseChat: true, reportID: chatReport?.reportID},
            },
            transactionParams: {amount, attendees: [], currency: CONST.CURRENCY.USD, created: '', merchant: 'Test', category: testCategory, tag: testTag},
            shouldGenerateTransactionThreadReport: true,
            isASAPSubmitBetaEnabled: false,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            isSelfTourViewed: false,
            personalDetails: {},
            existingTransactionDraft: undefined,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            rules: undefined,
        });
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE);
            },
        });
        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
            callback: (allReportsAction) => {
                const iouActions = Object.values(allReportsAction ?? {}).filter((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                    isMoneyRequestAction(reportAction),
                );
                originalTransactionID = isMoneyRequestAction(iouActions?.at(0)) ? getOriginalMessage(iouActions?.at(0))?.IOUTransactionID : undefined;
            },
        });

        const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (v) => (allTransactions = v)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (v) => (allReports = v)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, callback: (v) => (allReportNameValuePairs = v)});

        const reportID = originalTransaction?.reportID ?? String(CONST.DEFAULT_NUMBER_ID);
        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(reportID);

        updateSplitTransactions({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            shouldFlagNewSplitsForReportTable: true,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID,
                originalTransactionID: originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                splitExpenses: [
                    {transactionID: 'cat-tag-1', amount: amount / 2, description: 'Split 1', created: DateUtils.getDBTime(), category: testCategory, tags: [testTag]},
                    {transactionID: 'cat-tag-2', amount: amount / 2, description: 'Split 2', created: DateUtils.getDBTime(), category: testCategory, tags: [testTag]},
                ],
                splitExpensesTotal: undefined,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        const split1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}cat-tag-1`);
        const split2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}cat-tag-2`);
        expect(split1?.category).toBe(testCategory);
        expect(split1?.tag).toBe(testTag);
        expect(split2?.category).toBe(testCategory);
        expect(split2?.tag).toBe(testTag);
    });

    const amount = 10000;

    const getCollections = async () => {
        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportActions: OnyxCollection<ReportActions>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        let allPolicyTagsList: OnyxCollection<PolicyTagLists>;
        await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (allTransactions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (value) => (allReports = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, callback: (value) => (allReportNameValuePairs = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_ACTIONS, callback: (value) => (allReportActions = value)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.POLICY_TAGS, callback: (value) => (allPolicyTagsList = value)});
        return {allTransactions, allReports, allReportNameValuePairs, allReportActions, allPolicyTagsList};
    };

    const createBaseExpense = async () => {
        let expenseReport: OnyxEntry<Report>;
        let chatReport: OnyxEntry<Report>;
        let firstIOU: ReportAction | undefined;
        let originalTransactionID: string | undefined;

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
        setWorkspaceApprovalMode(policy, CARLOS_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined);
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                chatReport = Object.values(allReports ?? {}).find((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            },
        });

        requestMoney({
            personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            conciergeChat: undefined,
            report: chatReport,
            participantParams: {
                payeeEmail: RORY_EMAIL,
                payeeAccountID: RORY_ACCOUNT_ID,
                participant: {login: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID, isPolicyExpenseChat: true, reportID: chatReport?.reportID},
            },
            transactionParams: {amount, attendees: [], currency: CONST.CURRENCY.USD, created: '', merchant: 'Test Merchant', comment: 'Original'},
            shouldGenerateTransactionThreadReport: true,
            isASAPSubmitBetaEnabled: false,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            existingTransactionDraft: undefined,
            isSelfTourViewed: false,
            personalDetails: {},
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            rules: undefined,
        });
        await waitForBatchedUpdates();

        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReports) => {
                expenseReport = Object.values(allReports ?? {}).find((report) => report?.type === CONST.REPORT.TYPE.EXPENSE && report?.chatReportID === chatReport?.reportID);
            },
        });

        await waitForBatchedUpdates();

        expect(expenseReport).toBeTruthy();
        expect(expenseReport).toHaveProperty('reportID');
        expect(expenseReport).toHaveProperty('chatReportID');
        expect(expenseReport?.total).toBe(-amount);

        await getOnyxData({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.reportID}`,
            callback: (allReportActions) => {
                const iouActions = Object.values(allReportActions ?? {}).filter((reportAction) => isMoneyRequestAction(reportAction));
                firstIOU = iouActions.at(0);
                originalTransactionID = isMoneyRequestAction(firstIOU) ? getOriginalMessage(firstIOU)?.IOUTransactionID : undefined;
            },
        });

        if (!originalTransactionID) {
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                callback: (allReportActions) => {
                    for (const reportActions of Object.values(allReportActions ?? {})) {
                        const iouAction = Object.values(reportActions ?? {}).find((reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
                            isMoneyRequestAction(reportAction),
                        );
                        if (iouAction) {
                            firstIOU = iouAction;
                            originalTransactionID = getOriginalMessage(iouAction)?.IOUTransactionID;
                            break;
                        }
                    }
                },
            });
        }

        if (!originalTransactionID && expenseReport?.reportID) {
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (allTransactions) => {
                    const transaction = Object.values(allTransactions ?? {}).find((item) => item?.reportID === expenseReport?.reportID && !item?.comment?.originalTransactionID);
                    originalTransactionID = transaction?.transactionID;
                },
            });
        }

        return {expenseReport, chatReport, transactionThreadReportID: firstIOU?.childReportID, originalTransactionID};
    };

    const splitToN = async (numberOfSplitTransaction: number, expenseReport: OnyxEntry<Report>, originalTransactionID: string, firstIOU?: ReportAction) => {
        const splitTransactionIDs = new Array(numberOfSplitTransaction).fill(true).map(() => rand64());
        const {allTransactions, allReports, allReportNameValuePairs, allReportActions} = await getCollections();
        const reportID = expenseReport?.reportID ?? CONST.REPORT.UNREPORTED_REPORT_ID;
        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(reportID);

        updateSplitTransactions({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            shouldFlagNewSplitsForReportTable: true,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: allReportActions,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID: expenseReport?.reportID ?? String(CONST.DEFAULT_NUMBER_ID),
                originalTransactionID,
                splitExpenses: splitTransactionIDs.map((transactionID, index) => ({
                    transactionID,
                    amount: amount / numberOfSplitTransaction,
                    description: `Split ${index + 1}`,
                    created: DateUtils.getDBTime(),
                })),
                splitExpensesTotal: undefined,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });

        await waitForBatchedUpdates();
        return splitTransactionIDs;
    };
    const splitToTwo = async (expenseReport: OnyxEntry<Report>, originalTransactionID: string, firstIOU?: ReportAction) => {
        const [splitTransactionID1, splitTransactionID2] = await splitToN(2, expenseReport, originalTransactionID, firstIOU);
        return {splitTransactionID1, splitTransactionID2};
    };
    const splitToThree = async (expenseReport: OnyxEntry<Report>, originalTransactionID: string, firstIOU?: ReportAction) => {
        const [splitTransactionID1, splitTransactionID2, splitTransactionID3] = await splitToN(3, expenseReport, originalTransactionID, firstIOU);
        return {splitTransactionID1, splitTransactionID2, splitTransactionID3};
    };

    describe('prev/next carousel', () => {
        afterEach(() => clearActiveTransactionIDs());

        it('should remove the original expense from a carousel seeded from its report', async () => {
            // Given an expense opened from its report's transaction list, next to one sibling expense
            const {expenseReport, originalTransactionID} = await createBaseExpense();
            if (!originalTransactionID || !expenseReport?.reportID) {
                throw new Error('Missing original transaction data');
            }
            await setActiveTransactionIDs(['carousel-sibling', originalTransactionID], {source: CAROUSEL_SOURCE.reportRow(expenseReport.reportID)});

            // When the expense is split, which moves the original to the hidden split report
            const iouAction = getIOUActionForReportID(expenseReport.reportID, originalTransactionID);
            await splitToTwo(expenseReport, originalTransactionID, iouAction);

            // Then the carousel is cleared, because one expense left is nothing to page through and the original can't be opened
            expect(getActiveTransactionIDs().ids).toBeNull();
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS)).toBeFalsy();
        });

        it('should keep the original expense out of the carousel when the split fails', async () => {
            // Given an expense opened from its report's transaction list, between two sibling expenses
            const {expenseReport, originalTransactionID} = await createBaseExpense();
            if (!originalTransactionID || !expenseReport?.reportID) {
                throw new Error('Missing original transaction data');
            }
            await setActiveTransactionIDs(['carousel-sibling-1', originalTransactionID, 'carousel-sibling-2'], {source: CAROUSEL_SOURCE.reportRow(expenseReport.reportID)});

            // When the expense is split and the server then rejects the request
            const iouAction = getIOUActionForReportID(expenseReport.reportID, originalTransactionID);
            mockFetch?.pause?.();
            await splitToTwo(expenseReport, originalTransactionID, iouAction);
            mockFetch?.fail?.();
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then the original is back on its report, but the carousel isn't written back, like a failed move. The screen that
            // owned it may be gone by then, so restoring it could leave a list nothing clears. The next seed brings it back.
            const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
            expect(originalTransaction?.reportID).toBe(expenseReport.reportID);
            expect(getActiveTransactionIDs().ids).toEqual(['carousel-sibling-1', 'carousel-sibling-2']);
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS)).toEqual(['carousel-sibling-1', 'carousel-sibling-2']);
        });

        it('should leave a carousel seeded from search results alone', async () => {
            // Given an expense opened from search results, which span several reports
            const {expenseReport, originalTransactionID} = await createBaseExpense();
            if (!originalTransactionID || !expenseReport?.reportID) {
                throw new Error('Missing original transaction data');
            }
            await setActiveTransactionIDs(['carousel-sibling', originalTransactionID], {source: CAROUSEL_SOURCE.search(unapprovedCashHash)});

            // When the expense is split
            const iouAction = getIOUActionForReportID(expenseReport.reportID, originalTransactionID);
            await splitToTwo(expenseReport, originalTransactionID, iouAction);

            // Then the carousel is unchanged, because search refreshes the carousel it owns from its own results
            expect(getActiveTransactionIDs().ids).toEqual(['carousel-sibling', originalTransactionID]);
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS)).toEqual(['carousel-sibling', originalTransactionID]);
        });
    });

    it("should pass each split's expense report RNVP to the money request update when updating existing split transactions", async () => {
        // Given an existing split whose expense report has an RNVP entry in the collection the caller passes in
        const {expenseReport, originalTransactionID} = await createBaseExpense();
        if (!originalTransactionID || !expenseReport?.reportID) {
            throw new Error('Missing original transaction data');
        }
        const iouAction = getIOUActionForReportID(expenseReport.reportID, originalTransactionID);
        const {splitTransactionID1, splitTransactionID2} = await splitToTwo(expenseReport, originalTransactionID, iouAction);
        const splitTransaction1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID1}`);
        const splitTransaction2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID2}`);
        const {allTransactions, allReports, allReportNameValuePairs} = await getCollections();
        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(expenseReport.reportID);
        const splitReportNameValuePairs = {private_isArchived: ''};
        const getUpdateMoneyRequestParamsSpy = jest.spyOn(require<typeof UpdateMoneyRequest>('@libs/actions/IOU/UpdateMoneyRequest'), 'getUpdateMoneyRequestParams');

        // When the split amounts are edited
        updateSplitTransactions({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            shouldFlagNewSplitsForReportTable: true,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            reportTransactionsAndViolations: undefined,
            allReportNameValuePairsList: {
                ...allReportNameValuePairs,
                [`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${splitTransaction1?.reportID}`]: splitReportNameValuePairs,
            },
            transactionData: {
                reportID: expenseReport.reportID,
                originalTransactionID,
                splitExpenses: [
                    {transactionID: splitTransactionID1, reportID: splitTransaction1?.reportID, amount: amount / 2 + 100, created: DateUtils.getDBTime()},
                    {transactionID: splitTransactionID2, reportID: splitTransaction2?.reportID, amount: amount / 2 - 100, created: DateUtils.getDBTime()},
                ],
                splitExpensesTotal: amount,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });

        // Then the update of each existing split gets its expense report's RNVP entry, so a formula title is recalculated without the module-level cache
        expect(getUpdateMoneyRequestParamsSpy).toHaveBeenCalledWith(expect.objectContaining({transactionID: splitTransactionID1, iouReportNameValuePairs: splitReportNameValuePairs}));
        expect(getUpdateMoneyRequestParamsSpy).toHaveBeenCalledWith(expect.objectContaining({transactionID: splitTransactionID2, iouReportNameValuePairs: splitReportNameValuePairs}));
        getUpdateMoneyRequestParamsSpy.mockRestore();
    });

    it.each([
        {reverseOrder: false, mixedSubtotals: false, amounts: [4000, 8000], unrelatedAmount: 0},
        {reverseOrder: false, mixedSubtotals: false, amounts: [4000, 8000]},
        {reverseOrder: true, mixedSubtotals: false, amounts: [4000, 8000]},
        {reverseOrder: false, mixedSubtotals: true, amounts: [4000, 8000]},
        {reverseOrder: false, mixedSubtotals: false, amounts: [4000, 9000]},
        {reverseOrder: false, mixedSubtotals: false, amounts: [4000, 6000]},
        {reverseOrder: false, mixedSubtotals: false, amounts: [4000, 8000], foreignCurrency: true},
        {reverseOrder: false, mixedSubtotals: false, amounts: [4000, 8000], foreignCurrency: true, shouldFail: false},
        {reverseOrder: false, mixedSubtotals: false, amounts: [4000, 8000], unknownCount: true},
        {reverseOrder: false, mixedSubtotals: false, amounts: [4000, 9000], shouldFail: false},
        {reverseOrder: false, mixedSubtotals: false, amounts: [4000, 9000], foreignCurrency: true},
        {reverseOrder: false, mixedSubtotals: false, amounts: [4000, 9000], foreignCurrency: true, shouldFail: false},
        {reverseOrder: false, mixedSubtotals: false, amounts: [4000, 6000], unrelatedAmount: -10000},
        {reverseOrder: false, mixedSubtotals: false, amounts: [4000, 9000], unknownCount: true, shouldFail: false},
        {reverseOrder: false, mixedSubtotals: false, amounts: [4000, 9000], reportsSnapshotExists: true},
        {reverseOrder: false, mixedSubtotals: false, amounts: [4000, 9000], reportsSnapshotExists: true, shouldFail: false},
    ])(
        'should accumulate existing split report totals and restore pending state (%j)',
        async ({reverseOrder, mixedSubtotals, amounts, unrelatedAmount = 3000, foreignCurrency = false, shouldFail = true, unknownCount = false, reportsSnapshotExists = false}) => {
            // Given two $60 splits and optional unrelated spend, which need not be in the local transaction cache
            const {expenseReport, originalTransactionID} = await createBaseExpense();
            if (!originalTransactionID || !expenseReport?.reportID) {
                throw new Error('Missing original transaction data');
            }
            const iouAction = getIOUActionForReportID(expenseReport.reportID, originalTransactionID);
            const {splitTransactionID1, splitTransactionID2} = await splitToTwo(expenseReport, originalTransactionID, iouAction);
            const originalTotal = -(12000 + unrelatedAmount);
            const originalTotals = {
                total: originalTotal,
                nonReimbursableTotal: mixedSubtotals ? -6000 : 0,
                reimbursableTotal: mixedSubtotals ? -(6000 + unrelatedAmount) : originalTotal,
                unheldTotal: mixedSubtotals ? -(6000 + unrelatedAmount) : originalTotal,
                unheldNonReimbursableTotal: mixedSubtotals ? -6000 : 0,
                unheldReimbursableTotal: mixedSubtotals ? -unrelatedAmount : originalTotal,
            };
            const currency = foreignCurrency ? CONST.CURRENCY.EUR : CONST.CURRENCY.USD;
            const originalActivity = {lastReadTime: '2026-01-01 00:00:00.000', lastVisibleActionCreated: '2026-01-01 00:00:00.000'};
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, {
                ...originalTotals,
                ...originalActivity,
                transactionCount: unknownCount ? null : 5,
                isPinned: false,
                pendingFields: {isPinned: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, {currency});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID1}`, {
                amount: -6000,
                modifiedAmount: null,
                currency,
                reimbursable: true,
                comment: {hold: mixedSubtotals ? 'split-total-hold' : null},
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID2}`, {amount: -6000, modifiedAmount: null, currency, reimbursable: !mixedSubtotals});
            const parentReportID = expenseReport.parentReportID;
            if (!parentReportID) {
                throw new Error('Missing parent chat report');
            }
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, originalActivity);
            const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}` as const;
            const snapshotKeys = [`${ONYXKEYS.COLLECTION.SNAPSHOT}-2`, `${ONYXKEYS.COLLECTION.SNAPSHOT}-3`] as const;
            const snapshotReport = await getOnyxValue(reportKey);
            const initialSnapshotData: NullishDeep<SearchResults['data']> = {};
            initialSnapshotData[reportKey] = snapshotReport ?? null;
            for (const snapshotKey of snapshotKeys) {
                await Onyx.merge(snapshotKey, {data: initialSnapshotData});
            }
            const knownSnapshotCount: NullishDeep<SearchResults['data']> = {};
            knownSnapshotCount[reportKey] = {transactionCount: 9};
            await Onyx.merge(snapshotKeys[1], {data: knownSnapshotCount});
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@libs/SearchQueryUtils');
            const reportsQuery = actualSearchQueryUtils.buildSearchQueryJSON(actualSearchQueryUtils.buildCannedSearchQuery({type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT}));
            if (!reportsQuery) {
                throw new Error('Missing default Reports search query');
            }
            const reportsSnapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${reportsQuery.hash}` as const;
            if (reportsSnapshotExists) {
                await Onyx.merge(reportsSnapshotKey, {search: {hash: reportsQuery.hash, type: reportsQuery.type, inputQuery: reportsQuery.inputQuery}, data: {}});
            }
            expect((await getOnyxValue(reportsSnapshotKey))?.data?.[reportKey]).toBeUndefined();
            await waitForBatchedUpdates();
            const {allTransactions, allReports, allReportActions, allReportNameValuePairs} = await getCollections();
            const reports = getTransactionAndExpenseReports(expenseReport.reportID);
            const splitExpenses = [splitTransactionID1, splitTransactionID2].map((transactionID, index) => ({
                transactionID,
                reportID: expenseReport.reportID,
                amount: amounts.at(index) ?? 0,
                created: DateUtils.getDBTime(),
                reimbursable: index === 0 || !mixedSubtotals,
            }));
            if (reverseOrder) {
                splitExpenses.reverse();
            }

            // When both siblings are edited before the server responds, their deltas must be combined
            const pendingFetch = mockFetch;
            pendingFetch?.pause?.();
            const writeSpy = jest.spyOn(APIlib, 'write');
            const cannedQueryMock = jest.mocked(SearchQueryUtils.buildCannedSearchQuery);
            const previousCannedQueryImplementation = cannedQueryMock.getMockImplementation();
            try {
                // The real canned queries create the Reports snapshot even when it has never been loaded.
                cannedQueryMock.mockImplementation(actualSearchQueryUtils.buildCannedSearchQuery);
                updateSplitTransactions({
                    translate: translateLocal,
                    personalDetailsByLogins: {},
                    isVendorMatchingBetaEnabled: false,
                    shouldFlagNewSplitsForReportTable: true,
                    rules: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    getCurrencySymbol: getCurrencySymbolLocal,
                    allTransactionsList: allTransactions,
                    reportTransactionsAndViolations: undefined,
                    allReportsList: allReports,
                    reportDrafts: {},
                    allReportActionsList: allReportActions,
                    allReportNameValuePairsList: allReportNameValuePairs,
                    transactionData: {reportID: expenseReport.reportID, originalTransactionID, splitExpenses, splitExpensesTotal: 12000},
                    searchContext: {currentSearchHash: -2},
                    policyCategories: undefined,
                    policy: undefined,
                    policyRecentlyUsedCategories: [],
                    iouReport: reports.expenseReport,
                    firstIOU: undefined,
                    isASAPSubmitBetaEnabled: false,
                    currentUserPersonalDetails,
                    transactionViolations: {},
                    policyRecentlyUsedCurrencies: [],
                    quickAction: undefined,
                    allPolicyTags: await getAllPolicyTags(),
                    personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
                    transactionReport: reports.transactionReport,
                    expenseReport: reports.expenseReport,
                    isOffline: false,
                    delegateAccountID: undefined,
                    isTrackIntentUser: false,
                    formatPhoneNumber,
                });
                await waitForBatchedUpdates();

                // Then every financial subtotal preserves unrelated spend and includes both edits, in either order
                const firstAmount = amounts.at(0) ?? 0;
                const secondAmount = amounts.at(1) ?? 0;
                // Normalize zero so Jest does not distinguish an expected -0 from the report's calculated 0.
                const expectedTotal = -(firstAmount + secondAmount + unrelatedAmount) || 0;
                const expectedTotals = {
                    total: expectedTotal,
                    nonReimbursableTotal: mixedSubtotals ? -secondAmount : 0,
                    reimbursableTotal: mixedSubtotals ? -(firstAmount + unrelatedAmount) : expectedTotal,
                    unheldTotal: mixedSubtotals ? -(secondAmount + unrelatedAmount) : expectedTotal,
                    unheldNonReimbursableTotal: mixedSubtotals ? -secondAmount : 0,
                    unheldReimbursableTotal: mixedSubtotals ? -unrelatedAmount : expectedTotal,
                };
                const optimisticReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
                expect(optimisticReport).toMatchObject(foreignCurrency ? originalTotals : expectedTotals);
                // Search report rows must use the same final sibling totals as the live report, including zero.
                for (const snapshotKey of snapshotKeys) {
                    const snapshot = await getOnyxValue(snapshotKey);
                    expect(snapshot?.data[reportKey]).toMatchObject(foreignCurrency ? originalTotals : expectedTotals);
                    expect(snapshot?.data[reportKey]).toMatchObject(originalActivity);
                    expect(snapshot?.data[reportKey]?.transactionCount).toBe(snapshotKey === snapshotKeys[1] ? 9 : snapshotReport?.transactionCount);
                    if (foreignCurrency) {
                        expect(snapshot?.data[reportKey]?.pendingFields?.total).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                    }
                }
                const insertedSnapshotReport = (await getOnyxValue(reportsSnapshotKey))?.data?.[reportKey];
                expect(insertedSnapshotReport).toMatchObject(foreignCurrency ? originalTotals : expectedTotals);
                expect(insertedSnapshotReport?.transactionCount).toBe(unknownCount ? undefined : 5);
                expect(optimisticReport).toMatchObject(originalActivity);
                expect(optimisticReport?.transactionCount).toBe(unknownCount ? undefined : 5);
                expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`)).toMatchObject(originalActivity);
                const splitOnyxData = writeSpy.mock.calls.at(-1)?.[2];
                expect(splitOnyxData).toBeDefined();
                for (const updates of [splitOnyxData?.optimisticData, splitOnyxData?.failureData]) {
                    for (const update of updates ?? []) {
                        if (update.key !== `${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`) {
                            continue;
                        }
                        expect(update.value).not.toHaveProperty('transactionCount');
                        expect(update.value).not.toHaveProperty('lastReadTime');
                        expect(update.value).not.toHaveProperty('lastVisibleActionCreated');
                    }
                }
                if (foreignCurrency) {
                    expect(optimisticReport?.pendingFields?.total).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                }
                expect(getAmount(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID1}`), true)).toBe(firstAmount);
                expect(getAmount(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID2}`), true)).toBe(secondAmount);

                // When an unrelated report update arrives while the split edit is pending, cleanup must preserve it
                const newerActivity = {lastReadTime: '2026-01-02 00:00:00.000', lastVisibleActionCreated: '2026-01-02 00:00:00.000'};
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, {
                    ...newerActivity,
                    transactionCount: 7,
                    isPinned: true,
                    pendingFields: {isPinned: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, newerActivity);
                const newerSnapshotData: NullishDeep<SearchResults['data']> = {};
                newerSnapshotData[reportKey] = {...newerActivity, transactionCount: 7, isPinned: true, pendingFields: {isPinned: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}};
                for (const snapshotKey of snapshotKeys) {
                    await Onyx.merge(snapshotKey, {data: newerSnapshotData});
                }

                // When the server settles the edit, no intermediate sibling state may survive cleanup or rollback
                if (shouldFail) {
                    pendingFetch?.fail?.();
                }
                await pendingFetch?.resume?.();
                await waitForBatchedUpdates();

                // Then rejected edits restore the original amounts and totals, and the temporary total marker is cleared
                const settledReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
                expect(settledReport).toMatchObject(shouldFail || foreignCurrency ? originalTotals : expectedTotals);
                expect(settledReport?.pendingFields?.total).toBeFalsy();
                expect(settledReport?.isPinned).toBe(true);
                expect(settledReport).toMatchObject({...newerActivity, transactionCount: 7});
                expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`)).toMatchObject(newerActivity);
                for (const snapshotKey of snapshotKeys) {
                    const snapshot = await getOnyxValue(snapshotKey);
                    expect(snapshot?.data[reportKey]).toMatchObject(shouldFail || foreignCurrency ? originalTotals : expectedTotals);
                    expect(snapshot?.data[reportKey]).toMatchObject({...newerActivity, transactionCount: 7, isPinned: true});
                    expect(snapshot?.data[reportKey]?.pendingFields?.total).toBeFalsy();
                    expect(snapshot?.data[reportKey]?.pendingFields?.isPinned).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                }
                expect(getAmount(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID1}`), true)).toBe(shouldFail ? 6000 : firstAmount);
                expect(getAmount(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID2}`), true)).toBe(shouldFail ? 6000 : secondAmount);
                const settledInsertedReport = (await getOnyxValue(reportsSnapshotKey))?.data?.[reportKey];
                if (shouldFail) {
                    expect(settledInsertedReport).toBeUndefined();
                } else {
                    expect(settledInsertedReport?.transactionCount).toBe(unknownCount ? undefined : 5);
                }
            } finally {
                // A failed assertion must not leave the sequential request queue blocked for later tests.
                writeSpy.mockRestore();
                await pendingFetch?.resume?.();
                await waitForBatchedUpdates();
                cannedQueryMock.mockReset();
                if (previousCannedQueryImplementation) {
                    cannedQueryMock.mockImplementation(previousCannedQueryImplementation);
                }
            }
        },
    );

    it('should send reportID and localized failure fallback when updating existing split transactions', async () => {
        const {expenseReport, originalTransactionID} = await createBaseExpense();

        if (!originalTransactionID || !expenseReport?.reportID) {
            throw new Error('Missing original transaction data');
        }

        const iouAction = getIOUActionForReportID(expenseReport.reportID, originalTransactionID);
        const {splitTransactionID1, splitTransactionID2} = await splitToTwo(expenseReport, originalTransactionID, iouAction);
        const splitTransaction1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID1}`);
        const splitTransaction2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID2}`);
        const {allTransactions, allReports, allReportNameValuePairs} = await getCollections();
        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(expenseReport.reportID);

        const writeSpy = jest.spyOn(APIlib, 'write');
        // Given an injected translator after the initial split has already been created
        const translate = jest.fn(() => 'Existing split translation');
        const updateTransactionSpy = jest.spyOn(TransactionUtils, 'getUpdatedTransaction');

        updateSplitTransactions({
            translate,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            shouldFlagNewSplitsForReportTable: true,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID: expenseReport.reportID,
                originalTransactionID,
                splitExpenses: [
                    {transactionID: splitTransactionID1, reportID: splitTransaction1?.reportID, amount: amount / 2 + 100, created: DateUtils.getDBTime()},
                    {transactionID: splitTransactionID2, reportID: splitTransaction2?.reportID, amount: amount / 2 - 100, created: DateUtils.getDBTime()},
                ],
                splitExpensesTotal: amount,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });

        const updateSplitTransactionCall = writeSpy.mock.calls.find(([command]) => command === WRITE_COMMANDS.UPDATE_SPLIT_TRANSACTION);
        // Then existing-split optimistic updates preserve that translator through the money-request builder
        expect(updateTransactionSpy).toHaveBeenCalledWith(expect.objectContaining({translate}));
        updateTransactionSpy.mockRestore();
        if (!updateSplitTransactionCall) {
            try {
                expect(updateSplitTransactionCall).toBeDefined();
            } finally {
                writeSpy.mockRestore();
            }
            throw new Error('Expected API.write call for updating split transactions.');
        }
        writeSpy.mockRestore();
        const [, params, onyxData] = getRequiredWriteCall([updateSplitTransactionCall], 0);
        if (!isObject(params)) {
            throw new Error('Expected update split transaction params to be an object.');
        }

        expect(params['splits[0][reportID]']).toBe(splitTransaction1?.reportID);
        expect(params['splits[1][reportID]']).toBe(splitTransaction2?.reportID);

        const failureData = getRequiredOnyxUpdates(onyxData, 'failureData');
        const getSplitTransactionFailureErrors = (failureKey: string): Array<Errors | null> => {
            const errors: Array<Errors | null> = [];
            for (const update of failureData) {
                if (!isObject(update) || update.key !== failureKey || !isObject(update.value) || !Object.hasOwn(update.value, 'errors')) {
                    continue;
                }
                const errorValue = update.value.errors;
                if (errorValue === null) {
                    errors.push(null);
                    continue;
                }
                if (!isObject(errorValue)) {
                    throw new Error(`Expected split failure data update for ${failureKey} to include an errors object.`);
                }
                const typedErrors: Errors = {};
                for (const [errorKey, errorMessage] of Object.entries(errorValue)) {
                    if (errorMessage !== null && typeof errorMessage !== 'string') {
                        throw new Error(`Expected split failure data update for ${failureKey} to include string errors.`);
                    }
                    typedErrors[errorKey] = errorMessage;
                }
                errors.push(typedErrors);
            }
            return errors;
        };

        const localizedFallback = translateLocal('iou.error.genericEditFailureMessage');
        const draftFailureErrors = getSplitTransactionFailureErrors(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        const originalTransactionFailureErrors = getSplitTransactionFailureErrors(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        const splitTransactionFailureErrors = getSplitTransactionFailureErrors(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID1}`);

        expect(draftFailureErrors.slice(-2)).toEqual([null, expect.any(Object)]);
        const latestDraftFailureErrors = draftFailureErrors.at(-1);
        if (latestDraftFailureErrors === undefined || latestDraftFailureErrors === null) {
            throw new Error('Expected draft failure errors to include a localized error object.');
        }
        expect(Object.values(latestDraftFailureErrors).at(0)).toBe(localizedFallback);
        expect(originalTransactionFailureErrors.slice(-2)).toEqual([null, expect.any(Object)]);
        const latestOriginalTransactionFailureErrors = originalTransactionFailureErrors.at(-1);
        if (latestOriginalTransactionFailureErrors === undefined || latestOriginalTransactionFailureErrors === null) {
            throw new Error('Expected original transaction failure errors to include a localized error object.');
        }
        expect(Object.values(latestOriginalTransactionFailureErrors).at(0)).toBe(localizedFallback);
        expect(splitTransactionFailureErrors.slice(-2)).toEqual([null, expect.any(Object)]);
        const latestSplitTransactionFailureErrors = splitTransactionFailureErrors.at(-1);
        if (latestSplitTransactionFailureErrors === undefined || latestSplitTransactionFailureErrors === null) {
            throw new Error('Expected split transaction failure errors to include a localized error object.');
        }
        expect(Object.values(latestSplitTransactionFailureErrors).at(0)).toBe(localizedFallback);
    });

    it('should remove the new split transactions and restore the original expense with an error when the first split fails', async () => {
        // Given an existing expense on an expense report
        const {expenseReport, originalTransactionID} = await createBaseExpense();
        if (!originalTransactionID || !expenseReport?.reportID) {
            throw new Error('Missing original transaction data');
        }
        const reportBeforeSplit = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
        const iouAction = getIOUActionForReportID(expenseReport.reportID, originalTransactionID);

        // When the expense is split into two while the request is held, and the server then rejects it
        mockFetch?.pause?.();
        const {splitTransactionID1, splitTransactionID2} = await splitToTwo(expenseReport, originalTransactionID, iouAction);
        const split1ThreadReportID = getIOUActionForReportID(expenseReport.reportID, splitTransactionID1)?.childReportID;
        const split2ThreadReportID = getIOUActionForReportID(expenseReport.reportID, splitTransactionID2)?.childReportID;
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID1}`)).toBeDefined();
        expect(split1ThreadReportID).toBeDefined();
        expect(split2ThreadReportID).toBeDefined();

        mockFetch?.fail?.();
        await mockFetch?.resume?.();
        await waitForBatchedUpdates();

        // Then the optimistic splits and their threads are removed, so the money isn't counted twice
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID1}`)).toBeUndefined();
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID2}`)).toBeUndefined();
        expect(getIOUActionForReportID(expenseReport.reportID, splitTransactionID1)).toBeUndefined();
        expect(getIOUActionForReportID(expenseReport.reportID, splitTransactionID2)).toBeUndefined();
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${split1ThreadReportID}`)).toBeUndefined();
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${split2ThreadReportID}`)).toBeUndefined();

        // And the original expense is back on its report with the failure surfaced on it
        const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        expect(originalTransaction?.reportID).toBe(expenseReport.reportID);
        expect(Object.values(originalTransaction?.errors ?? {})).toContain(translateLocal('iou.error.genericSplitFailureMessage'));

        // And the error is on the original expense's report action too, since expense previews and threads only render action errors
        const originalIOUActionAfterFailure = getIOUActionForReportID(expenseReport.reportID, originalTransactionID);
        expect(Object.values(originalIOUActionAfterFailure?.errors ?? {})).toContain(translateLocal('iou.error.genericSplitFailureMessage'));

        // And the report totals match what they were before the split
        const reportAfterFailure = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`);
        expect(reportAfterFailure?.total).toBe(reportBeforeSplit?.total);
        expect(reportAfterFailure?.transactionCount).toBe(reportBeforeSplit?.transactionCount);
    });

    it('should restore the selfDM chat preview when a new split moved to the selfDM fails', async () => {
        // Given an existing expense on an expense report, and a selfDM whose chat preview shows an earlier message
        const {expenseReport, originalTransactionID} = await createBaseExpense();
        if (!originalTransactionID || !expenseReport?.reportID) {
            throw new Error('Missing original transaction data');
        }
        const selfDMPreviewBeforeSplit = {
            lastMessageText: 'Earlier selfDM message',
            lastMessageHtml: 'Earlier selfDM message',
            lastReadTime: '2024-01-01 00:00:00.000',
            lastVisibleActionCreated: '2024-01-01 00:00:00.000',
        };
        const selfDMReport: Report = {...createSelfDM(41, RORY_ACCOUNT_ID), ...selfDMPreviewBeforeSplit};
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
        await waitForBatchedUpdates();

        const iouAction = getIOUActionForReportID(expenseReport.reportID, originalTransactionID);
        const {allTransactions, allReports, allReportNameValuePairs, allReportActions} = await getCollections();
        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(expenseReport.reportID);
        const workspaceSplitTransactionID = rand64();
        const selfDMSplitTransactionID = rand64();

        // When the expense is split with one split moved to the selfDM while the request is held, which points the
        // selfDM's preview at the new split
        mockFetch?.pause?.();
        updateSplitTransactions({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            shouldFlagNewSplitsForReportTable: true,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: allReportActions,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID: expenseReport.reportID,
                originalTransactionID,
                splitExpenses: [
                    {transactionID: workspaceSplitTransactionID, amount: amount / 2, created: DateUtils.getDBTime(), reportID: expenseReport.reportID},
                    {transactionID: selfDMSplitTransactionID, amount: amount / 2, created: DateUtils.getDBTime(), reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
                ],
                splitExpensesTotal: undefined,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: iouAction,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();
        expect(getIOUActionForReportID(selfDMReport.reportID, selfDMSplitTransactionID)).toBeDefined();
        const selfDMDuringRequest = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`);
        expect(selfDMDuringRequest?.lastMessageText).not.toBe(selfDMPreviewBeforeSplit.lastMessageText);
        expect(selfDMDuringRequest?.lastVisibleActionCreated).not.toBe(selfDMPreviewBeforeSplit.lastVisibleActionCreated);

        // And the server then rejects it
        mockFetch?.fail?.();
        await mockFetch?.resume?.();
        await waitForBatchedUpdates();

        // Then the selfDM split's TRACK action is removed
        expect(getIOUActionForReportID(selfDMReport.reportID, selfDMSplitTransactionID)).toBeUndefined();

        // And the selfDM preview is back to its pre-split message instead of describing the removed split
        const selfDMAfterFailure = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`);
        expect(selfDMAfterFailure).toMatchObject(selfDMPreviewBeforeSplit);
    });

    it('should keep all split transactions on hold when splitting a held transaction', async () => {
        const {expenseReport, transactionThreadReportID, originalTransactionID} = await createBaseExpense();
        const {allReports, allReportActions} = await getCollections();

        if (!originalTransactionID || !transactionThreadReportID) {
            throw new Error('Missing original transaction data');
        }

        // Put the original transaction on hold before splitting it.
        const transactionThreadReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`];
        const ancestors = getAncestors(transactionThreadReport, allReports, {}, allReportActions);
        const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        const transactionReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${originalTransaction?.reportID}`);

        putOnHold({
            transactionID: originalTransactionID,
            transaction: originalTransaction,
            comment: 'Test hold reason',
            initialReportID: transactionThreadReportID,
            initialReport: transactionThreadReport,
            transactionReport,
            transactionReportActions: undefined,
            isOffline: false,
            currentUserLogin: RORY_EMAIL,
            currentUserAccountID: RORY_ACCOUNT_ID,
            transactionViolations: undefined,
            isTrackIntentUser: false,
            delegateAccountID: undefined,
            rules: undefined,
            ancestors,
        });
        await waitForBatchedUpdates();

        const iouAction = getIOUActionForReportID(expenseReport?.reportID, originalTransactionID);
        const iouPreview = getReportPreviewReportAction(expenseReport?.chatReportID, expenseReport?.reportID);
        expect(iouAction?.childVisibleActionCount).toEqual(1);
        expect(iouPreview?.childVisibleActionCount).toEqual(1);

        // Split the held transaction into two child transactions.
        const {splitTransactionID1, splitTransactionID2} = await splitToTwo(expenseReport, originalTransactionID, iouAction);
        const split1ThreadReportID = getIOUActionForReportID(expenseReport?.reportID, splitTransactionID1)?.childReportID;
        const split2ThreadReportID = getIOUActionForReportID(expenseReport?.reportID, splitTransactionID2)?.childReportID;

        expect(split1ThreadReportID).toBeDefined();
        expect(split2ThreadReportID).toBeDefined();

        const split1ReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${split1ThreadReportID}`);
        const split2ReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${split2ThreadReportID}`);

        // Each split thread should inherit the hold action and its comment.
        expect(Object.values(split1ReportActions ?? {}).some((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.HOLD)).toBe(true);
        expect(Object.values(split1ReportActions ?? {}).some((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT)).toBe(true);
        expect(Object.values(split2ReportActions ?? {}).some((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.HOLD)).toBe(true);
        expect(Object.values(split2ReportActions ?? {}).some((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT)).toBe(true);

        // The report preview should reflect both held child threads.
        const updatedReportPreviewAction = getReportPreviewReportAction(expenseReport?.chatReportID, expenseReport?.reportID);
        expect(updatedReportPreviewAction).toBeTruthy();
        expect(updatedReportPreviewAction?.childVisibleActionCount).toEqual(2);
    });

    it('should copy original transaction thread comments into each split transaction thread', async () => {
        const {expenseReport, transactionThreadReportID, originalTransactionID} = await createBaseExpense();

        if (!originalTransactionID || !transactionThreadReportID) {
            throw new Error('Missing original transaction data');
        }

        const {allReports, allReportActions} = await getCollections();

        // Add a comment to the original transaction thread before splitting.
        const transactionThreadReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`];
        const ancestors = getAncestors(transactionThreadReport, allReports, {}, allReportActions);
        addComment({
            report: transactionThreadReport,
            notifyReportID: transactionThreadReportID,
            ancestors,
            text: 'Testing a comment',
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: CARLOS_ACCOUNT_ID,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });
        await waitForBatchedUpdates();

        const iouAction = getIOUActionForReportID(expenseReport?.reportID, originalTransactionID);
        const iouPreview = getReportPreviewReportAction(expenseReport?.chatReportID, expenseReport?.reportID);
        expect(iouAction?.childVisibleActionCount).toEqual(1);
        expect(iouPreview?.childVisibleActionCount).toEqual(1);

        const originalThreadReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`);
        const originalCommentAction = Object.values(originalThreadReportActions ?? {}).find((action) => isAddCommentAction(action));
        expect(originalCommentAction?.reportActionID).toBeDefined();

        const writeSpy = jest.spyOn(APIlib, 'write');
        // Split a transaction that already has thread comments.
        const {splitTransactionID1, splitTransactionID2} = await splitToTwo(expenseReport, originalTransactionID, iouAction);
        const split1ThreadReportID = getIOUActionForReportID(expenseReport?.reportID, splitTransactionID1)?.childReportID;
        const split2ThreadReportID = getIOUActionForReportID(expenseReport?.reportID, splitTransactionID2)?.childReportID;

        const splitThread1Comments = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${split1ThreadReportID}`);
        const splitThread2Comments = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${split2ThreadReportID}`);

        // Both split transaction threads should now contain the copied comment.
        expect(JSON.stringify(splitThread1Comments)).toContain('Testing a comment');
        expect(JSON.stringify(splitThread2Comments)).toContain('Testing a comment');

        // The copiedComments param must also be included for each split transaction
        const splitTransactionCall = writeSpy.mock.calls.find(([command]) => command === WRITE_COMMANDS.SPLIT_TRANSACTION);
        if (!splitTransactionCall) {
            try {
                expect(splitTransactionCall).toBeDefined();
            } finally {
                writeSpy.mockRestore();
            }
            throw new Error('Expected API.write call for splitting the transaction.');
        }
        writeSpy.mockRestore();
        const [, params] = getRequiredWriteCall([splitTransactionCall], 0);
        if (!isObject(params)) {
            throw new Error('Expected split transaction params to be an object.');
        }
        const copiedComments1 = parseJSONRecord(params['splits[0][copiedComments]'], 'splits[0][copiedComments]');
        const copiedComments2 = parseJSONRecord(params['splits[1][copiedComments]'], 'splits[1][copiedComments]');
        expect(copiedComments1).toHaveProperty(String(originalCommentAction?.reportActionID));
        expect(copiedComments2).toHaveProperty(String(originalCommentAction?.reportActionID));

        // The report preview should reflect both held child threads.
        const updatedReportPreviewAction = getReportPreviewReportAction(expenseReport?.chatReportID, expenseReport?.reportID);
        expect(updatedReportPreviewAction).toBeTruthy();
        expect(updatedReportPreviewAction?.childVisibleActionCount).toEqual(2);
    });

    it('should preserve childVisibleActionCount when source thread actions are unavailable during split', async () => {
        const {expenseReport, transactionThreadReportID, originalTransactionID} = await createBaseExpense();

        if (!originalTransactionID || !transactionThreadReportID) {
            throw new Error('Missing original transaction data');
        }

        const {allReports, allReportActions} = await getCollections();
        const transactionThreadReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`];
        const ancestors = getAncestors(transactionThreadReport, allReports, {}, allReportActions);

        addComment({
            report: transactionThreadReport,
            notifyReportID: transactionThreadReportID,
            ancestors,
            text: 'Testing a comment',
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: CARLOS_ACCOUNT_ID,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });
        await waitForBatchedUpdates();

        const originalIOUAction = getIOUActionForReportID(expenseReport?.reportID, originalTransactionID);
        const originalReportPreviewAction = getReportPreviewReportAction(expenseReport?.chatReportID, expenseReport?.reportID);
        expect(originalIOUAction?.childVisibleActionCount).toEqual(1);
        expect(originalReportPreviewAction?.childVisibleActionCount).toEqual(1);

        // Remove report actions from the transaction thread
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`, null);
        await waitForBatchedUpdates();

        const {splitTransactionID1, splitTransactionID2} = await splitToTwo(expenseReport, originalTransactionID, originalIOUAction);
        const splitIOUAction1 = getIOUActionForReportID(expenseReport?.reportID, splitTransactionID1);
        const splitIOUAction2 = getIOUActionForReportID(expenseReport?.reportID, splitTransactionID2);
        const updatedReportPreviewAction = getReportPreviewReportAction(expenseReport?.chatReportID, expenseReport?.reportID);

        // Ensure childVisibleActionCount updates correctly
        expect(splitIOUAction1?.childVisibleActionCount).toEqual(1);
        expect(splitIOUAction2?.childVisibleActionCount).toEqual(1);
        expect(updatedReportPreviewAction?.childVisibleActionCount).toEqual(2);
    });

    it('should move remaining split comments and hold state back to the reverted transaction thread and update the preview action in a reverse split', async () => {
        const {expenseReport, chatReport, transactionThreadReportID, originalTransactionID} = await createBaseExpense();

        if (!originalTransactionID || !expenseReport?.reportID || !transactionThreadReportID) {
            throw new Error('Missing original transaction data');
        }

        const {splitTransactionID1} = await splitToTwo(expenseReport, originalTransactionID, getIOUActionForReportID(expenseReport?.reportID, originalTransactionID));

        // Add a comment to the remaining split thread before reverting the other split.
        const {allReports: allReports1, allReportActions: allReportActions1} = await getCollections();
        const split1ThreadReportID = getIOUActionForReportID(expenseReport.reportID, splitTransactionID1)?.childReportID;
        const split1ThreadReport = allReports1?.[`${ONYXKEYS.COLLECTION.REPORT}${split1ThreadReportID}`];
        const ancestors1 = getAncestors(split1ThreadReport, allReports1, {}, allReportActions1);
        addComment({
            report: split1ThreadReport,
            notifyReportID: split1ThreadReport?.reportID ?? CONST.REPORT.UNREPORTED_REPORT_ID,
            ancestors: ancestors1,
            text: 'Testing a comment',
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: CARLOS_ACCOUNT_ID,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });
        await waitForBatchedUpdates();

        // Put the split transaction 1 on hold before reverting it
        const {allReports: allReports2, allReportActions: allReportActions2} = await getCollections();
        const ancestors2 = getAncestors(split1ThreadReport, allReports2, {}, allReportActions2);
        const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID1}`);
        const transactionReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${originalTransaction?.reportID}`);

        putOnHold({
            transactionID: splitTransactionID1,
            transaction: originalTransaction,
            comment: 'Test hold reason',
            initialReportID: split1ThreadReportID,
            initialReport: split1ThreadReport,
            transactionReport,
            transactionReportActions: undefined,
            isOffline: false,
            currentUserLogin: RORY_EMAIL,
            currentUserAccountID: RORY_ACCOUNT_ID,
            transactionViolations: undefined,
            isTrackIntentUser: false,
            delegateAccountID: undefined,
            rules: undefined,
            ancestors: ancestors2,
        });
        await waitForBatchedUpdates();

        const iouAction = getIOUActionForReportID(expenseReport?.reportID, splitTransactionID1);
        const iouPreview = getReportPreviewReportAction(expenseReport?.chatReportID, expenseReport?.reportID);
        expect(iouAction?.childVisibleActionCount).toEqual(2);
        expect(iouPreview?.childVisibleActionCount).toEqual(2);

        const remainingTransactionThreadReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouAction?.childReportID}`);
        const remainingTransactionCommentAction = Object.values(remainingTransactionThreadReportActions ?? {}).find((action) => isAddCommentAction(action));
        const remainingTransactionHoldAction = Object.values(remainingTransactionThreadReportActions ?? {}).find((action) => isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.HOLD));
        expect(remainingTransactionCommentAction?.reportActionID).toBeDefined();
        expect(remainingTransactionHoldAction?.reportActionID).toBeDefined();

        const writeSpy = jest.spyOn(APIlib, 'write');

        const remainingSplitTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID1}`);
        const {allTransactions, allReports, allReportNameValuePairs, allReportActions} = await getCollections();
        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(expenseReport.reportID);
        const splitExpenses: SplitExpense[] = [{transactionID: splitTransactionID1, reportID: remainingSplitTransaction?.reportID, amount, created: DateUtils.getDBTime()}];

        updateSplitTransactions({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            shouldFlagNewSplitsForReportTable: true,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: allReportActions,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID: expenseReport.reportID,
                originalTransactionID,
                splitExpenses,
                splitExpensesTotal: undefined,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        const reverseSplitCall = writeSpy.mock.calls.find(([command]) => command === WRITE_COMMANDS.REVERT_SPLIT_TRANSACTION);
        if (!reverseSplitCall) {
            try {
                expect(reverseSplitCall).toBeDefined();
            } finally {
                writeSpy.mockRestore();
            }
            throw new Error('Expected API.write call for reverting the split transaction.');
        }
        writeSpy.mockRestore();
        const [, params, requestData] = getRequiredWriteCall([reverseSplitCall], 0);
        expect(params.copiedComments === undefined || typeof params.copiedComments === 'string').toBe(true);

        const isParentMetadataUpdate = (update: unknown) =>
            isObject(update) &&
            update.key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}` &&
            isObject(update.value) &&
            Object.values(update.value).some((value) => isObject(value) && value.childVisibleActionCount !== undefined);

        const parentActionOptimisticUpdates = getRequiredOnyxUpdates(requestData, 'optimisticData').filter(isParentMetadataUpdate);
        const parentActionFailureUpdates = getRequiredOnyxUpdates(requestData, 'failureData').filter(isParentMetadataUpdate);
        expect(parentActionOptimisticUpdates).toHaveLength(1);
        expect(parentActionFailureUpdates).toHaveLength(1);

        // The reverted transaction should include the comments and hold state from the remaining transaction.
        const revertedThreadReportID = getIOUActionForReportID(expenseReport.reportID, originalTransactionID)?.childReportID;
        const revertedThreadActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${revertedThreadReportID}`);
        expect(JSON.stringify(revertedThreadActions)).toContain('Testing a comment');
        expect(Object.values(revertedThreadActions ?? {}).find((action) => isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.HOLD))?.reportActionID).toEqual(
            remainingTransactionHoldAction?.reportActionID,
        );

        // The report preview must reflect these changes.
        const updatedReportPreviewAction = getReportPreviewReportAction(chatReport?.reportID, expenseReport?.reportID);
        expect(updatedReportPreviewAction?.childVisibleActionCount).toEqual(2);
    });

    it('should recompute parent child metadata from source comments when reverse split source thread metadata is stale', async () => {
        const {expenseReport, transactionThreadReportID, originalTransactionID} = await createBaseExpense();

        if (!originalTransactionID || !expenseReport?.reportID || !transactionThreadReportID) {
            throw new Error('Missing original transaction data');
        }

        const {splitTransactionID1} = await splitToTwo(expenseReport, originalTransactionID, getIOUActionForReportID(expenseReport?.reportID, originalTransactionID));
        const splitIOUAction = getIOUActionForReportID(expenseReport.reportID, splitTransactionID1);
        const splitThreadReportID = splitIOUAction?.childReportID;

        if (!splitThreadReportID || !splitIOUAction?.reportActionID) {
            throw new Error('Missing split thread data');
        }

        const {allReports, allReportActions} = await getCollections();
        const splitThreadReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${splitThreadReportID}`];
        const ancestors = getAncestors(splitThreadReport, allReports, {}, allReportActions);
        addComment({
            report: splitThreadReport,
            notifyReportID: splitThreadReportID,
            ancestors,
            text: 'Testing a comment',
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: CARLOS_ACCOUNT_ID,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });
        await waitForBatchedUpdates();

        const splitThreadReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${splitThreadReportID}`);
        const remainingTransactionCommentAction = Object.values(splitThreadReportActions ?? {}).find((action) => isAddCommentAction(action));
        expect(remainingTransactionCommentAction?.reportActionID).toBeDefined();

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, {
            [splitIOUAction.reportActionID]: {
                childVisibleActionCount: 0,
                childCommenterCount: 0,
                childLastVisibleActionCreated: '',
                childOldestFourAccountIDs: '',
            },
        });
        await waitForBatchedUpdates();

        const remainingSplitTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionID1}`);
        const {allTransactions, allReports: allReports2, allReportNameValuePairs, allReportActions: allReportActions2} = await getCollections();
        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(expenseReport.reportID);
        const splitExpenses: SplitExpense[] = [{transactionID: splitTransactionID1, reportID: remainingSplitTransaction?.reportID, amount, created: DateUtils.getDBTime()}];

        updateSplitTransactions({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            shouldFlagNewSplitsForReportTable: true,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports2,
            reportDrafts: {},
            allReportActionsList: allReportActions2,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID: expenseReport.reportID,
                originalTransactionID,
                splitExpenses,
                splitExpensesTotal: undefined,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        const revertedIOUAction = getIOUActionForReportID(expenseReport.reportID, originalTransactionID);
        expect(revertedIOUAction?.childVisibleActionCount).toEqual(1);
        expect(revertedIOUAction?.childCommenterCount).toEqual(1);
        expect(revertedIOUAction?.childOldestFourAccountIDs).toEqual(`${remainingTransactionCommentAction?.actorAccountID}`);
        expect(revertedIOUAction?.childLastVisibleActionCreated).toEqual(remainingTransactionCommentAction?.created);
    });

    it('should update the report preview action when deleting a split transaction without reverting', async () => {
        const {expenseReport, chatReport, originalTransactionID, transactionThreadReportID} = await createBaseExpense();

        if (!originalTransactionID || !expenseReport?.reportID) {
            throw new Error('Missing original transaction data');
        }

        // Add a comment to the original transaction thread before splitting.
        const {allReports: allReports1, allReportActions: allReportActions1} = await getCollections();
        const transactionThreadReport = allReports1?.[`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`];
        const ancestors = getAncestors(transactionThreadReport, allReports1, {}, allReportActions1);
        addComment({
            report: transactionThreadReport,
            notifyReportID: transactionThreadReport?.reportID ?? CONST.REPORT.UNREPORTED_REPORT_ID,
            ancestors,
            text: 'Testing a comment',
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: CARLOS_ACCOUNT_ID,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });
        await waitForBatchedUpdates();

        const iouAction = getIOUActionForReportID(expenseReport?.reportID, originalTransactionID);
        const iouPreview = getReportPreviewReportAction(expenseReport?.chatReportID, expenseReport?.reportID);
        expect(iouAction?.childVisibleActionCount).toEqual(1);
        expect(iouPreview?.childVisibleActionCount).toEqual(1);

        // Split the original transaction into three parts, then delete one without reverting.
        const {splitTransactionID1, splitTransactionID2} = await splitToThree(expenseReport, originalTransactionID, iouAction);
        const {allTransactions, allReports, allReportNameValuePairs, allReportActions: allReportActions2} = await getCollections();
        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(expenseReport.reportID);

        updateSplitTransactions({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            shouldFlagNewSplitsForReportTable: true,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: allReportActions2,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID: expenseReport.reportID,
                originalTransactionID,
                splitExpenses: [
                    {transactionID: splitTransactionID1, amount: amount / 2, created: DateUtils.getDBTime()},
                    {transactionID: splitTransactionID2, amount: amount / 2, created: DateUtils.getDBTime()},
                ],
                splitExpensesTotal: undefined,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        const updatedReportPreviewAction = getReportPreviewReportAction(chatReport?.reportID, expenseReport?.reportID);
        expect(updatedReportPreviewAction?.childVisibleActionCount).toEqual(2);
    });

    it('should resolve the report preview action from the allReportActionsList param', async () => {
        const {expenseReport, chatReport, originalTransactionID, transactionThreadReportID} = await createBaseExpense();

        if (!originalTransactionID || !expenseReport?.reportID) {
            throw new Error('Missing original transaction data');
        }

        // Add a comment so the report preview action has a non-zero childVisibleActionCount to update.
        const {allReports: allReports1, allReportActions: allReportActions1} = await getCollections();
        const transactionThreadReport = allReports1?.[`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`];
        const ancestors = getAncestors(transactionThreadReport, allReports1, {}, allReportActions1);
        addComment({
            report: transactionThreadReport,
            notifyReportID: transactionThreadReport?.reportID ?? CONST.REPORT.UNREPORTED_REPORT_ID,
            ancestors,
            text: 'Testing a comment',
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: CARLOS_ACCOUNT_ID,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });
        await waitForBatchedUpdates();

        const iouAction = getIOUActionForReportID(expenseReport?.reportID, originalTransactionID);
        const {splitTransactionID1, splitTransactionID2} = await splitToThree(expenseReport, originalTransactionID, iouAction);
        const {allTransactions, allReports, allReportActions, allReportNameValuePairs} = await getCollections();
        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(expenseReport.reportID);

        // The preview action lives in the chat report's actions, supplied via the new allReportActionsList param.
        updateSplitTransactions({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            shouldFlagNewSplitsForReportTable: true,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: allReportActions,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID: expenseReport.reportID,
                originalTransactionID,
                splitExpenses: [
                    {transactionID: splitTransactionID1, amount: amount / 2, created: DateUtils.getDBTime()},
                    {transactionID: splitTransactionID2, amount: amount / 2, created: DateUtils.getDBTime()},
                ],
                splitExpensesTotal: undefined,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        const updatedReportPreviewAction = getReportPreviewReportAction(chatReport?.reportID, expenseReport?.reportID);
        expect(updatedReportPreviewAction?.childVisibleActionCount).toEqual(2);
    });

    it('should not update the report preview action when allReportActionsList has no matching actions for the chat report', async () => {
        const {expenseReport, chatReport, originalTransactionID, transactionThreadReportID} = await createBaseExpense();

        if (!originalTransactionID || !expenseReport?.reportID) {
            throw new Error('Missing original transaction data');
        }

        const {allReports: allReports1, allReportActions: allReportActions1} = await getCollections();
        const transactionThreadReport = allReports1?.[`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`];
        const ancestors = getAncestors(transactionThreadReport, allReports1, {}, allReportActions1);
        addComment({
            report: transactionThreadReport,
            notifyReportID: transactionThreadReport?.reportID ?? CONST.REPORT.UNREPORTED_REPORT_ID,
            ancestors,
            text: 'Testing a comment',
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: CARLOS_ACCOUNT_ID,
            delegateAccountID: undefined,
            conciergeReportID: undefined,
        });
        await waitForBatchedUpdates();

        const iouAction = getIOUActionForReportID(expenseReport?.reportID, originalTransactionID);
        const {splitTransactionID1, splitTransactionID2} = await splitToThree(expenseReport, originalTransactionID, iouAction);
        const {allTransactions, allReports, allReportNameValuePairs} = await getCollections();
        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(expenseReport.reportID);

        // Capture the preview action's count after the split-to-three setup, before our isolated call.
        const countBeforeUpdate = getReportPreviewReportAction(chatReport?.reportID, expenseReport?.reportID)?.childVisibleActionCount;

        // Provide a non-nullish but empty actions slice for the chat report. getReportPreviewReportAction
        // uses the param directly (no legacy fallback), finds no preview action, and skips the update.
        const emptyChatReportActions = {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.chatReportID}`]: {}};

        updateSplitTransactions({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            shouldFlagNewSplitsForReportTable: true,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: emptyChatReportActions,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID: expenseReport.reportID,
                originalTransactionID,
                splitExpenses: [
                    {transactionID: splitTransactionID1, amount: amount / 2, created: DateUtils.getDBTime()},
                    {transactionID: splitTransactionID2, amount: amount / 2, created: DateUtils.getDBTime()},
                ],
                splitExpensesTotal: undefined,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // Because no preview action was found via the param, the update is skipped and the count stays unchanged.
        // (The test 'should resolve the report preview action from the allReportActionsList param' proves the
        // same scenario bumps the count to 2 when the param supplies the preview action.)
        const reportPreviewAction = getReportPreviewReportAction(chatReport?.reportID, expenseReport?.reportID);
        expect(reportPreviewAction?.childVisibleActionCount).toEqual(countBeforeUpdate);
        expect(reportPreviewAction?.childVisibleActionCount).not.toEqual(2);
    });

    it('should subtract only the deleted split when expense deletion retains the remaining amounts', async () => {
        // Given four split expenses on a report that may also contain unrelated spending
        const {expenseReport, originalTransactionID} = await createBaseExpense();
        const reportID = expenseReport?.reportID ?? String(CONST.DEFAULT_NUMBER_ID);
        const txID = originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID);

        // Split into 4 parts for clean division (amount=10000, each split = 2500)
        const splitIDs = await splitToN(4, expenseReport, txID);

        // Capture the report total after the initial split
        const reportAfterSplit = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
        const totalAfterSplit = reportAfterSplit?.total ?? 0;

        const {allTransactions, allReports, allReportNameValuePairs} = await getCollections();
        const allPolicyTags = await getAllPolicyTags();
        const reports = getTransactionAndExpenseReports(reportID);

        // When one expense is deleted, useDeleteTransactions passes the total of all old children, not just the survivors.
        const splitAmount = amount / 4;
        const splitExpensesTotal = splitAmount * splitIDs.length;

        updateSplitTransactions({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            shouldFlagNewSplitsForReportTable: true,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID,
                originalTransactionID: txID,
                splitExpenses: [
                    {transactionID: splitIDs.at(0) ?? '', amount: splitAmount, created: DateUtils.getDBTime()},
                    {transactionID: splitIDs.at(1) ?? '', amount: splitAmount, created: DateUtils.getDBTime()},
                    {transactionID: splitIDs.at(2) ?? '', amount: splitAmount, created: DateUtils.getDBTime()},
                ],
                splitExpensesTotal,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags,
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: reports.transactionReport,
            expenseReport: reports.expenseReport,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // Then only the deleted expense leaves the negative total; unrelated spending and surviving amounts are preserved.
        const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
        expect(updatedReport?.total).toBe(totalAfterSplit + splitAmount);
    });

    it('should clean up ALL stale un-deleted IOU actions for the original transaction, not just the first one, when creating a fresh split', async () => {
        // Repeated offline split→revert cycles each mint a brand-new report action for the revived original
        // transaction (see `currentReportActionID: undefined` for reverse splits) without deleting the previous
        // one. If a prior "isCreationOfSplits" save only ever cleaned up `iouActions.at(0)`, any additional
        // leftover report actions from earlier cycles would never get cleaned, leaving duplicate "expense"
        // entries (and an inflated report total) behind forever while offline.
        const originalTransactionID = 'stale-cleanup-original';
        const expenseReportID = 'stale-cleanup-expense-report';

        const expenseReport: Report = {
            ...createRandomReport(1, undefined),
            reportID: expenseReportID,
            type: CONST.REPORT.TYPE.EXPENSE,
        };
        const originalTransaction: Transaction = {
            transactionID: originalTransactionID,
            amount: -20000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {comment: 'Original expense'},
            created: DateUtils.getDBTime(),
            reportID: expenseReportID,
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, expenseReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, originalTransaction);

        // Two still-active (non-deleted) report actions both reference the original transaction — simulating
        // two prior revert cycles whose cleanup was skipped/incomplete while offline.
        const staleIOUAction1: ReportAction = {
            ...buildOptimisticIOUReportAction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: 20000,
                currency: 'USD',
                comment: '',
                participants: [],
                transactionID: originalTransactionID,
                iouReportID: expenseReportID,
            }),
        };
        const staleIOUAction2: ReportAction = {
            ...buildOptimisticIOUReportAction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: 20000,
                currency: 'USD',
                comment: '',
                participants: [],
                transactionID: originalTransactionID,
                iouReportID: expenseReportID,
            }),
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReportID}`, {
            [staleIOUAction1.reportActionID]: staleIOUAction1,
            [staleIOUAction2.reportActionID]: staleIOUAction2,
        });
        await waitForBatchedUpdates();

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (v) => (allTransactions = v)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (v) => (allReports = v)});
        await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, callback: (v) => (allReportNameValuePairs = v)});

        // A fresh split (isCreationOfSplits: no live children exist yet) is initiated, passing `firstIOU` as
        // just the first stale action (matching `iouActions.at(0)` in SplitExpensePage.tsx) and the rest via
        // `extraIOUActions` (matching `iouActions.slice(1)`).
        updateSplitTransactions({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            shouldFlagNewSplitsForReportTable: true,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: allReports,
            reportDrafts: {},
            allReportActionsList: undefined,
            allReportNameValuePairsList: allReportNameValuePairs,
            transactionData: {
                reportID: expenseReportID,
                originalTransactionID,
                splitExpenses: [
                    {transactionID: 'stale-cleanup-split-1', amount: -10000, description: 'Split 1', created: DateUtils.getDBTime()},
                    {transactionID: 'stale-cleanup-split-2', amount: -10000, description: 'Split 2', created: DateUtils.getDBTime()},
                ],
                splitExpensesTotal: undefined,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: expenseReport,
            firstIOU: staleIOUAction1,
            extraIOUActions: [staleIOUAction2],
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags: {},
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: expenseReport,
            expenseReport,
            isOffline: true,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // Both stale report actions — not just the first — should be marked deleted, so no duplicate "expense"
        // entries linger in the report.
        // Success data resolves synchronously in this test harness, so by the time we read back the state each
        // cleaned-up action's `pendingAction` has already been confirmed (merged back to null/removed) rather
        // than sitting at DELETE — assert on the actual deleted-message shape instead, which is unambiguous.
        const updatedActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReportID}`);
        const updatedStaleAction1 = updatedActions?.[staleIOUAction1.reportActionID];
        const updatedStaleAction2 = updatedActions?.[staleIOUAction2.reportActionID];
        expect(isMoneyRequestAction(updatedStaleAction1) && getOriginalMessage(updatedStaleAction1)?.IOUTransactionID).toBeFalsy();
        expect(isMoneyRequestAction(updatedStaleAction2) && getOriginalMessage(updatedStaleAction2)?.IOUTransactionID).toBeFalsy();
        expect(isDeletedAction(updatedStaleAction1)).toBe(true);
        expect(isDeletedAction(updatedStaleAction2)).toBe(true);
    });
});

describe('initSplitExpense', () => {
    it('should initialize split expense with correct transaction details', async () => {
        const transaction: Transaction = {
            transactionID: '123',
            amount: -100,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Test comment',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            category: 'Food',
            tag: 'lunch',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        initSplitExpense(transaction, undefined, undefined, undefined, undefined, undefined, getCurrencyDecimalsLocal, getCurrencySymbolLocal);
        await waitForBatchedUpdates();

        const draftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transaction.transactionID}`);

        expect(draftTransaction).toBeTruthy();

        const splitExpenses = draftTransaction?.comment?.splitExpenses;
        expect(splitExpenses).toHaveLength(2);
        expect(draftTransaction?.amount).toBe(100);
        expect(draftTransaction?.currency).toBe('USD');
        expect(draftTransaction?.merchant).toBe('Test Merchant');

        expect(splitExpenses?.[0].amount).toBe(50);
        expect(splitExpenses?.[0].description).toBe('Test comment');
        expect(splitExpenses?.[0].category).toBe('Food');
        expect(splitExpenses?.[0].tags).toEqual(['lunch']);

        expect(splitExpenses?.[1].amount).toBe(50);
        expect(splitExpenses?.[1].description).toBe('Test comment');
        expect(splitExpenses?.[1].category).toBe('Food');
        expect(splitExpenses?.[1].tags).toEqual(['lunch']);
    });
    it('should not initialize split expense for null transaction', async () => {
        const transaction: Transaction | undefined = undefined;
        initSplitExpense(transaction, undefined, undefined, undefined, undefined, undefined, getCurrencyDecimalsLocal, getCurrencySymbolLocal);
        await waitForBatchedUpdates();

        expect(transaction).toBeFalsy();
    });

    it('should initialize split expense with correct VND currency amounts', async () => {
        const transaction: Transaction = {
            transactionID: '123',
            amount: -1700,
            currency: 'VND',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Test comment',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            category: 'Food',
            tag: 'lunch',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        initSplitExpense(transaction, undefined, undefined, undefined, undefined, undefined, getCurrencyDecimalsLocal, getCurrencySymbolLocal);
        await waitForBatchedUpdates();

        const draftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transaction.transactionID}`);

        expect(draftTransaction).toBeTruthy();

        const splitExpenses = draftTransaction?.comment?.splitExpenses;
        expect(splitExpenses).toHaveLength(2);
        expect(draftTransaction?.amount).toBe(1700);
        expect(draftTransaction?.currency).toBe('VND');
        expect((splitExpenses?.[0]?.amount ?? 0) + (splitExpenses?.[1]?.amount ?? 0)).toBe(1700);
        expect(splitExpenses?.[0]?.amount).toBe(900);
        expect(splitExpenses?.[1]?.amount).toBe(800);
    });

    it('should initialize split expense for distance transaction with customUnit and merchant', async () => {
        const customUnitRateID = 'rate-123';
        const customUnitID = 'distance-unit';
        const policy: Policy = {
            ...createRandomPolicy(1),
            customUnits: {
                [customUnitID]: {
                    customUnitID,
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    enabled: true,
                    attributes: {
                        unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                    rates: {
                        [customUnitRateID]: {
                            customUnitRateID,
                            currency: CONST.CURRENCY.USD,
                            rate: 100,
                            enabled: true,
                            name: 'Default Rate',
                            subRates: [],
                        },
                    },
                },
            },
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        await waitForBatchedUpdates();

        const transaction: Transaction = {
            transactionID: '123',
            amount: -20000,
            currency: 'USD',
            merchant: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                comment: 'Distance expense',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitID,
                    customUnitRateID,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    quantity: 200,
                },
            },
            category: 'Car',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        initSplitExpense(transaction, undefined, policy, undefined, undefined, undefined, getCurrencyDecimalsLocal, getCurrencySymbolLocal);
        await waitForBatchedUpdates();

        const draftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transaction.transactionID}`);

        expect(draftTransaction).toBeTruthy();

        const splitExpenses = draftTransaction?.comment?.splitExpenses;
        expect(splitExpenses).toHaveLength(2);
        expect(draftTransaction?.amount).toBe(20000);
        expect(draftTransaction?.currency).toBe('USD');

        expect(splitExpenses?.[0].amount).toBe(10000);
        expect(splitExpenses?.[1].amount).toBe(10000);
        expect(splitExpenses?.[0].customUnit?.quantity).toBe(100);
        expect(splitExpenses?.[1].customUnit?.quantity).toBe(100);
        expect(splitExpenses?.[0].merchant).toBeTruthy();
        expect(splitExpenses?.[0].merchant).toContain('100');
        expect(splitExpenses?.[1].merchant).toBeTruthy();
        expect(splitExpenses?.[1].merchant).toContain('100');
    });

    it('should let you split the expense again after its other split half was deleted', async () => {
        const originalTransactionID = 'dissolved-original';
        const remainingTransactionID = 'dissolved-remaining';
        const deletedSiblingTransactionID = 'dissolved-deleted-sibling';
        const expenseReportID = 'dissolved-expense-report';

        // Given an open expense report (an open report previously kept the remaining transaction stuck in the "edit splits" flow)
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, {
            reportID: expenseReportID,
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });

        // And the original parent expense transaction still exists, hidden on the split report
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, {
            transactionID: originalTransactionID,
            amount: -100,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {comment: 'Original expense'},
            created: DateUtils.getDBTime(),
            reportID: CONST.REPORT.SPLIT_REPORT_ID,
        });

        // And the sibling split was unreported and then deleted
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${deletedSiblingTransactionID}`, {
            transactionID: deletedSiblingTransactionID,
            amount: -50,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {originalTransactionID, source: CONST.IOU.TYPE.SPLIT},
            created: DateUtils.getDBTime(),
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
        });

        // And the remaining split is the only child left and still references the original
        const remainingTransaction: Transaction = {
            transactionID: remainingTransactionID,
            amount: -50,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {originalTransactionID, source: CONST.IOU.TYPE.SPLIT},
            created: DateUtils.getDBTime(),
            reportID: expenseReportID,
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${remainingTransactionID}`, remainingTransaction);
        await waitForBatchedUpdates();

        // When the user initiates a split on the remaining transaction
        initSplitExpense(remainingTransaction, undefined, undefined, undefined, undefined, undefined, getCurrencyDecimalsLocal, getCurrencySymbolLocal);
        await waitForBatchedUpdates();

        // Then a fresh split is started keyed by the remaining transaction (2 new splits)
        const freshDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${remainingTransactionID}`);
        expect(freshDraft).toBeTruthy();
        expect(freshDraft?.comment?.splitExpenses).toHaveLength(2);

        // And the split's edit flow keyed by the original transaction is not re-opened
        const editDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        expect(editDraft).toBeFalsy();
    });

    it('should open the edit-splits flow for an intact multi-child split', async () => {
        const originalTransactionID = 'intact-original';
        const firstChildTransactionID = 'intact-child-1';
        const secondChildTransactionID = 'intact-child-2';
        const expenseReportID = 'intact-expense-report';

        // Given an open expense report
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, {
            reportID: expenseReportID,
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });

        // And the original parent expense transaction still exists, hidden on the split report
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, {
            transactionID: originalTransactionID,
            amount: -100,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {comment: 'Original expense'},
            created: DateUtils.getDBTime(),
            reportID: CONST.REPORT.SPLIT_REPORT_ID,
        });

        // And two split children both live on the expense report (intact split, no deletions)
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${firstChildTransactionID}`, {
            transactionID: firstChildTransactionID,
            amount: -50,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {originalTransactionID, source: CONST.IOU.TYPE.SPLIT},
            created: DateUtils.getDBTime(),
            reportID: expenseReportID,
        });
        const secondChildTransaction: Transaction = {
            transactionID: secondChildTransactionID,
            amount: -50,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {originalTransactionID, source: CONST.IOU.TYPE.SPLIT},
            created: DateUtils.getDBTime(),
            reportID: expenseReportID,
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${secondChildTransactionID}`, secondChildTransaction);
        await waitForBatchedUpdates();

        // When the user opens the edit-splits flow from one of the children
        initSplitExpense(secondChildTransaction, undefined, undefined, undefined, undefined, undefined, getCurrencyDecimalsLocal, getCurrencySymbolLocal);
        await waitForBatchedUpdates();

        // Then the edit-splits draft is keyed by the original transaction and rebuilt from the existing children
        const editDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        expect(editDraft).toBeTruthy();
        expect(editDraft?.comment?.splitExpenses).toHaveLength(2);

        // And no fresh split was started keyed by the child the user opened it from
        const freshDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${secondChildTransactionID}`);
        expect(freshDraft).toBeFalsy();
    });

    it('opens the split edit page only after the overview transition when navigating straight to editing a split', async () => {
        const {navigate} = jest.requireMock<{navigate: jest.Mock<void, [string, {afterTransition?: () => void}?]>}>('@src/libs/Navigation/Navigation');
        const originalTransactionID = 'edit-nav-original';
        const firstChildTransactionID = 'edit-nav-child-1';
        const secondChildTransactionID = 'edit-nav-child-2';

        // Given an existing split with two children, like a per diem split whose Delete opens the split edit page
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, {
            transactionID: originalTransactionID,
            amount: -100,
            currency: 'USD',
            merchant: 'Test Merchant',
            created: DateUtils.getDBTime(),
            reportID: CONST.REPORT.SPLIT_REPORT_ID,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${firstChildTransactionID}`, {
            transactionID: firstChildTransactionID,
            amount: -50,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {originalTransactionID, source: CONST.IOU.TYPE.SPLIT},
            created: DateUtils.getDBTime(),
            reportID: 'edit-nav-report',
        });
        const secondChildTransaction: Transaction = {
            transactionID: secondChildTransactionID,
            amount: -50,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {originalTransactionID, source: CONST.IOU.TYPE.SPLIT},
            created: DateUtils.getDBTime(),
            reportID: 'edit-nav-report',
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${secondChildTransactionID}`, secondChildTransaction);
        await waitForBatchedUpdates();
        navigate.mockClear();

        // When the split flow opens straight to editing one of the splits
        initSplitExpense(secondChildTransaction, undefined, undefined, undefined, undefined, undefined, getCurrencyDecimalsLocal, getCurrencySymbolLocal, {navigateToEditSplitExpense: true});
        await waitForBatchedUpdates();

        // Then only the overview is opened at first, so the edit page can't replace the overview's RHP in the same tick
        expect(navigate).toHaveBeenCalledTimes(1);
        const afterTransition = navigate.mock.calls.at(0)?.[1]?.afterTransition;
        expect(afterTransition).toEqual(expect.any(Function));

        // And the edit page is opened on top of the overview once the overview transition ends, so going back returns to the overview
        afterTransition?.();
        expect(navigate).toHaveBeenCalledTimes(2);
    });

    it('redirects to the restricted action page and does not create a split draft when the workspace is billing-restricted', async () => {
        const Navigation = jest.requireMock('@src/libs/Navigation/Navigation');
        const transaction: Transaction = {
            transactionID: 'restricted-1',
            amount: -100,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Test comment',
                splitExpenses: [],
                attendees: [],
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        // When the workspace is billing-restricted, the caller passes the restricted policy ID
        initSplitExpense(transaction, undefined, undefined, undefined, '7', undefined, getCurrencyDecimalsLocal, getCurrencySymbolLocal);
        await waitForBatchedUpdates();

        // Then the user is redirected to the restricted action page and no split draft is created
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute('7'));
        const draftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transaction.transactionID}`);
        expect(draftTransaction).toBeFalsy();
    });

    it('uses the effectivePolicy mileage rate to build distance split amounts', async () => {
        const customUnitRateID = 'rate-200';
        const customUnitID = 'distance-unit';
        // effectivePolicy carries a known rate of 200, distinct from the transaction-derived rate,
        // so we can assert the split distance (quantity) is computed from this policy's rate.
        const effectivePolicy: Policy = {
            ...createRandomPolicy(2),
            customUnits: {
                [customUnitID]: {
                    customUnitID,
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    enabled: true,
                    attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                    rates: {
                        [customUnitRateID]: {
                            customUnitRateID,
                            currency: CONST.CURRENCY.USD,
                            rate: 200,
                            enabled: true,
                            name: 'Default Rate',
                            subRates: [],
                        },
                    },
                },
            },
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${effectivePolicy.id}`, effectivePolicy);
        await waitForBatchedUpdates();

        const transaction: Transaction = {
            transactionID: 'distance-effective-policy',
            amount: -20000,
            currency: 'USD',
            merchant: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                comment: 'Distance expense',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitID,
                    customUnitRateID,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    quantity: 200,
                },
            },
            category: 'Car',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        initSplitExpense(transaction, undefined, effectivePolicy, undefined, undefined, undefined, getCurrencyDecimalsLocal, getCurrencySymbolLocal);
        await waitForBatchedUpdates();

        const draftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transaction.transactionID}`);
        expect(draftTransaction).toBeTruthy();
        const splitExpenses = draftTransaction?.comment?.splitExpenses;
        expect(splitExpenses).toHaveLength(2);
        // Each half is 10000; with the policy rate of 200 the distance is 10000 / 200 = 50.
        expect(splitExpenses?.[0].customUnit?.quantity).toBe(50);
        expect(splitExpenses?.[1].customUnit?.quantity).toBe(50);
        expect(splitExpenses?.[0].merchant).toContain('50');
        expect(splitExpenses?.[1].merchant).toContain('50');
    });

    it('splits the distance evenly for a $0 rate distance expense', async () => {
        // Given a 201 mile distance expense on a $0 rate
        const customUnitRateID = 'rate-zero';
        const customUnitID = 'distance-unit';
        const effectivePolicy: Policy = {
            ...createRandomPolicy(3),
            customUnits: {
                [customUnitID]: {
                    customUnitID,
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    enabled: true,
                    attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                    rates: {
                        [customUnitRateID]: {
                            customUnitRateID,
                            currency: CONST.CURRENCY.USD,
                            rate: 0,
                            enabled: true,
                            name: 'Untracked',
                            subRates: [],
                        },
                    },
                },
            },
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${effectivePolicy.id}`, effectivePolicy);
        await waitForBatchedUpdates();

        const transaction: Transaction = {
            transactionID: 'distance-zero-rate',
            amount: 0,
            currency: 'USD',
            merchant: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                comment: 'Distance expense',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitID,
                    customUnitRateID,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    quantity: 201,
                },
            },
            category: 'Car',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        // When the expense is split
        initSplitExpense(transaction, undefined, effectivePolicy, undefined, undefined, undefined, getCurrencyDecimalsLocal, getCurrencySymbolLocal);
        await waitForBatchedUpdates();

        // Then each split stays $0 and gets half the distance, since a $0 rate can't turn an amount into a distance
        const draftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transaction.transactionID}`);
        const splitExpenses = draftTransaction?.comment?.splitExpenses;
        expect(splitExpenses).toHaveLength(2);
        expect(splitExpenses?.[0].amount).toBe(0);
        expect(splitExpenses?.[1].amount).toBe(0);
        expect(splitExpenses?.[0].customUnit?.quantity).toBe(100.5);
        expect(splitExpenses?.[1].customUnit?.quantity).toBe(100.5);
        expect(splitExpenses?.[0].merchant).toContain('100.50');
        expect(splitExpenses?.[0].merchant).toContain('$0.00');
    });

    it('keeps the amounts of a nonzero distance expense whose rate is now $0', async () => {
        // Given a nonzero distance expense whose rate was changed to $0 after the expense was created
        const customUnitRateID = 'rate-now-zero';
        const customUnitID = 'distance-unit';
        const effectivePolicy: Policy = {
            ...createRandomPolicy(4),
            customUnits: {
                [customUnitID]: {
                    customUnitID,
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    enabled: true,
                    attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                    rates: {
                        [customUnitRateID]: {
                            customUnitRateID,
                            currency: CONST.CURRENCY.USD,
                            rate: 0,
                            enabled: true,
                            name: 'Untracked',
                            subRates: [],
                        },
                    },
                },
            },
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${effectivePolicy.id}`, effectivePolicy);
        await waitForBatchedUpdates();

        const transaction: Transaction = {
            transactionID: 'distance-rate-now-zero',
            amount: 13467,
            currency: 'USD',
            merchant: '201.00 mi @ $0.67 / mi',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                comment: 'Distance expense',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitID,
                    customUnitRateID,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    quantity: 201,
                },
            },
            category: 'Car',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        // When the expense is split
        initSplitExpense(transaction, undefined, effectivePolicy, undefined, undefined, undefined, getCurrencyDecimalsLocal, getCurrencySymbolLocal);
        await waitForBatchedUpdates();

        // Then the splits keep their share of the amount
        const draftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transaction.transactionID}`);
        const splitExpenses = draftTransaction?.comment?.splitExpenses;
        expect(splitExpenses).toHaveLength(2);
        expect(splitExpenses?.[0].amount).not.toBe(0);
        expect(splitExpenses?.[1].amount).not.toBe(0);
        expect(Math.abs(splitExpenses?.[0].amount ?? 0) + Math.abs(splitExpenses?.[1].amount ?? 0)).toBe(13467);

        // And the $0 rate can't turn their amounts into a distance, so the distance is divided evenly and the rate is left as it is
        expect(splitExpenses?.[0].customUnit?.quantity).toBeCloseTo(100.5, 1);
        expect(splitExpenses?.[1].customUnit?.quantity).toBeCloseTo(100.5, 1);
        expect(splitExpenses?.[0].merchant).toContain('$0.00');
    });

    it('puts the remainder of a $0 rate distance on the first split, the same split "Make splits even" puts it on', async () => {
        // Given a 12.01 mile distance expense on a $0 rate
        const customUnitRateID = 'rate-zero-remainder';
        const customUnitID = 'distance-unit';
        const effectivePolicy: Policy = {
            ...createRandomPolicy(5),
            customUnits: {
                [customUnitID]: {
                    customUnitID,
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    enabled: true,
                    attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                    rates: {
                        [customUnitRateID]: {customUnitRateID, currency: CONST.CURRENCY.USD, rate: 0, enabled: true, name: 'Untracked', subRates: []},
                    },
                },
            },
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${effectivePolicy.id}`, effectivePolicy);
        await waitForBatchedUpdates();

        const transaction: Transaction = {
            transactionID: 'distance-zero-rate-remainder',
            amount: 0,
            currency: 'USD',
            merchant: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitID,
                    customUnitRateID,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    quantity: 12.01,
                },
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        // When the expense is split
        initSplitExpense(transaction, undefined, effectivePolicy, undefined, undefined, undefined, getCurrencyDecimalsLocal, getCurrencySymbolLocal);
        await waitForBatchedUpdates();

        // Then the first split gets the extra 0.01 mile, so "Make splits even" doesn't swap the distances
        const draftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transaction.transactionID}`);
        const splitExpenses = draftTransaction?.comment?.splitExpenses;
        expect(splitExpenses?.[0].customUnit?.quantity).toBe(6.01);
        expect(splitExpenses?.[1].customUnit?.quantity).toBe(6);
    });

    it('should thread personalPolicyOutputCurrency into the split mileage rate for a P2P distance expense', async () => {
        // A P2P distance expense (FAKE_P2P_ID) has no policy rate, so the rate comes from getRateForP2P,
        // which only honors the transaction's defaultP2PRate when the resolved currency matches the
        // transaction currency. That resolved currency is driven by `personalPolicyOutputCurrency`, which
        // `initSplitExpense` must forward to `resolveSplitMileageRate`. Passing 'EUR' selects the 30¢ rate;
        // if the currency were dropped/mismatched the code would fall back to a different default rate, so the
        // 100 mi / €0.30 assertions below specifically prove the value was threaded through.
        const transaction: Transaction = {
            transactionID: 'p2p-distance-split',
            amount: -6000,
            currency: 'EUR',
            merchant: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
            comment: {
                comment: 'P2P distance expense',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitID: 'p2p-unit',
                    customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    defaultP2PRate: 30,
                    quantity: 200,
                },
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        // No effectivePolicy (P2P), and personalPolicyOutputCurrency = 'EUR' passed as the 6th argument.
        initSplitExpense(transaction, undefined, undefined, undefined, undefined, 'EUR', getCurrencyDecimalsLocal, getCurrencySymbolLocal);
        await waitForBatchedUpdates();

        const draftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transaction.transactionID}`);
        expect(draftTransaction).toBeTruthy();
        const splitExpenses = draftTransaction?.comment?.splitExpenses;
        expect(splitExpenses).toHaveLength(2);
        // Each half is 3000; at the EUR P2P rate of 30¢/mi the distance is 3000 / 30 = 100 mi.
        expect(splitExpenses?.[0].customUnit?.quantity).toBe(100);
        expect(splitExpenses?.[1].customUnit?.quantity).toBe(100);
        // The merchant reflects the EUR rate and currency selected via personalPolicyOutputCurrency.
        expect(splitExpenses?.[0].merchant).toContain('€');
        expect(splitExpenses?.[0].merchant).toContain('0.30');
        expect(splitExpenses?.[0].merchant).toContain('100');
    });
});

describe('addSplitExpenseField', () => {
    const expenseReport = {
        reportID: '456',
        type: CONST.REPORT.TYPE.EXPENSE,
        stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
        statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        total: 100,
        currency: 'USD',
    };

    it('should add new split expense field to draft transaction', async () => {
        const transaction: Transaction = {
            transactionID: '123',
            amount: 100,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Test comment',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            category: 'Food',
            tag: 'lunch',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        const draftTransaction: Transaction = {
            transactionID: '123',
            amount: 100,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Test comment',
                splitExpenses: [
                    {
                        transactionID: '789',
                        amount: 50,
                        description: 'Test comment',
                        category: 'Food',
                        tags: ['lunch'],
                        created: DateUtils.getDBTime(),
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            category: 'Food',
            tag: 'lunch',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        addSplitExpenseField(transaction, draftTransaction, expenseReport, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const updatedDraftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transaction.transactionID}`);
        expect(updatedDraftTransaction).toBeTruthy();

        const splitExpenses = updatedDraftTransaction?.comment?.splitExpenses;
        expect(splitExpenses).toHaveLength(2);
        expect(splitExpenses?.[1].amount).toBe(50);
        expect(splitExpenses?.[1].description).toBe('Test comment');
        expect(splitExpenses?.[1].category).toBe('Food');
        expect(splitExpenses?.[1].tags).toEqual(['lunch']);
    });

    it('should preserve reimbursable field when adding new split to card transaction', async () => {
        // Setup: Card transaction (reimbursable: false)
        const cardTransaction: Transaction = {
            transactionID: '123',
            amount: 100,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Card transaction',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            category: 'Food',
            tag: 'lunch',
            created: DateUtils.getDBTime(),
            reportID: '456',
            reimbursable: false, // Card transaction - not reimbursable
        };

        const draftTransaction: Transaction = {
            transactionID: '123',
            amount: 100,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Card transaction',
                splitExpenses: [
                    {
                        transactionID: '789',
                        amount: 50,
                        description: 'Card transaction',
                        category: 'Food',
                        tags: ['lunch'],
                        created: DateUtils.getDBTime(),
                        reimbursable: false, // Existing split - not reimbursable
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            category: 'Food',
            tag: 'lunch',
            created: DateUtils.getDBTime(),
            reportID: '456',
            reimbursable: false,
        };

        // Action: Add a new split expense field
        addSplitExpenseField(cardTransaction, draftTransaction, expenseReport, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const updatedDraftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${cardTransaction.transactionID}`);
        expect(updatedDraftTransaction).toBeTruthy();

        const splitExpenses = updatedDraftTransaction?.comment?.splitExpenses;
        expect(splitExpenses).toHaveLength(2);

        // Verify: The new split should have reimbursable: false (not counted as out-of-pocket)
        expect(splitExpenses?.[1].reimbursable).toBe(false);
        expect(splitExpenses?.[1].amount).toBe(50);
        expect(splitExpenses?.[1].description).toBe('Card transaction');
        expect(splitExpenses?.[1].category).toBe('Food');
        expect(splitExpenses?.[1].tags).toEqual(['lunch']);

        // Verify: The existing split should still have reimbursable: false
        expect(splitExpenses?.[0].reimbursable).toBe(false);
    });

    it('should return early without writing to Onyx when transaction is null', async () => {
        const draftTransaction: Transaction = {
            transactionID: 'guard-draft',
            amount: 100,
            currency: 'USD',
            merchant: 'Test',
            comment: {
                comment: '',
                originalTransactionID: 'guard-orig',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        addSplitExpenseField(undefined, draftTransaction, expenseReport, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const result = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}guard-orig`);
        expect(result).toBeFalsy();
    });

    it('should return early without writing to Onyx when draftTransaction is null', async () => {
        const transaction: Transaction = {
            transactionID: 'guard-tx',
            amount: 100,
            currency: 'USD',
            merchant: 'Test',
            comment: {comment: '', splitExpenses: [], attendees: [], type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT},
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        addSplitExpenseField(transaction, undefined, expenseReport, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const result = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}guard-tx`);
        expect(result).toBeFalsy();
    });

    it('should use originalTransactionID from draftTransaction comment as the Onyx key', async () => {
        const transaction: Transaction = {
            transactionID: 'tx-id',
            amount: 100,
            currency: 'USD',
            merchant: 'Test',
            comment: {comment: '', splitExpenses: [], attendees: [], type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT},
            created: DateUtils.getDBTime(),
            reportID: '456',
        };
        const draftTransaction: Transaction = {
            transactionID: 'draft-id',
            amount: 100,
            currency: 'USD',
            merchant: 'Test',
            comment: {
                comment: '',
                originalTransactionID: 'orig-tx-id',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        addSplitExpenseField(transaction, draftTransaction, expenseReport, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        // Should write to the originalTransactionID key, not transaction.transactionID
        const atOrigKey = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}orig-tx-id`);
        expect(atOrigKey?.comment?.splitExpenses).toHaveLength(1);

        const atTxKey = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}tx-id`);
        expect(atTxKey).toBeFalsy();
    });

    it('should skip redistribution when manually edited splits already sum to total', async () => {
        const transaction: Transaction = {
            transactionID: 'manual-sum',
            amount: 100,
            currency: 'USD',
            merchant: 'Test',
            comment: {comment: '', splitExpenses: [], attendees: [], type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT},
            created: DateUtils.getDBTime(),
            reportID: '456',
        };
        const draftTransaction: Transaction = {
            transactionID: 'manual-sum',
            amount: 100,
            currency: 'USD',
            merchant: 'Test',
            comment: {
                comment: '',
                splitExpenses: [
                    {
                        transactionID: 'split-a',
                        amount: 100,
                        description: 'Edited split',
                        created: DateUtils.getDBTime(),
                        isManuallyEdited: true,
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        addSplitExpenseField(transaction, draftTransaction, expenseReport, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}manual-sum`);
        const splitExpenses = updatedDraft?.comment?.splitExpenses;
        expect(splitExpenses).toHaveLength(2);
        // Manually edited split unchanged, new split stays at 0
        expect(splitExpenses?.[0].amount).toBe(100);
        expect(splitExpenses?.[0].isManuallyEdited).toBe(true);
        expect(splitExpenses?.[1].amount).toBe(0);
    });

    it('should redistribute when manually edited splits exist but do not sum to total', async () => {
        const transaction: Transaction = {
            transactionID: 'manual-no-sum',
            amount: 100,
            currency: 'USD',
            merchant: 'Test',
            comment: {comment: '', splitExpenses: [], attendees: [], type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT},
            created: DateUtils.getDBTime(),
            reportID: '456',
        };
        const draftTransaction: Transaction = {
            transactionID: 'manual-no-sum',
            amount: 100,
            currency: 'USD',
            merchant: 'Test',
            comment: {
                comment: '',
                splitExpenses: [
                    {
                        transactionID: 'split-b',
                        amount: 70,
                        description: 'Partial manual edit',
                        created: DateUtils.getDBTime(),
                        isManuallyEdited: true,
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        addSplitExpenseField(transaction, draftTransaction, expenseReport, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}manual-no-sum`);
        const splitExpenses = updatedDraft?.comment?.splitExpenses;
        expect(splitExpenses).toHaveLength(2);
        // Manually edited split preserved, remaining 30 goes to the new unedited split
        expect(splitExpenses?.[0].amount).toBe(70);
        expect(splitExpenses?.[0].isManuallyEdited).toBe(true);
        expect(splitExpenses?.[1].amount).toBe(30);
    });

    it('should redistribute when unedited splits happen to sum to total', async () => {
        const transaction: Transaction = {
            transactionID: 'unedited-sum',
            amount: 100,
            currency: 'USD',
            merchant: 'Test',
            comment: {comment: '', splitExpenses: [], attendees: [], type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT},
            created: DateUtils.getDBTime(),
            reportID: '456',
        };
        const draftTransaction: Transaction = {
            transactionID: 'unedited-sum',
            amount: 100,
            currency: 'USD',
            merchant: 'Test',
            comment: {
                comment: '',
                splitExpenses: [
                    {
                        transactionID: 'split-c',
                        amount: 100,
                        description: 'Unedited split at full amount',
                        created: DateUtils.getDBTime(),
                        isManuallyEdited: false,
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        addSplitExpenseField(transaction, draftTransaction, expenseReport, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}unedited-sum`);
        const splitExpenses = updatedDraft?.comment?.splitExpenses;
        expect(splitExpenses).toHaveLength(2);
        // Redistribution should happen: 100 split evenly across 2 unedited splits
        expect(splitExpenses?.[0].amount).toBe(50);
        expect(splitExpenses?.[1].amount).toBe(50);
    });

    it('should reset splitsStartDate and splitsEndDate to null', async () => {
        const transaction: Transaction = {
            transactionID: 'dates-reset',
            amount: 100,
            currency: 'USD',
            merchant: 'Test',
            comment: {comment: '', splitExpenses: [], attendees: [], type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT},
            created: DateUtils.getDBTime(),
            reportID: '456',
        };
        const draftTransaction: Transaction = {
            transactionID: 'dates-reset',
            amount: 100,
            currency: 'USD',
            merchant: 'Test',
            comment: {
                comment: '',
                splitsStartDate: '2024-01-01',
                splitsEndDate: '2024-01-31',
                splitExpenses: [{transactionID: 'split-d', amount: 100, description: 'Jan expense', created: DateUtils.getDBTime()}],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        addSplitExpenseField(transaction, draftTransaction, expenseReport, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}dates-reset`);
        // Onyx removes null-merged keys, so the values will be absent (falsy)
        expect(updatedDraft?.comment?.splitsStartDate).toBeFalsy();
        expect(updatedDraft?.comment?.splitsEndDate).toBeFalsy();
    });

    it('should create first split with full total when starting from empty splitExpenses', async () => {
        const transaction: Transaction = {
            transactionID: 'empty-start',
            amount: 200,
            currency: 'USD',
            merchant: 'Test',
            comment: {comment: '', splitExpenses: [], attendees: [], type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT},
            created: DateUtils.getDBTime(),
            reportID: '456',
        };
        const draftTransaction: Transaction = {
            transactionID: 'empty-start',
            amount: 200,
            currency: 'USD',
            merchant: 'Test',
            comment: {
                comment: '',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        addSplitExpenseField(transaction, draftTransaction, expenseReport, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}empty-start`);
        const splitExpenses = updatedDraft?.comment?.splitExpenses;
        expect(splitExpenses).toHaveLength(1);
        expect(splitExpenses?.[0].amount).toBe(200);
    });

    it('should add new split expense field for distance transaction with customUnit and merchant', async () => {
        const customUnitRateID = 'rate-456';
        const customUnitID = 'distance-unit';
        const policy: Policy = {
            ...createRandomPolicy(1),
            customUnits: {
                [customUnitID]: {
                    customUnitID,
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    enabled: true,
                    attributes: {
                        unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                    rates: {
                        [customUnitRateID]: {
                            customUnitRateID,
                            currency: CONST.CURRENCY.USD,
                            rate: 100,
                            enabled: true,
                            name: 'Default Rate',
                            subRates: [],
                        },
                    },
                },
            },
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        await waitForBatchedUpdates();

        const transaction: Transaction = {
            transactionID: '123',
            amount: -20000,
            currency: 'USD',
            merchant: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                comment: 'Distance expense',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitID,
                    customUnitRateID,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    quantity: 200,
                },
            },
            category: 'Car',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        const draftTransaction: Transaction = {
            transactionID: '123',
            amount: 20000,
            currency: 'USD',
            merchant: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                comment: 'Distance expense',
                splitExpenses: [
                    {
                        transactionID: '789',
                        amount: 10000,
                        description: 'Distance expense',
                        category: 'Car',
                        tags: [],
                        created: DateUtils.getDBTime(),
                        customUnit: {
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            customUnitID,
                            customUnitRateID,
                            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                            quantity: 100,
                        },
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            category: 'Car',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        const transactionReport: Report = {
            reportID: '456',
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            total: 20000,
            currency: 'USD',
        };

        addSplitExpenseField(transaction, draftTransaction, transactionReport, policy, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const updatedDraftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transaction.transactionID}`);
        expect(updatedDraftTransaction).toBeTruthy();

        const splitExpenses = updatedDraftTransaction?.comment?.splitExpenses;
        expect(splitExpenses).toHaveLength(2);
        expect(splitExpenses?.[1].amount).toBe(0);
        expect(splitExpenses?.[1].customUnit).toBeTruthy();
        expect(splitExpenses?.[1].customUnit?.quantity).toBe(0);
        expect(splitExpenses?.[1].merchant).toBeDefined();
    });

    it('should build a new split on the unit the expense is stored with', async () => {
        // Given a distance expense split in miles, whose workspace unit was later switched to kilometers
        const customUnitRateID = 'rate-unit-switch';
        const customUnitID = 'distance-unit';
        const policy: Policy = {
            ...createRandomPolicy(4),
            customUnits: {
                [customUnitID]: {
                    customUnitID,
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    enabled: true,
                    attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS},
                    rates: {
                        [customUnitRateID]: {customUnitRateID, currency: CONST.CURRENCY.USD, rate: 100, enabled: true, name: 'Default Rate', subRates: []},
                    },
                },
            },
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        await waitForBatchedUpdates();

        const customUnit: TransactionCustomUnit = {
            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
            customUnitID,
            customUnitRateID,
            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
            quantity: 200,
        };
        const transaction: Transaction = {
            transactionID: 'unit-switch-original',
            amount: -20000,
            currency: 'USD',
            merchant: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {comment: '', splitExpenses: [], attendees: [], type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT, customUnit},
            created: DateUtils.getDBTime(),
            reportID: '456',
        };
        const draftTransaction: Transaction = {
            ...transaction,
            amount: 20000,
            comment: {
                comment: '',
                splitExpenses: [
                    {
                        transactionID: 'unit-switch-split',
                        amount: 10000,
                        description: '',
                        category: '',
                        tags: [],
                        created: DateUtils.getDBTime(),
                        customUnit: {...customUnit, quantity: 100},
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
        };
        const transactionReport: Report = {reportID: '456', type: CONST.REPORT.TYPE.EXPENSE, total: 20000, currency: 'USD'};

        // When another split is added
        addSplitExpenseField(transaction, draftTransaction, transactionReport, policy, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        // Then it is stored on that same unit, so the merchant and the Distance field agree
        const updatedDraftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transaction.transactionID}`);
        const splitExpenses = updatedDraftTransaction?.comment?.splitExpenses;
        expect(splitExpenses).toHaveLength(2);
        expect(splitExpenses?.[1].customUnit?.distanceUnit).toBe(CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES);
        expect(splitExpenses?.[1].merchant).toContain(CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES);
    });

    it('should use EUR P2P mileage rate and EUR currency in merchant when personalPolicyOutputCurrency is EUR', async () => {
        // For a P2P distance transaction in EUR: personalPolicyOutputCurrency selects the EUR P2P rate (30¢/mi).
        // transaction.currency drives the merchant currency symbol, so both must be EUR for €0.30/mi to appear.
        const transaction: Transaction = {
            transactionID: 'p2p-eur',
            amount: -100,
            currency: 'EUR',
            merchant: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
            comment: {
                comment: '',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitID: 'p2p-unit',
                    customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    defaultP2PRate: 30,
                    quantity: 1,
                },
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };
        const draftTransaction: Transaction = {
            transactionID: 'p2p-eur',
            amount: 100,
            currency: 'EUR',
            merchant: '',
            comment: {
                comment: '',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        addSplitExpenseField(transaction, draftTransaction, expenseReport, undefined, false, 'EUR', getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}p2p-eur`);
        const newSplit = updatedDraft?.comment?.splitExpenses?.[0];
        expect(newSplit).toBeTruthy();
        // EUR P2P rate is 30¢ → merchant shows €0.30; transaction.currency='EUR' drives the € symbol
        expect(newSplit?.merchant).toContain('€');
        expect(newSplit?.merchant).toContain('0.30');
    });

    it('should use USD P2P mileage rate and USD currency in merchant when personalPolicyOutputCurrency is undefined', async () => {
        // Without personalPolicyOutputCurrency the code defaults to USD (no personal policy in Onyx).
        // USD P2P rate is 72.5¢/mi → merchant shows $0.73/mi.
        const transaction: Transaction = {
            transactionID: 'p2p-usd',
            amount: -100,
            currency: 'USD',
            merchant: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
            comment: {
                comment: '',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitID: 'p2p-unit',
                    customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    defaultP2PRate: 72.5,
                    quantity: 1,
                },
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };
        const draftTransaction: Transaction = {
            transactionID: 'p2p-usd',
            amount: 100,
            currency: 'USD',
            merchant: '',
            comment: {
                comment: '',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        addSplitExpenseField(transaction, draftTransaction, expenseReport, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}p2p-usd`);
        const newSplit = updatedDraft?.comment?.splitExpenses?.[0];
        expect(newSplit).toBeTruthy();
        // USD P2P rate is 72.5¢ → merchant shows $0.725/mi
        expect(newSplit?.merchant).toContain('$');
        expect(newSplit?.merchant).toContain('0.725');
    });
});

describe('evenlyDistributeSplitExpenseAmounts', () => {
    it('distributes evenly across 3 splits with remainder on the first split', async () => {
        const originalTransactionID = 'orig-last';
        const draftTransaction: Transaction = {
            transactionID: 'draft-2',
            amount: 100, // in cents = $1.00
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Test comment',
                originalTransactionID,
                splitExpenses: [
                    {transactionID: 'x', amount: 0, description: 'X', created: DateUtils.getDBTime()},
                    {transactionID: 'y', amount: 0, description: 'Y', created: DateUtils.getDBTime()},
                    {transactionID: 'z', amount: 0, description: 'Z', created: DateUtils.getDBTime()},
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: 'rep-2',
        };

        evenlyDistributeSplitExpenseAmounts(draftTransaction, undefined, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        expect(updatedDraft).toBeTruthy();
        const amounts = (updatedDraft?.comment?.splitExpenses ?? []).map((x) => x.amount);
        expect(amounts).toEqual([34, 33, 33]);
    });

    it('assigns full amount when there is only one split', async () => {
        const originalTransactionID = 'orig-single';
        const draftTransaction: Transaction = {
            transactionID: 'draft-3',
            amount: 1000, // in cents = $10.00
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Test comment',
                originalTransactionID,
                splitExpenses: [{transactionID: 'only', amount: 0, description: 'Only', created: DateUtils.getDBTime()}],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: 'rep-3',
        };

        evenlyDistributeSplitExpenseAmounts(draftTransaction, undefined, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        const amounts = (updatedDraft?.comment?.splitExpenses ?? []).map((x) => x.amount);
        expect(amounts).toEqual([1000]);
    });

    it('evenly distributes equal split with no remainder (4-way $1.00 -> 25¢ each)', async () => {
        const originalTransactionID = 'orig-equal-4';
        const draftTransaction: Transaction = {
            transactionID: 'draft-4',
            amount: 100, // in cents = $1.00
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Test comment',
                originalTransactionID,
                splitExpenses: [
                    {transactionID: '1', amount: 0, description: '1', created: DateUtils.getDBTime()},
                    {transactionID: '2', amount: 0, description: '2', created: DateUtils.getDBTime()},
                    {transactionID: '3', amount: 0, description: '3', created: DateUtils.getDBTime()},
                    {transactionID: '4', amount: 0, description: '4', created: DateUtils.getDBTime()},
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: 'rep-4',
        };

        evenlyDistributeSplitExpenseAmounts(draftTransaction, undefined, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        const amounts = (updatedDraft?.comment?.splitExpenses ?? []).map((x) => x.amount);
        expect(amounts).toEqual([25, 25, 25, 25]);
    });

    it('2-way split equal (even cents) -> 50¢ / 50¢', async () => {
        const originalTransactionID = 'orig-2-equal';
        const draftTransaction: Transaction = {
            transactionID: 'draft-5',
            amount: 100, // in cents = $1.00
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Test comment',
                originalTransactionID,
                splitExpenses: [
                    {transactionID: 'a', amount: 0, description: 'A', created: DateUtils.getDBTime()},
                    {transactionID: 'b', amount: 0, description: 'B', created: DateUtils.getDBTime()},
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: 'rep-5',
        };

        evenlyDistributeSplitExpenseAmounts(draftTransaction, undefined, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        const amounts = (updatedDraft?.comment?.splitExpenses ?? []).map((x) => x.amount);
        expect(amounts).toEqual([50, 50]);
    });

    it('2-way split with remainder (odd cents) -> 51¢ / 50¢', async () => {
        const originalTransactionID = 'orig-2-rem';
        const draftTransaction: Transaction = {
            transactionID: 'draft-6',
            amount: 101, // in cents = $1.01
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Test comment',
                originalTransactionID,
                splitExpenses: [
                    {transactionID: 'a', amount: 0, description: 'A', created: DateUtils.getDBTime()},
                    {transactionID: 'b', amount: 0, description: 'B', created: DateUtils.getDBTime()},
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: 'rep-6',
        };

        evenlyDistributeSplitExpenseAmounts(draftTransaction, undefined, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        const amounts = (updatedDraft?.comment?.splitExpenses ?? []).map((x) => x.amount);
        expect(amounts).toEqual([51, 50]);
    });

    it('3-way split of $1001 with remainder -> [$333.68, $333.66, $333.66]', async () => {
        const originalTransactionID = 'orig-1001-3-last';
        const draftTransaction: Transaction = {
            transactionID: 'draft-7',
            amount: 100100, // in cents = $1001.00
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Test comment',
                originalTransactionID,
                splitExpenses: [
                    {transactionID: 'p', amount: 0, description: 'P', created: DateUtils.getDBTime()},
                    {transactionID: 'q', amount: 0, description: 'Q', created: DateUtils.getDBTime()},
                    {transactionID: 'r', amount: 0, description: 'R', created: DateUtils.getDBTime()},
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: 'rep-7',
        };

        evenlyDistributeSplitExpenseAmounts(draftTransaction, undefined, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        const amounts = (updatedDraft?.comment?.splitExpenses ?? []).map((x) => x.amount);
        expect(amounts).toEqual([33368, 33366, 33366]);
        expect(amounts.reduce((a, b) => a + b, 0)).toBe(100100);
    });

    it('preserves negative sign and evenly distributes with remainder on the first split for a 3-way split', async () => {
        const originalTransactionID = 'orig-neg-3';
        const draftTransaction: Transaction = {
            transactionID: 'draft-neg-3',
            amount: -100, // in cents = -$1.00
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Negative amount test',
                originalTransactionID,
                splitExpenses: [
                    {transactionID: 'n1', amount: 0, description: 'N1', created: DateUtils.getDBTime()},
                    {transactionID: 'n2', amount: 0, description: 'N2', created: DateUtils.getDBTime()},
                    {transactionID: 'n3', amount: 0, description: 'N3', created: DateUtils.getDBTime()},
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: 'rep-neg-3',
        };

        evenlyDistributeSplitExpenseAmounts(draftTransaction, undefined, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        const amounts = (updatedDraft?.comment?.splitExpenses ?? []).map((x) => x.amount);
        expect(amounts).toEqual([-34, -33, -33]);
        expect(amounts.reduce((a, b) => a + b, 0)).toBe(-100);
    });

    it('preserves negative sign for 2-way odd-cent split -> [-$0.51, -$0.50]', async () => {
        const originalTransactionID = 'orig-neg-2';
        const draftTransaction: Transaction = {
            transactionID: 'draft-neg-2',
            amount: -101, // in cents = -$1.01
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Negative amount test 2-way',
                originalTransactionID,
                splitExpenses: [
                    {transactionID: 'nA', amount: 0, description: 'NA', created: DateUtils.getDBTime()},
                    {transactionID: 'nB', amount: 0, description: 'NB', created: DateUtils.getDBTime()},
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: 'rep-neg-2',
        };

        evenlyDistributeSplitExpenseAmounts(draftTransaction, undefined, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        const amounts = (updatedDraft?.comment?.splitExpenses ?? []).map((x) => x.amount);
        expect(amounts).toEqual([-51, -50]);
        expect(amounts.reduce((a, b) => a + b, 0)).toBe(-101);
    });

    it('should update distance and merchant for distance transactions when distributing amounts', async () => {
        const customUnitRateID = 'rate-dist';
        const customUnitID = 'distance-unit';
        const originalTransactionID = 'orig-dist';
        const policy: Policy = {
            ...createRandomPolicy(1),
            customUnits: {
                [customUnitID]: {
                    customUnitID,
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    enabled: true,
                    attributes: {
                        unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                    rates: {
                        [customUnitRateID]: {
                            customUnitRateID,
                            currency: CONST.CURRENCY.USD,
                            rate: 100,
                            enabled: true,
                            name: 'Default Rate',
                            subRates: [],
                        },
                    },
                },
            },
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, {
            transactionID: originalTransactionID,
            amount: -20000,
            currency: 'USD',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitID,
                    customUnitRateID,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    quantity: 200,
                },
            },
        });
        await waitForBatchedUpdates();

        const draftTransaction: Transaction = {
            transactionID: 'draft-dist',
            amount: 20000,
            currency: 'USD',
            merchant: 'Test Merchant',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                comment: 'Test comment',
                originalTransactionID,
                splitExpenses: [
                    {
                        transactionID: 'x',
                        amount: 0,
                        description: 'X',
                        created: DateUtils.getDBTime(),
                        customUnit: {
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            customUnitID,
                            customUnitRateID,
                            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                            quantity: 0,
                        },
                    },
                    {
                        transactionID: 'y',
                        amount: 0,
                        description: 'Y',
                        created: DateUtils.getDBTime(),
                        customUnit: {
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            customUnitID,
                            customUnitRateID,
                            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                            quantity: 0,
                        },
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: 'rep-dist',
        };

        const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        evenlyDistributeSplitExpenseAmounts(draftTransaction, originalTransaction, policy, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        expect(updatedDraft).toBeTruthy();
        const splitExpenses = updatedDraft?.comment?.splitExpenses ?? [];

        expect(splitExpenses.at(0)?.amount).toBe(10000);
        expect(splitExpenses.at(1)?.amount).toBe(10000);
        expect(splitExpenses.at(0)?.customUnit?.quantity).toBe(100);
        expect(splitExpenses.at(1)?.customUnit?.quantity).toBe(100);
        expect(splitExpenses.at(0)?.merchant).toBeTruthy();
        expect(splitExpenses.at(0)?.merchant).toContain('100');
        expect(splitExpenses.at(1)?.merchant).toBeTruthy();
        expect(splitExpenses.at(1)?.merchant).toContain('100');
    });

    it('keeps the amount of an expense whose rate was changed to $0 when distributing it evenly', async () => {
        // Given a $10, 10 mile expense whose $1/mi rate was changed to $0 after it was created
        const customUnitRateID = 'rate-now-zero-even';
        const customUnitID = 'distance-unit';
        const originalTransactionID = 'orig-now-zero-even';
        const policy: Policy = {
            ...createRandomPolicy(1),
            customUnits: {
                [customUnitID]: {
                    customUnitID,
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    enabled: true,
                    attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                    rates: {
                        [customUnitRateID]: {customUnitRateID, currency: CONST.CURRENCY.USD, rate: 0, enabled: true, name: 'QA Historical Rate', subRates: []},
                    },
                },
            },
        };
        const customUnit = {
            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
            customUnitID,
            customUnitRateID,
            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, {
            transactionID: originalTransactionID,
            amount: -1000,
            currency: 'USD',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
            comment: {type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT, customUnit: {...customUnit, quantity: 10}},
        });
        await waitForBatchedUpdates();

        const draftTransaction: Transaction = {
            transactionID: 'draft-now-zero-even',
            amount: 1000,
            currency: 'USD',
            merchant: '10.00 mi @ $1.00 / mi',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
            comment: {
                originalTransactionID,
                splitExpenses: [
                    {transactionID: 'x', amount: 700, created: DateUtils.getDBTime(), customUnit: {...customUnit, quantity: 7}},
                    {transactionID: 'y', amount: 300, created: DateUtils.getDBTime(), customUnit: {...customUnit, quantity: 3}},
                ],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: 'rep-now-zero-even',
        };

        // When the splits are made even
        const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        evenlyDistributeSplitExpenseAmounts(draftTransaction, originalTransaction, policy, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        // Then each split gets half of the $10 and of the distance, at the $1/mi the expense was calculated with
        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        const splitExpenses = updatedDraft?.comment?.splitExpenses ?? [];
        expect(splitExpenses.map((split) => split.amount)).toEqual([500, 500]);
        expect(splitExpenses.map((split) => split.customUnit?.quantity)).toEqual([5, 5]);
    });

    it('should distribute the splits on the rate each one is calculated with', async () => {
        // Given an expense stored in miles whose splits were switched to a rate that another workspace keeps in kilometers
        const originalTransactionID = 'even-selected-rate-original';
        const expenseCustomUnitID = 'even-selected-rate-expense-unit';
        const expenseRateID = 'even-selected-rate-expense-rate';
        const selectedCustomUnitID = 'even-selected-rate-selected-unit';
        const selectedRateID = 'even-selected-rate-selected-rate';
        const expensePolicy: Policy = {
            ...createRandomPolicy(11),
            customUnits: {
                [expenseCustomUnitID]: {
                    customUnitID: expenseCustomUnitID,
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    enabled: true,
                    attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                    rates: {
                        [expenseRateID]: {customUnitRateID: expenseRateID, currency: CONST.CURRENCY.USD, rate: 100, enabled: true, name: 'Expense Rate', subRates: []},
                    },
                },
            },
        };
        const selectedRatePolicy: Policy = {
            ...createRandomPolicy(12),
            customUnits: {
                [selectedCustomUnitID]: {
                    customUnitID: selectedCustomUnitID,
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    enabled: true,
                    attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS},
                    rates: {
                        [selectedRateID]: {customUnitRateID: selectedRateID, currency: CONST.CURRENCY.USD, rate: 50, enabled: true, name: 'Selected Rate', subRates: []},
                    },
                },
            },
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${expensePolicy.id}`, expensePolicy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${selectedRatePolicy.id}`, selectedRatePolicy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, {
            transactionID: originalTransactionID,
            amount: -20000,
            currency: 'USD',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitID: expenseCustomUnitID,
                    customUnitRateID: expenseRateID,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    quantity: 200,
                },
            },
        });
        await waitForBatchedUpdates();

        const splitCustomUnit = {
            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
            customUnitID: selectedCustomUnitID,
            customUnitRateID: selectedRateID,
            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
            quantity: 200,
        };
        const draftTransaction: Transaction = {
            transactionID: 'even-selected-rate-draft',
            amount: 20000,
            currency: 'USD',
            merchant: 'Test Merchant',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                comment: '',
                originalTransactionID,
                splitExpenses: [
                    {transactionID: 'even-selected-rate-first', amount: 15000, description: '', category: '', tags: [], created: DateUtils.getDBTime(), customUnit: splitCustomUnit},
                    {transactionID: 'even-selected-rate-second', amount: 5000, description: '', category: '', tags: [], created: DateUtils.getDBTime(), customUnit: splitCustomUnit},
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: 'even-selected-rate-report',
        };

        // When the splits are distributed evenly
        const originalTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        evenlyDistributeSplitExpenseAmounts(draftTransaction, originalTransaction, expensePolicy, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal, {
            [`${ONYXKEYS.COLLECTION.POLICY}${selectedRatePolicy.id}`]: selectedRatePolicy,
        });
        await waitForBatchedUpdates();

        // Then every split is measured with the rate it carries, on the unit it is stored with
        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        const splitExpenses = updatedDraft?.comment?.splitExpenses ?? [];
        expect(splitExpenses.at(0)?.customUnit?.quantity).toBe(200);
        expect(splitExpenses.at(0)?.customUnit?.distanceUnit).toBe(CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS);
        expect(splitExpenses.at(0)?.merchant).toContain(`200.00 ${CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS}`);
        expect(splitExpenses.at(1)?.customUnit?.quantity).toBe(200);
        expect(splitExpenses.at(1)?.customUnit?.distanceUnit).toBe(CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS);
    });
});

describe('updateSplitExpenseAmountField', () => {
    it('should update amount expense field to draft transaction', async () => {
        const originalTransactionID = '123';
        const currentTransactionID = '789';
        const draftTransaction: Transaction = {
            transactionID: '234',
            amount: 100,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Test comment',
                originalTransactionID,
                splitExpenses: [
                    {
                        transactionID: currentTransactionID,
                        amount: 50,
                        description: 'Test comment',
                        category: 'Food',
                        tags: ['lunch'],
                        created: DateUtils.getDBTime(),
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            category: 'Food',
            tag: 'lunch',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        updateSplitExpenseAmountField(draftTransaction, currentTransactionID, 20, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const updatedDraftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        expect(updatedDraftTransaction).toBeTruthy();

        const splitExpenses = updatedDraftTransaction?.comment?.splitExpenses;
        expect(splitExpenses?.[0].amount).toBe(20);
    });

    it('does not apply a direct amount edit to a split that is frozen', async () => {
        const originalTransactionID = '123-frozen';
        const currentTransactionID = '789-frozen';
        const draftTransaction: Transaction = {
            transactionID: '234-frozen',
            amount: 100,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Test comment',
                originalTransactionID,
                splitExpenses: [
                    {
                        transactionID: currentTransactionID,
                        amount: 50,
                        description: 'Test comment',
                        category: 'Food',
                        tags: ['lunch'],
                        created: DateUtils.getDBTime(),
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            category: 'Food',
            tag: 'lunch',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        updateSplitExpenseAmountField(draftTransaction, currentTransactionID, 20, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal, undefined, {
            frozenSplitTransactionIDs: new Set([currentTransactionID]),
        });
        await waitForBatchedUpdates();

        // Then no draft is written at all - the edit to the frozen split is rejected outright.
        const updatedDraftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        expect(updatedDraftTransaction).toBeFalsy();
    });

    it('restores a frozen split from its live modifiedAmount, not its stale amount, when a sibling split is edited', async () => {
        const originalTransactionID = '123-frozen-modified';
        const frozenTransactionID = '789-frozen-modified';
        const editedTransactionID = '999-frozen-modified';

        // The frozen split's own transaction was edited elsewhere (e.g. from the report view) after it froze -
        // `modifiedAmount` is the live, authoritative amount; `amount` is stale.
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${frozenTransactionID}`, {
            transactionID: frozenTransactionID,
            amount: 5000,
            modifiedAmount: 6000,
            currency: 'USD',
            reportID: '456',
        });
        await waitForBatchedUpdates();

        const draftTransaction: Transaction = {
            transactionID: '234-frozen-modified',
            amount: 100,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Test comment',
                originalTransactionID,
                splitExpenses: [
                    {
                        transactionID: frozenTransactionID,
                        amount: 5000,
                        description: 'Test comment',
                        category: 'Food',
                        tags: ['lunch'],
                        created: DateUtils.getDBTime(),
                    },
                    {
                        transactionID: editedTransactionID,
                        amount: 3000,
                        description: 'Test comment 2',
                        category: 'Food',
                        tags: ['dinner'],
                        created: DateUtils.getDBTime(),
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            category: 'Food',
            tag: 'lunch',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        // When the sibling (non-frozen) split's amount is edited, triggering redistribution.
        updateSplitExpenseAmountField(draftTransaction, editedTransactionID, 4000, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal, undefined, {
            frozenSplitTransactionIDs: new Set([frozenTransactionID]),
        });
        await waitForBatchedUpdates();

        // Then the frozen split is restored to its live `modifiedAmount`, not the stale `amount`.
        const updatedDraftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        const frozenSplitAfter = updatedDraftTransaction?.comment?.splitExpenses?.find((item) => item.transactionID === frozenTransactionID);
        expect(frozenSplitAfter?.amount).toBe(6000);
    });

    it('restores a frozen split on an expense report with the correct (positive) sign, not the report-internal negative one', async () => {
        const originalTransactionID = '123-frozen-signed';
        const frozenTransactionID = '789-frozen-signed';
        const editedTransactionID = '999-frozen-signed';

        const expenseReport: Report = {
            ...createRandomReport(1, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
        };

        // Expense reports store the transaction amount with the opposite sign of what SplitExpense uses.
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${frozenTransactionID}`, {
            transactionID: frozenTransactionID,
            amount: -6000,
            currency: 'USD',
            reportID: expenseReport.reportID,
        });
        await waitForBatchedUpdates();

        const draftTransaction: Transaction = {
            transactionID: '234-frozen-signed',
            amount: 100,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Test comment',
                originalTransactionID,
                splitExpenses: [
                    {
                        transactionID: frozenTransactionID,
                        amount: 5000,
                        description: 'Test comment',
                        category: 'Food',
                        tags: ['lunch'],
                        created: DateUtils.getDBTime(),
                    },
                    {
                        transactionID: editedTransactionID,
                        amount: 3000,
                        description: 'Test comment 2',
                        category: 'Food',
                        tags: ['dinner'],
                        created: DateUtils.getDBTime(),
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            category: 'Food',
            tag: 'lunch',
            created: DateUtils.getDBTime(),
            reportID: expenseReport.reportID,
        };

        // When the sibling (non-frozen) split's amount is edited, triggering redistribution.
        updateSplitExpenseAmountField(draftTransaction, editedTransactionID, 4000, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal, undefined, {
            frozenSplitTransactionIDs: new Set([frozenTransactionID]),
        });
        await waitForBatchedUpdates();

        // Then the frozen split is restored to the positive SplitExpense convention (6000), not the
        // expense-report-internal negative one (-6000) that would sneak a wrong-signed value into Save.
        const updatedDraftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        const frozenSplitAfter = updatedDraftTransaction?.comment?.splitExpenses?.find((item) => item.transactionID === frozenTransactionID);
        expect(frozenSplitAfter?.amount).toBe(6000);
    });

    it('restores a frozen split with the correct (positive) sign when its expense report is only in the search snapshot', async () => {
        const originalTransactionID = '123-frozen-snapshot';
        const frozenTransactionID = '789-frozen-snapshot';
        const editedTransactionID = '999-frozen-snapshot';

        // Given an expense report and the frozen split's transaction that exist only in the search snapshot (e.g. opened
        // from Spend) - neither is in Onyx, so the report type can only be resolved from the snapshot.
        const expenseReport: Report = {
            ...createRandomReport(2, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
        };
        const searchResultsData: SearchResults['data'] = {};
        searchResultsData[`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`] = expenseReport;
        searchResultsData[`${ONYXKEYS.COLLECTION.TRANSACTION}${frozenTransactionID}`] = {
            transactionID: frozenTransactionID,
            amount: -6000,
            currency: 'USD',
            reportID: expenseReport.reportID,
            created: DateUtils.getDBTime(),
            merchant: 'Test Merchant',
            comment: {},
        };

        const draftTransaction: Transaction = {
            transactionID: '234-frozen-snapshot',
            amount: 100,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Test comment',
                originalTransactionID,
                splitExpenses: [
                    {
                        transactionID: frozenTransactionID,
                        amount: 5000,
                        description: 'Test comment',
                        category: 'Food',
                        tags: ['lunch'],
                        created: DateUtils.getDBTime(),
                    },
                    {
                        transactionID: editedTransactionID,
                        amount: 3000,
                        description: 'Test comment 2',
                        category: 'Food',
                        tags: ['dinner'],
                        created: DateUtils.getDBTime(),
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            category: 'Food',
            tag: 'lunch',
            created: DateUtils.getDBTime(),
            reportID: expenseReport.reportID,
        };

        // When the sibling (non-frozen) split's amount is edited, triggering redistribution.
        updateSplitExpenseAmountField(draftTransaction, editedTransactionID, 4000, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal, undefined, {
            frozenSplitTransactionIDs: new Set([frozenTransactionID]),
            searchResultsData,
        });
        await waitForBatchedUpdates();

        // Then the report is resolved from the snapshot as an expense report, so the frozen split is restored to the
        // positive SplitExpense convention (6000) instead of the report-internal negative one (-6000).
        const updatedDraftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        const frozenSplitAfter = updatedDraftTransaction?.comment?.splitExpenses?.find((item) => item.transactionID === frozenTransactionID);
        expect(frozenSplitAfter?.amount).toBe(6000);
    });

    it('keeps the live tax amount of a frozen split instead of recomputing it from the tax rate', async () => {
        const originalTransactionID = '123-frozen-tax';
        const frozenTransactionID = '789-frozen-tax';
        const editedTransactionID = '999-frozen-tax';

        const expenseReport: Report = {
            ...createRandomReport(3, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
        };

        // Given a frozen split whose tax was edited manually to a value that doesn't match its 10% rate
        // (the rate would give 600, the live tax is 450 - stored negative like the amount on an expense report).
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${frozenTransactionID}`, {
            transactionID: frozenTransactionID,
            amount: -6000,
            taxAmount: -450,
            currency: 'USD',
            reportID: expenseReport.reportID,
        });
        await waitForBatchedUpdates();

        const draftTransaction: Transaction = {
            transactionID: '234-frozen-tax',
            amount: 100,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Test comment',
                originalTransactionID,
                splitExpenses: [
                    {
                        transactionID: frozenTransactionID,
                        amount: 6000,
                        taxValue: '10%',
                        taxAmount: 450,
                        description: 'Test comment',
                        category: 'Food',
                        tags: ['lunch'],
                        created: DateUtils.getDBTime(),
                    },
                    {
                        transactionID: editedTransactionID,
                        amount: 3000,
                        description: 'Test comment 2',
                        category: 'Food',
                        tags: ['dinner'],
                        created: DateUtils.getDBTime(),
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            category: 'Food',
            tag: 'lunch',
            created: DateUtils.getDBTime(),
            reportID: expenseReport.reportID,
        };

        // When the sibling (non-frozen) split's amount is edited, triggering redistribution.
        updateSplitExpenseAmountField(draftTransaction, editedTransactionID, 4000, undefined, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal, undefined, {
            frozenSplitTransactionIDs: new Set([frozenTransactionID]),
        });
        await waitForBatchedUpdates();

        // Then the frozen split keeps its live (manually edited) tax, so Save doesn't send a changed tax for a split
        // that isn't supposed to change.
        const updatedDraftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        const frozenSplitAfter = updatedDraftTransaction?.comment?.splitExpenses?.find((item) => item.transactionID === frozenTransactionID);
        expect(frozenSplitAfter?.amount).toBe(6000);
        expect(frozenSplitAfter?.taxAmount).toBe(450);
    });

    it('should update distance and merchant for distance transactions when amount changes', async () => {
        const customUnitRateID = 'rate-update';
        const customUnitID = 'distance-unit';
        const originalTransactionID = '123';
        const currentTransactionID = '789';
        const policy: Policy = {
            ...createRandomPolicy(1),
            customUnits: {
                [customUnitID]: {
                    customUnitID,
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    enabled: true,
                    attributes: {
                        unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                    rates: {
                        [customUnitRateID]: {
                            customUnitRateID,
                            currency: CONST.CURRENCY.USD,
                            rate: 100,
                            enabled: true,
                            name: 'Default Rate',
                            subRates: [],
                        },
                    },
                },
            },
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, {
            transactionID: originalTransactionID,
            amount: -20000,
            currency: 'USD',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitID,
                    customUnitRateID,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    quantity: 200,
                },
            },
        });
        await waitForBatchedUpdates();

        const draftTransaction: Transaction = {
            transactionID: '234',
            amount: 20000,
            currency: 'USD',
            merchant: 'Test Merchant',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                comment: 'Test comment',
                originalTransactionID,
                splitExpenses: [
                    {
                        transactionID: currentTransactionID,
                        amount: 10000,
                        description: 'Test comment',
                        category: 'Car',
                        tags: [],
                        created: DateUtils.getDBTime(),
                        customUnit: {
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            customUnitID,
                            customUnitRateID,
                            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                            quantity: 100,
                        },
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            category: 'Car',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        updateSplitExpenseAmountField(draftTransaction, currentTransactionID, 15000, policy, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        const updatedDraftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        expect(updatedDraftTransaction).toBeTruthy();

        const splitExpenses = updatedDraftTransaction?.comment?.splitExpenses;
        expect(splitExpenses?.[0].amount).toBe(15000);
        expect(splitExpenses?.[0].customUnit?.quantity).toBe(150);
        expect(splitExpenses?.[0].merchant).toBeTruthy();
        expect(splitExpenses?.[0].merchant).toContain('150');
    });

    it('keeps the split distance when the amount changes on a $0 rate', async () => {
        // Given a 100 mile split of a 200 mile distance expense on a $0 rate
        const customUnitRateID = 'rate-zero-update';
        const customUnitID = 'distance-unit';
        const originalTransactionID = 'orig-zero-rate';
        const currentTransactionID = 'split-zero-rate';
        const policy: Policy = {
            ...createRandomPolicy(1),
            customUnits: {
                [customUnitID]: {
                    customUnitID,
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    enabled: true,
                    attributes: {
                        unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                    rates: {
                        [customUnitRateID]: {
                            customUnitRateID,
                            currency: CONST.CURRENCY.USD,
                            rate: 0,
                            enabled: true,
                            name: 'Untracked',
                            subRates: [],
                        },
                    },
                },
            },
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, {
            transactionID: originalTransactionID,
            amount: 0,
            currency: 'USD',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitID,
                    customUnitRateID,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    quantity: 200,
                },
            },
        });
        await waitForBatchedUpdates();

        const draftTransaction: Transaction = {
            transactionID: '235',
            amount: 0,
            currency: 'USD',
            merchant: 'Test Merchant',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                comment: 'Test comment',
                originalTransactionID,
                splitExpenses: [
                    {
                        transactionID: currentTransactionID,
                        amount: 0,
                        description: 'Test comment',
                        category: 'Car',
                        tags: [],
                        created: DateUtils.getDBTime(),
                        customUnit: {
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            customUnitID,
                            customUnitRateID,
                            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                            quantity: 100,
                        },
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            category: 'Car',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        // When the split's amount is changed to $5
        updateSplitExpenseAmountField(draftTransaction, currentTransactionID, 500, policy, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        // Then the split keeps its 100 miles, since a $0 rate can't turn the new amount into a distance
        const updatedDraftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        const splitExpenses = updatedDraftTransaction?.comment?.splitExpenses;
        expect(splitExpenses?.[0].customUnit?.quantity).toBe(100);
        expect(Number.isFinite(splitExpenses?.[0].customUnit?.quantity)).toBe(true);

        // When a second split is added and the splits are made even
        const draftWithTwoSplits: Transaction = {
            ...draftTransaction,
            comment: {
                ...draftTransaction.comment,
                splitExpenses: [
                    ...(draftTransaction.comment?.splitExpenses ?? []),
                    {
                        transactionID: 'split-zero-rate-2',
                        amount: 0,
                        created: DateUtils.getDBTime(),
                        customUnit: {
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            customUnitID,
                            customUnitRateID,
                            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                            quantity: 30,
                        },
                    },
                ],
            },
        };
        const originalZeroRateTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`);
        evenlyDistributeSplitExpenseAmounts(draftWithTwoSplits, originalZeroRateTransaction, policy, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        // Then every split stays $0 and the distance is spread evenly instead, since a $0 expense has no amount to divide
        const evenDraftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        const evenSplits = evenDraftTransaction?.comment?.splitExpenses;
        expect(evenSplits?.map((split) => split.amount)).toEqual([0, 0]);
        expect(evenSplits?.map((split) => split.customUnit?.quantity)).toEqual([100, 100]);
    });

    it('should keep the unit the expense is stored with when the workspace distance unit changed', async () => {
        // Given a distance split created in miles, whose workspace unit was later switched to kilometers
        const customUnitRateID = 'rate-unit-change';
        const customUnitID = 'distance-unit';
        const originalTransactionID = '321';
        const currentTransactionID = '987';
        const policy: Policy = {
            ...createRandomPolicy(2),
            customUnits: {
                [customUnitID]: {
                    customUnitID,
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    enabled: true,
                    attributes: {
                        unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
                    },
                    rates: {
                        [customUnitRateID]: {
                            customUnitRateID,
                            currency: CONST.CURRENCY.USD,
                            rate: 100,
                            enabled: true,
                            name: 'Default Rate',
                            subRates: [],
                        },
                    },
                },
            },
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, {
            transactionID: originalTransactionID,
            amount: -20000,
            currency: 'USD',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitID,
                    customUnitRateID,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    quantity: 200,
                },
            },
        });
        await waitForBatchedUpdates();

        const draftTransaction: Transaction = {
            transactionID: '654',
            amount: 20000,
            currency: 'USD',
            merchant: 'Test Merchant',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                comment: 'Test comment',
                originalTransactionID,
                splitExpenses: [
                    {
                        transactionID: currentTransactionID,
                        amount: 10000,
                        description: 'Test comment',
                        category: 'Car',
                        tags: [],
                        created: DateUtils.getDBTime(),
                        customUnit: {
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            customUnitID,
                            customUnitRateID,
                            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                            quantity: 100,
                        },
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            category: 'Car',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        // When the amount of the split is edited
        updateSplitExpenseAmountField(draftTransaction, currentTransactionID, 15000, policy, false, undefined, getCurrencySymbolLocal, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        // Then the split stays on the unit the expense is stored with, and the distance it stores is expressed in that
        // same unit, so the merchant and the Distance field agree
        const updatedDraftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        const splitExpenses = updatedDraftTransaction?.comment?.splitExpenses;
        expect(splitExpenses?.[0].customUnit?.distanceUnit).toBe(CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES);
        expect(splitExpenses?.[0].customUnit?.quantity).toBe(150);
        expect(splitExpenses?.[0].merchant).toContain(`150.00 ${CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES}`);
        expect(splitExpenses?.[0].merchant).not.toContain(CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS);
    });
});

describe('initSplitExpenseItemData', () => {
    it('should create split expense item data from transaction', () => {
        const transaction: Transaction = {
            transactionID: '123',
            amount: -100,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Test comment',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            category: 'Food',
            tag: 'lunch',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        const transactionReport: Report = {
            reportID: '456',
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };

        const splitExpense = initSplitExpenseItemData(transaction, transactionReport, {getCurrencyDecimals: () => 2});

        expect(splitExpense.transactionID).toBe('123');
        expect(splitExpense.amount).toBe(100);
        expect(splitExpense.description).toBe('Test comment');
        expect(splitExpense.category).toBe('Food');
        expect(splitExpense.tags).toEqual(['lunch']);
        expect(splitExpense.merchant).toBe('Test Merchant');
        expect(splitExpense.reportID).toBe('456');
    });

    it('should use provided parameters without inheriting commuter exclusion data', () => {
        const transaction: Transaction = {
            transactionID: '123',
            amount: -100,
            currency: 'USD',
            merchant: 'Original Merchant',
            comment: {
                comment: 'Original comment',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            category: 'Food',
            tag: 'lunch',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        const customUnit: TransactionCustomUnit = {
            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
            customUnitID: 'distance-unit',
            customUnitRateID: 'rate-123',
            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
            quantity: 50,
            commuterExclusion: 2,
            reimbursableDistance: 48,
            commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
        };

        const transactionReport: Report = {
            reportID: '456',
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };

        const splitExpense = initSplitExpenseItemData(transaction, transactionReport, {
            amount: 200,
            transactionID: '999',
            reportID: '888',
            created: '2024-01-01',
            merchant: 'Custom Merchant',
            customUnit,
            getCurrencyDecimals: () => 2,
        });

        expect(splitExpense.transactionID).toBe('999');
        expect(splitExpense.amount).toBe(200);
        expect(splitExpense.reportID).toBe('888');
        expect(splitExpense.created).toBe('2024-01-01');
        expect(splitExpense.merchant).toBe('Custom Merchant');
        expect(splitExpense.customUnit).toEqual({
            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
            customUnitID: 'distance-unit',
            customUnitRateID: 'rate-123',
            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
            quantity: 50,
        });
    });

    it('should handle transaction with waypoints and odometer readings', () => {
        const transaction: Transaction = {
            transactionID: '123',
            amount: -100,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Test comment',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                waypoints: {
                    waypoint0: {lat: 0, lng: 0, name: 'Start'},
                    waypoint1: {lat: 1, lng: 1, name: 'End'},
                },
                odometerStart: 1000,
                odometerEnd: 1200,
            },
            category: 'Food',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        const transactionReport: Report = {
            reportID: '456',
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };

        const splitExpense = initSplitExpenseItemData(transaction, transactionReport, {getCurrencyDecimals: () => 2});

        expect(splitExpense.waypoints).toEqual(transaction.comment?.waypoints);
        expect(splitExpense.odometerStart).toBe(1000);
        expect(splitExpense.odometerEnd).toBe(1200);
    });
});

describe('initDraftSplitExpenseDataForEdit', () => {
    it('should create draft transaction for editing split expense', async () => {
        const originalTransactionID = 'orig-123';
        const splitExpenseTransactionID = 'split-456';
        const reportID = 'report-789';

        const originalTransaction: Transaction = {
            transactionID: originalTransactionID,
            amount: -20000,
            currency: 'USD',
            merchant: 'Original Merchant',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
            comment: {
                comment: 'Original comment',
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitID: 'distance-unit',
                    customUnitRateID: 'rate-123',
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    quantity: 200,
                },
            },
            category: 'Car',
            created: DateUtils.getDBTime(),
            reportID,
        };

        const draftTransaction: Transaction = {
            transactionID: 'draft-123',
            amount: 20000,
            currency: 'USD',
            merchant: 'Draft Merchant',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                comment: 'Draft comment',
                originalTransactionID,
                splitExpenses: [
                    {
                        transactionID: splitExpenseTransactionID,
                        amount: 10000,
                        description: 'Split expense',
                        category: 'Car',
                        tags: ['tag1'],
                        created: DateUtils.getDBTime(),
                        customUnit: {
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            customUnitID: 'distance-unit',
                            customUnitRateID: 'rate-123',
                            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                            quantity: 100,
                        },
                        waypoints: {
                            waypoint0: {lat: 0, lng: 0, name: 'Start'},
                        },
                        odometerStart: 1000,
                        odometerEnd: 1100,
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            participants: [{accountID: 1}],
            created: DateUtils.getDBTime(),
            reportID,
        };

        initDraftSplitExpenseDataForEdit(draftTransaction, originalTransaction, splitExpenseTransactionID, reportID);
        await waitForBatchedUpdates();

        const editDraftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`);
        expect(editDraftTransaction).toBeTruthy();
        expect(editDraftTransaction?.amount).toBe(10000);
        expect(editDraftTransaction?.currency).toBe('USD');
        expect(editDraftTransaction?.comment?.comment).toBe('Split expense');
        expect(editDraftTransaction?.category).toBe('Car');
        expect(editDraftTransaction?.tag).toBe('tag1');
        expect(editDraftTransaction?.comment?.customUnit?.quantity).toBe(100);
        expect(editDraftTransaction?.comment?.waypoints).toEqual({
            waypoint0: {lat: 0, lng: 0, name: 'Start'},
        });
        expect(editDraftTransaction?.comment?.odometerStart).toBe(1000);
        expect(editDraftTransaction?.comment?.odometerEnd).toBe(1100);
    });

    it('should not create draft if draftTransaction or splitExpenseTransactionID is missing', async () => {
        initDraftSplitExpenseDataForEdit(undefined, undefined, 'split-456', 'report-789');
        await waitForBatchedUpdates();

        const editDraftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`);
        expect(editDraftTransaction).toBeFalsy();
    });

    it('should take the currency from the original transaction it is given, even when that transaction is not stored in Onyx', async () => {
        // Given an original transaction in EUR that only the caller has, so the edit draft can only read it from the parameter
        const originalTransactionID = 'orig-not-stored';
        const splitExpenseTransactionID = 'split-not-stored';
        const reportID = 'report-not-stored';
        const originalTransaction: Transaction = {
            transactionID: originalTransactionID,
            amount: -20000,
            currency: 'EUR',
            merchant: 'Original Merchant',
            comment: {comment: 'Original comment'},
            created: DateUtils.getDBTime(),
            reportID,
        };
        const draftTransaction: Transaction = {
            transactionID: 'draft-not-stored',
            amount: 20000,
            currency: 'EUR',
            merchant: 'Draft Merchant',
            comment: {
                originalTransactionID,
                splitExpenses: [{transactionID: splitExpenseTransactionID, amount: 10000, created: DateUtils.getDBTime()}],
            },
            created: DateUtils.getDBTime(),
            reportID,
        };

        // When a split is opened for editing
        initDraftSplitExpenseDataForEdit(draftTransaction, originalTransaction, splitExpenseTransactionID, reportID);
        await waitForBatchedUpdates();

        // Then the edit draft uses the passed-in original transaction's currency instead of falling back to USD
        const editDraftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`);
        expect(editDraftTransaction?.currency).toBe('EUR');
    });
});

describe('resetSplitExpensesByDateRange', () => {
    it('should reset split expenses and create new ones based on date range', async () => {
        const transactionID = 'trans-123';
        const startDate = '2024-01-01';
        const endDate = '2024-01-03';

        const transaction: Transaction = {
            transactionID,
            amount: -30000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Test comment',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            category: 'Food',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        const transactionReport: Report = {
            reportID: '456',
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };

        const draftTransactionInput: Transaction = {
            ...transaction,
            comment: {...transaction.comment, originalTransactionID: transactionID},
        };

        resetSplitExpensesByDateRange({
            transaction,
            draftTransaction: draftTransactionInput,
            transactionReport,
            startDate,
            endDate,
            policy: undefined,
            isSelfDMSplit: false,
            personalPolicyOutputCurrency: undefined,
            getCurrencySymbol: getCurrencySymbolLocal,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
        });
        await waitForBatchedUpdates();

        const draftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`);
        expect(draftTransaction).toBeTruthy();

        const splitExpenses = draftTransaction?.comment?.splitExpenses;
        expect(splitExpenses).toHaveLength(3);
        expect(splitExpenses?.[0].amount).toBe(10000);
        expect(splitExpenses?.[1].amount).toBe(10000);
        expect(splitExpenses?.[2].amount).toBe(10000);
        expect(splitExpenses?.[0].created).toBe('2024-01-01');
        expect(splitExpenses?.[1].created).toBe('2024-01-02');
        expect(splitExpenses?.[2].created).toBe('2024-01-03');

        expect(draftTransaction?.comment?.splitsStartDate).toBe(startDate);
        expect(draftTransaction?.comment?.splitsEndDate).toBe(endDate);
    });

    it('should handle distance transactions with customUnit and merchant', async () => {
        const customUnitRateID = 'rate-date';
        const customUnitID = 'distance-unit';
        const transactionID = 'trans-date';
        const startDate = '2024-01-01';
        const endDate = '2024-01-02';

        const policy: Policy = {
            ...createRandomPolicy(1),
            customUnits: {
                [customUnitID]: {
                    customUnitID,
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    enabled: true,
                    attributes: {
                        unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                    rates: {
                        [customUnitRateID]: {
                            customUnitRateID,
                            currency: CONST.CURRENCY.USD,
                            rate: 100,
                            enabled: true,
                            name: 'Default Rate',
                            subRates: [],
                        },
                    },
                },
            },
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        await waitForBatchedUpdates();

        const transaction: Transaction = {
            transactionID,
            amount: -20000,
            currency: 'USD',
            merchant: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                comment: 'Distance expense',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitID,
                    customUnitRateID,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    quantity: 200,
                },
            },
            category: 'Car',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        const transactionReport: Report = {
            reportID: '456',
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };

        const draftTransactionInput: Transaction = {
            ...transaction,
            comment: {...transaction.comment, originalTransactionID: transactionID},
        };

        resetSplitExpensesByDateRange({
            transaction,
            draftTransaction: draftTransactionInput,
            transactionReport,
            startDate,
            endDate,
            policy,
            isSelfDMSplit: false,
            personalPolicyOutputCurrency: undefined,
            getCurrencySymbol: getCurrencySymbolLocal,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
        });
        await waitForBatchedUpdates();

        const draftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`);
        expect(draftTransaction).toBeTruthy();

        const splitExpenses = draftTransaction?.comment?.splitExpenses;
        expect(splitExpenses).toHaveLength(2);
        expect(splitExpenses?.[0].amount).toBe(10000);
        expect(splitExpenses?.[1].amount).toBe(10000);
        expect(splitExpenses?.[0].customUnit?.quantity).toBe(100);
        expect(splitExpenses?.[1].customUnit?.quantity).toBe(100);
        expect(splitExpenses?.[0].merchant).toBeTruthy();
        expect(splitExpenses?.[0].merchant).toContain('100');
        expect(splitExpenses?.[1].merchant).toBeTruthy();
        expect(splitExpenses?.[1].merchant).toContain('100');
    });

    it('should produce dates matching the input range without timezone-induced shifts', async () => {
        const transactionID = 'trans-tz';
        const startDate = '2024-01-16';
        const endDate = '2024-01-18';

        const transaction: Transaction = {
            transactionID,
            amount: -20000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: '',
                splitExpenses: [],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            category: 'Food',
            created: DateUtils.getDBTime(),
            reportID: '789',
        };

        const transactionReport: Report = {
            reportID: '789',
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };

        const draftTransactionInput: Transaction = {
            ...transaction,
            comment: {...transaction.comment, originalTransactionID: transactionID},
        };

        resetSplitExpensesByDateRange({
            transaction,
            draftTransaction: draftTransactionInput,
            transactionReport,
            startDate,
            endDate,
            policy: undefined,
            isSelfDMSplit: false,
            personalPolicyOutputCurrency: undefined,
            getCurrencySymbol: getCurrencySymbolLocal,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
        });
        await waitForBatchedUpdates();

        const draftTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`);
        const splitExpenses = draftTransaction?.comment?.splitExpenses;
        expect(splitExpenses).toHaveLength(3);
        expect(splitExpenses?.[0].created).toBe('2024-01-16');
        expect(splitExpenses?.[1].created).toBe('2024-01-17');
        expect(splitExpenses?.[2].created).toBe('2024-01-18');
    });

    it('should not reset if transaction, startDate, or endDate is missing', async () => {
        resetSplitExpensesByDateRange({
            transaction: undefined,
            draftTransaction: undefined,
            transactionReport: undefined,
            startDate: '2024-01-01',
            endDate: '2024-01-03',
            policy: undefined,
            isSelfDMSplit: false,
            personalPolicyOutputCurrency: undefined,
            getCurrencySymbol: getCurrencySymbolLocal,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
        });
        await waitForBatchedUpdates();
    });
});

describe('removeSplitExpenseField', () => {
    it('should remove split expense field from draft transaction', async () => {
        const originalTransactionID = 'orig-remove';
        const splitExpenseTransactionID = 'split-to-remove';

        const draftTransaction: Transaction = {
            transactionID: 'draft-remove',
            amount: 30000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {
                comment: 'Test comment',
                originalTransactionID,
                splitExpenses: [
                    {
                        transactionID: 'split-keep-1',
                        amount: 10000,
                        description: 'Keep 1',
                        created: DateUtils.getDBTime(),
                    },
                    {
                        transactionID: splitExpenseTransactionID,
                        amount: 10000,
                        description: 'To Remove',
                        created: DateUtils.getDBTime(),
                    },
                    {
                        transactionID: 'split-keep-2',
                        amount: 10000,
                        description: 'Keep 2',
                        created: DateUtils.getDBTime(),
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: 'rep-remove',
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`, draftTransaction);
        await waitForBatchedUpdates();

        removeSplitExpenseField(
            draftTransaction,
            await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${draftTransaction?.comment?.originalTransactionID}`),
            splitExpenseTransactionID,
            getCurrencyDecimalsLocal,
        );
        await waitForBatchedUpdates();

        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        expect(updatedDraft).toBeTruthy();

        const splitExpenses = updatedDraft?.comment?.splitExpenses;
        expect(splitExpenses).toHaveLength(2);
        expect(splitExpenses?.find((s) => s.transactionID === splitExpenseTransactionID)).toBeUndefined();
        expect(splitExpenses?.find((s) => s.transactionID === 'split-keep-1')).toBeTruthy();
        expect(splitExpenses?.find((s) => s.transactionID === 'split-keep-2')).toBeTruthy();
        expect(updatedDraft?.comment?.splitsStartDate).toBeFalsy();
        expect(updatedDraft?.comment?.splitsEndDate).toBeFalsy();
    });

    it('should keep the remaining amounts when the original transaction it is given is a distance expense, even when that transaction is not stored in Onyx', async () => {
        // Given uneven splits of a distance expense that only the caller has, so the distance check can only read it from the parameter
        const originalTransactionID = 'orig-distance-not-stored';
        const splitExpenseTransactionID = 'split-distance-to-remove';
        const originalTransaction: Transaction = {
            transactionID: originalTransactionID,
            amount: -30000,
            currency: 'USD',
            merchant: 'Distance Merchant',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
            comment: {},
            created: DateUtils.getDBTime(),
            reportID: 'rep-distance',
        };
        const draftTransaction: Transaction = {
            transactionID: 'draft-distance',
            amount: 30000,
            currency: 'USD',
            merchant: 'Distance Merchant',
            comment: {
                originalTransactionID,
                splitExpenses: [
                    {transactionID: 'split-distance-keep-1', amount: 5000, created: DateUtils.getDBTime()},
                    {transactionID: splitExpenseTransactionID, amount: 10000, created: DateUtils.getDBTime()},
                    {transactionID: 'split-distance-keep-2', amount: 15000, created: DateUtils.getDBTime()},
                ],
            },
            created: DateUtils.getDBTime(),
            reportID: 'rep-distance',
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`, draftTransaction);
        await waitForBatchedUpdates();

        // When a split is removed
        removeSplitExpenseField(draftTransaction, originalTransaction, splitExpenseTransactionID, getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();

        // Then the other splits keep their amounts instead of being evened out, because distance splits are not redistributed
        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        expect(updatedDraft?.comment?.splitExpenses?.map((split) => split.amount)).toEqual([5000, 15000]);
    });

    it('should not remove if draftTransaction or splitExpenseTransactionID is missing', async () => {
        removeSplitExpenseField(undefined, undefined, 'split-123', getCurrencyDecimalsLocal);
        await waitForBatchedUpdates();
    });
});

describe('updateSplitExpenseField', () => {
    it('should update split expense field with new transaction details', async () => {
        const originalTransactionID = 'orig-update';
        const splitExpenseTransactionID = 'split-update';

        const originalTransaction: Transaction = {
            transactionID: originalTransactionID,
            amount: -20000,
            currency: 'USD',
            merchant: 'Original Merchant',
            comment: {
                comment: 'Original comment',
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            category: 'Food',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, originalTransaction);
        await waitForBatchedUpdates();

        const originalTransactionDraft: Transaction = {
            transactionID: 'draft-orig',
            amount: 20000,
            currency: 'USD',
            merchant: 'Draft Merchant',
            comment: {
                comment: 'Draft comment',
                originalTransactionID,
                splitExpenses: [
                    {
                        transactionID: splitExpenseTransactionID,
                        amount: 10000,
                        description: 'Original description',
                        category: 'Food',
                        tags: ['tag1'],
                        created: '2024-01-01',
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`, originalTransactionDraft);
        await waitForBatchedUpdates();

        const splitExpenseDraftTransaction: Transaction = {
            transactionID: 'draft-split',
            amount: 15000,
            currency: 'USD',
            merchant: 'Updated Merchant',
            comment: {
                comment: 'Updated description',
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                originalTransactionID,
                waypoints: {
                    waypoint0: {lat: 0, lng: 0, name: 'Start'},
                },
                odometerStart: 1000,
                odometerEnd: 1100,
            },
            category: 'Car',
            tag: 'tag2',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        updateSplitExpenseField(splitExpenseDraftTransaction, originalTransactionDraft, splitExpenseTransactionID, originalTransaction, undefined, false, undefined, getCurrencySymbolLocal);
        await waitForBatchedUpdates();

        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        expect(updatedDraft).toBeTruthy();

        const splitExpenses = updatedDraft?.comment?.splitExpenses;
        const updatedSplit = splitExpenses?.find((s) => s.transactionID === splitExpenseTransactionID);
        expect(updatedSplit).toBeTruthy();
        expect(updatedSplit?.amount).toBe(15000);
        expect(updatedSplit?.description).toBe('Updated description');
        expect(updatedSplit?.category).toBe('Car');
        expect(updatedSplit?.tags).toEqual(['tag2']);
        expect(updatedSplit?.waypoints).toEqual({
            waypoint0: {lat: 0, lng: 0, name: 'Start'},
        });
        expect(updatedSplit?.odometerStart).toBe(1000);
        expect(updatedSplit?.odometerEnd).toBe(1100);
    });

    it('does not apply a field edit to a split that is frozen', async () => {
        const originalTransactionID = 'orig-update-frozen';
        const splitExpenseTransactionID = 'split-update-frozen';

        const originalTransaction: Transaction = {
            transactionID: originalTransactionID,
            amount: -20000,
            currency: 'USD',
            merchant: 'Original Merchant',
            comment: {
                comment: 'Original comment',
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            category: 'Food',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, originalTransaction);
        await waitForBatchedUpdates();

        const originalTransactionDraft: Transaction = {
            transactionID: 'draft-orig-frozen',
            amount: 20000,
            currency: 'USD',
            merchant: 'Draft Merchant',
            comment: {
                comment: 'Draft comment',
                originalTransactionID,
                splitExpenses: [
                    {
                        transactionID: splitExpenseTransactionID,
                        amount: 10000,
                        description: 'Original description',
                        category: 'Food',
                        tags: ['tag1'],
                        created: '2024-01-01',
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`, originalTransactionDraft);
        await waitForBatchedUpdates();

        const splitExpenseDraftTransaction: Transaction = {
            transactionID: 'draft-split-frozen',
            amount: 15000,
            currency: 'USD',
            merchant: 'Updated Merchant',
            comment: {
                comment: 'Updated description',
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                originalTransactionID,
            },
            category: 'Car',
            tag: 'tag2',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        // When saving the per-split edit page for a split that has since become frozen.
        updateSplitExpenseField(
            splitExpenseDraftTransaction,
            originalTransactionDraft,
            splitExpenseTransactionID,
            originalTransaction,
            undefined,
            false,
            undefined,
            getCurrencySymbolLocal,
            undefined,
            {
                frozenSplitTransactionIDs: new Set([splitExpenseTransactionID]),
            },
        );
        await waitForBatchedUpdates();

        // Then the split is left exactly as it was - the dirty edit never lands in the shared draft.
        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        const updatedSplit = updatedDraft?.comment?.splitExpenses?.find((s) => s.transactionID === splitExpenseTransactionID);
        expect(updatedSplit?.amount).toBe(10000);
        expect(updatedSplit?.description).toBe('Original description');
        expect(updatedSplit?.category).toBe('Food');
        expect(updatedSplit?.tags).toEqual(['tag1']);
    });

    it('should recalculate amount for distance transactions when distance changes', async () => {
        const customUnitRateID = 'rate-update-field';
        const customUnitID = 'distance-unit';
        const originalTransactionID = 'orig-dist-update';
        const splitExpenseTransactionID = 'split-dist-update';

        const policy: Policy = {
            ...createRandomPolicy(1),
            customUnits: {
                [customUnitID]: {
                    customUnitID,
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    enabled: true,
                    attributes: {
                        unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                    rates: {
                        [customUnitRateID]: {
                            customUnitRateID,
                            currency: CONST.CURRENCY.USD,
                            rate: 100,
                            enabled: true,
                            name: 'Default Rate',
                            subRates: [],
                        },
                    },
                },
            },
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        await waitForBatchedUpdates();

        const originalTransaction: Transaction = {
            transactionID: originalTransactionID,
            amount: -20000,
            currency: 'USD',
            merchant: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                comment: 'Distance expense',
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitID,
                    customUnitRateID,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    quantity: 200,
                },
            },
            category: 'Car',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, originalTransaction);
        await waitForBatchedUpdates();

        const originalTransactionDraft: Transaction = {
            transactionID: 'draft-orig-dist',
            amount: 20000,
            currency: 'USD',
            merchant: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                comment: 'Draft comment',
                originalTransactionID,
                splitExpenses: [
                    {
                        transactionID: splitExpenseTransactionID,
                        amount: 10000,
                        description: 'Original',
                        category: 'Car',
                        tags: [],
                        created: DateUtils.getDBTime(),
                        customUnit: {
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            customUnitID,
                            customUnitRateID,
                            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                            quantity: 100,
                        },
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`, originalTransactionDraft);
        await waitForBatchedUpdates();

        const splitExpenseDraftTransaction: Transaction = {
            transactionID: 'draft-split-dist',
            amount: 0,
            currency: 'USD',
            merchant: '',
            comment: {
                comment: 'Updated description',
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                originalTransactionID,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitID,
                    customUnitRateID,
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    quantity: 150,
                },
            },
            category: 'Car',
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        updateSplitExpenseField(splitExpenseDraftTransaction, originalTransactionDraft, splitExpenseTransactionID, originalTransaction, policy, false, undefined, getCurrencySymbolLocal);
        await waitForBatchedUpdates();

        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        expect(updatedDraft).toBeTruthy();

        const splitExpenses = updatedDraft?.comment?.splitExpenses;
        const updatedSplit = splitExpenses?.find((s) => s.transactionID === splitExpenseTransactionID);
        expect(updatedSplit).toBeTruthy();
        expect(updatedSplit?.amount).toBe(15000);
        expect(updatedSplit?.customUnit?.quantity).toBe(150);
        expect(updatedSplit?.merchant).toBeTruthy();
        expect(updatedSplit?.merchant).toContain('150');
    });

    it('should keep a manual distance override instead of the selected route distance', async () => {
        const customUnitRateID = 'rate-manual-override';
        const customUnitID = 'distance-unit';
        const originalTransactionID = 'orig-dist-manual-override';
        const splitExpenseTransactionID = 'split-dist-manual-override';
        // 200 miles of route, while the user typed 150 miles on the Manual tab
        const routeDistanceInMeters = 321868.8;

        const policy: Policy = {
            ...createRandomPolicy(1),
            customUnits: {
                [customUnitID]: {
                    customUnitID,
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    enabled: true,
                    attributes: {
                        unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                    rates: {
                        [customUnitRateID]: {
                            customUnitRateID,
                            currency: CONST.CURRENCY.USD,
                            rate: 100,
                            enabled: true,
                            name: 'Default Rate',
                            subRates: [],
                        },
                    },
                },
            },
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        await waitForBatchedUpdates();

        const customUnit = {
            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
            customUnitID,
            customUnitRateID,
            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
        };

        const originalTransaction: Transaction = {
            transactionID: originalTransactionID,
            amount: -20000,
            currency: 'USD',
            merchant: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {...customUnit, quantity: 200},
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, originalTransaction);
        await waitForBatchedUpdates();

        const originalTransactionDraft: Transaction = {
            transactionID: 'draft-orig-dist-manual-override',
            amount: 20000,
            currency: 'USD',
            merchant: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                originalTransactionID,
                splitExpenses: [
                    {
                        transactionID: splitExpenseTransactionID,
                        amount: 20000,
                        description: 'Original',
                        created: DateUtils.getDBTime(),
                        customUnit: {...customUnit, quantity: 200},
                        routes: {route0: {distance: routeDistanceInMeters, geometry: {coordinates: []}}},
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`, originalTransactionDraft);
        await waitForBatchedUpdates();

        // A manual distance edit writes the typed quantity but leaves the routes populated
        const splitExpenseDraftTransaction: Transaction = {
            transactionID: 'draft-split-dist-manual-override',
            amount: 15000,
            currency: 'USD',
            merchant: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                comment: 'Updated description',
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                originalTransactionID,
                customUnit: {...customUnit, quantity: 150},
            },
            routes: {route0: {distance: routeDistanceInMeters, geometry: {coordinates: []}}},
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        updateSplitExpenseField(splitExpenseDraftTransaction, originalTransactionDraft, splitExpenseTransactionID, originalTransaction, policy, false, undefined, getCurrencySymbolLocal);
        await waitForBatchedUpdates();

        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        const updatedSplit = updatedDraft?.comment?.splitExpenses?.find((s) => s.transactionID === splitExpenseTransactionID);
        expect(updatedSplit?.customUnit?.quantity).toBe(150);
        expect(updatedSplit?.amount).toBe(15000);
        expect(updatedSplit?.merchant).toContain('150');
    });

    it('should use the selected route distance when there is no manual override', async () => {
        const customUnitRateID = 'rate-selected-route';
        const customUnitID = 'distance-unit';
        const originalTransactionID = 'orig-dist-selected-route';
        const splitExpenseTransactionID = 'split-dist-selected-route';
        const primaryRouteDistanceInMeters = 160934.4; // 100 miles
        const alternateRouteDistanceInMeters = 321868.8; // 200 miles

        const policy: Policy = {
            ...createRandomPolicy(1),
            customUnits: {
                [customUnitID]: {
                    customUnitID,
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    enabled: true,
                    attributes: {
                        unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                    rates: {
                        [customUnitRateID]: {
                            customUnitRateID,
                            currency: CONST.CURRENCY.USD,
                            rate: 100,
                            enabled: true,
                            name: 'Default Rate',
                            subRates: [],
                        },
                    },
                },
            },
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        await waitForBatchedUpdates();

        const customUnit = {
            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
            customUnitID,
            customUnitRateID,
            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
        };

        const originalTransaction: Transaction = {
            transactionID: originalTransactionID,
            amount: -10000,
            currency: 'USD',
            merchant: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {...customUnit, quantity: 100},
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, originalTransaction);
        await waitForBatchedUpdates();

        const originalTransactionDraft: Transaction = {
            transactionID: 'draft-orig-dist-selected-route',
            amount: 10000,
            currency: 'USD',
            merchant: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                originalTransactionID,
                splitExpenses: [
                    {
                        transactionID: splitExpenseTransactionID,
                        amount: 10000,
                        description: 'Original',
                        created: DateUtils.getDBTime(),
                        customUnit: {...customUnit, quantity: 100},
                        routes: {
                            route0: {distance: primaryRouteDistanceInMeters, geometry: {coordinates: []}},
                            route1: {distance: alternateRouteDistanceInMeters, geometry: {coordinates: []}},
                        },
                    },
                ],
                attendees: [],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`, originalTransactionDraft);
        await waitForBatchedUpdates();

        // A waypoint edit clears the quantity, then the routes come back and the user picks the alternate one,
        // so that route's distance is what the split has to store
        const splitExpenseDraftTransaction: Transaction = {
            transactionID: 'draft-split-dist-selected-route',
            amount: 10000,
            currency: 'USD',
            merchant: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                originalTransactionID,
                customUnit,
                selectedRouteKey: 'route1',
            },
            routes: {route0: {distance: primaryRouteDistanceInMeters, geometry: {coordinates: []}}, route1: {distance: alternateRouteDistanceInMeters, geometry: {coordinates: []}}},
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        updateSplitExpenseField(splitExpenseDraftTransaction, originalTransactionDraft, splitExpenseTransactionID, originalTransaction, policy, false, undefined, getCurrencySymbolLocal);
        await waitForBatchedUpdates();

        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        const updatedSplit = updatedDraft?.comment?.splitExpenses?.find((s) => s.transactionID === splitExpenseTransactionID);
        expect(updatedSplit?.customUnit?.quantity).toBeCloseTo(200, 2);
        expect(updatedSplit?.amount).toBe(20000);
        expect(updatedSplit?.merchant).toContain('200');
    });

    it('should reset date range if created date is modified', async () => {
        const originalTransactionID = 'orig-date-reset';
        const splitExpenseTransactionID = 'split-date-reset';

        const originalTransaction: Transaction = {
            transactionID: originalTransactionID,
            amount: -20000,
            currency: 'USD',
            merchant: '',
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, originalTransaction);
        await waitForBatchedUpdates();

        const originalTransactionDraft: Transaction = {
            transactionID: 'draft-date',
            amount: 20000,
            currency: 'USD',
            merchant: '',
            comment: {
                originalTransactionID,
                splitsStartDate: '2024-01-01',
                splitsEndDate: '2024-01-03',
                splitExpenses: [
                    {
                        transactionID: splitExpenseTransactionID,
                        amount: 10000,
                        description: 'Test',
                        created: '2024-01-01',
                    },
                ],
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            },
            created: DateUtils.getDBTime(),
            reportID: '456',
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`, originalTransactionDraft);
        await waitForBatchedUpdates();

        const splitExpenseDraftTransaction: Transaction = {
            transactionID: 'draft-split-date',
            amount: 10000,
            currency: 'USD',
            merchant: '',
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                originalTransactionID,
            },
            created: '2024-01-05',
            reportID: '456',
        };

        updateSplitExpenseField(splitExpenseDraftTransaction, originalTransactionDraft, splitExpenseTransactionID, originalTransaction, undefined, false, undefined, getCurrencySymbolLocal);
        await waitForBatchedUpdates();

        const updatedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`);
        expect(updatedDraft).toBeTruthy();
        expect(updatedDraft?.comment?.splitsStartDate).toBeFalsy();
        expect(updatedDraft?.comment?.splitsEndDate).toBeFalsy();
    });
});

describe('planDistanceRequest and commitDistanceRequest', () => {
    const distanceMockPersonalDetails: PersonalDetailsList = {
        [RORY_ACCOUNT_ID]: {
            accountID: RORY_ACCOUNT_ID,
            login: RORY_EMAIL,
            displayName: 'Rory',
        },
        [CARLOS_ACCOUNT_ID]: {
            accountID: CARLOS_ACCOUNT_ID,
            login: CARLOS_EMAIL,
            displayName: 'Carlos',
        },
    };
    const distanceMockPersonalDetailsByLogins = buildPersonalDetailsByLogin(distanceMockPersonalDetails);

    function getDefaultDistanceRequestParams(
        report: Report | undefined,
        transactionOverrides: Partial<CreateDistanceRequestInformation['transactionParams']> = {},
        recentWaypoints: Awaited<ReturnType<typeof getOnyxValue<typeof ONYXKEYS.NVP_RECENT_WAYPOINTS>>> = [],
    ): CreateDistanceRequestInformation {
        return {
            existingTransactionDraft: undefined,
            policyDraft: undefined,
            personalDetailsByLogins: distanceMockPersonalDetailsByLogins,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            report,
            participants: [{accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL}],
            currentUserLogin: RORY_EMAIL,
            currentUserAccountID: RORY_ACCOUNT_ID,
            transactionParams: {
                amount: 1000,
                attendees: [],
                currency: CONST.CURRENCY.USD,
                created: '',
                merchant: '',
                comment: '',
                validWaypoints: {},
                ...transactionOverrides,
            },
            isASAPSubmitBetaEnabled: false,
            transactionViolations: {},
            quickAction: undefined,
            policyRecentlyUsedCurrencies: [],
            recentWaypoints: recentWaypoints ?? [],
            personalDetails: distanceMockPersonalDetails,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            participantsPolicyTags: {},
            rules: undefined,
        };
    }

    /** Plans and writes a distance request the way its callers do, and returns the plan so a test can read its IDs. */
    function planAndCommitDistanceRequest(distanceRequestInformation: CreateDistanceRequestInformation) {
        const plan = planDistanceRequest(distanceRequestInformation);
        commitDistanceRequest(plan);
        return plan;
    }

    it('writes nothing while planning, and writes the transaction at the planned ID once the plan is committed', async () => {
        // Given a distance request for a chat
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];
        const distanceRequestInformation = {...getDefaultDistanceRequestParams({reportID: '123'}, {amount: 1}, recentWaypoints), participants: []};
        jest.mocked(notifyNewAction).mockClear();
        const writeWhenReadySpy = jest.spyOn(APIlib, 'writeWhenReady');

        try {
            // When it is only planned
            const plan = planDistanceRequest(distanceRequestInformation);
            await waitForBatchedUpdates();

            // Then no request is queued and nothing is in Onyx yet, so planning has no effect a caller could depend on
            expect(writeWhenReadySpy).not.toHaveBeenCalled();
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${plan.transactionID}`)).toBeUndefined();
            expect(notifyNewAction).not.toHaveBeenCalled();

            // When the plan is committed
            commitDistanceRequest(plan);
            await waitForBatchedUpdates();

            // Then exactly one request goes out with the planned parameters, and the optimistic transaction lands at the planned ID
            expect(writeWhenReadySpy).toHaveBeenCalledTimes(1);
            expect(writeWhenReadySpy.mock.calls.at(0)?.at(1)).toBe(plan.parameters);
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${plan.transactionID}`))?.transactionID).toBe(plan.transactionID);
        } finally {
            writeWhenReadySpy.mockRestore();
        }
    });

    it('waits for the commit to flag the "Expense added" message', async () => {
        // Given a global-create distance request for an expense report, which takes the message branch
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];
        const distanceRequestInformation = {
            ...getDefaultDistanceRequestParams({reportID: '123', type: CONST.REPORT.TYPE.EXPENSE}, {amount: 1, isFromGlobalCreate: true}, recentWaypoints),
            participants: [],
        };

        // When it is only planned
        const plan = planDistanceRequest(distanceRequestInformation);
        await waitForBatchedUpdates();

        // Then the message is not flagged yet, so a caller that plans without committing leaves no trace
        expect((await getOnyxValue(ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS))?.[plan.transactionID]).toBeUndefined();

        // When the plan is committed
        commitDistanceRequest(plan);
        await waitForBatchedUpdates();

        // Then the new expense is flagged for the message
        expect((await getOnyxValue(ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS))?.[plan.transactionID]).toBe(CONST.SEARCH.DATA_TYPES.EXPENSE);
    });

    it('writes the given current user details as the sender in the expense search snapshot of the planned distance request', async () => {
        // Given an open expense search and a distance request from Rory whose current user details have a display name and avatar
        const expenseQueryJSON = SearchQueryUtils.buildSearchQueryJSON('type:expense');
        if (!expenseQueryJSON) {
            throw new Error('The expense search query could not be built');
        }
        jest.mocked(SearchQueryUtils.getCurrentSearchQueryJSON).mockReturnValueOnce(expenseQueryJSON);
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];
        const roryPersonalDetails = {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL, displayName: 'Rory Planner', avatar: 'https://example.com/rory.png'};

        // When the distance request is planned
        const plan = planDistanceRequest({
            ...getDefaultDistanceRequestParams({reportID: '123'}, {amount: 1}, recentWaypoints),
            currentUserPersonalDetails: roryPersonalDetails,
        });

        // Then the expense search snapshot lists Rory with the given display name, avatar and login
        const snapshotUpdate = plan.onyxData.optimisticData?.find((update) => update.key === `${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON.hash}`);
        expect(snapshotUpdate?.value).toHaveProperty(['data', ONYXKEYS.PERSONAL_DETAILS_LIST, String(RORY_ACCOUNT_ID)], {
            accountID: RORY_ACCOUNT_ID,
            avatar: 'https://example.com/rory.png',
            displayName: 'Rory Planner',
            login: RORY_EMAIL,
        });
    });

    it('parses the comment into the plan without changing the information it was given', async () => {
        // Given distance request information whose comment has markdown in it
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];
        const distanceRequestInformation = getDefaultDistanceRequestParams({reportID: '123'}, {amount: 1, comment: '**Client visit**'}, recentWaypoints);

        // When it is planned, which parses the comment for the request
        const plan = planDistanceRequest(distanceRequestInformation);

        // Then the request carries the parsed comment while the caller keeps what the user typed, so the same information can be planned again
        expect(plan.parameters.comment).toBe(getParsedComment('**Client visit**'));
        expect(distanceRequestInformation.transactionParams.comment).toBe('**Client visit**');
    });

    it('merges the distance draft transaction into the optimistic transaction of a split distance request', async () => {
        // Given a split distance request and a distance draft transaction
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];
        const existingTransactionDraft: Transaction = {
            transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
            reportID: '123',
            amount: 1000,
            currency: CONST.CURRENCY.USD,
            created: '',
            merchant: '',
            comment: {},
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
        };

        // When the split distance request is planned with that draft
        const plan = planDistanceRequest({
            ...getDefaultDistanceRequestParams({reportID: '123'}, {amount: 1000}, recentWaypoints),
            iouType: CONST.IOU.TYPE.SPLIT,
            existingTransactionDraft,
        });

        // Then the optimistic split transaction is a distance request with its waypoints pending
        const splitTransactionUpdate = plan.onyxData.optimisticData?.find((update) => update.key === `${ONYXKEYS.COLLECTION.TRANSACTION}${plan.parameters.transactionID}`);
        expect(splitTransactionUpdate?.value).toHaveProperty('iouRequestType', CONST.IOU.REQUEST_TYPE.DISTANCE);
        expect(splitTransactionUpdate?.value).toHaveProperty(['pendingFields', 'waypoints'], CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
    });

    it('does not trigger notifyNewAction when creating distance request in an expense report', async () => {
        // Given a distance request for an expense report
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];
        jest.mocked(notifyNewAction).mockClear();

        // When it is planned and committed, and the write has started
        planAndCommitDistanceRequest({
            ...getDefaultDistanceRequestParams({reportID: '123', type: CONST.REPORT.TYPE.EXPENSE}, {amount: 1}, recentWaypoints),
            participants: [],
            delegateAccountID: undefined,
        });
        await waitForBatchedUpdates();

        // Then no new-action notification goes out. It would only fire once the write starts, so checking before that would pass either way.
        expect(notifyNewAction).toHaveBeenCalledTimes(0);
    });

    it('triggers notifyNewAction when creating distance request in a chat report', async () => {
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];
        jest.mocked(notifyNewAction).mockClear();

        planAndCommitDistanceRequest({
            ...getDefaultDistanceRequestParams({reportID: '123'}, {amount: 1}, recentWaypoints),
            participants: [],
            delegateAccountID: undefined,
        });
        // The notification is deferred until the write starts, so let the barrier settle first
        await waitForBatchedUpdates();

        expect(notifyNewAction).toHaveBeenCalledTimes(1);
    });

    it('plans the iou report and the chatReportID it writes to for a non-split distance request', async () => {
        // Given a distance request for an existing chat, which is not a split
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

        // When it is planned and committed
        const result = planAndCommitDistanceRequest({
            ...getDefaultDistanceRequestParams({reportID: '123'}, {amount: 1}, recentWaypoints),
            participants: [],
        });

        // Then the plan carries the expense report and the chat that report belongs to, which the duplicate loops and the cleanup read
        expect(result.iouReport).toBeTruthy();
        expect(result.chatReportID).toBeTruthy();
        expect(result.iouReport?.chatReportID).toBe(result.chatReportID);
        expect(result.transactionID).toBeTruthy();
    });

    it('does not optimistically create a transaction thread — only the chat and iou reports are written to Onyx', async () => {
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

        const result = planAndCommitDistanceRequest({
            ...getDefaultDistanceRequestParams({reportID: '123'}, {amount: 1000}, recentWaypoints),
            participants: [{accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL}],
        });
        await waitForBatchedUpdates();

        // Onyx is cleared before each test, so the only reports that should exist are the chat and the iou report.
        // A proactively-created transaction thread would show up as an extra report — the backend owns thread creation now.
        const allReports = await getOnyxValue(ONYXKEYS.COLLECTION.REPORT);

        const allowedReportIDs = new Set([result.chatReportID, result.iouReport?.reportID]);
        const unexpectedReports = Object.values(allReports ?? {}).filter((report) => !!report?.reportID && !allowedReportIDs.has(report.reportID));
        expect(unexpectedReports).toHaveLength(0);
    });

    it('builds the optimistic chat report at the provided optimisticChatReportID for a brand-new P2P recipient — so it matches the id the confirmation screen already subscribed to', async () => {
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

        // The confirmation screen commits the draft transaction to this generated id before submit. The action must
        // create the optimistic chat at the same id, otherwise the screen hangs waiting on a report that never exists.
        const optimisticChatReportID = '987654321';

        const result = planAndCommitDistanceRequest({
            ...getDefaultDistanceRequestParams(undefined, {amount: 1000}, recentWaypoints),
            participants: [{accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL}],
            optimisticChatReportID,
        });

        expect(result.chatReportID).toBe(optimisticChatReportID);
    });

    it('ignores optimisticChatReportID when the page-level report already matches the participant, so an existing chat is never rebuilt at a different id', async () => {
        // Given an existing 1:1 chat between the payer and payee that the confirmation page passes down
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];
        const existingChatReportID = rand64();
        const existingChat: Report = {
            reportID: existingChatReportID,
            type: CONST.REPORT.TYPE.CHAT,
            participants: {[RORY_ACCOUNT_ID]: RORY_PARTICIPANT, [CARLOS_ACCOUNT_ID]: CARLOS_PARTICIPANT},
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${existingChatReportID}`, existingChat);

        // When the distance request is submitted with an unrelated optimistic chat id supplied
        const result = planAndCommitDistanceRequest({
            ...getDefaultDistanceRequestParams(existingChat, {amount: 1000}, recentWaypoints),
            participants: [{accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL}],
            optimisticChatReportID: 'unused-optimistic-id',
        });

        // Then the existing chat is used and the optimistic id is ignored
        expect(result.chatReportID).toBe(existingChatReportID);
    });

    describe('report preview action from the given chat report actions', () => {
        const DM_CHAT_REPORT_ID = 'distance-dm-chat-1';
        const IOU_REPORT_ID = 'distance-iou-report-1';
        const PREVIEW_ACTION_ID = 'distance-report-preview-1';
        const dmChatReport: Report = {
            reportID: DM_CHAT_REPORT_ID,
            type: CONST.REPORT.TYPE.CHAT,
            iouReportID: IOU_REPORT_ID,
            participants: {[RORY_ACCOUNT_ID]: RORY_PARTICIPANT, [CARLOS_ACCOUNT_ID]: CARLOS_PARTICIPANT},
        };

        // The preview action is only given through the params and never written to Onyx, so the deprecated
        // fallback inside getReportPreviewReportAction cannot be where it comes from.
        const chatReportPreviewActions: ReportActions = {
            [PREVIEW_ACTION_ID]: {
                reportActionID: PREVIEW_ACTION_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                created: '2024-01-02 00:00:00',
                originalMessage: {linkedReportID: IOU_REPORT_ID},
            },
        };

        beforeEach(async () => {
            // An open IOU report in the 1:1 chat between Rory and Carlos, so the new distance expense is added to it
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${DM_CHAT_REPORT_ID}`, dmChatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${IOU_REPORT_ID}`, {
                reportID: IOU_REPORT_ID,
                type: CONST.REPORT.TYPE.IOU,
                chatReportID: DM_CHAT_REPORT_ID,
                ownerAccountID: RORY_ACCOUNT_ID,
                managerID: CARLOS_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                currency: CONST.CURRENCY.USD,
                total: 0,
                participants: dmChatReport.participants,
            });
            await waitForBatchedUpdates();
        });

        it('updates the report preview found in parentChatReportPreviewActions when the expense is added to the chat of the report', async () => {
            // Given a distance request started from the 1:1 chat, whose preview action is given only through parentChatReportPreviewActions
            const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

            // When it is planned
            const plan = planDistanceRequest({
                ...getDefaultDistanceRequestParams(dmChatReport, {amount: 1000}, recentWaypoints),
                parentChatReportPreviewActions: chatReportPreviewActions,
            });

            // Then the existing preview is updated instead of a new one being built, so the IOU report keeps a single preview in the chat
            expect(plan.chatReportID).toBe(DM_CHAT_REPORT_ID);
            expect(plan.parameters.iouReportID).toBe(IOU_REPORT_ID);
            expect(plan.parameters.reportPreviewReportActionID).toBe(PREVIEW_ACTION_ID);
        });

        it('updates the report preview found in participantChatReportPreviewActions when the chat is found by participants', async () => {
            // Given a distance request from global create, so there is no report and the 1:1 chat is found by its participants,
            // and the chat's preview action is given only through participantChatReportPreviewActions
            const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

            // When it is planned
            const plan = planDistanceRequest({
                ...getDefaultDistanceRequestParams(undefined, {amount: 1000}, recentWaypoints),
                participantChatReportPreviewActions: chatReportPreviewActions,
            });

            // Then the participant's chat is used and its existing preview is updated, since that is the only chat the preview can be in
            expect(plan.chatReportID).toBe(DM_CHAT_REPORT_ID);
            expect(plan.parameters.reportPreviewReportActionID).toBe(PREVIEW_ACTION_ID);
        });
    });

    it('plans chatReportID with a null iouReport for a split distance request — the UI can only navigate via chatReportID', async () => {
        // Given a split distance request with no existing chat
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

        // When it is planned and committed
        const result = planAndCommitDistanceRequest({
            ...getDefaultDistanceRequestParams(undefined, {amount: 1000}, recentWaypoints),
            iouType: CONST.IOU.TYPE.SPLIT,
        });

        // Then the plan has a chat but no expense report, since a split builds none
        expect(result.iouReport).toBeFalsy();
        expect(result.chatReportID).toBeTruthy();
        expect(result.transactionID).toBeTruthy();
    });

    it('flags the created transaction for the "Expense added" growl on a global-create distance request', async () => {
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

        const result = planAndCommitDistanceRequest({
            ...getDefaultDistanceRequestParams({reportID: '123'}, {amount: 1, isFromGlobalCreate: true}, recentWaypoints),
            participants: [],
        });

        await waitForBatchedUpdates();

        const growlSignal = await getOnyxValue(ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS);
        expect(growlSignal?.[result.transactionID]).toBe(CONST.SEARCH.DATA_TYPES.EXPENSE);
    });

    it('flags the new transaction for the 1→2 highlight fallback when added to an expense report that already has one transaction', async () => {
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];
        const existingTransactionID = 'existing-txn-one-to-two';
        const chatReportID = 'chat-one-to-two';
        const policyID = 'policy-one-to-two';
        // A report the expense can be added to, or the builder creates its own and this is a first add.
        const expenseReport: Report = {
            reportID: '123',
            type: CONST.REPORT.TYPE.EXPENSE,
            chatReportID,
            policyID,
            ownerAccountID: RORY_ACCOUNT_ID,
            managerID: RORY_ACCOUNT_ID,
            currency: 'USD',
            total: 0,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {id: policyID, type: CONST.POLICY.TYPE.CORPORATE, name: 'One To Two', role: CONST.POLICY.ROLE.ADMIN});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, {
            reportID: chatReportID,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            policyID,
            isOwnPolicyExpenseChat: true,
            type: CONST.REPORT.TYPE.CHAT,
            iouReportID: '123',
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}123`, expenseReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${existingTransactionID}`, {transactionID: existingTransactionID, reportID: '123'});
        await waitForBatchedUpdates();

        const result = planAndCommitDistanceRequest({
            ...getDefaultDistanceRequestParams(expenseReport, {amount: 1}, recentWaypoints),
            participants: [],
        });
        await waitForBatchedUpdates();

        const reportMetadata = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_METADATA}123`);
        expect(getFlaggedTransactionIDs(reportMetadata?.pendingNewTransactionIDs)).toContain(result.transactionID);
    });

    it('does not flag any report when the add forks a new expense report, since the transaction joins that one at 0→1', async () => {
        // Given a report that cannot take another expense, since its policy is not loaded, so an add forks a new report
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];
        const existingTransactionID = 'existing-txn-forked';
        const chatReportID = 'chat-forked';
        const reportClosedToNewExpenses: Report = {
            reportID: '789',
            type: CONST.REPORT.TYPE.EXPENSE,
            chatReportID,
            policyID: 'policy-absent',
            ownerAccountID: RORY_ACCOUNT_ID,
            currency: 'USD',
            total: 0,
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, {
            reportID: chatReportID,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            policyID: 'policy-absent',
            isOwnPolicyExpenseChat: true,
            type: CONST.REPORT.TYPE.CHAT,
            iouReportID: '789',
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}789`, reportClosedToNewExpenses);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${existingTransactionID}`, {transactionID: existingTransactionID, reportID: '789'});
        await waitForBatchedUpdates();

        // When a distance expense is added from that report
        planAndCommitDistanceRequest({
            ...getDefaultDistanceRequestParams(reportClosedToNewExpenses, {amount: 1}, recentWaypoints),
            participants: [],
        });
        await waitForBatchedUpdates();

        // Then the original report carries no flag: the expense landed on the new report, so no row here could claim it
        const callerReportMetadata = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_METADATA}789`);
        expect(getFlaggedTransactionIDs(callerReportMetadata?.pendingNewTransactionIDs)).toEqual([]);
    });

    it('correctly sets quickAction', async () => {
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

        planAndCommitDistanceRequest({
            ...getDefaultDistanceRequestParams({reportID: '123', type: CONST.REPORT.TYPE.EXPENSE}, {amount: 1}, recentWaypoints),
            iouType: CONST.IOU.TYPE.SPLIT,
            participants: [],
            delegateAccountID: undefined,
        });
        await waitForBatchedUpdates();

        expect(await getOnyxValue(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE)).toHaveProperty('isFirstQuickAction', true);

        planAndCommitDistanceRequest({
            ...getDefaultDistanceRequestParams({reportID: '123', type: CONST.REPORT.TYPE.EXPENSE}, {amount: 1}, recentWaypoints),
            iouType: CONST.IOU.TYPE.SPLIT,
            participants: [],
            quickAction: {action: CONST.QUICK_ACTIONS.SEND_MONEY, chatReportID: '456'},
            delegateAccountID: undefined,
        });
        await waitForBatchedUpdates();

        expect(await getOnyxValue(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE)).toMatchObject({
            action: CONST.QUICK_ACTIONS.SPLIT_DISTANCE,
            isFirstQuickAction: false,
        });
    });

    it('merges policyRecentlyUsedCurrencies into recently used currencies', async () => {
        const initialCurrencies = [CONST.CURRENCY.USD, CONST.CURRENCY.EUR];
        await Onyx.set(ONYXKEYS.RECENTLY_USED_CURRENCIES, initialCurrencies);
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

        planAndCommitDistanceRequest({
            ...getDefaultDistanceRequestParams({reportID: '123', type: CONST.REPORT.TYPE.EXPENSE}, {amount: 1, currency: CONST.CURRENCY.GBP}, recentWaypoints),
            iouType: CONST.IOU.TYPE.SPLIT,
            policyRecentlyUsedCurrencies: initialCurrencies,
            personalDetails: distanceMockPersonalDetails,
            delegateAccountID: undefined,
        });
        await waitForBatchedUpdates();

        const recentlyUsedCurrencies = await getOnyxValue(ONYXKEYS.RECENTLY_USED_CURRENCIES);
        expect(recentlyUsedCurrencies).toEqual([CONST.CURRENCY.GBP, ...initialCurrencies]);
    });

    it('creates a basic distance request with valid waypoints', async () => {
        const testReport = createRandomReport(1, undefined);
        const validWaypoints: WaypointCollection = {
            waypoint0: {lat: 37.7749, lng: -122.4194, address: '1 Market Street, San Francisco, CA, USA', name: '1 Market Street'},
            waypoint1: {lat: 37.8044, lng: -122.2712, address: '1 Broadway, Oakland, CA, USA', name: '1 Broadway'},
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${testReport.reportID}`, testReport);
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

        planAndCommitDistanceRequest(
            getDefaultDistanceRequestParams(
                testReport,
                {merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT, comment: 'Distance request test', validWaypoints, distance: 15000},
                recentWaypoints,
            ),
        );
        await waitForBatchedUpdates();

        let allTransactions: OnyxCollection<Transaction>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (transactions) => {
                allTransactions = transactions;
            },
        });
        const createdTransaction = Object.values(allTransactions ?? {}).at(0);
        expect(createdTransaction).toBeTruthy();
        expect(createdTransaction?.comment?.comment).toBe('Distance request test');
    });

    it('creates a distance request with zero distance', async () => {
        const testReport = createRandomReport(1, undefined);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${testReport.reportID}`, testReport);
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

        planAndCommitDistanceRequest(getDefaultDistanceRequestParams(testReport, {amount: 0, distance: 0}, recentWaypoints));
        await waitForBatchedUpdates();

        let allTransactions: OnyxCollection<Transaction>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (transactions) => {
                allTransactions = transactions;
            },
        });
        const createdTransaction = Object.values(allTransactions ?? {}).at(0);
        expect(createdTransaction).toBeTruthy();
        expect(createdTransaction?.amount).toBe(0);
    });

    it('creates a split distance request between participants', async () => {
        const testReport = createRandomReport(1, undefined);
        const validWaypoints: WaypointCollection = {
            waypoint0: {lat: 37.7749, lng: -122.4194, address: '1 Market Street, San Francisco, CA, USA', name: '1 Market Street'},
            waypoint1: {lat: 37.8044, lng: -122.2712, address: '1 Broadway, Oakland, CA, USA', name: '1 Broadway'},
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${testReport.reportID}`, testReport);
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

        planAndCommitDistanceRequest({
            ...getDefaultDistanceRequestParams(testReport, {amount: 3000, merchant: 'Distance Split', comment: 'Split distance test', validWaypoints, distance: 30000}, recentWaypoints),
            iouType: CONST.IOU.TYPE.SPLIT,
            participants: [
                {accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL},
                {accountID: VIT_ACCOUNT_ID, login: VIT_EMAIL},
            ],
            delegateAccountID: undefined,
        });
        await waitForBatchedUpdates();

        let allTransactions: OnyxCollection<Transaction>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (transactions) => {
                allTransactions = transactions;
            },
        });
        expect(Object.values(allTransactions ?? {}).length).toBeGreaterThanOrEqual(1);
    });

    // Offline the server response never arrives to correct the transaction, so the rate has to survive the optimistic build.
    it('keeps the selected rate on the optimistic transaction for a manual distance request', async () => {
        const testReport = createRandomReport(1, undefined);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${testReport.reportID}`, testReport);
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];
        const customUnitRateID = 'manualDistanceRate';
        const draftTransaction: Transaction = {
            transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
            reportID: testReport.reportID,
            amount: 1000,
            currency: CONST.CURRENCY.USD,
            created: '2026-09-08',
            merchant: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
            comment: {customUnit: {customUnitRateID, quantity: 10, name: CONST.CUSTOM_UNITS.NAME_DISTANCE}},
        };

        const result = planAndCommitDistanceRequest({
            ...getDefaultDistanceRequestParams(testReport, {amount: 1000, distance: 10, customUnitRateID}, recentWaypoints),
            existingTransaction: draftTransaction,
        });
        await waitForBatchedUpdates();

        const createdTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${result.transactionID}`);
        expect(createdTransaction?.comment?.customUnit?.customUnitRateID).toBe(customUnitRateID);
        // The draft is still referenced by the confirmation flow, so building the optimistic transaction must not mutate it
        expect(draftTransaction.comment?.customUnit?.customUnitRateID).toBe(customUnitRateID);
    });

    it('keeps the selected rate on the optimistic transaction for a split distance request', async () => {
        const customUnitRateID = 'splitDistanceRate';
        const existingTransactionDraft: Transaction = {
            transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
            reportID: CONST.REPORT.SPLIT_REPORT_ID,
            amount: 3000,
            currency: CONST.CURRENCY.USD,
            created: '2026-09-08',
            merchant: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
            comment: {customUnit: {customUnitRateID, quantity: 30, name: CONST.CUSTOM_UNITS.NAME_DISTANCE}},
        };
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

        const result = planAndCommitDistanceRequest({
            ...getDefaultDistanceRequestParams(undefined, {amount: 3000, distance: 30, customUnitRateID}, recentWaypoints),
            iouType: CONST.IOU.TYPE.SPLIT,
            existingTransactionDraft,
            participants: [
                {accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL},
                {accountID: VIT_ACCOUNT_ID, login: VIT_EMAIL},
            ],
        });
        await waitForBatchedUpdates();

        const splitTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${result.transactionID}`);
        expect(splitTransaction?.comment?.customUnit?.customUnitRateID).toBe(customUnitRateID);
    });

    it('creates a distance request with odometer values', async () => {
        const testReport = createRandomReport(1, undefined);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${testReport.reportID}`, testReport);
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

        planAndCommitDistanceRequest(getDefaultDistanceRequestParams(testReport, {amount: 500, comment: 'Odometer test', odometerStart: 10000, odometerEnd: 10050}, recentWaypoints));
        await waitForBatchedUpdates();

        let allTransactions: OnyxCollection<Transaction>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (transactions) => {
                allTransactions = transactions;
            },
        });
        const createdTransaction = Object.values(allTransactions ?? {}).at(0);
        expect(createdTransaction).toBeTruthy();
        expect(createdTransaction?.comment?.comment).toBe('Odometer test');
        expect(createdTransaction?.comment?.odometerStart).toBe(10000);
        expect(createdTransaction?.comment?.odometerEnd).toBe(10050);
    });

    it('sends the unit the odometer readings were entered in with the distance request', async () => {
        // Given readings entered in km on an expense whose distance was converted to miles
        const testReport = createRandomReport(1, undefined);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${testReport.reportID}`, testReport);
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

        // When the distance request is created
        const {transactionID} = planAndCommitDistanceRequest(
            getDefaultDistanceRequestParams(
                testReport,
                {amount: 500, distance: 2.49, odometerStart: 2, odometerEnd: 6, odometerUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS},
                recentWaypoints,
            ),
        );
        await waitForBatchedUpdates();

        // Then the backend gets the readings' unit so it can convert end - start into the rate's unit
        const requestBody = getFetchMockCalls(WRITE_COMMANDS.CREATE_DISTANCE_REQUEST).at(0)?.[1]?.body;
        const requestParams = requestBody instanceof FormData ? Object.fromEntries(requestBody) : {};
        expect(requestParams).toEqual(expect.objectContaining({odometerStart: '2', odometerEnd: '6', odometerUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS}));

        // And the optimistic transaction keeps the unit, so a later edit can send it too
        const createdTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
        expect(createdTransaction?.comment?.odometerUnit).toBe(CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS);
    });

    it('creates distance request with category in policy expense chat', async () => {
        const policyID = 'testPolicy123';
        const testCategory = 'Travel';
        const fakePolicy = {...createRandomPolicy(1), id: policyID};
        const fakeCategories = {[testCategory]: {name: testCategory, enabled: true}};
        const policyExpenseChat: Report = {
            ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
            policyID,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            isOwnPolicyExpenseChat: true,
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, fakeCategories);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${policyExpenseChat.reportID}`, policyExpenseChat);
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

        planAndCommitDistanceRequest({
            ...getDefaultDistanceRequestParams(policyExpenseChat, {amount: 2500, merchant: 'Work Trip', comment: 'Business travel', category: testCategory}, recentWaypoints),
            policyParams: {policy: fakePolicy, policyCategories: fakeCategories},
            delegateAccountID: undefined,
        });
        await waitForBatchedUpdates();

        let allTransactions: OnyxCollection<Transaction>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (transactions) => {
                allTransactions = transactions;
            },
        });
        const createdTransaction = Object.values(allTransactions ?? {}).at(0);
        expect(createdTransaction).toBeTruthy();
        expect(createdTransaction?.category).toBe(testCategory);
    });

    it('creates distance request and updates recent waypoints', async () => {
        const testReport = createRandomReport(1, undefined);
        const validWaypoints: WaypointCollection = {
            waypoint0: {lat: 40.7128, lng: -74.006, address: '123 Broadway, New York, NY, USA', name: '123 Broadway'},
            waypoint1: {lat: 40.758, lng: -73.9855, address: 'Times Square, New York, NY, USA', name: 'Times Square'},
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${testReport.reportID}`, testReport);
        await Onyx.set(ONYXKEYS.NVP_RECENT_WAYPOINTS, []);
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

        planAndCommitDistanceRequest(getDefaultDistanceRequestParams(testReport, {amount: 1500, validWaypoints}, recentWaypoints));
        await waitForBatchedUpdates();

        let allTransactions: OnyxCollection<Transaction>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (transactions) => {
                allTransactions = transactions;
            },
        });
        expect(Object.values(allTransactions ?? {}).length).toBeGreaterThanOrEqual(1);
    });

    it('creates distance request with different currencies', async () => {
        const testReport = createRandomReport(1, undefined);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${testReport.reportID}`, testReport);
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

        planAndCommitDistanceRequest(
            getDefaultDistanceRequestParams(testReport, {amount: 5000, currency: CONST.CURRENCY.EUR, merchant: 'Euro Trip', comment: 'European travel'}, recentWaypoints),
        );
        await waitForBatchedUpdates();

        let allTransactions: OnyxCollection<Transaction>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (transactions) => {
                allTransactions = transactions;
            },
        });
        const createdTransaction = Object.values(allTransactions ?? {}).at(0);
        expect(createdTransaction).toBeTruthy();
        expect(createdTransaction?.currency).toBe(CONST.CURRENCY.EUR);
    });

    it('creates distance request with large amount', async () => {
        const testReport = createRandomReport(1, undefined);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${testReport.reportID}`, testReport);
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];
        const largeAmount = 999999999;

        planAndCommitDistanceRequest(getDefaultDistanceRequestParams(testReport, {amount: largeAmount, merchant: 'Long Trip', comment: 'Very long distance'}, recentWaypoints));
        await waitForBatchedUpdates();

        let allTransactions: OnyxCollection<Transaction>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (transactions) => {
                allTransactions = transactions;
            },
        });
        const createdTransaction = Object.values(allTransactions ?? {}).at(0);
        expect(createdTransaction).toBeTruthy();
        expect(createdTransaction?.amount).toBe(largeAmount);
    });

    it('preserves special characters in comment when creating distance request', async () => {
        const testReport = createRandomReport(1, undefined);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${testReport.reportID}`, testReport);
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];
        const specialComment = 'Trip with special chars: <>&"\'äöü中文🚗';

        planAndCommitDistanceRequest(getDefaultDistanceRequestParams(testReport, {comment: specialComment}, recentWaypoints));
        await waitForBatchedUpdates();

        let allTransactions: OnyxCollection<Transaction>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (transactions) => {
                allTransactions = transactions;
            },
        });
        const createdTransaction = Object.values(allTransactions ?? {}).at(0);
        expect(createdTransaction).toBeTruthy();
        expect(createdTransaction?.comment?.comment).toContain('Trip with special chars');
        expect(createdTransaction?.comment?.comment).toContain('äöü');
        expect(createdTransaction?.comment?.comment).toContain('中文');
    });

    it('creates optimistic transaction with pending action when API is paused', async () => {
        const testReport = createRandomReport(1, undefined);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${testReport.reportID}`, testReport);
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

        mockFetch?.pause?.();
        planAndCommitDistanceRequest(getDefaultDistanceRequestParams(testReport, {comment: 'API failure test'}, recentWaypoints));
        await waitForBatchedUpdates();

        let allTransactions: OnyxCollection<Transaction>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (transactions) => {
                allTransactions = transactions;
            },
        });
        const createdTransaction = Object.values(allTransactions ?? {}).at(0);
        expect(createdTransaction).toBeTruthy();
        expect(createdTransaction?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);

        mockFetch?.fail?.();
        await mockFetch?.resume?.();
        await waitForBatchedUpdates();
    });

    it('creates billable distance request when billable flag is set', async () => {
        const policyID = 'billablePolicy';
        const fakePolicy = {...createRandomPolicy(1), id: policyID, disabledFields: {defaultBillable: false}};
        const testReport: Report = {
            ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
            policyID,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${testReport.reportID}`, testReport);
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

        planAndCommitDistanceRequest({
            ...getDefaultDistanceRequestParams(testReport, {amount: 1500, comment: 'Billable distance', billable: true}, recentWaypoints),
            policyParams: {policy: fakePolicy},
            delegateAccountID: undefined,
        });
        await waitForBatchedUpdates();

        let allTransactions: OnyxCollection<Transaction>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (transactions) => {
                allTransactions = transactions;
            },
        });
        const createdTransaction = Object.values(allTransactions ?? {}).at(0);
        expect(createdTransaction).toBeTruthy();
        expect(createdTransaction?.billable).toBe(true);
    });

    it('creates distance request with tax information', async () => {
        const policyID = 'taxPolicy';
        const testTaxCode = 'TAX_20';
        const testTaxAmount = 200;
        const fakePolicy = {...createRandomPolicy(1), id: policyID};
        const testReport: Report = {
            ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
            policyID,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${testReport.reportID}`, testReport);
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

        planAndCommitDistanceRequest({
            ...getDefaultDistanceRequestParams(testReport, {comment: 'Tax distance', taxCode: testTaxCode, taxAmount: testTaxAmount}, recentWaypoints),
            policyParams: {policy: fakePolicy},
            delegateAccountID: undefined,
        });
        await waitForBatchedUpdates();

        let allTransactions: OnyxCollection<Transaction>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (transactions) => {
                allTransactions = transactions;
            },
        });
        const createdTransaction = Object.values(allTransactions ?? {}).at(0);
        expect(createdTransaction).toBeTruthy();
        expect(createdTransaction?.taxCode).toBe(testTaxCode);
    });

    it('creates distance request with attendees', async () => {
        const testReport = createRandomReport(1, undefined);
        const testAttendees: Attendee[] = [
            {email: RORY_EMAIL, displayName: 'Rory', avatarUrl: ''},
            {email: CARLOS_EMAIL, displayName: 'Carlos', avatarUrl: ''},
        ];
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${testReport.reportID}`, testReport);
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

        planAndCommitDistanceRequest(getDefaultDistanceRequestParams(testReport, {amount: 2000, attendees: testAttendees, merchant: 'Group Trip', comment: 'Team travel'}, recentWaypoints));
        await waitForBatchedUpdates();

        let allTransactions: OnyxCollection<Transaction>;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (transactions) => {
                allTransactions = transactions;
            },
        });
        const createdTransaction = Object.values(allTransactions ?? {}).at(0);
        expect(createdTransaction).toBeTruthy();
        expect(createdTransaction?.comment?.attendees?.length).toBe(2);
    });

    it('creates new chat report when creating distance request without existing report', async () => {
        const initialReports = await getOnyxValue(ONYXKEYS.COLLECTION.REPORT);
        const initialReportsCount = Object.keys(initialReports ?? {}).length;
        const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

        planAndCommitDistanceRequest(getDefaultDistanceRequestParams(undefined, {}, recentWaypoints));
        await waitForBatchedUpdates();

        const allReports = await getOnyxValue(ONYXKEYS.COLLECTION.REPORT);
        const allTransactions = await getOnyxValue(ONYXKEYS.COLLECTION.TRANSACTION);
        expect(Object.keys(allReports ?? {}).length).toBeGreaterThan(initialReportsCount);
        expect(Object.keys(allTransactions ?? {}).length).toBeGreaterThanOrEqual(1);
        const createdTransaction = Object.values(allTransactions ?? {}).at(0);
        expect(createdTransaction).toBeTruthy();
    });
    it('plans a submitted expense report for a split in a workspace chat whose workspace draft has instant submit enabled', async () => {
        // Given a workspace expense chat whose workspace only exists as a draft with instant submit and approvals
        const policyID = 'distance_split_policy_draft';
        const expenseChatReport: Report = {
            reportID: rand64(),
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            policyID,
            isOwnPolicyExpenseChat: true,
            participants: {[RORY_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}},
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseChatReport.reportID}`, expenseChatReport);
        await waitForBatchedUpdates();
        const policyDraft = createMock<Policy>({
            id: policyID,
            type: CONST.POLICY.TYPE.TEAM,
            autoReporting: true,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
        });

        // When a distance split is planned in that chat without the ASAP submit beta
        const plan = planDistanceRequest({
            ...getDefaultDistanceRequestParams(expenseChatReport, {amount: 1000}),
            participants: [{accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL, isPolicyExpenseChat: true, isOwnPolicyExpenseChat: true, policyID}],
            iouType: CONST.IOU.TYPE.SPLIT,
            policyDraft,
        });

        // Then the new expense report is submitted right away, because instant submit comes from the draft workspace settings
        const expenseReportUpdate = plan.onyxData.optimisticData?.find(
            (update) =>
                update.key.startsWith(ONYXKEYS.COLLECTION.REPORT) &&
                !!update.value &&
                typeof update.value === 'object' &&
                'type' in update.value &&
                update.value.type === CONST.REPORT.TYPE.EXPENSE,
        );
        expect(expenseReportUpdate?.value).toMatchObject({
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });
    });
});

describe('startSplitBill delegateAccountID forwarding', () => {
    const DELEGATE_ACCOUNT_ID = 999;

    it('sets delegateAccountID on the split IOU action when delegateAccountID is provided', async () => {
        const reportID = 'delegate-split-report';
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
            reportID,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.GROUP,
            participants: {
                [RORY_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                [CARLOS_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            },
        });

        const participants: IOUParticipant[] = [{accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL}];
        const participantsPolicyTags = await getParticipantsPolicyTags(participants);

        startSplitBill({
            isFirstSplitInBatch: true,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants,
            currentUserLogin: RORY_EMAIL,
            currentUserAccountID: RORY_ACCOUNT_ID,
            comment: 'test',
            currency: CONST.CURRENCY.USD,
            existingSplitChatReportID: reportID,
            receipt: {},
            category: undefined,
            tag: undefined,
            taxCode: '',
            taxAmount: 0,
            quickAction: undefined,
            policyRecentlyUsedCurrencies: [],
            policyRecentlyUsedTags: undefined,
            participantsPolicyTags,
            delegateAccountID: DELEGATE_ACCOUNT_ID,
            formatPhoneNumber,
        });

        await waitForBatchedUpdates();

        const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
        const splitIOUAction = Object.values(reportActions ?? {}).find(
            (action) => isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.IOU) && getOriginalMessage(action)?.type === CONST.IOU.REPORT_ACTION_TYPE.SPLIT,
        );

        expect(splitIOUAction?.delegateAccountID).toBe(DELEGATE_ACCOUNT_ID);
    });
});

/**
 * Fixture for the save tests below: an expense report with a single transaction, plus a draft that splits that
 * transaction into two.
 *
 * `withExistingSplitChildren` also seeds those two split transactions in Onyx. That is what makes a one-item
 * `splitExpenses` mean "collapse an existing split back into one expense" (a reverse split) rather than "split
 * this expense into one".
 */
const buildSplitFlowParams = async ({withExistingSplitChildren = false, asSelfDMThread = false} = {}) => {
    const expenseReport: Report = {
        ...createRandomReport(9001, undefined),
        type: CONST.REPORT.TYPE.EXPENSE,
    };
    const transaction: Transaction = {
        amount: 100,
        currency: 'USD',
        transactionID: '9001',
        reportID: expenseReport.reportID,
        created: DateUtils.getDBTime(),
        merchant: 'test',
    };
    // `asSelfDMThread` makes the thread a selfDM child of the expense report, which is the only shape that
    // reaches the navigate-first branch in `updateSplitTransactionsFromSplitExpensesFlow`.
    const transactionThread: Report = {
        ...createRandomReport(9002, undefined),
        type: CONST.REPORT.TYPE.CHAT,
        ...(asSelfDMThread ? {chatType: CONST.REPORT.CHAT_TYPE.SELF_DM, parentReportID: expenseReport.reportID} : {}),
    };
    const iouAction: ReportAction = {
        ...buildOptimisticIOUReportAction({
            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            amount: transaction.amount,
            currency: transaction.currency,
            comment: '',
            participants: [],
            transactionID: transaction.transactionID,
            iouReportID: expenseReport.reportID,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
        }),
        childReportID: transactionThread.reportID,
    };

    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionThread.reportID}`, transactionThread);
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, {[iouAction.reportActionID]: iouAction});
    await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
    if (withExistingSplitChildren) {
        for (const childTransactionID of ['9003', '9004']) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID}`, {
                ...transaction,
                transactionID: childTransactionID,
                amount: 50,
                comment: {originalTransactionID: transaction.transactionID, source: CONST.IOU.TYPE.SPLIT},
            });
        }
    }
    await waitForBatchedUpdates();

    let allTransactions: OnyxCollection<Transaction>;
    let allReports: OnyxCollection<Report>;
    await getOnyxData({
        key: ONYXKEYS.COLLECTION.TRANSACTION,
        callback: (value) => {
            allTransactions = value;
        },
    });
    await getOnyxData({
        key: ONYXKEYS.COLLECTION.REPORT,
        callback: (value) => {
            allReports = value;
        },
    });

    const reports = getTransactionAndExpenseReports(asSelfDMThread ? transactionThread.reportID : expenseReport.reportID);
    const params: UpdateSplitTransactionsData = {
        translate: translateLocal,
        personalDetailsByLogins: {},
        allTransactionsList: allTransactions,
        reportTransactionsAndViolations: undefined,
        allReportsList: allReports,
        reportDrafts: {},
        allReportActionsList: undefined,
        allReportNameValuePairsList: undefined,
        transactionData: {
            reportID: expenseReport.reportID,
            originalTransactionID: transaction.transactionID,
            splitExpenses: [
                {transactionID: '9003', amount: 50, description: '', category: '', tags: [''], created: transaction.created, reportID: expenseReport.reportID},
                {transactionID: '9004', amount: 50, description: '', category: '', tags: [''], created: transaction.created, reportID: expenseReport.reportID},
            ],
            splitExpensesTotal: 100,
        },
        searchContext: {currentSearchHash: -2},
        policyCategories: undefined,
        policy: undefined,
        policyRecentlyUsedCategories: [],
        iouReport: expenseReport,
        firstIOU: iouAction,
        isASAPSubmitBetaEnabled: false,
        currentUserPersonalDetails,
        transactionViolations: {},
        policyRecentlyUsedCurrencies: [],
        quickAction: undefined,
        allPolicyTags: undefined,
        personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
        transactionReport: reports.transactionReport,
        expenseReport: reports.expenseReport,
        isOffline: false,
        delegateAccountID: undefined,
        isTrackIntentUser: false,
        getCurrencyDecimals: getCurrencyDecimalsLocal,
        formatPhoneNumber,
        getCurrencySymbol: getCurrencySymbolLocal,
        rules: undefined,
        isVendorMatchingBetaEnabled: false,
    };

    return {expenseReport, iouAction, params};
};

/**
 * `@libs/API` re-declares `writeWhenReady` rather than re-exporting it, and its wrapper always forwards the
 * optional 5th argument. So the arity the mock records is the wrapper's, not the call site's, and asserting
 * with `toHaveBeenCalledWith` breaks whenever that wrapper's signature grows. Assert the arguments this flow
 * actually chooses - the command and the barrier - and ignore the rest. The barrier must be the exact one
 * `createTransitionBarrier('navigation')` returned, not just any function.
 */
function expectDeferredWriteFor(command: WriteCommand) {
    const deferredCall = jest.mocked(writeWhenReady).mock.calls.find(([calledCommand]) => calledCommand === command);
    expect(deferredCall).toBeDefined();

    const barrierFactory = jest.mocked(createTransitionBarrier).mock;
    const navigationBarrierIndex = barrierFactory.calls.findIndex(([waitFor]) => waitFor === 'navigation');
    expect(navigationBarrierIndex).not.toBe(-1);
    expect(deferredCall?.at(3)).toBe(barrierFactory.results.at(navigationBarrierIndex)?.value);
}

describe('split save deferred write', () => {
    beforeEach(() => {
        jest.mocked(isSearchTopmostFullScreenRoute).mockReturnValue(false);
    });

    it('defers the write behind a navigation barrier when saving from the split-expenses flow', async () => {
        // Given a split saved through the split-expenses flow
        const {params} = await buildSplitFlowParams();

        // When the split is saved
        updateSplitTransactionsFromSplitExpensesFlow(params);
        await waitForBatchedUpdates();

        // Then the write goes through writeWhenReady gated on a screen transition specifically, so its
        // optimistic data does not land while the press is still trying to paint, and a stray modal or
        // keyboard blip cannot release it early
        expectDeferredWriteFor(WRITE_COMMANDS.SPLIT_TRANSACTION);
    });

    it('navigates back to the selfDM before deferring the write when Search is not topmost', async () => {
        const {dismissModal} = jest.requireMock<{dismissModal: jest.Mock}>('@src/libs/Navigation/Navigation');

        // Given a split whose transaction thread is a selfDM, the one shape that reaches the navigate-first branch
        const {params} = await buildSplitFlowParams({asSelfDMThread: true});

        // When it is saved while Search is not the topmost full screen route
        updateSplitTransactionsFromSplitExpensesFlow(params);
        const writesInSaveFrame = jest.mocked(writeWhenReady).mock.calls.length;
        await waitForBatchedUpdates();

        // Then the flow navigates back to the selfDM first and only writes on a later frame, so the transaction
        // thread is off screen before the data changes under it. The write is still deferred, just after that navigation.
        expect(writesInSaveFrame).toBe(0);
        expect(dismissModal).toHaveBeenCalled();
        expect(dismissModal.mock.invocationCallOrder.at(0)).toBeLessThan(jest.mocked(writeWhenReady).mock.invocationCallOrder.at(0) ?? 0);
        expectDeferredWriteFor(WRITE_COMMANDS.SPLIT_TRANSACTION);
    });

    it('defers the write for the same selfDM split when the Search page is topmost', async () => {
        const Navigation = jest.requireMock('@src/libs/Navigation/Navigation');

        // Given the identical selfDM fixture, changed only by Search being the topmost full screen route
        jest.mocked(isSearchTopmostFullScreenRoute).mockReturnValue(true);
        const {params} = await buildSplitFlowParams({asSelfDMThread: true});

        // When the split is saved
        updateSplitTransactionsFromSplitExpensesFlow(params);
        await waitForBatchedUpdates();

        // Then the navigate-first branch is skipped and the write goes through the barrier instead
        expect(Navigation.dismissModal).not.toHaveBeenCalled();
        expectDeferredWriteFor(WRITE_COMMANDS.SPLIT_TRANSACTION);
    });

    it('defers the reverse-split write behind the same barrier', async () => {
        // Given an existing two-way split being collapsed back to a single expense
        const {params} = await buildSplitFlowParams({withExistingSplitChildren: true});
        const remainingSplit = params.transactionData.splitExpenses.at(0);

        // When the reverse split is saved from the split-expenses flow
        updateSplitTransactionsFromSplitExpensesFlow({
            ...params,
            transactionData: {...params.transactionData, splitExpenses: remainingSplit ? [remainingSplit] : []},
        });
        await waitForBatchedUpdates();

        // Then REVERT_SPLIT_TRANSACTION goes through the same fork as the creation path
        expectDeferredWriteFor(WRITE_COMMANDS.REVERT_SPLIT_TRANSACTION);
    });

    it('writes immediately when the caller passes no barrier', async () => {
        // Given a caller that does not navigate, such as useDeleteTransactions, which passes neither a barrier nor the split-expenses flag
        const {params} = await buildSplitFlowParams();
        const writeSpy = jest.spyOn(APIlib, 'write');

        try {
            // When the action runs
            updateSplitTransactions({...params, shouldFlagNewSplitsForReportTable: false});
            await waitForBatchedUpdates();

            // Then it writes straight away instead of waiting on a transition
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.SPLIT_TRANSACTION, expect.anything(), expect.anything());
            expect(writeWhenReady).not.toHaveBeenCalled();
        } finally {
            writeSpy.mockRestore();
        }
    });
});

describe('resolveOptimisticSplitChatReportID', () => {
    it('returns the existing chat and no optimistic ID when the participants already share one', async () => {
        const reportID = 'existing-split-chat';
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
            reportID,
            type: CONST.REPORT.TYPE.CHAT,
            participants: {
                [RORY_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                [CARLOS_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            },
        });
        await waitForBatchedUpdates();

        const {optimisticSplitChatReportID, chatReportID} = resolveOptimisticSplitChatReportID(reportID, [{accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL}], RORY_ACCOUNT_ID);

        expect(optimisticSplitChatReportID).toBeUndefined();
        expect(chatReportID).toBe(reportID);
    });

    it('mints an optimistic ID that splitBillAndOpenReport then builds the chat under, so the UI navigates to the report the split wrote', async () => {
        const brandNewParticipantAccountID = 987654;
        const participants: IOUParticipant[] = [{accountID: brandNewParticipantAccountID, login: 'brand-new@test.com'}];

        const {optimisticSplitChatReportID, chatReportID} = resolveOptimisticSplitChatReportID(undefined, participants, RORY_ACCOUNT_ID);

        expect(optimisticSplitChatReportID).toBeTruthy();
        expect(chatReportID).toBe(optimisticSplitChatReportID);

        splitBillAndOpenReport({
            existingTransactionDraft: undefined,
            personalDetailsByLogins: mockPersonalDetailsByLogins,
            isVendorMatchingBetaEnabled: false,
            participants,
            currentUserLogin: RORY_EMAIL,
            currentUserAccountID: RORY_ACCOUNT_ID,
            currentUserPersonalDetails,
            comment: '',
            amount: 100,
            currency: CONST.CURRENCY.USD,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            merchant: 'test',
            created: '',
            optimisticSplitChatReportID,
            isASAPSubmitBetaEnabled: false,
            transactionViolations: {},
            quickAction: undefined,
            policyRecentlyUsedCurrencies: [],
            policyRecentlyUsedTags: undefined,
            personalDetails: mockPersonalDetails,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            participantsPolicyTags: {},
            rules: undefined,
        });
        await waitForBatchedUpdates();

        const splitChatReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${optimisticSplitChatReportID}`);
        expect(splitChatReport?.reportID).toBe(optimisticSplitChatReportID);
    });
});

describe('splitBillAndOpenReport', () => {
    it('merges the distance draft transaction into the optimistic split transaction', async () => {
        // Given a workspace expense chat and a distance draft split transaction
        const workspaceReportID = '1';
        const transactionAmount = 100;
        const draftTransaction = {
            amount: transactionAmount,
            currency: CONST.CURRENCY.USD,
            merchant: 'test',
            created: '',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
            splitShares: {
                [workspaceReportID]: {amount: 100},
            },
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${workspaceReportID}`, {reportID: workspaceReportID, isOwnPolicyExpenseChat: true});

        // When the split is created with that draft
        splitBillAndOpenReport({
            existingTransactionDraft: {
                ...draftTransaction,
                transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
                reportID: workspaceReportID,
                comment: {},
            },
            personalDetailsByLogins: mockPersonalDetailsByLogins,
            isVendorMatchingBetaEnabled: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            participants: [{reportID: workspaceReportID}],
            currentUserLogin: RORY_EMAIL,
            currentUserAccountID: RORY_ACCOUNT_ID,
            currentUserPersonalDetails,
            existingSplitChatReportID: workspaceReportID,
            ...draftTransaction,
            comment: '',
            isASAPSubmitBetaEnabled: false,
            transactionViolations: {},
            quickAction: undefined,
            policyRecentlyUsedCurrencies: [],
            policyRecentlyUsedTags: undefined,
            personalDetails: mockPersonalDetails,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
            participantsPolicyTags: {},
            rules: undefined,
        });
        await waitForBatchedUpdates();

        // Then the optimistic split transaction keeps the draft's distance request type
        const transactions = await getOnyxValue(ONYXKEYS.COLLECTION.TRANSACTION);
        const optimisticTransaction = Object.values(transactions ?? {}).find((transaction) => transaction?.amount === -(transactionAmount / 2));
        expect(optimisticTransaction?.iouRequestType).toBe(CONST.IOU.REQUEST_TYPE.DISTANCE);
    });
});

describe('willSplitUpdateEmptyExpenseReport', () => {
    const expenseReportID = 'empty-check-expense-report';
    const otherReportID = 'empty-check-other-report';
    const originalTransactionID = 'empty-check-original';

    const buildTransaction = (transactionID: string, reportID: string, overrides: Partial<Transaction> = {}): Transaction => ({
        transactionID,
        reportID,
        amount: -5000,
        currency: 'USD',
        created: '2026-10-12',
        merchant: 'Merchant',
        comment: {originalTransactionID, source: CONST.IOU.TYPE.SPLIT},
        ...overrides,
    });

    const toCollection = (transactions: Transaction[]): OnyxCollection<Transaction> =>
        Object.fromEntries(transactions.map((transaction) => [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction]));

    it('returns true when every split in the expense report is removed and the rest go to other reports', () => {
        // Given an expense report holding one split of the expense, and a sibling split on another report
        const allTransactions = toCollection([buildTransaction('removed-split', expenseReportID), buildTransaction('kept-split', otherReportID)]);

        // When only the sibling split on the other report is saved
        const result = willSplitUpdateEmptyExpenseReport(
            expenseReportID,
            originalTransactionID,
            [{transactionID: 'kept-split', amount: 5000, created: '2026-10-12', reportID: otherReportID}],
            allTransactions,
        );

        // Then the expense report is left without transactions, so it has to be removed
        expect(result).toBe(true);
    });

    it('returns false when a saved split stays in the expense report', () => {
        // Given an expense report holding one split of the expense
        const allTransactions = toCollection([buildTransaction('kept-split', expenseReportID), buildTransaction('removed-split', otherReportID)]);

        // When the split that lives in the expense report is kept
        const result = willSplitUpdateEmptyExpenseReport(
            expenseReportID,
            originalTransactionID,
            [{transactionID: 'kept-split', amount: 5000, created: '2026-10-12', reportID: expenseReportID}],
            allTransactions,
        );

        // Then the expense report still has a transaction and must not be removed
        expect(result).toBe(false);
    });

    it('returns false when a saved split has no known destination report', () => {
        // Given an expense report holding one split, and a saved split with neither a reportID nor a live transaction
        const allTransactions = toCollection([buildTransaction('removed-split', expenseReportID)]);

        // When that split is saved - a split without a destination ends up in the expense report
        const result = willSplitUpdateEmptyExpenseReport(expenseReportID, originalTransactionID, [{transactionID: 'new-split', amount: 5000, created: '2026-10-12'}], allTransactions);

        // Then the report is treated as kept alive, so it is never removed by mistake
        expect(result).toBe(false);
    });

    it('returns false when the expense report holds an unrelated active expense', () => {
        // Given an expense report holding a split of this expense and an unrelated expense
        const allTransactions = toCollection([
            buildTransaction('removed-split', expenseReportID),
            buildTransaction('unrelated-expense', expenseReportID, {comment: {}}),
            buildTransaction('kept-split', otherReportID),
        ]);

        // When the split in the expense report is removed
        const result = willSplitUpdateEmptyExpenseReport(
            expenseReportID,
            originalTransactionID,
            [{transactionID: 'kept-split', amount: 5000, created: '2026-10-12', reportID: otherReportID}],
            allTransactions,
        );

        // Then the unrelated expense keeps the report alive
        expect(result).toBe(false);
    });

    it('returns true when the only other expense in the report is already pending deletion', () => {
        // Given an expense report holding a split of this expense and an unrelated expense that was deleted offline
        const allTransactions = toCollection([
            buildTransaction('removed-split', expenseReportID),
            buildTransaction('unrelated-expense', expenseReportID, {comment: {}, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}),
            buildTransaction('kept-split', otherReportID),
        ]);

        // When the split in the expense report is removed
        const result = willSplitUpdateEmptyExpenseReport(
            expenseReportID,
            originalTransactionID,
            [{transactionID: 'kept-split', amount: 5000, created: '2026-10-12', reportID: otherReportID}],
            allTransactions,
        );

        // Then the pending-delete expense doesn't keep the report alive, so navigation and the report removal agree on it
        expect(result).toBe(true);
    });
});

describe('updateSplitTransactions - emptied expense report', () => {
    it('optimistically removes the expense report and its preview when its last split is removed and the remaining split lives on an approved report', async () => {
        // Given an expense split across an approved report and a draft report, each holding one split with a transaction thread
        const chatReportID = 'emptied-report-chat';
        const approvedReportID = 'emptied-report-approved';
        const draftReportID = 'emptied-report-draft';
        const originalTransactionID = 'emptied-report-original';
        const policyID = 'emptied-report-policy';
        const draftReportPreviewActionID = 'emptied-report-draft-preview';
        const buildIOUAction = (reportActionID: string, transactionID: string, reportID: string) =>
            ({
                reportActionID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportID,
                actorAccountID: RORY_ACCOUNT_ID,
                created: DateUtils.getDBTime(),
                childReportID: `${reportActionID}-thread`,
                message: [{type: 'COMMENT', html: '', text: ''}],
                originalMessage: {IOUTransactionID: transactionID, IOUReportID: reportID, amount: 5000, currency: 'USD', type: CONST.IOU.REPORT_ACTION_TYPE.CREATE},
            }) as ReportAction;
        const draftReport: Report = {
            reportID: draftReportID,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID,
            chatReportID,
            parentReportID: chatReportID,
            parentReportActionID: draftReportPreviewActionID,
            ownerAccountID: RORY_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: -5000,
            currency: 'USD',
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {...createRandomPolicy(1), id: policyID, type: CONST.POLICY.TYPE.TEAM});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, {
            reportID: chatReportID,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            policyID,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${approvedReportID}`, {
            reportID: approvedReportID,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID,
            chatReportID,
            parentReportID: chatReportID,
            ownerAccountID: RORY_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            total: -5000,
            currency: 'USD',
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${draftReportID}`, draftReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${approvedReportID}`, {approvedIOU: buildIOUAction('approvedIOU', 'approved-split', approvedReportID)});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${draftReportID}`, {draftIOU: buildIOUAction('draftIOU', 'draft-split', draftReportID)});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, {
            [draftReportPreviewActionID]: {
                reportActionID: draftReportPreviewActionID,
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                childReportID: draftReportID,
                created: DateUtils.getDBTime(),
                message: [{type: 'COMMENT', html: '', text: ''}],
                originalMessage: {linkedReportID: draftReportID},
            } as ReportAction,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, {
            transactionID: originalTransactionID,
            amount: -10000,
            currency: 'USD',
            merchant: 'Merchant',
            created: '2026-10-12',
            reportID: CONST.REPORT.SPLIT_REPORT_ID,
            comment: {},
        });
        for (const [transactionID, reportID] of [
            ['approved-split', approvedReportID],
            ['draft-split', draftReportID],
        ]) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                transactionID,
                amount: -5000,
                currency: 'USD',
                merchant: 'Merchant',
                created: '2026-10-12',
                reportID,
                comment: {originalTransactionID, source: CONST.IOU.TYPE.SPLIT},
            });
        }

        // Hold the request so only the optimistic data is applied, as it is while offline
        mockFetch?.pause?.();
        await waitForBatchedUpdates();

        // When the draft split is removed offline and only the frozen approved split is saved
        updateSplitTransactions({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            shouldFlagNewSplitsForReportTable: true,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: await getOnyxValue(ONYXKEYS.COLLECTION.TRANSACTION),
            reportTransactionsAndViolations: undefined,
            allReportsList: await getOnyxValue(ONYXKEYS.COLLECTION.REPORT),
            reportDrafts: {},
            allReportActionsList: await getOnyxValue(ONYXKEYS.COLLECTION.REPORT_ACTIONS),
            allReportNameValuePairsList: {},
            transactionData: {
                reportID: draftReportID,
                originalTransactionID,
                splitExpenses: [{transactionID: 'approved-split', amount: 5000, created: '2026-10-12', reportID: approvedReportID, isManuallyEdited: true}],
                splitExpensesTotal: 5000,
            },
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: draftReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags: {},
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: draftReport,
            expenseReport: draftReport,
            isOffline: true,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();

        // Then the draft report is removed and its preview is pending deletion, so it can't be opened into a Not Found page
        const draftReportAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${draftReportID}`);
        expect(draftReportAfter?.reportID).toBeFalsy();
        const chatReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`);
        expect(chatReportActions?.[draftReportPreviewActionID]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

        // And the approved report the remaining split lives on stays untouched
        const approvedReportAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${approvedReportID}`);
        expect(approvedReportAfter?.reportID).toBe(approvedReportID);
    });
});

describe('getExpenseReportIDsEmptiedBySplitUpdate', () => {
    const openedReportID = 'emptied-ids-opened-report';
    const otherReportID = 'emptied-ids-other-report';
    const selfDMReportID = 'emptied-ids-self-dm';
    const originalTransactionID = 'emptied-ids-original';

    const buildTransaction = (transactionID: string, reportID: string, overrides: Partial<Transaction> = {}): Transaction => ({
        transactionID,
        reportID,
        amount: -5000,
        currency: 'USD',
        created: '2026-10-12',
        merchant: 'Merchant',
        comment: {originalTransactionID, source: CONST.IOU.TYPE.SPLIT},
        ...overrides,
    });

    const toCollection = (transactions: Transaction[]): OnyxCollection<Transaction> =>
        Object.fromEntries(transactions.map((transaction) => [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction]));

    const reports: OnyxCollection<Report> = {
        [`${ONYXKEYS.COLLECTION.REPORT}${openedReportID}`]: {reportID: openedReportID, type: CONST.REPORT.TYPE.EXPENSE},
        [`${ONYXKEYS.COLLECTION.REPORT}${otherReportID}`]: {reportID: otherReportID, type: CONST.REPORT.TYPE.EXPENSE},
        [`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`]: {reportID: selfDMReportID, type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM},
    };

    it('returns a report other than the opened one when its only split is removed', () => {
        // Given the flow is opened from a report whose split is kept, and another expense report holds only a split that is removed
        const allTransactions = toCollection([buildTransaction('kept-split', openedReportID), buildTransaction('removed-split', otherReportID)]);

        // When only the split on the opened report is saved
        const result = getExpenseReportIDsEmptiedBySplitUpdate(
            openedReportID,
            originalTransactionID,
            [{transactionID: 'kept-split', amount: 5000, created: '2026-10-12', reportID: openedReportID}],
            allTransactions,
            reports,
        );

        // Then the other report is emptied too, so it has to be removed instead of being left with a pending-delete split
        expect(result).toEqual([otherReportID]);
    });

    it('returns a report a split is moved out of when nothing else is left in it', () => {
        // Given two splits on the opened report and one on another expense report
        const allTransactions = toCollection([
            buildTransaction('first-split', openedReportID),
            buildTransaction('second-split', openedReportID),
            buildTransaction('moved-split', otherReportID),
        ]);

        // When the split on the other report is moved into the opened report
        const result = getExpenseReportIDsEmptiedBySplitUpdate(
            openedReportID,
            originalTransactionID,
            [
                {transactionID: 'first-split', amount: 5000, created: '2026-10-12', reportID: openedReportID},
                {transactionID: 'second-split', amount: 5000, created: '2026-10-12', reportID: openedReportID},
                {transactionID: 'moved-split', amount: 5000, created: '2026-10-12', reportID: openedReportID},
            ],
            allTransactions,
            reports,
        );

        // Then the report it was moved out of is emptied
        expect(result).toEqual([otherReportID]);
    });

    it('never returns a report that is not an expense report', () => {
        // Given the flow is opened from a report whose split is kept, and a split in the selfDM that is removed
        const allTransactions = toCollection([buildTransaction('kept-split', openedReportID), buildTransaction('self-dm-split', selfDMReportID)]);

        // When only the split on the opened report is saved
        const result = getExpenseReportIDsEmptiedBySplitUpdate(
            openedReportID,
            originalTransactionID,
            [{transactionID: 'kept-split', amount: 5000, created: '2026-10-12', reportID: openedReportID}],
            allTransactions,
            reports,
        );

        // Then the selfDM is left alone, because removing it would drop the user's whole selfDM chat
        expect(result).toEqual([]);
    });
});

describe('updateSplitTransactions - emptied expense reports', () => {
    const chatReportID = 'emptied-reports-chat';
    const policyID = 'emptied-reports-policy';
    const originalTransactionID = 'emptied-reports-original';

    const buildExpenseReport = (reportID: string, overrides: Partial<Report> = {}): Report => ({
        reportID,
        type: CONST.REPORT.TYPE.EXPENSE,
        policyID,
        chatReportID,
        parentReportID: chatReportID,
        parentReportActionID: `${reportID}-preview`,
        ownerAccountID: RORY_ACCOUNT_ID,
        stateNum: CONST.REPORT.STATE_NUM.OPEN,
        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        total: -5000,
        currency: 'USD',
        ...overrides,
    });

    const buildIOUAction = (reportActionID: string, transactionID: string, reportID: string) =>
        ({
            reportActionID,
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            reportID,
            actorAccountID: RORY_ACCOUNT_ID,
            created: DateUtils.getDBTime(),
            childReportID: `${reportActionID}-thread`,
            message: [{type: 'COMMENT', html: '', text: ''}],
            originalMessage: {IOUTransactionID: transactionID, IOUReportID: reportID, amount: 5000, currency: 'USD', type: CONST.IOU.REPORT_ACTION_TYPE.CREATE},
        }) as ReportAction;

    // Stores a workspace chat, the given expense reports with their previews, the original expense, and one split per
    // [transactionID, reportID] pair, plus any extra transactions.
    const setUpSplitAcrossReports = async (expenseReports: Report[], splits: Array<[string, string]>, extraTransactions: Transaction[] = []) => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {...createRandomPolicy(1), id: policyID, type: CONST.POLICY.TYPE.TEAM});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, {
            reportID: chatReportID,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            policyID,
        });
        const previewActions: Record<string, ReportAction> = {};
        for (const expenseReport of expenseReports) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            previewActions[`${expenseReport.reportID}-preview`] = {
                reportActionID: `${expenseReport.reportID}-preview`,
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                childReportID: expenseReport.reportID,
                created: DateUtils.getDBTime(),
                message: [{type: 'COMMENT', html: '', text: ''}],
                originalMessage: {linkedReportID: expenseReport.reportID},
            } as ReportAction;
        }
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, previewActions);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, {
            transactionID: originalTransactionID,
            amount: -15000,
            currency: 'USD',
            merchant: 'Merchant',
            created: '2026-10-12',
            reportID: CONST.REPORT.SPLIT_REPORT_ID,
            comment: {},
        });
        for (const [transactionID, reportID] of splits) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {[`${transactionID}-iou`]: buildIOUAction(`${transactionID}-iou`, transactionID, reportID)});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                transactionID,
                amount: -5000,
                currency: 'USD',
                merchant: 'Merchant',
                created: '2026-10-12',
                reportID,
                comment: {originalTransactionID, source: CONST.IOU.TYPE.SPLIT},
            });
        }
        for (const transaction of extraTransactions) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
        }

        // Hold the request so only the optimistic data is applied, as it is while offline
        mockFetch?.pause?.();
        await waitForBatchedUpdates();
    };

    const saveSplits = async (openedFromReport: Report, splitExpenses: SplitExpense[]) => {
        updateSplitTransactions({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            shouldFlagNewSplitsForReportTable: true,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: await getOnyxValue(ONYXKEYS.COLLECTION.TRANSACTION),
            reportTransactionsAndViolations: undefined,
            allReportsList: await getOnyxValue(ONYXKEYS.COLLECTION.REPORT),
            reportDrafts: {},
            allReportActionsList: await getOnyxValue(ONYXKEYS.COLLECTION.REPORT_ACTIONS),
            allReportNameValuePairsList: {},
            transactionData: {
                reportID: openedFromReport.reportID,
                originalTransactionID,
                splitExpenses,
                splitExpensesTotal: splitExpenses.reduce((total, splitExpense) => total + splitExpense.amount, 0),
            },
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: openedFromReport,
            firstIOU: undefined,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags: {},
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: openedFromReport,
            expenseReport: openedFromReport,
            isOffline: true,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });
        await waitForBatchedUpdates();
    };

    it('removes the opened report on a reverse split when the only other expense left in it is pending deletion', async () => {
        // Given report A holds one split and an unrelated expense that was deleted offline, and report B holds the other split
        const reportA = buildExpenseReport('emptied-reports-reverse-a');
        const reportB = buildExpenseReport('emptied-reports-reverse-b');
        await setUpSplitAcrossReports(
            [reportA, reportB],
            [
                ['reverse-split-a', reportA.reportID],
                ['reverse-split-b', reportB.reportID],
            ],
            [
                {
                    transactionID: 'reverse-deleted-expense',
                    reportID: reportA.reportID,
                    amount: -1000,
                    currency: 'USD',
                    created: '2026-10-12',
                    merchant: 'Merchant',
                    comment: {},
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                },
            ],
        );

        // When the flow is opened from report A and only the split on report B is saved, which reverses the split
        await saveSplits(reportA, [{transactionID: 'reverse-split-b', amount: 5000, created: '2026-10-12', reportID: reportB.reportID, isManuallyEdited: true}]);

        // Then report A is removed with its preview, matching the navigation that already sent the user to the workspace chat
        const reportAAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportA.reportID}`);
        expect(reportAAfter?.reportID).toBeFalsy();
        const chatReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`);
        expect(chatReportActions?.[`${reportA.reportID}-preview`]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

        // And report B, where the expense is restored, stays
        const reportBAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportB.reportID}`);
        expect(reportBAfter?.reportID).toBe(reportB.reportID);
    });

    it('removes another report the split is removed from, not only the report the flow was opened from', async () => {
        // Given an expense split across reports A, B and an approved report C, one split each
        const reportA = buildExpenseReport('emptied-reports-multi-a');
        const reportB = buildExpenseReport('emptied-reports-multi-b');
        const reportC = buildExpenseReport('emptied-reports-multi-c', {stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED});
        await setUpSplitAcrossReports(
            [reportA, reportB, reportC],
            [
                ['multi-split-a', reportA.reportID],
                ['multi-split-b', reportB.reportID],
                ['multi-split-c', reportC.reportID],
            ],
        );

        // When the flow is opened from report B and the split on report A is removed
        await saveSplits(reportB, [
            {transactionID: 'multi-split-b', amount: 5000, created: '2026-10-12', reportID: reportB.reportID, isManuallyEdited: true},
            {transactionID: 'multi-split-c', amount: 5000, created: '2026-10-12', reportID: reportC.reportID, isManuallyEdited: true},
        ]);

        // Then report A is removed with its preview, so it can't be opened into a Not Found page
        const reportAAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportA.reportID}`);
        expect(reportAAfter?.reportID).toBeFalsy();
        const chatReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`);
        expect(chatReportActions?.[`${reportA.reportID}-preview`]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

        // And reports B and C, which still hold a split, stay
        const reportBAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportB.reportID}`);
        expect(reportBAfter?.reportID).toBe(reportB.reportID);
        const reportCAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportC.reportID}`);
        expect(reportCAfter?.reportID).toBe(reportC.reportID);
    });

    it('keeps a split whose amount changes on its own report instead of the latest report of the workspace chat', async () => {
        // Given an expense split across reports A, B and C, where C is the latest open report of the workspace chat
        const reportA = buildExpenseReport('emptied-reports-amount-a');
        const reportB = buildExpenseReport('emptied-reports-amount-b');
        const reportC = buildExpenseReport('emptied-reports-amount-c');
        await setUpSplitAcrossReports(
            [reportA, reportB, reportC],
            [
                ['amount-split-a', reportA.reportID],
                ['amount-split-b', reportB.reportID],
                ['amount-split-c', reportC.reportID],
            ],
        );
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, {ownerAccountID: RORY_ACCOUNT_ID, iouReportID: reportC.reportID});
        await waitForBatchedUpdates();

        // When the flow is opened from report B and the split on report A is removed, so its amount goes to the other splits
        await saveSplits(reportB, [
            {transactionID: 'amount-split-b', amount: 7500, created: '2026-10-12', isManuallyEdited: true},
            {transactionID: 'amount-split-c', amount: 7500, created: '2026-10-12', isManuallyEdited: true},
        ]);

        // Then the split on report B stays there, rather than moving to report C, which the workspace chat points to
        const splitB = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}amount-split-b`);
        expect(splitB?.reportID).toBe(reportB.reportID);
        const splitC = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}amount-split-c`);
        expect(splitC?.reportID).toBe(reportC.reportID);

        // And each report total reflects only its own split's new amount
        const reportBAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportB.reportID}`);
        expect(reportBAfter?.total).toBe(-7500);
        const reportCAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportC.reportID}`);
        expect(reportCAfter?.total).toBe(-7500);
    });
});

describe('setDraftSplitTransaction', () => {
    const splitTransactionID = '1';
    const splitPolicyID = '2';
    const category = 'Advertising';
    const ruleTaxCode = 'id_TAX_RATE_1';

    const buildSplitPolicy = (): Policy => ({...createRandomPolicy(Number(splitPolicyID)), taxRates: CONST.DEFAULT_TAX, tax: {trackingEnabled: true}, areRulesEnabled: true});

    const buildSplitDraft = (): Transaction => ({...createRandomTransaction(1), taxCode: 'id_TAX_EXEMPT', taxAmount: 0, amount: 100});

    it('uses the caller translator for pending route edits in a split draft', async () => {
        // Given a draft and a translator whose output differs from the global locale
        const translate = jest.fn(() => 'Split pending label');
        const draftTransaction = {...buildSplitDraft(), comment: {waypoints: {}}};

        // When an edited waypoint has no resolved route
        setDraftSplitTransaction(translate, splitTransactionID, draftTransaction, {waypoints: {waypoint0: {address: 'New destination'}}}, getCurrencyDecimalsLocal, getCurrencySymbolLocal);
        await waitForBatchedUpdates();

        // Then the stored draft uses the caller's pending label
        const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${splitTransactionID}`);
        expect(translate).toHaveBeenCalledWith('iou.fieldPending');
        expect(updatedTransaction?.modifiedMerchant).toBe('Split pending label');
    });

    it('writes the tax the category rule asks for', async () => {
        // Given a split draft on a policy whose expense default puts a tax rate on the category
        const policy = buildSplitPolicy();
        const draftTransaction = buildSplitDraft();
        const rules = createCategoryTaxRulesCollection(splitPolicyID, category, ruleTaxCode);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${splitTransactionID}`, draftTransaction);

        // When that category is written to the split
        setDraftSplitTransaction(translateLocal, splitTransactionID, draftTransaction, {category}, getCurrencyDecimalsLocal, getCurrencySymbolLocal, policy, undefined, undefined, rules);
        await waitForBatchedUpdates();

        // Then the rule's rate is on the draft, because a split is sent with whatever tax it holds
        const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${splitTransactionID}`);
        expect(updatedTransaction?.taxCode).toBe(ruleTaxCode);
        expect(updatedTransaction?.taxAmount).toBe(5);
    });

    it('leaves the tax alone when Rules is off', async () => {
        // Given a split draft on a workspace with Rules off that still holds a rule setting a rate for the category
        const policy = {...buildSplitPolicy(), areRulesEnabled: false};
        const draftTransaction = buildSplitDraft();
        const rules = createCategoryTaxRulesCollection(splitPolicyID, category, ruleTaxCode);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${splitTransactionID}`, draftTransaction);

        // When that category is written to the split
        setDraftSplitTransaction(translateLocal, splitTransactionID, draftTransaction, {category}, getCurrencyDecimalsLocal, getCurrencySymbolLocal, policy, undefined, undefined, rules);
        await waitForBatchedUpdates();

        // Then the rule is ignored and the existing tax is kept, matching the server which ignores rules while Rules is off
        const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${splitTransactionID}`);
        expect(updatedTransaction?.taxCode).toBe('id_TAX_EXEMPT');
        expect(updatedTransaction?.taxAmount).toBe(0);
    });

    it('falls back to the workspace default when the new category has no rule', async () => {
        // Given a split draft carrying a rate an expense default put there, moved to a category no rule names
        const policy = buildSplitPolicy();
        const draftTransaction = {...buildSplitDraft(), taxCode: ruleTaxCode, taxAmount: 5};
        const rules = createCategoryTaxRulesCollection(splitPolicyID, category, ruleTaxCode);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${splitTransactionID}`, draftTransaction);

        // When the other category is written to the split
        setDraftSplitTransaction(
            translateLocal,
            splitTransactionID,
            draftTransaction,
            {category: 'Benefits'},
            getCurrencyDecimalsLocal,
            getCurrencySymbolLocal,
            policy,
            undefined,
            undefined,
            rules,
        );
        await waitForBatchedUpdates();

        // Then the workspace default replaces it, so the split does not keep the rate the previous category asked for
        const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${splitTransactionID}`);
        expect(updatedTransaction?.taxCode).toBe('id_TAX_EXEMPT');
        expect(updatedTransaction?.taxAmount).toBe(0);
    });

    it('leaves the tax alone when the only tax rule matches on more than the category', async () => {
        // Given a split draft on a policy whose only tax rule also matches on a merchant, so no category owns a rate
        const policy = buildSplitPolicy();
        const draftTransaction = {...buildSplitDraft(), taxCode: ruleTaxCode, taxAmount: 5};
        const rules = createCategoryTaxRulesCollection(splitPolicyID, category, ruleTaxCode, 'Uber');
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${splitTransactionID}`, draftTransaction);

        // When another category is written to the split
        setDraftSplitTransaction(
            translateLocal,
            splitTransactionID,
            draftTransaction,
            {category: 'Benefits'},
            getCurrencyDecimalsLocal,
            getCurrencySymbolLocal,
            policy,
            undefined,
            undefined,
            rules,
        );
        await waitForBatchedUpdates();

        // Then the rate is kept, because a category change says nothing about a rule the category does not own
        const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${splitTransactionID}`);
        expect(updatedTransaction?.taxCode).toBe(ruleTaxCode);
        expect(updatedTransaction?.taxAmount).toBe(5);
    });

    it('leaves the tax alone when the policy has no expense default', async () => {
        // Given a split draft on a policy with no expense defaults at all
        const policy = buildSplitPolicy();
        const draftTransaction = buildSplitDraft();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${splitTransactionID}`, draftTransaction);

        // When a category is written to the split
        setDraftSplitTransaction(translateLocal, splitTransactionID, draftTransaction, {category}, getCurrencyDecimalsLocal, getCurrencySymbolLocal, policy, undefined, undefined, {});
        await waitForBatchedUpdates();

        // Then the tax it already carried is kept, since no rule asked for a different one
        const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${splitTransactionID}`);
        expect(updatedTransaction?.taxCode).toBe('id_TAX_EXEMPT');
        expect(updatedTransaction?.taxAmount).toBe(0);
    });

    it('leaves the tax alone when the category is not the field being changed', async () => {
        // Given a split draft on a policy whose expense default puts a tax rate on a category
        const policy = buildSplitPolicy();
        const draftTransaction = buildSplitDraft();
        const rules = createCategoryTaxRulesCollection(splitPolicyID, category, ruleTaxCode);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${splitTransactionID}`, draftTransaction);

        // When a field other than the category is written
        setDraftSplitTransaction(
            translateLocal,
            splitTransactionID,
            draftTransaction,
            {comment: 'Updated'},
            getCurrencyDecimalsLocal,
            getCurrencySymbolLocal,
            policy,
            undefined,
            undefined,
            rules,
        );
        await waitForBatchedUpdates();

        // Then the rate is left as it was, because no category change can have brought a different rule into play
        const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${splitTransactionID}`);
        expect(updatedTransaction?.taxCode).toBe('id_TAX_EXEMPT');
        expect(updatedTransaction?.taxAmount).toBe(0);
    });

    it('clears the draft when there is no split draft to start from', async () => {
        // Given a split draft that already exists for the transaction
        const transactionID = 'no-draft-base';
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`, createRandomTransaction(1));
        await waitForBatchedUpdates();

        // When a caller passes no transaction to start from
        setDraftSplitTransaction(translateLocal, transactionID, undefined, {category: 'Advertising'}, getCurrencyDecimalsLocal, getCurrencySymbolLocal);

        await waitForBatchedUpdates();

        // Then the action no longer falls back by itself, so the null merge clears the draft
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`)).toBeFalsy();
    });

    it('remembers whether the merchant was typed, which the expense edit itself does not carry', async () => {
        // Given a split draft whose merchant the user never typed
        const transactionID = 'typed-merchant';
        const draftTransaction = createRandomTransaction(1);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`, draftTransaction);
        await waitForBatchedUpdates();

        // When the user types a merchant, and later clears it again
        setDraftSplitTransaction(translateLocal, transactionID, draftTransaction, {merchant: '(none)', isMerchantSet: true}, getCurrencyDecimalsLocal, getCurrencySymbolLocal);
        await waitForBatchedUpdates();
        const typedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`);
        setDraftSplitTransaction(translateLocal, transactionID, typedDraft, {merchant: '', isMerchantSet: false}, getCurrencyDecimalsLocal, getCurrencySymbolLocal);
        await waitForBatchedUpdates();
        const clearedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`);

        // Then the draft records each state, so a placeholder the user typed can be told apart from one the split was seeded with
        expect(typedDraft?.modifiedMerchant).toBe('(none)');
        expect(typedDraft?.isMerchantSet).toBe(true);
        expect(clearedDraft?.isMerchantSet).toBe(false);
    });
});
