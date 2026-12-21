import initOnyxDerivedValues from '@libs/actions/OnyxDerived';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import isReportTopmostSplitNavigator from '@libs/Navigation/helpers/isReportTopmostSplitNavigator';
import Navigation from '@libs/Navigation/Navigation';
import type * as PolicyUtils from '@libs/PolicyUtils';
import '@libs/actions/IOU/MoneyRequest';
import type {BillingRestrictionPolicy} from '@libs/SubscriptionUtils';

import {createDraftTransactionAndNavigateToParticipantSelector} from '@userActions/IOU/StartExpenseFlows';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Policy, Report, ReportAction} from '@src/types/onyx';
import type Transaction from '@src/types/onyx/Transaction';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import Onyx from 'react-native-onyx';

import currencyList from '../../unit/currencyList.json';
import createRandomPolicy from '../../utils/collections/policies';
import createRandomReportAction from '../../utils/collections/reportActions';
import {createPolicyExpenseChat, createRandomReport, createSelfDM} from '../../utils/collections/reports';
import createRandomTransaction from '../../utils/collections/transaction';
import {withPersonalDetails} from '../../utils/PersonalDetailsTestUtils';
import {getGlobalFetchMock, getOnyxData} from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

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
    setNavigationActionToMicrotaskQueue: jest.fn((callback: () => void) => callback()),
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
const mockedIsReportTopmostSplitNavigator = jest.mocked(isReportTopmostSplitNavigator);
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
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils/members'),
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils/expensifyTeam'),
    isPaidGroupPolicy: jest.fn().mockReturnValue(true),
    isGroupPolicy: jest.fn().mockReturnValue(true),
    isPolicyOwner: jest.fn().mockImplementation((policy?: OnyxEntry<Policy>, currentUserAccountID?: number) => !!currentUserAccountID && policy?.ownerAccountID === currentUserAccountID),
}));

const RORY_EMAIL = 'rory@expensifail.com';
const RORY_ACCOUNT_ID = 3;

OnyxUpdateManager();
describe('actions/IOU', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.SESSION]: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                ...withPersonalDetails({[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}}),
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

    describe('createDraftTransactionAndNavigateToParticipantSelector', () => {
        it('should clear existing draft transactions when draftTransactionIDs is provided', async () => {
            // Given existing draft transactions
            const existingDraftTransaction1: Transaction = {...createRandomTransaction(1), transactionID: 'existing-draft-1'};
            const existingDraftTransaction2: Transaction = {...createRandomTransaction(2), transactionID: 'existing-draft-2'};

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${existingDraftTransaction1.transactionID}`, existingDraftTransaction1);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${existingDraftTransaction2.transactionID}`, existingDraftTransaction2);

            // Given a selfDM report and a transaction to categorize
            const selfDMReport = createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM);
            const transactionToCategorize: Transaction = {...createRandomTransaction(3), transactionID: 'transaction-to-categorize'};

            // Given a report action ID for the track expense
            const reportActionID = '1';

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionToCategorize.transactionID}`, transactionToCategorize);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);

            // When createDraftTransactionAndNavigateToParticipantSelector is called with draftTransactionIDs
            createDraftTransactionAndNavigateToParticipantSelector({
                reportID: selfDMReport.reportID,
                reportActions: undefined,
                actionName: CONST.IOU.ACTION.CATEGORIZE,
                reportActionID,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                draftTransactionIDs: [existingDraftTransaction1.transactionID, existingDraftTransaction2.transactionID],
                activePolicy: undefined,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                transaction: transactionToCategorize,
                currentUserAccountID: RORY_ACCOUNT_ID,
                currentUserEmail: RORY_EMAIL,
                currentUserLocalCurrency: '',
                filteredPoliciesCount: 0,
                firstPolicy: undefined,
            });
            await waitForBatchedUpdates();

            // Then the existing draft transactions should be cleared
            let updatedTransactionDrafts: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
                callback: (val) => {
                    updatedTransactionDrafts = val;
                },
            });

            // Old drafts should be cleared
            expect(updatedTransactionDrafts?.[`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${existingDraftTransaction1.transactionID}`]).toBeFalsy();
            expect(updatedTransactionDrafts?.[`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${existingDraftTransaction2.transactionID}`]).toBeFalsy();

            // New draft should be created for the transaction being categorized
            expect(updatedTransactionDrafts?.[`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionToCategorize.transactionID}`]).toBeTruthy();
        });

        it('should link the track-expense action found in the passed reportActions', async () => {
            // Given a selfDM report with a tracked transaction and its money request action
            const selfDMReport = createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM);
            const transaction: Transaction = {...createRandomTransaction(1), transactionID: 'tracked-transaction'};
            const trackedExpenseAction: ReportAction = {
                ...createRandomReportAction(101),
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {
                    IOUReportID: selfDMReport.reportID,
                    IOUTransactionID: transaction.transactionID,
                    amount: transaction.amount,
                    currency: transaction.currency,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);

            // When the draft is created with the report actions passed as a parameter
            createDraftTransactionAndNavigateToParticipantSelector({
                reportID: selfDMReport.reportID,
                reportActions: {[trackedExpenseAction.reportActionID]: trackedExpenseAction},
                actionName: CONST.IOU.ACTION.CATEGORIZE,
                reportActionID: '1',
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

            // Then the draft should be linked to the money request action found in the passed reportActions
            let drafts: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
                callback: (val) => {
                    drafts = val;
                },
            });
            const draft = drafts?.[`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction.transactionID}`];
            expect(draft?.linkedTrackedExpenseReportAction?.reportActionID).toBe(trackedExpenseAction.reportActionID);
            expect(draft?.linkedTrackedExpenseReportID).toBe(selfDMReport.reportID);
        });

        it('should read the passed reportActions rather than the report actions stored in Onyx', async () => {
            // Given a selfDM report with a tracked transaction, one matching action passed as a parameter and a different matching action stored in Onyx
            const selfDMReport = createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM);
            const transaction: Transaction = {...createRandomTransaction(1), transactionID: 'tracked-transaction'};
            const originalMessage = {
                IOUReportID: selfDMReport.reportID,
                IOUTransactionID: transaction.transactionID,
                amount: transaction.amount,
                currency: transaction.currency,
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            };
            const passedAction: ReportAction = {...createRandomReportAction(102), actionName: CONST.REPORT.ACTIONS.TYPE.IOU, originalMessage};
            const onyxOnlyAction: ReportAction = {...createRandomReportAction(103), actionName: CONST.REPORT.ACTIONS.TYPE.IOU, originalMessage};

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`, {[onyxOnlyAction.reportActionID]: onyxOnlyAction});

            // When the draft is created with only the passed action
            createDraftTransactionAndNavigateToParticipantSelector({
                reportID: selfDMReport.reportID,
                reportActions: {[passedAction.reportActionID]: passedAction},
                actionName: CONST.IOU.ACTION.CATEGORIZE,
                reportActionID: '1',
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

            // Then the draft should be linked to the passed action, proving the Onyx-stored actions are not read
            let drafts: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
                callback: (val) => {
                    drafts = val;
                },
            });
            const draft = drafts?.[`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction.transactionID}`];
            expect(draft?.linkedTrackedExpenseReportAction?.reportActionID).toBe(passedAction.reportActionID);
        });

        it('should not link any track-expense action when reportActions is undefined', async () => {
            // Given a selfDM report with a tracked transaction and no reportActions passed
            const selfDMReport = createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM);
            const transaction: Transaction = {...createRandomTransaction(1), transactionID: 'tracked-transaction'};

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);

            // When the draft is created without reportActions
            createDraftTransactionAndNavigateToParticipantSelector({
                reportID: selfDMReport.reportID,
                reportActions: undefined,
                actionName: CONST.IOU.ACTION.CATEGORIZE,
                reportActionID: '1',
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

            // Then the draft should still be created, with no linked track-expense action
            let drafts: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
                callback: (val) => {
                    drafts = val;
                },
            });
            const draft = drafts?.[`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction.transactionID}`];
            expect(draft).toBeTruthy();
            expect(draft?.linkedTrackedExpenseReportAction).toBeFalsy();
        });

        it('should create a draft transaction with correct data when categorizing', async () => {
            // Given a selfDM report and a transaction with specific data
            const selfDMReport = createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM);
            const originalTransaction: Transaction = {
                ...createRandomTransaction(1),
                transactionID: 'original-transaction',
                amount: 5000,
                currency: 'USD',
            };

            // Given a report action ID for the track expense
            const reportActionID = '1';

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransaction.transactionID}`, originalTransaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);

            // When createDraftTransactionAndNavigateToParticipantSelector is called with empty allTransactionDrafts
            createDraftTransactionAndNavigateToParticipantSelector({
                reportID: selfDMReport.reportID,
                reportActions: undefined,
                actionName: CONST.IOU.ACTION.CATEGORIZE,
                reportActionID,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                draftTransactionIDs: [],
                activePolicy: undefined,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                transaction: originalTransaction,
                currentUserAccountID: RORY_ACCOUNT_ID,
                currentUserEmail: RORY_EMAIL,
                currentUserLocalCurrency: '',
                filteredPoliciesCount: 0,
                firstPolicy: undefined,
            });
            await waitForBatchedUpdates();

            // Then a draft transaction should be created with the correct data
            let transactionDrafts: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
                callback: (val) => {
                    transactionDrafts = val;
                },
            });

            const draftTransaction = transactionDrafts?.[`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${originalTransaction.transactionID}`];
            expect(draftTransaction).toBeTruthy();
            expect(draftTransaction?.amount).toBe(originalTransaction.amount);
            expect(draftTransaction?.currency).toBe(originalTransaction.currency);
            expect(draftTransaction?.actionableWhisperReportActionID).toBe(reportActionID);
            expect(draftTransaction?.linkedTrackedExpenseReportID).toBe(selfDMReport.reportID);
        });

        it('should categorize into the only workspace that can take expenses when the active workspace cannot', async () => {
            // Given a tracked expense in the selfDM, an active workspace where the user is approve-only, and one workspace they can submit to
            const selfDMReport = createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM);
            const transaction: Transaction = {...createRandomTransaction(1), transactionID: 'tracked-transaction'};
            const approveOnlyPolicy: Policy = {...createRandomPolicy(10, CONST.POLICY.TYPE.TEAM), id: 'approve-only', role: CONST.POLICY.ROLE.APPROVE_ONLY, pendingAction: null};
            const eligiblePolicy: BillingRestrictionPolicy = {id: 'eligible', ownerAccountID: RORY_ACCOUNT_ID};
            const eligiblePolicyExpenseChat: Report = {...createPolicyExpenseChat(2), policyID: eligiblePolicy.id, ownerAccountID: RORY_ACCOUNT_ID};
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${eligiblePolicyExpenseChat.reportID}`, eligiblePolicyExpenseChat);

            // When the user categorizes the expense
            createDraftTransactionAndNavigateToParticipantSelector({
                reportID: selfDMReport.reportID,
                reportActions: undefined,
                actionName: CONST.IOU.ACTION.CATEGORIZE,
                reportActionID: '1',
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                draftTransactionIDs: [],
                activePolicy: approveOnlyPolicy,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                transaction,
                currentUserAccountID: RORY_ACCOUNT_ID,
                currentUserEmail: RORY_EMAIL,
                currentUserLocalCurrency: '',
                filteredPoliciesCount: 1,
                firstPolicy: eligiblePolicy,
            });
            await waitForBatchedUpdates();

            // Then the expense goes to the workspace the user can submit to, not the approve-only active one
            let drafts: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
                callback: (val) => {
                    drafts = val;
                },
            });
            const draft = drafts?.[`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transaction.transactionID}`];
            expect(draft?.participants?.at(0)?.policyID).toBe(eligiblePolicy.id);
        });

        it('should not create draft transaction when transaction is undefined', async () => {
            // Given a selfDM report
            const selfDMReport = createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);

            // When createDraftTransactionAndNavigateToParticipantSelector is called with undefined transaction
            createDraftTransactionAndNavigateToParticipantSelector({
                reportID: selfDMReport.reportID,
                reportActions: undefined,
                actionName: CONST.IOU.ACTION.CATEGORIZE,
                reportActionID: 'some-report-action-id',
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                draftTransactionIDs: [],
                activePolicy: undefined,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                transaction: undefined,
                currentUserAccountID: RORY_ACCOUNT_ID,
                currentUserEmail: RORY_EMAIL,
                currentUserLocalCurrency: '',
                filteredPoliciesCount: 0,
                firstPolicy: undefined,
            });
            await waitForBatchedUpdates();

            // Then no draft transaction should be created
            let transactionDrafts: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
                callback: (val) => {
                    transactionDrafts = val;
                },
            });

            expect(Object.keys(transactionDrafts ?? {}).length).toBe(0);
        });

        it('should not create draft transaction when reportID is undefined', async () => {
            // Given a transaction
            const transaction: Transaction = {...createRandomTransaction(1), transactionID: 'test-transaction'};
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);

            // When createDraftTransactionAndNavigateToParticipantSelector is called with undefined reportID
            createDraftTransactionAndNavigateToParticipantSelector({
                reportID: undefined,
                reportActions: undefined,
                actionName: CONST.IOU.ACTION.CATEGORIZE,
                reportActionID: 'some-report-action-id',
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                draftTransactionIDs: [],
                activePolicy: undefined,
                transaction,
                userBillingGracePeriodEnds: undefined,
                amountOwed: 0,
                currentUserAccountID: RORY_ACCOUNT_ID,
                currentUserEmail: RORY_EMAIL,
                currentUserLocalCurrency: '',
                filteredPoliciesCount: 0,
                firstPolicy: undefined,
            });
            await waitForBatchedUpdates();

            // Then no draft transaction should be created
            let transactionDrafts: OnyxCollection<Transaction>;
            await getOnyxData({
                key: ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
                callback: (val) => {
                    transactionDrafts = val;
                },
            });

            expect(Object.keys(transactionDrafts ?? {}).length).toBe(0);
        });

        describe('submitting a tracked expense to an employer', () => {
            const POLICY_ID = 'policy-with-access';
            // A unix timestamp well in the past, so the owner's billing grace period has already elapsed.
            const EXPIRED_GRACE_PERIOD_END = 1600000000;
            // The workspace as the callers' policy selectors hand it to the billing gate: only the fields the gate reads.
            const ACCESSIBLE_POLICY: BillingRestrictionPolicy = {id: POLICY_ID, ownerAccountID: RORY_ACCOUNT_ID};
            const WORKSPACE_CREATION_PARAMS = {
                conciergeChat: undefined,
                isSelfTourViewed: false,
                onboardingPurposeSelected: undefined,
                hasActiveAdminPolicies: false,
                delegateAccountID: undefined,
                hasOwnedPaidPolicy: false,
            };

            async function setUpSelfDMTrackedExpense() {
                const selfDMReport = createSelfDM(1, RORY_ACCOUNT_ID);
                const policyExpenseChat: Report = {
                    ...createPolicyExpenseChat(2),
                    ownerAccountID: RORY_ACCOUNT_ID,
                    policyID: POLICY_ID,
                };
                const trackedExpense: Transaction = {
                    ...createRandomTransaction(1),
                    transactionID: 'tracked-expense',
                    reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                };

                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${policyExpenseChat.reportID}`, policyExpenseChat);
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${trackedExpense.transactionID}`, trackedExpense);
                await waitForBatchedUpdates();

                return {selfDMReport, policyExpenseChat, trackedExpense};
            }

            /** Builds a workspace the current user owns, which makes `shouldRestrictUserBillableActions` fire once an amount is owed past the grace period. */
            async function setUpRestrictedPolicy() {
                const policy: Policy = {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    id: POLICY_ID,
                    ownerAccountID: RORY_ACCOUNT_ID,
                    owner: RORY_EMAIL,
                };
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
                await waitForBatchedUpdates();
                return policy;
            }

            function getConfirmationRouteBackTo() {
                const confirmationRoute = jest
                    .mocked(Navigation.navigate)
                    .mock.calls.map(([route]) => String(route))
                    .find((route) => route.includes('confirmation'));
                return new URLSearchParams(confirmationRoute?.split('?').at(1)).get('backTo');
            }

            async function getDraftTransaction(transactionID: string) {
                let transactionDrafts: OnyxCollection<Transaction>;
                await getOnyxData({
                    key: ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
                    callback: (val) => {
                        transactionDrafts = val;
                    },
                });
                return transactionDrafts?.[`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`];
            }

            it('should bind the draft transaction to the destination chat when exactly one workspace is accessible', async () => {
                // Given a tracked self DM expense and a single workspace the user can submit to
                const {selfDMReport, policyExpenseChat, trackedExpense} = await setUpSelfDMTrackedExpense();

                // When the expense is submitted to the employer, skipping the destination picker
                createDraftTransactionAndNavigateToParticipantSelector({
                    reportID: selfDMReport.reportID,
                    reportActions: undefined,
                    actionName: CONST.IOU.ACTION.SUBMIT,
                    reportActionID: '1',
                    introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                    draftTransactionIDs: [],
                    activePolicy: undefined,
                    userBillingGracePeriodEnds: undefined,
                    amountOwed: 0,
                    transaction: trackedExpense,
                    currentUserAccountID: RORY_ACCOUNT_ID,
                    currentUserEmail: RORY_EMAIL,
                    currentUserLocalCurrency: '',
                    submitDestination: CONST.IOU.SUBMIT_DESTINATION.EMPLOYER,
                    filteredPoliciesCount: 1,
                    firstPolicy: ACCESSIBLE_POLICY,
                });
                await waitForBatchedUpdates();

                // Then the draft is no longer unreported, so the confirmation page resolves the destination workspace
                const draftTransaction = await getDraftTransaction(trackedExpense.transactionID);
                expect(draftTransaction?.reportID).toBe(policyExpenseChat.reportID);
                expect(draftTransaction?.participants?.at(0)?.reportID).toBe(policyExpenseChat.reportID);

                // And the user lands on the confirmation page for that workspace
                expect(Navigation.navigate).toHaveBeenCalledWith(
                    ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.SUBMIT, CONST.IOU.TYPE.SUBMIT, trackedExpense.transactionID, policyExpenseChat.reportID),
                );
            });

            it('should show the restricted action screen when the only accessible workspace has an expired required payment', async () => {
                // Given a tracked self DM expense and a single workspace the user owns that is past its billing grace period
                const {selfDMReport, trackedExpense} = await setUpSelfDMTrackedExpense();
                const restrictedPolicy = await setUpRestrictedPolicy();

                // When the expense is submitted to the employer, which would otherwise skip the destination picker
                createDraftTransactionAndNavigateToParticipantSelector({
                    reportID: selfDMReport.reportID,
                    reportActions: undefined,
                    actionName: CONST.IOU.ACTION.SUBMIT,
                    reportActionID: '1',
                    introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                    draftTransactionIDs: [],
                    activePolicy: undefined,
                    userBillingGracePeriodEnds: undefined,
                    ownerBillingGracePeriodEnd: EXPIRED_GRACE_PERIOD_END,
                    amountOwed: 1000,
                    transaction: trackedExpense,
                    currentUserAccountID: RORY_ACCOUNT_ID,
                    currentUserEmail: RORY_EMAIL,
                    currentUserLocalCurrency: '',
                    submitDestination: CONST.IOU.SUBMIT_DESTINATION.EMPLOYER,
                    filteredPoliciesCount: 1,
                    firstPolicy: restrictedPolicy,
                });
                await waitForBatchedUpdates();

                // Then the user lands on the restricted action screen instead of the confirmation page
                expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(POLICY_ID));
                expect(Navigation.navigate).not.toHaveBeenCalledWith(expect.stringContaining('confirmation'));

                // And the draft is left unbound, so nothing can be submitted to the restricted workspace
                const draftTransaction = await getDraftTransaction(trackedExpense.transactionID);
                expect(draftTransaction?.reportID).toBe(CONST.REPORT.UNREPORTED_REPORT_ID);
            });

            it('should show the restricted action screen when the preferred workspace has an expired required payment', async () => {
                // Given a tracked self DM expense and a preferred workspace the user owns that is past its billing grace period
                const {selfDMReport, trackedExpense} = await setUpSelfDMTrackedExpense();
                const restrictedPolicy = await setUpRestrictedPolicy();

                // When the expense is submitted, which would otherwise skip the participant picker for the preferred workspace
                createDraftTransactionAndNavigateToParticipantSelector({
                    reportID: selfDMReport.reportID,
                    reportActions: undefined,
                    actionName: CONST.IOU.ACTION.SUBMIT,
                    reportActionID: '1',
                    introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                    draftTransactionIDs: [],
                    activePolicy: undefined,
                    userBillingGracePeriodEnds: undefined,
                    ownerBillingGracePeriodEnd: EXPIRED_GRACE_PERIOD_END,
                    amountOwed: 1000,
                    restrictedPreferredPolicy: restrictedPolicy,
                    transaction: trackedExpense,
                    currentUserAccountID: RORY_ACCOUNT_ID,
                    currentUserEmail: RORY_EMAIL,
                    currentUserLocalCurrency: '',
                    filteredPoliciesCount: 1,
                    // Left unset so only the preferred-policy gate can drive the assertions below: the default
                    // `submitDestination` is FRIEND, so the EMPLOYER branch that reads `firstPolicy` never runs.
                    firstPolicy: undefined,
                });
                await waitForBatchedUpdates();

                // Then the user lands on the restricted action screen instead of the confirmation page
                expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(POLICY_ID));
                expect(Navigation.navigate).not.toHaveBeenCalledWith(expect.stringContaining('confirmation'));
            });

            it('should submit straight to the preferred workspace when it is not billing-restricted', async () => {
                // Given a tracked self DM expense and a preferred workspace with nothing owed
                const {selfDMReport, policyExpenseChat, trackedExpense} = await setUpSelfDMTrackedExpense();

                // When the expense is submitted, taking the preferred-workspace fast path past the gate
                createDraftTransactionAndNavigateToParticipantSelector({
                    reportID: selfDMReport.reportID,
                    reportActions: undefined,
                    actionName: CONST.IOU.ACTION.SUBMIT,
                    reportActionID: '1',
                    introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                    draftTransactionIDs: [],
                    activePolicy: undefined,
                    userBillingGracePeriodEnds: undefined,
                    amountOwed: 0,
                    restrictedPreferredPolicy: ACCESSIBLE_POLICY,
                    transaction: trackedExpense,
                    currentUserAccountID: RORY_ACCOUNT_ID,
                    currentUserEmail: RORY_EMAIL,
                    currentUserLocalCurrency: '',
                    filteredPoliciesCount: 1,
                    firstPolicy: undefined,
                });
                await waitForBatchedUpdates();

                // Then the gate lets the flow through
                expect(Navigation.navigate).not.toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(POLICY_ID));

                // And the draft is rebound to the preferred workspace's chat, so the confirmation page resolves it
                const draftTransaction = await getDraftTransaction(trackedExpense.transactionID);
                expect(draftTransaction?.reportID).toBe(policyExpenseChat.reportID);
                expect(draftTransaction?.participants?.at(0)?.reportID).toBe(policyExpenseChat.reportID);

                // And the user lands on the confirmation page for that workspace
                expect(Navigation.navigate).toHaveBeenCalledWith(
                    ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.SUBMIT, CONST.IOU.TYPE.SUBMIT, trackedExpense.transactionID, policyExpenseChat.reportID),
                );
            });

            it('should send the user back to the report they are viewing when a workspace is created', async () => {
                // Given a tracked self DM expense the user drilled into, so the expense thread is the visible report
                const {selfDMReport, trackedExpense} = await setUpSelfDMTrackedExpense();
                mockedIsReportTopmostSplitNavigator.mockReturnValue(true);

                // When the expense is submitted to the employer and there is no workspace to submit to
                createDraftTransactionAndNavigateToParticipantSelector({
                    reportID: selfDMReport.reportID,
                    reportActions: undefined,
                    actionName: CONST.IOU.ACTION.SUBMIT,
                    reportActionID: '1',
                    introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                    draftTransactionIDs: [],
                    activePolicy: undefined,
                    userBillingGracePeriodEnds: undefined,
                    amountOwed: 0,
                    transaction: trackedExpense,
                    currentUserAccountID: RORY_ACCOUNT_ID,
                    currentUserEmail: RORY_EMAIL,
                    currentUserLocalCurrency: '',
                    submitDestination: CONST.IOU.SUBMIT_DESTINATION.EMPLOYER,
                    defaultWorkspaceName: "Rory's Workspace",
                    filteredPoliciesCount: 0,
                    firstPolicy: undefined,
                    workspaceCreationParams: WORKSPACE_CREATION_PARAMS,
                });
                await waitForBatchedUpdates();

                // Then back from the confirmation page returns to the visible report, not the self DM the expense lives on
                expect(getConfirmationRouteBackTo()).toBe(ROUTES.REPORT_WITH_ID.getRoute(topMostReportID));
            });

            it('should fall back to the expense report when no report is visible behind the confirmation page', async () => {
                // Given the flow is started from somewhere other than a report, e.g. the Search tab
                const {selfDMReport, trackedExpense} = await setUpSelfDMTrackedExpense();
                mockedIsReportTopmostSplitNavigator.mockReturnValue(false);

                // When the expense is submitted to the employer and there is no workspace to submit to
                createDraftTransactionAndNavigateToParticipantSelector({
                    reportID: selfDMReport.reportID,
                    reportActions: undefined,
                    actionName: CONST.IOU.ACTION.SUBMIT,
                    reportActionID: '1',
                    introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                    draftTransactionIDs: [],
                    activePolicy: undefined,
                    userBillingGracePeriodEnds: undefined,
                    amountOwed: 0,
                    transaction: trackedExpense,
                    currentUserAccountID: RORY_ACCOUNT_ID,
                    currentUserEmail: RORY_EMAIL,
                    currentUserLocalCurrency: '',
                    submitDestination: CONST.IOU.SUBMIT_DESTINATION.EMPLOYER,
                    defaultWorkspaceName: "Rory's Workspace",
                    filteredPoliciesCount: 0,
                    firstPolicy: undefined,
                    workspaceCreationParams: WORKSPACE_CREATION_PARAMS,
                });
                await waitForBatchedUpdates();

                // Then back returns to the report the expense lives on
                expect(getConfirmationRouteBackTo()).toBe(ROUTES.REPORT_WITH_ID.getRoute(selfDMReport.reportID));

                const draft = await getDraftTransaction(trackedExpense.transactionID);
                const participant = draft?.participants?.at(0);
                await getOnyxData({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${participant?.policyID}`,
                    callback: (policy) => {
                        expect(policy?.type).toBe(CONST.POLICY.TYPE.SUBMIT);
                        expect(policy?.name).toBe("Rory's Workspace");
                    },
                });
                await getOnyxData({key: ONYXKEYS.COLLECTION.POLICY_DRAFTS, callback: (policies) => expect(policies).toEqual({})});
                await getOnyxData({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${participant?.reportID}`,
                    callback: (report) => expect(report).toMatchObject({policyID: participant?.policyID}),
                });
                expect(draft?.reportID).toBe(participant?.reportID);
                expect(Navigation.navigate).toHaveBeenCalledWith(
                    ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(
                        CONST.IOU.ACTION.SUBMIT,
                        CONST.IOU.TYPE.SUBMIT,
                        trackedExpense.transactionID,
                        participant?.reportID,
                        undefined,
                        true,
                        ROUTES.REPORT_WITH_ID.getRoute(selfDMReport.reportID),
                    ),
                );
            });

            it('should create only one workspace when employer is pressed twice before confirmation opens', async () => {
                // Given two presses from a render that has not seen the new workspace yet
                const {selfDMReport, trackedExpense} = await setUpSelfDMTrackedExpense();
                jest.mocked(Navigation.setNavigationActionToMicrotaskQueue).mockImplementationOnce(
                    jest.requireActual<{default: typeof Navigation.setNavigationActionToMicrotaskQueue}>('@libs/Navigation/helpers/setNavigationActionToMicrotaskQueue').default,
                );
                const params: Parameters<typeof createDraftTransactionAndNavigateToParticipantSelector>[0] = {
                    reportID: selfDMReport.reportID,
                    reportActions: undefined,
                    actionName: CONST.IOU.ACTION.SUBMIT,
                    reportActionID: '1',
                    introSelected: undefined,
                    draftTransactionIDs: [],
                    activePolicy: undefined,
                    userBillingGracePeriodEnds: undefined,
                    amountOwed: 0,
                    transaction: trackedExpense,
                    currentUserAccountID: RORY_ACCOUNT_ID,
                    currentUserEmail: RORY_EMAIL,
                    currentUserLocalCurrency: CONST.CURRENCY.USD,
                    submitDestination: CONST.IOU.SUBMIT_DESTINATION.EMPLOYER,
                    filteredPoliciesCount: 0,
                    firstPolicy: undefined,
                    workspaceCreationParams: WORKSPACE_CREATION_PARAMS,
                };

                // When the user presses twice before the queued navigation runs
                createDraftTransactionAndNavigateToParticipantSelector(params);
                createDraftTransactionAndNavigateToParticipantSelector(params);
                await waitForBatchedUpdates();

                // Then only one real workspace exists and the destination remains bound
                await getOnyxData({
                    key: ONYXKEYS.COLLECTION.POLICY,
                    callback: (policies) => expect(Object.values(policies ?? {}).filter((policy) => policy?.type === CONST.POLICY.TYPE.SUBMIT)).toHaveLength(1),
                });
                expect((await getDraftTransaction(trackedExpense.transactionID))?.participants).toHaveLength(1);
                expect(Navigation.navigate).toHaveBeenCalledTimes(1);
            });

            it('should defer navigating to the confirmation page until the real workspace is merged in as the recipient', async () => {
                // Given the real navigation deferral rather than the synchronous mock used by the other tests
                const {selfDMReport, trackedExpense} = await setUpSelfDMTrackedExpense();
                mockedIsReportTopmostSplitNavigator.mockReturnValue(false);
                jest.mocked(Navigation.setNavigationActionToMicrotaskQueue).mockImplementationOnce(
                    jest.requireActual<{default: typeof Navigation.setNavigationActionToMicrotaskQueue}>('@libs/Navigation/helpers/setNavigationActionToMicrotaskQueue').default,
                );

                // When the expense is submitted to the employer and there is no workspace to submit to
                createDraftTransactionAndNavigateToParticipantSelector({
                    reportID: selfDMReport.reportID,
                    reportActions: undefined,
                    actionName: CONST.IOU.ACTION.SUBMIT,
                    reportActionID: '1',
                    introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                    draftTransactionIDs: [],
                    activePolicy: undefined,
                    userBillingGracePeriodEnds: undefined,
                    amountOwed: 0,
                    transaction: trackedExpense,
                    currentUserAccountID: RORY_ACCOUNT_ID,
                    currentUserEmail: RORY_EMAIL,
                    currentUserLocalCurrency: '',
                    submitDestination: CONST.IOU.SUBMIT_DESTINATION.EMPLOYER,
                    defaultWorkspaceName: "Rory's Workspace",
                    filteredPoliciesCount: 0,
                    firstPolicy: undefined,
                    workspaceCreationParams: WORKSPACE_CREATION_PARAMS,
                });

                // Then navigation does not happen synchronously, because the participants merge has not landed yet and the
                // confirmation page would render without a recipient and auto-open the Choose recipient picker
                expect(Navigation.navigate).not.toHaveBeenCalled();

                // And it happens once the merge has been applied
                await waitForBatchedUpdates();
                expect(getConfirmationRouteBackTo()).toBe(ROUTES.REPORT_WITH_ID.getRoute(selfDMReport.reportID));
            });

            it('should show the restricted creation modal instead of creating a workspace when the domain group restricts workspace creation', async () => {
                // Given a tracked self DM expense for a member whose domain group restricts workspace creation
                const {selfDMReport, trackedExpense} = await setUpSelfDMTrackedExpense();
                const showRestrictedPolicyCreationModal = jest.fn();

                // When the expense is submitted to the employer and there is no workspace to submit to
                createDraftTransactionAndNavigateToParticipantSelector({
                    reportID: selfDMReport.reportID,
                    reportActions: undefined,
                    actionName: CONST.IOU.ACTION.SUBMIT,
                    reportActionID: '1',
                    introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                    draftTransactionIDs: [],
                    activePolicy: undefined,
                    userBillingGracePeriodEnds: undefined,
                    amountOwed: 0,
                    isRestrictedPolicyCreation: true,
                    showRestrictedPolicyCreationModal,
                    transaction: trackedExpense,
                    currentUserAccountID: RORY_ACCOUNT_ID,
                    currentUserEmail: RORY_EMAIL,
                    currentUserLocalCurrency: '',
                    submitDestination: CONST.IOU.SUBMIT_DESTINATION.EMPLOYER,
                    defaultWorkspaceName: "Rory's Workspace",
                    filteredPoliciesCount: 0,
                    firstPolicy: undefined,
                });
                await waitForBatchedUpdates();

                // Then the modal explains why, and the user stays put because the server would reject the new workspace
                expect(showRestrictedPolicyCreationModal).toHaveBeenCalledTimes(1);
                expect(Navigation.navigate).not.toHaveBeenCalled();
            });

            it('should leave the draft transaction unreported when the destination picker is shown', async () => {
                // Given a tracked self DM expense and more than one workspace the user can submit to
                const {selfDMReport, trackedExpense} = await setUpSelfDMTrackedExpense();

                // When the expense is submitted to the employer
                createDraftTransactionAndNavigateToParticipantSelector({
                    reportID: selfDMReport.reportID,
                    reportActions: undefined,
                    actionName: CONST.IOU.ACTION.SUBMIT,
                    reportActionID: '1',
                    introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                    draftTransactionIDs: [],
                    activePolicy: undefined,
                    userBillingGracePeriodEnds: undefined,
                    amountOwed: 0,
                    transaction: trackedExpense,
                    currentUserAccountID: RORY_ACCOUNT_ID,
                    currentUserEmail: RORY_EMAIL,
                    currentUserLocalCurrency: '',
                    submitDestination: CONST.IOU.SUBMIT_DESTINATION.EMPLOYER,
                    filteredPoliciesCount: 2,
                    firstPolicy: ACCESSIBLE_POLICY,
                });
                await waitForBatchedUpdates();

                // Then the picker owns the binding, so the draft keeps the unreported ID it inherited
                const draftTransaction = await getDraftTransaction(trackedExpense.transactionID);
                expect(draftTransaction?.reportID).toBe(CONST.REPORT.UNREPORTED_REPORT_ID);
                expect(Navigation.navigate).toHaveBeenCalledWith(
                    createDynamicRoute(
                        DYNAMIC_ROUTES.MONEY_REQUEST_STEP_PARTICIPANTS.getRoute({
                            action: CONST.IOU.ACTION.SUBMIT,
                            iouType: CONST.IOU.TYPE.SUBMIT,
                            transactionID: trackedExpense.transactionID,
                            reportID: selfDMReport.reportID,
                            isWorkspacesOnly: true,
                        }),
                        ROUTES.REPORT_WITH_ID.getRoute(selfDMReport.reportID),
                    ),
                );
            });
        });
    });
});
