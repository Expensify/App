/**
 * Contracts asserted:
 *   - approvalRowState state machine: HIDDEN / LOADING / READY / HIDDEN_EMPTY
 *   - paymentRowState state machine: same transitions
 *   - cardRows assembled from getDisplayableExpensifyCards (cardID, lastFour, query per card)
 *   - query builders are called with the current user's accountID
 *   - awaitingApprovalQuery / repaidLast30DaysQuery are exposed on the return value
 *   - search() is dispatched when focused and online; suppressed when offline
 *   - isApprovalStale / isPaymentStale: true while a queued or in-flight change would move
 *     that specific total — state transitions and amount edits read from the action queue
 *     (plus the report's pendingFields.total for cross-currency edits), classified by the
 *     report's status and scoped to each query (approval: paid-group reports; payment: any
 *     owned report). The grey persists after reconnect until the queue flushes.
 *   - summary rows replay their last settled online result while offline, so a row never
 *     appears, disappears or changes value offline — it may only grey out
 */
import {act, renderHook} from '@testing-library/react-native';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useIsTabFocused from '@hooks/useIsTabFocused';
import useNetwork from '@hooks/useNetwork';

import {search} from '@libs/actions/Search';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getDisplayableExpensifyCards, getDisplayableThirdPartyCards} from '@libs/CardUtils';
import {isPaidGroupPolicy} from '@libs/PolicyUtils';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import {YOUR_SPEND_ROW_STATE} from '@pages/home/YourSpendSection/const';
import {buildAwaitingApprovalQuery, buildCardGroupQuery, buildRecentCardTransactionsQuery, buildRepaidLast30DaysQuery} from '@pages/home/YourSpendSection/queries';
import {useYourSpendData} from '@pages/home/YourSpendSection/useYourSpendData';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Card, Policy, Report} from '@src/types/onyx';
import type {CardFeedErrors, CardFeedErrorState} from '@src/types/onyx/DerivedValues';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type SearchResults from '@src/types/onyx/SearchResults';

import type {OnyxCollection} from 'react-native-onyx';

import {useIsFocused} from '@react-navigation/native';

import createMock from '../../../utils/createMock';

// Constants

const ACCOUNT_ID = 12345;
const CARD_ID_1 = 11111;
const CARD_ID_2 = 22222;
const CARD_LAST_FOUR_1 = '1111';
const CARD_LAST_FOUR_2 = '2222';

// Third-party card IDs (distinct from Expensify card IDs above).
const THIRD_PARTY_CARD_ID_1 = 33333;
const THIRD_PARTY_CARD_ID_2 = 44444;
const THIRD_PARTY_LAST_FOUR_1 = '3333';
const THIRD_PARTY_LAST_FOUR_2 = '4444';

// Fixed query strings the mocked builders will return.
// These must be valid query strings the search parser accepts, so
// buildSearchQueryJSON can compute real hashes from them, matching
// what the hook computes during rendering.
const APPROVAL_QUERY = `type:expense status:outstanding from:${ACCOUNT_ID} reimbursable:yes`;
const PAYMENT_QUERY = `type:expense status:paid from:${ACCOUNT_ID} reimbursable:yes`;
const CARD_QUERY_1 = `type:expense from:${ACCOUNT_ID} cardID:${CARD_ID_1}`;
const CARD_QUERY_2 = `type:expense from:${ACCOUNT_ID} cardID:${CARD_ID_2}`;
const THIRD_PARTY_QUERY_1 = `type:expense from:${ACCOUNT_ID} cardID:${THIRD_PARTY_CARD_ID_1}`;
const THIRD_PARTY_QUERY_2 = `type:expense from:${ACCOUNT_ID} cardID:${THIRD_PARTY_CARD_ID_2}`;

const CARD_GROUP_QUERY = buildCardGroupQuery(ACCOUNT_ID);

// Module mocks

jest.mock('@pages/home/YourSpendSection/queries', () => ({
    ...jest.requireActual<Record<string, unknown>>('@pages/home/YourSpendSection/queries'),
    buildAwaitingApprovalQuery: jest.fn(),
    buildRepaidLast30DaysQuery: jest.fn(),
    buildRecentCardTransactionsQuery: jest.fn(),
}));

jest.mock('@react-navigation/native', () => ({
    useIsFocused: jest.fn(() => true),
    createNavigationContainerRef: () => ({}),
}));

// Mandatory: the real hook reads the root navigation state, which is never ready under Jest, so it
// would report "not focused" and the searches would silently never fire.
jest.mock('@hooks/useIsTabFocused', () => ({
    __esModule: true,
    default: jest.fn(() => true),
}));

// The real hook needs a ready navigation ref. Jest treats every layout as narrow, where tab visibility ignores the root state.
jest.mock('@hooks/useRootNavigationState', () => ({
    __esModule: true,
    default: jest.fn(() => false),
}));

jest.mock('@libs/actions/Search', () => ({
    search: jest.fn(),
}));

jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: jest.fn(() => ({isOffline: false})),
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: jest.fn(() => ({accountID: ACCOUNT_ID, login: `${ACCOUNT_ID}@test.com`})),
}));

jest.mock('@libs/CardUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/CardUtils'),
    getDisplayableExpensifyCards: jest.fn(() => []),
    getDisplayableThirdPartyCards: jest.fn(() => []),
}));

jest.mock('@libs/PolicyUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/PolicyUtils'),
    isPaidGroupPolicy: jest.fn(() => false),
}));

// Typed references to mocked modules

const mockedUseNetwork = jest.mocked(useNetwork);
const mockedUseIsTabFocused = jest.mocked(useIsTabFocused);
const mockedUseIsFocused = jest.mocked(useIsFocused);
const mockedUseCurrentUserPersonalDetails = jest.mocked(useCurrentUserPersonalDetails);
const mockedSearch = jest.mocked(search);
const mockedGetDisplayableExpensifyCards = jest.mocked(getDisplayableExpensifyCards);
const mockedGetDisplayableThirdPartyCards = jest.mocked(getDisplayableThirdPartyCards);
const mockedIsPaidGroupPolicy = jest.mocked(isPaidGroupPolicy);
const mockedBuildAwaitingApprovalQuery = jest.mocked(buildAwaitingApprovalQuery);
const mockedBuildRepaidLast30DaysQuery = jest.mocked(buildRepaidLast30DaysQuery);
const mockedBuildRecentCardTransactionsQuery = jest.mocked(buildRecentCardTransactionsQuery);

// useOnyx mock

const onyxData: Record<string, unknown> & Partial<Record<typeof ONYXKEYS.COLLECTION.SNAPSHOT, OnyxCollection<SearchResults>>> = {};

const mockUseOnyx = jest.fn((key: string, options?: {selector?: (v: unknown) => unknown}) => {
    const value = onyxData[key];
    const selected = options?.selector ? options.selector(value) : value;
    return [selected];
});

jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: string, options?: {selector?: (v: unknown) => unknown}) => mockUseOnyx(key, options),
}));

// The selector reads the same fake store, so card rows follow whatever a test puts in `onyxData`.
jest.mock('@hooks/useOnyxState', () => ({
    __esModule: true,
    default: (selector: (state: Record<string, unknown>) => unknown) => selector(onyxData),
}));

let mockSpendDataSignature = {expenses: 0, cardExpenses: 0};
jest.mock('@hooks/useSpendDataSignature', () => jest.fn(() => mockSpendDataSignature));

let mockCardFeedErrors: CardFeedErrors;

jest.mock('@hooks/useCardFeedErrors', () => ({
    __esModule: true,
    default: () => mockCardFeedErrors,
}));

// Helpers

function makeCorporatePolicy(overrides: Partial<Policy> = {}): Policy {
    return {
        id: 'policy_1',
        name: 'Corp Policy',
        type: CONST.POLICY.TYPE.CORPORATE,
        role: 'admin',
        owner: 'test@example.com',
        ownerAccountID: ACCOUNT_ID,
        outputCurrency: CONST.CURRENCY.USD,
        approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
        reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
        ...overrides,
    } as Policy;
}

function makeSearchResultsWithCount(count: number): SearchResults {
    return {
        search: {
            type: 'expense',
            offset: 0,
            hash: 0,
            sortBy: 'date',
            sortOrder: 'desc',
            hasMoreResults: false,
            hasResults: count > 0,
            isLoading: false,
            count,
            // Every Search response is stamped with the breakdown its total answers once it lands.
            footerTotal: CONST.SEARCH.FOOTER_TOTAL.TOTAL,
        },
        data: {},
    };
}

/** Populates onyxData with a single-entry policies collection. */
function setupPolicies(policies: Policy[]) {
    onyxData[ONYXKEYS.COLLECTION.POLICY] = Object.fromEntries(policies.map((p) => [p.id, p]));
}

/** Seeds the Onyx snapshot slot that the approval query will subscribe to. */
function setupApprovalSnapshot(results: SearchResults | undefined) {
    const hash = buildSearchQueryJSON(APPROVAL_QUERY)?.hash;
    onyxData[`${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`] = results;
}

/** Seeds the Onyx snapshot slot that the payment query will subscribe to. */
function setupPaymentSnapshot(results: SearchResults | undefined) {
    const hash = buildSearchQueryJSON(PAYMENT_QUERY)?.hash;
    onyxData[`${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`] = results;
}

type CardGroupFixture = {cardID: number; count: number; total?: number; reimbursableTotal?: number; currency?: string};

function setupCardGroups(groups: CardGroupFixture[], searchOverrides: Partial<SearchResults['search']> = {}) {
    const hash = buildSearchQueryJSON(CARD_GROUP_QUERY)?.hash;
    const data: SearchResults['data'] = {};
    for (const {cardID, count, total, reimbursableTotal, currency} of groups) {
        if (!count) {
            continue;
        }
        data[`${CONST.SEARCH.GROUP_PREFIX}${cardID}`] = {
            accountID: ACCOUNT_ID,
            cardID,
            count,
            total: total ?? 0,
            reimbursableTotal,
            currency: currency ?? CONST.CURRENCY.USD,
            bank: 'Visa',
            cardName: 'card',
            lastFourPAN: '',
        };
    }
    const results = makeSearchResultsWithCount(1);
    onyxData[`${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`] = {...results, search: {...results.search, ...searchOverrides}, data};
}

/** Builds a fully-populated `CardFeedErrors` value for the mocked `useCardFeedErrors`. */
function makeCardFeedErrors(overrides: Partial<CardFeedErrors> = {}): CardFeedErrors {
    const defaultState: CardFeedErrorState = {
        shouldShowRBR: false,
        isFeedConnectionBroken: false,
        shouldPromptBrokenConnection: false,
        hasFeedErrors: false,
        hasWorkspaceErrors: false,
        hasFeedConnectionIssue: false,
    };
    return {
        cardFeedErrors: {},
        cardsWithBrokenFeedConnection: {},
        personalCardsWithBrokenConnection: {},
        shouldShowRbrForWorkspaceAccountID: {},
        shouldShowRbrForFeedNameWithDomainID: {},
        all: defaultState,
        companyCards: defaultState,
        expensifyCard: defaultState,
        personalCard: defaultState,
        ...overrides,
    };
}

/** Builds third-party `Card[]` fixtures for `getDisplayableThirdPartyCards.mockReturnValue`. */
function makeThirdPartyCards(cards: Array<{cardID: number; lastFourPAN?: string; cardName?: string; bank?: Card['bank']; fundID?: string; lastScrapeResult?: number}>): Card[] {
    return cards.map((c) =>
        createMock<Card>({
            accountID: ACCOUNT_ID,
            bank: c.bank ?? CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
            cardID: c.cardID,
            cardName: c.cardName ?? '480801XXXXXX2554',
            domainName: 'feed-a.exfy',
            fraud: 'none',
            fundID: c.fundID ?? '767578',
            lastFourPAN: c.lastFourPAN ?? '',
            lastScrape: '',
            lastUpdated: '',
            lastScrapeResult: c.lastScrapeResult,
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
        }),
    );
}

/** Returns a typed offline payload for `useNetwork.mockReturnValue`. */
function networkState(isOffline: boolean): ReturnType<typeof useNetwork> {
    return {isOffline};
}

/** Builds a `Card[]` payload for `getDisplayableExpensifyCards.mockReturnValue`. */
function makeDisplayableCards(cards: Array<Partial<Card> & {cardID: number; lastFourPAN: string}>): Card[] {
    return cards.map((card) => createMock<Card>(card));
}

// Common beforeEach

beforeEach(() => {
    for (const k of Object.keys(onyxData)) {
        delete onyxData[k];
    }
    mockSpendDataSignature = {expenses: 0, cardExpenses: 0};
    mockCardFeedErrors = makeCardFeedErrors();
    mockUseOnyx.mockClear();
    mockedSearch.mockClear();
    mockedUseIsTabFocused.mockReturnValue(true);
    mockedUseIsFocused.mockReturnValue(true);

    mockedBuildAwaitingApprovalQuery.mockReturnValue(APPROVAL_QUERY);
    mockedBuildRepaidLast30DaysQuery.mockReturnValue(PAYMENT_QUERY);
    mockedBuildRecentCardTransactionsQuery.mockImplementation((_accountID: number, cardID: number) => {
        switch (cardID) {
            case CARD_ID_1:
                return CARD_QUERY_1;
            case CARD_ID_2:
                return CARD_QUERY_2;
            case THIRD_PARTY_CARD_ID_1:
                return THIRD_PARTY_QUERY_1;
            case THIRD_PARTY_CARD_ID_2:
                return THIRD_PARTY_QUERY_2;
            default:
                return CARD_QUERY_2;
        }
    });

    mockedUseNetwork.mockReturnValue(networkState(false));
    mockedUseCurrentUserPersonalDetails.mockReturnValue({accountID: ACCOUNT_ID, login: `${ACCOUNT_ID}@test.com`} as CurrentUserPersonalDetails);
    mockedGetDisplayableExpensifyCards.mockReturnValue([]);
    mockedGetDisplayableThirdPartyCards.mockReturnValue([]);
    mockedIsPaidGroupPolicy.mockReturnValue(false);

    // Default policies: one CORPORATE policy, no approval flow, payments enabled
    setupPolicies([makeCorporatePolicy()]);
});

// approvalRowState

describe('useYourSpendData — approvalRowState', () => {
    it('returns HIDDEN when no policy has an approval flow', () => {
        mockedIsPaidGroupPolicy.mockReturnValue(false);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.HIDDEN);
    });

    it('returns LOADING when applicable, online, and snapshot not yet populated', () => {
        mockedIsPaidGroupPolicy.mockReturnValue(true);
        // No snapshot entry → undefined
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.LOADING);
    });

    it('returns READY when applicable and snapshot has count > 0', () => {
        mockedIsPaidGroupPolicy.mockReturnValue(true);
        setupApprovalSnapshot(makeSearchResultsWithCount(5));
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.READY);
    });

    it('returns HIDDEN_EMPTY when applicable and snapshot has count === 0', () => {
        mockedIsPaidGroupPolicy.mockReturnValue(true);
        setupApprovalSnapshot(makeSearchResultsWithCount(0));
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.HIDDEN_EMPTY);
    });

    it('returns HIDDEN_EMPTY when applicable, offline, and no cached snapshot', () => {
        mockedIsPaidGroupPolicy.mockReturnValue(true);
        mockedUseNetwork.mockReturnValue(networkState(true));
        // No snapshot set
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.HIDDEN_EMPTY);
    });

    it('returns READY when applicable, offline, and cached snapshot has count > 0', () => {
        mockedIsPaidGroupPolicy.mockReturnValue(true);
        mockedUseNetwork.mockReturnValue(networkState(true));
        setupApprovalSnapshot(makeSearchResultsWithCount(3));
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.READY);
    });
});

// paymentRowState

describe('useYourSpendData — paymentRowState', () => {
    it('returns HIDDEN when reimbursement is disabled on all policies (personal/free or REIMBURSEMENT_NO)', () => {
        setupPolicies([makeCorporatePolicy({reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO})]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.paymentRowState).toBe(YOUR_SPEND_ROW_STATE.HIDDEN);
    });

    it('returns LOADING when applicable, online, and payment snapshot not yet populated', () => {
        mockedIsPaidGroupPolicy.mockReturnValue(true);
        setupPolicies([makeCorporatePolicy({reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES})]);
        // No snapshot entry
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.paymentRowState).toBe(YOUR_SPEND_ROW_STATE.LOADING);
    });

    it('returns READY when applicable and payment snapshot has count > 0', () => {
        mockedIsPaidGroupPolicy.mockReturnValue(true);
        setupPolicies([makeCorporatePolicy({reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES})]);
        setupPaymentSnapshot(makeSearchResultsWithCount(2));
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.paymentRowState).toBe(YOUR_SPEND_ROW_STATE.READY);
    });

    it('returns HIDDEN_EMPTY when applicable and payment snapshot has count === 0', () => {
        mockedIsPaidGroupPolicy.mockReturnValue(true);
        setupPolicies([makeCorporatePolicy({reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES})]);
        setupPaymentSnapshot(makeSearchResultsWithCount(0));
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.paymentRowState).toBe(YOUR_SPEND_ROW_STATE.HIDDEN_EMPTY);
    });

    it('returns HIDDEN_EMPTY when applicable, offline, and no cached payment snapshot', () => {
        mockedIsPaidGroupPolicy.mockReturnValue(true);
        setupPolicies([makeCorporatePolicy({reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES})]);
        mockedUseNetwork.mockReturnValue(networkState(true));
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.paymentRowState).toBe(YOUR_SPEND_ROW_STATE.HIDDEN_EMPTY);
    });

    it('applies to REIMBURSEMENT_MANUAL (track) as well as REIMBURSEMENT_YES (direct)', () => {
        mockedIsPaidGroupPolicy.mockReturnValue(true);
        setupPolicies([makeCorporatePolicy({reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL})]);
        setupPaymentSnapshot(makeSearchResultsWithCount(1));
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.paymentRowState).toBe(YOUR_SPEND_ROW_STATE.READY);
    });
});

// Snapshots without search info

describe('useYourSpendData — snapshot with data but no search info', () => {
    it('keeps both rows LOADING instead of crashing', () => {
        // Given both snapshots hold only `data`, the shape left behind after an account is closed:
        // the CloseAccount response's Onyx.update batch merges the workspace back into the snapshots after its clear
        mockedIsPaidGroupPolicy.mockReturnValue(true);
        setupPolicies([makeCorporatePolicy({reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES})]);
        setupApprovalSnapshot(createMock<SearchResults>({data: {}}));
        setupPaymentSnapshot(createMock<SearchResults>({data: {}}));

        // When Home renders the spend rows after the user signs back in
        const {result} = renderHook(() => useYourSpendData());

        // Then the rows wait for Home's own searches, as with no snapshot, instead of reading totals from a missing `search`
        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.LOADING);
        expect(result.current.paymentRowState).toBe(YOUR_SPEND_ROW_STATE.LOADING);
    });
});

// cardRows

describe('useYourSpendData — cardRows', () => {
    it('returns an empty array when there are no displayable cards', () => {
        mockedGetDisplayableExpensifyCards.mockReturnValue([]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.cardRows).toEqual([]);
    });

    it('excludes a card when its snapshot has not loaded yet (no recent-transactions confirmation)', () => {
        mockedGetDisplayableExpensifyCards.mockReturnValue(makeDisplayableCards([{cardID: CARD_ID_1, lastFourPAN: CARD_LAST_FOUR_1}]));
        // No snapshot seeded → hook cannot confirm any transactions exist
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.cardRows).toHaveLength(0);
    });

    it('excludes a card the grouped snapshot returns no group for (no transactions in last 30 days)', () => {
        mockedGetDisplayableExpensifyCards.mockReturnValue(makeDisplayableCards([{cardID: CARD_ID_1, lastFourPAN: CARD_LAST_FOUR_1}]));
        setupCardGroups([{cardID: CARD_ID_1, count: 0}]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.cardRows).toHaveLength(0);
    });

    it('returns one row with correct cardID, lastFour, and query when snapshot confirms recent transactions', () => {
        mockedGetDisplayableExpensifyCards.mockReturnValue(makeDisplayableCards([{cardID: CARD_ID_1, lastFourPAN: CARD_LAST_FOUR_1}]));
        setupCardGroups([{cardID: CARD_ID_1, count: 3}]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.cardRows).toHaveLength(1);
        expect(result.current.cardRows.at(0)).toMatchObject({
            cardID: CARD_ID_1,
            lastFour: CARD_LAST_FOUR_1,
            query: CARD_QUERY_1,
        });
    });

    it('returns multiple rows in order when all cards have recent transactions', () => {
        mockedGetDisplayableExpensifyCards.mockReturnValue(
            makeDisplayableCards([
                {cardID: CARD_ID_1, lastFourPAN: CARD_LAST_FOUR_1},
                {cardID: CARD_ID_2, lastFourPAN: CARD_LAST_FOUR_2},
            ]),
        );
        setupCardGroups([
            {cardID: CARD_ID_1, count: 5},
            {cardID: CARD_ID_2, count: 2},
        ]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.cardRows).toHaveLength(2);
        expect(result.current.cardRows.at(0)).toMatchObject({cardID: CARD_ID_1, lastFour: CARD_LAST_FOUR_1, query: CARD_QUERY_1});
        expect(result.current.cardRows.at(1)).toMatchObject({cardID: CARD_ID_2, lastFour: CARD_LAST_FOUR_2, query: CARD_QUERY_2});
    });

    it('only includes cards with recent transactions when some have count 0 and others have count > 0', () => {
        mockedGetDisplayableExpensifyCards.mockReturnValue(
            makeDisplayableCards([
                {cardID: CARD_ID_1, lastFourPAN: CARD_LAST_FOUR_1},
                {cardID: CARD_ID_2, lastFourPAN: CARD_LAST_FOUR_2},
            ]),
        );
        setupCardGroups([
            {cardID: CARD_ID_1, count: 0},
            {cardID: CARD_ID_2, count: 4},
        ]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.cardRows).toHaveLength(1);
        expect(result.current.cardRows.at(0)).toMatchObject({cardID: CARD_ID_2, lastFour: CARD_LAST_FOUR_2});
    });

    it('resolves each card row total from its own group in the one grouped snapshot', () => {
        // Given a grouped snapshot carrying a group per card
        mockedGetDisplayableExpensifyCards.mockReturnValue(
            makeDisplayableCards([
                {cardID: CARD_ID_1, lastFourPAN: CARD_LAST_FOUR_1},
                {cardID: CARD_ID_2, lastFourPAN: CARD_LAST_FOUR_2},
            ]),
        );
        setupCardGroups([
            {cardID: CARD_ID_1, count: 5, total: 1500, currency: 'USD'},
            {cardID: CARD_ID_2, count: 2, total: 700, currency: 'USD'},
        ]);

        // When the hook renders
        const {result} = renderHook(() => useYourSpendData());

        // Then each row carries its own card's total and its own tap-through query
        expect(result.current.cardRows).toEqual([
            expect.objectContaining({cardID: CARD_ID_1, total: 1500, currency: 'USD', query: CARD_QUERY_1}),
            expect.objectContaining({cardID: CARD_ID_2, total: 700, currency: 'USD', query: CARD_QUERY_2}),
        ]);
    });
});

// query builder integration

describe('useYourSpendData — query builder integration', () => {
    it('calls buildAwaitingApprovalQuery with the current user accountID and an empty policyIDs list when the user has no paid group policy', () => {
        mockedIsPaidGroupPolicy.mockReturnValue(false);
        renderHook(() => useYourSpendData());
        expect(buildAwaitingApprovalQuery).toHaveBeenCalledWith(ACCOUNT_ID, []);
    });

    it('passes the IDs of paid group policies into buildAwaitingApprovalQuery', () => {
        const policyA = makeCorporatePolicy({id: 'policy_a'});
        const policyB = makeCorporatePolicy({id: 'policy_b'});
        setupPolicies([policyA, policyB]);
        mockedIsPaidGroupPolicy.mockReturnValue(true);
        renderHook(() => useYourSpendData());
        expect(buildAwaitingApprovalQuery).toHaveBeenCalledWith(ACCOUNT_ID, expect.arrayContaining(['policy_a', 'policy_b']));
    });

    it('excludes policies that do not pass isPaidGroupPolicy from the policyIDs list', () => {
        const paidGroup = makeCorporatePolicy({id: 'paid_group'});
        const otherPolicy = makeCorporatePolicy({id: 'other'});
        setupPolicies([paidGroup, otherPolicy]);
        mockedIsPaidGroupPolicy.mockImplementation((p) => p?.id === 'paid_group');
        renderHook(() => useYourSpendData());
        expect(buildAwaitingApprovalQuery).toHaveBeenCalledWith(ACCOUNT_ID, ['paid_group']);
    });

    it('calls buildRepaidLast30DaysQuery with the current user accountID', () => {
        renderHook(() => useYourSpendData());
        expect(buildRepaidLast30DaysQuery).toHaveBeenCalledWith(ACCOUNT_ID);
    });

    it('calls buildRecentCardTransactionsQuery with accountID and the card cardID', () => {
        mockedGetDisplayableExpensifyCards.mockReturnValue(makeDisplayableCards([{cardID: CARD_ID_1, lastFourPAN: CARD_LAST_FOUR_1}]));
        renderHook(() => useYourSpendData());
        expect(buildRecentCardTransactionsQuery).toHaveBeenCalledWith(ACCOUNT_ID, CARD_ID_1, false);
    });

    it('builds a personal card`s tap-through query over reimbursable spend only', () => {
        // Given a personal third-party card, which renders under Reimbursements
        mockedGetDisplayableThirdPartyCards.mockReturnValue(makeThirdPartyCards([{cardID: THIRD_PARTY_CARD_ID_1, lastFourPAN: THIRD_PARTY_LAST_FOUR_1, fundID: '0'}]));
        setupCardGroups([{cardID: THIRD_PARTY_CARD_ID_1, count: 1, total: 300, reimbursableTotal: 300}]);

        // When the hook renders
        renderHook(() => useYourSpendData());

        // Then its search drops non-reimbursable spend, matching the total Home shows
        expect(buildRecentCardTransactionsQuery).toHaveBeenCalledWith(ACCOUNT_ID, THIRD_PARTY_CARD_ID_1, true);
    });

    it('exposes awaitingApprovalQuery from the builder return value', () => {
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.awaitingApprovalQuery).toBe(APPROVAL_QUERY);
    });

    it('exposes repaidLast30DaysQuery from the builder return value', () => {
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.repaidLast30DaysQuery).toBe(PAYMENT_QUERY);
    });
});

// search dispatch

describe('useYourSpendData — search dispatch', () => {
    it('dispatches search() with shouldCalculateTotals:true and shouldUpdateLastSearchParams:false when focused and online', () => {
        mockedIsPaidGroupPolicy.mockReturnValue(true);
        renderHook(() => useYourSpendData());
        expect(search).toHaveBeenCalledWith(
            expect.objectContaining({
                shouldCalculateTotals: true,
                shouldUpdateLastSearchParams: false,
            }),
        );
    });

    it('does not replay the set when an RHP opens and closes over Home', () => {
        // Given Home has already fired its searches
        mockedIsPaidGroupPolicy.mockReturnValue(true);
        const {rerender} = renderHook(() => useYourSpendData());
        const callsAfterFirstRender = mockedSearch.mock.calls.length;
        expect(callsAfterFirstRender).toBeGreaterThan(0);

        // When an RHP is pushed over Home and popped again, leaving the Home tab active throughout
        mockedUseIsFocused.mockReturnValue(false);
        rerender(undefined);
        mockedUseIsFocused.mockReturnValue(true);
        rerender(undefined);

        // Then closing it does not refetch a set the account already has
        expect(mockedSearch).toHaveBeenCalledTimes(callsAfterFirstRender);
    });

    it('does not dispatch search() when offline', () => {
        mockedIsPaidGroupPolicy.mockReturnValue(true);
        mockedUseNetwork.mockReturnValue(networkState(true));
        renderHook(() => useYourSpendData());
        expect(search).not.toHaveBeenCalled();
    });

    it('costs one search() for a multi-card account, not one per card', () => {
        // Given an account with two Expensify cards and no paid group workspace, so no
        // approval or payment search is fired alongside them
        mockedIsPaidGroupPolicy.mockReturnValue(false);
        mockedGetDisplayableExpensifyCards.mockReturnValue(
            makeDisplayableCards([
                {cardID: CARD_ID_1, lastFourPAN: CARD_LAST_FOUR_1},
                {cardID: CARD_ID_2, lastFourPAN: CARD_LAST_FOUR_2},
            ]),
        );

        // When Home renders focused and online
        renderHook(() => useYourSpendData());

        // Then the whole card set costs a single grouped request
        expect(search).toHaveBeenCalledTimes(1);
        expect(search).toHaveBeenCalledWith(
            expect.objectContaining({
                queryJSON: expect.objectContaining({hash: buildSearchQueryJSON(CARD_GROUP_QUERY)?.hash}),
            }),
        );
    });

    it('fires no card search when the account has no displayable cards', () => {
        // Given an account with no displayable cards and no paid group workspace
        mockedIsPaidGroupPolicy.mockReturnValue(false);
        mockedGetDisplayableExpensifyCards.mockReturnValue([]);
        mockedGetDisplayableThirdPartyCards.mockReturnValue([]);

        // When Home renders focused and online
        renderHook(() => useYourSpendData());

        // Then nothing is sent. An unfiltered grouped query would return every card the user has.
        expect(search).not.toHaveBeenCalled();
    });

    it('keeps the surviving rows when a card is deleted, without refetching', () => {
        // Given Home has totals for two cards
        mockedIsPaidGroupPolicy.mockReturnValue(false);
        onyxData[ONYXKEYS.CARD_LIST] = {[CARD_ID_1]: {cardID: CARD_ID_1}, [CARD_ID_2]: {cardID: CARD_ID_2}};
        mockedGetDisplayableExpensifyCards.mockReturnValue(
            makeDisplayableCards([
                {cardID: CARD_ID_1, lastFourPAN: CARD_LAST_FOUR_1},
                {cardID: CARD_ID_2, lastFourPAN: CARD_LAST_FOUR_2},
            ]),
        );
        setupCardGroups([
            {cardID: CARD_ID_1, count: 5, total: 1500, currency: 'USD'},
            {cardID: CARD_ID_2, count: 2, total: 700, currency: 'USD'},
        ]);
        const {result, rerender} = renderHook(() => useYourSpendData());
        expect(result.current.cardRows).toHaveLength(2);
        expect(search).toHaveBeenCalledTimes(1);

        // When one card is optimistically deleted, as `deletePersonalCard` does even while offline
        act(() => {
            onyxData[ONYXKEYS.CARD_LIST] = {[CARD_ID_1]: {cardID: CARD_ID_1}};
        });
        mockedGetDisplayableExpensifyCards.mockReturnValue(makeDisplayableCards([{cardID: CARD_ID_1, lastFourPAN: CARD_LAST_FOUR_1}]));
        rerender(undefined);

        // Then the remaining row keeps its total off the same snapshot and nothing is refetched
        expect(result.current.cardRows).toEqual([expect.objectContaining({cardID: CARD_ID_1, total: 1500, currency: 'USD'})]);
        expect(search).toHaveBeenCalledTimes(1);
    });

    it('dispatches search() with the approval queryJSON hash', () => {
        mockedIsPaidGroupPolicy.mockReturnValue(true);
        renderHook(() => useYourSpendData());
        const expectedHash = buildSearchQueryJSON(APPROVAL_QUERY)?.hash;
        expect(search).toHaveBeenCalledWith(
            expect.objectContaining({
                queryJSON: expect.objectContaining({hash: expectedHash}),
            }),
        );
    });
});

describe('useYourSpendData — third-party cardRows', () => {
    it('counts only reimbursable spend on a personal card', () => {
        // Given a personal card whose reimbursable spend is lower than its full spend
        mockedGetDisplayableThirdPartyCards.mockReturnValue(makeThirdPartyCards([{cardID: THIRD_PARTY_CARD_ID_1, lastFourPAN: THIRD_PARTY_LAST_FOUR_1, fundID: '0'}]));
        setupCardGroups([{cardID: THIRD_PARTY_CARD_ID_1, count: 3, total: 900, reimbursableTotal: 300}]);

        // When the hook renders
        const {result} = renderHook(() => useYourSpendData());

        // Then the row shows the reimbursable total and is marked as a reimbursement
        expect(result.current.cardRows).toHaveLength(1);
        expect(result.current.cardRows.at(0)).toMatchObject({total: 300, isReimbursement: true});
    });

    it('hides a personal card with no reimbursable spend', () => {
        // Given a personal card whose spend is all non-reimbursable
        mockedGetDisplayableThirdPartyCards.mockReturnValue(makeThirdPartyCards([{cardID: THIRD_PARTY_CARD_ID_1, lastFourPAN: THIRD_PARTY_LAST_FOUR_1, fundID: '0'}]));
        setupCardGroups([{cardID: THIRD_PARTY_CARD_ID_1, count: 3, total: 900, reimbursableTotal: 0}]);

        // When the hook renders
        const {result} = renderHook(() => useYourSpendData());

        // Then there is nothing to pay back, so no row renders
        expect(result.current.cardRows).toHaveLength(0);
    });

    it('hides a personal card when the answer has no reimbursable breakdown', () => {
        // Given a personal card whose group comes from an answer that predates the per-group breakdowns
        mockedGetDisplayableThirdPartyCards.mockReturnValue(makeThirdPartyCards([{cardID: THIRD_PARTY_CARD_ID_1, lastFourPAN: THIRD_PARTY_LAST_FOUR_1, fundID: '0'}]));
        setupCardGroups([{cardID: THIRD_PARTY_CARD_ID_1, count: 3, total: 900}]);

        // When the hook renders
        const {result} = renderHook(() => useYourSpendData());

        // Then no row renders, since its full spend would overstate what the member gets paid back
        expect(result.current.cardRows).toHaveLength(0);
    });

    it('feeds personal and company cards from one search', () => {
        // Given a personal card and a company card, and no paid group workspace, so no approval or payment search fires
        mockedIsPaidGroupPolicy.mockReturnValue(false);
        mockedGetDisplayableThirdPartyCards.mockReturnValue(
            makeThirdPartyCards([
                {cardID: THIRD_PARTY_CARD_ID_1, lastFourPAN: THIRD_PARTY_LAST_FOUR_1, fundID: '0'},
                {cardID: THIRD_PARTY_CARD_ID_2, lastFourPAN: THIRD_PARTY_LAST_FOUR_2},
            ]),
        );
        setupCardGroups([
            {cardID: THIRD_PARTY_CARD_ID_1, count: 3, total: 900, reimbursableTotal: 300},
            {cardID: THIRD_PARTY_CARD_ID_2, count: 2, total: 500, reimbursableTotal: 100},
        ]);

        // When the hook renders
        const {result} = renderHook(() => useYourSpendData());

        // Then a single grouped request gives the personal card its reimbursable spend and the company card its full spend
        expect(search).toHaveBeenCalledTimes(1);
        expect(result.current.cardRows).toEqual([
            expect.objectContaining({cardID: THIRD_PARTY_CARD_ID_2, total: 500, isReimbursement: false}),
            expect.objectContaining({cardID: THIRD_PARTY_CARD_ID_1, total: 300, isReimbursement: true}),
        ]);
    });

    it('keeps counting all spend on a company card', () => {
        // Given a company feed card with both reimbursable and non-reimbursable spend
        mockedGetDisplayableThirdPartyCards.mockReturnValue(makeThirdPartyCards([{cardID: THIRD_PARTY_CARD_ID_1, lastFourPAN: THIRD_PARTY_LAST_FOUR_1}]));
        setupCardGroups([{cardID: THIRD_PARTY_CARD_ID_1, count: 3, total: 900, reimbursableTotal: 300}]);

        // When the hook renders
        const {result} = renderHook(() => useYourSpendData());

        // Then Company spend shows the card's full spend
        expect(result.current.cardRows.at(0)).toMatchObject({total: 900, isReimbursement: false});
    });

    it('orders cards by spend, highest first', () => {
        // Given a third-party card that spent more than the Expensify Card
        mockedGetDisplayableExpensifyCards.mockReturnValue(makeDisplayableCards([{cardID: CARD_ID_1, lastFourPAN: CARD_LAST_FOUR_1}]));
        mockedGetDisplayableThirdPartyCards.mockReturnValue(makeThirdPartyCards([{cardID: THIRD_PARTY_CARD_ID_1, lastFourPAN: THIRD_PARTY_LAST_FOUR_1}]));
        setupCardGroups([
            {cardID: CARD_ID_1, count: 2, total: 500},
            {cardID: THIRD_PARTY_CARD_ID_1, count: 3, total: 900},
        ]);

        // When the hook renders
        const {result} = renderHook(() => useYourSpendData());

        // Then the higher spend comes first, replacing the old Expensify-Cards-first order
        expect(result.current.cardRows.map((row) => row.cardID)).toEqual([THIRD_PARTY_CARD_ID_1, CARD_ID_1]);
    });

    it('carries the remaining limit of an Expensify Card with a limit', () => {
        // Given an Expensify Card with $1,000 limit and $250 left
        mockedGetDisplayableExpensifyCards.mockReturnValue(
            makeDisplayableCards([{cardID: CARD_ID_1, lastFourPAN: CARD_LAST_FOUR_1, availableSpend: 25000, nameValuePairs: {unapprovedExpenseLimit: 100000}}]),
        );
        setupCardGroups([{cardID: CARD_ID_1, count: 1, total: 100}]);

        // When the hook renders
        const {result} = renderHook(() => useYourSpendData());

        // Then the row carries what's left for the tooltip and the share spent for the bar
        expect(result.current.cardRows.at(0)).toMatchObject({remainingLimit: 25000, spentFraction: 0.75});
    });

    it('takes the limit currency of an Expensify Card without its own currency from its program settings', () => {
        // Given a UK card with no currency of its own, whose program settings are in GBP
        mockedGetDisplayableExpensifyCards.mockReturnValue(
            makeDisplayableCards([{cardID: CARD_ID_1, lastFourPAN: CARD_LAST_FOUR_1, fundID: '4321', availableSpend: 25000, nameValuePairs: {unapprovedExpenseLimit: 100000}}]),
        );
        onyxData[`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}4321`] = {currency: CONST.CURRENCY.GBP};
        setupCardGroups([{cardID: CARD_ID_1, count: 1, total: 100}]);

        // When the hook renders
        const {result} = renderHook(() => useYourSpendData());

        // Then the limit is shown in the program's currency, as on the card's Wallet page
        expect(result.current.cardRows.at(0)?.limitCurrency).toBe(CONST.CURRENCY.GBP);
    });

    it('hides the limit of an Expensify Card without a known available spend', () => {
        // Given an Expensify Card with a limit but no `availableSpend`
        mockedGetDisplayableExpensifyCards.mockReturnValue(makeDisplayableCards([{cardID: CARD_ID_1, lastFourPAN: CARD_LAST_FOUR_1, nameValuePairs: {unapprovedExpenseLimit: 100000}}]));
        setupCardGroups([{cardID: CARD_ID_1, count: 1, total: 100}]);

        // When the hook renders
        const {result} = renderHook(() => useYourSpendData());

        // Then no limit is reported, so the bar doesn't claim the card is fully spent
        expect(result.current.cardRows.at(0)).toMatchObject({remainingLimit: undefined, spentFraction: undefined});
    });

    it('keeps Expensify Card rows before third-party card rows when their spend is equal', () => {
        // Given an Expensify Card and a third-party card with the same spend
        mockedGetDisplayableExpensifyCards.mockReturnValue(makeDisplayableCards([{cardID: CARD_ID_1, lastFourPAN: CARD_LAST_FOUR_1}]));
        mockedGetDisplayableThirdPartyCards.mockReturnValue(makeThirdPartyCards([{cardID: THIRD_PARTY_CARD_ID_1, lastFourPAN: THIRD_PARTY_LAST_FOUR_1}]));
        setupCardGroups([
            {cardID: CARD_ID_1, count: 2},
            {cardID: THIRD_PARTY_CARD_ID_1, count: 3},
        ]);

        // When the hook renders
        const {result} = renderHook(() => useYourSpendData());

        // Then the Expensify Card keeps its place first
        expect(result.current.cardRows).toHaveLength(2);
        expect(result.current.cardRows.at(0)?.cardID).toBe(CARD_ID_1);
        expect(result.current.cardRows.at(1)?.cardID).toBe(THIRD_PARTY_CARD_ID_1);
    });

    it('produces a row for a third-party card with snapshot count > 0', () => {
        mockedGetDisplayableThirdPartyCards.mockReturnValue(makeThirdPartyCards([{cardID: THIRD_PARTY_CARD_ID_1, lastFourPAN: THIRD_PARTY_LAST_FOUR_1}]));
        setupCardGroups([{cardID: THIRD_PARTY_CARD_ID_1, count: 5}]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.cardRows).toHaveLength(1);
        expect(result.current.cardRows.at(0)).toMatchObject({cardID: THIRD_PARTY_CARD_ID_1, lastFour: THIRD_PARTY_LAST_FOUR_1, query: THIRD_PARTY_QUERY_1});
    });

    it('produces no row for a third-party card the grouped snapshot returns no group for', () => {
        mockedGetDisplayableThirdPartyCards.mockReturnValue(makeThirdPartyCards([{cardID: THIRD_PARTY_CARD_ID_1, lastFourPAN: THIRD_PARTY_LAST_FOUR_1}]));
        setupCardGroups([{cardID: THIRD_PARTY_CARD_ID_1, count: 0}]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.cardRows).toHaveLength(0);
    });

    it('tags the third-party row with kind=thirdParty and leaves spentFraction undefined', () => {
        mockedGetDisplayableThirdPartyCards.mockReturnValue(makeThirdPartyCards([{cardID: THIRD_PARTY_CARD_ID_1, lastFourPAN: THIRD_PARTY_LAST_FOUR_1}]));
        setupCardGroups([{cardID: THIRD_PARTY_CARD_ID_1, count: 1}]);
        const {result} = renderHook(() => useYourSpendData());
        const row = result.current.cardRows.at(0);
        expect(row?.kind).toBe('thirdParty');
        expect(row?.spentFraction).toBeUndefined();
    });

    it('resolves lastFour from cardName ending in 4 digits when lastFourPAN is empty', () => {
        mockedGetDisplayableThirdPartyCards.mockReturnValue(makeThirdPartyCards([{cardID: THIRD_PARTY_CARD_ID_1, lastFourPAN: '', cardName: 'Chase 9876'}]));
        setupCardGroups([{cardID: THIRD_PARTY_CARD_ID_1, count: 1}]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.cardRows).toHaveLength(1);
        expect(result.current.cardRows.at(0)?.lastFour).toBe('9876');
    });

    it('suppresses the row when lastFourPAN is empty and cardName has no trailing 4 digits', () => {
        mockedGetDisplayableThirdPartyCards.mockReturnValue(makeThirdPartyCards([{cardID: THIRD_PARTY_CARD_ID_1, lastFourPAN: '', cardName: 'Chase'}]));
        setupCardGroups([{cardID: THIRD_PARTY_CARD_ID_1, count: 1}]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.cardRows).toHaveLength(0);
    });

    it('excludes any card the selector filters out (broken-state signals are owned by the selector)', () => {
        // The selector receives `cardFeedErrors` and is unit-tested separately. Here we just verify
        // the hook respects whatever set the selector returns: when the selector returns [], no row.
        mockedGetDisplayableThirdPartyCards.mockReturnValue([]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.cardRows).toHaveLength(0);
    });

    it('reads per-card totals from `data`, so a wipe of the snapshot-level totals cannot drop a row', () => {
        // Given a third-party card with a group in the current snapshot
        mockedGetDisplayableThirdPartyCards.mockReturnValue(makeThirdPartyCards([{cardID: THIRD_PARTY_CARD_ID_1, lastFourPAN: THIRD_PARTY_LAST_FOUR_1}]));
        setupCardGroups([{cardID: THIRD_PARTY_CARD_ID_1, count: 3, total: 1234, currency: 'USD'}]);
        const {result, rerender} = renderHook(() => useYourSpendData());
        expect(result.current.cardRows.at(0)?.total).toBe(1234);

        // When a `shouldCalculateTotals: false` search nulls the snapshot-level count/total/currency
        setupCardGroups([{cardID: THIRD_PARTY_CARD_ID_1, count: 3, total: 1234, currency: 'USD'}], {count: undefined, total: undefined, currency: undefined});
        rerender(undefined);

        // Then the row survives: that write only touches `search`, never the `group_` entries
        expect(result.current.cardRows).toHaveLength(1);
        expect(result.current.cardRows.at(0)).toMatchObject({total: 1234, currency: 'USD'});
    });

    it('does not aggregate totals when two third-party rows have different currencies', () => {
        mockedGetDisplayableThirdPartyCards.mockReturnValue(
            makeThirdPartyCards([
                {cardID: THIRD_PARTY_CARD_ID_1, lastFourPAN: THIRD_PARTY_LAST_FOUR_1},
                {cardID: THIRD_PARTY_CARD_ID_2, lastFourPAN: THIRD_PARTY_LAST_FOUR_2},
            ]),
        );
        setupCardGroups([
            {cardID: THIRD_PARTY_CARD_ID_1, count: 2, total: 500, currency: 'USD'},
            {cardID: THIRD_PARTY_CARD_ID_2, count: 3, total: 2200, currency: 'EUR'},
        ]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.cardRows).toHaveLength(2);
        expect(result.current.cardRows.find((row) => row.cardID === THIRD_PARTY_CARD_ID_1)).toMatchObject({total: 500, currency: 'USD'});
        expect(result.current.cardRows.find((row) => row.cardID === THIRD_PARTY_CARD_ID_2)).toMatchObject({total: 2200, currency: 'EUR'});
    });

    it('R-2 reactivity: removing a broken-feed entry from Onyx makes the row appear; adding it makes the row disappear', () => {
        // The selector mock filters by what the hook passes in, so we can drive reactivity via Onyx.
        mockedGetDisplayableThirdPartyCards.mockImplementation((_cardList, errors) =>
            makeThirdPartyCards([{cardID: THIRD_PARTY_CARD_ID_1, lastFourPAN: THIRD_PARTY_LAST_FOUR_1}]).filter(
                (c) => !errors.cardsWithBrokenFeedConnection[c.cardID] && !errors.personalCardsWithBrokenConnection[c.cardID],
            ),
        );
        setupCardGroups([{cardID: THIRD_PARTY_CARD_ID_1, count: 1}]);
        // Start: card is in broken-feed-connection map → row absent.
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        const brokenCard = makeThirdPartyCards([{cardID: THIRD_PARTY_CARD_ID_1, lastFourPAN: THIRD_PARTY_LAST_FOUR_1}]).at(0)!;
        mockCardFeedErrors = makeCardFeedErrors({cardsWithBrokenFeedConnection: {[THIRD_PARTY_CARD_ID_1]: brokenCard}});
        const {result, rerender} = renderHook(() => useYourSpendData());
        expect(result.current.cardRows).toHaveLength(0);

        // Remove the broken-feed entry → row should appear on re-render.
        act(() => {
            mockCardFeedErrors = makeCardFeedErrors({cardsWithBrokenFeedConnection: {}});
        });
        rerender(undefined);
        expect(result.current.cardRows).toHaveLength(1);

        // And back: re-add the broken-feed entry → row should disappear.
        act(() => {
            mockCardFeedErrors = makeCardFeedErrors({cardsWithBrokenFeedConnection: {[THIRD_PARTY_CARD_ID_1]: brokenCard}});
        });
        rerender(undefined);
        expect(result.current.cardRows).toHaveLength(0);
    });
});

// approval cache scoped by query hash

describe('useYourSpendData — approval cache is keyed by query hash', () => {
    // Second valid query string with a different hash, simulating the user's paid-workspace
    // set changing (which changes the policyID filter and therefore the approval query hash).
    const APPROVAL_QUERY_B = `type:expense status:outstanding from:${ACCOUNT_ID} reimbursable:yes policyID:other_policy`;

    function setupApprovalSnapshotForQuery(query: string, results: SearchResults | undefined) {
        const hash = buildSearchQueryJSON(query)?.hash;
        onyxData[`${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`] = results;
    }

    it('does not reuse a previous-hash cached READY total after the approval query hash changes', () => {
        mockedIsPaidGroupPolicy.mockReturnValue(true);

        // Render with query A: snapshot READY with count > 0 so the cache fills.
        mockedBuildAwaitingApprovalQuery.mockReturnValue(APPROVAL_QUERY);
        setupApprovalSnapshotForQuery(APPROVAL_QUERY, makeSearchResultsWithCount(3));
        const {result, rerender} = renderHook(() => useYourSpendData());
        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.READY);

        // Switch to query B (different hash), with count missing on B's snapshot — the situation
        // that would let a stale-cache reuse happen if the cache weren't keyed by hash.
        mockedBuildAwaitingApprovalQuery.mockReturnValue(APPROVAL_QUERY_B);
        setupApprovalSnapshotForQuery(APPROVAL_QUERY_B, createMock<SearchResults>({search: {count: undefined}, data: {}}));
        rerender(undefined);

        // Should NOT be READY — the cache for hash A must not apply to hash B.
        expect(result.current.approvalRowState).not.toBe(YOUR_SPEND_ROW_STATE.READY);
    });
});

// refire on report state change

describe('useYourSpendData — refires search when a relevant report state changes', () => {
    function makeReport(overrides: Partial<Report> = {}): Report {
        return {
            reportID: 'r1',
            policyID: 'policy_1',
            ownerAccountID: ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            ...overrides,
        } as Report;
    }

    function setupReports(reports: Report[]) {
        onyxData[ONYXKEYS.COLLECTION.REPORT] = Object.fromEntries(reports.map((r) => [`${ONYXKEYS.COLLECTION.REPORT}${r.reportID}`, r]));
    }

    /** Counts how many times search() has been dispatched for the approval query. */
    function approvalSearchCallCount(): number {
        const approvalHash = buildSearchQueryJSON(APPROVAL_QUERY)?.hash;
        return mockedSearch.mock.calls.filter((call) => call.at(0)?.queryJSON?.hash === approvalHash).length;
    }

    function paymentSearchCallCount(): number {
        const paymentHash = buildSearchQueryJSON(PAYMENT_QUERY)?.hash;
        return mockedSearch.mock.calls.filter((call) => call.at(0)?.queryJSON?.hash === paymentHash).length;
    }

    function cardGroupSearchCallCount(): number {
        const cardGroupHash = buildSearchQueryJSON(CARD_GROUP_QUERY)?.hash;
        return mockedSearch.mock.calls.filter((call) => call.at(0)?.queryJSON?.hash === cardGroupHash).length;
    }

    beforeEach(() => {
        mockedIsPaidGroupPolicy.mockReturnValue(true);
        setupPolicies([makeCorporatePolicy({id: 'policy_1'})]);
    });

    it('holds an approval behind an open RHP and refires once it closes', () => {
        // Given Home has searched with one OUTSTANDING report
        setupReports([makeReport()]);
        const {rerender} = renderHook(() => useYourSpendData());
        const before = approvalSearchCallCount();

        // When the report is approved behind an open RHP, and the RHP is then closed
        mockedUseIsFocused.mockReturnValue(false);
        rerender(undefined);
        setupReports([makeReport({stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED})]);
        rerender(undefined);
        expect(approvalSearchCallCount()).toBe(before);
        mockedUseIsFocused.mockReturnValue(true);
        rerender(undefined);

        // Then the refresh is not lost: it fires once, after Home is visible again
        expect(approvalSearchCallCount()).toBe(before + 1);
    });

    it('refires the payment search when an owned report is reimbursed', () => {
        // Given an owned report that has been approved but not yet paid
        setupReports([makeReport({stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED})]);
        const {rerender} = renderHook(() => useYourSpendData());
        const before = paymentSearchCallCount();

        // When the report is reimbursed, which no snapshot update ever patches
        setupReports([makeReport({stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED})]);
        rerender(undefined);

        // Then the repaid row fetches again instead of showing the pre-payment total
        expect(paymentSearchCallCount()).toBeGreaterThan(before);
    });

    it('refires the card search when an expense on the user`s card changes', () => {
        // Given Home has loaded with one displayable card
        mockedGetDisplayableExpensifyCards.mockReturnValue(makeDisplayableCards([{cardID: CARD_ID_1, lastFourPAN: CARD_LAST_FOUR_1}]));
        const {rerender} = renderHook(() => useYourSpendData());
        const before = cardGroupSearchCallCount();

        // When a card expense changes, which moves the spend signature but no query
        mockSpendDataSignature = {expenses: 1, cardExpenses: 1};
        rerender(undefined);

        // Then the grouped card totals refetch
        expect(cardGroupSearchCallCount()).toBeGreaterThan(before);
    });

    it('does not refire the card search for an expense that is not on the user`s card', () => {
        // Given Home has loaded with one displayable card
        mockedGetDisplayableExpensifyCards.mockReturnValue(makeDisplayableCards([{cardID: CARD_ID_1, lastFourPAN: CARD_LAST_FOUR_1}]));
        const {rerender} = renderHook(() => useYourSpendData());
        const before = cardGroupSearchCallCount();

        // When an expense changes that is not charged to one of the user's cards
        mockSpendDataSignature = {expenses: 1, cardExpenses: 0};
        rerender(undefined);

        // Then the card totals are left alone
        expect(cardGroupSearchCallCount()).toBe(before);
    });

    it('fetches card totals once when every card is personal', () => {
        // Given the user's only card is a personal one
        mockedGetDisplayableThirdPartyCards.mockReturnValue(makeThirdPartyCards([{cardID: THIRD_PARTY_CARD_ID_1, lastFourPAN: THIRD_PARTY_LAST_FOUR_1, fundID: '0'}]));

        // When Home renders
        renderHook(() => useYourSpendData());

        // Then the one grouped search runs, since its reimbursable breakdown is what the personal card shows
        expect(cardGroupSearchCallCount()).toBe(1);
    });

    it('refires the approval search when an expense on an outstanding report changes', () => {
        // Given Home has searched with one OUTSTANDING report
        setupReports([makeReport()]);
        const {rerender} = renderHook(() => useYourSpendData());
        const before = approvalSearchCallCount();

        // When an expense on it is marked non-reimbursable, which keeps the report OUTSTANDING and moves only the expense counter
        mockSpendDataSignature = {expenses: 1, cardExpenses: 0};
        rerender(undefined);

        // Then Awaiting approval fetches again instead of still counting the expense
        expect(approvalSearchCallCount()).toBe(before + 1);
    });

    it('refires the approval search when an owned report leaves the OUTSTANDING state', () => {
        setupReports([makeReport()]);
        const {rerender} = renderHook(() => useYourSpendData());
        const before = approvalSearchCallCount();

        // Approve the report: it leaves the OUTSTANDING set, so the signature changes.
        setupReports([makeReport({stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED})]);
        rerender(undefined);

        expect(approvalSearchCallCount()).toBeGreaterThan(before);
    });

    it('does not refire when an unrelated field on the report changes', () => {
        setupReports([makeReport({reportName: 'Before'})]);
        const {rerender} = renderHook(() => useYourSpendData());
        const before = approvalSearchCallCount();

        // Same state/status, only a non-projected field changes — signature is unchanged.
        setupReports([makeReport({reportName: 'After'})]);
        rerender(undefined);

        expect(approvalSearchCallCount()).toBe(before);
    });

    it('does not refire when an OUTSTANDING report on an unrelated policy changes', () => {
        setupReports([makeReport()]);
        const {rerender} = renderHook(() => useYourSpendData());
        const before = approvalSearchCallCount();

        // Add an OUTSTANDING report on a policy that is not in paidGroupPolicyIDs.
        setupReports([makeReport(), makeReport({reportID: 'r2', policyID: 'policy_other'})]);
        rerender(undefined);

        expect(approvalSearchCallCount()).toBe(before);
    });
});

// approval cache is dropped when no outstanding reports remain

describe('useYourSpendData — drops the approval cache when no outstanding reports remain', () => {
    function makeReport(overrides: Partial<Report> = {}): Report {
        return {
            reportID: 'r1',
            policyID: 'policy_1',
            ownerAccountID: ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            ...overrides,
        } as Report;
    }

    function setupReports(reports: Report[]) {
        onyxData[ONYXKEYS.COLLECTION.REPORT] = Object.fromEntries(reports.map((r) => [`${ONYXKEYS.COLLECTION.REPORT}${r.reportID}`, r]));
    }

    // A zero-result search comes back with `count` missing (undefined), not 0.
    const WIPED_SNAPSHOT = createMock<SearchResults>({search: {count: undefined}, data: {}});

    beforeEach(() => {
        mockedIsPaidGroupPolicy.mockReturnValue(true);
        setupPolicies([makeCorporatePolicy({id: 'policy_1'})]);
    });

    it('hides the approval row after the last outstanding report is approved', () => {
        // Outstanding report owned by the user → snapshot READY so the cache fills.
        setupReports([makeReport()]);
        setupApprovalSnapshot(makeSearchResultsWithCount(2));
        const {result, rerender} = renderHook(() => useYourSpendData());
        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.READY);

        // Approve the last report and let the re-fired search return no count. With no
        // outstanding reports left, the cached total must be dropped and the row hidden.
        setupReports([makeReport({stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED})]);
        setupApprovalSnapshot(WIPED_SNAPSHOT);
        rerender(undefined);

        expect(result.current.approvalRowState).not.toBe(YOUR_SPEND_ROW_STATE.READY);
    });

    it('keeps the approval row via cache when count is wiped but an outstanding report remains', () => {
        // Original Search-screen wipe scenario: the report stays OUTSTANDING.
        setupReports([makeReport()]);
        setupApprovalSnapshot(makeSearchResultsWithCount(2));
        const {result, rerender} = renderHook(() => useYourSpendData());
        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.READY);

        // Count wiped, but the user still owns an outstanding report → cache bridges the gap.
        setupApprovalSnapshot(WIPED_SNAPSHOT);
        rerender(undefined);

        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.READY);
    });

    it('does not bridge a snapshot without search info with the cached total', () => {
        // Given both rows showing a READY total of 900, so their totals are cached
        setupReports([makeReport()]);
        const readySnapshot = makeSearchResultsWithCount(1);
        readySnapshot.search.total = 900;
        setupApprovalSnapshot(readySnapshot);
        setupPaymentSnapshot(readySnapshot);
        const {result, rerender} = renderHook(() => useYourSpendData());
        expect(result.current.approvalTotals.total).toBe(900);
        expect(result.current.paymentTotals.total).toBe(900);

        // When both snapshots are rewritten with `data` only, the shape a clearing Onyx.update batch leaves behind
        setupApprovalSnapshot(createMock<SearchResults>({data: {}}));
        setupPaymentSnapshot(createMock<SearchResults>({data: {}}));
        rerender(undefined);

        // Then the rows wait for Home's own search instead of showing the old total as READY
        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.LOADING);
        expect(result.current.paymentRowState).toBe(YOUR_SPEND_ROW_STATE.LOADING);

        // A fresh approval result recovers independently while payment is still missing its search info.
        const refreshedApproval = makeSearchResultsWithCount(1);
        refreshedApproval.search.total = 1200;
        setupApprovalSnapshot(refreshedApproval);
        rerender(undefined);

        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.READY);
        expect(result.current.approvalTotals.total).toBe(1200);
        expect(result.current.paymentRowState).toBe(YOUR_SPEND_ROW_STATE.LOADING);
    });

    it('keeps the plain approval total when the Search footer answers a breakdown on the same snapshot', () => {
        // Given Home showing the plain awaiting-approval total
        setupReports([makeReport()]);
        const plainSnapshot = makeSearchResultsWithCount(1);
        plainSnapshot.search.total = 900;
        setupApprovalSnapshot(plainSnapshot);
        const {result, rerender} = renderHook(() => useYourSpendData());
        expect(result.current.approvalTotals.total).toBe(900);

        // When the Search footer, opened from that row, answers non-reimbursable on the snapshot they share
        const breakdownSnapshot = makeSearchResultsWithCount(1);
        breakdownSnapshot.search.total = 0;
        breakdownSnapshot.search.footerTotal = CONST.SEARCH.FOOTER_TOTAL.NON_REIMBURSABLE;
        setupApprovalSnapshot(breakdownSnapshot);
        rerender(undefined);

        // Then Home keeps its own total, which is also the one it replays once offline
        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.READY);
        expect(result.current.approvalTotals.total).toBe(900);
        mockedUseNetwork.mockReturnValue(networkState(true));
        rerender(undefined);
        expect(result.current.approvalTotals.total).toBe(900);
    });

    it('waits for its own total rather than showing a breakdown one it has nothing cached for', () => {
        // Given Home first seeing the snapshot after the Search footer answered non-reimbursable on it
        setupReports([makeReport()]);
        const breakdownSnapshot = makeSearchResultsWithCount(1);
        breakdownSnapshot.search.total = 0;
        breakdownSnapshot.search.footerTotal = CONST.SEARCH.FOOTER_TOTAL.NON_REIMBURSABLE;
        setupApprovalSnapshot(breakdownSnapshot);

        const {result} = renderHook(() => useYourSpendData());

        // Then the row loads until Home's own search answers the plain total
        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.LOADING);
    });

    it('keeps the plain approval total through a response that lands before its stamp', () => {
        // Given Home showing the plain awaiting-approval total
        setupReports([makeReport()]);
        const plainSnapshot = makeSearchResultsWithCount(1);
        plainSnapshot.search.total = 900;
        setupApprovalSnapshot(plainSnapshot);
        const {result, rerender} = renderHook(() => useYourSpendData());
        expect(result.current.approvalTotals.total).toBe(900);

        // When a breakdown response replaces the snapshot's search info, wiping the stamp until its success data lands
        const unstampedSnapshot = makeSearchResultsWithCount(1);
        unstampedSnapshot.search.total = 0;
        unstampedSnapshot.search.footerTotal = undefined;
        setupApprovalSnapshot(unstampedSnapshot);
        rerender(undefined);

        // Then Home neither shows nor caches that figure, so the stamp arriving later leaves it on its own total
        expect(result.current.approvalTotals.total).toBe(900);
        const breakdownSnapshot = makeSearchResultsWithCount(1);
        breakdownSnapshot.search.total = 0;
        breakdownSnapshot.search.footerTotal = CONST.SEARCH.FOOTER_TOTAL.NON_REIMBURSABLE;
        setupApprovalSnapshot(breakdownSnapshot);
        rerender(undefined);
        expect(result.current.approvalTotals.total).toBe(900);
        mockedUseNetwork.mockReturnValue(networkState(true));
        rerender(undefined);
        expect(result.current.approvalTotals.total).toBe(900);
    });

    it('takes a new plain total once it is stamped as one', () => {
        // Given Home showing the plain awaiting-approval total
        setupReports([makeReport()]);
        const plainSnapshot = makeSearchResultsWithCount(1);
        plainSnapshot.search.total = 900;
        setupApprovalSnapshot(plainSnapshot);
        const {result, rerender} = renderHook(() => useYourSpendData());

        // When Home's own search answers a new plain total
        const nextPlainSnapshot = makeSearchResultsWithCount(2);
        nextPlainSnapshot.search.total = 1500;
        setupApprovalSnapshot(nextPlainSnapshot);
        rerender(undefined);

        // Then the row shows it
        expect(result.current.approvalTotals.total).toBe(1500);
    });

    it('hides the row offline rather than loading forever when no plain total is confirmed', () => {
        // Given Home first seeing, offline, a snapshot whose total answers a breakdown
        mockedUseNetwork.mockReturnValue(networkState(true));
        setupReports([makeReport()]);
        const breakdownSnapshot = makeSearchResultsWithCount(1);
        breakdownSnapshot.search.total = 0;
        breakdownSnapshot.search.footerTotal = CONST.SEARCH.FOOTER_TOTAL.NON_REIMBURSABLE;
        setupApprovalSnapshot(breakdownSnapshot);

        const {result} = renderHook(() => useYourSpendData());

        // Then the row hides, as with no snapshot at all, since nothing can confirm a total until back online
        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.HIDDEN_EMPTY);
    });

    describe('a snapshot cached before the stamp existed', () => {
        function makeSettledUnstampedSnapshot(total: number): SearchResults {
            const snapshot = makeSearchResultsWithCount(1);
            snapshot.search.total = total;
            snapshot.search.footerTotal = undefined;
            snapshot.search.state = CONST.SEARCH.SNAPSHOT_STATE.LOADED;
            return snapshot;
        }

        it('shows its total online, since only the plain total was asked for before the stamp', () => {
            // Given an upgrade onto a snapshot that finished loading before the stamp existed
            setupReports([makeReport()]);
            setupApprovalSnapshot(makeSettledUnstampedSnapshot(900));

            // When Home renders online, before its own search returns
            const {result} = renderHook(() => useYourSpendData());

            // Then the cached total shows straight away, as before the upgrade
            expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.READY);
            expect(result.current.approvalTotals.total).toBe(900);
        });

        it('shows its total offline instead of hiding the row', () => {
            // Given the same upgrade, opened offline with nothing cached in memory
            mockedUseNetwork.mockReturnValue(networkState(true));
            setupReports([makeReport()]);
            setupApprovalSnapshot(makeSettledUnstampedSnapshot(900));

            const {result} = renderHook(() => useYourSpendData());

            // Then the row keeps the cached total
            expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.READY);
            expect(result.current.approvalTotals.total).toBe(900);
        });
    });

    describe('an unstamped snapshot whose search is still loading', () => {
        function makeLoadingUnstampedSnapshot(total: number): SearchResults {
            const snapshot = makeSearchResultsWithCount(1);
            snapshot.search.total = total;
            snapshot.search.footerTotal = undefined;
            snapshot.search.state = CONST.SEARCH.SNAPSHOT_STATE.LOADING;
            return snapshot;
        }

        it('does not take its total online, since the breakdown it answers is not known yet', () => {
            // Given a snapshot with no stamp whose search has not settled, so its total could be any breakdown
            setupReports([makeReport()]);
            setupApprovalSnapshot(makeLoadingUnstampedSnapshot(0));

            const {result} = renderHook(() => useYourSpendData());

            // Then the row loads until Home's own search confirms a plain total
            expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.LOADING);
        });

        it('hides the row offline with nothing cached', () => {
            // Given the same snapshot, opened offline with nothing cached in memory
            mockedUseNetwork.mockReturnValue(networkState(true));
            setupReports([makeReport()]);
            setupApprovalSnapshot(makeLoadingUnstampedSnapshot(0));

            const {result} = renderHook(() => useYourSpendData());

            // Then the row hides rather than show a total that may be another breakdown's
            expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.HIDDEN_EMPTY);
        });
    });
});

// isApprovalStale / isPaymentStale — grey only the total a queued change would move

describe('useYourSpendData — per-row staleness', () => {
    const UPDATE = CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE;

    type QueuedRequest = {command: string; data?: Record<string, unknown>};

    function makeReport(overrides: Partial<Report> = {}): Report {
        return {
            reportID: 'r1',
            policyID: 'policy_1',
            ownerAccountID: ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            ...overrides,
        } as Report;
    }

    function setupReports(reports: Report[]) {
        onyxData[ONYXKEYS.COLLECTION.REPORT] = Object.fromEntries(reports.map((r) => [`${ONYXKEYS.COLLECTION.REPORT}${r.reportID}`, r]));
    }

    /** Seeds the offline action queue that classifies state-transition staleness. */
    function setupQueue(requests: QueuedRequest[]) {
        onyxData[ONYXKEYS.PERSISTED_REQUESTS] = requests;
    }

    beforeEach(() => {
        mockedIsPaidGroupPolicy.mockReturnValue(true);
        mockedUseNetwork.mockReturnValue(networkState(true));
        setupPolicies([makeCorporatePolicy({id: 'policy_1'})]);
    });

    it('keeps the grey after reconnect while a relevant change is still queued', () => {
        // Going back online does not make the totals trustworthy — the queue has to flush
        // and the snapshots refresh first, so the grey must not clear on reconnect alone.
        mockedUseNetwork.mockReturnValue(networkState(false));
        setupReports([makeReport()]);
        setupQueue([{command: WRITE_COMMANDS.APPROVE_MONEY_REQUEST, data: {reportID: 'r1'}}]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.isApprovalStale).toBe(true);
        expect(result.current.isPaymentStale).toBe(false);
    });

    it('keeps the grey while the request is in flight after leaving the queue', () => {
        mockedUseNetwork.mockReturnValue(networkState(false));
        setupReports([makeReport()]);
        onyxData[ONYXKEYS.PERSISTED_ONGOING_REQUESTS] = {command: WRITE_COMMANDS.APPROVE_MONEY_REQUEST, data: {reportID: 'r1'}};
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.isApprovalStale).toBe(true);
        expect(result.current.isPaymentStale).toBe(false);
    });

    it('greys neither row when offline but nothing is queued and no amount change is pending', () => {
        setupReports([makeReport()]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.isApprovalStale).toBe(false);
        expect(result.current.isPaymentStale).toBe(false);
    });

    it('greys only Awaiting approval for a pending total change on a SUBMITTED report (reject/delete/edit)', () => {
        setupReports([makeReport({statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED, pendingFields: {total: UPDATE}})]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.isApprovalStale).toBe(true);
        expect(result.current.isPaymentStale).toBe(false);
    });

    it('greys only Awaiting approval for a queued SubmitReport', () => {
        setupReports([makeReport({statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED})]);
        setupQueue([{command: WRITE_COMMANDS.SUBMIT_REPORT, data: {reportID: 'r1'}}]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.isApprovalStale).toBe(true);
        expect(result.current.isPaymentStale).toBe(false);
    });

    it('greys only Awaiting approval for a queued RetractReport', () => {
        setupReports([makeReport({statusNum: CONST.REPORT.STATUS_NUM.OPEN})]);
        setupQueue([{command: WRITE_COMMANDS.RETRACT_REPORT, data: {reportID: 'r1'}}]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.isApprovalStale).toBe(true);
        expect(result.current.isPaymentStale).toBe(false);
    });

    it('greys only Awaiting approval for a queued ApproveMoneyRequest', () => {
        setupReports([makeReport({statusNum: CONST.REPORT.STATUS_NUM.APPROVED})]);
        setupQueue([{command: WRITE_COMMANDS.APPROVE_MONEY_REQUEST, data: {reportID: 'r1'}}]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.isApprovalStale).toBe(true);
        expect(result.current.isPaymentStale).toBe(false);
    });

    it('greys only Repaid for a queued PayMoneyRequest (reportID carried as iouReportID)', () => {
        setupReports([makeReport({statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED})]);
        setupQueue([{command: WRITE_COMMANDS.PAY_MONEY_REQUEST, data: {iouReportID: 'r1'}}]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.isApprovalStale).toBe(false);
        expect(result.current.isPaymentStale).toBe(true);
    });

    it('greys only Repaid for a queued MarkReportPaymentReceived', () => {
        setupReports([makeReport({statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED})]);
        setupQueue([{command: WRITE_COMMANDS.MARK_REPORT_PAYMENT_RECEIVED, data: {reportID: 'r1'}}]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.isApprovalStale).toBe(false);
        expect(result.current.isPaymentStale).toBe(true);
    });

    it('greys only Repaid for a queued CancelPayment', () => {
        setupReports([makeReport({statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED})]);
        setupQueue([{command: WRITE_COMMANDS.CANCEL_PAYMENT, data: {reportID: 'r1'}}]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.isApprovalStale).toBe(false);
        expect(result.current.isPaymentStale).toBe(true);
    });

    it('greys only Awaiting approval for a queued amount edit on a SUBMITTED report', () => {
        // Same-currency edits recompute the report total client-side without marking
        // pendingFields.total, so the queued command is the only staleness signal.
        setupReports([makeReport({statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED})]);
        setupQueue([{command: WRITE_COMMANDS.UPDATE_MONEY_REQUEST_AMOUNT_AND_CURRENCY, data: {reportID: 'r1'}}]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.isApprovalStale).toBe(true);
        expect(result.current.isPaymentStale).toBe(false);
    });

    it('does not grey for a queued amount edit on an OPEN draft report', () => {
        setupReports([makeReport({statusNum: CONST.REPORT.STATUS_NUM.OPEN})]);
        setupQueue([{command: WRITE_COMMANDS.UPDATE_MONEY_REQUEST_AMOUNT_AND_CURRENCY, data: {reportID: 'r1'}}]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.isApprovalStale).toBe(false);
        expect(result.current.isPaymentStale).toBe(false);
    });

    it('greys only Awaiting approval for a queued RejectMoneyRequest on a SUBMITTED report', () => {
        setupReports([makeReport({statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED})]);
        setupQueue([{command: WRITE_COMMANDS.REJECT_MONEY_REQUEST, data: {reportID: 'r1', transactionID: 't1'}}]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.isApprovalStale).toBe(true);
        expect(result.current.isPaymentStale).toBe(false);
    });

    it('greys Awaiting approval for a queued DeleteMoneyRequest while a report awaits approval', () => {
        // DeleteMoneyRequest carries only a transactionID, so it cannot be tied to a report —
        // grey the approval total conservatively while an awaiting-approval report exists.
        setupReports([makeReport({statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED})]);
        setupQueue([{command: WRITE_COMMANDS.DELETE_MONEY_REQUEST, data: {transactionID: 't1', reportActionID: 'ra1'}}]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.isApprovalStale).toBe(true);
        expect(result.current.isPaymentStale).toBe(false);
    });

    it('does not grey for a queued DeleteMoneyRequest when nothing awaits approval', () => {
        setupReports([makeReport({statusNum: CONST.REPORT.STATUS_NUM.OPEN})]);
        setupQueue([{command: WRITE_COMMANDS.DELETE_MONEY_REQUEST, data: {transactionID: 't1', reportActionID: 'ra1'}}]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.isApprovalStale).toBe(false);
        expect(result.current.isPaymentStale).toBe(false);
    });

    it('greys only Repaid for a queued PayMoneyRequest on an IOU report outside any workspace', () => {
        // The repaid query has no policy filter, so repayments on plain IOU reports count too.
        setupReports([makeReport({policyID: undefined, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED})]);
        setupQueue([{command: WRITE_COMMANDS.PAY_MONEY_REQUEST, data: {iouReportID: 'r1'}}]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.isApprovalStale).toBe(false);
        expect(result.current.isPaymentStale).toBe(true);
    });

    it('keeps Awaiting approval greyed after paying an already-approved report offline (approve then pay)', () => {
        // Both actions target the same report; the final status is REIMBURSED but the queued
        // ApproveMoneyRequest must keep the approval total greyed too — the original bug.
        setupReports([makeReport({statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED})]);
        setupQueue([
            {command: WRITE_COMMANDS.APPROVE_MONEY_REQUEST, data: {reportID: 'r1'}},
            {command: WRITE_COMMANDS.PAY_MONEY_REQUEST, data: {iouReportID: 'r1'}},
        ]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.isApprovalStale).toBe(true);
        expect(result.current.isPaymentStale).toBe(true);
    });

    it('does not grey when only an amount change is pending on an OPEN draft (adding an expense)', () => {
        setupReports([makeReport({statusNum: CONST.REPORT.STATUS_NUM.OPEN, pendingFields: {total: UPDATE}})]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.isApprovalStale).toBe(false);
        expect(result.current.isPaymentStale).toBe(false);
    });

    it('does not grey when the only pending field is irrelevant to the totals', () => {
        setupReports([makeReport({pendingFields: {createChat: UPDATE}})]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.isApprovalStale).toBe(false);
        expect(result.current.isPaymentStale).toBe(false);
    });

    it('ignores queued commands for reports the user does not own', () => {
        setupReports([makeReport({ownerAccountID: ACCOUNT_ID + 1})]);
        setupQueue([{command: WRITE_COMMANDS.APPROVE_MONEY_REQUEST, data: {reportID: 'r1'}}]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.isApprovalStale).toBe(false);
        expect(result.current.isPaymentStale).toBe(false);
    });

    it('ignores queued commands for reports outside the paid group policies', () => {
        setupReports([makeReport({policyID: 'policy_other'})]);
        setupQueue([{command: WRITE_COMMANDS.APPROVE_MONEY_REQUEST, data: {reportID: 'r1'}}]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.isApprovalStale).toBe(false);
        expect(result.current.isPaymentStale).toBe(false);
    });

    it('ignores queued commands unrelated to the Your spend totals', () => {
        setupReports([makeReport()]);
        setupQueue([{command: WRITE_COMMANDS.ADD_COMMENT, data: {reportID: 'r1'}}]);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.isApprovalStale).toBe(false);
        expect(result.current.isPaymentStale).toBe(false);
    });
});

// Summary rows are frozen while offline — they may only grey out, never move

describe('useYourSpendData — summary rows are frozen while offline', () => {
    // A zero-result search comes back with `count` missing (undefined), not 0.
    const WIPED_SNAPSHOT: SearchResults = (() => {
        const results = makeSearchResultsWithCount(0);
        return {...results, search: {...results.search, count: undefined}};
    })();

    function makeReport(overrides: Partial<Report> = {}): Report {
        return {
            reportID: 'r1',
            policyID: 'policy_1',
            ownerAccountID: ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            ...overrides,
        } as Report;
    }

    function setupReports(reports: Report[]) {
        onyxData[ONYXKEYS.COLLECTION.REPORT] = Object.fromEntries(reports.map((r) => [`${ONYXKEYS.COLLECTION.REPORT}${r.reportID}`, r]));
    }

    function makeSnapshotWithTotal(count: number, total: number): SearchResults {
        const results = makeSearchResultsWithCount(count);
        return {...results, search: {...results.search, total, currency: CONST.CURRENCY.USD}};
    }

    beforeEach(() => {
        mockedIsPaidGroupPolicy.mockReturnValue(true);
        setupPolicies([makeCorporatePolicy({id: 'policy_1'})]);
    });

    it('keeps the approval row visible after the last outstanding report is approved offline', () => {
        setupReports([makeReport()]);
        setupApprovalSnapshot(makeSnapshotWithTotal(2, 10000));
        const {result, rerender} = renderHook(() => useYourSpendData());
        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.READY);

        mockedUseNetwork.mockReturnValue(networkState(true));
        setupReports([makeReport({stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED})]);
        setupApprovalSnapshot(WIPED_SNAPSHOT);
        rerender(undefined);

        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.READY);
        expect(result.current.approvalTotals.total).toBe(10000);
    });

    it('does not add the payment row while offline when it was empty online', () => {
        setupPaymentSnapshot(makeSearchResultsWithCount(0));
        const {result, rerender} = renderHook(() => useYourSpendData());
        expect(result.current.paymentRowState).toBe(YOUR_SPEND_ROW_STATE.HIDDEN_EMPTY);

        mockedUseNetwork.mockReturnValue(networkState(true));
        setupPaymentSnapshot(makeSnapshotWithTotal(1, 5000));
        rerender(undefined);

        expect(result.current.paymentRowState).toBe(YOUR_SPEND_ROW_STATE.HIDDEN_EMPTY);
    });

    it('keeps the last online total when the snapshot value changes offline', () => {
        setupApprovalSnapshot(makeSnapshotWithTotal(2, 10000));
        const {result, rerender} = renderHook(() => useYourSpendData());
        expect(result.current.approvalTotals.total).toBe(10000);

        mockedUseNetwork.mockReturnValue(networkState(true));
        setupApprovalSnapshot(makeSnapshotWithTotal(3, 77700));
        rerender(undefined);

        expect(result.current.approvalTotals.total).toBe(10000);
    });

    it('releases the freeze once back online', () => {
        setupApprovalSnapshot(makeSnapshotWithTotal(2, 10000));
        const {result, rerender} = renderHook(() => useYourSpendData());

        mockedUseNetwork.mockReturnValue(networkState(true));
        setupApprovalSnapshot(makeSnapshotWithTotal(3, 77700));
        rerender(undefined);
        expect(result.current.approvalTotals.total).toBe(10000);

        mockedUseNetwork.mockReturnValue(networkState(false));
        rerender(undefined);
        expect(result.current.approvalTotals.total).toBe(77700);
    });

    it('falls through to the live state when the app starts offline with no prior online result', () => {
        mockedUseNetwork.mockReturnValue(networkState(true));
        setupApprovalSnapshot(undefined);
        const {result} = renderHook(() => useYourSpendData());
        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.HIDDEN_EMPTY);
    });

    it('does not replay a LOADING state offline, which would leave the row stuck in a skeleton', () => {
        setupApprovalSnapshot(undefined);
        const {result, rerender} = renderHook(() => useYourSpendData());
        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.LOADING);

        mockedUseNetwork.mockReturnValue(networkState(true));
        setupApprovalSnapshot(makeSnapshotWithTotal(2, 10000));
        rerender(undefined);

        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.READY);
    });

    it('drops the frozen approval row when the query hash changes', () => {
        const APPROVAL_QUERY_B = `type:expense status:outstanding from:${ACCOUNT_ID} reimbursable:yes policyID:other_policy`;

        setupApprovalSnapshot(makeSnapshotWithTotal(2, 10000));
        const {result, rerender} = renderHook(() => useYourSpendData());
        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.READY);

        // The user's paid-workspace set changes while offline, so the frozen total belongs to a query
        // that is no longer being rendered.
        mockedUseNetwork.mockReturnValue(networkState(true));
        mockedBuildAwaitingApprovalQuery.mockReturnValue(APPROVAL_QUERY_B);
        rerender(undefined);

        expect(result.current.approvalRowState).not.toBe(YOUR_SPEND_ROW_STATE.READY);
    });

    it('hides the approval row offline when the workspace no longer has an approval flow', () => {
        setupApprovalSnapshot(makeSnapshotWithTotal(2, 10000));
        const {result, rerender} = renderHook(() => useYourSpendData());
        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.READY);

        mockedUseNetwork.mockReturnValue(networkState(true));
        mockedIsPaidGroupPolicy.mockReturnValue(false);
        rerender(undefined);

        expect(result.current.approvalRowState).toBe(YOUR_SPEND_ROW_STATE.HIDDEN);
    });
});

// policy subscription

describe('useYourSpendData — policy subscription', () => {
    /** Runs the selector the hook subscribed to the policy collection with, as `useOnyx` does on every policy write. */
    function selectFromPolicies(policies: Policy[]): unknown {
        const policyCall = mockUseOnyx.mock.calls.find(([key]) => key === ONYXKEYS.COLLECTION.POLICY);
        const selector = policyCall?.[1]?.selector;
        if (!selector) {
            throw new Error('Expected the policy collection to be read through a selector');
        }
        return selector(Object.fromEntries(policies.map((policy) => [`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy])));
    }

    beforeEach(() => {
        mockedIsPaidGroupPolicy.mockImplementation((policy) => policy?.type !== CONST.POLICY.TYPE.PERSONAL);
    });

    it('selects the same value when a policy field the rows do not read changes', () => {
        // Given Home has subscribed to the policies
        const policy = makeCorporatePolicy();
        setupPolicies([policy]);
        renderHook(() => useYourSpendData());

        // When the workspace is renamed, as any unrelated policy update does
        const before = selectFromPolicies([policy]);
        const after = selectFromPolicies([{...policy, name: 'Renamed workspace'}]);

        // Then the selected value is deep-equal, so useOnyx doesn't render Home
        expect(after).toEqual(before);
    });

    it('selects the workspace when it becomes a paid group workspace', () => {
        // Given the user only has a personal workspace
        const policy = makeCorporatePolicy({type: CONST.POLICY.TYPE.PERSONAL});
        setupPolicies([policy]);
        renderHook(() => useYourSpendData());

        // When the workspace is upgraded to a paid group workspace
        const before = selectFromPolicies([policy]);
        const after = selectFromPolicies([{...policy, type: CONST.POLICY.TYPE.TEAM}]);

        // Then the "Awaiting approval" row becomes applicable and is scoped to that workspace
        expect(before).toEqual(expect.objectContaining({isApprovalApplicable: false, paidGroupPolicyIDs: []}));
        expect(after).toEqual(expect.objectContaining({isApprovalApplicable: true, paidGroupPolicyIDs: [policy.id]}));
    });
});
