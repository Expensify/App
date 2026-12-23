import {act, render} from '@testing-library/react-native';

import type {SearchQueryJSON, SelectedTransactions} from '@components/Search/types';

import type {SuggestMergeReportsParams} from '@hooks/useMergeReportsSuggestion';

import {createNewReport} from '@libs/actions/Report';
import {changeTransactionsReport} from '@libs/actions/Transaction';
import Navigation from '@libs/Navigation/Navigation';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import type IOURequestEditReportCommon from '@pages/iou/request/step/IOURequestEditReportCommon';
import SearchTransactionsChangeReport from '@pages/Search/SearchTransactionsChangeReport';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Card, CardList, Policy, PolicyCategories, PolicyTagLists, Report, Rule, Transaction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomTransaction from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';

const CURRENT_USER_ACCOUNT_ID = 1;
const CARDHOLDER_ACCOUNT_ID = 20;
const SECOND_CARDHOLDER_ACCOUNT_ID = 30;
const FEED_CARD_ID = 301;
const SECOND_FEED_CARD_ID = 302;
const OWN_CARD_ID = 401;
const UNKNOWN_CARD_ID = 999;

const POLICY_ID = 'policy1';
const PERSONAL_POLICY_ID = 'personalPolicy1';
const OTHER_OWNER_ACCOUNT_ID = 50;

let mockSelectedTransactions: SelectedTransactions = {};
let mockOnyxValues: Record<string, unknown> = {};
let mockPersonalAndWorkspaceCards: CardList = {};
let mockNonPersonalAndWorkspaceCards: CardList | undefined;
let mockPolicyForMovingExpensesID: string | undefined;
let mockShouldSelectPolicy = false;
let mockIsOffline = false;
let mockAreAllMatchingItemsSelected = false;
let mockQueryJSON: SearchQueryJSON | undefined;
const mockShowOfflineModal = jest.fn();
let mockOnCreateReport: ((shouldDismissEmptyReportsConfirmation?: boolean) => void | Promise<void>) | undefined;
const mockHandleCreateReport = jest.fn();
type EditReportCommonProps = React.ComponentProps<typeof IOURequestEditReportCommon>;
const mockEditReportCommon = jest.fn<null, [EditReportCommonProps]>(() => null);
const mockSuggestMergeReports = jest.fn<Promise<boolean>, [SuggestMergeReportsParams]>();
const mockShowMoveReportUnavailableModal = jest.fn();

jest.mock('@expensify/react-native-hybrid-app', () => ({
    __esModule: true,
    default: {isHybridApp: () => false},
}));

jest.mock('@pages/iou/request/step/IOURequestEditReportCommon', () => ({
    __esModule: true,
    default: (props: EditReportCommonProps) => mockEditReportCommon(props),
}));
jest.mock('@components/Search/SearchContext', () => ({
    useSearchSelectionContext: () => ({selectedTransactions: mockSelectedTransactions, areAllMatchingItemsSelected: mockAreAllMatchingItemsSelected, excludedTransactions: {}}),
    useSearchSelectionActions: () => ({clearSelectedTransactions: jest.fn()}),
    useSearchResultsContext: () => ({currentSearchResults: undefined}),
    useSearchQueryContext: () => ({currentSearchQueryJSON: mockQueryJSON}),
}));
jest.mock('@components/OnyxListItemProvider', () => ({
    usePersonalDetails: () => ({}),
    useSession: () => ({accountID: 1, email: 'user@test.com'}),
}));
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: string, options?: {selector?: (value: unknown) => unknown}) => [options?.selector ? options.selector(mockOnyxValues[key]) : mockOnyxValues[key]],
}));
jest.mock('@libs/actions/Report', () => ({
    createNewReport: jest.fn(() => ({reportID: 'newReport1'})),
}));
jest.mock('@libs/actions/Transaction', () => ({
    autoReportTransactions: jest.fn(),
    changeTransactionsReport: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
}));
jest.mock('@libs/Navigation/helpers/setNavigationActionToMicrotaskQueue', () => ({
    __esModule: true,
    default: (callback: () => void) => callback(),
}));
jest.mock('@hooks/useNonPersonalAndWorkspaceCardList', () => ({__esModule: true, default: () => mockNonPersonalAndWorkspaceCards}));
jest.mock('@hooks/usePersonalAndWorkspaceCardList', () => ({__esModule: true, default: () => mockPersonalAndWorkspaceCards}));
jest.mock('@hooks/useAlertModals', () => ({
    __esModule: true,
    default: () => ({showOfflineModal: mockShowOfflineModal, showMoveReportUnavailableModal: mockShowMoveReportUnavailableModal}),
}));
jest.mock('@hooks/useConditionalCreateEmptyReportConfirmation', () => ({
    __esModule: true,
    default: ({onCreateReport}: {onCreateReport: (shouldDismissEmptyReportsConfirmation?: boolean) => void | Promise<void>}) => {
        mockOnCreateReport = onCreateReport;
        return {handleCreateReport: mockHandleCreateReport};
    },
}));
jest.mock('@hooks/useCurrencyList', () => ({useCurrencyListActions: () => ({getCurrencyDecimals: () => 2, getCurrencySymbol: () => '$'})}));
jest.mock('@hooks/useDelegateAccountID', () => ({__esModule: true, default: () => undefined}));
jest.mock('@hooks/useHasPerDiemTransactions', () => ({__esModule: true, default: () => false}));
jest.mock('@hooks/useHydrateReportsFromSnapshot', () => ({__esModule: true, default: () => undefined}));
jest.mock('@hooks/useLoadSearchCardData', () => ({__esModule: true, default: () => ({areCardsLoaded: true})}));
jest.mock('@hooks/useMergeReportsSuggestion', () => ({__esModule: true, default: () => ({suggestMergeReports: mockSuggestMergeReports})}));
jest.mock('@hooks/useNetwork', () => ({__esModule: true, default: () => ({isOffline: mockIsOffline})}));
jest.mock('@hooks/usePermissions', () => ({__esModule: true, default: () => ({isBetaEnabled: () => false, isBetaEnabledOrUnknown: () => false})}));
jest.mock('@hooks/usePersonalPolicy', () => ({__esModule: true, default: () => undefined}));
jest.mock('@hooks/usePolicyForMovingExpenses', () => ({
    __esModule: true,
    default: () => ({policyForMovingExpensesID: mockPolicyForMovingExpensesID, shouldSelectPolicy: mockShouldSelectPolicy, shouldNavigateToUpgradePath: false}),
}));

function makeUnreportedCardExpense(transactionID: string, cardID: number): SelectedTransactions[string] {
    const transaction: Transaction = {...createRandomTransaction(1), transactionID, reportID: CONST.REPORT.UNREPORTED_REPORT_ID, cardID, managedCard: true};
    return createMock<SelectedTransactions[string]>({isSelected: true, reportID: CONST.REPORT.UNREPORTED_REPORT_ID, policyID: undefined, transaction});
}

function renderAndGetEditReportProps() {
    render(<SearchTransactionsChangeReport />);
    const props = mockEditReportCommon.mock.calls.at(-1)?.at(0);
    if (!props) {
        throw new Error('IOURequestEditReportCommon was not rendered');
    }
    return props;
}

function makeReportedExpense(transactionID: string, reportID: string): SelectedTransactions[string] {
    const transaction: Transaction = {...createRandomTransaction(1), transactionID, reportID};
    return createMock<SelectedTransactions[string]>({isSelected: true, reportID, policyID: POLICY_ID, transaction});
}

const POLICY_CATEGORIES: PolicyCategories = {Travel: createMock<PolicyCategories[string]>({name: 'Travel', enabled: true})};
const POLICY_TAGS: PolicyTagLists = {Department: createMock<PolicyTagLists[string]>({name: 'Department', orderWeight: 0, required: false, tags: {}})};
const PERSONAL_POLICY_TAGS: PolicyTagLists = {Project: createMock<PolicyTagLists[string]>({name: 'Project', orderWeight: 0, required: false, tags: {}})};
const RULES = {[`${ONYXKEYS.COLLECTION.RULE}1` as const]: createMock<Rule>({scope: CONST.RULES.SCOPE.POLICY, scopeID: POLICY_ID})};
const TRACK_INTRO_SELECTED = {choice: CONST.ONBOARDING_CHOICES.TRACK_PERSONAL};
const PAST_GRACE_PERIOD_END = Math.floor(new Date('2020-01-01').getTime() / 1000);

describe('SearchTransactionsChangeReport', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockOnyxValues = {};
        mockPersonalAndWorkspaceCards = {};
        mockNonPersonalAndWorkspaceCards = undefined;
        mockSelectedTransactions = {};
        mockSuggestMergeReports.mockReset().mockResolvedValue(false);
        mockPolicyForMovingExpensesID = undefined;
        mockShouldSelectPolicy = false;
        mockIsOffline = false;
        mockAreAllMatchingItemsSelected = false;
        mockQueryJSON = undefined;
        mockOnCreateReport = undefined;
        await Onyx.clear();
    });

    it("targets another cardholder's reports when moving their unreported card expenses", () => {
        // Given an admin moving two unreported expenses from a card on a feed they manage, owned by someone else
        const nonPersonalAndWorkspaceCards: CardList = {[FEED_CARD_ID]: createMock<Card>({cardID: FEED_CARD_ID, accountID: CARDHOLDER_ACCOUNT_ID})};
        mockNonPersonalAndWorkspaceCards = nonPersonalAndWorkspaceCards;
        mockSelectedTransactions = {tx1: makeUnreportedCardExpense('tx1', FEED_CARD_ID), tx2: makeUnreportedCardExpense('tx2', FEED_CARD_ID)};

        // When the Move screen opens
        const props = renderAndGetEditReportProps();

        // Then it lists and creates reports for the cardholder, not the current user, and sees a single submitter
        expect(props.targetOwnerAccountID).toBe(CARDHOLDER_ACCOUNT_ID);
        expect(props.targetOwnerAccountID).not.toBe(CURRENT_USER_ACCOUNT_ID);
        expect(props.hasMultipleSubmitters).toBe(false);
    });

    it('detects multiple submitters when the unreported card expenses belong to different cardholders', () => {
        // Given unreported expenses from two different cardholders' cards
        const nonPersonalAndWorkspaceCards: CardList = {
            [FEED_CARD_ID]: createMock<Card>({cardID: FEED_CARD_ID, accountID: CARDHOLDER_ACCOUNT_ID}),
            [SECOND_FEED_CARD_ID]: createMock<Card>({cardID: SECOND_FEED_CARD_ID, accountID: SECOND_CARDHOLDER_ACCOUNT_ID}),
        };
        mockNonPersonalAndWorkspaceCards = nonPersonalAndWorkspaceCards;
        mockSelectedTransactions = {tx1: makeUnreportedCardExpense('tx1', FEED_CARD_ID), tx2: makeUnreportedCardExpense('tx2', SECOND_FEED_CARD_ID)};

        // When the Move screen opens
        const props = renderAndGetEditReportProps();

        // Then it knows the selection spans submitters, so Auto report can be offered
        expect(props.hasMultipleSubmitters).toBe(true);
        expect(props.areAllManagedCardsResolvable).toBe(true);
    });

    it("resolves the owner from the user's own card list", () => {
        // Given two unreported expenses on the user's own card
        const cards = {[OWN_CARD_ID]: createMock<Card>({cardID: OWN_CARD_ID, accountID: CURRENT_USER_ACCOUNT_ID})};
        mockOnyxValues = {[ONYXKEYS.CARD_LIST]: cards};
        mockPersonalAndWorkspaceCards = cards;
        mockSelectedTransactions = {tx1: makeUnreportedCardExpense('tx1', OWN_CARD_ID), tx2: makeUnreportedCardExpense('tx2', OWN_CARD_ID)};

        // When the Move screen opens
        const props = renderAndGetEditReportProps();

        // Then the user is the target owner and there is a single submitter
        expect(props.targetOwnerAccountID).toBe(CURRENT_USER_ACCOUNT_ID);
        expect(props.hasMultipleSubmitters).toBe(false);
    });

    it.each(['existing', 'new', 'remove'] as const)('passes workspace-feed-only cards through the %s report move', async (destination) => {
        // Given the workspace card is absent from CARD_LIST but available to Search
        const cards = {[FEED_CARD_ID]: createMock<Card>({cardID: FEED_CARD_ID, accountID: CARDHOLDER_ACCOUNT_ID})};
        mockOnyxValues[ONYXKEYS.CARD_LIST] = {};
        mockPersonalAndWorkspaceCards = cards;
        mockOnyxValues[ONYXKEYS.COLLECTION.REPORT] = {
            [`${ONYXKEYS.COLLECTION.REPORT}report2`]: createMock<Report>({reportID: 'report2', policyID: POLICY_ID}),
        };
        mockSelectedTransactions = {
            tx1: createMock<SelectedTransactions[string]>({
                ...makeReportedExpense('tx1', 'report1'),
                transaction: {...createRandomTransaction(1), transactionID: 'tx1', reportID: 'report1', cardID: FEED_CARD_ID},
            }),
        };
        const props = renderAndGetEditReportProps();

        // When any Spend move path builds its action arguments
        await act(async () => {
            if (destination === 'existing') {
                await props.selectReport({value: 'report2', keyForList: 'report2', policyID: POLICY_ID});
            } else if (destination === 'new') {
                await mockOnCreateReport?.(false);
            } else {
                await props.removeFromReport?.();
            }
        });

        // Then ownership uses only the user's cards, while Search receives the workspace cardholder separately.
        expect(changeTransactionsReport).toHaveBeenCalledWith(expect.objectContaining({cardList: {}, searchCardList: cards}));
    });

    it('leaves the owner unresolved when the card cannot be found', () => {
        // Given unreported expenses on a card the user cannot see
        mockSelectedTransactions = {tx1: makeUnreportedCardExpense('tx1', UNKNOWN_CARD_ID), tx2: makeUnreportedCardExpense('tx2', UNKNOWN_CARD_ID)};

        // When the Move screen opens
        const props = renderAndGetEditReportProps();

        // Then no owner is guessed and the selection is not treated as mixed
        expect(props.targetOwnerAccountID).toBeUndefined();
        expect(props.hasMultipleSubmitters).toBe(false);
    });

    it('checks an explicit full single-report move for a merge suggestion', async () => {
        // Given every expense from one report is explicitly selected
        const sourceReport = createMock<Report>({reportID: 'source', transactionCount: 1});
        const destinationReport = createMock<Report>({reportID: 'destination'});
        const transaction = createRandomTransaction(1);
        transaction.transactionID = 'transaction';
        transaction.reportID = sourceReport.reportID;
        mockSelectedTransactions = {
            [transaction.transactionID]: createMock<SelectedTransactions[string]>({isSelected: true, reportID: sourceReport.reportID, transaction}),
        };
        mockOnyxValues[ONYXKEYS.COLLECTION.REPORT] = {
            [`${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`]: sourceReport,
            [`${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`]: destinationReport,
        };
        const props = renderAndGetEditReportProps();

        // When the destination report is selected
        await props.selectReport(createMock({value: destinationReport.reportID, keyForList: destinationReport.reportID}));

        // Then the suggestion owns the decision before the normal move continues
        expect(mockSuggestMergeReports).toHaveBeenCalledWith(
            expect.objectContaining({
                sourceReport,
                destinationReport,
                selectedTransactionIDs: [transaction.transactionID],
                selectedTransactions: [transaction],
            }),
        );
        expect(changeTransactionsReport).toHaveBeenCalledTimes(1);
    });

    it('does not run the normal move when the merge suggestion intercepts it', async () => {
        // Given an eligible explicit move is intercepted
        mockSuggestMergeReports.mockResolvedValue(true);
        const sourceReport = createMock<Report>({reportID: 'source', transactionCount: 1});
        const destinationReport = createMock<Report>({reportID: 'destination'});
        const transaction = {...createRandomTransaction(1), transactionID: 'transaction', reportID: sourceReport.reportID};
        mockSelectedTransactions = {
            [transaction.transactionID]: createMock<SelectedTransactions[string]>({isSelected: true, reportID: sourceReport.reportID, transaction}),
        };
        mockOnyxValues[ONYXKEYS.COLLECTION.REPORT] = {
            [`${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`]: sourceReport,
            [`${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`]: destinationReport,
        };
        const props = renderAndGetEditReportProps();

        // When the destination report is selected
        await props.selectReport(createMock({value: destinationReport.reportID, keyForList: destinationReport.reportID}));

        // Then no move starts behind the suggestion
        expect(mockSuggestMergeReports).toHaveBeenCalledTimes(1);
        expect(changeTransactionsReport).not.toHaveBeenCalled();
    });

    it.each([false, true])('uses current move data when the selected expense changes reports: %s', async (hasMovedToAnotherReport) => {
        // Given an eligible move is waiting in the suggestion modal
        mockSuggestMergeReports.mockResolvedValue(true);
        const sourceReport = createMock<Report>({reportID: 'source', transactionCount: 1, total: -100});
        const destinationReport = createMock<Report>({reportID: 'destination', transactionCount: 1, total: -200});
        const sourceReportKey = `${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}` as const;
        const destinationReportKey = `${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}` as const;
        const transaction = {...createRandomTransaction(1), transactionID: 'transaction', reportID: sourceReport.reportID, amount: 100};
        mockSelectedTransactions = {
            [transaction.transactionID]: createMock<SelectedTransactions[string]>({isSelected: true, reportID: sourceReport.reportID, transaction}),
        };
        mockOnyxValues[ONYXKEYS.COLLECTION.REPORT] = {[sourceReportKey]: sourceReport, [destinationReportKey]: destinationReport};
        const {rerender} = render(<SearchTransactionsChangeReport />);
        await mockEditReportCommon.mock.calls
            .at(-1)
            ?.at(0)
            ?.selectReport(createMock({value: destinationReport.reportID, keyForList: destinationReport.reportID}));
        const moveFromOpenModal = mockSuggestMergeReports.mock.calls.at(0)?.at(0)?.onMove;
        const updatedSource = {...sourceReport, transactionCount: 2, total: -400};
        const updatedDestination = {...destinationReport, transactionCount: 2, total: -500};
        const currentSource = hasMovedToAnotherReport ? {...updatedSource, reportID: 'third'} : updatedSource;
        const currentSourceKey = `${ONYXKEYS.COLLECTION.REPORT}${currentSource.reportID}` as const;
        const updatedTransaction = {...transaction, reportID: currentSource.reportID, amount: 150};
        mockOnyxValues[ONYXKEYS.COLLECTION.REPORT] = {[sourceReportKey]: updatedSource, [currentSourceKey]: currentSource, [destinationReportKey]: updatedDestination};
        mockOnyxValues[ONYXKEYS.COLLECTION.TRANSACTION] = {[`${ONYXKEYS.COLLECTION.TRANSACTION}${updatedTransaction.transactionID}`]: updatedTransaction};
        rerender(<SearchTransactionsChangeReport />);

        // When the modal's original callback is pressed after newer data has rendered
        expect(await moveFromOpenModal?.()).toBe(true);

        // Then the remaining source expense and updated transaction fields are preserved in the move payload
        expect(changeTransactionsReport).toHaveBeenCalledWith(
            expect.objectContaining({
                reports: {[currentSourceKey]: currentSource, [destinationReportKey]: updatedDestination},
                newReport: updatedDestination,
                transactions: [updatedTransaction],
            }),
        );
    });

    it.each([
        {description: 'gone', deletionUpdate: undefined},
        {description: 'pending deletion', deletionUpdate: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}},
        {description: 'pending preview deletion', deletionUpdate: {pendingFields: {preview: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}}},
    ])('blocks Just move when the destination is $description', async ({deletionUpdate}) => {
        // Given a destination was picked and the merge suggestion is open
        mockSuggestMergeReports.mockResolvedValue(true);
        const sourceReport = createMock<Report>({reportID: 'source', transactionCount: 1});
        const destinationReport = createMock<Report>({reportID: 'destination'});
        const sourceReportKey = `${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`;
        const destinationReportKey = `${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`;
        const transaction = {...createRandomTransaction(1), reportID: sourceReport.reportID};
        mockSelectedTransactions = {
            [transaction.transactionID]: createMock<SelectedTransactions[string]>({isSelected: true, reportID: sourceReport.reportID, transaction}),
        };
        mockOnyxValues[ONYXKEYS.COLLECTION.REPORT] = {[sourceReportKey]: sourceReport, [destinationReportKey]: destinationReport};
        const {rerender} = render(<SearchTransactionsChangeReport />);
        await mockEditReportCommon.mock.calls
            .at(-1)
            ?.at(0)
            ?.selectReport(createMock({value: destinationReport.reportID, keyForList: destinationReport.reportID}));

        // When Just move is selected after deletion starts or removes the destination
        mockOnyxValues[ONYXKEYS.COLLECTION.REPORT] = {
            [sourceReportKey]: sourceReport,
            [destinationReportKey]: deletionUpdate ? {...destinationReport, ...deletionUpdate} : undefined,
        };
        rerender(<SearchTransactionsChangeReport />);
        expect(await mockSuggestMergeReports.mock.calls.at(0)?.at(0)?.onMove()).toBe(false);

        // Then the expenses stay on their original report and the user is prompted to pick another destination
        expect(changeTransactionsReport).not.toHaveBeenCalled();
        expect(mockShowMoveReportUnavailableModal).toHaveBeenCalledTimes(1);
    });

    it('skips the suggestion for all-matching query selections', async () => {
        // Given selection represents a server-side query rather than an explicit complete report
        mockAreAllMatchingItemsSelected = true;
        const sourceReport = createMock<Report>({reportID: 'source', transactionCount: 1});
        const destinationReport = createMock<Report>({reportID: 'destination'});
        const transaction = {...createRandomTransaction(1), transactionID: 'transaction', reportID: sourceReport.reportID};
        mockSelectedTransactions = {
            [transaction.transactionID]: createMock<SelectedTransactions[string]>({isSelected: true, reportID: sourceReport.reportID, transaction}),
        };
        mockOnyxValues[ONYXKEYS.COLLECTION.REPORT] = {
            [`${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`]: sourceReport,
            [`${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`]: destinationReport,
        };
        const props = renderAndGetEditReportProps();

        // When the destination report is selected
        await props.selectReport(createMock({value: destinationReport.reportID, keyForList: destinationReport.reportID}));

        // Then the existing query move runs without an unsafe full-selection assumption
        expect(mockSuggestMergeReports).not.toHaveBeenCalled();
        expect(changeTransactionsReport).toHaveBeenCalledTimes(1);
    });

    it('moves the expenses with the stored categories, tags, rules and onboarding choice when a report is picked', async () => {
        // Given a workspace with stored categories, tags and rules, and a user who picked a track onboarding choice
        await Onyx.multiSet({
            [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}` as const]: POLICY_CATEGORIES,
            [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}` as const]: POLICY_TAGS,
            ...RULES,
            [ONYXKEYS.NVP_INTRO_SELECTED]: TRACK_INTRO_SELECTED,
        });
        mockSelectedTransactions = {tx1: makeReportedExpense('tx1', 'report1')};
        mockOnyxValues[ONYXKEYS.COLLECTION.REPORT] = {
            [`${ONYXKEYS.COLLECTION.REPORT}report2`]: createMock<Report>({reportID: 'report2', policyID: POLICY_ID}),
        };
        const props = renderAndGetEditReportProps();

        // When the user picks another report on that workspace
        await act(async () => {
            await props.selectReport({value: 'report2', keyForList: 'report2', policyID: POLICY_ID});
        });

        // Then the move uses that workspace's stored categories and tags, the stored rules and the track onboarding choice
        expect(changeTransactionsReport).toHaveBeenCalledWith(
            expect.objectContaining({
                policyCategories: POLICY_CATEGORIES,
                policyTagList: POLICY_TAGS,
                rules: RULES,
                isTrackIntentUser: true,
            }),
        );
    });

    it("moves the expenses to the personal workspace with its stored tags when they're removed from the report", async () => {
        // Given a stored personal workspace with its own tags, stored rules and a track onboarding choice
        const personalPolicy = createMock<Policy>({id: PERSONAL_POLICY_ID, type: CONST.POLICY.TYPE.PERSONAL});
        mockOnyxValues = {[ONYXKEYS.COLLECTION.POLICY]: {[`${ONYXKEYS.COLLECTION.POLICY}${PERSONAL_POLICY_ID}`]: personalPolicy}};
        await Onyx.multiSet({
            [ONYXKEYS.PERSONAL_POLICY_ID]: PERSONAL_POLICY_ID,
            [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${PERSONAL_POLICY_ID}` as const]: PERSONAL_POLICY_TAGS,
            ...RULES,
            [ONYXKEYS.NVP_INTRO_SELECTED]: TRACK_INTRO_SELECTED,
        });
        mockSelectedTransactions = {tx1: makeReportedExpense('tx1', 'report1')};
        const props = renderAndGetEditReportProps();

        // When the user removes the expenses from their report
        await act(async () => {
            await props?.removeFromReport?.();
        });

        // Then the move targets the personal workspace with its stored tags, the stored rules and the track onboarding choice
        expect(changeTransactionsReport).toHaveBeenCalledWith(
            expect.objectContaining({
                policy: personalPolicy,
                policyTagList: PERSONAL_POLICY_TAGS,
                rules: RULES,
                isTrackIntentUser: true,
            }),
        );
    });

    it('sends the workspace owner to the restricted page when their grace period ended with an amount owed', async () => {
        // Given the current user owns the target workspace, owes money and is past the grace period end
        mockOnyxValues = {[ONYXKEYS.COLLECTION.POLICY]: {[`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`]: createMock<Policy>({id: POLICY_ID, ownerAccountID: CURRENT_USER_ACCOUNT_ID})}};
        await Onyx.multiSet({
            [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: PAST_GRACE_PERIOD_END,
            [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 1000,
        });
        mockPolicyForMovingExpensesID = POLICY_ID;
        mockSelectedTransactions = {tx1: makeReportedExpense('tx1', 'report1')};
        const props = renderAndGetEditReportProps();

        // When the user creates a new report for the expenses
        await act(async () => {
            await props?.createReport?.();
        });

        // Then the restricted action page opens instead of creating the report
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(POLICY_ID));
        expect(mockHandleCreateReport).not.toHaveBeenCalled();
    });

    it('starts creating the report when the workspace owner is in good standing', async () => {
        // Given the current user owns the target workspace and has no ended grace period or amount owed
        mockOnyxValues = {[ONYXKEYS.COLLECTION.POLICY]: {[`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`]: createMock<Policy>({id: POLICY_ID, ownerAccountID: CURRENT_USER_ACCOUNT_ID})}};
        mockPolicyForMovingExpensesID = POLICY_ID;
        mockSelectedTransactions = {tx1: makeReportedExpense('tx1', 'report1')};
        const props = renderAndGetEditReportProps();

        // When the user creates a new report for the expenses
        await act(async () => {
            await props?.createReport?.();
        });

        // Then the report creation starts and the restricted action page stays closed
        expect(mockHandleCreateReport).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('starts creating the report when no workspace is picked, as for a managed card expense', async () => {
        // Given no target workspace, which usePolicyForMovingExpenses returns for an unreported managed card expense
        mockPolicyForMovingExpensesID = undefined;
        mockSelectedTransactions = {tx1: makeReportedExpense('tx1', 'report1')};
        const props = renderAndGetEditReportProps();

        // When the user creates a new report for the expenses
        await act(async () => {
            await props?.createReport?.();
        });

        // Then the report creation starts without a billing check
        expect(mockHandleCreateReport).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('asks the user to pick a workspace instead of creating the report when they belong to several', async () => {
        // Given a user in several workspaces whose active workspace can't take the expenses, so usePolicyForMovingExpenses asks them to pick one
        mockShouldSelectPolicy = true;
        mockSelectedTransactions = {tx1: makeReportedExpense('tx1', 'report1')};
        const props = renderAndGetEditReportProps();

        // When the user creates a new report for the expenses
        await act(async () => {
            await props?.createReport?.();
        });

        // Then the workspace picker opens for moving the expenses and no report is created yet
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).toHaveBeenCalledWith(expect.stringContaining(DYNAMIC_ROUTES.NEW_REPORT_WORKSPACE_SELECTION.getRoute(true)));
        expect(mockHandleCreateReport).not.toHaveBeenCalled();
    });

    it('shows the offline message instead of moving every matching expense while offline', async () => {
        // Given "Select all" while offline, since the backend would move whatever matches once the device reconnects
        mockIsOffline = true;
        mockAreAllMatchingItemsSelected = true;
        mockQueryJSON = buildSearchQueryJSON('type:expense');
        mockSelectedTransactions = {tx1: makeReportedExpense('tx1', 'report1')};
        const props = renderAndGetEditReportProps();

        // When the user picks a report
        await act(async () => {
            await props.selectReport({value: 'report2', keyForList: 'report2', policyID: POLICY_ID});
        });

        // Then the offline message shows and nothing moves
        expect(mockShowOfflineModal).toHaveBeenCalledTimes(1);
        expect(changeTransactionsReport).not.toHaveBeenCalled();
    });

    it("sends a member to the restricted page when the workspace owner's grace period ended", async () => {
        // Given a workspace owned by someone else whose grace period ended
        mockOnyxValues = {[ONYXKEYS.COLLECTION.POLICY]: {[`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`]: createMock<Policy>({id: POLICY_ID, ownerAccountID: OTHER_OWNER_ACCOUNT_ID})}};
        await Onyx.set(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}${OTHER_OWNER_ACCOUNT_ID}`, {value: PAST_GRACE_PERIOD_END});
        mockPolicyForMovingExpensesID = POLICY_ID;
        mockSelectedTransactions = {tx1: makeReportedExpense('tx1', 'report1')};
        const props = renderAndGetEditReportProps();

        // When the user creates a new report for the expenses
        await act(async () => {
            await props?.createReport?.();
        });

        // Then the restricted action page opens instead of creating the report
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(POLICY_ID));
        expect(mockHandleCreateReport).not.toHaveBeenCalled();
    });

    it('creates the report and moves the expenses with the stored categories, tags, rules and onboarding choice', async () => {
        // Given a workspace with stored categories, tags and rules, and a user who picked a track onboarding choice
        mockOnyxValues = {
            [ONYXKEYS.COLLECTION.POLICY]: {[`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`]: createMock<Policy>({id: POLICY_ID, ownerAccountID: CURRENT_USER_ACCOUNT_ID})},
            [ONYXKEYS.COLLECTION.REPORT]: {[`${ONYXKEYS.COLLECTION.REPORT}report1`]: createMock<Report>({reportID: 'report1', policyID: POLICY_ID})},
        };
        await Onyx.multiSet({
            [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}` as const]: POLICY_CATEGORIES,
            [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}` as const]: POLICY_TAGS,
            ...RULES,
            [ONYXKEYS.NVP_INTRO_SELECTED]: TRACK_INTRO_SELECTED,
        });
        mockPolicyForMovingExpensesID = POLICY_ID;
        mockSelectedTransactions = {tx1: makeReportedExpense('tx1', 'report1')};
        renderAndGetEditReportProps();
        const createReportForPolicy = mockOnCreateReport;
        if (!createReportForPolicy) {
            throw new Error('Expected the page to pass its create report callback');
        }

        // When the report is created on that workspace
        await act(async () => {
            await createReportForPolicy(false);
        });

        // Then the new report gets the stored rules and the track onboarding choice
        expect(createNewReport).toHaveBeenCalledWith(expect.objectContaining({rules: RULES, isTrackIntentUser: true}));
        // And the move gets the same rules and onboarding choice, plus that workspace's stored categories and tags
        expect(changeTransactionsReport).toHaveBeenCalledWith(
            expect.objectContaining({
                policyCategories: POLICY_CATEGORIES,
                policyTagList: POLICY_TAGS,
                rules: RULES,
                isTrackIntentUser: true,
            }),
        );
    });
});
