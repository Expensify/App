import {getUpdateMoneyRequestParams} from '@libs/actions/IOU/UpdateMoneyRequest';
import initOnyxDerivedValues from '@libs/actions/OnyxDerived';
import {isRecord} from '@libs/ObjectUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyTagLists, RecentlyUsedTags, Report, ReportNameValuePairs, Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import {getCurrencyDecimalsLocal, getCurrencySymbolLocal, translateLocal} from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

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

const RORY_EMAIL = 'rory@expensifail.com';
const RORY_ACCOUNT_ID = 3;

const TRANSACTION_ID = 'testTransactionID';
const REPORT_ID = 'testReportID';
const IOU_REPORT_ID = 'testIOUReportID';
const POLICY_ID = 'testPolicyID';

function isRecentlyUsedTags<TKey extends string>(value: unknown, tagListName: TKey): value is Pick<RecentlyUsedTags, TKey> {
    if (!isRecord(value)) {
        return false;
    }

    const tags = value[tagListName];
    return Array.isArray(tags) && tags.every((tag: unknown): tag is string => typeof tag === 'string');
}

const transactionThreadReport: Report = {
    reportID: REPORT_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    parentReportID: IOU_REPORT_ID,
    parentReportActionID: 'testParentReportActionID',
} as Report;

const iouReport: Report = {
    reportID: IOU_REPORT_ID,
    type: CONST.REPORT.TYPE.IOU,
    policyID: POLICY_ID,
    total: 1000,
    currency: CONST.CURRENCY.USD,
    ownerAccountID: RORY_ACCOUNT_ID,
} as Report;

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
    return Onyx.clear().then(waitForBatchedUpdates);
});

afterEach(() => {
    jest.clearAllMocks();
});

describe('getUpdateMoneyRequestParams — policyTagList', () => {
    it('should NOT add POLICY_RECENTLY_USED_TAGS to optimisticData when tag is not in transactionChanges', () => {
        // Given a policyTagList with tags
        const tagListName = 'Category';
        const tag1 = 'tag1';
        const policyTagList: PolicyTagLists = {
            [tagListName]: {
                name: tagListName,
                required: false,
                orderWeight: 0,
                tags: {[tag1]: {enabled: true, name: tag1}},
            },
        };

        // When updating a field other than tag
        const {onyxData} = getUpdateMoneyRequestParams({
            translate: translateLocal,
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            iouReportOwnerLogin: undefined,
            transactionID: TRANSACTION_ID,
            transaction: undefined,
            transactionThreadReport,
            iouReport,
            delegateAccountID: undefined,
            transactionChanges: {merchant: 'Some Merchant'},
            policy: undefined,
            policyTagList,
            reportPolicyTags: policyTagList,
            policyCategories: undefined,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            isASAPSubmitBetaEnabled: false,
            isTrackIntentUser: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
        });

        // Then no recently used tags entry should be added
        const recentlyUsedTagsEntry = onyxData.optimisticData?.find((entry) => String(entry.key).includes(ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS));
        expect(recentlyUsedTagsEntry).toBeUndefined();
    });

    it('should add the new tag to POLICY_RECENTLY_USED_TAGS in optimisticData when tag changes', () => {
        // Given a policyTagList with two tags
        const tagListName = 'Category';
        const tag1 = 'tag1';
        const tag2 = 'tag2';
        const policyTagList: PolicyTagLists = {
            [tagListName]: {
                name: tagListName,
                required: false,
                orderWeight: 0,
                tags: {[tag1]: {enabled: true, name: tag1}, [tag2]: {enabled: true, name: tag2}},
            },
        };

        // When updating the tag field
        const {onyxData} = getUpdateMoneyRequestParams({
            translate: translateLocal,
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            iouReportOwnerLogin: undefined,
            transactionID: TRANSACTION_ID,
            transaction: undefined,
            transactionThreadReport,
            iouReport,
            delegateAccountID: undefined,
            transactionChanges: {tag: tag1},
            policy: undefined,
            policyTagList,
            reportPolicyTags: policyTagList,
            policyCategories: undefined,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            isASAPSubmitBetaEnabled: false,
            isTrackIntentUser: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
        });

        // Then the tag should appear in the recently used tags for the correct policy and tag list
        const recentlyUsedTagsEntry = onyxData.optimisticData?.find((entry) => entry.key === `${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS}${POLICY_ID}`);
        expect(recentlyUsedTagsEntry).toBeDefined();
        if (!recentlyUsedTagsEntry || !isRecentlyUsedTags(recentlyUsedTagsEntry.value, tagListName)) {
            throw new Error('Expected recently used tags for the changed tag list');
        }
        expect(recentlyUsedTagsEntry.value[tagListName]).toContain(tag1);
    });

    it('should prepend the new tag before existing recently used tags', () => {
        // Given a policyTagList and an existing recently used tag
        const tagListName = 'Category';
        const tag1 = 'tag1';
        const tag2 = 'tag2';
        const policyTagList: PolicyTagLists = {
            [tagListName]: {
                name: tagListName,
                required: false,
                orderWeight: 0,
                tags: {[tag1]: {enabled: true, name: tag1}, [tag2]: {enabled: true, name: tag2}},
            },
        };

        // When updating the tag to tag2 while tag1 is already in recently used
        const {onyxData} = getUpdateMoneyRequestParams({
            translate: translateLocal,
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            iouReportOwnerLogin: undefined,
            transactionID: TRANSACTION_ID,
            transaction: undefined,
            transactionThreadReport,
            iouReport,
            delegateAccountID: undefined,
            transactionChanges: {tag: tag2},
            policy: undefined,
            policyTagList,
            reportPolicyTags: policyTagList,
            policyRecentlyUsedTags: {[tagListName]: [tag1]},
            policyCategories: undefined,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            isASAPSubmitBetaEnabled: false,
            isTrackIntentUser: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
        });

        // Then the new tag should be first and the old tag should still be present
        const recentlyUsedTagsEntry = onyxData.optimisticData?.find((entry) => entry.key === `${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS}${POLICY_ID}`);
        expect(recentlyUsedTagsEntry).toBeDefined();
        if (!recentlyUsedTagsEntry || !isRecentlyUsedTags(recentlyUsedTagsEntry.value, tagListName)) {
            throw new Error('Expected recently used tags for the changed tag list');
        }
        expect(recentlyUsedTagsEntry.value[tagListName].at(0)).toBe(tag2);
        expect(recentlyUsedTagsEntry.value[tagListName]).toContain(tag1);
    });

    it('should deduplicate when the same tag is set again', () => {
        // Given a policyTagList and tag1 already in recently used
        const tagListName = 'Category';
        const tag1 = 'tag1';
        const tag2 = 'tag2';
        const policyTagList: PolicyTagLists = {
            [tagListName]: {
                name: tagListName,
                required: false,
                orderWeight: 0,
                tags: {[tag1]: {enabled: true, name: tag1}, [tag2]: {enabled: true, name: tag2}},
            },
        };

        // When updating the tag to tag1 which already exists in recently used
        const {onyxData} = getUpdateMoneyRequestParams({
            translate: translateLocal,
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            iouReportOwnerLogin: undefined,
            transactionID: TRANSACTION_ID,
            transaction: undefined,
            transactionThreadReport,
            iouReport,
            delegateAccountID: undefined,
            transactionChanges: {tag: tag1},
            policy: undefined,
            policyTagList,
            reportPolicyTags: policyTagList,
            policyRecentlyUsedTags: {[tagListName]: [tag1, tag2]},
            policyCategories: undefined,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            isASAPSubmitBetaEnabled: false,
            isTrackIntentUser: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
        });

        // Then tag1 should appear exactly once and be at the front
        const recentlyUsedTagsEntry = onyxData.optimisticData?.find((entry) => entry.key === `${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS}${POLICY_ID}`);
        expect(recentlyUsedTagsEntry).toBeDefined();
        if (!recentlyUsedTagsEntry || !isRecentlyUsedTags(recentlyUsedTagsEntry.value, tagListName)) {
            throw new Error('Expected recently used tags for the changed tag list');
        }
        expect(recentlyUsedTagsEntry.value[tagListName].filter((tag) => tag === tag1)).toHaveLength(1);
        expect(recentlyUsedTagsEntry.value[tagListName].at(0)).toBe(tag1);
    });

    it('should fall back to the same behavior as passing an empty policyTagList when policyTagList is undefined and Onyx has no policy tags data', () => {
        // Given no policyTagList is provided and no policy tags in Onyx
        const tag1 = 'tag1';

        // When updating the tag with policyTagList: undefined
        const {onyxData: withUndefined} = getUpdateMoneyRequestParams({
            translate: translateLocal,
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            iouReportOwnerLogin: undefined,
            transactionID: TRANSACTION_ID,
            transaction: undefined,
            transactionThreadReport,
            iouReport,
            delegateAccountID: undefined,
            transactionChanges: {tag: tag1},
            policy: undefined,
            policyTagList: undefined,
            reportPolicyTags: undefined,
            policyCategories: undefined,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            isASAPSubmitBetaEnabled: false,
            isTrackIntentUser: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
        });

        // When updating the tag with policyTagList: {} (empty)
        const {onyxData: withEmpty} = getUpdateMoneyRequestParams({
            translate: translateLocal,
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            iouReportOwnerLogin: undefined,
            transactionID: TRANSACTION_ID,
            transaction: undefined,
            transactionThreadReport,
            iouReport,
            delegateAccountID: undefined,
            transactionChanges: {tag: tag1},
            policy: undefined,
            policyTagList: {},
            reportPolicyTags: {},
            policyCategories: undefined,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            isASAPSubmitBetaEnabled: false,
            isTrackIntentUser: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
        });

        // Then both should produce the same optimistic data (an undefined policy tag list is treated the same as an empty one)
        const entryWithUndefined = withUndefined.optimisticData?.find((entry) => entry.key === `${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS}${POLICY_ID}`);
        const entryWithEmpty = withEmpty.optimisticData?.find((entry) => entry.key === `${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS}${POLICY_ID}`);
        expect(entryWithUndefined?.value).toEqual(entryWithEmpty?.value);
    });
});

describe('getUpdateMoneyRequestParams — distance rate change with pending waypoints', () => {
    const distancePolicy: Policy = {
        ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
        id: POLICY_ID,
        customUnits: {
            distance: {
                name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                customUnitID: 'distance',
                rates: {
                    rate1: {customUnitRateID: 'rate1', currency: CONST.CURRENCY.USD, rate: 1},
                    rate2: {customUnitRateID: 'rate2', currency: CONST.CURRENCY.USD, rate: 2},
                },
                attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
            },
        },
    };

    function buildDistanceTransaction(overrides: Partial<Transaction>): Transaction {
        return {
            transactionID: TRANSACTION_ID,
            reportID: IOU_REPORT_ID,
            amount: 1000,
            currency: CONST.CURRENCY.USD,
            created: '2024-01-01',
            merchant: '10.00 mi @ $1.00 / mi',
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitRateID: 'rate1',
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                },
            },
            pendingFields: {waypoints: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            ...overrides,
        } as Transaction;
    }

    function getParamsForRateChange(transaction: Transaction) {
        return getUpdateMoneyRequestParams({
            translate: translateLocal,
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            iouReportOwnerLogin: undefined,
            transactionID: TRANSACTION_ID,
            transaction,
            transactionThreadReport,
            iouReport,
            delegateAccountID: undefined,
            transactionChanges: {customUnitRateID: 'rate2'},
            policy: distancePolicy,
            policyTagList: undefined,
            reportPolicyTags: undefined,
            policyCategories: undefined,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            isASAPSubmitBetaEnabled: false,
            isTrackIntentUser: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
        });
    }

    it('should build an optimistic MODIFIED_EXPENSE from the passed transaction when the route distance is known', async () => {
        // Given a distance expense whose route distance is known on the transaction passed by the caller,
        // while Onyx only holds a snapshot with no locally known distance
        const transaction = buildDistanceTransaction({
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitRateID: 'rate1',
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    quantity: 10,
                },
            },
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, buildDistanceTransaction({}));
        await waitForBatchedUpdates();

        // When changing the distance rate
        const {params} = getParamsForRateChange(transaction);

        // Then the passed transaction is what gets read, not the Onyx snapshot
        expect(params.reportActionID).toBeDefined();
    });

    it('should NOT build an optimistic MODIFIED_EXPENSE when no route distance is known locally', async () => {
        // Given a distance expense with pending waypoints and no locally known distance (no quantity, no routes)
        const transaction = buildDistanceTransaction({});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
        await waitForBatchedUpdates();

        // When changing the distance rate
        const {params} = getParamsForRateChange(transaction);

        // Then the report action is left to the server, which owns the MapBox route response
        expect(params.reportActionID).toBeUndefined();
    });

    it('should NOT build an optimistic MODIFIED_EXPENSE when the pending waypoint edit zeroed the amount and cleared the distance', async () => {
        // Given a distance expense whose waypoints were just edited: the amount was zeroed and the prior route's
        // quantity/routes were cleared too, since the server hasn't recomputed the new route yet
        const transaction = buildDistanceTransaction({
            amount: 0,
            modifiedAmount: 0,
            comment: {
                type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitRateID: 'rate1',
                    distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    quantity: null,
                },
            },
            routes: undefined,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
        await waitForBatchedUpdates();

        // When changing the distance rate
        const {params} = getParamsForRateChange(transaction);

        // Then there is no local distance left to build an optimistic report action from
        expect(params.reportActionID).toBeUndefined();
    });
});

describe('getUpdateMoneyRequestParams — receipt page count', () => {
    const WAYPOINTS = {
        waypoint0: {address: '123 Start St', lat: 40.7128, lng: -74.006, keyForList: 'start'},
        waypoint1: {address: '456 End Ave', lat: 41.5, lng: -73.5, keyForList: 'stop'},
    };

    function buildTransactionWithMultiPagePDF(iouRequestType: Transaction['iouRequestType'], waypoints?: typeof WAYPOINTS): Transaction {
        return {
            transactionID: TRANSACTION_ID,
            reportID: IOU_REPORT_ID,
            amount: 1000,
            currency: CONST.CURRENCY.USD,
            created: '2024-01-01',
            merchant: '10.00 mi @ $1.00 / mi',
            iouRequestType,
            comment: waypoints ? {waypoints} : {},
            receipt: {source: 'https://example.com/receipt.pdf', filename: 'receipt.pdf', pageCount: 3},
        } as Transaction;
    }

    function getOptimisticPageCountForDistanceChange(transaction: Transaction) {
        const {onyxData} = getUpdateMoneyRequestParams({
            translate: translateLocal,
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            iouReportOwnerLogin: undefined,
            transactionID: TRANSACTION_ID,
            transaction,
            transactionThreadReport,
            iouReport,
            delegateAccountID: undefined,
            transactionChanges: {distance: 20},
            policy: undefined,
            policyTagList: undefined,
            reportPolicyTags: undefined,
            policyCategories: undefined,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            isASAPSubmitBetaEnabled: false,
            isTrackIntentUser: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
        });

        const optimisticTransaction: unknown = onyxData.optimisticData?.find((entry) => entry.key === `${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`)?.value;
        if (!isRecord(optimisticTransaction) || !isRecord(optimisticTransaction.receipt)) {
            throw new Error('Expected an optimistic transaction with a receipt');
        }
        return optimisticTransaction.receipt.pageCount;
    }

    it('clears the page count when the map receipt is about to be regenerated', async () => {
        // Given a map distance expense whose receipt is a 3-page PDF
        const transaction = buildTransactionWithMultiPagePDF(CONST.IOU.REQUEST_TYPE.DISTANCE_MAP, WAYPOINTS);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
        await waitForBatchedUpdates();

        // When the distance changes
        // Then the stale count is cleared so the badge cannot outlive the receipt it described
        expect(getOptimisticPageCountForDistanceChange(transaction)).toBeNull();
    });

    it('clears the page count for a manual distance expense that carries waypoints', async () => {
        // Given a manual distance expense that still has waypoints, so its receipt is a generated map
        const transaction = buildTransactionWithMultiPagePDF(CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL, WAYPOINTS);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
        await waitForBatchedUpdates();

        // When the distance changes
        expect(getOptimisticPageCountForDistanceChange(transaction)).toBeNull();
    });

    it('keeps the page count for an odometer expense, whose receipt is uploaded', async () => {
        // Given an odometer distance expense whose 3-page PDF was uploaded by the user
        const transaction = buildTransactionWithMultiPagePDF(CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
        await waitForBatchedUpdates();

        // When the distance changes
        // Then the count survives, because nothing regenerates that receipt
        expect(getOptimisticPageCountForDistanceChange(transaction)).toBe(3);
    });
});

describe('getUpdateMoneyRequestParams — next step of a submitted report', () => {
    const expenseReport: Report = {
        reportID: IOU_REPORT_ID,
        type: CONST.REPORT.TYPE.EXPENSE,
        policyID: POLICY_ID,
        total: -1000,
        currency: CONST.CURRENCY.USD,
        ownerAccountID: RORY_ACCOUNT_ID,
        stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
        statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
    };

    function buildPolicy(approvalMode: Policy['approvalMode']): Policy {
        return {
            ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
            id: POLICY_ID,
            approvalMode,
        };
    }

    const submittedTransaction: Transaction = {
        transactionID: TRANSACTION_ID,
        reportID: IOU_REPORT_ID,
        amount: -1000,
        currency: CONST.CURRENCY.USD,
        created: '2024-01-01',
        merchant: 'Merchant',
        reimbursable: true,
    };

    function hasOptimisticNextStep(report: Report, policy: Policy, transactionChanges: Parameters<typeof getUpdateMoneyRequestParams>[0]['transactionChanges']): boolean {
        const {onyxData} = getUpdateMoneyRequestParams({
            translate: translateLocal,
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            iouReportOwnerLogin: undefined,
            transactionID: TRANSACTION_ID,
            transaction: submittedTransaction,
            transactionThreadReport,
            iouReport: report,
            delegateAccountID: undefined,
            transactionChanges,
            policy,
            policyTagList: undefined,
            reportPolicyTags: undefined,
            policyCategories: undefined,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            isASAPSubmitBetaEnabled: false,
            isTrackIntentUser: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
        });

        return !!onyxData.optimisticData?.some((entry) => entry.key === `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}` && isRecord(entry.value) && 'nextStep' in entry.value);
    }

    beforeEach(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, submittedTransaction);
        await waitForBatchedUpdates();
    });

    it('should rebuild the next step when reimbursable changes on a submitted report of an Optional approval policy', () => {
        // Given a submitted expense report on a policy with Optional approvals, whose next step depends on its reimbursable spend
        const policy = buildPolicy(CONST.POLICY.APPROVAL_MODE.OPTIONAL);

        // When the expense is made non-reimbursable
        // Then the next step is rebuilt, since the report may now need no further action
        expect(hasOptimisticNextStep(expenseReport, policy, {reimbursable: false})).toBe(true);
    });

    it('should NOT rebuild the next step when reimbursable changes on a submitted report of a Basic approval policy', () => {
        // Given a submitted expense report on a policy with Basic approvals, which keeps waiting on the same approver
        const policy = buildPolicy(CONST.POLICY.APPROVAL_MODE.BASIC);

        // When the expense is made non-reimbursable
        // Then the next step isn't rebuilt, so the approver isn't looked up again
        expect(hasOptimisticNextStep(expenseReport, policy, {reimbursable: false})).toBe(false);
    });

    it('should NOT rebuild the next step when something other than reimbursable changes on a submitted report of an Optional approval policy', () => {
        // Given a submitted expense report on a policy with Optional approvals
        const policy = buildPolicy(CONST.POLICY.APPROVAL_MODE.OPTIONAL);

        // When a field that doesn't affect the reimbursable spend changes
        // Then the next step isn't rebuilt, since it stays the same
        expect(hasOptimisticNextStep(expenseReport, policy, {merchant: 'New Merchant'})).toBe(false);
    });

    it('should NOT rebuild the next step when reimbursable changes on an approved report of an Optional approval policy', () => {
        // Given an approved expense report on a policy with Optional approvals
        const policy = buildPolicy(CONST.POLICY.APPROVAL_MODE.OPTIONAL);
        const approvedReport: Report = {...expenseReport, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED};

        // When the expense is made non-reimbursable
        // Then the next step isn't rebuilt, since only open and submitted reports get an optimistic next step here
        expect(hasOptimisticNextStep(approvedReport, policy, {reimbursable: false})).toBe(false);
    });
});

describe('getUpdateMoneyRequestParams — formula report title', () => {
    const TRIP_TITLE_FORMULA = 'Trip from {report:autoreporting:start:MMM dd} to {report:autoreporting:end:MMM dd, yyyy}';
    const ORIGINAL_REPORT_NAME = 'Original report name';

    const titleField = {
        fieldID: CONST.REPORT_FIELD_TITLE_FIELD_ID,
        name: 'Title',
        type: CONST.REPORT_FIELD_TYPES.FORMULA,
        defaultValue: TRIP_TITLE_FORMULA,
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
        ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
        id: POLICY_ID,
        autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP,
        fieldList: {[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: titleField},
    };

    const expenseReport: Report = {
        reportID: IOU_REPORT_ID,
        reportName: ORIGINAL_REPORT_NAME,
        type: CONST.REPORT.TYPE.EXPENSE,
        policyID: POLICY_ID,
        total: -1000,
        currency: CONST.CURRENCY.USD,
        ownerAccountID: RORY_ACCOUNT_ID,
    };

    const transaction: Transaction = {
        transactionID: TRANSACTION_ID,
        reportID: IOU_REPORT_ID,
        amount: -1000,
        currency: CONST.CURRENCY.USD,
        created: '2025-01-10',
        merchant: 'Merchant',
    };

    function getOptimisticReportName(iouReportNameValuePairs: OnyxEntry<ReportNameValuePairs>): string | undefined {
        const {onyxData} = getUpdateMoneyRequestParams({
            translate: translateLocal,
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            iouReportOwnerLogin: undefined,
            transactionID: TRANSACTION_ID,
            transaction,
            transactionThreadReport,
            iouReport: expenseReport,
            delegateAccountID: undefined,
            transactionChanges: {created: '2025-01-15'},
            policy,
            policyTagList: undefined,
            reportPolicyTags: undefined,
            policyCategories: undefined,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            isASAPSubmitBetaEnabled: false,
            isTrackIntentUser: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            iouReportNameValuePairs,
        });

        const reportUpdate = onyxData.optimisticData?.find((entry) => entry.key === `${ONYXKEYS.COLLECTION.REPORT}${IOU_REPORT_ID}` && isRecord(entry.value) && 'reportName' in entry.value);
        const reportUpdateValue: unknown = reportUpdate?.value;
        const reportName = isRecord(reportUpdateValue) ? reportUpdateValue.reportName : undefined;
        return typeof reportName === 'string' ? reportName : undefined;
    }

    beforeEach(async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${IOU_REPORT_ID}`, expenseReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
        await waitForBatchedUpdates();
    });

    it('should recalculate the title from the passed RNVP entry when Onyx has no RNVP for the report', () => {
        // Given the report's RNVP, which marks its title as a formula, is passed in by the caller and isn't in Onyx,
        // so the title can only be recalculated if the passed entry is used
        // eslint-disable-next-line @typescript-eslint/naming-convention
        const iouReportNameValuePairs = {expensify_text_title: titleField};

        // When the expense date changes
        // Then the title is recalculated with the new date
        expect(getOptimisticReportName(iouReportNameValuePairs)).toBe('Trip from Jan 15 to Jan 15, 2025');
    });

    it('should keep the title when the passed RNVP entry has no formula title, even if Onyx has one', async () => {
        // Given Onyx still holds a formula title for the report, but the caller passes an RNVP entry without one,
        // as happens after the user renames the report manually
        // eslint-disable-next-line @typescript-eslint/naming-convention
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${IOU_REPORT_ID}`, {expensify_text_title: titleField});
        await waitForBatchedUpdates();
        const iouReportNameValuePairs = {};

        // When the expense date changes
        // Then the passed entry wins over the module-level cache and the title isn't recalculated
        expect(getOptimisticReportName(iouReportNameValuePairs)).toBe(ORIGINAL_REPORT_NAME);
    });
});

describe('getUpdateMoneyRequestParams — edit message time', () => {
    it('places the edit message after an expense whispered in the expense thread only for the account it is whispered to', async () => {
        // Given an expense thread with a comment and a newer expense whispered to one account, both later than the device clock
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
            threadComment: {
                reportActionID: 'threadComment',
                reportID: REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                created: '2099-01-01 12:00:00.000',
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: 'hello', text: 'hello'}],
            },
            whisperedExpense: {
                reportActionID: 'whisperedExpense',
                reportID: REPORT_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                created: '2099-01-01 12:05:00.000',
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: 'expense', text: 'expense', whisperedTo: [RORY_ACCOUNT_ID]}],
            },
        });
        await waitForBatchedUpdates();

        // When a given account changes the expense's merchant
        const editAsAndReadMessageCreated = (currentUserAccountID: number) => {
            const {params, onyxData} = getUpdateMoneyRequestParams({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                iouReportOwnerLogin: undefined,
                transactionID: TRANSACTION_ID,
                transaction: undefined,
                transactionThreadReport,
                iouReport,
                delegateAccountID: undefined,
                transactionChanges: {merchant: 'Some Merchant'},
                policy: undefined,
                policyTagList: undefined,
                reportPolicyTags: undefined,
                policyCategories: undefined,
                currentUserAccountIDParam: currentUserAccountID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });
            const reportActionsUpdate: unknown = onyxData.optimisticData?.find((entry) => entry.key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`)?.value;
            const editMessage = isRecord(reportActionsUpdate) && params.reportActionID ? reportActionsUpdate[params.reportActionID] : undefined;
            return isRecord(editMessage) ? editMessage.created : undefined;
        };

        // Then for the whisper's target, the edit message comes right after the whispered expense
        expect(editAsAndReadMessageCreated(RORY_ACCOUNT_ID)).toBe('2099-01-01 12:05:00.001');

        // Then for anyone else, the edit message comes right after the comment, because the expense is whispered to someone else
        expect(editAsAndReadMessageCreated(RORY_ACCOUNT_ID + 1)).toBe('2099-01-01 12:00:00.001');
    });
});
