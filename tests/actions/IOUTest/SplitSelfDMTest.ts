import initOnyxDerivedValues from '@libs/actions/OnyxDerived';
import Navigation from '@libs/Navigation/Navigation';
import {getOriginalMessage, isMoneyRequestAction} from '@libs/ReportActionsUtils';
import {buildOptimisticIOUReportAction} from '@libs/ReportUtils';

import updateSplitTransactionsFromSplitExpensesFlow from '@pages/iou/updateSplitTransactionsFromSplitExpensesFlow';

import CONST from '@src/CONST';
import DateUtils from '@src/libs/DateUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportNameValuePairs, SearchResults} from '@src/types/onyx';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type ReportAction from '@src/types/onyx/ReportAction';
import type Transaction from '@src/types/onyx/Transaction';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createPersonalDetails from '../../utils/collections/personalDetails';
import {createSelfDM} from '../../utils/collections/reports';
import createMock from '../../utils/createMock';
import getOnyxValue from '../../utils/getOnyxValue';
import {formatPhoneNumber, getCurrencyDecimalsLocal, getCurrencySymbolLocal, getGlobalFetchMock, getOnyxData, translateLocal} from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';
import waitForNetworkPromises from '../../utils/waitForNetworkPromises';

jest.mock('@src/libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    dismissModal: jest.fn(),
    dismissModalWithReport: jest.fn(),
    dismissToSuperWideRHP: jest.fn(),
    navigateBackToLastSuperWideRHPScreen: jest.fn(),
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
    },
}));

jest.mock('@react-navigation/native');

jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => jest.fn());

jest.mock('@libs/API/writeWhenReady');
jest.mock('@src/libs/SearchQueryUtils', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@src/libs/SearchQueryUtils');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        getCurrentSearchQueryJSON: jest.fn().mockReturnValue(null),
        buildCannedSearchQuery: jest.fn(),
    };
});

const RORY_EMAIL = 'rory@expensifail.com';
const RORY_ACCOUNT_ID = 3;

const currentUserPersonalDetails: CurrentUserPersonalDetails = {
    ...createPersonalDetails(RORY_ACCOUNT_ID),
    login: RORY_EMAIL,
    email: RORY_EMAIL,
    displayName: RORY_EMAIL,
    avatar: 'https://example.com/avatar.jpg',
};

beforeAll(() => {
    Onyx.init({
        keys: ONYXKEYS,
        initialKeyStates: {
            [ONYXKEYS.SESSION]: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
        },
    });
    initOnyxDerivedValues();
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

describe('updateSplitTransactionsFromSplitExpensesFlow - selfDM', () => {
    /**
     * Creates a tracked expense in a selfDM report and returns the related objects.
     */
    async function setupSelfDMTrackedExpense() {
        const selfDMReport = createSelfDM(1, RORY_ACCOUNT_ID);
        const originalTransactionID = 'orig-transaction-selfDM';

        const originalTransaction: Transaction = {
            transactionID: originalTransactionID,
            // Tracked expenses live in the selfDM report (not UNREPORTED_REPORT_ID)
            reportID: selfDMReport.reportID,
            amount: -2000,
            currency: CONST.CURRENCY.USD,
            created: DateUtils.getDBTime(),
            merchant: 'Grocery Store',
            comment: {comment: ''},
        } as Transaction;

        const trackIouAction = {
            ...buildOptimisticIOUReportAction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                amount: 2000,
                currency: CONST.CURRENCY.USD,
                comment: '',
                participants: [{accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}],
                transactionID: originalTransactionID,
                isPersonalTrackingExpense: true,
            }),
        } as ReportAction;

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, originalTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`, {
            [trackIouAction.reportActionID]: trackIouAction,
        });
        await waitForBatchedUpdates();

        return {selfDMReport, originalTransaction, trackIouAction};
    }

    it('stores new IOU actions in the selfDM report when splitting a tracked expense', async () => {
        const {selfDMReport, originalTransaction, trackIouAction} = await setupSelfDMTrackedExpense();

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
                reportID: selfDMReport.reportID,
                originalTransactionID: originalTransaction.transactionID,
                splitExpenses: [
                    {
                        transactionID: 'split-transaction-1',
                        amount: 1000,
                        reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                        created: DateUtils.getDBTime(),
                        merchant: 'Grocery Store',
                    },
                    {
                        transactionID: 'split-transaction-2',
                        amount: 1000,
                        reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                        created: DateUtils.getDBTime(),
                        merchant: 'Grocery Store',
                    },
                ],
                splitExpensesTotal: 2000,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: undefined,
            firstIOU: trackIouAction,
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
        await waitForNetworkPromises();
        await waitForBatchedUpdates();

        const selfDMReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`);
        const newSplitIouActions = Object.values(selfDMReportActions ?? {}).filter(
            (action): action is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> => isMoneyRequestAction(action) && action.reportActionID !== trackIouAction.reportActionID,
        );

        // Exactly two new split IOU actions (one per split expense) should be added to the selfDM report
        expect(newSplitIouActions).toHaveLength(2);

        // Then the modal is dismissed with no report target, because a selfDM split returns the user to the selfDM chat itself
        expect(jest.mocked(Navigation.dismissModal)).toHaveBeenCalled();
        expect(jest.mocked(Navigation.dismissModalWithReport)).not.toHaveBeenCalled();
    });

    it('new split transactions retain UNREPORTED_REPORT_ID when splitting a selfDM tracked expense', async () => {
        const {selfDMReport, originalTransaction, trackIouAction} = await setupSelfDMTrackedExpense();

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
                reportID: selfDMReport.reportID,
                originalTransactionID: originalTransaction.transactionID,
                splitExpenses: [
                    {
                        transactionID: 'split-transaction-A',
                        amount: 1000,
                        reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                        created: DateUtils.getDBTime(),
                        merchant: 'Grocery Store',
                    },
                    {
                        transactionID: 'split-transaction-B',
                        amount: 1000,
                        reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                        created: DateUtils.getDBTime(),
                        merchant: 'Grocery Store',
                    },
                ],
                splitExpensesTotal: 2000,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: undefined,
            firstIOU: trackIouAction,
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
        await waitForNetworkPromises();
        await waitForBatchedUpdates();

        const splitTransaction1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}split-transaction-A`);
        const splitTransaction2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}split-transaction-B`);

        // selfDM split transactions should keep UNREPORTED_REPORT_ID (not get assigned to an IOU report)
        expect(splitTransaction1?.reportID).toBe(CONST.REPORT.UNREPORTED_REPORT_ID);
        expect(splitTransaction2?.reportID).toBe(CONST.REPORT.UNREPORTED_REPORT_ID);
    });

    it('snapshot entries after creation use real transaction IDs (not random snap IDs)', async () => {
        const {selfDMReport, originalTransaction, trackIouAction} = await setupSelfDMTrackedExpense();

        const splitTransactionId1 = 'snap-real-transaction-1';
        const splitTransactionId2 = 'snap-real-transaction-2';

        // Set up a snapshot that contains the original transaction, simulating the state
        // where the user is on the Expenses screen and the snapshot has the tracked expense
        const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}-2` as `${typeof ONYXKEYS.COLLECTION.SNAPSHOT}${string}`;
        const originalTransactionSnapshotKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransaction.transactionID}` satisfies `${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}`;
        const snapshotFixtureData: SearchResults['data'] = {};
        snapshotFixtureData[originalTransactionSnapshotKey] = originalTransaction;
        await Onyx.merge(
            snapshotKey,
            createMock<SearchResults>({
                data: snapshotFixtureData,
                search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE, isLoading: false},
            }),
        );
        await waitForBatchedUpdates();

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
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
            key: ONYXKEYS.COLLECTION.SNAPSHOT,
            callback: (value) => {
                allSnapshots = value as OnyxCollection<SearchResults>;
            },
        });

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
                reportID: selfDMReport.reportID,
                originalTransactionID: originalTransaction.transactionID,
                splitExpenses: [
                    {
                        transactionID: splitTransactionId1,
                        amount: 1000,
                        reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                        created: DateUtils.getDBTime(),
                        merchant: 'Grocery Store',
                    },
                    {
                        transactionID: splitTransactionId2,
                        amount: 1000,
                        reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                        created: DateUtils.getDBTime(),
                        merchant: 'Grocery Store',
                    },
                ],
                splitExpensesTotal: 2000,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: undefined,
            firstIOU: trackIouAction,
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
        await waitForNetworkPromises();
        await waitForBatchedUpdates();

        // Snapshot should contain entries with the real draft IDs, not random IDs from rand64().
        // If random IDs were used, useAllTransactions() would merge them alongside the real Onyx
        // entries causing getChildTransactions to find fake children on the next edit and incorrectly
        // delete them from the snapshot.
        const snapshot = (await getOnyxValue(snapshotKey)) as SearchResults | undefined;
        const snapshotData = snapshot?.data ?? {};
        const snapshotTransactionKeys = Object.keys(snapshotData).filter((key) => key.startsWith(ONYXKEYS.COLLECTION.TRANSACTION));

        expect(snapshotTransactionKeys).toContain(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionId1}`);
        expect(snapshotTransactionKeys).toContain(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitTransactionId2}`);
        // Original transaction should be removed from snapshot and replaced by splits
        expect(snapshotTransactionKeys).not.toContain(originalTransactionSnapshotKey);
    });

    it('split transactions remain visible after editing selfDM splits', async () => {
        const {selfDMReport, originalTransaction, trackIouAction} = await setupSelfDMTrackedExpense();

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

        // Step 1: Create the splits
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
                reportID: selfDMReport.reportID,
                originalTransactionID: originalTransaction.transactionID,
                splitExpenses: [
                    {
                        transactionID: 'edit-transaction-1',
                        amount: 1000,
                        reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                        created: DateUtils.getDBTime(),
                        merchant: 'Grocery Store',
                    },
                    {
                        transactionID: 'edit-transaction-2',
                        amount: 1000,
                        reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                        created: DateUtils.getDBTime(),
                        merchant: 'Grocery Store',
                    },
                ],
                splitExpensesTotal: 2000,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: undefined,
            firstIOU: trackIouAction,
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
        await waitForNetworkPromises();
        await waitForBatchedUpdates();

        // Step 2: Re-fetch allTransactions (now contains the created children)
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.TRANSACTION,
            callback: (value) => {
                allTransactions = value;
            },
        });

        // Step 3: Edit the splits (change amounts)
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
                reportID: selfDMReport.reportID,
                originalTransactionID: originalTransaction.transactionID,
                splitExpenses: [
                    {
                        transactionID: 'edit-transaction-1',
                        amount: 1500,
                        reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                        created: DateUtils.getDBTime(),
                        merchant: 'Grocery Store',
                    },
                    {
                        transactionID: 'edit-transaction-2',
                        amount: 500,
                        reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                        created: DateUtils.getDBTime(),
                        merchant: 'Grocery Store',
                    },
                ],
                splitExpensesTotal: 2000,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: undefined,
            firstIOU: trackIouAction,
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
        await waitForNetworkPromises();
        await waitForBatchedUpdates();

        // After editing, split transactions should still exist with UNREPORTED_REPORT_ID
        const childTransaction1AfterEdit = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}edit-transaction-1`);
        const childTransaction2AfterEdit = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}edit-transaction-2`);

        expect(childTransaction1AfterEdit?.reportID).toBe(CONST.REPORT.UNREPORTED_REPORT_ID);
        expect(childTransaction2AfterEdit?.reportID).toBe(CONST.REPORT.UNREPORTED_REPORT_ID);
    });

    it('does NOT create a new IOU expense report when splitting a selfDM tracked expense', async () => {
        const {selfDMReport, originalTransaction, trackIouAction} = await setupSelfDMTrackedExpense();

        let allTransactions: OnyxCollection<Transaction>;
        let allReports: OnyxCollection<Report>;
        let allReportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
        const reportsBefore: string[] = [];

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
                for (const key of Object.keys(value ?? {})) {
                    reportsBefore.push(key);
                }
            },
        });
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
            callback: (value) => {
                allReportNameValuePairs = value;
            },
        });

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
                reportID: selfDMReport.reportID,
                originalTransactionID: originalTransaction.transactionID,
                splitExpenses: [
                    {
                        transactionID: 'split-transaction-C',
                        amount: 1000,
                        reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                        created: DateUtils.getDBTime(),
                        merchant: 'Grocery Store',
                    },
                    {
                        transactionID: 'split-transaction-D',
                        amount: 1000,
                        reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                        created: DateUtils.getDBTime(),
                        merchant: 'Grocery Store',
                    },
                ],
                splitExpensesTotal: 2000,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: undefined,
            firstIOU: trackIouAction,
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
        await waitForNetworkPromises();
        await waitForBatchedUpdates();

        let newIouReport: OnyxEntry<Report> | undefined;
        await getOnyxData({
            key: ONYXKEYS.COLLECTION.REPORT,
            callback: (allReportsAfter) => {
                // Check if any NEW IOU-type report was created after the split
                newIouReport = Object.entries(allReportsAfter ?? {})
                    .filter(([key]) => !reportsBefore.includes(key))
                    .map(([, report]) => report)
                    .find((report) => report?.type === CONST.REPORT.TYPE.IOU);
            },
        });

        // No new IOU expense report should be created for selfDM splits
        expect(newIouReport).toBeUndefined();
    });
});

describe('updateSplitTransactionsFromSplitExpensesFlow - report drafts', () => {
    const DRAFT_ONLY_SELF_DM_ID = 'self-dm-draft-only';
    const ORIGINAL_TRANSACTION_ID = 'orig-transaction-draft-selfDM';
    const TRANSACTION_THREAD_ID = 'transaction-thread-draft-selfDM';

    /**
     * Builds a tracked expense whose transaction thread hangs off a selfDM report that is deliberately absent from
     * the REPORT collection. `updateSplitTransactions` can then only recognize this as a selfDM split by reading
     * the report out of the `reportDrafts` param, which makes that plumbing observable.
     */
    async function setupDraftOnlySelfDMTrackedExpense() {
        const selfDMReport = {...createSelfDM(1, RORY_ACCOUNT_ID), reportID: DRAFT_ONLY_SELF_DM_ID};
        const transactionThread: Report = {
            reportID: TRANSACTION_THREAD_ID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: DRAFT_ONLY_SELF_DM_ID,
        };

        const originalTransaction = {
            transactionID: ORIGINAL_TRANSACTION_ID,
            reportID: DRAFT_ONLY_SELF_DM_ID,
            amount: -2000,
            currency: CONST.CURRENCY.USD,
            created: DateUtils.getDBTime(),
            merchant: 'Grocery Store',
            comment: {comment: ''},
        } as Transaction;

        const trackIouAction = {
            ...buildOptimisticIOUReportAction({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                amount: 2000,
                currency: CONST.CURRENCY.USD,
                comment: '',
                participants: [{accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}],
                transactionID: ORIGINAL_TRANSACTION_ID,
                isPersonalTrackingExpense: true,
            }),
        } as ReportAction;

        // The selfDM report is intentionally NOT written to ONYXKEYS.COLLECTION.REPORT
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${TRANSACTION_THREAD_ID}`, transactionThread);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${ORIGINAL_TRANSACTION_ID}`, originalTransaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${DRAFT_ONLY_SELF_DM_ID}`, {
            [trackIouAction.reportActionID]: trackIouAction,
        });
        await waitForBatchedUpdates();

        return {selfDMReport, transactionThread, originalTransaction, trackIouAction};
    }

    async function splitWithReportDrafts(reportDrafts: OnyxCollection<Report>, transactionThread: Report, trackIouAction: ReportAction, reportsOutsideOnyx: OnyxCollection<Report> = {}) {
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

        updateSplitTransactionsFromSplitExpensesFlow({
            translate: translateLocal,
            personalDetailsByLogins: {},
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            allTransactionsList: allTransactions,
            reportTransactionsAndViolations: undefined,
            allReportsList: {...allReports, ...reportsOutsideOnyx},
            reportDrafts,
            allReportActionsList: undefined,
            allReportNameValuePairsList: undefined,
            transactionData: {
                reportID: DRAFT_ONLY_SELF_DM_ID,
                originalTransactionID: ORIGINAL_TRANSACTION_ID,
                splitExpenses: [
                    {
                        transactionID: 'split-transaction-1',
                        amount: 1000,
                        reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                        created: DateUtils.getDBTime(),
                        merchant: 'Grocery Store',
                    },
                    {
                        transactionID: 'split-transaction-2',
                        amount: 1000,
                        reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                        created: DateUtils.getDBTime(),
                        merchant: 'Grocery Store',
                    },
                ],
                splitExpensesTotal: 2000,
            },
            searchContext: {currentSearchHash: -2},
            policyCategories: undefined,
            policy: undefined,
            policyRecentlyUsedCategories: [],
            iouReport: undefined,
            firstIOU: trackIouAction,
            isASAPSubmitBetaEnabled: false,
            currentUserPersonalDetails,
            transactionViolations: {},
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            allPolicyTags: {},
            personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            transactionReport: transactionThread,
            expenseReport: undefined,
            isOffline: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            formatPhoneNumber,
        });

        await waitForBatchedUpdates();
        await waitForNetworkPromises();
        await waitForBatchedUpdates();

        const selfDMReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${DRAFT_ONLY_SELF_DM_ID}`);
        return Object.values(selfDMReportActions ?? {}).filter(
            (action): action is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> => isMoneyRequestAction(action) && action.reportActionID !== trackIouAction.reportActionID,
        );
    }

    it('routes splits to a selfDM chat that only exists in the drafts passed by the caller', async () => {
        // Given a tracked expense whose selfDM parent chat lives only in the REPORT_DRAFT collection
        const {selfDMReport, transactionThread, trackIouAction} = await setupDraftOnlySelfDMTrackedExpense();

        // When the caller hands that draft collection to the split flow
        const newSplitIouActions = await splitWithReportDrafts({[`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${DRAFT_ONLY_SELF_DM_ID}`]: selfDMReport}, transactionThread, trackIouAction);

        // Then the parent chat resolves from that draft, so the split is treated as a selfDM split and both new
        // IOU actions land in the selfDM report instead of a freshly created expense report
        expect(newSplitIouActions).toHaveLength(2);
    });

    it('routes splits to a selfDM chat that only exists in the reports passed by the caller', async () => {
        // Given a tracked expense whose selfDM parent chat is in neither Onyx nor the drafts, only in the reports the caller collected, like a Search-only report
        const {selfDMReport, transactionThread, trackIouAction} = await setupDraftOnlySelfDMTrackedExpense();

        // When the caller hands that report collection to the split flow
        const newSplitIouActions = await splitWithReportDrafts({}, transactionThread, trackIouAction, {[`${ONYXKEYS.COLLECTION.REPORT}${DRAFT_ONLY_SELF_DM_ID}`]: selfDMReport});

        // Then the parent chat resolves from it: both new IOU actions land in the selfDM report, and the original expense's action there is the one removed
        expect(newSplitIouActions).toHaveLength(2);
        const selfDMReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${DRAFT_ONLY_SELF_DM_ID}`);
        const originalExpenseAction = selfDMReportActions?.[trackIouAction.reportActionID];
        expect(isMoneyRequestAction(originalExpenseAction) ? getOriginalMessage(originalExpenseAction)?.IOUTransactionID : undefined).toBeFalsy();
    });

    it('does not fall back to the REPORT_DRAFT collection in Onyx when the caller passes no drafts', async () => {
        // Given the same selfDM parent chat, this time reachable only through the deprecated Onyx.connect collection
        const {selfDMReport, transactionThread, trackIouAction} = await setupDraftOnlySelfDMTrackedExpense();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${DRAFT_ONLY_SELF_DM_ID}`, selfDMReport);
        await waitForBatchedUpdates();

        // When the caller passes an empty draft collection, which means "I checked, there is no draft"
        const newSplitIouActions = await splitWithReportDrafts({}, transactionThread, trackIouAction);

        // Then the parent chat stays unresolved and nothing is routed to the selfDM report, proving this flow no
        // longer reads ONYXKEYS.COLLECTION.REPORT_DRAFT behind the caller's back (https://github.com/Expensify/App/issues/66414)
        expect(newSplitIouActions).toHaveLength(0);
    });
});
