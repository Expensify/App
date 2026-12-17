import {render} from '@testing-library/react-native';

import type {SelectedTransactions} from '@components/Search/types';

import type {SuggestMergeReportsParams} from '@hooks/useMergeReportsSuggestion';

import type IOURequestEditReportCommon from '@pages/iou/request/step/IOURequestEditReportCommon';
import SearchTransactionsChangeReport from '@pages/Search/SearchTransactionsChangeReport';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Card, CardList, Report, Transaction} from '@src/types/onyx';

import React from 'react';

import createRandomTransaction from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';

const CURRENT_USER_ACCOUNT_ID = 1;
const CARDHOLDER_ACCOUNT_ID = 20;
const SECOND_CARDHOLDER_ACCOUNT_ID = 30;
const FEED_CARD_ID = 301;
const SECOND_FEED_CARD_ID = 302;
const OWN_CARD_ID = 401;
const UNKNOWN_CARD_ID = 999;

let mockSelectedTransactions: SelectedTransactions = {};
let mockOnyxValues: Record<string, unknown> = {};
let mockNonPersonalAndWorkspaceCards: CardList | undefined;
let mockAreAllMatchingItemsSelected = false;
type EditReportCommonProps = React.ComponentProps<typeof IOURequestEditReportCommon>;
const mockEditReportCommon = jest.fn<null, [EditReportCommonProps]>(() => null);
const mockSuggestMergeReports = jest.fn<Promise<boolean>, [SuggestMergeReportsParams]>();
const mockShowMoveReportUnavailableModal = jest.fn();
const mockChangeTransactionsReport = jest.fn<void, [unknown]>();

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
    useSearchQueryContext: () => ({currentSearchQueryJSON: undefined}),
}));
jest.mock('@components/OnyxListItemProvider', () => ({
    usePersonalDetails: () => ({}),
    useSession: () => ({accountID: 1, email: 'user@test.com'}),
}));
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: string, options?: {selector?: (value: unknown) => unknown}) => [options?.selector ? options.selector(mockOnyxValues[key]) : mockOnyxValues[key]],
}));
jest.mock('@hooks/useNonPersonalAndWorkspaceCardList', () => ({__esModule: true, default: () => mockNonPersonalAndWorkspaceCards}));
jest.mock('@hooks/useAlertModals', () => ({__esModule: true, default: () => ({showOfflineModal: jest.fn(), showMoveReportUnavailableModal: mockShowMoveReportUnavailableModal})}));
jest.mock('@hooks/useConditionalCreateEmptyReportConfirmation', () => ({__esModule: true, default: () => ({handleCreateReport: jest.fn()})}));
jest.mock('@hooks/useCurrencyList', () => ({useCurrencyListActions: () => ({getCurrencyDecimals: () => 2, getCurrencySymbol: () => '$'})}));
jest.mock('@hooks/useDelegateAccountID', () => ({__esModule: true, default: () => undefined}));
jest.mock('@hooks/useHasPerDiemTransactions', () => ({__esModule: true, default: () => false}));
jest.mock('@hooks/useHydrateReportsFromSnapshot', () => ({__esModule: true, default: () => undefined}));
jest.mock('@hooks/useLoadSearchCardData', () => ({__esModule: true, default: () => ({areCardsLoaded: true})}));
jest.mock('@hooks/useMergeReportsSuggestion', () => ({__esModule: true, default: () => ({suggestMergeReports: mockSuggestMergeReports})}));
jest.mock('@hooks/useNetwork', () => ({__esModule: true, default: () => ({isOffline: false})}));
jest.mock('@hooks/usePermissions', () => ({__esModule: true, default: () => ({isBetaEnabled: () => false, isBetaEnabledOrUnknown: () => false})}));
jest.mock('@hooks/usePersonalPolicy', () => ({__esModule: true, default: () => undefined}));
jest.mock('@hooks/usePolicyForMovingExpenses', () => ({
    __esModule: true,
    default: () => ({policyForMovingExpensesID: undefined, shouldSelectPolicy: false, shouldNavigateToUpgradePath: false}),
}));
jest.mock('@libs/actions/Transaction', () => ({
    autoReportTransactions: jest.fn(),
    changeTransactionsReport: (params: unknown) => {
        mockChangeTransactionsReport(params);
    },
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

describe('SearchTransactionsChangeReport', () => {
    beforeEach(() => {
        mockEditReportCommon.mockClear();
        mockOnyxValues = {};
        mockNonPersonalAndWorkspaceCards = undefined;
        mockSelectedTransactions = {};
        mockAreAllMatchingItemsSelected = false;
        mockSuggestMergeReports.mockReset().mockResolvedValue(false);
        mockChangeTransactionsReport.mockClear();
        mockShowMoveReportUnavailableModal.mockClear();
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
        mockOnyxValues = {[ONYXKEYS.CARD_LIST]: {[OWN_CARD_ID]: createMock<Card>({cardID: OWN_CARD_ID, accountID: CURRENT_USER_ACCOUNT_ID})}};
        mockSelectedTransactions = {tx1: makeUnreportedCardExpense('tx1', OWN_CARD_ID), tx2: makeUnreportedCardExpense('tx2', OWN_CARD_ID)};

        // When the Move screen opens
        const props = renderAndGetEditReportProps();

        // Then the user is the target owner and there is a single submitter
        expect(props.targetOwnerAccountID).toBe(CURRENT_USER_ACCOUNT_ID);
        expect(props.hasMultipleSubmitters).toBe(false);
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
        expect(mockChangeTransactionsReport).toHaveBeenCalledTimes(1);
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
        expect(mockChangeTransactionsReport).not.toHaveBeenCalled();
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
        expect(mockChangeTransactionsReport).toHaveBeenCalledWith(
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
        expect(mockChangeTransactionsReport).not.toHaveBeenCalled();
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
        expect(mockChangeTransactionsReport).toHaveBeenCalledTimes(1);
    });
});
