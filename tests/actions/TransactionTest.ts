/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import {renderHook, waitFor} from '@testing-library/react-native';

import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import useChangeTransactionsReportReports from '@hooks/useChangeTransactionsReportReports';
import useOnyx from '@hooks/useOnyx';

import {putOnHold} from '@libs/actions/IOU/Hold';
import {requestMoney, trackExpense} from '@libs/actions/IOU/TrackExpense';
import initOnyxDerivedValues from '@libs/actions/OnyxDerived';
import {createWorkspace, generatePolicyID, setWorkspaceApprovalMode} from '@libs/actions/Policy/Policy';
import {createNewReport} from '@libs/actions/Report';
import '@libs/actions/IOU/MoneyRequest';
import type * as PolicyUtils from '@libs/PolicyUtils';
import {getOriginalMessage, isDeletedAction, isMoneyRequestAction, shouldReportActionBeVisible} from '@libs/ReportActionsUtils';
import {buildOptimisticActionableTrackExpenseWhisper, buildOptimisticIOUReportAction, getReportOrDraftReport} from '@libs/ReportUtils';
import {buildCannedSearchQuery, buildSearchQueryJSON} from '@libs/SearchQueryUtils';
import {buildSpecificGroupQuery} from '@libs/SearchUIUtils';

import updateSplitTransactionsFromSplitExpensesFlow from '@pages/iou/updateSplitTransactionsFromSplitExpensesFlow';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import DateUtils from '@src/libs/DateUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardList, PersonalDetailsList, Policy, Report, ReportActions, ReportNameValuePairs} from '@src/types/onyx';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type ReportAction from '@src/types/onyx/ReportAction';
import type Transaction from '@src/types/onyx/Transaction';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {format} from 'date-fns';
import Onyx from 'react-native-onyx';
import {createCashCard} from 'tests/utils/collections/card';
import createRandomReportAction from 'tests/utils/collections/reportActions';

import {
    changeTransactionsReport as changeTransactionsReportAction,
    clearError,
    getChangeTransactionsReportOnyxData,
    getLastFailedModifiedExpense,
    undeleteTransactions as undeleteTransactionsAction,
} from '../../src/libs/actions/Transaction';
import {CAROUSEL_SOURCE, clearActiveTransactionIDs, setActiveTransactionIDs} from '../../src/libs/actions/TransactionThreadNavigation';
import currencyList from '../unit/currencyList.json';
import createPersonalDetails from '../utils/collections/personalDetails';
import createRandomPolicy from '../utils/collections/policies';
import {createRandomReport} from '../utils/collections/reports';
import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import {formatPhoneNumber, getCurrencyDecimalsLocal, getCurrencySymbolLocal, getGlobalFetchMock, getOnyxData, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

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
    getIsFullscreenPreInsertedUnderRHP: jest.fn(() => false),
    clearFullscreenPreInsertedFlag: jest.fn(),
    revealRouteBeforeDismissingModal: jest.fn(),
    navigationRef: {
        getRootState: jest.fn(),
        isReady: jest.fn(() => true),
    },
}));

jest.mock('@react-navigation/native');

jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => jest.fn());
jest.mock('@libs/Navigation/helpers/isReportTopmostSplitNavigator', () => jest.fn());
jest.mock('@libs/API/writeWhenReady');
jest.mock('@hooks/useCardFeedsForDisplay', () => jest.fn(() => ({defaultCardFeed: null, cardFeedsByPolicy: {}})));

const unapprovedCashHash = 71801560;
const unapprovedCashSimilarSearchHash = 1832274510;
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
            similarSearchHash: unapprovedCashSimilarSearchHash,
            sortBy: 'tag',
            sortOrder: 'asc',
        })),
        buildCannedSearchQuery: jest.fn(),
    };
});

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
const RORY_CASH_CARD_ID = 777;
const RORY_PERSONAL_DETAILS_BY_LOGINS: PersonalDetailsByLogin = {
    [RORY_EMAIL]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
};
const CARLOS_PERSONAL_DETAILS_BY_LOGINS: PersonalDetailsByLogin = {
    [CARLOS_EMAIL]: {accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL},
};

type LegacyChangeTransactionsReportProps = Omit<
    Parameters<typeof changeTransactionsReportAction>[0],
    | 'transactions'
    | 'allTransactionViolation'
    | 'personalPolicyOutputCurrency'
    | 'selfDMReportActions'
    | 'delegateAccountID'
    | 'getCurrencyDecimals'
    | 'getCurrencySymbol'
    | 'rules'
    | 'personalDetailsByLogins'
> & {
    allTransactions: OnyxCollection<Transaction>;
    transactionViolations: Parameters<typeof changeTransactionsReportAction>[0]['allTransactionViolation'];
    personalPolicyOutputCurrency?: string;
    selfDMReportActions?: OnyxEntry<ReportActions>;
    isTrackIntentUser: boolean | undefined;
};

function changeTransactionsReport({allTransactions, transactionIDs, transactionViolations, personalPolicyOutputCurrency, selfDMReportActions, ...rest}: LegacyChangeTransactionsReportProps) {
    const transactions = transactionIDs.map((id) => allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${id}`]).filter((transaction): transaction is Transaction => !!transaction);
    changeTransactionsReportAction({
        transactionIDs,
        transactions,
        allTransactionViolation: transactionViolations,
        personalPolicyOutputCurrency,
        selfDMReportActions,
        delegateAccountID: undefined,
        getCurrencyDecimals: getCurrencyDecimalsLocal,
        getCurrencySymbol: getCurrencySymbolLocal,
        rules: undefined,
        personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
        ...rest,
    });
}

const getTransactionAndExpenseReports = (reportID: string) => {
    const transactionReport = getReportOrDraftReport({reportID});
    const parentTransactionReport = getReportOrDraftReport({reportID: transactionReport?.parentReportID});
    const expenseReport = transactionReport?.type === CONST.REPORT.TYPE.EXPENSE ? transactionReport : parentTransactionReport;
    return {transactionReport, expenseReport};
};

function createCurrentUserPersonalDetails(email: string, accountID: number): CurrentUserPersonalDetails {
    return {
        ...createPersonalDetails(accountID),
        login: email,
        email,
        displayName: email,
        avatar: 'https://example.com/avatar.jpg',
    };
}
OnyxUpdateManager();
describe('actions/Transaction', () => {
    const currentUserPersonalDetails: CurrentUserPersonalDetails = createCurrentUserPersonalDetails(RORY_EMAIL, RORY_ACCOUNT_ID);

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.SESSION]: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                [ONYXKEYS.CURRENCY_LIST]: currencyList,
            },
        });
        initOnyxDerivedValues();
        IntlStore.load(CONST.LOCALES.EN);
        return waitForBatchedUpdates();
    });

    beforeEach(() => {
        jest.clearAllTimers();
        global.fetch = getGlobalFetchMock();
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('clearError', () => {
        it('should clear the reject error reported against an expense that had already moved', async () => {
            const transactionID = 'transaction-with-reject-error';
            const errorTimestamp = '1770000000000000';

            // Given: An expense carrying a reject error from the server alongside an unrelated route error
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                transactionID,
                errors: {[errorTimestamp]: 'Something went wrong'},
                errorFields: {
                    reject: {[errorTimestamp]: 'The expense has already been moved or rejected.'},
                    route: {[errorTimestamp]: 'Route error'},
                },
            });
            await waitForBatchedUpdates();

            // When: The error is dismissed
            clearError(transactionID);
            await waitForBatchedUpdates();

            // Then: The reject field is cleared along with the errors already covered
            const transaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(transaction?.errors).toBeFalsy();
            expect(transaction?.errorFields?.reject).toBeFalsy();
            expect(transaction?.errorFields?.route).toBeFalsy();
        });
    });

    describe('getLastFailedModifiedExpense', () => {
        const THREAD_REPORT_ID = 'threadWithAmountEdit';
        const EDIT_ACTION_ID = '1';
        const EDIT_ERROR_TIMESTAMP = '1770000000000000';
        const buildAmountEdit = (errors?: Record<string, string>) =>
            createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE>>({
                reportActionID: EDIT_ACTION_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                message: {oldAmount: 1000, oldCurrency: CONST.CURRENCY.USD, amount: 1500, currency: CONST.CURRENCY.USD},
                ...(errors && {errors}),
            });

        it('returns nothing when the latest edit was saved', async () => {
            // Given the expense's latest edit, from $10 to $15, was accepted by the server
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${THREAD_REPORT_ID}`, {[EDIT_ACTION_ID]: buildAmountEdit()});
            await waitForBatchedUpdates();

            // When an unrelated error on the expense is dismissed and the edit to revert is looked up
            const lastFailedEdit = getLastFailedModifiedExpense(THREAD_REPORT_ID);

            // Then nothing is returned, because reverting a saved edit would show $10 while the server has $15
            expect(lastFailedEdit).toBeUndefined();
        });

        it('returns the latest edit when it failed', async () => {
            // Given the expense's latest edit failed, so its action carries the edit error
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${THREAD_REPORT_ID}`, {
                [EDIT_ACTION_ID]: buildAmountEdit({[EDIT_ERROR_TIMESTAMP]: 'Unexpected error editing this expense.'}),
            });
            await waitForBatchedUpdates();

            // When the edit error is dismissed and the edit to revert is looked up
            const lastFailedEdit = getLastFailedModifiedExpense(THREAD_REPORT_ID);

            // Then the failed edit is returned, so its amount can be reverted to the one the server still has
            expect(lastFailedEdit).toEqual(expect.objectContaining({oldAmount: 1000, oldCurrency: CONST.CURRENCY.USD}));
        });
    });

    describe('changeTransactionsReport', () => {
        it('uses the supplied cards before the lazy Search subscription is ready', async () => {
            // Given a cardholder differs from the actor and both report owners, with cards already available to the move.
            const cardID = 999;
            jest.mocked(buildCannedSearchQuery).mockReturnValue('');
            const sourceReport: Report = {...createRandomReport(901), reportID: '901', ownerAccountID: 500, type: CONST.REPORT.TYPE.EXPENSE};
            const destinationReport: Report = {...createRandomReport(902), reportID: '902', ownerAccountID: 600, type: CONST.REPORT.TYPE.EXPENSE};
            const transaction: Transaction = {
                transactionID: 'cold-card-move',
                reportID: sourceReport.reportID,
                amount: -1234,
                currency: 'USD',
                merchant: 'Card move',
                created: '2026-12-20',
                cardID,
                comment: {comment: ''},
            };
            const queries = ['type:expense from:200', 'type:expense from!=200', 'type:expense from:400', 'type:expense groupBy:from from!=3'].map((inputQuery) => {
                const query = buildSearchQueryJSON(inputQuery);
                if (!query) {
                    throw new Error('Expected a valid card search');
                }
                return {query, inputQuery};
            });
            await Onyx.set(ONYXKEYS.SESSION, {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL});
            for (const {query, inputQuery} of queries) {
                await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}`, {search: {hash: query.hash, type: query.type, inputQuery}});
            }
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${sourceReport.reportID}`, {
                cardAction: createMock<ReportAction>({
                    reportActionID: 'cardAction',
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    actorAccountID: 400,
                    originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: transaction.transactionID},
                }),
            });
            await waitForBatchedUpdates();

            // When the real move builder runs without any card-list subscription delivery.
            const result = getChangeTransactionsReportOnyxData({
                transactionIDs: [transaction.transactionID],
                transactions: [transaction],
                accountID: RORY_ACCOUNT_ID,
                email: RORY_EMAIL,
                newReport: destinationReport,
                reports: {[`${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`]: sourceReport},
                policy: undefined,
                policyTagList: {},
                rules: undefined,
                cardList: createMock<CardList>({[cardID]: {cardID, accountID: 200, bank: CONST.EXPENSIFY_CARD.BANK}}),
                isTrackIntentUser: false,
                isASAPSubmitBetaEnabled: false,
                personalPolicyOutputCurrency: 'USD',
                selfDMReportActions: undefined,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                isVendorMatchingBetaEnabled: false,
                currentUserPersonalDetails: createCurrentUserPersonalDetails(RORY_EMAIL, RORY_ACCOUNT_ID),
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            });

            // Then both the list and group drill-down use the holder, not an actor or owner fallback.
            const updates = result?.optimisticData ?? [];
            expect(updates.some((update) => update.key === `${ONYXKEYS.COLLECTION.SNAPSHOT}${queries[0].query.hash}`)).toBe(true);
            expect(updates.some((update) => update.key === `${ONYXKEYS.COLLECTION.SNAPSHOT}${queries[1].query.hash}`)).toBe(false);
            expect(updates.some((update) => update.key === `${ONYXKEYS.COLLECTION.SNAPSHOT}${queries[2].query.hash}`)).toBe(false);
            const child = buildSpecificGroupQuery(queries[3].query, CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, 200);
            expect(updates.find((update) => update.key === `${ONYXKEYS.COLLECTION.SNAPSHOT}${child?.hash}`)?.value).toHaveProperty([
                'data',
                `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
            ]);
        });

        it.each([
            {sourceOwner: 200, destinationOwner: 500, expectedOwner: 200},
            {sourceOwner: undefined, destinationOwner: 200, expectedOwner: 200},
            {sourceOwner: undefined, destinationOwner: undefined, expectedOwner: RORY_ACCOUNT_ID},
        ])('keeps fallback action and cached From searches on owner $expectedOwner', async ({sourceOwner, destinationOwner, expectedOwner}) => {
            // Given an admin moving a manual expense without its original IOU action cached
            jest.mocked(buildCannedSearchQuery).mockReturnValue('');
            const sourceReport: Report = {...createRandomReport(901), reportID: '901', ownerAccountID: sourceOwner, type: CONST.REPORT.TYPE.EXPENSE};
            const destinationReport: Report = {...createRandomReport(902), reportID: '902', ownerAccountID: destinationOwner, type: CONST.REPORT.TYPE.EXPENSE};
            const transaction: Transaction = {
                transactionID: 'missing-action-move',
                reportID: sourceReport.reportID,
                amount: -1234,
                currency: 'USD',
                merchant: 'Fallback owner',
                created: '2026-12-20',
                comment: {comment: ''},
            };
            const queries = [`type:expense from:${expectedOwner}`, `type:expense from!=${expectedOwner}`, `type:expense groupBy:from from!=999`].map((inputQuery) => {
                const query = buildSearchQueryJSON(inputQuery);
                if (!query) {
                    throw new Error('Expected a valid From query');
                }
                return {query, inputQuery};
            });
            await Onyx.set(ONYXKEYS.SESSION, {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL});
            for (const {query, inputQuery} of queries) {
                await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}`, {search: {hash: query.hash, type: query.type, inputQuery}});
            }
            await waitForBatchedUpdates();

            // When the real move builder must create its fallback action
            const result = getChangeTransactionsReportOnyxData({
                transactionIDs: [transaction.transactionID],
                transactions: [transaction],
                accountID: RORY_ACCOUNT_ID,
                email: RORY_EMAIL,
                newReport: destinationReport,
                reports: {[`${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`]: sourceReport},
                policy: undefined,
                policyTagList: {},
                rules: undefined,
                cardList: undefined,
                isTrackIntentUser: false,
                isASAPSubmitBetaEnabled: false,
                personalPolicyOutputCurrency: 'USD',
                selfDMReportActions: undefined,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                isVendorMatchingBetaEnabled: false,
                currentUserPersonalDetails: createCurrentUserPersonalDetails(RORY_EMAIL, RORY_ACCOUNT_ID),
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            });

            // Then the action, matching list and grouped drill-down agree, without leaking into the exclusion
            expect(result).toBeDefined();
            const updates = result?.optimisticData ?? [];
            const destinationActions = updates.find((update) => update.key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${destinationReport.reportID}`);
            expect(
                Object.values(destinationActions?.value ?? {}).some(
                    (action: unknown) => typeof action === 'object' && action && 'actorAccountID' in action && action.actorAccountID === expectedOwner,
                ),
            ).toBe(true);
            expect(updates.some((update) => update.key === `${ONYXKEYS.COLLECTION.SNAPSHOT}${queries[0].query.hash}`)).toBe(true);
            expect(updates.some((update) => update.key === `${ONYXKEYS.COLLECTION.SNAPSHOT}${queries[1].query.hash}`)).toBe(false);
            const childQuery = buildSpecificGroupQuery(queries[2].query, CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, expectedOwner);
            expect(updates.find((update) => update.key === `${ONYXKEYS.COLLECTION.SNAPSHOT}${childQuery?.hash}`)?.value).toHaveProperty([
                'data',
                `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
            ]);
        });

        it('should set the correct optimistic onyx data for reporting a tracked expense', async () => {
            let personalDetailsList: OnyxEntry<PersonalDetailsList>;
            let expenseReport: OnyxEntry<Report>;
            let transaction: OnyxEntry<Transaction>;
            let allTransactions: OnyxCollection<Transaction> = {};

            // Given a signed in account, which owns a workspace, and has a policy expense chat
            Onyx.set(ONYXKEYS.SESSION, {email: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID});
            const creatorPersonalDetails = personalDetailsList?.[CARLOS_ACCOUNT_ID] ?? {accountID: CARLOS_ACCOUNT_ID};

            const policyID = generatePolicyID();
            const mockPolicy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM, "Carlos's Workspace"),
                id: policyID,
                outputCurrency: CONST.CURRENCY.USD,
                owner: CARLOS_EMAIL,
                ownerAccountID: CARLOS_ACCOUNT_ID,
                pendingAction: undefined,
            };

            await waitForBatchedUpdates();

            createNewReport({
                ownerPersonalDetails: creatorPersonalDetails,
                hasViolations: true,
                isASAPSubmitBetaEnabled: false,
                policy: mockPolicy,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
                personalDetailsByLogins: CARLOS_PERSONAL_DETAILS_BY_LOGINS,
            });
            // Create a tracked expense
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: '10',
            };

            const amount = 100;

            const recentWaypoints = (await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS)) ?? [];

            trackExpense({
                existingTransactionDraft: undefined,
                personalDetailsByLogins: {},
                isDraftChatReport: false,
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
                    amount,
                    currency: CONST.CURRENCY.USD,
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    merchant: 'merchant',
                    billable: false,
                    reimbursable: false,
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
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                rules: undefined,
            });
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (transactions) => {
                    transaction = Object.values(transactions ?? {}).find((t) => !!t);
                    allTransactions = transactions;
                },
            });

            await getOnyxData({
                key: ONYXKEYS.COLLECTION.REPORT,
                callback: (allReports) => {
                    expenseReport = Object.values(allReports ?? {}).find((r) => r?.type === CONST.REPORT.TYPE.EXPENSE);
                },
            });

            let iouReportActionOnSelfDMReport: OnyxEntry<ReportAction>;
            let trackExpenseActionableWhisper: OnyxEntry<ReportAction>;
            let selfDMReportActions: OnyxEntry<ReportActions>;

            await getOnyxData({
                key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                callback: (allReportActions) => {
                    selfDMReportActions = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`];
                    iouReportActionOnSelfDMReport = Object.values(allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`] ?? {}).find(
                        (r) => r?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU,
                    );
                    trackExpenseActionableWhisper = Object.values(allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport?.reportID}`] ?? {}).find(
                        (r) => r?.actionName === CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_TRACK_EXPENSE_WHISPER,
                    );
                },
            });

            expect(isMoneyRequestAction(iouReportActionOnSelfDMReport) ? getOriginalMessage(iouReportActionOnSelfDMReport)?.IOUTransactionID : undefined).toBe(transaction?.transactionID);
            expect(trackExpenseActionableWhisper).toBeDefined();

            if (!transaction || !expenseReport) {
                return;
            }

            const {result} = renderHook(() => {
                const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport?.reportID}`);
                return {report};
            });

            await waitFor(() => {
                expect(result.current.report).toBeDefined();
            });

            const policyTagList = (await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${mockPolicy.id}`)) ?? {};

            let reports: OnyxCollection<Report>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.REPORT,
                callback: (value) => {
                    reports = value;
                },
            });

            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transaction?.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CARLOS_ACCOUNT_ID,
                email: CARLOS_EMAIL,
                newReport: result.current.report,
                currentUserPersonalDetails: createCurrentUserPersonalDetails(CARLOS_EMAIL, CARLOS_ACCOUNT_ID),
                policy: mockPolicy,
                allTransactions,
                policyTagList,
                reports,
                transactionViolations: {},
                selfDMReportActions,
                isTrackIntentUser: false,
                cardList: undefined,
            });

            let updatedTransaction: OnyxEntry<Transaction>;
            let updatedIOUReportActionOnSelfDMReport: OnyxEntry<ReportAction>;
            let updatedTrackExpenseActionableWhisper: OnyxEntry<ReportAction>;
            let updatedExpenseReport: OnyxEntry<Report>;

            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION,
                callback: (transactions) => {
                    updatedTransaction = Object.values(transactions ?? {}).find((t) => t?.transactionID === transaction?.transactionID);
                },
            });

            await getOnyxData({
                key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                callback: (allReportActions) => {
                    updatedIOUReportActionOnSelfDMReport = Object.values(allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`] ?? {}).find(
                        (r) => r?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU,
                    );
                    updatedTrackExpenseActionableWhisper = Object.values(allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport?.reportID}`] ?? {}).find(
                        (r) => r?.actionName === CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_TRACK_EXPENSE_WHISPER,
                    );
                },
            });

            await getOnyxData({
                key: ONYXKEYS.COLLECTION.REPORT,
                callback: (allReports) => {
                    updatedExpenseReport = Object.values(allReports ?? {}).find((r) => r?.reportID === expenseReport?.reportID);
                },
            });

            expect(updatedTransaction?.reportID).toBe(expenseReport?.reportID);
            expect(isMoneyRequestAction(updatedIOUReportActionOnSelfDMReport) ? getOriginalMessage(updatedIOUReportActionOnSelfDMReport)?.IOUTransactionID : undefined).toBe(undefined);
            expect(updatedTrackExpenseActionableWhisper).toBe(undefined);
            expect(updatedExpenseReport?.nonReimbursableTotal).toBe(-amount);
            expect(updatedExpenseReport?.total).toBe(-amount);
            expect(updatedExpenseReport?.unheldNonReimbursableTotal).toBe(-amount);
        });

        it('stops rendering the self-DM report action once its expense moves to a report, even when the action still carries a pending state', async () => {
            // Given an unreported expense in the self-DM whose IOU action is still marked as pending, which happens when
            // an earlier optimistic write on that action was never resolved
            const selfDMReport: Report = {...createRandomReport(77, CONST.REPORT.CHAT_TYPE.SELF_DM), reportID: '77'};
            const movePolicy: Policy = {...createRandomPolicy(78, CONST.POLICY.TYPE.TEAM, 'Move Workspace'), id: 'policy-for-move'};
            const workspaceChat: Report = {...createRandomReport(79, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT), reportID: '79', policyID: movePolicy.id};
            const destinationReport: Report = {
                ...createRandomReport(80),
                reportID: '80',
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: movePolicy.id,
                chatReportID: workspaceChat.reportID,
                ownerAccountID: CARLOS_ACCOUNT_ID,
            };
            const movedTransaction: Transaction = {
                transactionID: 'transaction-to-move',
                amount: -5000,
                currency: CONST.CURRENCY.USD,
                merchant: 'merchant',
                created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                comment: {comment: ''},
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            };
            const trackedExpenseAction: ReportAction = {
                ...buildOptimisticIOUReportAction({
                    type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                    amount: 5000,
                    currency: CONST.CURRENCY.USD,
                    comment: '',
                    participants: [{accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL}],
                    transactionID: movedTransaction.transactionID,
                    isPersonalTrackingExpense: true,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                }),
                reportID: selfDMReport.reportID,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            };

            await Onyx.merge(ONYXKEYS.SESSION, {email: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID});
            await Onyx.merge(ONYXKEYS.SELF_DM_REPORT_ID, selfDMReport.reportID);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${movePolicy.id}`, movePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${workspaceChat.reportID}`, workspaceChat);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`, destinationReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${movedTransaction.transactionID}`, movedTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`, {[trackedExpenseAction.reportActionID]: trackedExpenseAction});
            await waitForBatchedUpdates();

            let allTransactions: OnyxCollection<Transaction>;
            let allReports: OnyxCollection<Report>;
            await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (allTransactions = value)});
            await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (value) => (allReports = value)});

            // When the expense is moved to a workspace report
            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [movedTransaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CARLOS_ACCOUNT_ID,
                email: CARLOS_EMAIL,
                newReport: destinationReport,
                currentUserPersonalDetails: createCurrentUserPersonalDetails(CARLOS_EMAIL, CARLOS_ACCOUNT_ID),
                policy: movePolicy,
                allTransactions,
                policyTagList: {},
                transactionViolations: {},
                reports: allReports,
                selfDMReportActions: {[trackedExpenseAction.reportActionID]: trackedExpenseAction},
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            // Then the action left behind in the self-DM holds no transaction, no pending state, and is not rendered
            const selfDMActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`);
            const retiredAction = selfDMActions?.[trackedExpenseAction.reportActionID];
            expect(isMoneyRequestAction(retiredAction) ? getOriginalMessage(retiredAction)?.IOUTransactionID : undefined).toBeFalsy();
            expect(retiredAction?.pendingAction).toBeFalsy();
            expect(shouldReportActionBeVisible(retiredAction, trackedExpenseAction.reportActionID, true, CARLOS_ACCOUNT_ID)).toBe(false);
        });

        it('moves an undeleted expense using its live IOU action and re-parents its transaction thread, ignoring the blanked action left by the deletion', async () => {
            // Given an undeleted self-DM expense with its blanked old IOU action and a new live one
            const selfDMReport: Report = {...createRandomReport(81, CONST.REPORT.CHAT_TYPE.SELF_DM), reportID: '81'};
            const movePolicy: Policy = {...createRandomPolicy(82, CONST.POLICY.TYPE.TEAM, 'Move Workspace'), id: 'policy-for-undeleted-move'};
            const workspaceChat: Report = {...createRandomReport(83, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT), reportID: '83', policyID: movePolicy.id};
            const destinationReport: Report = {
                ...createRandomReport(84),
                reportID: '84',
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: movePolicy.id,
                chatReportID: workspaceChat.reportID,
                ownerAccountID: CARLOS_ACCOUNT_ID,
            };
            const movedTransaction: Transaction = {
                transactionID: 'undeleted-transaction-to-move',
                amount: -5000,
                currency: CONST.CURRENCY.USD,
                merchant: 'merchant',
                created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                comment: {comment: ''},
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            };
            const buildTrackAction = () =>
                buildOptimisticIOUReportAction({
                    type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                    amount: 5000,
                    currency: CONST.CURRENCY.USD,
                    comment: '',
                    participants: [{accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL}],
                    transactionID: movedTransaction.transactionID,
                    isPersonalTrackingExpense: true,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                });
            // The lower ID puts the blanked action first, as in the bug
            const blankedAction: ReportAction = {
                ...buildTrackAction(),
                reportActionID: '1000',
                reportID: selfDMReport.reportID,
                childReportID: 'deleted-transaction-thread',
                pendingAction: null,
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: '', text: '', isEdited: true, isDeletedParentAction: true}],
            };
            const liveAction: ReportAction = {
                ...buildTrackAction(),
                reportActionID: '2000',
                reportID: selfDMReport.reportID,
                childReportID: '85',
                pendingAction: null,
            };
            const liveTransactionThread: Report = {
                ...createRandomReport(85),
                reportID: '85',
                parentReportID: selfDMReport.reportID,
                parentReportActionID: liveAction.reportActionID,
            };
            const selfDMReportActions = {[blankedAction.reportActionID]: blankedAction, [liveAction.reportActionID]: liveAction};

            await Onyx.merge(ONYXKEYS.SESSION, {email: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID});
            await Onyx.merge(ONYXKEYS.SELF_DM_REPORT_ID, selfDMReport.reportID);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${movePolicy.id}`, movePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${workspaceChat.reportID}`, workspaceChat);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`, destinationReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${liveTransactionThread.reportID}`, liveTransactionThread);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${movedTransaction.transactionID}`, movedTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`, selfDMReportActions);
            await waitForBatchedUpdates();

            let allTransactions: OnyxCollection<Transaction>;
            await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (allTransactions = value)});

            // Use the REPORT subset the UI passes, since the full collection would hide a missing thread
            const {result: reportsSubset} = renderHook(() => useChangeTransactionsReportReports([movedTransaction], destinationReport.reportID));
            await waitFor(() => expect(reportsSubset.current?.[`${ONYXKEYS.COLLECTION.REPORT}${liveTransactionThread.reportID}`]).toBeDefined());

            // When the undeleted expense is moved to a workspace report
            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [movedTransaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CARLOS_ACCOUNT_ID,
                email: CARLOS_EMAIL,
                currentUserPersonalDetails: createCurrentUserPersonalDetails(CARLOS_EMAIL, CARLOS_ACCOUNT_ID),
                newReport: destinationReport,
                policy: movePolicy,
                allTransactions,
                policyTagList: {},
                transactionViolations: {},
                reports: reportsSubset.current,
                selfDMReportActions,
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            // Then the new action isn't deleted and points at the live thread
            const destinationActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${destinationReport.reportID}`);
            const newIOUAction = Object.values(destinationActions ?? {}).find(
                (action) => isMoneyRequestAction(action) && getOriginalMessage(action)?.IOUTransactionID === movedTransaction.transactionID,
            );
            expect(newIOUAction).toBeDefined();
            expect(isDeletedAction(newIOUAction)).toBe(false);
            expect(newIOUAction?.childReportID).toBe(liveTransactionThread.reportID);

            // And the live thread is re-parented onto the new action
            const updatedThread = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${liveTransactionThread.reportID}`);
            expect(updatedThread?.parentReportID).toBe(destinationReport.reportID);
            expect(updatedThread?.parentReportActionID).toBe(newIOUAction?.reportActionID);
        });

        it('moves several self-DM expenses together, each using its own live IOU action and removing its first whisper', async () => {
            // Given two unreported expenses in the self-DM: the first was undeleted, so it has a blanked IOU action before its live one,
            // and the second has two track expense whispers
            const selfDMReport: Report = {...createRandomReport(91, CONST.REPORT.CHAT_TYPE.SELF_DM), reportID: '91'};
            const movePolicy: Policy = {...createRandomPolicy(92, CONST.POLICY.TYPE.TEAM, 'Move Workspace'), id: 'policy-for-bulk-move'};
            const workspaceChat: Report = {...createRandomReport(93, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT), reportID: '93', policyID: movePolicy.id};
            const destinationReport: Report = {
                ...createRandomReport(94),
                reportID: '94',
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: movePolicy.id,
                chatReportID: workspaceChat.reportID,
                ownerAccountID: CARLOS_ACCOUNT_ID,
            };
            const buildTransaction = (transactionID: string): Transaction => ({
                transactionID,
                amount: -5000,
                currency: CONST.CURRENCY.USD,
                merchant: 'merchant',
                created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                comment: {comment: ''},
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            });
            const undeletedTransaction = buildTransaction('bulk-move-undeleted');
            const otherTransaction = buildTransaction('bulk-move-other');
            const buildTrackAction = (transactionID: string, reportActionID: string, childReportID: string) => {
                const action = buildOptimisticIOUReportAction({
                    type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                    amount: 5000,
                    currency: CONST.CURRENCY.USD,
                    comment: '',
                    participants: [{accountID: CARLOS_ACCOUNT_ID, login: CARLOS_EMAIL}],
                    transactionID,
                    isPersonalTrackingExpense: true,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                });
                return {...action, reportActionID, reportID: selfDMReport.reportID, childReportID, pendingAction: null};
            };
            const blankedAction: ReportAction = {
                ...buildTrackAction(undeletedTransaction.transactionID, '3000', 'deleted-thread'),
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: '', text: '', isEdited: true, isDeletedParentAction: true}],
            };
            const liveAction = buildTrackAction(undeletedTransaction.transactionID, '4000', 'live-thread');
            const otherAction = buildTrackAction(otherTransaction.transactionID, '5000', 'other-thread');
            const undeletedWhisper = buildOptimisticActionableTrackExpenseWhisper(liveAction, undeletedTransaction.transactionID, '6000');
            const otherFirstWhisper = buildOptimisticActionableTrackExpenseWhisper(otherAction, otherTransaction.transactionID, '7000');
            const otherSecondWhisper = buildOptimisticActionableTrackExpenseWhisper(otherAction, otherTransaction.transactionID, '8000');
            const selfDMReportActions: ReportActions = Object.fromEntries(
                [blankedAction, liveAction, otherAction, undeletedWhisper, otherFirstWhisper, otherSecondWhisper].map((action) => [action.reportActionID, action]),
            );

            await Onyx.merge(ONYXKEYS.SESSION, {email: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID});
            await Onyx.merge(ONYXKEYS.SELF_DM_REPORT_ID, selfDMReport.reportID);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${movePolicy.id}`, movePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${workspaceChat.reportID}`, workspaceChat);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`, destinationReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${undeletedTransaction.transactionID}`, undeletedTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${otherTransaction.transactionID}`, otherTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`, selfDMReportActions);
            await waitForBatchedUpdates();

            let allTransactions: OnyxCollection<Transaction>;
            let allReports: OnyxCollection<Report>;
            await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (allTransactions = value)});
            await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (value) => (allReports = value)});

            // When both expenses are moved to a workspace report at once
            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [undeletedTransaction.transactionID, otherTransaction.transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: CARLOS_ACCOUNT_ID,
                email: CARLOS_EMAIL,
                currentUserPersonalDetails: createCurrentUserPersonalDetails(CARLOS_EMAIL, CARLOS_ACCOUNT_ID),
                newReport: destinationReport,
                policy: movePolicy,
                allTransactions,
                policyTagList: {},
                transactionViolations: {},
                reports: allReports,
                selfDMReportActions,
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            // Then each new action copies the live IOU action of its own expense
            const destinationActions = Object.values((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${destinationReport.reportID}`)) ?? {});
            const getNewIOUAction = (transactionID: string) =>
                destinationActions.find((action) => isMoneyRequestAction(action) && getOriginalMessage(action)?.IOUTransactionID === transactionID);
            expect(getNewIOUAction(undeletedTransaction.transactionID)?.childReportID).toBe('live-thread');
            expect(getNewIOUAction(otherTransaction.transactionID)?.childReportID).toBe('other-thread');

            // And only the first whisper of each expense is removed, like getTrackExpenseActionableWhisper picks
            const updatedSelfDMActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`);
            expect(updatedSelfDMActions?.[undeletedWhisper.reportActionID]).toBeUndefined();
            expect(updatedSelfDMActions?.[otherFirstWhisper.reportActionID]).toBeUndefined();
            expect(updatedSelfDMActions?.[otherSecondWhisper.reportActionID]).toBeDefined();
        });

        describe('carousel cleanup', () => {
            const carouselPolicy: Policy = {...createRandomPolicy(90, CONST.POLICY.TYPE.TEAM, 'Carousel Workspace'), id: 'policy-for-carousel'};
            const sourceReport: Report = {...createRandomReport(91), reportID: '91', type: CONST.REPORT.TYPE.EXPENSE, policyID: carouselPolicy.id, ownerAccountID: CARLOS_ACCOUNT_ID};
            const destinationReport: Report = {...createRandomReport(92), reportID: '92', type: CONST.REPORT.TYPE.EXPENSE, policyID: carouselPolicy.id, ownerAccountID: CARLOS_ACCOUNT_ID};
            const buildTransaction = (transactionID: string): Transaction => ({
                transactionID,
                amount: -1000,
                currency: CONST.CURRENCY.USD,
                merchant: 'merchant',
                created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                comment: {comment: ''},
                reportID: sourceReport.reportID,
            });
            const transactionIDs = ['carousel-transaction-1', 'carousel-transaction-2', 'carousel-transaction-3'];

            const moveFirstTransactionToDestination = async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {email: CARLOS_EMAIL, accountID: CARLOS_ACCOUNT_ID});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${carouselPolicy.id}`, carouselPolicy);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`, sourceReport);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`, destinationReport);
                for (const transactionID of transactionIDs) {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, buildTransaction(transactionID));
                }
                await waitForBatchedUpdates();

                let allTransactions: OnyxCollection<Transaction>;
                let allReports: OnyxCollection<Report>;
                await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (allTransactions = value)});
                await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (value) => (allReports = value)});

                changeTransactionsReport({
                    isVendorMatchingBetaEnabled: false,
                    transactionIDs: [transactionIDs.at(0) ?? ''],
                    isASAPSubmitBetaEnabled: false,
                    accountID: CARLOS_ACCOUNT_ID,
                    email: CARLOS_EMAIL,
                    currentUserPersonalDetails: createCurrentUserPersonalDetails(CARLOS_EMAIL, CARLOS_ACCOUNT_ID),
                    newReport: destinationReport,
                    policy: carouselPolicy,
                    allTransactions,
                    policyTagList: {},
                    transactionViolations: {},
                    reports: allReports,
                    isTrackIntentUser: false,
                    cardList: undefined,
                });
                await waitForBatchedUpdates();
            };

            beforeEach(() => clearActiveTransactionIDs().then(waitForBatchedUpdates));

            it('removes a moved expense from a carousel seeded from the report it left', async () => {
                // Given a carousel seeded by opening an expense row in the source report, which is how the report's arrows get their list
                await setActiveTransactionIDs(transactionIDs, {source: CAROUSEL_SOURCE.reportRow(sourceReport.reportID)});
                await waitForBatchedUpdates();

                // When one of the report's expenses is moved to another report
                await moveFirstTransactionToDestination();

                // Then the moved expense is gone from the carousel, so the arrows only page through the expenses still in the report
                const carouselTransactionIDs = await getOnyxValue(ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS);
                expect(carouselTransactionIDs).toEqual(transactionIDs.slice(1));
            });

            it('does not write the carousel back when the move fails', async () => {
                // Given a carousel seeded by opening an expense row in the source report
                await setActiveTransactionIDs(transactionIDs, {source: CAROUSEL_SOURCE.reportRow(sourceReport.reportID)});
                await waitForBatchedUpdates();

                // When one of the report's expenses is moved but the request fails, which returns the expense to the report
                const mockFetch = getGlobalFetchMock();
                mockFetch.fail();
                global.fetch = mockFetch;
                await moveFirstTransactionToDestination();

                // Then the failure leaves the carousel alone, because by the time it lands the screen that owned the list
                // may already have cleared it, and writing it back would leave an orphaned list that nothing clears
                const carouselTransactionIDs = await getOnyxValue(ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS);
                expect(carouselTransactionIDs).toEqual(transactionIDs.slice(1));
            });

            it('shows an error on the expense when the move fails', async () => {
                // Given the server will reject the move, as it does for an expense it never received
                const mockFetch = getGlobalFetchMock();
                mockFetch.fail();
                global.fetch = mockFetch;

                // When one of the report's expenses is moved to another report
                await moveFirstTransactionToDestination();

                // Then the expense goes back to its report with an error, so the user sees that it didn't sync instead of the move just undoing itself
                const movedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionIDs.at(0)}`);
                expect(movedTransaction?.reportID).toBe(sourceReport.reportID);
                expect(Object.values(movedTransaction?.errors ?? {})).toEqual(['Unexpected error editing this expense. Please try again later.']);
            });

            it('clears the move error when a later move of the expense works', async () => {
                // Given a move the server rejected, which left an error on the expense
                const mockFetch = getGlobalFetchMock();
                mockFetch.fail();
                global.fetch = mockFetch;
                await moveFirstTransactionToDestination();

                // When the user moves the expense again without dismissing the error, and this time the server accepts it
                mockFetch.succeed();
                await moveFirstTransactionToDestination();

                // Then the expense is on the new report with no error, so it doesn't still look like it failed to sync
                const movedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionIDs.at(0)}`);
                expect(movedTransaction?.reportID).toBe(destinationReport.reportID);
                expect(movedTransaction?.errors).toBeUndefined();
            });

            it('leaves a carousel seeded from another source untouched', async () => {
                // Given a carousel seeded from search results, which legitimately spans several reports
                await setActiveTransactionIDs(transactionIDs, {source: CAROUSEL_SOURCE.search(12345)});
                await waitForBatchedUpdates();

                // When one of the expenses is moved to another report
                await moveFirstTransactionToDestination();

                // Then the search carousel keeps every expense, since the moved one still matches the search
                const carouselTransactionIDs = await getOnyxValue(ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS);
                expect(carouselTransactionIDs).toEqual(transactionIDs);
            });
        });

        it('recomputes a distance expense amount/merchant/currency from the destination workspace rate when moved', async () => {
            // Given a destination workspace whose default distance rate is defined in GBP (200/mi)
            const policyID = generatePolicyID();
            const distanceCustomUnitID = 'CU_DISTANCE';
            const workspaceRateID = 'RATE_GBP';
            const mockPolicy: Policy = {
                ...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM, 'Distance Workspace'),
                id: policyID,
                outputCurrency: CONST.CURRENCY.USD,
                customUnits: {
                    [distanceCustomUnitID]: {
                        customUnitID: distanceCustomUnitID,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        enabled: true,
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                        rates: {
                            [workspaceRateID]: {
                                customUnitRateID: workspaceRateID,
                                currency: 'GBP',
                                rate: 200,
                                enabled: true,
                                name: 'Default Rate',
                                subRates: [],
                            },
                        },
                    },
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, mockPolicy);

            // And a 10-mile distance expense in USD whose current rate does not exist on that workspace,
            // which forces changeTransactionsReport to reselect the workspace's default rate and calculation.
            const transactionID = 'txn-distance-move';
            const transaction: Transaction = {
                transactionID,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                amount: -1000,
                currency: CONST.CURRENCY.USD,
                merchant: '10.00 mi @ $1.00 / mi',
                created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitRateID: 'rate-not-on-destination-workspace',
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        quantity: 10,
                    },
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);

            const expenseReport = {
                reportID: 'dest-expense-report',
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                chatReportID: 'dest-chat-report',
                ownerAccountID: RORY_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            } as Report;
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await waitForBatchedUpdates();

            // When the expense is moved to the workspace report
            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: RORY_ACCOUNT_ID,
                email: RORY_EMAIL,
                currentUserPersonalDetails,
                newReport: expenseReport,
                policy: mockPolicy,
                allTransactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction},
                policyTagList: undefined,
                transactionViolations: {},
                personalPolicyOutputCurrency: 'EUR',
                reports: undefined,
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            // Then it adopts the workspace's default rate and recomputes amount/merchant/currency from it:
            // 10 mi × 200 = 2000, currency GBP (from the rate, not the expense's original USD).
            const updated = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(updated?.comment?.customUnit?.customUnitRateID).toBe(workspaceRateID);
            expect(updated?.modifiedCurrency).toBe('GBP');
            expect(Math.abs(Number(updated?.modifiedAmount ?? 0))).toBe(2000);
            expect(updated?.modifiedMerchant).toContain('mi');
        });

        it.each(['USD', 'GBP'])('rolls back a repriced move and its collapsed From group: %s', async (currency) => {
            // Given a distance expense whose destination workspace charges a different rate.
            const sourcePolicy = createRandomPolicy(1, CONST.POLICY.TYPE.TEAM, 'Source workspace');
            const policy = {
                ...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM, 'Destination workspace'),
                customUnits: {
                    distance: {
                        customUnitID: 'distance',
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        enabled: true,
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                        rates: {destinationRate: {customUnitRateID: 'destinationRate', currency, rate: 750, enabled: true, name: 'Destination rate', subRates: []}},
                    },
                },
            };
            const source: Report = {
                reportID: 'source-distance-report',
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: sourcePolicy.id,
                ownerAccountID: RORY_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                currency: 'USD',
                total: -5000,
                transactionCount: 1,
            };
            const destination = {...source, reportID: 'destination-distance-report', policyID: policy.id, total: 0, transactionCount: 0};
            const transaction: Transaction = {
                transactionID: 'repriced-distance',
                reportID: source.reportID,
                amount: -5000,
                currency: 'USD',
                merchant: '10.00 mi @ $5.00 / mi',
                created: '2026-12-17',
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE, customUnitRateID: 'sourceRate', distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, quantity: 10},
                },
            };
            const query = buildSearchQueryJSON(`type:expense groupBy:from from:${RORY_ACCOUNT_ID}`);
            if (!query) {
                throw new Error('Expected a valid grouped query');
            }
            const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}` as const;
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}${RORY_ACCOUNT_ID}` as const;
            const originalGroup = {accountID: RORY_ACCOUNT_ID, count: 1, total: 5000, currency: 'USD'};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${source.reportID}`, source);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${destination.reportID}`, destination);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.set(snapshotKey, {search: {hash: query.hash, inputQuery: query.inputQuery, type: query.type}, data: {[groupKey]: originalGroup}});
            await waitForBatchedUpdates();

            // When the actual move builder reprices the expense, its request must carry Search rollback as well.
            const result = getChangeTransactionsReportOnyxData({
                transactionIDs: [transaction.transactionID],
                transactions: [transaction],
                newReport: destination,
                policy,
                policies: {[`${ONYXKEYS.COLLECTION.POLICY}${sourcePolicy.id}`]: sourcePolicy},
                reports: {[`${ONYXKEYS.COLLECTION.REPORT}${source.reportID}`]: source, [`${ONYXKEYS.COLLECTION.REPORT}${destination.reportID}`]: destination},
                accountID: RORY_ACCOUNT_ID,
                email: RORY_EMAIL,
                currentUserPersonalDetails,
                isASAPSubmitBetaEnabled: false,
                isVendorMatchingBetaEnabled: false,
                isTrackIntentUser: false,
                policyTagList: undefined,
                rules: undefined,
                cardList: undefined,
                selfDMReportActions: undefined,
                delegateAccountID: undefined,
                personalPolicyOutputCurrency: 'USD',
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });
            await Onyx.update(result?.optimisticData ?? []);

            // Then the known total changes without adding an expense; an unknown converted total is not fabricated.
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`))?.modifiedAmount).toBe(-7500);
            expect((await getOnyxValue(snapshotKey))?.data[groupKey]).toEqual(currency === 'USD' ? {...originalGroup, total: 7500} : undefined);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, {comment: {comment: 'Later note'}});
            await Onyx.update(result?.failureData ?? []);

            // Then failure restores the live price and defers the affected aggregate, which later requests may have changed.
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`))?.modifiedAmount).toBeUndefined();
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`))?.modifiedCurrency).toBeUndefined();
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`))?.comment?.customUnit?.customUnitRateID).toBe('sourceRate');
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`))?.comment?.comment).toBe('Later note');
            expect((await getOnyxValue(snapshotKey))?.data[groupKey]).toBeUndefined();
            expect((await getOnyxValue(snapshotKey))?.search.invalidatedFromGroups?.[groupKey]).toBe(true);
        });

        it('does not save Search row display fields on the moved transaction', async () => {
            // Given an unreported expense selected from Search, which hands over the whole row item with its display-only fields
            const policyID = generatePolicyID();
            const mockPolicy: Policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), id: policyID, outputCurrency: CONST.CURRENCY.USD, pendingAction: undefined};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, mockPolicy);

            const transactionID = 'txn-search-row-move';
            const transaction: Transaction = {
                transactionID,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                amount: -1000,
                currency: CONST.CURRENCY.USD,
                merchant: 'Original merchant',
                created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            const searchRowItem = {
                ...transaction,
                formattedMerchant: 'Original merchant',
                formattedFrom: 'Rory',
                formattedTo: '',
                formattedTotal: 1000,
                date: transaction.created,
                keyForList: transactionID,
                action: CONST.SEARCH.ACTION_TYPES.VIEW,
                from: {accountID: RORY_ACCOUNT_ID},
                to: {accountID: CARLOS_ACCOUNT_ID},
            } as Transaction;

            const expenseReport = {
                reportID: 'dest-expense-report-search-row',
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                chatReportID: 'dest-chat-report-search-row',
                ownerAccountID: RORY_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            } as Report;
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await waitForBatchedUpdates();

            // When the row is moved to the report
            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: RORY_ACCOUNT_ID,
                email: RORY_EMAIL,
                currentUserPersonalDetails,
                newReport: expenseReport,
                policy: mockPolicy,
                allTransactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: searchRowItem},
                policyTagList: undefined,
                transactionViolations: {},
                reports: undefined,
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            // Then the transaction is moved without the row's display fields, so a later merchant edit isn't shadowed by a stale formattedMerchant
            const updated = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(updated?.reportID).toBe(expenseReport.reportID);
            expect(updated?.merchant).toBe('Original merchant');
            expect(updated).not.toHaveProperty('formattedMerchant');
            expect(updated).not.toHaveProperty('formattedFrom');
            expect(updated).not.toHaveProperty('formattedTotal');
            expect(updated).not.toHaveProperty('date');
            expect(updated).not.toHaveProperty('keyForList');
            expect(updated).not.toHaveProperty('action');
            expect(updated).not.toHaveProperty('from');
            expect(updated).not.toHaveProperty('to');
        });

        it('does not keep the workspace amount from Search on a moved expense', async () => {
            // Given an expense that Search returned with its amount converted to its workspace's currency
            const policyID = generatePolicyID();
            const mockPolicy: Policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), id: policyID, outputCurrency: CONST.CURRENCY.EUR, pendingAction: undefined};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, mockPolicy);

            const transactionID = 'txn-converted-move';
            const transaction: Transaction = {
                transactionID,
                reportID: 'source-report-converted-move',
                amount: -10000,
                currency: CONST.CURRENCY.EUR,
                policyConvertedAmount: -12000,
                reimbursable: true,
                merchant: 'Merchant',
                created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);

            const expenseReport = {
                reportID: 'dest-expense-report-converted-move',
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                chatReportID: 'dest-chat-report-converted-move',
                ownerAccountID: RORY_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            } as Report;
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await waitForBatchedUpdates();

            // When it is moved to a report on another workspace
            changeTransactionsReport({
                isVendorMatchingBetaEnabled: false,
                transactionIDs: [transactionID],
                isASAPSubmitBetaEnabled: false,
                accountID: RORY_ACCOUNT_ID,
                email: RORY_EMAIL,
                currentUserPersonalDetails,
                newReport: expenseReport,
                policy: mockPolicy,
                allTransactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: transaction},
                policyTagList: undefined,
                transactionViolations: {},
                reports: undefined,
                isTrackIntentUser: false,
                cardList: undefined,
            });
            await waitForBatchedUpdates();

            // Then Search shows it without the old workspace amount, because that amount was converted to the old workspace's currency
            const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${unapprovedCashHash}`);
            const searchTransaction = snapshot?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
            expect(searchTransaction?.reportID).toBe(expenseReport.reportID);
            expect(searchTransaction?.policyConvertedAmount).toBeUndefined();
        });

        describe('unheldTotal', () => {
            const SOURCE_REPORT_ID = 'source-unheld-total';
            const DESTINATION_REPORT_ID = 'destination-unheld-total';
            const UNHELD_TRANSACTION_ID = 'txn-unheld';
            const HELD_TRANSACTION_ID = 'txn-held';

            /**
             * Seeds a source report carrying a $10 unheld expense and a $20 held expense (so `unheldTotal` is
             * deliberately not equal to `total`), plus an empty destination report, then moves one of them.
             */
            async function moveExpense(transactionIDToMove: string, sourceUnheldTotals: Partial<Report> = {unheldTotal: -1000}) {
                const policyID = generatePolicyID();
                const policy: Policy = {...createRandomPolicy(4, CONST.POLICY.TYPE.TEAM, 'Hold Workspace'), id: policyID, outputCurrency: CONST.CURRENCY.USD};

                const sourceReport = {
                    reportID: SOURCE_REPORT_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    policyID,
                    currency: CONST.CURRENCY.USD,
                    ownerAccountID: RORY_ACCOUNT_ID,
                    stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                    total: -3000,
                    ...sourceUnheldTotals,
                    transactionCount: 2,
                } as Report;

                const destinationReport = {
                    reportID: DESTINATION_REPORT_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    policyID,
                    currency: CONST.CURRENCY.USD,
                    ownerAccountID: RORY_ACCOUNT_ID,
                    stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                    total: 0,
                    unheldTotal: 0,
                    transactionCount: 0,
                } as Report;

                const unheldTransaction: Transaction = {
                    transactionID: UNHELD_TRANSACTION_ID,
                    reportID: SOURCE_REPORT_ID,
                    amount: -1000,
                    currency: CONST.CURRENCY.USD,
                    merchant: 'Unheld',
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    reimbursable: true,
                };

                const heldTransaction: Transaction = {
                    transactionID: HELD_TRANSACTION_ID,
                    reportID: SOURCE_REPORT_ID,
                    amount: -2000,
                    currency: CONST.CURRENCY.USD,
                    merchant: 'Held',
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    reimbursable: true,
                    comment: {hold: 'holdReportActionID'},
                };

                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_REPORT_ID}`, sourceReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${DESTINATION_REPORT_ID}`, destinationReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${UNHELD_TRANSACTION_ID}`, unheldTransaction);
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${HELD_TRANSACTION_ID}`, heldTransaction);
                await waitForBatchedUpdates();

                let reports: OnyxCollection<Report>;
                await getOnyxData({
                    key: ONYXKEYS.COLLECTION.REPORT,
                    callback: (value) => {
                        reports = value;
                    },
                });

                changeTransactionsReport({
                    transactionIDs: [transactionIDToMove],
                    isASAPSubmitBetaEnabled: false,
                    isVendorMatchingBetaEnabled: false,
                    accountID: RORY_ACCOUNT_ID,
                    email: RORY_EMAIL,
                    currentUserPersonalDetails,
                    newReport: destinationReport,
                    policy,
                    allTransactions: {
                        [`${ONYXKEYS.COLLECTION.TRANSACTION}${UNHELD_TRANSACTION_ID}`]: unheldTransaction,
                        [`${ONYXKEYS.COLLECTION.TRANSACTION}${HELD_TRANSACTION_ID}`]: heldTransaction,
                    },
                    policyTagList: undefined,
                    transactionViolations: {},
                    reports,
                    isTrackIntentUser: false,
                    cardList: undefined,
                });
                await waitForBatchedUpdates();

                return {
                    source: await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_REPORT_ID}`),
                    destination: await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${DESTINATION_REPORT_ID}`),
                };
            }

            it('should move the amount out of unheldTotal on both reports when the expense is not on hold', async () => {
                // When the $10 unheld expense is moved to the destination report
                const {source, destination} = await moveExpense(UNHELD_TRANSACTION_ID);

                // Then it leaves the source unheldTotal and arrives in the destination unheldTotal
                expect(source?.total).toBe(-2000);
                expect(source?.unheldTotal).toBe(0);
                expect(destination?.total).toBe(-1000);
                expect(destination?.unheldTotal).toBe(-1000);
            });

            it('should leave unheldTotal untouched on both reports when the expense is on hold', async () => {
                // When the $20 held expense is moved to the destination report
                const {source, destination} = await moveExpense(HELD_TRANSACTION_ID);

                // Then only `total` moves, because a held expense was never counted in unheldTotal
                expect(source?.total).toBe(-1000);
                expect(source?.unheldTotal).toBe(-1000);
                expect(destination?.total).toBe(-2000);
                expect(destination?.unheldTotal).toBe(0);
            });

            it('should not add unheldTotal to a report that does not have one', async () => {
                // Given a source report without unheldTotal, whose unheld amount is derived from its siblings instead
                // When the $10 unheld expense is moved to the destination report
                const {source} = await moveExpense(UNHELD_TRANSACTION_ID, {unheldReimbursableTotal: -1000});

                // Then the source report still has no unheldTotal, because `getNonHeldAndFullAmount` would read a
                // seeded value in preference to the correct derived sum
                expect(source?.total).toBe(-2000);
                expect(source).not.toHaveProperty('unheldTotal');
            });
        });

        describe('moved system messages', () => {
            const TRANSACTION_ID = 'txn-moved-message';
            const TRANSACTION_THREAD_REPORT_ID = 'txn-thread-moved-message';
            const SOURCE_REPORT_ID = 'source-expense-report';
            const DESTINATION_REPORT_ID = 'destination-expense-report';

            /**
             * Seeds an expense sitting in a source report (whose state/status decide whether it is a draft),
             * along with its IOU action and transaction thread, and moves it to `newReport`.
             */
            async function moveExpenseFromTo(sourceReportStatus: Pick<Report, 'stateNum' | 'statusNum'>, newReport: Report | undefined) {
                const policyID = generatePolicyID();
                const policy: Policy = {...createRandomPolicy(3, CONST.POLICY.TYPE.TEAM, 'Moved Message Workspace'), id: policyID};

                const sourceReport = {
                    ...createRandomReport(1),
                    reportID: SOURCE_REPORT_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    policyID,
                    ownerAccountID: RORY_ACCOUNT_ID,
                    ...sourceReportStatus,
                } as Report;

                const cardList: CardList = {
                    [RORY_CASH_CARD_ID]: createCashCard(RORY_ACCOUNT_ID, RORY_CASH_CARD_ID),
                };

                const transaction: Transaction = {
                    transactionID: TRANSACTION_ID,
                    reportID: SOURCE_REPORT_ID,
                    amount: -1000,
                    currency: CONST.CURRENCY.USD,
                    merchant: 'Test Merchant',
                    created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                    cardID: RORY_CASH_CARD_ID,
                };

                // The IOU action links the expense to its transaction thread, which is where moved messages land.
                const iouAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    reportID: SOURCE_REPORT_ID,
                    actorAccountID: RORY_ACCOUNT_ID,
                    childReportID: TRANSACTION_THREAD_REPORT_ID,
                    originalMessage: {
                        IOUTransactionID: TRANSACTION_ID,
                        IOUReportID: SOURCE_REPORT_ID,
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                        amount: -1000,
                        currency: CONST.CURRENCY.USD,
                    },
                    message: undefined,
                    previousMessage: undefined,
                };

                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_REPORT_ID}`, sourceReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${TRANSACTION_THREAD_REPORT_ID}`, {
                    ...createRandomReport(2),
                    reportID: TRANSACTION_THREAD_REPORT_ID,
                    parentReportID: SOURCE_REPORT_ID,
                    parentReportActionID: iouAction.reportActionID,
                });
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${SOURCE_REPORT_ID}`, {[iouAction.reportActionID]: iouAction});
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
                await waitForBatchedUpdates();

                let reports: OnyxCollection<Report>;
                await getOnyxData({
                    key: ONYXKEYS.COLLECTION.REPORT,
                    callback: (value) => {
                        reports = value;
                    },
                });

                changeTransactionsReport({
                    isVendorMatchingBetaEnabled: false,
                    transactionIDs: [TRANSACTION_ID],
                    isASAPSubmitBetaEnabled: false,
                    accountID: RORY_ACCOUNT_ID,
                    email: RORY_EMAIL,
                    currentUserPersonalDetails,
                    newReport,
                    policy,
                    allTransactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`]: transaction},
                    policyTagList: undefined,
                    transactionViolations: {},
                    reports,
                    isTrackIntentUser: false,
                    cardList,
                });
                await waitForBatchedUpdates();

                const threadActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${TRANSACTION_THREAD_REPORT_ID}`);
                return Object.values(threadActions ?? {});
            }

            const draftReportStatus = {stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN};
            const submittedReportStatus = {stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED};

            const buildDestinationReport = (destinationReportStatus: Pick<Report, 'stateNum' | 'statusNum'>) =>
                ({
                    reportID: DESTINATION_REPORT_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    ownerAccountID: RORY_ACCOUNT_ID,
                    ...destinationReportStatus,
                }) as Report;

            const countMovedActions = (actions: Array<ReportAction | undefined>) => actions.filter((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION).length;

            it.each([
                ['draft', draftReportStatus],
                ['submitted', submittedReportStatus],
            ])('should not create a MOVED_TRANSACTION action when the expense is moved from a %s report into a draft report', async (_sourceLabel, sourceReportStatus) => {
                // Given an expense being moved into a draft (open) report, which the backend never adopts the message on
                const actions = await moveExpenseFromTo(sourceReportStatus, buildDestinationReport(draftReportStatus));

                // Then no moved system message is created, so the App doesn't hold an action the server will never return
                expect(countMovedActions(actions)).toBe(0);
            });

            it.each([
                ['draft', draftReportStatus],
                ['submitted', submittedReportStatus],
            ])('should create a MOVED_TRANSACTION action when the expense is moved from a %s report into a submitted report', async (_sourceLabel, sourceReportStatus) => {
                // Given an expense being moved into a submitted report, which the backend does create the message on
                const actions = await moveExpenseFromTo(sourceReportStatus, buildDestinationReport(submittedReportStatus));

                // Then the moved system message is created optimistically to match the backend
                expect(countMovedActions(actions)).toBe(1);
            });

            it.each([
                ['draft', draftReportStatus],
                ['submitted', submittedReportStatus],
            ])('should create an UNREPORTED_TRANSACTION action when the expense is moved to personal space from a %s report', async (_sourceLabel, sourceReportStatus) => {
                // Given an expense being moved to personal space (no destination report), which the backend always creates the message on
                const actions = await moveExpenseFromTo(sourceReportStatus, undefined);

                // Then the moved message is still created, because the expense leaves the report entirely
                expect(actions.filter((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.UNREPORTED_TRANSACTION)).toHaveLength(1);
            });
        });

        describe('bulk search snapshot policy deduplication', () => {
            it('includes policy once per distinct search snapshot hash when moving multiple expenses in one batch', async () => {
                // Given three unreported expenses and cached flat and grouped searches for the same owner.
                const policyID = 'policy-bulk-dedupe-1';
                const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
                const stalePolicy: Policy = {
                    ...createRandomPolicy(10),
                    id: policyID,
                    name: 'Stale Policy Name',
                    type: CONST.POLICY.TYPE.CORPORATE,
                    outputCurrency: CONST.CURRENCY.USD,
                };
                const freshPolicy: Policy = {
                    ...createRandomPolicy(11),
                    id: policyID,
                    name: 'Fresh Policy Name',
                    type: CONST.POLICY.TYPE.CORPORATE,
                    outputCurrency: CONST.CURRENCY.USD,
                };
                const targetReport: Report = {
                    ...createRandomReport(901, undefined),
                    reportID: 'report-bulk-target',
                    policyID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                    ownerAccountID: RORY_ACCOUNT_ID,
                    managerID: RORY_ACCOUNT_ID,
                    currency: CONST.CURRENCY.USD,
                };
                const expensesQuery = 'type:expense sortBy:date sortOrder:desc';
                const reportsQuery = 'type:expense-report sortBy:date sortOrder:desc';
                const expensesQueryJSON = buildSearchQueryJSON(expensesQuery);
                const reportsQueryJSON = buildSearchQueryJSON(reportsQuery);
                const groupedQuery = 'type:expense groupBy:from';
                const groupedQueryJSON = buildSearchQueryJSON(groupedQuery);
                if (!expensesQueryJSON || !reportsQueryJSON || !groupedQueryJSON) {
                    throw new Error('Failed to build bulk move search queries');
                }
                const expensesSnapKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${expensesQueryJSON.hash}` as const;
                const reportsSnapKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${reportsQueryJSON.hash}` as const;
                const groupedSnapKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${groupedQueryJSON.hash}` as const;
                await Onyx.set(groupedSnapKey, {
                    search: {
                        hash: groupedQueryJSON.hash,
                        type: groupedQueryJSON.type,
                        inputQuery: groupedQuery,
                    },
                    data: {
                        [`group_${RORY_ACCOUNT_ID}`]: {
                            accountID: RORY_ACCOUNT_ID,
                            count: 0,
                            total: 0,
                            currency: CONST.CURRENCY.USD,
                        },
                    },
                });

                const txIDs = ['tx-bulk-1', 'tx-bulk-2', 'tx-bulk-3'];
                const allTransactions: OnyxCollection<Transaction> = {};
                await Onyx.set(ONYXKEYS.SESSION, {email: RORY_EMAIL, accountID: RORY_ACCOUNT_ID});
                await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[RORY_ACCOUNT_ID]: createPersonalDetails(RORY_ACCOUNT_ID)});
                await Onyx.set(policyKey, freshPolicy);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${targetReport.reportID}`, targetReport);
                await Onyx.merge(expensesSnapKey, {
                    search: {hash: expensesQueryJSON.hash, type: expensesQueryJSON.type, inputQuery: expensesQuery},
                    data: {[policyKey]: stalePolicy},
                });
                await Onyx.merge(reportsSnapKey, {
                    search: {hash: reportsQueryJSON.hash, type: reportsQueryJSON.type, inputQuery: reportsQuery},
                    data: {},
                });
                await Promise.all(
                    txIDs.map((txID, idx) => {
                        const tx: Transaction = {
                            transactionID: txID,
                            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                            amount: -(1500 + idx * 100),
                            currency: CONST.CURRENCY.USD,
                            created: '2026-12-01',
                            merchant: `Bulk Merchant ${idx + 1}`,
                            comment: {},
                        };
                        allTransactions[`${ONYXKEYS.COLLECTION.TRANSACTION}${txID}`] = tx;
                        return Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${txID}`, tx);
                    }),
                );
                await waitForBatchedUpdates();

                const onyxUpdateSpy = jest.spyOn(Onyx, 'update');

                // When one move builds all optimistic updates before Onyx applies any of them.
                changeTransactionsReport({
                    isVendorMatchingBetaEnabled: false,
                    transactionIDs: txIDs,
                    isASAPSubmitBetaEnabled: false,
                    accountID: RORY_ACCOUNT_ID,
                    email: RORY_EMAIL,
                    newReport: targetReport,
                    policy: freshPolicy,
                    policyCategories: undefined,
                    policyTagList: undefined,
                    reports: undefined,
                    cardList: undefined,
                    allTransactions,
                    transactionViolations: undefined,
                    isTrackIntentUser: false,
                    currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL, displayName: 'Rory'},
                });
                await waitForBatchedUpdates();

                const hasPolicyInUpdate = (update: {key?: string; value?: unknown}, targetKey: string): boolean => {
                    if (update.key !== targetKey || !update.value || typeof update.value !== 'object' || !('data' in update.value)) {
                        return false;
                    }
                    const updateData = update.value.data;
                    return !!updateData && typeof updateData === 'object' && policyKey in updateData;
                };
                const allFlattenedUpdates = onyxUpdateSpy.mock.calls.flatMap(([updates]) => updates);
                const expensesPolicyWrites = allFlattenedUpdates.filter((u) => hasPolicyInUpdate(u, expensesSnapKey));
                const reportsPolicyWrites = allFlattenedUpdates.filter((u) => hasPolicyInUpdate(u, reportsSnapKey));
                expect(expensesPolicyWrites).toHaveLength(1);
                expect(reportsPolicyWrites).toHaveLength(1);

                const updatedExpensesSnap = await getOnyxValue(expensesSnapKey);
                const updatedReportsSnap = await getOnyxValue(reportsSnapKey);
                const updatedGroupedSnap = await getOnyxValue(groupedSnapKey);
                // Then the grouped summary counts every moved expense, not only the final update.
                expect(updatedGroupedSnap?.data?.[`group_${RORY_ACCOUNT_ID}`]).toMatchObject({
                    count: 3,
                    total: 4800,
                    currency: CONST.CURRENCY.USD,
                });
                expect(updatedExpensesSnap?.data?.[policyKey]).toEqual(freshPolicy);
                expect(updatedReportsSnap?.data?.[policyKey]).toEqual(freshPolicy);
                for (const txID of txIDs) {
                    expect(updatedExpensesSnap?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${txID}`]?.reportID).toBe(targetReport.reportID);
                    expect(updatedReportsSnap?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${txID}`]?.reportID).toBe(targetReport.reportID);
                }

                onyxUpdateSpy.mockRestore();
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
                setWorkspaceApprovalMode(policy, CARLOS_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined, {
                    isASAPSubmitBetaEnabled: false,
                    personalDetailsByLogins: undefined,
                });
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
                    existingTransactionDraft: undefined,
                    draftTransactionIDs: [],
                    isSelfTourViewed: false,
                    quickAction: undefined,
                    personalDetails: {},
                    delegateAccountID: undefined,
                    isTrackIntentUser: false,
                    formatPhoneNumber,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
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
                const reports = getTransactionAndExpenseReports(reportID);

                updateSplitTransactionsFromSplitExpensesFlow({
                    translate: translateLocal,
                    personalDetailsByLogins: {},
                    isVendorMatchingBetaEnabled: false,
                    rules: undefined,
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
                    allPolicyTags: {},
                    personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
                    transactionReport: reports.transactionReport,
                    expenseReport: reports.expenseReport,
                    isOffline: false,
                    delegateAccountID: undefined,
                    isTrackIntentUser: false,
                    formatPhoneNumber,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    getCurrencySymbol: getCurrencySymbolLocal,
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
                setWorkspaceApprovalMode(policy, RORY_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined, {
                    isASAPSubmitBetaEnabled: false,
                    personalDetailsByLogins: undefined,
                });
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
                    existingTransactionDraft: undefined,
                    draftTransactionIDs: [],
                    isSelfTourViewed: false,
                    quickAction: undefined,
                    personalDetails: {},
                    delegateAccountID: undefined,
                    isTrackIntentUser: false,
                    formatPhoneNumber,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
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
                const reports = getTransactionAndExpenseReports(reportID);

                updateSplitTransactionsFromSplitExpensesFlow({
                    translate: translateLocal,
                    personalDetailsByLogins: {},
                    isVendorMatchingBetaEnabled: false,
                    rules: undefined,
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
                    allPolicyTags: {},
                    personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
                    transactionReport: reports.transactionReport,
                    expenseReport: reports.expenseReport,
                    isOffline: false,
                    delegateAccountID: undefined,
                    isTrackIntentUser: false,
                    formatPhoneNumber,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    getCurrencySymbol: getCurrencySymbolLocal,
                });
                await waitForBatchedUpdates();

                const split1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}235`);
                expect(split1?.reportID).toBe(expenseReport?.reportID);
                const split2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}234`);
                expect(split2?.reportID).toBe(expenseReport?.reportID);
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
                setWorkspaceApprovalMode(policy, CARLOS_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined, {
                    isASAPSubmitBetaEnabled: false,
                    personalDetailsByLogins: undefined,
                });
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
                    existingTransactionDraft: undefined,
                    draftTransactionIDs: [],
                    isSelfTourViewed: false,
                    quickAction: undefined,
                    personalDetails: {},
                    delegateAccountID: undefined,
                    isTrackIntentUser: false,
                    formatPhoneNumber,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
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
                const reports = getTransactionAndExpenseReports(reportID);

                // it should use splitExpensesTotal in its calculation
                updateSplitTransactionsFromSplitExpensesFlow({
                    translate: translateLocal,
                    personalDetailsByLogins: {},
                    isVendorMatchingBetaEnabled: false,
                    rules: undefined,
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
                    allPolicyTags: {},
                    personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
                    transactionReport: reports.transactionReport,
                    expenseReport: reports.expenseReport,
                    isOffline: false,
                    delegateAccountID: undefined,
                    isTrackIntentUser: false,
                    formatPhoneNumber,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    getCurrencySymbol: getCurrencySymbolLocal,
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
                setWorkspaceApprovalMode(policy, CARLOS_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, RORY_ACCOUNT_ID, RORY_EMAIL, false, undefined, {
                    isASAPSubmitBetaEnabled: false,
                    personalDetailsByLogins: undefined,
                });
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
                    existingTransactionDraft: undefined,
                    draftTransactionIDs: [],
                    isSelfTourViewed: false,
                    quickAction: undefined,
                    personalDetails: {},
                    delegateAccountID: undefined,
                    isTrackIntentUser: false,
                    formatPhoneNumber,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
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
                        transactionViolations: [],
                        isTrackIntentUser: false,
                        delegateAccountID: undefined,
                        rules: undefined,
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
                const reports = getTransactionAndExpenseReports(reportID);

                // When splitting the held expense
                updateSplitTransactionsFromSplitExpensesFlow({
                    translate: translateLocal,
                    personalDetailsByLogins: {},
                    isVendorMatchingBetaEnabled: false,
                    rules: undefined,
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
                    allPolicyTags: {},
                    personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
                    transactionReport: reports.transactionReport,
                    expenseReport: reports.expenseReport,
                    isOffline: false,
                    delegateAccountID: undefined,
                    isTrackIntentUser: false,
                    formatPhoneNumber,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    getCurrencySymbol: getCurrencySymbolLocal,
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
    });

    describe('undeleteTransactions', () => {
        const ADMIN_ACCOUNT_ID = CARLOS_ACCOUNT_ID;
        const ADMIN_EMAIL = CARLOS_EMAIL;
        const MEMBER_ACCOUNT_ID = RORY_ACCOUNT_ID;
        const MEMBER_EMAIL = RORY_EMAIL;
        const trashedExpenseID = 'trashed-member-expense';
        const transactionThreadReportID = '601';
        const memberChatReportID = '602';

        const buildTrashedMemberExpense = async () => {
            const memberChat: Report = {...createRandomReport(602, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT), reportID: memberChatReportID, ownerAccountID: MEMBER_ACCOUNT_ID};
            const transactionThread: Report = {
                ...createRandomReport(601),
                reportID: transactionThreadReportID,
                parentReportID: memberChatReportID,
                parentReportActionID: 'iou-action-for-trashed',
                ownerAccountID: MEMBER_ACCOUNT_ID,
            };
            const iouAction: ReportAction = {
                ...buildOptimisticIOUReportAction({
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    amount: 2584,
                    currency: CONST.CURRENCY.USD,
                    comment: '',
                    participants: [{accountID: MEMBER_ACCOUNT_ID, login: MEMBER_EMAIL}],
                    transactionID: trashedExpenseID,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                }),
                reportID: memberChatReportID,
                childReportID: transactionThreadReportID,
                actorAccountID: MEMBER_ACCOUNT_ID,
                reportActionID: 'iou-action-for-trashed',
            };
            const trashedExpense: Transaction = {
                transactionID: trashedExpenseID,
                amount: -2584,
                currency: CONST.CURRENCY.USD,
                merchant: 'Third Party Merchant',
                created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                comment: {comment: '', liabilityType: 'corporate'},
                reportID: CONST.REPORT.TRASH_REPORT_ID,
            };

            await Onyx.merge(ONYXKEYS.SESSION, {email: ADMIN_EMAIL, accountID: ADMIN_ACCOUNT_ID});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${memberChatReportID}`, memberChat);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThread);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${memberChatReportID}`, {[iouAction.reportActionID]: iouAction});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${trashedExpenseID}`, trashedExpense);
            await waitForBatchedUpdates();
        };

        const triggerUndelete = async () => {
            let allTransactions: OnyxCollection<Transaction>;
            let allReports: OnyxCollection<Report>;
            await getOnyxData({key: ONYXKEYS.COLLECTION.TRANSACTION, callback: (value) => (allTransactions = value)});
            await getOnyxData({key: ONYXKEYS.COLLECTION.REPORT, callback: (value) => (allReports = value)});
            const transactions = Object.values(allTransactions ?? {}).filter((t): t is Transaction => t?.transactionID === trashedExpenseID);

            undeleteTransactionsAction({
                transactionIDs: [trashedExpenseID],
                transactions,
                isASAPSubmitBetaEnabled: false,
                accountID: ADMIN_ACCOUNT_ID,
                email: ADMIN_EMAIL,
                currentUserPersonalDetails: createCurrentUserPersonalDetails(ADMIN_EMAIL, ADMIN_ACCOUNT_ID),
                policy: undefined,
                policyTagList: {},
                allTransactionViolation: {},
                reports: allReports,
                rules: undefined,
                cardList: undefined,
                isTrackIntentUser: false,
                personalPolicyOutputCurrency: undefined,
                selfDMReportActions: undefined,
                delegateAccountID: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
            });
            await waitForBatchedUpdates();
        };

        it('writes an UNDELETED_TRANSACTION action attributed to the admin on the transaction thread', async () => {
            // Given an expense owned by a member that is sitting in the trash
            await buildTrashedMemberExpense();

            // When the admin undeletes it
            await triggerUndelete();

            // Then an UNDELETED_TRANSACTION action lands on a transaction-thread report with the admin as the actor
            // The deleted-expense branch of getChangeTransactionsReportOnyxData builds a fresh optimistic thread, so look across every REPORT_ACTIONS collection rather than guessing its reportID
            let undeletedAction: ReportAction | undefined;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                callback: (allReportActions) => {
                    for (const actionsForReport of Object.values(allReportActions ?? {})) {
                        const found = Object.values(actionsForReport ?? {}).find((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.UNDELETED_TRANSACTION);
                        if (found) {
                            undeletedAction = found;
                            return;
                        }
                    }
                },
            });
            expect(undeletedAction).toBeDefined();
            expect(undeletedAction?.actorAccountID).toBe(ADMIN_ACCOUNT_ID);
        });

        it('restores the transaction optimistically from trash to unreported', async () => {
            // Given a trashed member expense
            await buildTrashedMemberExpense();

            // When the admin undeletes it
            await triggerUndelete();

            // Then the transaction is immediately out of trash
            const transaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${trashedExpenseID}`);
            expect(transaction?.reportID).not.toBe(CONST.REPORT.TRASH_REPORT_ID);
        });
    });
});
