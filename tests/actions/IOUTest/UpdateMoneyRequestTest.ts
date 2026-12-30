import {replaceReceipt} from '@libs/actions/IOU/Receipt';
import {
    getUpdateTrackExpenseParams,
    updateMoneyRequestAmountAndCurrency,
    updateMoneyRequestAttendees,
    updateMoneyRequestBillable,
    updateMoneyRequestCategory,
    updateMoneyRequestDate,
    updateMoneyRequestDescription,
    updateMoneyRequestDistance,
    updateMoneyRequestDistanceRate,
    updateMoneyRequestMerchant,
    updateMoneyRequestReimbursable,
    updateMoneyRequestTag,
    updateMoneyRequestTaxAmount,
    updateMoneyRequestTaxRate,
} from '@libs/actions/IOU/UpdateMoneyRequest';
import initOnyxDerivedValues from '@libs/actions/OnyxDerived';
import {editTransactionMerchantInline} from '@libs/actions/TransactionInlineEdit';
import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import {convertToDisplayStringEnLocale} from '@libs/CurrencyUtils';
import {getForReportAction} from '@libs/ModifiedExpenseMessage';
import type * as PolicyUtils from '@libs/PolicyUtils';
import {isActionOfType} from '@libs/ReportActionsUtils';
import {buildOptimisticIOUReportAction} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {TranslationParameters, TranslationPaths} from '@src/languages/types';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyTagLists, PolicyVendors, RecentlyUsedTags, RecentWaypoint, Report, SearchResults, TransactionViolation} from '@src/types/onyx';
import type {Attendee} from '@src/types/onyx/IOU';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type {Connections} from '@src/types/onyx/Policy';
import type {Routes} from '@src/types/onyx/Transaction';
import type Transaction from '@src/types/onyx/Transaction';

import type {NullishDeep, OnyxEntry, OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {format} from 'date-fns';
import Onyx from 'react-native-onyx';

import type {MockFetch} from '../../utils/TestHelper';

import currencyList from '../../unit/currencyList.json';
import createPersonalDetails from '../../utils/collections/personalDetails';
import createRandomPolicy from '../../utils/collections/policies';
import {createRandomReport} from '../../utils/collections/reports';
import createRandomTransaction from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';
import getOnyxValue from '../../utils/getOnyxValue';
import {convertToDisplayString, createGlobalFetchMock, formatPhoneNumber, getCurrencyDecimalsLocal, getCurrencySymbolLocal, translateLocal} from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@expensify/react-native-hybrid-app', () => ({
    isHybridApp: jest.fn(() => false),
}));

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

jest.mock('@libs/PolicyUtils', () => ({
    ...jest.requireActual<typeof PolicyUtils>('@libs/PolicyUtils'),
    // This factory runs while PolicyUtils is still loading inside an import cycle, so the barrel's `export *` helpers
    // aren't on it yet. Spread them from their own modules, which load fully.
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils/customUnits'),
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils/tax'),
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils/members'),
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils/features'),
    isPaidGroupPolicy: jest.fn().mockReturnValue(true),
    isPolicyOwner: jest.fn().mockImplementation((policy?: OnyxEntry<Policy>, currentUserAccountID?: number) => !!currentUserAccountID && policy?.ownerAccountID === currentUserAccountID),
}));

const RORY_EMAIL = 'rory@expensifail.com';
const RORY_ACCOUNT_ID = 3;

/**
 * A violation only the backend can produce, so the client-side recompute can never put it back once it is dropped.
 * It is the probe for whether an edit preserved the violations it was given.
 */
const backendOnlyViolation: TransactionViolation = {
    type: CONST.VIOLATION_TYPES.NOTICE,
    name: CONST.VIOLATIONS.OVER_AUTO_APPROVAL_LIMIT,
    data: {formattedLimit: '$100'},
};

/** Merges a group-policy expense that already carries a backend-only violation into Onyx, and returns what the edit helpers need. */
async function mergeTransactionWithBackendOnlyViolation(transactionID: string, transactionThreadReportID: string) {
    const policy: Policy = createRandomPolicy(0, CONST.POLICY.TYPE.TEAM);
    const transactionThreadReport = {reportID: transactionThreadReportID};

    await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {amount: 17500, transactionID});
    await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, [backendOnlyViolation]);
    await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);

    const transaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);

    return {policy, transactionThreadReport, transaction};
}

/** Reads back the violation names stored for a transaction. */
async function getStoredViolationNames(transactionID: string) {
    const violations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);

    return violations?.map((violation) => violation.name);
}

/** Reads every transaction on the report from Onyx, so a test passes the update actions the same list the app would. */
async function getReportTransactionsFromOnyx(reportID: string | undefined): Promise<Transaction[]> {
    const allTransactions = await getOnyxValue(ONYXKEYS.COLLECTION.TRANSACTION);
    return Object.values(allTransactions ?? {}).filter((transaction): transaction is Transaction => !!transaction && transaction.reportID === reportID);
}

OnyxUpdateManager();
/**
 * Stores an expense on a report whose title is a formula, but leaves the report's RNVP out of Onyx and returns it instead,
 * so preservation is tested even when the caller supplies enough metadata to recalculate it.
 */
async function setUpFormulaTitleExpense() {
    const policyID = 'formulaTitleWrapperPolicy';
    const parentReportID = 'formulaTitleWrapperReport';
    const transactionThreadReportID = 'formulaTitleWrapperThread';
    const transactionID = 'formulaTitleWrapperTransaction';
    const titleField = {
        fieldID: CONST.REPORT_FIELD_TITLE_FIELD_ID,
        name: 'Title',
        type: CONST.REPORT_FIELD_TYPES.FORMULA,
        defaultValue: '{report:startdate} - {report:total}',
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
        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
        id: policyID,
        autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP,
        fieldList: {[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: titleField},
    };
    const parentReport: Report = {
        ...createRandomReport(1, undefined),
        reportID: parentReportID,
        reportName: '2026-12-09 - S/.17.57',
        type: CONST.REPORT.TYPE.EXPENSE,
        policyID,
        ownerAccountID: RORY_ACCOUNT_ID,
        total: -1757,
        currency: 'PEN',
    };
    const transactionThreadReport: Report = {
        ...createRandomReport(2, undefined),
        reportID: transactionThreadReportID,
        parentReportID,
        type: CONST.REPORT.TYPE.CHAT,
    };
    const transaction: Transaction = {
        transactionID,
        reportID: parentReportID,
        amount: -1757,
        currency: 'PEN',
        created: '2026-12-09',
        merchant: 'Merchant',
    };

    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);
    await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
    await waitForBatchedUpdates();

    return {
        policy,
        parentReport,
        transactionThreadReport,
        transaction,
        // eslint-disable-next-line @typescript-eslint/naming-convention
        parentReportNameValuePairs: {expensify_text_title: titleField},
    };
}

describe('actions/IOU/UpdateMoneyRequest', () => {
    const currentUserPersonalDetails: CurrentUserPersonalDetails = {
        ...createPersonalDetails(RORY_ACCOUNT_ID),
        login: RORY_EMAIL,
        email: RORY_EMAIL,
        displayName: RORY_EMAIL,
        avatar: 'https://example.com/avatar.jpg',
    };

    let mockFetch: MockFetch;
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.SESSION]: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    [RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                },
                [ONYXKEYS.CURRENCY_LIST]: currencyList,
            },
        });
        initOnyxDerivedValues();
        IntlStore.load(CONST.LOCALES.EN);
        return waitForBatchedUpdates();
    });

    beforeEach(() => {
        jest.clearAllTimers();
        mockFetch = createGlobalFetchMock();
        global.fetch = mockFetch;
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('updateMoneyRequestCategory', () => {
        it('should remove all existing category violations when the transaction Category is unset', async () => {
            const transactionID = '1';
            const policyID = '2';
            const transactionThreadReportID = '3';
            const transactionThreadReport = {reportID: transactionThreadReportID};
            const category = '';
            const fakePolicy: Policy = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                requiresCategory: true,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                amount: 100,
                transactionID,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, [
                {
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    name: CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY,
                    data: {},
                    showInReview: true,
                },
            ]);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);

            const transaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);

            // When updating a money request category
            updateMoneyRequestCategory({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                transactionID,
                transaction,
                transactionThreadReport,
                parentReport: undefined,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                reportPolicyTags: undefined,
                category,
                policy: fakePolicy,
                policyTagList: undefined,
                policyCategories: undefined,
                policyRecentlyUsedCategories: [],
                currentUserAccountIDParam: 123,
                currentUserEmailParam: 'existing@example.com',
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            await waitForBatchedUpdates();

            // Any existing category violations will be removed, leaving only the MISSING_CATEGORY violation in the end
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
                    callback: (transactionViolations) => {
                        connection.unsubscribe();
                        expect(transactionViolations).toHaveLength(1);
                        expect(transactionViolations?.at(0)?.name).toEqual(CONST.VIOLATIONS.MISSING_CATEGORY);
                        resolve();
                    },
                });
            });
        });

        it('should keep a violation the client cannot recompute when the category is set', async () => {
            const transactionID = '1';
            const policyID = '2';
            const transactionThreadReportID = '3';
            const transactionThreadReport = {reportID: transactionThreadReportID};
            const fakePolicy: Policy = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                requiresCategory: true,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                amount: 100,
                transactionID,
            });

            // Given a transaction carrying both a violation the client can recompute and one only the backend can send
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, [
                {
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    name: CONST.VIOLATIONS.MISSING_CATEGORY,
                    showInReview: true,
                },
                {
                    type: CONST.VIOLATION_TYPES.NOTICE,
                    name: CONST.VIOLATIONS.OVER_AUTO_APPROVAL_LIMIT,
                    data: {formattedLimit: '$100'},
                },
            ]);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, {Car: {name: 'Car', enabled: true}});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);

            const transaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);

            // When setting a category that is in the policy
            updateMoneyRequestCategory({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                transactionID,
                transaction,
                transactionThreadReport,
                parentReport: undefined,
                rules: undefined,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                reportPolicyTags: undefined,
                category: 'Car',
                policy: fakePolicy,
                policyTagList: undefined,
                policyCategories: {Car: {name: 'Car', enabled: true}},
                policyRecentlyUsedCategories: [],
                currentUserAccountIDParam: 123,
                currentUserEmailParam: 'existing@example.com',
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: [
                    {
                        type: CONST.VIOLATION_TYPES.VIOLATION,
                        name: CONST.VIOLATIONS.MISSING_CATEGORY,
                        showInReview: true,
                    },
                    {
                        type: CONST.VIOLATION_TYPES.NOTICE,
                        name: CONST.VIOLATIONS.OVER_AUTO_APPROVAL_LIMIT,
                        data: {formattedLimit: '$100'},
                    },
                ],
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            await waitForBatchedUpdates();

            // Then the now-satisfied MISSING_CATEGORY is dropped, and the backend-only notice survives the optimistic write
            const updatedViolations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);
            expect(updatedViolations?.map((violation) => violation.name)).toEqual([CONST.VIOLATIONS.OVER_AUTO_APPROVAL_LIMIT]);
        });

        describe('when an admin recodes a restricted member’s expense', () => {
            const transactionID = '1';
            const ADMIN_ACCOUNT_ID = 123;
            const ADMIN_EMAIL = 'admin@example.com';
            const MEMBER_ACCOUNT_ID = 456;
            const OTHER_ACCOUNT_ID = 789;
            const adminPolicy: Policy = {...createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE), role: CONST.POLICY.ROLE.ADMIN};
            const memberReport: Report = {...createRandomReport(4, undefined), type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID: MEMBER_ACCOUNT_ID};
            // The member can use Meals, while Fuel is limited to another member
            const policyCategories = {
                Meals: {name: 'Meals', enabled: true, visibleTo: {[MEMBER_ACCOUNT_ID]: true}},
                Fuel: {name: 'Fuel', enabled: true, visibleTo: {[OTHER_ACCOUNT_ID]: true}},
            };

            const recode = async (
                category: string,
                {
                    currentUserAccountID = ADMIN_ACCOUNT_ID,
                    currentUserEmail = ADMIN_EMAIL,
                    policy = adminPolicy,
                    parentReport = memberReport,
                    iouReportOwnerLogin,
                    hash,
                }: {currentUserAccountID?: number; currentUserEmail?: string; policy?: Policy; parentReport?: Report; iouReportOwnerLogin?: string; hash?: number} = {},
            ) => {
                const transaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
                updateMoneyRequestCategory({
                    iouReportTransactions: [],
                    parentReportNameValuePairs: undefined,
                    translate: translateLocal,
                    isVendorMatchingBetaEnabled: false,
                    rules: undefined,
                    transactionID,
                    transaction,
                    transactionThreadReport: {reportID: '3'},
                    parentReport,
                    iouReportOwnerLogin,
                    hash,
                    reportPolicyTags: undefined,
                    category,
                    policy,
                    policyTagList: undefined,
                    policyCategories,
                    policyRecentlyUsedCategories: [],
                    currentUserAccountIDParam: currentUserAccountID,
                    currentUserEmailParam: currentUserEmail,
                    isASAPSubmitBetaEnabled: false,
                    delegateAccountID: undefined,
                    isTrackIntentUser: false,
                    violations: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    getCurrencySymbol: getCurrencySymbolLocal,
                });
                await waitForBatchedUpdates();
                return getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            };

            beforeEach(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {amount: 100, transactionID, category: 'Meals'});
            });

            it('dismisses categoryNotAllowed when the new category is one the member can’t use', async () => {
                // Given a member's expense coded to Meals, which they can use
                // When the admin recodes it to Fuel, which the member can't use
                mockFetch.pause();
                const updatedTransaction = await recode('Fuel');

                // Then the violation is dismissed right away under the admin, so nobody sees an override flagged as a mistake
                expect(updatedTransaction?.comment?.dismissedViolations?.[CONST.VIOLATIONS.CATEGORY_NOT_ALLOWED]?.[ADMIN_EMAIL]).toBeTruthy();
                await mockFetch.resume();
            });

            it('removes the dismissal when the admin recodes to a category the member can use', async () => {
                // Given an expense whose categoryNotAllowed the admin already dismissed by overriding
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                    comment: {dismissedViolations: {[CONST.VIOLATIONS.CATEGORY_NOT_ALLOWED]: {[ADMIN_EMAIL]: 1}}},
                });

                // When the admin recodes it to Meals, which the member can use
                const updatedTransaction = await recode('Meals');

                // Then the dismissal is gone, so a later move to a category the member can't use is flagged again
                expect(updatedTransaction?.comment?.dismissedViolations?.[CONST.VIOLATIONS.CATEGORY_NOT_ALLOWED]).toBeUndefined();
            });

            it('removes the dismissal again when the request fails', async () => {
                // Given an expense with no dismissal, and a request that will fail
                mockFetch.fail();

                // When the admin recodes it to Fuel
                const updatedTransaction = await recode('Fuel');

                // Then the optimistic dismissal is rolled back, since the override never reached the server
                expect(updatedTransaction?.comment?.dismissedViolations?.[CONST.VIOLATIONS.CATEGORY_NOT_ALLOWED]).toBeUndefined();
                mockFetch.succeed();
            });

            it('dismisses it when the owner’s workflow approver recodes an open report whose manager is stale', async () => {
                // Given a non-admin who is the member's workflow approver, on an open report that still lists someone else as manager
                const approverEmail = 'approver@example.com';
                const memberEmail = 'member@example.com';
                const approverPolicy: Policy = {
                    ...createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE),
                    role: CONST.POLICY.ROLE.USER,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                    approver: approverEmail,
                    employeeList: {[memberEmail]: {email: memberEmail, submitsTo: approverEmail}},
                };
                const openReport: Report = {
                    ...memberReport,
                    stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                    managerID: OTHER_ACCOUNT_ID,
                };

                // When the approver recodes it to Fuel, which the member can't use
                mockFetch.pause();
                const updatedTransaction = await recode('Fuel', {
                    currentUserAccountID: 999,
                    currentUserEmail: approverEmail,
                    policy: approverPolicy,
                    parentReport: openReport,
                    iouReportOwnerLogin: memberEmail,
                });

                // Then it's dismissed like an admin's override, since they're allowed to edit the expense too
                expect(updatedTransaction?.comment?.dismissedViolations?.[CONST.VIOLATIONS.CATEGORY_NOT_ALLOWED]?.[approverEmail]).toBeTruthy();
                await mockFetch.resume();
            });

            it('mirrors the dismissal into the Search snapshot', async () => {
                // Given the admin recoding from Search, whose rows read the transaction from the snapshot
                const hash = 12345;
                await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`, {data: {}});

                // When they recode the member's expense to Fuel
                mockFetch.pause();
                await recode('Fuel', {hash});

                // Then the snapshot's copy of the transaction has the dismissal too, so the Search row hides the violation
                const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`);
                const snapshotTransaction = snapshot?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
                expect(
                    snapshotTransaction && 'comment' in snapshotTransaction
                        ? snapshotTransaction.comment?.dismissedViolations?.[CONST.VIOLATIONS.CATEGORY_NOT_ALLOWED]?.[ADMIN_EMAIL]
                        : undefined,
                ).toBeTruthy();
                await mockFetch.resume();
            });

            it('doesn’t dismiss anything when the member recodes their own expense', async () => {
                // Given the member themselves, who isn't reviewing their own expense
                // When they recode it, even to a category they can't use
                const updatedTransaction = await recode('Fuel', {currentUserAccountID: MEMBER_ACCOUNT_ID, currentUserEmail: 'member@example.com'});

                // Then nothing is dismissed, so the violation shows to them and their approver
                expect(updatedTransaction?.comment?.dismissedViolations?.[CONST.VIOLATIONS.CATEGORY_NOT_ALLOWED]).toBeUndefined();
            });
        });

        it.each(['New category', ''])('should preserve a formula report title when the category is set to "%s"', async (category) => {
            // Given a formula title whose authoritative formatting should survive unrelated edits
            const {policy, parentReport, transactionThreadReport, transaction, parentReportNameValuePairs} = await setUpFormulaTitleExpense();
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // When the category is edited
            updateMoneyRequestCategory({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                transactionID: transaction.transactionID,
                transaction,
                transactionThreadReport,
                parentReport,
                iouReportTransactions: [],
                iouReportOwnerLogin: undefined,
                rules: undefined,
                policy,
                policyTagList: {},
                policyCategories: {},
                reportPolicyTags: undefined,
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                parentReportNameValuePairs,
                category,
                policyRecentlyUsedCategories: undefined,
            });

            // Then the optimistic report update preserves the existing title
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_MONEY_REQUEST_CATEGORY,
                expect.anything(),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`,
                            value: expect.objectContaining({reportName: parentReport.reportName}),
                        }),
                    ]),
                }),
            );

            writeSpy.mockRestore();
        });
    });

    describe('updateMoneyRequestAmountAndCurrency', () => {
        it('update the amount of the money request successfully', async () => {
            const initialCurrencies = [CONST.CURRENCY.EUR, CONST.CURRENCY.GBP];

            const fakeReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: '1',
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                managerID: RORY_ACCOUNT_ID,
            };
            const fakeTransaction: Transaction = {
                ...createRandomTransaction(1),
                reportID: fakeReport.reportID,
                amount: 100,
                currency: CONST.CURRENCY.USD,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`, fakeTransaction);

            mockFetch.pause();

            updateMoneyRequestAmountAndCurrency({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                transactionID: fakeTransaction.transactionID,
                transaction: fakeTransaction,
                transactionThreadReport: fakeReport,
                parentReport: undefined,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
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
                transactions: {},
                transactionViolations: {},
                currentUserAccountIDParam: 123,
                currentUserEmailParam: 'existing@example.com',
                isASAPSubmitBetaEnabled: false,
                policyRecentlyUsedCurrencies: initialCurrencies,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            await waitForBatchedUpdates();
            mockFetch.succeed();
            await mockFetch.resume();

            const updatedTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.TRANSACTION,
                    callback: (transactions) => {
                        connection.unsubscribe();
                        const newTransaction = transactions[`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`];
                        resolve(newTransaction);
                    },
                });
            });
            expect(updatedTransaction?.modifiedAmount).toBe(20000);

            const recentlyUsedCurrencies = await getOnyxValue(ONYXKEYS.RECENTLY_USED_CURRENCIES);
            expect(recentlyUsedCurrencies).toEqual([CONST.CURRENCY.USD, ...initialCurrencies]);
        });

        it('update the amount of the money request failed', async () => {
            const fakeReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: '1',
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                managerID: RORY_ACCOUNT_ID,
            };
            const fakeTransaction: Transaction = {
                ...createRandomTransaction(1),
                reportID: fakeReport.reportID,
                amount: 100,
                currency: 'USD',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`, fakeTransaction);

            mockFetch.pause();

            updateMoneyRequestAmountAndCurrency({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                transactionID: fakeTransaction.transactionID,
                transaction: fakeTransaction,
                transactionThreadReport: fakeReport,
                parentReport: undefined,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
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
                transactions: {},
                transactionViolations: {},
                currentUserAccountIDParam: 123,
                currentUserEmailParam: 'existing@example.com',
                isASAPSubmitBetaEnabled: false,
                policyRecentlyUsedCurrencies: [],
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            await waitForBatchedUpdates();
            mockFetch.fail();
            await mockFetch.resume();

            const updatedTransaction = await new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.TRANSACTION,
                    callback: (transactions) => {
                        connection.unsubscribe();
                        const newTransaction = transactions[`${ONYXKEYS.COLLECTION.TRANSACTION}${fakeTransaction.transactionID}`];
                        resolve(newTransaction);
                    },
                });
            });
            expect(updatedTransaction?.modifiedAmount).toBe('');
        });

        it('adds search snapshot optimistic and success updates for track expense edits when hash is provided', async () => {
            const transactionID = 'track-expense-transaction';
            const snapshotHash = 918273645;
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'self-dm-report',
                type: CONST.REPORT.TYPE.CHAT,
            };
            const transactionThreadReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: 'transaction-thread-report',
                type: CONST.REPORT.TYPE.CHAT,
                parentReportID: selfDMReport.reportID,
                parentReportActionID: 'parent-report-action',
            };
            const transaction: Transaction = {
                ...createRandomTransaction(3),
                transactionID,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                amount: 10000,
                currency: CONST.CURRENCY.USD,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport.reportID}`, transactionThreadReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            await waitForBatchedUpdates();

            const {onyxData} = getUpdateTrackExpenseParams({
                translate: translateLocal,
                transactionID,
                transaction,
                transactionThread: transactionThreadReport,
                transactionThreadParentReport: selfDMReport,
                transactionChanges: {amount: 20000},
                policy: createRandomPolicy(1),
                delegateAccountID: undefined,
                currencyContext: {getCurrencyDecimals: getCurrencyDecimalsLocal, getCurrencySymbol: getCurrencySymbolLocal},
                rules: {},
                hash: snapshotHash,
            });
            const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${snapshotHash}` as const;
            const transactionKey: keyof SearchResults['data'] = `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`;
            type SnapshotUpdate = Extract<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>, {onyxMethod: typeof Onyx.METHOD.SET | typeof Onyx.METHOD.MERGE}>;

            const optimisticSnapshot = onyxData.optimisticData?.find(
                (update): update is SnapshotUpdate => update.key === snapshotKey && (update.onyxMethod === Onyx.METHOD.SET || update.onyxMethod === Onyx.METHOD.MERGE),
            );
            const optimisticSnapshotData: NullishDeep<SearchResults['data']> | null | undefined = optimisticSnapshot?.value?.data;
            const optimisticTransaction = optimisticSnapshotData?.[transactionKey];
            expect(optimisticTransaction).toMatchObject({
                modifiedAmount: -20000,
                pendingFields: {amount: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            });

            const successSnapshot = onyxData.successData?.find(
                (update): update is SnapshotUpdate => update.key === snapshotKey && (update.onyxMethod === Onyx.METHOD.SET || update.onyxMethod === Onyx.METHOD.MERGE),
            );
            const successSnapshotData: NullishDeep<SearchResults['data']> | null | undefined = successSnapshot?.value?.data;
            const successTransaction = successSnapshotData?.[transactionKey];
            expect(successTransaction).toEqual({pendingFields: {amount: null}});

            const failureSnapshot = onyxData.failureData?.find(
                (update): update is SnapshotUpdate => update.key === snapshotKey && (update.onyxMethod === Onyx.METHOD.SET || update.onyxMethod === Onyx.METHOD.MERGE),
            );
            const failureSnapshotData: NullishDeep<SearchResults['data']> | null | undefined = failureSnapshot?.value?.data;
            const failureTransaction = failureSnapshotData?.[transactionKey];
            expect(failureTransaction).toMatchObject({
                modifiedAmount: transaction.modifiedAmount,
                pendingFields: {amount: null},
            });
            expect(failureTransaction).not.toHaveProperty('transactionID');
            expect(failureTransaction).not.toHaveProperty('amount');
            const transactionFailure = onyxData.failureData?.find((update) => update.key === transactionKey);
            expect(transactionFailure?.value).toMatchObject({modifiedAmount: transaction.modifiedAmount, pendingFields: {amount: null}});
            expect(transactionFailure?.value).not.toHaveProperty('transactionID');
            expect(transactionFailure?.value).not.toHaveProperty('amount');
        });

        it('should recalculate a formula report title from the passed parent report RNVP', async () => {
            // Given the expense report's RNVP marks its title as a formula, but only the caller has it and Onyx doesn't,
            // so the title can only be recalculated if the RNVP entry is passed on to the write
            const {policy, parentReport, transactionThreadReport, transaction, parentReportNameValuePairs} = await setUpFormulaTitleExpense();
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Installing a test spy blocks requests; it does not execute API commands.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // When the amount is edited, in the same currency so the new report total can be worked out locally
            updateMoneyRequestAmountAndCurrency({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                transactionID: transaction.transactionID,
                transaction,
                transactionThreadReport,
                parentReport,
                iouReportTransactions: [],
                iouReportOwnerLogin: undefined,
                reportPolicyTags: undefined,
                amount: -2000,
                currency: transaction.currency,
                taxAmount: 0,
                taxCode: '',
                taxValue: '',
                policy,
                policyTagList: {},
                policyCategories: {},
                transactions: {},
                transactionViolations: {},
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                policyRecentlyUsedCurrencies: [],
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                parentReportNameValuePairs,
            });

            // Then the optimistic report update carries the recalculated title
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_MONEY_REQUEST_AMOUNT_AND_CURRENCY,
                expect.anything(),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`,
                            value: expect.objectContaining({reportName: `${transaction.created} - ${convertToDisplayStringEnLocale(2000, parentReport.currency, getCurrencyDecimalsLocal)}`}),
                        }),
                    ]),
                }),
            );

            writeSpy.mockRestore();
        });
    });

    describe('updateMoneyRequestAmountAndCurrency', () => {
        it('removes AUTO_REPORTED_REJECTED_EXPENSE violation when the submitter edits the expense', async () => {
            const transactionID = 'txn1';
            const transactionThreadReportID = 'thread1';
            const expenseReportID = 'report1';
            const policyID = '42';
            const TEST_USER_ACCOUNT_ID = 1;
            const TEST_USER_LOGIN = 'test@test.com';

            const expenseReport: Report = {
                ...createRandomReport(1, undefined),
                reportID: expenseReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: TEST_USER_ACCOUNT_ID,
                policyID,
            };

            const transactionThread: Report = {
                ...createRandomReport(2, undefined),
                reportID: transactionThreadReportID,
                parentReportID: expenseReportID,
                parentReportActionID: 'parentAction',
                type: CONST.REPORT.TYPE.CHAT,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(3),
                transactionID,
                reportID: expenseReportID,
                amount: 10000,
                currency: CONST.CURRENCY.USD,
                // No category so the test stays focused on the rejected-expense violation
                category: undefined,
            };

            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
            };

            await Onyx.set(ONYXKEYS.SESSION, {
                accountID: TEST_USER_ACCOUNT_ID,
                email: TEST_USER_LOGIN,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThread);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, [
                {
                    name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE,
                    type: CONST.VIOLATION_TYPES.WARNING,
                },
            ]);
            await waitForBatchedUpdates();

            updateMoneyRequestAmountAndCurrency({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                transactionID,
                transaction,
                transactionThreadReport: transactionThread,
                parentReport: expenseReport,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                reportPolicyTags: undefined,
                amount: 20000,
                currency: CONST.CURRENCY.USD,
                taxAmount: 0,
                taxCode: '',
                taxValue: '',
                policy,
                policyTagList: {},
                policyCategories: {},
                transactions: {},
                transactionViolations: {},
                currentUserAccountIDParam: 123,
                currentUserEmailParam: 'existing@example.com',
                isASAPSubmitBetaEnabled: false,
                policyRecentlyUsedCurrencies: [],
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            await waitForBatchedUpdates();

            const updatedViolations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);
            expect(updatedViolations).toEqual([]);
        });
    });

    describe('updateMoneyRequestAttendees', () => {
        it('should update recent attendees', async () => {
            // Given a transaction
            const transaction = createRandomTransaction(1);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);

            // When updating the transaction attendees
            updateMoneyRequestAttendees({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                transactionID: transaction.transactionID,
                transaction,
                reportPolicyTags: undefined,
                transactionThreadReport: createRandomReport(2, 'policyExpenseChat'),
                parentReport: undefined,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                attendees: [
                    {avatarUrl: '', displayName: 'user 1', email: 'user1@gmail.com'},
                    {avatarUrl: '', displayName: 'user 2', email: 'user2@gmail.com'},
                    {avatarUrl: '', displayName: 'user 3', email: 'user3@gmail.com'},
                    {avatarUrl: '', displayName: 'user 4', email: 'user4@gmail.com'},
                    {avatarUrl: '', displayName: 'user 5', email: 'user5@gmail.com'},
                    {avatarUrl: '', displayName: 'user 6', email: 'user6@gmail.com'},
                ],
                policy: undefined,
                policyTagList: undefined,
                policyCategories: undefined,
                violations: undefined,
                currentUserAccountIDParam: 123,
                currentUserEmailParam: '',
                isASAPSubmitBetaEnabled: false,
                isOffline: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });
            await waitForBatchedUpdates();

            // Then all 6 recent attendees should be stored (below the max of 40)
            const recentAttendees = await new Promise<OnyxEntry<Attendee[]>>((resolve) => {
                const connection = Onyx.connectWithoutView({
                    key: ONYXKEYS.NVP_RECENT_ATTENDEES,
                    callback: (attendees) => {
                        connection.unsubscribe();
                        resolve(attendees);
                    },
                });
            });
            expect(recentAttendees?.length).toBe(6);
        });

        it.each([undefined, ''])('should send an empty email for guests with email %p while keeping recents normalized', async (email) => {
            // Given an expense with a member and a guest whose email may be omitted from stored data
            const transaction = createRandomTransaction(1);
            const guest = {avatarUrl: 'https://example.com/QP.png', displayName: 'Quinn Park', email};
            transaction.comment = {...transaction.comment, attendees: [{avatarUrl: '', displayName: 'Jordan Kim', email: 'jordan@example.com'}, guest]};
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Observing the outgoing payload while allowing optimistic recent attendees to update.
            const writeSpy = jest.spyOn(API, 'write');

            // When the member is removed and only the external guest remains
            updateMoneyRequestAttendees({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                transactionID: transaction.transactionID,
                transaction,
                reportPolicyTags: undefined,
                transactionThreadReport: createRandomReport(2, 'policyExpenseChat'),
                parentReport: undefined,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                attendees: [guest],
                policy: undefined,
                policyTagList: undefined,
                policyCategories: undefined,
                violations: undefined,
                currentUserAccountIDParam: 123,
                currentUserEmailParam: '',
                isASAPSubmitBetaEnabled: false,
                isOffline: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });
            await waitForBatchedUpdates();

            const recentAttendees = await new Promise<OnyxEntry<Attendee[]>>((resolve) => {
                const connection = Onyx.connectWithoutView({
                    key: ONYXKEYS.NVP_RECENT_ATTENDEES,
                    callback: (attendees) => {
                        connection.unsubscribe();
                        resolve(attendees);
                    },
                });
            });

            // Then the API receives the required email key without changing the guest's identity or internal recents
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_MONEY_REQUEST_ATTENDEES,
                expect.objectContaining({attendees: JSON.stringify([{...guest, email: ''}])}),
                expect.anything(),
            );
            expect(recentAttendees).toContainEqual({avatarUrl: guest.avatarUrl, displayName: guest.displayName});
            expect(guest.email).toBe(email);
            writeSpy.mockRestore();
        });

        it('should preserve a formula report title when attendees change', async () => {
            // Given a formula title whose RNVP only the caller has, not Onyx. Attendees are not a formula input, so the
            // server's formatting of the existing title should survive the edit
            const {policy, parentReport, transactionThreadReport, transaction, parentReportNameValuePairs} = await setUpFormulaTitleExpense();
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Installing a test spy blocks requests; it does not execute API commands.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // When the attendee list is edited
            updateMoneyRequestAttendees({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                transactionID: transaction.transactionID,
                transaction,
                transactionThreadReport,
                parentReport,
                iouReportTransactions: [],
                iouReportOwnerLogin: undefined,
                rules: undefined,
                policy,
                policyTagList: {},
                policyCategories: {},
                reportPolicyTags: undefined,
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                parentReportNameValuePairs,
                attendees: [{email: RORY_EMAIL, displayName: 'Rory', avatarUrl: ''}],
                violations: undefined,
                isOffline: false,
            });

            // Then the optimistic report update preserves the existing title
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_MONEY_REQUEST_ATTENDEES,
                expect.anything(),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`,
                            value: expect.objectContaining({reportName: parentReport.reportName}),
                        }),
                    ]),
                }),
            );

            writeSpy.mockRestore();
        });
    });

    describe('updateMoneyRequestTag', () => {
        it('should update policyRecentlyUsedTags', async () => {
            // Given a policy recently used tags
            const policy = createRandomPolicy(1);
            const tagName = 'Tag';
            const newTag = 'new tag';
            const policyTags: PolicyTagLists = {
                [tagName]: {
                    name: tagName,
                    required: false,
                    orderWeight: 0,
                    tags: {A: {enabled: true, name: 'A'}},
                },
            };
            const policyRecentlyUsedTags: OnyxEntry<RecentlyUsedTags> = {
                [tagName]: ['old tag'],
            };
            const transactionThreadReportID = '2';
            const iouReportID = '3';
            const iouReport = {reportID: iouReportID, policyID: policy.id};
            const transactionThreadReport = {
                reportID: transactionThreadReportID,
                parentReportID: iouReportID,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy.id}`, policyTags);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS}${policy.id}`, policyRecentlyUsedTags);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, iouReport);

            // When updating the expense tag
            updateMoneyRequestTag({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                transactionID: '1',
                transaction: undefined,
                transactionThreadReport,
                parentReport: iouReport,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                tag: newTag,
                policy,
                policyTagList: policyTags,
                reportPolicyTags: policyTags,
                policyRecentlyUsedTags,
                policyCategories: undefined,
                currentUserAccountIDParam: currentUserPersonalDetails.accountID,
                currentUserEmailParam: currentUserPersonalDetails.email ?? '',
                isASAPSubmitBetaEnabled: false,
                isOffline: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            waitForBatchedUpdates();

            // Then the transaction tag should be added to the recently used tags collection
            const newPolicyRecentlyUsedTags: RecentlyUsedTags = await new Promise((resolve) => {
                const connection = Onyx.connectWithoutView({
                    key: `${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS}${policy.id}`,
                    callback: (recentlyUsedTags) => {
                        resolve(recentlyUsedTags ?? {});
                        connection.unsubscribe();
                    },
                });
            });
            expect(newPolicyRecentlyUsedTags[tagName].length).toBe(2);
            expect(newPolicyRecentlyUsedTags[tagName].at(0)).toBe(newTag);
        });

        it('should remove the existing tagOutOfPolicy violation when the tag is unset and tags are not required', async () => {
            const transactionID = '1';
            const policyID = '2';
            const transactionThreadReportID = '3';
            const transactionThreadReport = {reportID: transactionThreadReportID};
            const fakePolicy: Policy = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                requiresTag: false,
                requiresCategory: false,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                amount: 100,
                transactionID,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, [
                {
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    name: CONST.VIOLATIONS.TAG_OUT_OF_POLICY,
                    data: {},
                    showInReview: true,
                },
            ]);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);

            const transaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);

            // When unsetting the tag
            updateMoneyRequestTag({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                transactionID,
                transaction,
                transactionThreadReport,
                parentReport: undefined,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                tag: '',
                policy: fakePolicy,
                policyTagList: undefined,
                reportPolicyTags: undefined,
                policyRecentlyUsedTags: undefined,
                policyCategories: undefined,
                currentUserAccountIDParam: 123,
                currentUserEmailParam: 'existing@example.com',
                isASAPSubmitBetaEnabled: false,
                isOffline: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            await waitForBatchedUpdates();

            // The stale tagOutOfPolicy is stripped optimistically even though the recompute skips tag logic when
            // tags aren't required and the tag is now empty.
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
                    callback: (transactionViolations) => {
                        connection.unsubscribe();
                        expect(transactionViolations?.some((violation) => violation.name === CONST.VIOLATIONS.TAG_OUT_OF_POLICY)).toBe(false);
                        resolve();
                    },
                });
            });
        });

        it('should keep a violation the client cannot recompute when the tag is edited', async () => {
            // Given an expense on a group policy carrying a violation only the backend can produce
            const transactionID = '1';
            const {policy, transactionThreadReport, transaction} = await mergeTransactionWithBackendOnlyViolation(transactionID, '2');

            // When editing the tag
            updateMoneyRequestTag({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                transactionID,
                transaction,
                transactionThreadReport,
                parentReport: undefined,
                rules: undefined,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                tag: 'A new tag',
                policy,
                policyTagList: undefined,
                reportPolicyTags: undefined,
                policyRecentlyUsedTags: undefined,
                policyCategories: undefined,
                isOffline: false,
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: [backendOnlyViolation],
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            await waitForBatchedUpdates();

            // Then the violation is still stored, because the optimistic recompute was seeded with it
            expect(await getStoredViolationNames(transactionID)).toEqual([CONST.VIOLATIONS.OVER_AUTO_APPROVAL_LIMIT]);
        });

        it.each([
            {tag: 'New tag', isOffline: false},
            {tag: '', isOffline: false},
            {tag: 'New tag', isOffline: true},
            {tag: '', isOffline: true},
        ])('should preserve a formula report title when tag="$tag" and isOffline=$isOffline', async ({tag, isOffline}) => {
            // Given a formula title whose authoritative formatting should survive unrelated edits
            const {policy, parentReport, transactionThreadReport, transaction, parentReportNameValuePairs} = await setUpFormulaTitleExpense();
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Installing a test spy blocks requests; it does not execute API commands.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // When the tag is edited
            updateMoneyRequestTag({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                transactionID: transaction.transactionID,
                transaction,
                transactionThreadReport,
                parentReport,
                iouReportTransactions: [],
                iouReportOwnerLogin: undefined,
                rules: undefined,
                policy,
                policyTagList: {},
                policyCategories: {},
                reportPolicyTags: undefined,
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                parentReportNameValuePairs,
                tag,
                policyRecentlyUsedTags: undefined,
                isOffline,
            });

            // Then the optimistic report update preserves the existing title
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_MONEY_REQUEST_TAG,
                expect.anything(),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`,
                            value: expect.objectContaining({reportName: parentReport.reportName}),
                        }),
                    ]),
                }),
            );

            writeSpy.mockRestore();
        });
    });

    describe('updateMoneyRequestDescription', () => {
        it('should keep a violation the client cannot recompute when the description is edited', async () => {
            // Given an expense on a group policy carrying a violation only the backend can produce
            const transactionID = '1';
            const {policy, transactionThreadReport, transaction} = await mergeTransactionWithBackendOnlyViolation(transactionID, '2');

            // When editing the description
            updateMoneyRequestDescription({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                transactionID,
                transaction,
                transactionThreadReport,
                parentReport: undefined,
                rules: undefined,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                comment: 'A new description',
                policy,
                policyTagList: undefined,
                policyCategories: undefined,
                reportPolicyTags: undefined,
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: [backendOnlyViolation],
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            await waitForBatchedUpdates();

            // Then the violation is still stored, because the optimistic recompute was seeded with it
            expect(await getStoredViolationNames(transactionID)).toEqual([CONST.VIOLATIONS.OVER_AUTO_APPROVAL_LIMIT]);
        });
    });

    describe('updateMoneyRequestTaxRate', () => {
        afterEach(async () => {
            // Onyx.clear() does not reset NetworkState, so turn forced offline back off or it leaks into later tests.
            await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: false});
            await waitForBatchedUpdates();
        });

        it.each([
            {oldTaxCode: 'unavailable', oldTaxValue: '2%', taxCode: '', taxValue: '', expected: 'removed the tax rate (previously 2%)'},
            {oldTaxCode: '', oldTaxValue: '2%', taxCode: '', taxValue: '', expected: 'removed the tax rate (previously 2%)'},
            {oldTaxCode: 'unavailable', oldTaxValue: '2%', taxCode: 'new', taxValue: '5%', expected: 'changed the tax rate to 5% (previously 2%)'},
            {oldTaxCode: 'unavailable', oldTaxValue: '2%', taxCode: 'exempt', taxValue: '0%', expected: 'changed the tax rate to 0% (previously 2%)'},
            {oldTaxCode: 'reused', oldTaxValue: '2%', taxCode: '', taxValue: '', expected: 'removed the tax rate (previously 2%)'},
            {oldTaxCode: 'reused', oldTaxValue: undefined, taxCode: '', taxValue: '', expected: 'removed the tax rate (previously 7%)'},
            {oldTaxCode: '', oldTaxValue: undefined, taxCode: 'new', taxValue: '5%', expected: 'set the tax rate to 5%'},
            {oldTaxCode: '', oldTaxValue: undefined, taxCode: '', taxValue: '', expected: 'changed the expense'},
        ])('should display "$expected" immediately offline ($oldTaxCode, $oldTaxValue)', async ({oldTaxCode, oldTaxValue, taxCode, taxValue, expected}) => {
            // Given retained distance tax whose original rate may be unavailable or different in the destination workspace.
            const transactionID = '1';
            const transactionThreadReport = {reportID: '2'};
            const policy: Policy = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                taxRates: {...CONST.DEFAULT_TAX, taxes: {reused: {name: 'Destination tax', value: '7%'}}},
            };
            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                taxCode: oldTaxCode,
                taxValue: oldTaxValue,
                taxAmount: 200,
            };
            await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: true});
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport.reportID}`, transactionThreadReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When the user changes or removes the rate without receiving a server response.
            updateMoneyRequestTaxRate({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                transactionID,
                transaction,
                transactionThreadReport,
                parentReport: undefined,
                iouReportTransactions: [],
                rules: undefined,
                iouReportOwnerLogin: undefined,
                taxCode,
                taxAmount: 0,
                taxValue,
                policy,
                policyTagList: undefined,
                policyCategories: undefined,
                reportPolicyTags: undefined,
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: [],
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                parentReportNameValuePairs: undefined,
            });
            await waitForBatchedUpdates();

            // Then the persisted optimistic action renders the specific tax message, not the generic expense message.
            const actions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReport.reportID}`);
            const action = Object.values(actions ?? {}).find((reportAction) => isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE));
            expect(action).toBeDefined();
            expect(
                getForReportAction({
                    translate: translateLocal,
                    convertToDisplayString,
                    reportAction: action,
                    policy,
                    currentUserAccountID: RORY_ACCOUNT_ID,
                    currentUserLogin: RORY_EMAIL,
                    movedFromReportName: undefined,
                    formatPhoneNumber,
                }),
            ).toBe(expected);
        });

        it('should keep a violation the client cannot recompute when the tax rate is edited', async () => {
            // Given an expense on a group policy carrying a violation only the backend can produce
            const transactionID = '1';
            const {policy, transactionThreadReport, transaction} = await mergeTransactionWithBackendOnlyViolation(transactionID, '2');

            // When editing the tax rate
            updateMoneyRequestTaxRate({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                transactionID,
                transaction,
                transactionThreadReport,
                parentReport: undefined,
                rules: undefined,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                taxCode: 'id_TAX_EXEMPT',
                taxAmount: 0,
                taxValue: '0%',
                policy,
                policyTagList: undefined,
                policyCategories: undefined,
                reportPolicyTags: undefined,
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: [backendOnlyViolation],
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                parentReportNameValuePairs: undefined,
            });

            await waitForBatchedUpdates();

            // Then the backend-only violation survives. taxOutOfPolicy is added on top because the tax code is not one
            // of the policy's rates, which is the client-side recompute correctly doing its own job.
            expect(await getStoredViolationNames(transactionID)).toEqual([CONST.VIOLATIONS.OVER_AUTO_APPROVAL_LIMIT, CONST.VIOLATIONS.TAX_OUT_OF_POLICY]);
        });
    });

    describe('updateMoneyRequestDate', () => {
        it('should update the transaction created date', async () => {
            // Given an expense transaction with an expense report
            const transactionID = 'txnDate1';
            const transactionThreadReportID = 'threadDate1';
            const parentReportID = 'parentDate1';
            const policyID = '10';
            const originalDate = '2026-01-01';
            const newDate = '2026-01-15';

            const parentReport: Report = {
                ...createRandomReport(1, undefined),
                reportID: parentReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                ownerAccountID: RORY_ACCOUNT_ID,
            };
            const transactionThreadReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: transactionThreadReportID,
                parentReportID,
                type: CONST.REPORT.TYPE.CHAT,
            };
            const fakeTransaction: Transaction = {
                ...createRandomTransaction(3),
                transactionID,
                reportID: parentReportID,
                created: originalDate,
            };
            const fakePolicy: Policy = createRandomPolicy(Number(policyID));

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, fakeTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);

            // When updating the date
            updateMoneyRequestDate({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                personalPolicyOutputCurrency: undefined,
                reportPolicyTags: undefined,
                transactionID,
                transaction: fakeTransaction,
                transactionThreadReport,
                parentReport,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                transactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: fakeTransaction},
                transactionViolations: {},
                value: newDate,
                policy: fakePolicy,
                policyTags: {},
                policyCategories: {},
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isOffline: false,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            await waitForBatchedUpdates();

            // Then the modified date on the transaction should be updated
            const transactionAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(transactionAfter?.modifiedCreated).toBe(newDate);
        });
    });

    describe('updateMoneyRequestBillable', () => {
        it('should update the transaction billable field', async () => {
            // Given an expense transaction with billable = false
            const transactionID = 'txnBillable1';
            const transactionThreadReportID = 'threadBillable1';
            const parentReportID = 'parentBillable1';
            const policyID = '20';

            const parentReport: Report = {
                ...createRandomReport(1, undefined),
                reportID: parentReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                ownerAccountID: RORY_ACCOUNT_ID,
            };
            const transactionThreadReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: transactionThreadReportID,
                parentReportID,
                type: CONST.REPORT.TYPE.CHAT,
            };
            const fakeTransaction: Transaction = {
                ...createRandomTransaction(3),
                transactionID,
                reportID: parentReportID,
                billable: false,
            };
            const fakePolicy: Policy = createRandomPolicy(Number(policyID));

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, fakeTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);

            // When updating billable to true
            updateMoneyRequestBillable({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                transactionID,
                transaction: fakeTransaction,
                reportPolicyTags: undefined,
                transactionThreadReport,
                parentReport,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                value: true,
                policy: fakePolicy,
                policyTagList: {},
                policyCategories: {},
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isOffline: false,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            await waitForBatchedUpdates();

            // Then the transaction billable field should be updated
            const transactionAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(transactionAfter?.billable).toBe(true);
        });

        it('should not update anything if transactionID is missing', async () => {
            // Given a transaction
            const transactionID = 'txnBillableNoOp';
            const fakeTransaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                billable: false,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, fakeTransaction);

            // When updateMoneyRequestBillable is called with an undefined transactionID
            updateMoneyRequestBillable({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                transactionID: undefined,
                transaction: undefined,
                reportPolicyTags: undefined,
                transactionThreadReport: {reportID: '1'},
                parentReport: undefined,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                value: true,
                policy: undefined,
                policyTagList: {},
                policyCategories: {},
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isOffline: false,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            await waitForBatchedUpdates();

            // Then the original transaction billable value should be unchanged
            const transactionAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(transactionAfter?.billable).toBe(false);
        });

        it('should preserve a formula report title when billable changes', async () => {
            // Given a formula title whose RNVP only the caller has, not Onyx. Billable is not a formula input, so the
            // server's formatting of the existing title should survive the edit
            const {policy, parentReport, transactionThreadReport, transaction, parentReportNameValuePairs} = await setUpFormulaTitleExpense();
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Installing a test spy blocks requests; it does not execute API commands.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // When billable is edited
            updateMoneyRequestBillable({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                transactionID: transaction.transactionID,
                transaction,
                transactionThreadReport,
                parentReport,
                iouReportTransactions: [],
                iouReportOwnerLogin: undefined,
                rules: undefined,
                policy,
                policyTagList: {},
                policyCategories: {},
                reportPolicyTags: undefined,
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                parentReportNameValuePairs,
                value: true,
                isOffline: false,
            });

            // Then the optimistic report update preserves the existing title
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_MONEY_REQUEST_BILLABLE,
                expect.anything(),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`,
                            value: expect.objectContaining({reportName: parentReport.reportName}),
                        }),
                    ]),
                }),
            );

            writeSpy.mockRestore();
        });
    });

    describe('updateMoneyRequestDistance', () => {
        it('uses the caller translator for a reported expense while its edited route is pending', async () => {
            // Given a reported distance expense and a translator distinct from the global locale
            const translate = jest.fn(() => 'Caller pending label');
            const transactionID = 'distanceTranslation';
            const parentReport = createMock<Report>({reportID: 'expenseReport', type: CONST.REPORT.TYPE.EXPENSE});
            const transactionThreadReport = createMock<Report>({reportID: 'distanceThread', parentReportID: parentReport.reportID});
            const transaction: Transaction = {
                ...createRandomTransaction(0),
                transactionID,
                reportID: parentReport.reportID,
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                comment: {type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT, customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE}, waypoints: {}},
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`, parentReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport.reportID}`, transactionThreadReport);
            mockFetch.pause();

            // When waypoints change without a resolved route, the reported-expense path builds an optimistic edit
            updateMoneyRequestDistance({
                iouReportTransactions: [],
                parentReportNameValuePairs: undefined,
                translate,
                transaction,
                transactionThreadReport,
                parentReport,
                iouReportOwnerLogin: undefined,
                waypoints: {waypoint0: {address: 'New destination'}},
                recentWaypoints: [],
                policy: undefined,
                policyTagList: undefined,
                policyCategories: undefined,
                transactionBackup: transaction,
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                personalPolicyOutputCurrency: undefined,
                reportPolicyTags: undefined,
                violations: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                rules: undefined,
                isVendorMatchingBetaEnabled: false,
            });
            await waitForBatchedUpdates();

            // Then the optimistic merchant uses the caller's translator, not the global English label
            const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(translate).toHaveBeenCalledWith('iou.fieldPending');
            expect(updatedTransaction?.modifiedMerchant).toBe('Caller pending label');
            mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('should update transaction with distance and waypoints', async () => {
            // Given a distance request transaction with valid waypoints and existing data
            const transactionID = 'transaction_123';
            const transactionThreadReportID = 'transactionReport_456';
            const parentReportID = 'parentReport_789';
            const policyID = 'policy_101';

            const fakeWaypoints = {
                waypoint0: {
                    keyForList: 'Start Location_1735023533854',
                    lat: 37.7886378,
                    lng: -122.4033442,
                    address: 'Start Location, San Francisco, CA, USA',
                    name: 'Start Location',
                },
                waypoint1: {
                    keyForList: 'End Location_1735023537514',
                    lat: 37.8077876,
                    lng: -122.4752007,
                    address: 'End Location, San Francisco, CA, USA',
                    name: 'End Location',
                },
            };

            const fakeTransaction: Transaction = {
                transactionID,
                amount: 10000,
                currency: CONST.CURRENCY.USD,
                created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                merchant: 'Test Merchant',
                reportID: parentReportID,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    },
                    waypoints: {},
                },
            };

            const fakePolicy = createRandomPolicy(Number(policyID));
            const transactionThreadReport = createMock<Report>({
                reportID: transactionThreadReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
            });
            const parentReport = createMock<Report>({
                reportID: parentReportID,
                type: CONST.REPORT.TYPE.IOU,
            });
            const recentWaypoints: RecentWaypoint[] = [];

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, fakeTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);

            mockFetch.pause();

            // When updating the money request with distance and waypoints
            updateMoneyRequestDistance({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                personalPolicyOutputCurrency: undefined,
                reportPolicyTags: undefined,
                transaction: fakeTransaction,
                transactionThreadReport,
                parentReport,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                waypoints: fakeWaypoints,
                recentWaypoints,
                distance: 5000,
                policy: fakePolicy,
                policyTagList: undefined,
                policyCategories: undefined,
                transactionBackup: fakeTransaction,
                currentUserAccountIDParam: 123,
                currentUserEmailParam: 'test@example.com',
                isASAPSubmitBetaEnabled: false,
                odometerStart: 10000,
                odometerEnd: 15000,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            mockFetch.resume();

            await waitForBatchedUpdates();

            // Then the transaction should be updated with the new waypoints data and modified waypoints should be set
            const transaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(transaction?.modifiedWaypoints).toEqual(fakeWaypoints);
        });

        it('should filter pending recent waypoints when distance is not provided', async () => {
            // Given a distance request transaction with recent waypoints that have pending actions
            const transactionID = 'transaction_456';
            const policyID = 'policy_202';
            const parentReportID = 'parentReport_999';
            const transactionThreadReportID = 'transactionReport_888';

            const fakeTransaction: Transaction = {
                transactionID,
                amount: 5000,
                currency: CONST.CURRENCY.USD,
                created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                merchant: 'Test Merchant 2',
                reportID: parentReportID,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    },
                    waypoints: {},
                },
            };

            const recentWaypoints: RecentWaypoint[] = [
                {
                    keyForList: 'waypoint_validated',
                    lat: 40.7128,
                    lng: -74.006,
                    address: 'New York, NY',
                    name: 'NYC',
                    pendingAction: undefined,
                },
                {
                    keyForList: 'waypoint_pending',
                    lat: 34.0522,
                    lng: -118.2437,
                    address: 'Los Angeles, CA',
                    name: 'LA',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
            ];

            const fakePolicy = createRandomPolicy(Number(policyID));
            const transactionThreadReport = createMock<Report>({
                reportID: transactionThreadReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
            });
            const parentReport = createMock<Report>({
                reportID: parentReportID,
                type: CONST.REPORT.TYPE.IOU,
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, fakeTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);
            // Set initial recent waypoints in Onyx (with both pending and non-pending waypoints)
            await Onyx.merge(ONYXKEYS.NVP_RECENT_WAYPOINTS, recentWaypoints);

            // Simulate a failed request - this will cause failureData to be applied
            mockFetch.fail();

            // When updating the money request WITHOUT distance (only waypoints)
            updateMoneyRequestDistance({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                personalPolicyOutputCurrency: undefined,
                reportPolicyTags: undefined,
                transaction: fakeTransaction,
                transactionThreadReport,
                parentReport,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                waypoints: {
                    waypoint0: {
                        lat: 40.7128,
                        lng: -74.006,
                        address: 'NYC',
                        name: 'NYC',
                        keyForList: 'nyc_key',
                    },
                },
                recentWaypoints,
                distance: undefined, // No distance provided
                policy: fakePolicy,
                policyTagList: undefined,
                policyCategories: undefined,
                transactionBackup: fakeTransaction,
                currentUserAccountIDParam: 123,
                currentUserEmailParam: 'test@example.com',
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            await waitForBatchedUpdates();

            // Then the recent waypoints should be updated via failureData, filtering out pending waypoints
            const transaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(transaction?.transactionID).toBe(transactionID);

            // On failure, recent waypoints should be reset to only non-pending waypoints
            const updatedRecentWaypoints = await getOnyxValue(ONYXKEYS.NVP_RECENT_WAYPOINTS);
            expect(updatedRecentWaypoints).toBeDefined();
            // The pending waypoint should have been filtered out
            const hasPendingWaypoint = updatedRecentWaypoints?.some((wp) => wp.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
            expect(hasPendingWaypoint).toBeFalsy();
            // Only the validated waypoint should remain
            expect(updatedRecentWaypoints?.length).toBe(1);
            expect(updatedRecentWaypoints?.[0]?.keyForList).toBe('waypoint_validated');
        });

        it('should handle complete distance expense workflow with multiple waypoint updates', async () => {
            // Scenario: User creates a distance expense, then updates waypoints multiple times before submitting
            const transactionID = 'distance_expense_001';
            const transactionThreadReportID = 'thread_report_001';
            const parentReportID = 'iou_report_001';
            const policyID = 'policy_functional';

            const initialWaypoints = {
                waypoint0: {
                    keyForList: 'office',
                    lat: 40.7128,
                    lng: -74.006,
                    address: 'New York',
                    name: 'Office',
                },
            };

            const updatedWaypoints = {
                waypoint0: {
                    keyForList: 'office',
                    lat: 40.7128,
                    lng: -74.006,
                    address: 'New York',
                    name: 'Office',
                },
                waypoint1: {
                    keyForList: 'meeting',
                    lat: 40.758,
                    lng: -73.9855,
                    address: 'Manhattan',
                    name: 'Client Meeting',
                },
                waypoint2: {
                    keyForList: 'parking',
                    lat: 34.0522,
                    lng: -118.2437,
                    address: 'Los Angeles',
                    name: 'Parking',
                },
            };

            const fakeTransaction: Transaction = {
                transactionID,
                amount: 25000,
                currency: CONST.CURRENCY.USD,
                created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                merchant: 'Uber',
                reportID: parentReportID,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE, quantity: 350},
                    waypoints: initialWaypoints,
                },
            };

            const fakePolicy = createRandomPolicy(Number(policyID));
            const transactionThreadReport = createMock<Report>({
                reportID: transactionThreadReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
            });
            const parentReport = createMock<Report>({
                reportID: parentReportID,
                type: CONST.REPORT.TYPE.IOU,
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, fakeTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);

            mockFetch.pause();

            // First update: Add more waypoints to the expense
            updateMoneyRequestDistance({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                personalPolicyOutputCurrency: undefined,
                reportPolicyTags: undefined,
                transaction: fakeTransaction,
                transactionThreadReport,
                parentReport,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                waypoints: updatedWaypoints,
                recentWaypoints: [],
                distance: 350000, // 350 miles in meters
                policy: fakePolicy,
                policyTagList: undefined,
                policyCategories: undefined,
                transactionBackup: fakeTransaction,
                currentUserAccountIDParam: 123,
                currentUserEmailParam: 'driver@example.com',
                isASAPSubmitBetaEnabled: false,
                odometerStart: 50000,
                odometerEnd: 50350,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            mockFetch.resume();
            await waitForBatchedUpdates();

            // Verify the transaction was updated with complete route information
            const transaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            const waypoints = transaction?.modifiedWaypoints;
            expect(Object.keys(waypoints ?? {})).toHaveLength(3);
            expect(waypoints?.waypoint0).toBeDefined();
            expect(waypoints?.waypoint1).toBeDefined();
            expect(waypoints?.waypoint2).toBeDefined();
            // Verify specific waypoint details
            expect(waypoints?.waypoint1?.name).toBe('Client Meeting');
            expect(waypoints?.waypoint2?.address).toBe('Los Angeles');
        });

        it('QA: should handle edge cases and invalid inputs gracefully', async () => {
            // Edge case 1: Empty waypoints object
            const transactionID = 'edge_case_001';
            const transactionThreadReportID = 'thread_edge_001';
            const parentReportID = 'iou_edge_001';
            const policyID = 'policy_edge';

            const emptyWaypoints = {};

            const fakeTransaction: Transaction = {
                transactionID,
                amount: 1000,
                currency: CONST.CURRENCY.USD,
                created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                merchant: 'Test',
                reportID: parentReportID,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE},
                    waypoints: {},
                },
            };

            const fakePolicy = createRandomPolicy(Number(policyID));
            const transactionThreadReport = createMock<Report>({
                reportID: transactionThreadReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
            });
            const parentReport = createMock<Report>({
                reportID: parentReportID,
                type: CONST.REPORT.TYPE.IOU,
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, fakeTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);

            // Call with empty waypoints - should not crash
            updateMoneyRequestDistance({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                personalPolicyOutputCurrency: undefined,
                reportPolicyTags: undefined,
                transaction: fakeTransaction,
                transactionThreadReport,
                parentReport,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: await getReportTransactionsFromOnyx(parentReportID),
                waypoints: emptyWaypoints,
                recentWaypoints: [],
                distance: undefined, // No distance change
                policy: fakePolicy,
                policyTagList: undefined,
                policyCategories: undefined,
                transactionBackup: fakeTransaction,
                currentUserAccountIDParam: 123,
                currentUserEmailParam: 'test@example.com',
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            await waitForBatchedUpdates();

            // Verify transaction still exists and wasn't corrupted - use synchronous check
            const transactionAfterUpdate = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);

            // Transaction should still exist with valid ID
            expect(transactionAfterUpdate?.transactionID).toBe(transactionID);

            // Edge case 2: Undefined distance with waypoints
            const transactionID2 = 'edge_case_002';

            const fakeTransaction2: Transaction = {
                transactionID: transactionID2,
                amount: 2000,
                currency: CONST.CURRENCY.USD,
                created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                merchant: 'Test 2',
                reportID: parentReportID,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE},
                    waypoints: {},
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID2}`, fakeTransaction2);

            updateMoneyRequestDistance({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                personalPolicyOutputCurrency: undefined,
                reportPolicyTags: undefined,
                transaction: fakeTransaction2,
                transactionThreadReport,
                parentReport,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: await getReportTransactionsFromOnyx(parentReportID),
                waypoints: {
                    waypoint0: {
                        keyForList: 'start',
                        lat: 0,
                        lng: 0,
                        address: 'Start',
                        name: 'Start',
                    },
                },
                recentWaypoints: [],
                distance: undefined,
                policy: fakePolicy,
                policyTagList: undefined,
                policyCategories: undefined,
                transactionBackup: fakeTransaction2,
                currentUserAccountIDParam: 123,
                currentUserEmailParam: 'test@example.com',
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            await waitForBatchedUpdates();

            // Verify second transaction
            const transaction2AfterUpdate = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID2}`);

            expect(transaction2AfterUpdate?.transactionID).toBe(transactionID2);
        });

        it('should send the selected route distance and recalculate the distance optimistically when only the route selection changed', async () => {
            // Given a map distance expense created with the primary route, where the user picked the alternate route
            const transactionID = 'transaction_alternate_route';
            const parentReportID = 'parentReport_alternate_route';
            const transactionThreadReportID = 'transactionReport_alternate_route';
            const policyID = 'policy_alternate_route';
            const routes: Routes = {
                route0: {distance: 1000, geometry: {type: 'LineString', coordinates: [[0, 0]]}},
                route1: {distance: 1500, geometry: {type: 'LineString', coordinates: [[1, 1]]}},
            };
            const waypoints = {
                waypoint0: {keyForList: 'start', lat: 0, lng: 0, address: 'Start', name: 'Start'},
                waypoint1: {keyForList: 'end', lat: 1, lng: 1, address: 'End', name: 'End'},
            };

            const transactionBackup: Transaction = {
                transactionID,
                amount: 1000,
                currency: CONST.CURRENCY.USD,
                created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                merchant: '0.62 mi @ $0.70 / mi',
                reportID: parentReportID,
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        quantity: 0.62,
                        routeDistanceMeters: routes.route0.distance,
                    },
                    waypoints,
                },
                routes,
            };
            const fakeTransaction: Transaction = {
                ...transactionBackup,
                comment: {...transactionBackup.comment, selectedRouteKey: 'route1'},
            };

            const fakePolicy = createRandomPolicy(Number(1));
            const transactionThreadReport = {reportID: transactionThreadReportID, type: CONST.REPORT.TYPE.EXPENSE} as Report;
            const parentReport = {reportID: parentReportID, type: CONST.REPORT.TYPE.IOU} as Report;

            // The stored transaction is still the one built from the primary route, so the only change is the route selection
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transactionBackup);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);

            mockFetch?.pause?.();

            // When saving the edit without touching the waypoints
            updateMoneyRequestDistance({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                personalPolicyOutputCurrency: undefined,
                reportPolicyTags: undefined,
                transaction: fakeTransaction,
                transactionThreadReport,
                parentReport,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                waypoints,
                recentWaypoints: [],
                selectedRouteKey: 'route1',
                policy: fakePolicy,
                policyTagList: undefined,
                policyCategories: undefined,
                transactionBackup,
                currentUserAccountIDParam: 123,
                currentUserEmailParam: 'test@example.com',
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            await waitForBatchedUpdates();

            // Then the optimistic transaction follows the alternate route without clearing the routes
            const transaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(transaction?.comment?.customUnit?.quantity).toBe(0.93);
            expect(transaction?.comment?.customUnit?.routeDistanceMeters).toBe(1500);
            expect(transaction?.comment?.selectedRouteKey).toBe('route1');
            expect(transaction?.routes).toEqual(routes);

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // And the alternate route's distance is sent to the BE, which is how it identifies the picked route
            const distanceRequest = mockFetch.mock.calls.find(([url]) => typeof url === 'string' && url.endsWith(`/${WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DISTANCE}?`));
            const requestBody = distanceRequest?.[1]?.body;
            const requestParams = requestBody instanceof FormData ? requestBody : undefined;
            expect(requestParams?.get('transactionID')).toBe(transactionID);
            expect(requestParams?.get('selectedRouteDistance')).toBe('1500');
        });

        it('sends the unit the odometer readings were entered in, so the backend can convert them to the rate unit', async () => {
            // Given an odometer expense with readings entered in km, now on a rate that uses miles
            const transactionID = 'odometer_unit_transaction';
            const policyID = 'odometer_unit_policy';
            const parentReportID = 'odometer_unit_parent';
            const transactionThreadReportID = 'odometer_unit_thread';
            const fakeTransaction: Transaction = {
                transactionID,
                amount: 1500,
                currency: CONST.CURRENCY.USD,
                created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                merchant: 'Odometer',
                reportID: parentReportID,
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE, distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, quantity: 2.49},
                    odometerStart: 2,
                    odometerEnd: 6,
                    odometerUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
                },
            };
            const fakePolicy = createRandomPolicy(1);
            const transactionThreadReport = createMock<Report>({reportID: transactionThreadReportID, type: CONST.REPORT.TYPE.EXPENSE});
            const parentReport = createMock<Report>({reportID: parentReportID, type: CONST.REPORT.TYPE.IOU});

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, fakeTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);

            // When the end reading is edited
            updateMoneyRequestDistance({
                iouReportTransactions: [],
                parentReportNameValuePairs: undefined,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                personalPolicyOutputCurrency: undefined,
                reportPolicyTags: undefined,
                transaction: fakeTransaction,
                transactionThreadReport,
                parentReport,
                iouReportOwnerLogin: undefined,
                recentWaypoints: [],
                distance: 3.73,
                policy: fakePolicy,
                policyTagList: undefined,
                policyCategories: undefined,
                transactionBackup: undefined,
                currentUserAccountIDParam: 123,
                currentUserEmailParam: 'test@example.com',
                isASAPSubmitBetaEnabled: false,
                odometerStart: 2,
                odometerEnd: 8,
                odometerUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                translate: translateLocal,
            });
            await waitForBatchedUpdates();

            // Then the UpdateMoneyRequestDistance request carries the readings' unit alongside the readings
            const distanceRequest = mockFetch.mock.calls.find(([url]) => typeof url === 'string' && url.endsWith(`/${WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DISTANCE}?`));
            const requestBody = distanceRequest?.[1]?.body;
            const requestParams = requestBody instanceof FormData ? requestBody : undefined;
            expect(requestParams?.get('odometerEnd')).toBe('8');
            expect(requestParams?.get('odometerUnit')).toBe(CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS);
        });
    });

    describe('updateMoneyRequestReimbursable', () => {
        it.each([
            [true, false],
            [false, true],
        ])('should set the modified reimbursable to %s when starting from %s', async (newValue, originalValue) => {
            // Given an expense transaction with the original reimbursable value
            const transactionID = `txnReimbursable_${String(newValue)}`;
            const transactionThreadReportID = `threadReimbursable_${String(newValue)}`;
            const parentReportID = `parentReimbursable_${String(newValue)}`;
            const policyID = '30';

            const parentReport: Report = {
                ...createRandomReport(1, undefined),
                reportID: parentReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                ownerAccountID: RORY_ACCOUNT_ID,
            };
            const transactionThreadReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: transactionThreadReportID,
                parentReportID,
                type: CONST.REPORT.TYPE.CHAT,
            };
            const fakeTransaction: Transaction = {
                ...createRandomTransaction(3),
                transactionID,
                reportID: parentReportID,
                reimbursable: originalValue,
            };
            const fakePolicy: Policy = createRandomPolicy(Number(policyID));

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, fakeTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);

            // When updating reimbursable to the new value
            updateMoneyRequestReimbursable({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                transactionID,
                transaction: fakeTransaction,
                reportPolicyTags: undefined,
                transactionThreadReport,
                parentReport,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                value: newValue,
                policy: fakePolicy,
                policyTagList: {},
                policyCategories: {},
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                isOffline: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            await waitForBatchedUpdates();

            // Then the transaction reimbursable should match the input value
            const transactionAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(transactionAfter?.reimbursable).toBe(newValue);
        });

        it('should not update anything when transactionID is undefined', async () => {
            // Given a transaction with reimbursable = false
            const transactionID = 'txnReimbursableNoOp';
            const fakeTransaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reimbursable: false,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, fakeTransaction);

            // When updateMoneyRequestReimbursable is called with an undefined transactionID
            updateMoneyRequestReimbursable({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                transactionID: undefined,
                transaction: undefined,
                reportPolicyTags: undefined,
                transactionThreadReport: {reportID: '1'},
                parentReport: undefined,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                value: true,
                policy: undefined,
                policyTagList: {},
                policyCategories: {},
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                isOffline: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            await waitForBatchedUpdates();

            // Then the existing transaction reimbursable value should remain unchanged
            const transactionAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(transactionAfter?.reimbursable).toBe(false);
        });

        it('should recalculate a formula report title from the passed parent report RNVP', async () => {
            // Given the expense report's RNVP marks its title as a formula, but only the caller has it and Onyx doesn't,
            // so the title can only be recalculated if the RNVP entry is passed on to the write. Reimbursable changes the
            // report's reimbursable totals, which formulas can reference, so the client formats the title again
            const {policy, parentReport, transactionThreadReport, transaction, parentReportNameValuePairs} = await setUpFormulaTitleExpense();
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Installing a test spy blocks requests; it does not execute API commands.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // When reimbursable is edited
            updateMoneyRequestReimbursable({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                transactionID: transaction.transactionID,
                transaction,
                transactionThreadReport,
                parentReport,
                iouReportTransactions: [],
                iouReportOwnerLogin: undefined,
                rules: undefined,
                policy,
                policyTagList: {},
                policyCategories: {},
                reportPolicyTags: undefined,
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
                parentReportNameValuePairs,
                value: false,
                isOffline: false,
                violations: undefined,
            });

            // Then the optimistic report update carries the recalculated title
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_MONEY_REQUEST_REIMBURSABLE,
                expect.anything(),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`,
                            value: expect.objectContaining({
                                reportName: `${transaction.created} - ${convertToDisplayStringEnLocale(Math.abs(transaction.amount), transaction.currency, getCurrencyDecimalsLocal)}`,
                            }),
                        }),
                    ]),
                }),
            );

            writeSpy.mockRestore();
        });
    });

    describe('updateMoneyRequestMerchant', () => {
        it('should set modifiedMerchant to the new value', async () => {
            // Given an expense transaction with an original merchant
            const transactionID = 'txnMerchant1';
            const transactionThreadReportID = 'threadMerchant1';
            const parentReportID = 'parentMerchant1';
            const policyID = '40';
            const originalMerchant = 'Old Merchant';
            const newMerchant = 'New Merchant';

            const parentReport: Report = {
                ...createRandomReport(1, undefined),
                reportID: parentReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                ownerAccountID: RORY_ACCOUNT_ID,
            };
            const transactionThreadReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: transactionThreadReportID,
                parentReportID,
                type: CONST.REPORT.TYPE.CHAT,
            };
            const fakeTransaction: Transaction = {
                ...createRandomTransaction(3),
                transactionID,
                reportID: parentReportID,
                merchant: originalMerchant,
            };
            const fakePolicy: Policy = createRandomPolicy(Number(policyID));

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, fakeTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);

            // When updating the merchant
            updateMoneyRequestMerchant({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                transactionID,
                transaction: fakeTransaction,
                transactionThreadReport,
                parentReport,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                value: newMerchant,
                reportPolicyTags: undefined,
                policy: fakePolicy,
                policyTagList: {},
                policyCategories: {},
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                isOffline: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            await waitForBatchedUpdates();

            // Then modifiedMerchant should hold the new merchant string
            const transactionAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(transactionAfter?.modifiedMerchant).toBe(newMerchant);
        });

        it('should set modifiedMerchant for a self-DM track expense', async () => {
            // Given a track-expense transaction inside a Self-DM (track-expense flow)
            const transactionID = 'txnMerchantTrack1';
            const transactionThreadReportID = 'threadMerchantTrack1';
            const parentReportID = 'parentMerchantTrack1';

            const parentReport: Report = {
                ...createRandomReport(1, undefined),
                reportID: parentReportID,
                chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
                type: CONST.REPORT.TYPE.CHAT,
            };
            const transactionThreadReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: transactionThreadReportID,
                parentReportID,
                type: CONST.REPORT.TYPE.CHAT,
                iouReportID: undefined,
            };
            const fakeTransaction: Transaction = {
                ...createRandomTransaction(3),
                transactionID,
                reportID: parentReportID,
                merchant: 'Old Merchant',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, fakeTransaction);

            // When updating merchant for the track-expense
            updateMoneyRequestMerchant({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                transactionID,
                transaction: fakeTransaction,
                transactionThreadReport,
                parentReport,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                value: 'Track Merchant',
                reportPolicyTags: undefined,
                policy: undefined,
                policyTagList: {},
                policyCategories: {},
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                isOffline: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            await waitForBatchedUpdates();

            // Then modifiedMerchant should be set to the track-expense merchant
            const transactionAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(transactionAfter?.modifiedMerchant).toBe('Track Merchant');
        });

        it('should keep a violation the client cannot recompute when the merchant is edited', async () => {
            // Given an expense on a group policy carrying a violation only the backend can produce
            const transactionID = '1';
            const {policy, transactionThreadReport, transaction} = await mergeTransactionWithBackendOnlyViolation(transactionID, '2');

            // When editing the merchant
            updateMoneyRequestMerchant({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                transactionID,
                transaction,
                transactionThreadReport,
                parentReport: undefined,
                rules: undefined,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                value: 'A new merchant',
                policy,
                policyTagList: undefined,
                policyCategories: undefined,
                reportPolicyTags: undefined,
                isOffline: false,
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: [backendOnlyViolation],
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            await waitForBatchedUpdates();

            // Then the violation is still stored, because the optimistic recompute was seeded with it
            expect(await getStoredViolationNames(transactionID)).toEqual([CONST.VIOLATIONS.OVER_AUTO_APPROVAL_LIMIT]);
        });
    });

    describe('iouReportTransactions param', () => {
        it('should ask to fix issues when the passed list holds a blocking expense that Onyx does not', async () => {
            // Given an open report where Onyx only holds the edited expense, and a second expense with a SmartScan failure that exists only in the passed list
            const parentReportID = 'parentNextStep1';
            const transactionThreadReportID = 'threadNextStep1';
            const policyID = '41';
            const editedTransactionID = 'txnNextStepEdited';
            const otherTransactionID = 'txnNextStepOther';

            const parentReport: Report = {
                ...createRandomReport(1, undefined),
                reportID: parentReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                policyID,
                ownerAccountID: RORY_ACCOUNT_ID,
            };
            const transactionThreadReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: transactionThreadReportID,
                parentReportID,
                type: CONST.REPORT.TYPE.CHAT,
            };
            const editedTransaction: Transaction = {...createRandomTransaction(3), transactionID: editedTransactionID, reportID: parentReportID, merchant: 'Old Merchant'};
            const otherTransaction: Transaction = {...createRandomTransaction(4), transactionID: otherTransactionID, reportID: parentReportID};
            // Violations are only recomputed for group policies, so the policy type is pinned instead of random
            const fakePolicy: Policy = createRandomPolicy(Number(policyID), CONST.POLICY.TYPE.TEAM);
            const smartscanFailedViolation: TransactionViolation = {name: CONST.VIOLATIONS.SMARTSCAN_FAILED, type: CONST.VIOLATION_TYPES.WARNING, showInReview: true};

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${editedTransactionID}`, editedTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${otherTransactionID}`, [smartscanFailedViolation]);
            await waitForBatchedUpdates();
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Installing a test spy blocks requests; it does not execute API commands.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // When the merchant is edited and the caller passes both expenses of the report
            updateMoneyRequestMerchant({
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                transactionID: editedTransactionID,
                transaction: editedTransaction,
                transactionThreadReport,
                parentReport,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [editedTransaction, otherTransaction],
                parentReportNameValuePairs: undefined,
                value: 'New Merchant',
                reportPolicyTags: undefined,
                policy: fakePolicy,
                policyTagList: {},
                policyCategories: {},
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                isOffline: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: undefined,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            // Then the optimistic report update asks to fix the issues, because the other expense in the passed list blocks submission and the Onyx fallback would not see it
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_MONEY_REQUEST_MERCHANT,
                expect.anything(),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`,
                            value: expect.objectContaining({nextStep: expect.objectContaining({messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_FIX_ISSUES})}),
                        }),
                    ]),
                }),
            );

            writeSpy.mockRestore();
        });
    });

    describe('isOffline param', () => {
        it.each([
            ['push', false],
            ['skip', true],
        ])(
            'should %s the lastReadTime update on the parent IOU report when isOffline=%s and the parent has one normal IOU action plus a DELETE-pending IOU action',
            async (_label, isOffline) => {
                // Given a parent IOU report with one normal IOU action and one DELETE-pending IOU action,
                // pointing to a single visible transaction. With isOffline=false the DELETE-pending action
                // is filtered out (one-transaction-thread → lastReadTime is pushed). With isOffline=true,
                // both actions are visible (not a one-transaction-thread → lastReadTime is NOT pushed).
                const transactionID = `txnIsOffline_${String(isOffline)}`;
                const transactionThreadReportID = `threadIsOffline_${String(isOffline)}`;
                const parentReportID = `parentIsOffline_${String(isOffline)}`;
                const normalActionID = `normal_${String(isOffline)}`;
                const deletedActionID = `deleted_${String(isOffline)}`;
                const policyID = '50';
                const initialLastReadTime = '2025-01-01 00:00:00.000';

                const parentReport: Report = {
                    ...createRandomReport(1, undefined),
                    reportID: parentReportID,
                    type: CONST.REPORT.TYPE.IOU,
                    policyID,
                    chatReportID: parentReportID,
                    ownerAccountID: RORY_ACCOUNT_ID,
                    lastReadTime: initialLastReadTime,
                };
                const transactionThreadReport: Report = {
                    ...createRandomReport(2, undefined),
                    reportID: transactionThreadReportID,
                    parentReportID,
                    parentReportActionID: normalActionID,
                    type: CONST.REPORT.TYPE.CHAT,
                };
                const fakeTransaction: Transaction = {
                    ...createRandomTransaction(3),
                    transactionID,
                    reportID: parentReportID,
                    merchant: 'Initial',
                };
                const fakePolicy: Policy = createRandomPolicy(Number(policyID));

                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, fakeTransaction);
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {
                    [normalActionID]: {
                        reportActionID: normalActionID,
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        created: '2025-02-01 00:00:00.000',
                        reportID: parentReportID,
                        childReportID: transactionThreadReportID,
                        actorAccountID: RORY_ACCOUNT_ID,
                        message: [{type: 'TEXT', text: 'iou action', html: 'iou action'}],
                        originalMessage: {
                            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                            IOUTransactionID: transactionID,
                            amount: 100,
                            currency: CONST.CURRENCY.USD,
                        },
                    },
                    [deletedActionID]: {
                        reportActionID: deletedActionID,
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        created: '2025-02-02 00:00:00.000',
                        reportID: parentReportID,
                        actorAccountID: RORY_ACCOUNT_ID,
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                        message: [{type: 'TEXT', text: '', html: '', deleted: '2025-02-02 00:00:00.000'}],
                        originalMessage: {
                            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                            IOUTransactionID: `${transactionID}_extra`,
                            amount: 200,
                            currency: CONST.CURRENCY.USD,
                        },
                    },
                });

                // When updating the merchant with the given isOffline value
                updateMoneyRequestMerchant({
                    parentReportNameValuePairs: undefined,
                    translate: translateLocal,
                    isVendorMatchingBetaEnabled: false,
                    rules: undefined,
                    transactionID,
                    transaction: fakeTransaction,
                    transactionThreadReport,
                    parentReport,
                    iouReportOwnerLogin: undefined,
                    iouReportTransactions: [],
                    value: `Updated_${String(isOffline)}`,
                    reportPolicyTags: undefined,
                    policy: fakePolicy,
                    policyTagList: {},
                    policyCategories: {},
                    currentUserAccountIDParam: RORY_ACCOUNT_ID,
                    currentUserEmailParam: RORY_EMAIL,
                    isASAPSubmitBetaEnabled: false,
                    isOffline,
                    delegateAccountID: undefined,
                    isTrackIntentUser: false,
                    violations: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    getCurrencySymbol: getCurrencySymbolLocal,
                });

                await waitForBatchedUpdates();

                // Then lastReadTime is pushed only when isOffline=false (i.e. one-transaction-thread)
                const parentReportAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`);
                if (isOffline) {
                    expect(parentReportAfter?.lastReadTime).toBe(initialLastReadTime);
                } else {
                    expect(parentReportAfter?.lastReadTime).not.toBe(initialLastReadTime);
                }
            },
        );
    });

    describe('getUpdateTrackExpenseParams', () => {
        it('preserves full-precision distance in API params (#90561 — mirror of getUpdateMoneyRequestParams)', async () => {
            // Given a self-DM track expense whose stored quantity is at 2-decimal precision
            const transactionID = 'track_distance_precision';
            const transactionThreadReportID = 'thread_precision';
            const policyID = 'policy_precision';
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'self-dm-report',
                type: CONST.REPORT.TYPE.CHAT,
            };

            const fakeTransaction: Transaction = {
                transactionID,
                amount: 5000,
                currency: CONST.CURRENCY.USD,
                created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                merchant: 'Precision Test',
                reportID: 'parent_precision',
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        quantity: 5,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                    waypoints: {},
                },
            };
            const fakeThreadReport = createMock<Report>({reportID: transactionThreadReportID, type: CONST.REPORT.TYPE.CHAT});
            const fakePolicy = createRandomPolicy(Number(1));

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, fakeTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When the caller passes a higher-precision distance than what `customUnit.quantity` would round to
            const {params} = getUpdateTrackExpenseParams({
                translate: translateLocal,
                transactionID,
                transaction: fakeTransaction,
                transactionThread: fakeThreadReport,
                transactionThreadParentReport: selfDMReport,
                transactionChanges: {distance: 5.555},
                policy: fakePolicy,
                delegateAccountID: undefined,
                currencyContext: {getCurrencyDecimals: getCurrencyDecimalsLocal, getCurrencySymbol: getCurrencySymbolLocal},
                rules: {},
            });

            // Then the raw caller value flows into the API params instead of the rounded display value (5.56).
            expect(params.distance).toBe(5.555);
        });

        it('mirrors customUnitRateOutOfDateRange violation changes into the search snapshot when editing a tracked distance expense date', async () => {
            const transactionID = 'track_distance_date_violation';
            const transactionThreadReportID = 'thread_date_violation';
            const snapshotHash = 1122334455;
            const customUnitRateID = 'rate_id';
            const policyID = 'policy_date_violation';
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'self-dm-report',
                type: CONST.REPORT.TYPE.CHAT,
            };

            const fakeTransaction: Transaction = {
                transactionID,
                amount: 5000,
                currency: CONST.CURRENCY.USD,
                created: '2025-06-15',
                merchant: 'Distance Track',
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        quantity: 5,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        customUnitRateID,
                    },
                    waypoints: {},
                },
            };
            const fakeThreadReport = createMock<Report>({
                reportID: transactionThreadReportID,
                type: CONST.REPORT.TYPE.CHAT,
            });
            const fakePolicy: Policy = {
                ...createRandomPolicy(Number(1)),
                id: policyID,
                customUnits: {
                    unitId: {
                        attributes: {unit: 'mi'},
                        customUnitID: 'unitId',
                        defaultCategory: 'Car',
                        enabled: true,
                        name: 'Distance',
                        rates: {
                            [customUnitRateID]: {
                                currency: 'USD',
                                customUnitRateID,
                                enabled: true,
                                name: '2025 mileage',
                                rate: 65.5,
                                startDate: '2025-01-01',
                                endDate: '2025-12-31',
                            },
                        },
                    },
                },
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, fakeTransaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, []);
            await waitForBatchedUpdates();

            const {onyxData} = getUpdateTrackExpenseParams({
                translate: translateLocal,
                transactionID,
                transaction: fakeTransaction,
                transactionThread: fakeThreadReport,
                transactionThreadParentReport: selfDMReport,
                transactionChanges: {created: '2026-06-15'},
                policy: fakePolicy,
                delegateAccountID: undefined,
                currencyContext: {getCurrencyDecimals: getCurrencyDecimalsLocal, getCurrencySymbol: getCurrencySymbolLocal},
                rules: {},
                hash: snapshotHash,
                currentTransactionViolations: [],
            });

            const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${snapshotHash}` as const;
            const violationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}` as const;
            const optimisticViolationsUpdate = onyxData.optimisticData?.find((update) => update.key === violationsKey);

            expect(optimisticViolationsUpdate?.value).toContainEqual(
                expect.objectContaining({
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE,
                    type: CONST.VIOLATION_TYPES.WARNING,
                    showInReview: true,
                    data: {
                        startDate: '2025-01-01',
                        endDate: '2025-12-31',
                    },
                }),
            );

            expect(onyxData.optimisticData).toContainEqual(
                expect.objectContaining({
                    key: snapshotKey,
                    value: expect.objectContaining({
                        data: expect.objectContaining({
                            [violationsKey]: optimisticViolationsUpdate?.value,
                        }),
                    }),
                }),
            );

            expect(onyxData.failureData).toContainEqual(
                expect.objectContaining({
                    key: snapshotKey,
                    value: expect.objectContaining({
                        data: expect.objectContaining({
                            [violationsKey]: [],
                        }),
                    }),
                }),
            );
        });

        it('does not target a report key when the transaction thread is missing', () => {
            // Given a tracked expense edit with no transaction thread
            const transactionID = 'track_missing_thread';
            const policyID = 'policy_missing_thread';
            const fakeTransaction: Transaction = {
                transactionID,
                amount: 5000,
                currency: CONST.CURRENCY.USD,
                created: format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
                merchant: 'Missing Thread',
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        quantity: 5,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                    waypoints: {},
                },
            };
            const fakePolicy = {...createRandomPolicy(Number(1)), id: policyID};

            // When building the params without a transaction thread
            const {onyxData} = getUpdateTrackExpenseParams({
                translate: translateLocal,
                transactionID,
                transaction: fakeTransaction,
                transactionThread: undefined,
                transactionThreadParentReport: undefined,
                transactionChanges: {distance: 5.555},
                policy: fakePolicy,
                delegateAccountID: undefined,
                currencyContext: {getCurrencyDecimals: getCurrencyDecimalsLocal, getCurrencySymbol: getCurrencySymbolLocal},
                rules: {},
            });

            // Then no optimistic or failure update targets a report key built from an undefined report ID.
            const updates = [...(onyxData.optimisticData ?? []), ...(onyxData.failureData ?? [])];
            expect(updates.map((update) => update.key)).not.toContain(`${ONYXKEYS.COLLECTION.REPORT}undefined`);
        });

        it('builds the optimistic transaction from the passed transaction when it is not stored in Onyx', async () => {
            // Given a track expense that only exists in memory (no Onyx.set for the TRANSACTION key)
            const transactionID = 'track_in_memory_transaction';
            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: 'self-dm-in-memory',
                type: CONST.REPORT.TYPE.CHAT,
            };
            const transactionThreadReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: 'transaction-thread-in-memory',
                type: CONST.REPORT.TYPE.CHAT,
                parentReportID: selfDMReport.reportID,
                parentReportActionID: 'parent-report-action',
            };
            const transaction: Transaction = {
                ...createRandomTransaction(3),
                transactionID,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                amount: 10000,
                currency: CONST.CURRENCY.USD,
            };
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`)).toBeUndefined();

            // When building the params for an amount change without the transaction being written to Onyx
            const {onyxData} = getUpdateTrackExpenseParams({
                translate: translateLocal,
                transactionID,
                transaction,
                transactionThread: transactionThreadReport,
                transactionThreadParentReport: selfDMReport,
                transactionChanges: {amount: 20000},
                policy: createRandomPolicy(1),
                delegateAccountID: undefined,
                currencyContext: {getCurrencyDecimals: getCurrencyDecimalsLocal, getCurrencySymbol: getCurrencySymbolLocal},
                rules: {},
            });

            // Then the optimistic transaction is still built from the passed object rather than read back from Onyx
            const optimisticTransaction = onyxData.optimisticData?.find((update) => update.key === `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
            expect(optimisticTransaction?.value).toMatchObject({modifiedAmount: -20000});
        });
    });

    describe('updateMoneyRequestDate distance rate recalculation', () => {
        it('calls UpdateMoneyRequestDistanceRate with created when a workspace distance expense date change selects a different rate', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Installing a test spy blocks requests; it does not execute API commands.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());
            const transactionID = 'distance_date_rate_switch';
            const transactionThreadReportID = 'thread_date_rate_switch';
            const expenseReportID = 'expense_report_date_rate_switch';
            const policyID = 'policy_date_rate_switch';
            const rate2025 = 'rate_2025';
            const rate2026 = 'rate_2026';

            const expenseReport: Report = {
                ...createRandomReport(1, undefined),
                reportID: expenseReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                ownerAccountID: RORY_ACCOUNT_ID,
            };
            const transactionThread: Report = {
                ...createRandomReport(2, undefined),
                reportID: transactionThreadReportID,
                parentReportID: expenseReportID,
                type: CONST.REPORT.TYPE.CHAT,
            };
            const transaction: Transaction = {
                ...createRandomTransaction(3),
                transactionID,
                reportID: expenseReportID,
                amount: 5000,
                currency: CONST.CURRENCY.USD,
                created: '2025-06-15',
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        quantity: 10,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        customUnitRateID: rate2025,
                    },
                },
            };
            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                customUnits: {
                    unitId: {
                        attributes: {unit: 'mi'},
                        customUnitID: 'unitId',
                        defaultCategory: 'Car',
                        enabled: true,
                        name: 'Distance',
                        rates: {
                            [rate2025]: {
                                currency: 'USD',
                                customUnitRateID: rate2025,
                                enabled: true,
                                name: '2025 mileage',
                                rate: 65.5,
                                startDate: '2025-01-01',
                                endDate: '2025-12-31',
                            },
                            [rate2026]: {
                                currency: 'USD',
                                customUnitRateID: rate2026,
                                enabled: true,
                                name: '2026 mileage',
                                rate: 70,
                                startDate: '2026-01-01',
                                endDate: '2026-12-31',
                            },
                        },
                    },
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThread);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await waitForBatchedUpdates();

            updateMoneyRequestDate({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                personalPolicyOutputCurrency: undefined,
                reportPolicyTags: undefined,
                transactionID,
                transaction,
                transactionThreadReport: transactionThread,
                parentReport: expenseReport,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                transactions: {},
                transactionViolations: {},
                value: '2026-06-15',
                policy,
                policyTags: {},
                policyCategories: {},
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                isOffline: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            expect(writeSpy).not.toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DATE, expect.anything(), expect.anything());
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DISTANCE_RATE,
                expect.objectContaining({
                    transactionID,
                    customUnitRateID: rate2026,
                    created: '2026-06-15',
                }),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
                            value: expect.objectContaining({
                                modifiedCreated: '2026-06-15',
                                comment: expect.objectContaining({
                                    customUnit: expect.objectContaining({
                                        customUnitRateID: rate2026,
                                    }),
                                }),
                            }),
                        }),
                    ]),
                }),
            );
            expect(writeSpy).toHaveBeenCalledTimes(1);

            writeSpy.mockRestore();
        });

        it('calls UpdateMoneyRequestDate only when the current rate remains eligible for the new date', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls to verify date-only update path.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());
            const transactionID = 'distance_date_same_rate';
            const transactionThreadReportID = 'thread_date_same_rate';
            const expenseReportID = 'expense_report_date_same_rate';
            const policyID = 'policy_date_same_rate';
            const rate2025 = 'rate_2025';
            const defaultRate = 'rate_default';

            const expenseReport: Report = {
                ...createRandomReport(1, undefined),
                reportID: expenseReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
            };
            const transactionThread: Report = {
                ...createRandomReport(2, undefined),
                reportID: transactionThreadReportID,
                parentReportID: expenseReportID,
                type: CONST.REPORT.TYPE.CHAT,
            };
            const transaction: Transaction = {
                ...createRandomTransaction(3),
                transactionID,
                reportID: expenseReportID,
                amount: 5000,
                currency: CONST.CURRENCY.USD,
                created: '2025-03-15',
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        quantity: 10,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        customUnitRateID: rate2025,
                    },
                },
            };
            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                customUnits: {
                    unitId: {
                        attributes: {unit: 'mi'},
                        customUnitID: 'unitId',
                        defaultCategory: 'Car',
                        enabled: true,
                        name: 'Distance',
                        rates: {
                            [rate2025]: {
                                currency: 'USD',
                                customUnitRateID: rate2025,
                                enabled: true,
                                name: '2025 mileage',
                                rate: 65.5,
                                startDate: '2025-01-01',
                                endDate: '2025-12-31',
                            },
                            [defaultRate]: {
                                currency: 'USD',
                                customUnitRateID: defaultRate,
                                enabled: true,
                                name: 'Default mileage',
                                rate: 50,
                            },
                        },
                    },
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThread);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await waitForBatchedUpdates();

            updateMoneyRequestDate({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                personalPolicyOutputCurrency: undefined,
                reportPolicyTags: undefined,
                transactionID,
                transaction,
                transactionThreadReport: transactionThread,
                parentReport: expenseReport,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                transactions: {},
                transactionViolations: {},
                value: '2025-06-15',
                policy,
                policyTags: {},
                policyCategories: {},
                currentUserAccountIDParam: 1,
                currentUserEmailParam: 'test@test.com',
                isASAPSubmitBetaEnabled: false,
                isOffline: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DATE, expect.objectContaining({transactionID, created: '2025-06-15'}), expect.anything());
            expect(writeSpy).not.toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DISTANCE_RATE, expect.anything(), expect.anything());

            writeSpy.mockRestore();
        });

        it('calls UpdateMoneyRequestDistanceRate when the current rate is missing from the policy', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls to verify distance rate update path.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());
            const transactionID = 'distance_date_orphan_rate';
            const transactionThreadReportID = 'thread_date_orphan_rate';
            const expenseReportID = 'expense_report_date_orphan_rate';
            const policyID = 'policy_date_orphan_rate';
            const orphanedRateID = 'rate_removed';
            const activeRateID = 'rate_active';
            const newDate = '2025-06-20';

            const expenseReport: Report = {
                ...createRandomReport(1, undefined),
                reportID: expenseReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
            };
            const transactionThread: Report = {
                ...createRandomReport(2, undefined),
                reportID: transactionThreadReportID,
                parentReportID: expenseReportID,
                type: CONST.REPORT.TYPE.CHAT,
            };
            const transaction: Transaction = {
                ...createRandomTransaction(3),
                transactionID,
                reportID: expenseReportID,
                amount: 5000,
                currency: CONST.CURRENCY.USD,
                created: '2025-06-15',
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        quantity: 10,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        customUnitRateID: orphanedRateID,
                    },
                },
            };
            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                customUnits: {
                    unitId: {
                        attributes: {unit: 'mi'},
                        customUnitID: 'unitId',
                        defaultCategory: 'Car',
                        enabled: true,
                        name: 'Distance',
                        rates: {
                            [activeRateID]: {
                                currency: 'USD',
                                customUnitRateID: activeRateID,
                                enabled: true,
                                name: 'Active mileage',
                                rate: 65.5,
                            },
                        },
                    },
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThread);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await waitForBatchedUpdates();

            updateMoneyRequestDate({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                personalPolicyOutputCurrency: undefined,
                reportPolicyTags: undefined,
                transactionID,
                transaction,
                transactionThreadReport: transactionThread,
                parentReport: expenseReport,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                transactions: {},
                transactionViolations: {},
                value: newDate,
                policy,
                policyTags: {},
                policyCategories: {},
                currentUserAccountIDParam: 1,
                currentUserEmailParam: 'test@test.com',
                isASAPSubmitBetaEnabled: false,
                isOffline: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            expect(writeSpy).not.toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DATE, expect.anything(), expect.anything());
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DISTANCE_RATE,
                expect.objectContaining({
                    transactionID,
                    customUnitRateID: activeRateID,
                    created: newDate,
                }),
                expect.anything(),
            );
            expect(writeSpy).toHaveBeenCalledTimes(1);

            writeSpy.mockRestore();
        });

        it('calls UpdateMoneyRequestDate only when no mileage rate is eligible for the new date', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls to verify date-only update path.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());
            const transactionID = 'distance_date_no_eligible_rate';
            const transactionThreadReportID = 'thread_date_no_eligible_rate';
            const expenseReportID = 'expense_report_date_no_eligible_rate';
            const policyID = 'policy_date_no_eligible_rate';
            const rate2025 = 'rate_2025';
            const rate2026 = 'rate_2026';

            const expenseReport: Report = {
                ...createRandomReport(1, undefined),
                reportID: expenseReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
            };
            const transactionThread: Report = {
                ...createRandomReport(2, undefined),
                reportID: transactionThreadReportID,
                parentReportID: expenseReportID,
                type: CONST.REPORT.TYPE.CHAT,
            };
            const transaction: Transaction = {
                ...createRandomTransaction(3),
                transactionID,
                reportID: expenseReportID,
                amount: 5000,
                currency: CONST.CURRENCY.USD,
                created: '2026-06-15',
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        quantity: 10,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        customUnitRateID: rate2026,
                    },
                },
            };
            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                customUnits: {
                    unitId: {
                        attributes: {unit: 'mi'},
                        customUnitID: 'unitId',
                        defaultCategory: 'Car',
                        enabled: true,
                        name: 'Distance',
                        rates: {
                            [rate2025]: {
                                currency: 'USD',
                                customUnitRateID: rate2025,
                                enabled: true,
                                name: '2025 mileage',
                                rate: 65.5,
                                startDate: '2025-01-01',
                                endDate: '2025-12-31',
                                index: 0,
                            },
                            [rate2026]: {
                                currency: 'USD',
                                customUnitRateID: rate2026,
                                enabled: true,
                                name: '2026 mileage',
                                rate: 70,
                                startDate: '2026-01-01',
                                endDate: '2026-12-31',
                                index: 1,
                            },
                        },
                    },
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThread);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await waitForBatchedUpdates();

            updateMoneyRequestDate({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                personalPolicyOutputCurrency: undefined,
                reportPolicyTags: undefined,
                transactionID,
                transaction,
                transactionThreadReport: transactionThread,
                parentReport: expenseReport,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                transactions: {},
                transactionViolations: {},
                value: '2027-06-15',
                policy,
                policyTags: {},
                policyCategories: {},
                currentUserAccountIDParam: 1,
                currentUserEmailParam: 'test@test.com',
                isASAPSubmitBetaEnabled: false,
                isOffline: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DATE, expect.objectContaining({transactionID, created: '2027-06-15'}), expect.anything());
            expect(writeSpy).not.toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DISTANCE_RATE, expect.anything(), expect.anything());

            writeSpy.mockRestore();
        });

        it('calls UpdateMoneyRequestDistanceRate with created when a Self DM track distance expense date change selects a different rate', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Inspecting API.write calls to verify date-only update path.
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());
            const transactionID = 'distance_date_self_dm';
            const transactionThreadReportID = 'thread_date_self_dm';
            const selfDMReportID = 'self_dm_date_rate';
            const policyID = 'policy_date_self_dm';
            const rate2025 = 'rate_2025';
            const rate2026 = 'rate_2026';

            const selfDMReport: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM),
                reportID: selfDMReportID,
                type: CONST.REPORT.TYPE.CHAT,
            };
            const trackIouAction = buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                amount: 5000,
                currency: CONST.CURRENCY.USD,
                comment: '',
                participants: [{accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}],
                transactionID,
                isPersonalTrackingExpense: true,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            const transactionThread: Report = {
                ...createRandomReport(2, undefined),
                reportID: transactionThreadReportID,
                parentReportID: selfDMReportID,
                parentReportActionID: trackIouAction.reportActionID,
                type: CONST.REPORT.TYPE.CHAT,
            };
            const transaction: Transaction = {
                ...createRandomTransaction(3),
                transactionID,
                reportID: selfDMReportID,
                amount: 5000,
                currency: CONST.CURRENCY.USD,
                created: '2025-06-15',
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        quantity: 10,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        customUnitRateID: rate2025,
                    },
                },
            };
            const policy: Policy = {
                ...createRandomPolicy(Number(policyID)),
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                customUnits: {
                    unitId: {
                        attributes: {unit: 'mi'},
                        customUnitID: 'unitId',
                        defaultCategory: 'Car',
                        enabled: true,
                        name: 'Distance',
                        rates: {
                            [rate2025]: {
                                currency: 'USD',
                                customUnitRateID: rate2025,
                                enabled: true,
                                name: '2025 mileage',
                                rate: 65.5,
                                startDate: '2025-01-01',
                                endDate: '2025-12-31',
                            },
                            [rate2026]: {
                                currency: 'USD',
                                customUnitRateID: rate2026,
                                enabled: true,
                                name: '2026 mileage',
                                rate: 70,
                                startDate: '2026-01-01',
                                endDate: '2026-12-31',
                            },
                        },
                    },
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`, selfDMReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThread);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReportID}`, {
                [trackIouAction.reportActionID]: trackIouAction,
            });
            await waitForBatchedUpdates();

            updateMoneyRequestDate({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                personalPolicyOutputCurrency: undefined,
                reportPolicyTags: undefined,
                transactionID,
                transaction,
                transactionThreadReport: transactionThread,
                parentReport: selfDMReport,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                transactions: {},
                transactionViolations: {},
                value: '2026-06-15',
                policy,
                policyForTrackExpense: policy,
                policyTags: {},
                policyCategories: {},
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                isOffline: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            expect(writeSpy).not.toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DATE, expect.anything(), expect.anything());
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DISTANCE_RATE,
                expect.objectContaining({
                    transactionID,
                    customUnitRateID: rate2026,
                    created: '2026-06-15',
                }),
                expect.anything(),
            );
            expect(writeSpy).toHaveBeenCalledTimes(1);

            writeSpy.mockRestore();
        });
    });

    describe('editTransactionMerchantInline delegateAccountID forwarding', () => {
        const DELEGATE_ACCOUNT_ID = 999;

        function translate<TPath extends TranslationPaths>(path: TPath, ...parameters: TranslationParameters<TPath>): string {
            if (parameters.length === 0) {
                return path;
            }
            return `${path}|${parameters.map(String).join('|')}`;
        }

        it('sets delegateAccountID when delegateAccountID is provided', async () => {
            const transactionID = 'txnMerchantDelegate1';
            const transactionThreadReportID = 'threadMerchantDelegate1';
            const parentReportID = 'parentMerchantDelegate1';
            const policyID = '40';
            const newMerchant = 'New Merchant';

            const parentReport: Report = {
                ...createRandomReport(1, undefined),
                reportID: parentReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                ownerAccountID: RORY_ACCOUNT_ID,
            };
            const transactionThreadReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: transactionThreadReportID,
                parentReportID,
                type: CONST.REPORT.TYPE.CHAT,
            };
            const fakeTransaction: Transaction = {
                ...createRandomTransaction(3),
                transactionID,
                reportID: parentReportID,
                merchant: 'Old Merchant',
            };
            const fakePolicy: Policy = createRandomPolicy(Number(policyID));

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, fakeTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);

            editTransactionMerchantInline(
                translate,
                {
                    translate,
                    isVendorMatchingBetaEnabled: false,
                    parentReportNameValuePairs: undefined,
                    hash: undefined,
                    transactionID,
                    transaction: fakeTransaction,
                    parentReport,
                    parentReportTransactions: [],
                    parentReportAction: undefined,
                    conciergeChat: undefined,
                    transactionThreadReport,
                    policy: fakePolicy,
                    policyCategories: {},
                    policyTags: {},
                    reportPolicyTags: undefined,
                    policyRecentlyUsedCategories: [],
                    policyRecentlyUsedTags: undefined,
                    isOffline: false,
                    isSelfTourViewed: false,
                    hasCompletedGuidedSetupFlow: false,
                    distanceOriginalPolicy: undefined,
                    policyForTrackExpense: undefined,
                    delegateAccountID: DELEGATE_ACCOUNT_ID,
                    isTrackIntentUser: false,
                    personalDetailsList: undefined,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    getCurrencySymbol: getCurrencySymbolLocal,
                    transactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: fakeTransaction},
                    transactionViolations: {},
                    isASAPSubmitBetaEnabled: false,
                    introSelected: undefined,
                    currentUserAccountID: RORY_ACCOUNT_ID,
                    currentUserEmail: RORY_EMAIL,
                    rules: undefined,
                },
                newMerchant,
            );

            await waitForBatchedUpdates();

            const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`);
            const modifiedExpenseAction = Object.values(reportActions ?? {}).find((action) => isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE));
            expect(modifiedExpenseAction?.delegateAccountID).toBe(DELEGATE_ACCOUNT_ID);
        });
    });

    describe('vendor matching inactiveVendor violation retention', () => {
        it('retains inactiveVendor violation during optimistic expense update when assigned vendor is disabled in policyVendors', async () => {
            const transactionID = 'txnVendorDisabled1';
            const transactionThreadReportID = 'threadVendorDisabled1';
            const parentReportID = 'parentVendorDisabled1';
            const policyID = '50';
            const vendorID = 'v-disabled';

            const policy = createMock<Policy>({
                ...createRandomPolicy(Number(policyID), CONST.POLICY.TYPE.TEAM),
                connections: createMock<Connections>({
                    [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                        config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                        data: {vendors: [{id: vendorID, name: 'Acme Disabled', currency: 'USD', email: 'vendor@example.com'}]},
                    },
                }),
            });

            const parentReport: Report = {
                ...createRandomReport(1, undefined),
                reportID: parentReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                ownerAccountID: RORY_ACCOUNT_ID,
            };
            const transactionThreadReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: transactionThreadReportID,
                parentReportID,
                type: CONST.REPORT.TYPE.CHAT,
            };
            const fakeTransaction: Transaction = {
                ...createRandomTransaction(3),
                transactionID,
                reportID: parentReportID,
                category: '',
                reimbursable: false,
                comment: {vendor: {externalID: vendorID, wasManuallySet: false}},
            };
            const inactiveVendorViolation: TransactionViolation = {
                name: CONST.VIOLATIONS.INACTIVE_VENDOR,
                type: CONST.VIOLATION_TYPES.VIOLATION,
                showInReview: true,
            };

            const policyVendors: PolicyVendors = {
                [vendorID]: {
                    externalID: vendorID,
                    name: 'Acme Disabled',
                    enabled: false,
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, fakeTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_VENDORS}${policyID}`, policyVendors);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, [inactiveVendorViolation]);

            updateMoneyRequestDescription({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: true,
                transactionID,
                transaction: fakeTransaction,
                transactionThreadReport,
                parentReport,
                rules: undefined,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                comment: 'Updated description',
                policy,
                policyTagList: undefined,
                policyCategories: undefined,
                policyVendors,
                reportPolicyTags: undefined,
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: [inactiveVendorViolation],
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            await waitForBatchedUpdates();

            expect(await getStoredViolationNames(transactionID)).toEqual([CONST.VIOLATIONS.INACTIVE_VENDOR]);
        });

        it('clears inactiveVendor violation during optimistic expense update when assigned vendor is re-enabled in policyVendors', async () => {
            const transactionID = 'txnVendorEnabled1';
            const transactionThreadReportID = 'threadVendorEnabled1';
            const parentReportID = 'parentVendorEnabled1';
            const policyID = '51';
            const vendorID = 'v-enabled';

            const policy = createMock<Policy>({
                ...createRandomPolicy(Number(policyID), CONST.POLICY.TYPE.TEAM),
                requiresCategory: false,
                requiresTag: false,
                connections: createMock<Connections>({
                    [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                        config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                        data: {vendors: [{id: vendorID, name: 'Acme Enabled', currency: 'USD', email: 'vendor@example.com'}]},
                    },
                }),
            });

            const parentReport: Report = {
                ...createRandomReport(1, undefined),
                reportID: parentReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                ownerAccountID: RORY_ACCOUNT_ID,
            };
            const transactionThreadReport: Report = {
                ...createRandomReport(2, undefined),
                reportID: transactionThreadReportID,
                parentReportID,
                type: CONST.REPORT.TYPE.CHAT,
            };
            const fakeTransaction: Transaction = {
                ...createRandomTransaction(4),
                transactionID,
                reportID: parentReportID,
                category: '',
                reimbursable: false,
                comment: {vendor: {externalID: vendorID, wasManuallySet: false}},
            };
            const inactiveVendorViolation: TransactionViolation = {
                name: CONST.VIOLATIONS.INACTIVE_VENDOR,
                type: CONST.VIOLATION_TYPES.VIOLATION,
                showInReview: true,
            };

            const policyVendors: PolicyVendors = {
                [vendorID]: {
                    externalID: vendorID,
                    name: 'Acme Enabled',
                    enabled: true,
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, fakeTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_VENDORS}${policyID}`, policyVendors);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, [inactiveVendorViolation]);

            updateMoneyRequestDescription({
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: true,
                transactionID,
                transaction: fakeTransaction,
                transactionThreadReport,
                parentReport,
                rules: undefined,
                iouReportOwnerLogin: undefined,
                iouReportTransactions: [],
                comment: 'Updated description',
                policy,
                policyTagList: undefined,
                policyCategories: undefined,
                policyVendors,
                reportPolicyTags: undefined,
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: [inactiveVendorViolation],
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            await waitForBatchedUpdates();

            expect(await getStoredViolationNames(transactionID)).toEqual([]);
        });
    });
    describe('failed edit rollback', () => {
        const transactionID = 'rollback-transaction';
        const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}` as const;
        const ORIGINAL_DESCRIPTION = 'Original description';
        const ORIGINAL_RECEIPT_SOURCE = 'original-receipt.jpg';
        const expenseReport: Report = {
            ...createRandomReport(1, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID: '1',
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            managerID: RORY_ACCOUNT_ID,
        };
        const policy: Policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.PERSONAL), id: '1'};

        async function seedTransaction(receiptState: ValueOf<typeof CONST.IOU.RECEIPT_STATE> = CONST.IOU.RECEIPT_STATE.OPEN): Promise<Transaction> {
            const transaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: expenseReport.reportID,
                amount: -100,
                currency: CONST.CURRENCY.USD,
                modifiedAmount: '',
                comment: {comment: ORIGINAL_DESCRIPTION},
                receipt: {source: ORIGINAL_RECEIPT_SOURCE, state: receiptState},
            };
            await Onyx.set(transactionKey, transaction);
            await waitForBatchedUpdates();
            return transaction;
        }

        function editAmount(transaction: OnyxEntry<Transaction>) {
            updateMoneyRequestAmountAndCurrency({
                iouReportTransactions: [],
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                rules: undefined,
                transactionID,
                transaction,
                transactionThreadReport: expenseReport,
                parentReport: undefined,
                iouReportOwnerLogin: undefined,
                reportPolicyTags: undefined,
                amount: 20000,
                currency: CONST.CURRENCY.USD,
                taxAmount: 0,
                taxCode: '',
                taxValue: '',
                policy,
                policyTagList: {},
                policyCategories: {},
                transactions: {},
                transactionViolations: {},
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                policyRecentlyUsedCurrencies: [],
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });
        }

        function editDescription(transaction: OnyxEntry<Transaction>, comment: string) {
            updateMoneyRequestDescription({
                iouReportTransactions: [],
                parentReportNameValuePairs: undefined,
                translate: translateLocal,
                isVendorMatchingBetaEnabled: false,
                transactionID,
                transaction,
                transactionThreadReport: expenseReport,
                parentReport: undefined,
                rules: undefined,
                iouReportOwnerLogin: undefined,
                comment,
                policy,
                policyTagList: undefined,
                policyCategories: undefined,
                reportPolicyTags: undefined,
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                isASAPSubmitBetaEnabled: false,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                violations: [],
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                getCurrencySymbol: getCurrencySymbolLocal,
            });
        }

        it('reverts each failed edit to its own original value without touching the other edit', async () => {
            // Given an expense
            const transaction = await seedTransaction();

            // When the amount and then the description are edited offline, and both requests fail
            mockFetch.pause();
            editAmount(transaction);
            await waitForBatchedUpdates();
            editDescription(await getOnyxValue(transactionKey), 'New description');
            await waitForBatchedUpdates();
            mockFetch.fail();
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then each field is back to its original value
            const storedTransaction = await getOnyxValue(transactionKey);
            expect(storedTransaction?.modifiedAmount).toBe(transaction.modifiedAmount);
            expect(storedTransaction?.comment?.comment).toBe(ORIGINAL_DESCRIPTION);
            expect(storedTransaction?.errorFields?.amount).toBeTruthy();
            expect(storedTransaction?.errorFields?.comment).toBeTruthy();
        });

        it('keeps a newer description and receipt when an earlier edit fails', async () => {
            // Given an expense whose receipt was SmartScanned
            const transaction = await seedTransaction(CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE);

            // When the description and receipt change while the amount edit is pending, and only the amount edit fails
            mockFetch.mockAPICommand(WRITE_COMMANDS.UPDATE_MONEY_REQUEST_AMOUNT_AND_CURRENCY, () => ({jsonCode: 400}));
            mockFetch.pause();
            editAmount(transaction);
            await waitForBatchedUpdates();
            editDescription(await getOnyxValue(transactionKey), 'New description');
            await waitForBatchedUpdates();
            replaceReceipt({
                transaction: await getOnyxValue(transactionKey),
                file: new File([new Blob(['receipt'])], 'new-receipt.jpg', {type: 'image/jpeg'}),
                source: 'new-receipt.jpg',
                transactionPolicy: undefined,
                transactionPolicyTagList: undefined,
                transactionReport: undefined,
                isVendorMatchingBetaEnabled: false,
                delegateAccountID: undefined,
                currentUserPersonalDetails,
                transactionThreadReport: undefined,
            });
            await waitForBatchedUpdates();
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then only the amount is reverted and the new receipt doesn't get the old receipt's SmartScan state
            const storedTransaction = await getOnyxValue(transactionKey);
            expect(storedTransaction?.modifiedAmount).toBe(transaction.modifiedAmount);
            expect(storedTransaction?.comment?.comment).toBe('New description');
            expect(storedTransaction?.receipt?.source).toBe('new-receipt.jpg');
            expect(storedTransaction?.receipt?.state).not.toBe(CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE);
        });
    });

    describe('formula report title from the passed parent report RNVP', () => {
        const transactionID = 'formulaTitleTransaction';
        const transactionThreadReportID = 'formulaTitleThread';
        const parentReportID = 'formulaTitleExpenseReport';
        const policyID = 'formulaTitlePolicy';

        const titleField = {
            fieldID: CONST.REPORT_FIELD_TITLE_FIELD_ID,
            name: 'Title',
            type: CONST.REPORT_FIELD_TYPES.FORMULA,
            defaultValue: 'Trip from {report:autoreporting:start:MMM dd} to {report:autoreporting:end:MMM dd, yyyy}',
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
            ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
            id: policyID,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP,
            fieldList: {[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: titleField},
        };
        const parentReport: Report = {
            ...createRandomReport(1, undefined),
            reportID: parentReportID,
            reportName: 'Original report name',
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID,
            ownerAccountID: RORY_ACCOUNT_ID,
            total: -1000,
            currency: CONST.CURRENCY.USD,
        };
        const transactionThreadReport: Report = {
            ...createRandomReport(2, undefined),
            reportID: transactionThreadReportID,
            parentReportID,
            type: CONST.REPORT.TYPE.CHAT,
        };
        const transaction: Transaction = {
            transactionID,
            reportID: parentReportID,
            amount: -1000,
            currency: CONST.CURRENCY.USD,
            created: '2025-01-10',
            merchant: 'Old merchant',
        };
        // eslint-disable-next-line @typescript-eslint/naming-convention
        const parentReportNameValuePairs = {expensify_text_title: titleField};

        const sharedParams = {
            translate: translateLocal,
            iouReportTransactions: [],
            isVendorMatchingBetaEnabled: false,
            rules: undefined,
            transactionID,
            transaction,
            transactionThreadReport,
            parentReport,
            iouReportOwnerLogin: undefined,
            policy,
            policyCategories: {},
            reportPolicyTags: undefined,
            currentUserAccountIDParam: RORY_ACCOUNT_ID,
            currentUserEmailParam: RORY_EMAIL,
            isASAPSubmitBetaEnabled: false,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            getCurrencySymbol: getCurrencySymbolLocal,
            parentReportNameValuePairs,
        };

        beforeEach(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            await waitForBatchedUpdates();
        });

        it.each([
            {
                name: 'updateMoneyRequestDate',
                command: WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DATE,
                expectedReportName: 'Trip from Jan 15 to Jan 15, 2025',
                update: () =>
                    updateMoneyRequestDate({
                        ...sharedParams,
                        transactions: {},
                        transactionViolations: {},
                        value: '2025-01-15',
                        policyTags: {},
                        isOffline: false,
                        personalPolicyOutputCurrency: undefined,
                    }),
            },
            {
                name: 'updateMoneyRequestMerchant',
                command: WRITE_COMMANDS.UPDATE_MONEY_REQUEST_MERCHANT,
                expectedReportName: 'Trip from Jan 10 to Jan 10, 2025',
                update: () =>
                    updateMoneyRequestMerchant({
                        ...sharedParams,
                        value: 'New merchant',
                        policyTagList: {},
                        isOffline: false,
                        violations: undefined,
                    }),
            },
            {
                name: 'updateMoneyRequestDescription',
                command: WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DESCRIPTION,
                expectedReportName: parentReport.reportName,
                update: () =>
                    updateMoneyRequestDescription({
                        ...sharedParams,
                        comment: 'New description',
                        policyTagList: {},
                        violations: undefined,
                    }),
            },
            {
                name: 'updateMoneyRequestTaxAmount',
                command: WRITE_COMMANDS.UPDATE_MONEY_REQUEST_TAX_AMOUNT,
                expectedReportName: parentReport.reportName,
                update: () =>
                    updateMoneyRequestTaxAmount({
                        ...sharedParams,
                        taxAmount: 100,
                        policyTagList: {},
                    }),
            },
            {
                name: 'updateMoneyRequestTaxRate',
                command: WRITE_COMMANDS.UPDATE_MONEY_REQUEST_TAX_RATE,
                expectedReportName: parentReport.reportName,
                update: () =>
                    updateMoneyRequestTaxRate({
                        ...sharedParams,
                        taxCode: 'id_TAX_EXEMPT',
                        taxAmount: 0,
                        taxValue: '0%',
                        policyTagList: {},
                        violations: undefined,
                    }),
            },
        ])('$name updates the formula title only when formula inputs can change', ({command, expectedReportName, update}) => {
            // Given a formula title whose RNVP only the caller has, not Onyx. Date and merchant edits can change the formula's
            // inputs, so they only recalculate the title if the wrapper passes the RNVP on. Description and tax edits cannot
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

            // When the expense is edited
            update();

            // Then only edits that can affect formula inputs recalculate the title
            expect(writeSpy).toHaveBeenCalledWith(
                command,
                expect.anything(),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`,
                            value: expect.objectContaining({reportName: expectedReportName}),
                        }),
                    ]),
                }),
            );

            writeSpy.mockRestore();
        });

        describe('distance expenses', () => {
            const rate2025 = 'formulaTitleRate2025';
            const alternateRate2025 = 'formulaTitleAlternateRate2025';
            const rate2026 = 'formulaTitleRate2026';
            const mileageRate = (customUnitRateID: string, rate: number, startDate: string, endDate: string) => ({
                currency: CONST.CURRENCY.USD,
                customUnitRateID,
                enabled: true,
                name: customUnitRateID,
                rate,
                startDate,
                endDate,
            });
            const distancePolicy: Policy = {
                ...policy,
                customUnits: {
                    formulaTitleUnit: {
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                        customUnitID: 'formulaTitleUnit',
                        enabled: true,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        rates: {
                            [rate2025]: mileageRate(rate2025, 65.5, '2025-01-01', '2025-12-31'),
                            [alternateRate2025]: mileageRate(alternateRate2025, 50, '2025-01-01', '2025-12-31'),
                            [rate2026]: mileageRate(rate2026, 70, '2026-01-01', '2026-12-31'),
                        },
                    },
                },
            };
            const distanceTransaction: Transaction = {
                ...transaction,
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        quantity: 10,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        customUnitRateID: rate2025,
                    },
                },
            };
            const distanceParams = {
                ...sharedParams,
                transaction: distanceTransaction,
                policy: distancePolicy,
                personalPolicyOutputCurrency: undefined,
            };

            beforeEach(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, distancePolicy);
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, distanceTransaction);
                await waitForBatchedUpdates();
            });

            it.each([
                {
                    name: 'updateMoneyRequestDistance',
                    command: WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DISTANCE,
                    expectedReportName: 'Trip from Jan 10 to Jan 10, 2025',
                    update: () =>
                        updateMoneyRequestDistance({
                            ...distanceParams,
                            distance: 20,
                            recentWaypoints: [],
                            policyTagList: {},
                            transactionBackup: undefined,
                            violations: undefined,
                        }),
                },
                {
                    name: 'updateMoneyRequestDistanceRate',
                    command: WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DISTANCE_RATE,
                    expectedReportName: 'Trip from Jan 10 to Jan 10, 2025',
                    update: () =>
                        updateMoneyRequestDistanceRate({
                            ...distanceParams,
                            rateID: alternateRate2025,
                            policyTagList: {},
                        }),
                },
                {
                    name: 'updateMoneyRequestDate, when the new date selects a different mileage rate,',
                    command: WRITE_COMMANDS.UPDATE_MONEY_REQUEST_DISTANCE_RATE,
                    expectedReportName: 'Trip from Jun 15 to Jun 15, 2026',
                    update: () =>
                        updateMoneyRequestDate({
                            ...distanceParams,
                            transactions: {},
                            transactionViolations: {},
                            value: '2026-06-15',
                            policyTags: {},
                            isOffline: false,
                        }),
                },
            ])('$name recalculates the formula title from the passed parent report RNVP', ({command, expectedReportName, update}) => {
                // Given a distance expense on a report whose RNVP marks its title as a formula, but only the caller has the RNVP and Onyx doesn't,
                // so the title can only be recalculated if the wrapper passes the entry on
                // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Installing a test spy blocks requests; it does not execute API commands.
                const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());

                // When the distance, the rate, or a date that switches the rate is edited
                update();

                // Then the optimistic report update carries the recalculated title
                expect(writeSpy).toHaveBeenCalledWith(
                    command,
                    expect.anything(),
                    expect.objectContaining({
                        optimisticData: expect.arrayContaining([
                            expect.objectContaining({
                                key: `${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`,
                                value: expect.objectContaining({reportName: expectedReportName}),
                            }),
                        ]),
                    }),
                );

                writeSpy.mockRestore();
            });
        });
    });
});
