import type {TransactionMonthGroupListItemType} from '@components/Search/SearchList/ListItem/types';
import type {SearchQueryJSON} from '@components/Search/types';

import {getGroupPendingDeleteOnyxUpdate, getSearchOnyxUpdate, shouldOptimisticallyUpdateSearch} from '@libs/actions/IOU/SearchUpdate';
import initOnyxDerivedValues from '@libs/actions/OnyxDerived';
import '@libs/actions/IOU/MoneyRequest';
import type * as PolicyUtils from '@libs/PolicyUtils';
import type * as SearchQueryUtils from '@libs/SearchQueryUtils';
import * as SearchSuggestionUtils from '@libs/SearchSuggestionUtils';
import {buildSpecificGroupQuery, isTransactionMatchWithGroupItem} from '@libs/SearchUIUtils';
import {hasMissingSmartscanFields} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import {buildCannedSearchQuery, buildSearchQueryJSON, getCurrentSearchQueryJSON} from '@src/libs/SearchQueryUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardList, Policy, Report, ReportAction, Transaction} from '@src/types/onyx';
import type {SearchMemberGroup, SearchResultDataType} from '@src/types/onyx/SearchResults';

import type {NullishDeep, OnyxEntry, OnyxUpdate} from 'react-native-onyx';

import {personalAndWorkspaceCardListSelector} from '@selectors/Card';
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import Onyx from 'react-native-onyx';

import currencyList from '../../unit/currencyList.json';
import createRandomPolicy from '../../utils/collections/policies';
import {createRandomReport} from '../../utils/collections/reports';
import createRandomTransaction from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';
import getOnyxValue from '../../utils/getOnyxValue';
import {getGlobalFetchMock} from '../../utils/TestHelper';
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
    isPaidGroupPolicy: jest.fn().mockReturnValue(true),
    isPolicyOwner: jest.fn().mockImplementation((policy?: OnyxEntry<Policy>, currentUserAccountID?: number) => !!currentUserAccountID && policy?.ownerAccountID === currentUserAccountID),
}));

const RORY_EMAIL = 'rory@expensifail.com';
const RORY_ACCOUNT_ID = 3;
const CARD_ID = 999;

OnyxUpdateManager();
describe('actions/IOU', () => {
    it.each([
        ['yes', true, true],
        ['no', true, false],
        ['yes', false, false],
        ['no', false, false],
        ['yes', undefined, true],
        ['no', undefined, false],
    ])('checks reimbursable:%s against the expense value %s before matching a shortcut', (value, reimbursable, expected) => {
        // Given a draft in the selected workspace and a query whose similar hash ignores reimbursable values.
        const query = buildSearchQueryJSON(`type:expense groupBy:from status:drafts,outstanding reimbursable:${value} policyID:5678`);
        if (!query) {
            throw new Error('Expected a valid reimbursable query');
        }
        const report: Report = {
            ...createRandomReport(2),
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID: '5678',
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };
        const transaction = {...createRandomTransaction(1), reimbursable};

        // When the optimistic matcher evaluates the actual expense rather than only its shortcut hash.
        const matches = shouldOptimisticallyUpdateSearch(query, report, false, RORY_ACCOUNT_ID, transaction);

        // Then a reimbursable expense cannot enter a non-reimbursable search, including when the default is implicit.
        expect(matches).toBe(expected);
    });

    it.each([
        ['from:3 policyID:5678', true],
        ['from:3 policyID:9999', false],
        ['from:3 policyID!=5678', false],
        ['from:3 policyID!=9999', true],
        ['from:3 policyID:5678 policyID!=9999', true],
        ['from!=3 policyID:5678', false],
        ['from:3 policyID:5678 category:Travel', false],
    ])('keeps Submit eligibility scoped by %s', (filters, expected) => {
        // Given a draft in workspace 5678 and a Submit search with independently checked filters.
        const query = buildSearchQueryJSON(`type:expense-report action:submit ${filters}`);
        if (!query) {
            throw new Error('Expected a valid Submit query');
        }
        const report: Report = {
            ...createRandomReport(2),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: RORY_ACCOUNT_ID,
            policyID: '5678',
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };

        // When shortcut matching follows workspace and owner validation.
        const matches = shouldOptimisticallyUpdateSearch(query, report, false, RORY_ACCOUNT_ID);

        // Then a matching workspace does not hide the draft or bypass another restrictive filter.
        expect(matches).toBe(expected);
    });

    it.each([
        ['from:3', true],
        ['from:200', false],
        ['from:3,200', true],
        ['from!=3', false],
        ['from:200 from!=200', false],
    ])('does not let the Submit shortcut bypass %s', (from, expected) => {
        // Given a draft owned by the acting user and a Submit search with its own From clauses.
        const query = buildSearchQueryJSON(`type:expense-report action:submit ${from}`);
        if (!query) {
            throw new Error('Expected a valid Submit query');
        }
        const report: Report = {
            ...createRandomReport(2),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: RORY_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };

        // When shortcut eligibility is evaluated, its shared shape cannot replace the actual From values.
        const matches = shouldOptimisticallyUpdateSearch(query, report, false, RORY_ACCOUNT_ID);

        // Then only the owner's matching searches receive the draft.
        expect(matches).toBe(expected);
    });

    it.each([
        {cards: createMock<CardList>({[CARD_ID]: {cardID: CARD_ID, accountID: 200, bank: CONST.EXPENSIFY_CARD.BANK}}), expectedOwner: 200},
        {cards: {}, expectedOwner: 400},
        {cards: undefined, expectedOwner: 400},
    ])('uses caller cards without a global subscription, with owner $expectedOwner', async ({cards, expectedOwner}) => {
        // Given global cards have a different holder, while the caller may have newer cards or an explicitly empty list.
        await Onyx.set(ONYXKEYS.CARD_LIST, {[CARD_ID]: {cardID: CARD_ID, accountID: 300, bank: CONST.EXPENSIFY_CARD.BANK}});
        await waitForBatchedUpdates();
        const query = buildSearchQueryJSON(`type:expense from:${expectedOwner}`);
        if (!query) {
            throw new Error('Expected a valid cardholder query');
        }
        jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(query);
        jest.mocked(buildCannedSearchQuery).mockReturnValue('');

        // When Search updates a moved card expense whose actor and report owner also differ.
        const result = getSearchOnyxUpdate({
            transaction: {...createRandomTransaction(1), cardID: CARD_ID},
            participant: {accountID: RORY_ACCOUNT_ID},
            currentUserPersonalDetails: createMock({accountID: RORY_ACCOUNT_ID}),
            iouReport: {
                ...createRandomReport(2),
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: 500,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            },
            iouAction: createMock<ReportAction>({actorAccountID: 400}),
            cardList: cards,
            transactionThreadReportID: undefined,
        });

        // Then only provided cards determine the holder, with the existing actor fallback when no card is supplied.
        expect(result?.optimisticData.some((update) => update.key === `${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}`)).toBe(true);
    });

    it('uses workspace-only cardholders from the caller combined card list', async () => {
        // Given the card exists only on a workspace feed, and its holder differs from the actor and report owner
        await Onyx.set(ONYXKEYS.CARD_LIST, {});
        const workspaceCards = {
            [CARD_ID]: createMock<CardList[string]>({cardID: CARD_ID, accountID: 200, bank: CONST.EXPENSIFY_CARD.BANK}),
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}5678_feed`, workspaceCards);
        await waitForBatchedUpdates();
        const query = buildSearchQueryJSON('type:expense from:200');
        if (!query) {
            throw new Error('Expected a valid cardholder query');
        }
        jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(query);
        jest.mocked(buildCannedSearchQuery).mockReturnValue('');

        // When a non-React expense action receives the same combined cards as its UI caller.
        const result = getSearchOnyxUpdate({
            cardList: personalAndWorkspaceCardListSelector({}, {[`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}5678_feed`]: workspaceCards}),
            transaction: {...createRandomTransaction(1), cardID: CARD_ID},
            participant: {accountID: RORY_ACCOUNT_ID},
            currentUserPersonalDetails: createMock({accountID: RORY_ACCOUNT_ID}),
            iouReport: {...createRandomReport(2), type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID: 500, stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN},
            iouAction: createMock<ReportAction>({actorAccountID: 400}),
            transactionThreadReportID: undefined,
        });

        // Then the holder's Search receives the expense without reading the removed derived key
        expect(result?.optimisticData.some((update) => update.key === `${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}`)).toBe(true);
    });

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
        global.fetch = getGlobalFetchMock();
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('shouldOptimisticallyUpdateSearch', () => {
        it.each<[string, boolean]>([
            ['from:200', true],
            ['from:3', false],
            ['from!=200', false],
            ['from!=3', true],
            ['from:200 from!=3', true],
            ['from!=3 from:200', true],
            ['from:200 from!=200', false],
            ['from!=3,200', false],
            ['from:3,200', true],
            ['from:200 category:Travel', false],
        ])('matches the report owner rather than the acting admin for %s', (filters, expected) => {
            // Given an admin updating an employee's report, the displayed From user is the employee.
            const report = {
                ...createRandomReport(2),
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: 200,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            const query = buildSearchQueryJSON(`type:expense-report ${filters}`);
            if (!query) {
                throw new Error('Expected a valid report query');
            }

            // When the admin's account differs from the report owner
            const matches = shouldOptimisticallyUpdateSearch(query, report, false, RORY_ACCOUNT_ID);

            // Then inclusions and exclusions describe the report owner without bypassing other filters.
            expect(matches).toBe(expected);
        });

        it('does not guess an unknown report owner when matching From exclusions', () => {
            // Given a partially loaded report, the acting admin is not proof of its owner.
            const report = {...createRandomReport(2), type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID: undefined};
            const query = buildSearchQueryJSON('type:expense-report from!=200');
            if (!query) {
                throw new Error('Expected a valid report query');
            }

            // When an exclusion cannot be checked against an authoritative owner
            const matches = shouldOptimisticallyUpdateSearch(query, report, false, RORY_ACCOUNT_ID);

            // Then Search waits for server data rather than admitting an unknown owner.
            expect(matches).toBe(false);
        });

        describe.each([CONST.SEARCH.DATA_TYPES.EXPENSE, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, CONST.SEARCH.DATA_TYPES.INVOICE])('%s repeated status filters', (type) => {
            it.each<[string, boolean, boolean]>([
                ['status:drafts,approved status!=drafts', false, true],
                ['status!=drafts status:drafts,approved', false, true],
                ['status:drafts,approved status:approved', false, true],
                ['status:approved status:drafts,approved', false, true],
                ['status!=paid status!=drafts', false, true],
                ['status!=drafts status!=paid', false, true],
                ['status:drafts status!=approved', true, false],
                ['status!=approved status:drafts', true, false],
                ['status:drafts status:approved', false, false],
                ['status:invalid status:approved', false, true],
                ['status:approved status:invalid', false, true],
                ['status:invalid status!=approved', true, false],
                ['status:invalid status:invalid', true, true],
            ])('applies every clause in %s', (filters, matchesDraft, matchesApproved) => {
                // Given separate status clauses, a match in the first clause must not bypass a later exclusion.
                const query = buildSearchQueryJSON(`type:${type} from:${RORY_ACCOUNT_ID} ${filters}`);
                if (!query) {
                    throw new Error('Expected a valid status query');
                }
                const draft = {
                    ...createRandomReport(2),
                    ownerAccountID: RORY_ACCOUNT_ID,
                    type: type === CONST.SEARCH.DATA_TYPES.INVOICE ? CONST.REPORT.TYPE.INVOICE : CONST.REPORT.TYPE.EXPENSE,
                    stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                };
                const approved = {...draft, stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED};
                const transaction = createRandomTransaction(1);

                // When both report states are checked through the shared optimistic Search helper
                const draftMatches = shouldOptimisticallyUpdateSearch(query, draft, type === CONST.SEARCH.DATA_TYPES.INVOICE, RORY_ACCOUNT_ID, transaction);
                const approvedMatches = shouldOptimisticallyUpdateSearch(query, approved, type === CONST.SEARCH.DATA_TYPES.INVOICE, RORY_ACCOUNT_ID, transaction);

                // Then all clauses agree, regardless of their order, while invalid statuses retain their existing behavior.
                expect(draftMatches).toBe(matchesDraft);
                expect(approvedMatches).toBe(matchesApproved);
            });
        });

        it('keeps status exclusions distinct from negated value matching for incomplete reports', () => {
            // Given a cached report whose status has not loaded, no recognized expense status matches yet.
            const report = {...createRandomReport(2), type: CONST.REPORT.TYPE.EXPENSE, stateNum: undefined, statusNum: undefined};
            const excludedPaid = buildSearchQueryJSON('type:expense-report status!=paid');
            const ignoredInvalidStatus = buildSearchQueryJSON('type:expense-report status:invalid');
            if (!excludedPaid || !ignoredInvalidStatus) {
                throw new Error('Expected valid status queries');
            }

            // When checking a valid exclusion and an unknown positive status
            const matchesExclusion = shouldOptimisticallyUpdateSearch(excludedPaid, report, false, RORY_ACCOUNT_ID);
            const matchesUnknownStatus = shouldOptimisticallyUpdateSearch(ignoredInvalidStatus, report, false, RORY_ACCOUNT_ID);

            // Then the exclusion still requires a recognized remaining status, while unknown positive values are ignored.
            expect(matchesExclusion).toBe(false);
            expect(matchesUnknownStatus).toBe(true);
        });

        it.each([
            ['date:2026-12-31', true],
            ['date:2026-12-30', false],
            ['date>=2026-12-31', true],
            ['date>2026-12-31', false],
            ['date<=2026-12-31', true],
            ['date<2026-12-31', false],
            ['date:2026-12-30,2026-12-31', true],
            ['date!=2026-12-30,2026-12-31', false],
            ['date>=2026-12-31 date<2027-01-01', true],
            ['date>=2026-12-31 date<2026-12-31', false],
            ['to:300,400', true],
            ['to!=300,400', false],
            ['to:300 to!=400 date:2026-12-31', true],
            ['to:300 to:400', false],
        ])('checks report date and recipient clauses without using expense data: %s', (filters, expected) => {
            // Given a report created at the UTC day boundary and an expense with a different date.
            const report = {
                ...createRandomReport(2),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                created: '2026-12-31 00:30:00',
                managerID: 300,
            };
            const transaction = {...createRandomTransaction(1), created: '2026-12-30'};
            const query = buildSearchQueryJSON(`type:expense-report ${filters}`);
            if (!query) {
                throw new Error('Expected a valid report query');
            }

            // When the report is added to an offline Search snapshot.
            const shouldUpdate = shouldOptimisticallyUpdateSearch(query, report, false, RORY_ACCOUNT_ID, transaction);

            // Then all clauses match the report itself, including exclusion and repeated filters.
            expect(shouldUpdate).toBe(expected);
        });

        it.each([
            ['2026-12-31T16:30:00Z', '2026-12-31 16:30:00', 'date:this-year', true],
            ['2026-12-31T16:30:00Z', '2026-12-31 16:30:00', 'date:last-year', false],
            ['2026-12-31T16:30:00Z', '2026-12-31 16:30:00', 'date!=this-year', false],
            ['2026-12-31T16:30:00Z', '2026-12-31 16:30:00', 'date!=last-year', true],
            ['2026-12-31T16:30:00Z', '2026-12-31 16:30:00', 'date:year-to-date', true],
            ['2026-12-31T16:30:00Z', '2026-12-31 16:30:00', 'date:this-year date<2027-01-01', true],
            ['2026-12-31T16:30:00Z', '2026-12-31 16:30:00', 'date:this-year date>=2027-01-01', false],
            ['2026-12-31T16:30:00Z', '2026-12-02 00:00:00', 'date:last-30-days', true],
            ['2026-12-31T16:30:00Z', '2026-01-01 00:00:00', 'date:last-12-months', true],
            ['2027-01-01T00:30:00Z', '2027-01-01 00:30:00', 'date:this-year', true],
            ['2027-01-01T00:30:00Z', '2026-12-31 23:30:00', 'date:last-year', true],
            ['2026-03-31T16:30:00Z', '2026-03-31 16:30:00', 'date:this-month', true],
            ['2026-03-31T16:30:00Z', '2026-03-31 16:30:00', 'date:this-quarter', true],
            ['2027-01-03T00:30:00Z', '2027-01-03 00:30:00', 'date:this-week', true],
            ['2027-01-03T00:30:00Z', '2027-01-03 00:30:00', 'date:last-week', false],
            ['2026-12-31T16:30:00Z', '2026-12-31 16:30:00', 'date:2026-12-31', true],
            ['2026-12-31T16:30:00Z', '2026-12-31 16:30:00', 'date:2027-01-01', false],
        ])('matches report UTC dates across device calendar boundaries: %s, %s, %s', (now, created, filter, expected) => {
            // Given report dates are stored in UTC, even when the device has crossed a week, month, quarter or year boundary.
            jest.useFakeTimers({now: new Date(now)});
            try {
                const report = {
                    ...createRandomReport(2),
                    type: CONST.REPORT.TYPE.EXPENSE,
                    stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                    created,
                };
                const query = buildSearchQueryJSON(`type:expense-report ${filter}`);
                if (!query) {
                    throw new Error('Expected a valid report date query');
                }

                // When the report is matched for an optimistic offline update.
                const matches = shouldOptimisticallyUpdateSearch(query, report, false, RORY_ACCOUNT_ID);

                // Then presets and explicit dates use the same calendar as the report timestamp.
                expect(matches).toBe(expected);
            } finally {
                jest.useRealTimers();
            }
        });

        it.each(['2026-12-31T16:30:00Z', '2027-01-01T00:30:00Z'])('keeps other Search date ranges in the device calendar at %s', (now) => {
            // Given the shared helper also serves Search views whose calendar must remain local.
            jest.useFakeTimers({now: new Date(now)});
            try {
                const query = buildSearchQueryJSON('type:expense date:this-year');
                if (!query) {
                    throw new Error('Expected a valid expense date query');
                }

                // When no report-specific reference date is passed.
                const range = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils').getDateFilterRange(query);

                // Then the existing default behavior is unchanged even when local and UTC years differ.
                const localYear = new Date().getFullYear();
                expect(range).toEqual({start: `${localYear}-01-01`, end: `${localYear}-12-31`});
            } finally {
                jest.useRealTimers();
            }
        });

        it.each(['date!=2026-12-30', 'to!=400'])('does not admit incomplete reports through a negative %s filter', (filter) => {
            // Given a report whose date and recipient have not loaded yet.
            const report = {
                ...createRandomReport(2),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                created: undefined,
                managerID: undefined,
            };
            const query = buildSearchQueryJSON(`type:expense-report ${filter}`);
            if (!query) {
                throw new Error('Expected a valid report query');
            }

            // When checking a negative filter without the report field.
            const shouldUpdate = shouldOptimisticallyUpdateSearch(query, report, false, RORY_ACCOUNT_ID);

            // Then unknown data is not mistaken for a matching report.
            expect(shouldUpdate).toBe(false);
        });

        describe.each([CONST.SEARCH.DATA_TYPES.EXPENSE, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, CONST.SEARCH.DATA_TYPES.INVOICE])('%s workspace filters', (type) => {
            it.each<[string, string | undefined, boolean]>([
                ['policyID:5678', '5678', true],
                ['policyID:9999', '5678', false],
                ['policyID!=9999 policyID!=5678', '5678', false],
                ['policyID!=5678 policyID!=9999', '5678', false],
                ['policyID:5678 policyID!=5678', '5678', false],
                ['policyID:5678 policyID!=9999', '5678', true],
                ['policyID!=9999 policyID:5678', '5678', true],
                ['policyID!=9999 policyID:8888', '5678', false],
                ['policyID:5678,9999', '5678', true],
                ['policyID!=5678,9999', '5678', false],
                [`from:${RORY_ACCOUNT_ID} policyID:5678`, '5678', true],
                [`from:${RORY_ACCOUNT_ID} policyID!=9999`, '5678', true],
                [`from:${RORY_ACCOUNT_ID + 1} policyID:5678`, '5678', false],
                [`from:${RORY_ACCOUNT_ID} policyID:5678 category:Travel`, '5678', false],
                [`-from:${RORY_ACCOUNT_ID + 1}`, '5678', true],
                [`from!=${RORY_ACCOUNT_ID + 1}`, '5678', true],
                [`from!=${RORY_ACCOUNT_ID}`, '5678', false],
                [`from!=${RORY_ACCOUNT_ID + 1},${RORY_ACCOUNT_ID + 2}`, '5678', true],
                [`from!=${RORY_ACCOUNT_ID + 1},${RORY_ACCOUNT_ID}`, '5678', false],
                [`from!=${RORY_ACCOUNT_ID + 1} from!=${RORY_ACCOUNT_ID + 2}`, '5678', true],
                [`from:${RORY_ACCOUNT_ID} from!=${RORY_ACCOUNT_ID + 1}`, '5678', true],
                [`from!=${RORY_ACCOUNT_ID + 1} from:${RORY_ACCOUNT_ID}`, '5678', true],
                [`from:${RORY_ACCOUNT_ID} from!=${RORY_ACCOUNT_ID}`, '5678', false],
                [`from:${RORY_ACCOUNT_ID},${RORY_ACCOUNT_ID + 1}`, '5678', true],
                [`from!=${RORY_ACCOUNT_ID + 1} policyID:5678 status:drafts`, '5678', true],
                [`from!=${RORY_ACCOUNT_ID + 1} policyID:9999`, '5678', false],
                [`from!=${RORY_ACCOUNT_ID + 1} status:approved`, '5678', false],
                [`from!=${RORY_ACCOUNT_ID + 1} category:Travel`, '5678', false],
                ['policyID!=9999', undefined, true],
                ['policyID:5678', undefined, false],
                ['policyID!=9999 policyID:5678', undefined, false],
            ])('evaluates every clause in %s for policy %s', (filters, policyID, expected) => {
                // Given a real parsed query, exclusions and inclusions must agree for every search type.
                const query = buildSearchQueryJSON(`type:${type} ${filters}`);
                if (!query) {
                    throw new Error('Expected a valid workspace query');
                }
                const report = {
                    ...createRandomReport(2),
                    ownerAccountID: RORY_ACCOUNT_ID,
                    type: type === CONST.SEARCH.DATA_TYPES.INVOICE ? CONST.REPORT.TYPE.INVOICE : CONST.REPORT.TYPE.EXPENSE,
                    stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                    policyID,
                };

                // When the shared helper decides whether Search can display the optimistic item
                const shouldUpdate = shouldOptimisticallyUpdateSearch(query, report, type === CONST.SEARCH.DATA_TYPES.INVOICE, RORY_ACCOUNT_ID, createRandomTransaction(1));

                // Then matching From filters stay eligible without bypassing any workspace or restrictive filter.
                expect(shouldUpdate).toBe(expected);
            });
        });

        it.each([
            ['merchant:Unique', true],
            ['merchant:unique', true],
            ['merchant:Other', false],
            ['merchant="Unique merchant"', true],
            ['merchant=Unique', false],
            ['merchant!=Other', true],
            ['merchant!="Unique merchant"', false],
            ['merchant:Other,Unique', true],
            ['merchant:Other,Elsewhere', false],
            ['merchant!="Unique merchant",Other', false],
            ['merchant!=Other,Elsewhere', true],
            ['merchant:Unique merchant:merchant', true],
            ['merchant:Unique merchant:Other', false],
            [`merchant:Unique from:${RORY_ACCOUNT_ID} footer-currency:EUR`, true],
            ['merchant:Unique category:Travel', false],
            ['merchant:Unique policyID:other', false],
            ['merchant:Unique status:paid', false],
        ])('evaluates merchant filters before inserting optimistic expenses: %s', (filters, expected) => {
            // Given a pending expense and the actual parsed merchant query, including its operators and clause groups
            const transaction = {...createRandomTransaction(1), merchant: 'Unique merchant', modifiedMerchant: undefined};
            const queryJSON = buildSearchQueryJSON(`type:expense ${filters}`);
            if (!queryJSON) {
                throw new Error('Expected a valid merchant query');
            }

            // When deciding whether to insert the expense without waiting for the server
            const shouldUpdate = shouldOptimisticallyUpdateSearch(queryJSON, undefined, false, RORY_ACCOUNT_ID, transaction);

            // Then matching merchants are admitted without bypassing other restrictive filters
            expect(shouldUpdate).toBe(expected);
        });

        it('inserts an expense on a Submitted and Closed report into the Done search', () => {
            // Given a report that a canceled payment on a policy with optional approval left Submitted and Closed
            const queryJSON = buildSearchQueryJSON('type:expense status:done');
            if (!queryJSON) {
                throw new Error('Expected a valid status query');
            }
            const iouReport = {...createRandomReport(1, undefined), stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.CLOSED};

            // When deciding whether to insert an expense on that report without waiting for the server
            const shouldUpdate = shouldOptimisticallyUpdateSearch(queryJSON, iouReport, false, RORY_ACCOUNT_ID);

            // Then it is inserted, because the server returns Submitted and Closed reports for status:done
            expect(shouldUpdate).toBe(true);
        });

        it('matches the edited merchant and requires a transaction to evaluate merchant filters', () => {
            // Given a transaction whose merchant was edited to match the active filter
            const queryJSON = buildSearchQueryJSON('type:expense merchant:Unique');
            if (!queryJSON) {
                throw new Error('Expected a valid merchant query');
            }
            const transaction = {...createRandomTransaction(1), merchant: 'Other', modifiedMerchant: 'Unique'};

            // When evaluating the edited merchant rather than its original value
            const shouldUpdate = shouldOptimisticallyUpdateSearch(queryJSON, undefined, false, RORY_ACCOUNT_ID, transaction);

            // Then the edit matches, while an unknown transaction is not inserted
            expect(shouldUpdate).toBe(true);
            expect(shouldOptimisticallyUpdateSearch(queryJSON, undefined, false, RORY_ACCOUNT_ID)).toBe(false);
        });

        it('puts a new expense on "My expenses" even when the query carries a Spend footer selection', () => {
            const transaction = {...createRandomTransaction(1)};
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: RORY_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            // Given "My expenses", whose only filter is the current user
            const myExpenses = buildSearchQueryJSON(`type:expense from:${RORY_ACCOUNT_ID}`);
            expect(myExpenses && shouldOptimisticallyUpdateSearch(myExpenses, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();

            // Then a footer selection alongside it changes nothing: it picks which figures the footer prints, it does
            // not narrow the rows, and offline the server's answer never comes to correct the list
            const withFooterCurrency = buildSearchQueryJSON(`type:expense from:${RORY_ACCOUNT_ID} footer-currency:EUR`);
            expect(withFooterCurrency && shouldOptimisticallyUpdateSearch(withFooterCurrency, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();

            const withEveryFooterSelection = buildSearchQueryJSON(`type:expense from:${RORY_ACCOUNT_ID} footer-count:reports footer-total:billable footer-currency:EUR`);
            expect(withEveryFooterSelection && shouldOptimisticallyUpdateSearch(withEveryFooterSelection, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();

            // While a filter that does narrow the rows still keeps the expense off the list
            const someoneElsesExpenses = buildSearchQueryJSON(`type:expense from:${RORY_ACCOUNT_ID + 1} footer-currency:EUR`);
            expect(someoneElsesExpenses && shouldOptimisticallyUpdateSearch(someoneElsesExpenses, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeFalsy();

            const narrowedByCategory = buildSearchQueryJSON(`type:expense from:${RORY_ACCOUNT_ID} category:Travel footer-currency:EUR`);
            expect(narrowedByCategory && shouldOptimisticallyUpdateSearch(narrowedByCategory, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeFalsy();
        });

        it('includes matching drafts with a From filter, with or without a Spend footer selection', () => {
            // Given an open expense owned by the current user, a matching status must not make its From filter restrictive.
            const transaction = {...createRandomTransaction(1)};
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            // When filtering the current user's drafts with or without a footer display setting
            const myDrafts = buildSearchQueryJSON(`type:expense from:${RORY_ACCOUNT_ID} status:drafts`);
            const myDraftsWithFooterSelection = buildSearchQueryJSON(`type:expense from:${RORY_ACCOUNT_ID} status:drafts footer-currency:EUR`);

            // Then both queries include the draft because its status has already been checked.
            expect(myDrafts && shouldOptimisticallyUpdateSearch(myDrafts, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();
            expect(myDraftsWithFooterSelection && shouldOptimisticallyUpdateSearch(myDraftsWithFooterSelection, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();
        });

        it('when the current hash is submit action query it should only return true if the iou report is in draft state', () => {
            const transaction = {
                ...createRandomTransaction(1),
            };
            const currentSearchQueryJSON = createMock<SearchQueryJSON>({
                type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                filters: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                    left: {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                        left: CONST.SEARCH.SYNTAX_FILTER_KEYS.ACTION,
                        right: 'submit',
                    },
                    right: {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                        left: 'from',
                        right: '20671314',
                    },
                },
                inputQuery: 'sortBy:date sortOrder:desc type:expense-report action:submit from:20671314',
                flatFilters: [
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.ACTION,
                        filters: [
                            {
                                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                                value: 'submit',
                            },
                        ],
                    },
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM,
                        filters: [
                            {
                                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                                value: '20671314',
                            },
                        ],
                    },
                ],
                hash: 939629734,
                recentSearchHash: 1023339253,
                similarSearchHash: 1855682507,
            });
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                ownerAccountID: 20671314,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            // When the report is in draft status it should return true
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();

            // If the report is not in draft state it should return false
            iouReport.stateNum = CONST.REPORT.STATE_NUM.SUBMITTED;
            iouReport.statusNum = CONST.REPORT.STATUS_NUM.SUBMITTED;
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeFalsy();
        });

        it('when the current hash is approve action query it should only return true if the iou report is in outstanding state', () => {
            const transaction = {
                ...createRandomTransaction(1),
            };
            const currentSearchQueryJSON = createMock<SearchQueryJSON>({
                type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                filters: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                    left: {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                        left: CONST.SEARCH.SYNTAX_FILTER_KEYS.ACTION,
                        right: 'approve',
                    },
                    right: {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                        left: 'to',
                        right: '20671314',
                    },
                },
                flatFilters: [
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.ACTION,
                        filters: [
                            {
                                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                                value: 'approve',
                            },
                        ],
                    },
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.TO,
                        filters: [
                            {
                                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                                value: '20671314',
                            },
                        ],
                    },
                ],
                hash: 1685631874,
                inputQuery: 'sortBy:date sortOrder:desc type:expense-report action:approve to:20671314',
                recentSearchHash: 244251677,
                similarSearchHash: 1539858783,
            });
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                managerID: 20671314,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            // When the report is in draft status it should return false
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeFalsy();

            // If the report is in outstanding state it should return true
            iouReport.stateNum = CONST.REPORT.STATE_NUM.SUBMITTED;
            iouReport.statusNum = CONST.REPORT.STATUS_NUM.SUBMITTED;
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();
        });

        it('when the current hash is unapproved cash action query it should only return true if the iou report is in either draft or outstanding state', () => {
            const transaction = {
                ...createRandomTransaction(1),
                reimbursable: true,
            };
            const currentSearchQueryJSON = createMock<SearchQueryJSON>({
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                groupBy: CONST.SEARCH.GROUP_BY.FROM,
                filters: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                    left: {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                        left: CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
                        right: [CONST.SEARCH.STATUS.EXPENSE.DRAFTS, CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING],
                    },
                    right: {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                        left: 'reimbursable',
                        right: 'yes',
                    },
                },
                flatFilters: [
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
                        filters: [
                            {
                                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                                value: CONST.SEARCH.STATUS.EXPENSE.DRAFTS,
                            },
                            {
                                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                                value: CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING,
                            },
                        ],
                    },
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.REIMBURSABLE,
                        filters: [
                            {
                                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                                value: 'yes',
                            },
                        ],
                    },
                ],
                hash: 1967417738,
                inputQuery: 'sortBy:date sortOrder:desc type:expense groupBy:from status:drafts,outstanding reimbursable:yes',
                recentSearchHash: 1043581824,
                similarSearchHash: 1832274510,
            });

            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            // When the report is in draft status it should return true
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();

            // If the report is in approved state it should return false
            iouReport.stateNum = CONST.REPORT.STATE_NUM.APPROVED;
            iouReport.statusNum = CONST.REPORT.STATUS_NUM.APPROVED;
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, iouReport, false, RORY_ACCOUNT_ID, transaction)).toBeFalsy();
        });

        it('when the current hash includes a policyID filter it should only return true if the iou report matches the policyID filter', () => {
            const transaction = {
                ...createRandomTransaction(1),
            };
            const policyID = '12345';
            const currentSearchQueryJSON = createMock<SearchQueryJSON>({
                type: 'expense',
                sortBy: 'date',
                sortOrder: 'desc',
                filters: {operator: 'eq', left: 'policyID', right: policyID},
                inputQuery: `type:expense sortBy:date sortOrder:desc policyID:${policyID}`,
                flatFilters: [
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
                        filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: policyID}],
                    },
                ],
                hash: 591785022,
                recentSearchHash: 714245044,
                similarSearchHash: 1023624110,
                rawFilterList: [
                    {
                        key: 'policyID',
                        operator: 'eq',
                        value: policyID,
                        isDefault: true,
                    },
                ],
            });

            // When the IOU report has a matching policyID, it should return true
            const matchingIOUReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, matchingIOUReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();

            // When the IOU report has a different policyID, it should return false
            const nonMatchingIOUReport: Report = {
                ...createRandomReport(3, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: 'differentPolicyID',
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, nonMatchingIOUReport, false, RORY_ACCOUNT_ID, transaction)).toBeFalsy();
        });

        it('when the current hash includes a positive policyID filter and there is no iou report, it should return false', () => {
            const transaction = {
                ...createRandomTransaction(1),
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            };
            const policyID = '12345';
            const currentSearchQueryJSON = createMock<SearchQueryJSON>({
                type: 'expense',
                sortBy: 'date',
                sortOrder: 'desc',
                filters: {operator: 'eq', left: 'policyID', right: policyID},
                inputQuery: `type:expense sortBy:date sortOrder:desc policyID:${policyID}`,
                flatFilters: [
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
                        filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: policyID}],
                    },
                ],
                hash: 591785023,
                recentSearchHash: 714245045,
                similarSearchHash: 1023624111,
            });

            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, undefined, false, RORY_ACCOUNT_ID, transaction)).toBeFalsy();
        });

        it('when the current hash includes a non-negated status filter it should only return true if the iou report matches the status', () => {
            const transaction = {
                ...createRandomTransaction(1),
            };
            const currentSearchQueryJSON: SearchQueryJSON = {
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                view: CONST.SEARCH.VIEW.TABLE,
                filters: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                    left: CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
                    right: CONST.SEARCH.STATUS.EXPENSE.APPROVED,
                },
                inputQuery: 'type:expense sortBy:date sortOrder:desc status:approved',
                flatFilters: [
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
                        filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: CONST.SEARCH.STATUS.EXPENSE.APPROVED}],
                    },
                ],
                hash: 100000001,
                recentSearchHash: 100000002,
                similarSearchHash: 100000003,
            };

            // When the IOU report is approved (matches status:approved), it should return true
            const approvedIOUReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            };
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, approvedIOUReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();

            // When the IOU report is in draft (does not match status:approved), it should return false
            const draftIOUReport: Report = {
                ...createRandomReport(3, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, draftIOUReport, false, RORY_ACCOUNT_ID, transaction)).toBeFalsy();
        });

        it('when the current hash includes a negated status filter it should return true for iou reports that do not match the excluded status', () => {
            const transaction = {
                ...createRandomTransaction(1),
            };
            const currentSearchQueryJSON: SearchQueryJSON = {
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                view: CONST.SEARCH.VIEW.TABLE,
                filters: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO,
                    left: CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
                    right: CONST.SEARCH.STATUS.EXPENSE.APPROVED,
                },
                inputQuery: 'type:expense sortBy:date sortOrder:desc status!=approved',
                flatFilters: [
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
                        filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, value: CONST.SEARCH.STATUS.EXPENSE.APPROVED}],
                    },
                ],
                hash: 100000011,
                recentSearchHash: 100000012,
                similarSearchHash: 100000013,
            };

            // With status!=approved, a draft report (which is NOT approved) should return true...
            const draftIOUReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, draftIOUReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();

            // ...and an outstanding report (also NOT approved) should return true
            const outstandingIOUReport: Report = {
                ...createRandomReport(3, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            };
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, outstandingIOUReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();
        });

        it('when the current hash includes a negated policyID filter it should only return true if the iou report does not match the policyID filter', () => {
            const transaction = {
                ...createRandomTransaction(1),
            };
            const policyID = '12345';
            const currentSearchQueryJSON: SearchQueryJSON = {
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                view: CONST.SEARCH.VIEW.TABLE,
                filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID, right: policyID},
                inputQuery: `type:expense sortBy:date sortOrder:desc policyID!=${policyID}`,
                flatFilters: [
                    {
                        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
                        filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, value: policyID}],
                    },
                ],
                hash: 100000021,
                recentSearchHash: 100000022,
                similarSearchHash: 100000023,
            };

            // When the IOU report has a different policyID (not excluded), it should return true
            const nonMatchingIOUReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: 'differentPolicyID',
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, nonMatchingIOUReport, false, RORY_ACCOUNT_ID, transaction)).toBeTruthy();

            // When the IOU report has the excluded policyID, it should return false
            const matchingIOUReport: Report = {
                ...createRandomReport(3, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            expect(shouldOptimisticallyUpdateSearch(currentSearchQueryJSON, matchingIOUReport, false, RORY_ACCOUNT_ID, transaction)).toBeFalsy();
        });
    });

    describe('getSearchOnyxUpdate', () => {
        it.each([
            ['Unique', true],
            ['Other', false],
        ])('writes only the matching merchant snapshot before a server response: %s', (merchant, expected) => {
            // Given an active merchant search with no server snapshot yet
            const queryJSON = buildSearchQueryJSON('type:expense merchant:Unique');
            if (!queryJSON) {
                throw new Error('Expected a valid merchant query');
            }
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(queryJSON);
            const transaction = {...createRandomTransaction(1), merchant, modifiedMerchant: undefined};

            // When the expense creation builds its optimistic data, including while offline
            const result = getSearchOnyxUpdate({
                transaction,
                participant: {accountID: 42, login: 'test@test.com'},
                transactionThreadReportID: undefined,
                isInvoice: false,
            });
            const update = result?.optimisticData?.find((entry) => entry.key === `${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}`);

            // Then only a matching expense is inserted, with the hash needed to render immediately
            expect(!!update).toBe(expected);
            if (expected) {
                expect(update?.value).toHaveProperty(`data.${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}.merchant`, merchant);
                expect(update?.value).toHaveProperty('search.hash', queryJSON.hash);
            }
        });

        it('records access for every snapshot it writes, in the same batch as the snapshots', () => {
            // Given an active merchant search the new expense matches
            const queryJSON = buildSearchQueryJSON('type:expense merchant:Unique');
            if (!queryJSON) {
                throw new Error('Expected a valid merchant query');
            }
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(queryJSON);

            // When the expense creation builds its optimistic data
            const result = getSearchOnyxUpdate({
                transaction: {...createRandomTransaction(1), merchant: 'Unique', modifiedMerchant: undefined},
                participant: {accountID: 42, login: 'test@test.com'},
                transactionThreadReportID: undefined,
                isInvoice: false,
            });

            // Then each written snapshot gets an access record applied with it, so one evicted before the deferred write lands is still tracked
            const writtenHashes = (result?.optimisticData ?? [])
                .filter((update) => update.key.startsWith(ONYXKEYS.COLLECTION.SNAPSHOT))
                .map((update) => update.key.slice(ONYXKEYS.COLLECTION.SNAPSHOT.length));
            const accessUpdate = result?.optimisticData?.find((update) => update.key === ONYXKEYS.SEARCH_SNAPSHOT_ACCESS);
            expect(writtenHashes).toContain(String(queryJSON.hash));
            expect(Object.keys(accessUpdate?.value ?? {}).sort()).toEqual(writtenHashes.sort());
        });

        it('returns undefined when the participant has no accountID', () => {
            const result = getSearchOnyxUpdate({
                transaction: {...createRandomTransaction(1)},
                participant: {},
                iouReport: undefined,
                iouAction: undefined,
                policy: undefined,
                transactionThreadReportID: undefined,
                isFromOneTransactionReport: false,
                isInvoice: false,
            });
            expect(result).toBeUndefined();
        });

        it('returns undefined when there is no current user account', async () => {
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {});
            await Onyx.set(ONYXKEYS.SESSION, {});
            await waitForBatchedUpdates();
            const result = getSearchOnyxUpdate({
                transaction: {...createRandomTransaction(1)},
                participant: {accountID: 42, login: 'test@test.com'},
                iouReport: undefined,
                iouAction: undefined,
                policy: undefined,
                transactionThreadReportID: undefined,
                isFromOneTransactionReport: false,
                isInvoice: false,
            });
            expect(result).toBeUndefined();
        });

        it('patches the default Spend > Expenses snapshot even when the page was never visited', () => {
            // Compute the real canned Expenses hash from the unmocked helpers.
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            const cannedExpensesQuery = actualSearchQueryUtils.buildCannedSearchQuery();
            const cannedExpensesHash = actualSearchQueryUtils.buildSearchQueryJSON(cannedExpensesQuery)?.hash;

            // Feed the real canned query strings through the mocked builder so getSearchOnyxUpdate can
            // register the canned hashes (the mock returns undefined by default).
            jest.mocked(buildCannedSearchQuery).mockImplementation(actualSearchQueryUtils.buildCannedSearchQuery);

            // Simulate a never-visited Spend > Expenses page: no snapshot records a query for the
            // canned hash (Onyx is cleared before each test) and the active search (mocked) is a different hash.
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            const result = getSearchOnyxUpdate({
                transaction: {...createRandomTransaction(1)},
                participant: {accountID: 42, login: 'test@test.com'},
                iouReport,
                iouAction: undefined,
                policy: undefined,
                transactionThreadReportID: undefined,
                isFromOneTransactionReport: false,
                isInvoice: false,
            });

            const cannedSnapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${cannedExpensesHash}`;
            const cannedUpdate = result?.optimisticData?.find((update) => update.key === cannedSnapshotKey);
            expect(cannedUpdate).toBeDefined();

            // The snapshot must carry its own `hash` or the never-visited page's `isSearchDataLoaded` gate stays
            // false and the page renders "Nothing to show" even though the transaction data was merged in.
            expect(cannedUpdate?.value).toHaveProperty('search.hash', cannedExpensesHash);
        });

        it('writes the group-by:from drill-down snapshot under a hash that excludes the group limit', () => {
            // Given an active `group-by:from` search whose `limit` is meant to bound how many member groups show.
            // `limit` is part of the query hash, so if the optimistic per-member snapshot kept it, the snapshot
            // would land on a hash the group row never reads and expanding the row would show nothing.
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            const groupedQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON('type:expense group-by:from limit:10');
            if (!groupedQueryJSON) {
                throw new Error('Failed to parse the group-by:from search query');
            }
            expect(groupedQueryJSON.limit).toBe(10);

            // The drill-down query the group row builds: the grouping is replaced by a `from:<member>` filter.
            const drillDownFlatFilters = groupedQueryJSON.flatFilters.filter((filter) => filter.key !== CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM);
            drillDownFlatFilters.push({
                key: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM,
                filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value: RORY_ACCOUNT_ID}],
            });
            const buildDrillDownHash = (keepLimit: boolean) =>
                actualSearchQueryUtils.buildSearchQueryJSON(
                    actualSearchQueryUtils.buildSearchQueryString({
                        ...groupedQueryJSON,
                        groupBy: undefined,
                        sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                        sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                        limit: keepLimit ? groupedQueryJSON.limit : undefined,
                        flatFilters: drillDownFlatFilters,
                    }),
                )?.hash;
            const hashWithoutLimit = buildDrillDownHash(false);
            const hashWithLimit = buildDrillDownHash(true);
            // The whole point of the fix only exists if `limit` actually changes the hash.
            expect(hashWithoutLimit).toBeDefined();
            expect(hashWithoutLimit).not.toBe(hashWithLimit);

            // Only the active search should be patched. Onyx is cleared before each test, so no snapshot
            // records another query that could write the same hash.
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: RORY_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            // When an expense is created while that grouped search is open.
            // `getSearchOnyxUpdate` reads the active search exactly once, and `mockReturnValueOnce` restores the
            // suite-wide default afterwards so this override cannot leak into the following tests.
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(groupedQueryJSON);
            const result = getSearchOnyxUpdate({
                transaction: {...createRandomTransaction(1), reimbursable: true},
                participant: {accountID: 42, login: 'test@test.com'},
                iouReport,
                iouAction: undefined,
                policy: undefined,
                transactionThreadReportID: undefined,
                isFromOneTransactionReport: false,
                isInvoice: false,
            });

            // Then the per-member snapshot is written under the limit-free hash the group row reads,
            // and nothing is written under the hash that would result from carrying `limit` over
            const optimisticKeys = result?.optimisticData?.map((update) => update.key) ?? [];
            expect(optimisticKeys).toContain(`${ONYXKEYS.COLLECTION.SNAPSHOT}${hashWithoutLimit}`);
            expect(optimisticKeys).not.toContain(`${ONYXKEYS.COLLECTION.SNAPSHOT}${hashWithLimit}`);

            // And that snapshot carries its own hash, without which the drill-down page stays gated on
            // `isSearchDataLoaded` and renders "Nothing to show"
            const drillDownUpdate = result?.optimisticData?.find((update) => update.key === `${ONYXKEYS.COLLECTION.SNAPSHOT}${hashWithoutLimit}`);
            expect(drillDownUpdate?.value).toHaveProperty('search.hash', hashWithoutLimit);
        });

        // Builds the snapshot update for a transaction whose `modifiedMerchant` starts at the given value, and
        // returns the optimistic snapshot update plus its transaction key so each case only asserts on the outcome.
        const getSnapshotUpdateForModifiedMerchant = (modifiedMerchant: string | undefined) => {
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            const transaction = {
                ...createRandomTransaction(1),
                reimbursable: true,
                merchant: 'Coffee Shop',
                modifiedMerchant,
            };

            const result = getSearchOnyxUpdate({
                transaction,
                participant: {accountID: 42, login: 'test@test.com'},
                iouReport,
                iouAction: undefined,
                policy: undefined,
                transactionThreadReportID: undefined,
                isFromOneTransactionReport: false,
                isInvoice: false,
            });

            const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${unapprovedCashHash}`;
            const update = result?.optimisticData?.find((u) => u.key === snapshotKey);
            const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`;
            return {update, transactionKey};
        };

        // Repro of #99500: a self-DM split submitted to a workspace inherits a stale `(none)`/`Expense` placeholder
        // `modifiedMerchant` in its snapshot at split-creation time. Because `isMerchantMissing` reads
        // `modifiedMerchant` before `merchant`, spreading the fresh transaction via Onyx.merge would keep the stale
        // placeholder and show a false "Missing Merchant". The snapshot write must clear it with `''` (which
        // Onyx.merge honors and every reader treats as "not set") so `isMerchantMissing` falls through to the
        // merchant the user actually entered, while keeping the key for later merges to land on (#101700).
        it.each([undefined, '', CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT, CONST.TRANSACTION.DEFAULT_MERCHANT])(
            'clears a non-genuine modifiedMerchant (%s) with an empty string so the stale placeholder cannot survive the Onyx.merge',
            (modifiedMerchant) => {
                // Given a transaction whose modifiedMerchant is absent or a placeholder
                // When the optimistic snapshot update is built for it
                const {update, transactionKey} = getSnapshotUpdateForModifiedMerchant(modifiedMerchant);

                // Then the snapshot keeps the entered merchant and resets modifiedMerchant to the "not set" value
                expect(update).toBeDefined();
                expect(update?.value).toHaveProperty(['data', transactionKey, 'merchant'], 'Coffee Shop');
                expect(update?.value).toHaveProperty(['data', transactionKey, 'modifiedMerchant'], '');
            },
        );

        it('lets the SmartScan result reach the optimistic snapshot entry so Spend does not show Missing merchant', async () => {
            // Given a scanned expense whose optimistic snapshot entry is written by the client, before the scan
            // result exists. Onyx only mirrors keys that already exist on a snapshot entry into it, so the entry
            // must carry the modified* keys for the SmartScan result to reach Spend > Expenses (#101700).
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            const transaction: Transaction = {
                ...createRandomTransaction(1),
                reportID: iouReport.reportID,
                reimbursable: true,
                amount: 0,
                currency: 'UZS',
                created: '2026-09-28',
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                modifiedMerchant: undefined,
                modifiedAmount: undefined,
                modifiedCurrency: undefined,
                modifiedCreated: undefined,
                receipt: {state: CONST.IOU.RECEIPT_STATE.SCANNING},
            };
            const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}` as const;
            const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${unapprovedCashHash}` as const;
            const result = getSearchOnyxUpdate({
                transaction,
                participant: {accountID: 42, login: 'test@test.com'},
                iouReport,
                iouAction: undefined,
                policy: undefined,
                transactionThreadReportID: undefined,
                isFromOneTransactionReport: false,
                isInvoice: false,
            });
            await Onyx.set(transactionKey, transaction);
            await Onyx.update(result?.optimisticData ?? []);
            await waitForBatchedUpdates();

            // When SmartScan completes and the server merges its result into the live transaction
            await Onyx.update([
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: transactionKey,
                    value: {
                        modifiedMerchant: 'Blue Bottle Coffee',
                        modifiedAmount: -3114,
                        modifiedCurrency: 'USD',
                        modifiedCreated: '2026-09-15 10:42:00',
                        receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE},
                    },
                },
            ]);
            await waitForBatchedUpdates();

            // Then the snapshot entry carries the scanned values and no longer reports missing SmartScan fields
            const snapshot = await getOnyxValue(snapshotKey);
            const snapshotTransaction = snapshot?.data?.[transactionKey];
            expect(snapshotTransaction?.modifiedMerchant).toBe('Blue Bottle Coffee');
            expect(snapshotTransaction?.modifiedAmount).toBe(-3114);
            expect(snapshotTransaction?.modifiedCurrency).toBe('USD');
            expect(snapshotTransaction?.modifiedCreated).toBe('2026-09-15 10:42:00');
            expect(snapshotTransaction?.receipt?.state).toBe(CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE);
            expect(hasMissingSmartscanFields(snapshotTransaction, iouReport)).toBe(false);
        });

        it('seeds modifiedCreated with created so the snapshot row stays in its group-by date bucket before the scan lands', async () => {
            // Given a scanned expense that has no modifiedCreated yet. The group-by date buckets read
            // `modifiedCreated ?? created`, so an empty-string seed would win over `created` and drop the row out of its bucket.
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            const transaction: Transaction = {
                ...createRandomTransaction(1),
                reimbursable: true,
                created: '2026-09-18',
                modifiedCreated: undefined,
            };

            // When the optimistic snapshot update is built for it
            const result = getSearchOnyxUpdate({
                transaction,
                participant: {accountID: 42, login: 'test@test.com'},
                iouReport,
                iouAction: undefined,
                policy: undefined,
                transactionThreadReportID: undefined,
                isFromOneTransactionReport: false,
                isInvoice: false,
            });

            // Then the snapshot row carries the creation date as modifiedCreated and still matches its month bucket
            const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${unapprovedCashHash}` as const;
            const update = result?.optimisticData?.find((u) => u.key === snapshotKey);
            const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}` as const;
            expect(update?.value).toHaveProperty(['data', transactionKey, 'modifiedCreated'], '2026-09-18');
            await Onyx.update(result?.optimisticData ?? []);
            await waitForBatchedUpdates();
            const snapshot = await getOnyxValue(snapshotKey);
            const snapshotTransaction = snapshot?.data?.[transactionKey];
            expect(snapshotTransaction).toBeDefined();
            if (!snapshotTransaction) {
                return;
            }
            const monthGroup = createMock<TransactionMonthGroupListItemType>({groupedBy: CONST.SEARCH.GROUP_BY.MONTH, year: 2026, month: 9, transactions: []});
            expect(isTransactionMatchWithGroupItem(snapshotTransaction, monthGroup, CONST.SEARCH.GROUP_BY.MONTH)).toBe(true);
        });

        it('preserves a genuinely edited modifiedMerchant in the snapshot', () => {
            // The clear must only apply to an absent/placeholder modifiedMerchant. A real edited merchant is a
            // genuine value and must be preserved so the Search view keeps showing it.
            const {update, transactionKey} = getSnapshotUpdateForModifiedMerchant('Edited Merchant');
            expect(update).toBeDefined();
            expect(update?.value).toHaveProperty(['data', transactionKey, 'modifiedMerchant'], 'Edited Merchant');
        });

        it('writes the given current user details as the sender in the snapshot', () => {
            // Given an expense search and current user details whose display name and avatar differ from the stored personal details
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(buildSearchQueryJSON('type:expense'));
            const transaction = createRandomTransaction(1);
            const currentUserPersonalDetails = {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL, displayName: 'Rory Given', avatar: 'https://example.com/rory.png'};

            // When the search update is built for an expense from Rory to another user
            const result = getSearchOnyxUpdate({
                transaction,
                participant: {accountID: RORY_ACCOUNT_ID + 1, login: 'other@expensifail.com'},
                iouReport: undefined,
                iouAction: undefined,
                policy: undefined,
                transactionThreadReportID: undefined,
                isFromOneTransactionReport: false,
                isInvoice: false,
                currentUserPersonalDetails,
            });

            // Then the snapshot lists Rory with the given display name, avatar and login
            const snapshotUpdate = result?.optimisticData?.find((update) => String(update.key).startsWith(ONYXKEYS.COLLECTION.SNAPSHOT));
            expect(snapshotUpdate?.value).toHaveProperty(['data', ONYXKEYS.PERSONAL_DETAILS_LIST, String(RORY_ACCOUNT_ID)], {
                accountID: RORY_ACCOUNT_ID,
                avatar: 'https://example.com/rory.png',
                displayName: 'Rory Given',
                login: RORY_EMAIL,
            });
        });

        it('writes the money-request action under the self-DM chat when there is no iouReport', () => {
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            jest.mocked(buildCannedSearchQuery).mockImplementation(actualSearchQueryUtils.buildCannedSearchQuery);

            const selfDMReportID = 'self-dm-report';
            const transaction = {...createRandomTransaction(1), reportID: CONST.REPORT.UNREPORTED_REPORT_ID};
            const iouAction = {
                reportActionID: 'action-1',
                reportID: selfDMReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID: RORY_ACCOUNT_ID,
                created: '2024-01-01 00:00:00',
                originalMessage: {
                    IOUTransactionID: transaction.transactionID,
                    amount: transaction.amount,
                    currency: transaction.currency,
                    type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                },
            };

            const result = getSearchOnyxUpdate({
                transaction,
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                iouReport: undefined,
                iouAction,
                policy: undefined,
                transactionThreadReportID: undefined,
                isFromOneTransactionReport: false,
                isInvoice: false,
            });

            const snapshotUpdate = result?.optimisticData?.find((update) => String(update.key).startsWith(ONYXKEYS.COLLECTION.SNAPSHOT));
            expect(snapshotUpdate).toBeDefined();
            expect(snapshotUpdate?.value).toHaveProperty(['data', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReportID}`, iouAction.reportActionID, 'actorAccountID'], RORY_ACCOUNT_ID);
            expect(snapshotUpdate?.value).toHaveProperty(['data', ONYXKEYS.PERSONAL_DETAILS_LIST, String(RORY_ACCOUNT_ID), 'displayName']);
            expect(snapshotUpdate?.value).toHaveProperty(['data', `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, 'reportID'], CONST.REPORT.UNREPORTED_REPORT_ID);
        });

        it('clears the previous money-request action IOUTransactionID in the snapshot when moving', () => {
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            jest.mocked(buildCannedSearchQuery).mockImplementation(actualSearchQueryUtils.buildCannedSearchQuery);

            const oldReportID = 'old-report';
            const oldActionID = 'old-action';
            const transaction = {...createRandomTransaction(1), reportID: CONST.REPORT.UNREPORTED_REPORT_ID};

            const result = getSearchOnyxUpdate({
                transaction,
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                iouReport: undefined,
                iouAction: undefined,
                policy: undefined,
                transactionThreadReportID: undefined,
                previousMoneyRequestAction: {
                    reportID: oldReportID,
                    reportActionID: oldActionID,
                },
            });

            const snapshotUpdate = result?.optimisticData?.find((update) => String(update.key).startsWith(ONYXKEYS.COLLECTION.SNAPSHOT));
            expect(snapshotUpdate).toBeDefined();
            expect(snapshotUpdate?.value).toHaveProperty(['data', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oldReportID}`, oldActionID, 'originalMessage', 'IOUTransactionID'], null);
        });

        it('does not re-increment groupBy:from aggregates when the transaction is already in the snapshot', async () => {
            jest.mocked(buildCannedSearchQuery).mockReturnValue('');

            const groupHash = 424242;
            const transaction = {...createRandomTransaction(1), amount: -5000, reportID: CONST.REPORT.UNREPORTED_REPORT_ID};
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}${RORY_ACCOUNT_ID}` as const;
            const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}` as const;

            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(
                createMock<SearchQueryJSON>({
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                    sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                    sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                    groupBy: CONST.SEARCH.GROUP_BY.FROM,
                    filters: undefined,
                    inputQuery: 'type:expense groupBy:from',
                    flatFilters: [],
                    hash: groupHash,
                    recentSearchHash: groupHash,
                    similarSearchHash: groupHash,
                }),
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${groupHash}`, {
                search: {hash: groupHash, type: CONST.SEARCH.DATA_TYPES.EXPENSE, hasResults: true},
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- fixture mixes transaction + group keys; TS widens computed keys into one signature
                data: {
                    [transactionKey]: transaction,
                    [groupKey]: {
                        accountID: RORY_ACCOUNT_ID,
                        count: 3,
                        total: -15000,
                        currency: CONST.CURRENCY.USD,
                    },
                } as unknown as SearchResultDataType,
            });
            await waitForBatchedUpdates();

            const result = getSearchOnyxUpdate({
                transaction: {...transaction, reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                iouReport: undefined,
                iouAction: undefined,
                policy: undefined,
                transactionThreadReportID: undefined,
            });

            const snapshotUpdate = result?.optimisticData?.find((update) => update.key === `${ONYXKEYS.COLLECTION.SNAPSHOT}${groupHash}`);
            expect(snapshotUpdate).toBeDefined();
            expect(snapshotUpdate?.value).not.toHaveProperty(['data', groupKey]);
            expect(snapshotUpdate?.value).toHaveProperty(['data', transactionKey, 'reportID'], CONST.REPORT.UNREPORTED_REPORT_ID);
        });

        it.each([false, true])('uses the destination group rather than a legacy shared snapshot (destination exists: %s)', async (hasDestination) => {
            // Given an old shared key whose last attempted query has stricter workspace exclusions.
            const broad = buildSearchQueryJSON(`type:expense group-by:from from:${RORY_ACCOUNT_ID} policyID!=1111`);
            const strict = buildSearchQueryJSON(`type:expense group-by:from from:${RORY_ACCOUNT_ID} policyID!=1111 policyID!=2222`);
            if (!broad || !strict) {
                throw new Error('Expected valid grouped queries');
            }
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}${RORY_ACCOUNT_ID}` as const;
            const destinationKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${strict.hash}` as const;
            await Onyx.set(
                `${ONYXKEYS.COLLECTION.SNAPSHOT}${broad.hash}`,
                createMock({
                    search: {hash: broad.hash, inputQuery: strict.inputQuery},
                    data: {[groupKey]: {accountID: RORY_ACCOUNT_ID, count: 10, total: 90000, currency: CONST.CURRENCY.USD}},
                }),
            );
            if (hasDestination) {
                // The destination deliberately has no inputQuery so the old key is visited first.
                await Onyx.set(
                    destinationKey,
                    createMock({
                        search: {hash: strict.hash},
                        data: {[groupKey]: {accountID: RORY_ACCOUNT_ID, count: 2, total: 1000, currency: CONST.CURRENCY.USD}},
                    }),
                );
            }
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(undefined);
            await waitForBatchedUpdates();

            // When an offline move adds a matching expense to the stricter group.
            const result = getSearchOnyxUpdate({
                transaction: {...createRandomTransaction(1), amount: -500, reportID: '1'},
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                iouReport: createMock<Report>({reportID: '1', type: CONST.REPORT.TYPE.EXPENSE, policyID: '3333'}),
                transactionThreadReportID: undefined,
            });

            // Then excluded workspace totals never enter the destination, whether it was cached or new.
            const update = result?.optimisticData.find((item) => item.key === destinationKey);
            expect(update?.value).toHaveProperty(['data', groupKey, 'count'], hasDestination ? 3 : 1);
            expect(update?.value).toHaveProperty(['data', groupKey, 'total'], hasDestination ? 1500 : 500);
        });

        it('uses cached group totals and patches an active canned snapshot only once', async () => {
            // Given a loaded grouped search and an active canned search that is also cached
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            jest.mocked(buildCannedSearchQuery).mockImplementation(actualSearchQueryUtils.buildCannedSearchQuery);
            const cannedQuery = actualSearchQueryUtils.buildCannedSearchQuery();
            const cannedQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(cannedQuery);
            const groupedQuery = `type:expense group-by:from from:${RORY_ACCOUNT_ID}`;
            const groupedQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(groupedQuery);
            if (!cannedQueryJSON || !groupedQueryJSON) {
                throw new Error('Failed to parse the canned or grouped search query');
            }
            const cannedSnapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${cannedQueryJSON.hash}` as const;
            const groupedSnapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${groupedQueryJSON.hash}` as const;
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}${RORY_ACCOUNT_ID}` as const;
            await Onyx.merge(cannedSnapshotKey, {search: {hash: cannedQueryJSON.hash, inputQuery: cannedQuery}});
            await Onyx.merge(groupedSnapshotKey, {
                search: {hash: groupedQueryJSON.hash, inputQuery: groupedQuery},
                data: {[groupKey]: {accountID: RORY_ACCOUNT_ID, count: 3, total: 15000, currency: CONST.CURRENCY.USD}},
            });
            await waitForBatchedUpdates();

            // When a new expense matches both searches
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(cannedQueryJSON);
            const result = getSearchOnyxUpdate({
                transaction: {...createRandomTransaction(1), amount: -5000, reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transactionThreadReportID: undefined,
            });

            // Then each snapshot is written once and the grouped update adds to the cached count and total
            const cannedUpdates = result?.optimisticData?.filter((update) => update.key === cannedSnapshotKey);
            const groupedUpdates = result?.optimisticData?.filter((update) => update.key === groupedSnapshotKey);
            expect(cannedUpdates).toHaveLength(1);
            expect(groupedUpdates).toHaveLength(1);
            expect(groupedUpdates?.at(0)?.value).toHaveProperty(['data', groupKey, 'count'], 4);
            expect(groupedUpdates?.at(0)?.value).toHaveProperty(['data', groupKey, 'total'], 20000);
        });

        it('adds an expense report transaction to the groupBy:from total with its displayed sign', async () => {
            // Given a loaded grouped search whose group total is positive, as the server sends it
            jest.mocked(buildCannedSearchQuery).mockReturnValue('');
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            const groupedQuery = `type:expense group-by:from from:${RORY_ACCOUNT_ID}`;
            const groupedQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(groupedQuery);
            if (!groupedQueryJSON) {
                throw new Error('Failed to parse the grouped search query');
            }
            const groupedSnapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${groupedQueryJSON.hash}` as const;
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}${RORY_ACCOUNT_ID}` as const;
            await Onyx.merge(groupedSnapshotKey, {
                search: {hash: groupedQueryJSON.hash, inputQuery: groupedQuery},
                data: {[groupKey]: {accountID: RORY_ACCOUNT_ID, count: 1, total: 15000, currency: CONST.CURRENCY.USD}},
            });
            await waitForBatchedUpdates();

            // When an expense is submitted to a workspace chat, which stores the amount on the expense report with the opposite sign
            const iouReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: RORY_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                policyID: undefined,
            };
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(groupedQueryJSON);
            const result = getSearchOnyxUpdate({
                transaction: {...createRandomTransaction(1), amount: -5000, reportID: iouReport.reportID},
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                iouReport,
                transactionThreadReportID: undefined,
            });

            // Then the group total grows by the expense amount instead of shrinking
            const groupedUpdate = result?.optimisticData?.find((update) => update.key === groupedSnapshotKey);
            expect(groupedUpdate?.value).toHaveProperty(['data', groupKey, 'count'], 2);
            expect(groupedUpdate?.value).toHaveProperty(['data', groupKey, 'total'], 20000);
        });

        it('does not add an expense in a different currency to the groupBy:from total', async () => {
            // Given a loaded grouped search whose group total is in USD
            jest.mocked(buildCannedSearchQuery).mockReturnValue('');
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            const groupedQuery = `type:expense group-by:from from:${RORY_ACCOUNT_ID}`;
            const groupedQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(groupedQuery);
            if (!groupedQueryJSON) {
                throw new Error('Failed to parse the grouped search query');
            }
            const groupedSnapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${groupedQueryJSON.hash}` as const;
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}${RORY_ACCOUNT_ID}` as const;
            await Onyx.merge(groupedSnapshotKey, {
                search: {hash: groupedQueryJSON.hash, inputQuery: groupedQuery},
                data: {[groupKey]: {accountID: RORY_ACCOUNT_ID, count: 1, total: 15000, currency: CONST.CURRENCY.USD}},
            });
            await waitForBatchedUpdates();

            // When an expense in EUR is created, since its amount can't be summed with a USD total
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(groupedQueryJSON);
            const result = getSearchOnyxUpdate({
                transaction: {...createRandomTransaction(1), amount: -5000, currency: CONST.CURRENCY.EUR, reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transactionThreadReportID: undefined,
            });

            // Then the group count grows but the total and currency stay unchanged
            const groupedUpdate = result?.optimisticData?.find((update) => update.key === groupedSnapshotKey);
            expect(groupedUpdate?.value).toHaveProperty(['data', groupKey, 'count'], 2);
            expect(groupedUpdate?.value).toHaveProperty(['data', groupKey, 'total'], 15000);
            expect(groupedUpdate?.value).toHaveProperty(['data', groupKey, 'currency'], CONST.CURRENCY.USD);
        });

        it('compares the modified currency of an edited expense with the groupBy:from currency', async () => {
            // Given a loaded grouped search whose group total is in USD
            jest.mocked(buildCannedSearchQuery).mockReturnValue('');
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            const groupedQuery = `type:expense group-by:from from:${RORY_ACCOUNT_ID}`;
            const groupedQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(groupedQuery);
            if (!groupedQueryJSON) {
                throw new Error('Failed to parse the grouped search query');
            }
            const groupedSnapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${groupedQueryJSON.hash}` as const;
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}${RORY_ACCOUNT_ID}` as const;
            await Onyx.merge(groupedSnapshotKey, {
                search: {hash: groupedQueryJSON.hash, inputQuery: groupedQuery},
                data: {[groupKey]: {accountID: RORY_ACCOUNT_ID, count: 1, total: 15000, currency: CONST.CURRENCY.USD}},
            });
            await waitForBatchedUpdates();

            // When an expense created in EUR but edited to USD is added, since its displayed amount is the modified USD amount
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(groupedQueryJSON);
            const result = getSearchOnyxUpdate({
                transaction: {
                    ...createRandomTransaction(1),
                    amount: -1000,
                    currency: CONST.CURRENCY.EUR,
                    modifiedAmount: -5000,
                    modifiedCurrency: CONST.CURRENCY.USD,
                    reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                },
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                transactionThreadReportID: undefined,
            });

            // Then the modified USD amount is added to the USD group total
            const groupedUpdate = result?.optimisticData?.find((update) => update.key === groupedSnapshotKey);
            expect(groupedUpdate?.value).toHaveProperty(['data', groupKey, 'count'], 2);
            expect(groupedUpdate?.value).toHaveProperty(['data', groupKey, 'total'], 20000);
        });

        it.each<[string, boolean]>([
            ['from!=200', false],
            ['from:200', true],
            ['from!=3', true],
            ['from:3', false],
            ['from:200 from!=3', true],
            ['from:200 from!=200', false],
        ])('updates cached Reports snapshots by owner when an admin moves an expense: %s', async (filters, expected) => {
            // Given a cached Reports search and an employee's destination report, the admin is only the actor.
            jest.mocked(buildCannedSearchQuery).mockReturnValue('');
            const queryText = `type:expense-report ${filters}`;
            const query = buildSearchQueryJSON(queryText);
            if (!query) {
                throw new Error('Expected a valid cached report query');
            }
            const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}` as const;
            await Onyx.merge(snapshotKey, {search: {hash: query.hash, type: query.type, inputQuery: queryText}});
            await waitForBatchedUpdates();
            const report: Report = {
                ...createRandomReport(2),
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: 200,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            // When the shared action builds updates using the admin's current session
            const result = getSearchOnyxUpdate({
                transaction: {...createRandomTransaction(1), reportID: report.reportID},
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                iouReport: report,
                transactionThreadReportID: undefined,
            });

            // Then the report is only inserted into matching snapshots, including any success updates.
            expect(result?.optimisticData.some((update) => update.key === snapshotKey) ?? false).toBe(expected);
            if (!expected) {
                expect(result?.successData.some((update) => update.key === snapshotKey) ?? false).toBe(false);
            }
        });

        describe.each([
            {identity: 'cardholder', cardID: 999, actorAccountID: 400, ownerAccountID: 500},
            {identity: 'IOU actor', cardID: undefined, actorAccountID: 200, ownerAccountID: 500},
            {identity: 'report owner', cardID: undefined, actorAccountID: undefined, ownerAccountID: 200},
        ])('expense From identity uses the $identity', ({cardID, actorAccountID, ownerAccountID}) => {
            const card = {cardID: 999, accountID: 200, bank: CONST.EXPENSIFY_CARD.BANK};
            it.each([
                ['from!=200', false],
                ['from:200', true],
                ['from!=3', true],
                ['from:3', false],
                ['from:200 from!=3', true],
                ['from:200 from!=200', false],
            ] as const)('updates cached expense snapshots for %s', async (filters, expected) => {
                // Given an admin moving another person's expense, cached searches describe the displayed From user.
                jest.mocked(buildCannedSearchQuery).mockReturnValue('');
                const queryText = `type:expense ${filters}`;
                const query = buildSearchQueryJSON(queryText);
                if (!query) {
                    throw new Error('Expected a valid expense query');
                }
                const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}` as const;
                await Onyx.set(ONYXKEYS.CARD_LIST, {[card.cardID]: card});
                await Onyx.merge(snapshotKey, {search: {hash: query.hash, type: query.type, inputQuery: queryText}});
                await waitForBatchedUpdates();
                const report = {...createRandomReport(2), type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID, stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN};

                // When the update is built from the admin's session rather than the expense owner's session
                const result = getSearchOnyxUpdate({
                    transaction: {...createRandomTransaction(1), reportID: report.reportID, cardID},
                    cardList: createMock<CardList>({[card.cardID]: card}),
                    participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                    iouReport: report,
                    iouAction: actorAccountID === undefined ? undefined : createMock<ReportAction>({actorAccountID}),
                    transactionThreadReportID: undefined,
                });

                // Then both inclusions and exclusions match the expense's From identity.
                expect(result?.optimisticData.some((update) => update.key === snapshotKey) ?? false).toBe(expected);
            });

            it.each([CONST.SEARCH.DATA_TYPES.EXPENSE, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT])(
                'keeps grouped totals and member snapshots under the displayed From user for %s',
                async (type) => {
                    // Given a cached From group, the next moved expense must extend that person's existing total.
                    jest.mocked(buildCannedSearchQuery).mockReturnValue('');
                    const expectedFromAccountID = type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT ? ownerAccountID : 200;
                    const queryText = `type:${type} groupBy:from from!=3`;
                    const query = buildSearchQueryJSON(queryText);
                    if (!query) {
                        throw new Error('Expected valid group and member queries');
                    }
                    const memberQuery = buildSpecificGroupQuery(query, CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, expectedFromAccountID);
                    if (!memberQuery) {
                        throw new Error('Expected a valid member query');
                    }
                    const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}` as const;
                    const memberKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${memberQuery.hash}` as const;
                    const groupKey = `${CONST.SEARCH.GROUP_PREFIX}${expectedFromAccountID}` as const;
                    const data: SearchResultDataType = {};
                    data[groupKey] = {accountID: expectedFromAccountID, count: 1, total: 500, currency: 'USD'};
                    await Onyx.set(ONYXKEYS.CARD_LIST, {[card.cardID]: card});
                    await Onyx.merge(snapshotKey, {
                        search: {hash: query.hash, type: query.type, inputQuery: queryText},
                        data,
                    });
                    await waitForBatchedUpdates();
                    const report = {
                        ...createRandomReport(2),
                        type: CONST.REPORT.TYPE.EXPENSE,
                        ownerAccountID,
                        stateNum: CONST.REPORT.STATE_NUM.OPEN,
                        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                    };
                    const transaction = {...createRandomTransaction(1), reportID: report.reportID, cardID, amount: -1200, currency: 'USD'};

                    // When the admin moves the expense while the grouped search is cached
                    const result = getSearchOnyxUpdate({
                        transaction,
                        cardList: createMock<CardList>({[card.cardID]: card}),
                        participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                        iouReport: report,
                        iouAction: actorAccountID === undefined ? undefined : createMock<ReportAction>({actorAccountID}),
                        transactionThreadReportID: undefined,
                    });

                    // Then the displayed From group receives the amount and its drill-down, without a second admin group.
                    const groupedUpdate = result?.optimisticData.find((update) => update.key === snapshotKey);
                    expect(groupedUpdate?.value).toHaveProperty(['data', groupKey, 'count'], 2);
                    expect(groupedUpdate?.value).toHaveProperty(['data', groupKey, 'total'], 1700);
                    expect(groupedUpdate?.value).not.toHaveProperty(['data', 'group_3']);
                    expect(result?.optimisticData.find((update) => update.key === memberKey)?.value).toHaveProperty([
                        'data',
                        `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                    ]);
                },
            );
        });

        it.each([
            {sourcePolicyID: '730001', sourceState: CONST.REPORT.STATE_NUM.OPEN, destinationReportID: '9002', expectedCount: 1, expectedTotal: 5000},
            {sourcePolicyID: '999999', sourceState: CONST.REPORT.STATE_NUM.OPEN, destinationReportID: '9002', expectedCount: 2, expectedTotal: 10000},
            {sourcePolicyID: '730001', sourceState: CONST.REPORT.STATE_NUM.SUBMITTED, destinationReportID: '9002', expectedCount: 2, expectedTotal: 10000},
            {sourcePolicyID: '730001', sourceState: CONST.REPORT.STATE_NUM.OPEN, destinationReportID: '9001', expectedCount: 2, expectedTotal: 10000},
            {
                sourcePolicyID: '730001',
                sourceState: CONST.REPORT.STATE_NUM.OPEN,
                sourceReportID: CONST.REPORT.TRASH_REPORT_ID,
                destinationReportID: '9002',
                expectedCount: 2,
                expectedTotal: 10000,
            },
        ])(
            'does not recount a matching expense in a collapsed From group: $sourcePolicyID/$sourceState/$destinationReportID',
            async ({sourcePolicyID, sourceState, sourceReportID = '9001', destinationReportID, expectedCount, expectedTotal}) => {
                // Given an admin moves an existing employee expense while only the group's aggregate is cached.
                const query = buildSearchQueryJSON('type:expense groupBy:from from:200 policyID:730001 status:drafts');
                if (!query) {
                    throw new Error('Expected a valid grouped query');
                }
                const source = {
                    ...createRandomReport(9001),
                    reportID: sourceReportID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    ownerAccountID: 200,
                    policyID: sourcePolicyID,
                    stateNum: sourceState,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                };
                const destination = {...source, reportID: destinationReportID, policyID: '730001', stateNum: CONST.REPORT.STATE_NUM.OPEN};
                const transaction = {...createRandomTransaction(9901), transactionID: '9901', reportID: source.reportID, amount: -5000, currency: 'USD', cardID: CARD_ID};
                const key = `${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}` as const;
                const groupKey = `${CONST.SEARCH.GROUP_PREFIX}200` as const;
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${source.reportID}`, source);
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
                await Onyx.set(key, {
                    search: {hash: query.hash, type: query.type, inputQuery: query.inputQuery},
                    data: {[groupKey]: {accountID: 200, count: 1, total: 5000, currency: 'USD'}},
                });
                await waitForBatchedUpdates();

                // When the destination remains in the same displayed From group, membership depends on the source filters.
                const result = getSearchOnyxUpdate({
                    transaction: {...transaction, reportID: destination.reportID},
                    iouReport: destination,
                    iouAction: createMock<ReportAction>({actorAccountID: RORY_ACCOUNT_ID}),
                    cardList: createMock<CardList>({[CARD_ID]: {cardID: CARD_ID, accountID: 200}}),
                    participant: {accountID: RORY_ACCOUNT_ID},
                    currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID},
                    transactionThreadReportID: undefined,
                });
                await Onyx.update(result?.optimisticData ?? []);

                // Then an already matching $50 expense stays at $50, but a newly matching expense is added once.
                const group = (await getOnyxValue(key))?.data.group_200;
                expect(group?.count).toBe(expectedCount);
                expect(group?.total).toBe(expectedTotal);
                expect((await getOnyxValue(key))?.data.transactions_9901?.reportID).toBe(destination.reportID);
            },
        );

        it.each([
            {amount: -7500, currency: 'USD', isRowCached: false},
            {amount: -2500, currency: 'USD', isRowCached: true},
            {amount: 2500, currency: 'USD', isRowCached: false},
            {amount: -7500, currency: 'GBP', isRowCached: false},
        ])('updates a matching group after repricing and rolls back only its own fields: $amount/$currency/$isRowCached', async ({amount, currency, isRowCached}) => {
            // Given a cached From group whose existing expense will be repriced by a workspace move.
            const query = buildSearchQueryJSON('type:expense groupBy:from from:200');
            if (!query) {
                throw new Error('Expected a valid grouped query');
            }
            const source = {...createRandomReport(9001), reportID: '9001', type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID: 200, policyID: '730001'};
            const destination = {...source, reportID: '9002', policyID: '730002'};
            const transaction = {...createRandomTransaction(9901), transactionID: '9901', reportID: source.reportID, amount: -5000, currency: 'USD', cardID: CARD_ID};
            const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}` as const;
            const key = `${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}` as const;
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}200` as const;
            const group = {
                accountID: 200,
                count: 1,
                total: 5000,
                currency: 'USD',
                reimbursableTotal: 5000,
                nonReimbursableTotal: 0,
                billableTotal: 0,
                nonBillableTotal: 5000,
                percentOfTotal: 100,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${source.reportID}`, source);
            await Onyx.set(transactionKey, transaction);
            const snapshotData: SearchResultDataType = {[groupKey]: group};
            if (isRowCached) {
                snapshotData[transactionKey] = transaction;
            }
            await Onyx.set(key, {
                search: {hash: query.hash, type: query.type, inputQuery: query.inputQuery, total: 5000},
                data: snapshotData,
            });
            await waitForBatchedUpdates();

            // When a matching move changes the price, the existing expense must not be counted again.
            const result = getSearchOnyxUpdate({
                transaction: {...transaction, reportID: destination.reportID, modifiedAmount: amount, modifiedCurrency: currency},
                iouReport: destination,
                cardList: createMock<CardList>({[CARD_ID]: {cardID: CARD_ID, accountID: 200}}),
                participant: {accountID: RORY_ACCOUNT_ID},
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID},
                transactionThreadReportID: undefined,
            });
            await Onyx.update(result?.optimisticData ?? []);

            // Then same-currency totals use the new price, while an unconvertible aggregate waits for refresh.
            const moved = await getOnyxValue(key);
            expect(moved?.data.group_200).toEqual(currency === 'USD' ? {accountID: 200, count: 1, total: -amount, currency: 'USD'} : undefined);
            expect(moved?.search.total).toBeUndefined();
            expect(moved?.data[transactionKey].modifiedAmount).toBe(amount);

            // When the request fails after another row and note were written, rollback must preserve those later writes.
            const laterData: NullishDeep<SearchResultDataType> = {};
            const laterGroupKey = `${CONST.SEARCH.GROUP_PREFIX}777` as const;
            laterData[laterGroupKey] = {accountID: 777, count: 1, total: 100, currency: 'USD'};
            laterData[transactionKey] = {comment: {comment: 'Later note'}};
            await Onyx.merge(key, {data: laterData});
            await Onyx.update(result?.failureData ?? []);

            // Then the cached price returns and only the affected aggregate waits for refresh.
            const rolledBack = await getOnyxValue(key);
            expect(rolledBack?.data.group_200).toBeUndefined();
            expect(rolledBack?.search.total).toBeUndefined();
            expect(rolledBack?.search.invalidatedFromGroups?.group_200).toBe(true);
            expect(rolledBack?.data.group_777?.total).toBe(100);
            if (isRowCached) {
                expect(rolledBack?.data[transactionKey].reportID).toBe(source.reportID);
                expect(rolledBack?.data[transactionKey].modifiedAmount).toBe(transaction.modifiedAmount);
                expect(rolledBack?.data[transactionKey].modifiedCurrency).toBe(transaction.modifiedCurrency);
                expect(rolledBack?.data[transactionKey].comment?.comment).toBe('Later note');
            } else {
                expect(rolledBack?.data[transactionKey]).toBeUndefined();
            }
        });

        it.each([false, true])('accumulates repricing within a move and invalidates its aggregate on failure: %s', async (changesCurrency) => {
            // Given two existing expenses in one collapsed group, before either optimistic write reaches Onyx.
            const query = buildSearchQueryJSON('type:expense groupBy:from from:200');
            if (!query) {
                throw new Error('Expected a valid grouped query');
            }
            const source = {...createRandomReport(9001), reportID: '9001', type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID: 200};
            const destination = {...source, reportID: '9002'};
            const transactions = [5000, 2500].map((amount, index) => ({
                ...createRandomTransaction(9901 + index),
                transactionID: String(9901 + index),
                reportID: source.reportID,
                amount: -amount,
                currency: 'USD',
                cardID: CARD_ID,
            }));
            const key = `${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}` as const;
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}200` as const;
            const group = {accountID: 200, count: 2, total: 7500, currency: 'USD'};
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${source.reportID}`, source);
            for (const transaction of transactions) {
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            }
            await Onyx.set(key, {search: {hash: query.hash, type: query.type, inputQuery: query.inputQuery}, data: {[groupKey]: group}});
            await waitForBatchedUpdates();
            const updatedSearchGroups = new Map<string, SearchMemberGroup | null>();

            // When both repriced moves are assembled synchronously, later expenses must retain the earlier change or invalidation.
            const updates = transactions.map((transaction, index) =>
                getSearchOnyxUpdate({
                    transaction: {
                        ...transaction,
                        reportID: destination.reportID,
                        modifiedAmount: index === 0 ? -7500 : -4000,
                        modifiedCurrency: changesCurrency && index === 0 ? 'GBP' : 'USD',
                    },
                    iouReport: destination,
                    cardList: createMock<CardList>({[CARD_ID]: {cardID: CARD_ID, accountID: 200}}),
                    participant: {accountID: RORY_ACCOUNT_ID},
                    currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID},
                    transactionThreadReportID: undefined,
                    updatedSearchGroups,
                }),
            );
            await Onyx.update(updates.flatMap((update) => update?.optimisticData ?? []));

            // Then a known total includes both deltas, but a currency change cannot recreate a partial group total.
            expect((await getOnyxValue(key))?.data.group_200).toEqual(changesCurrency ? undefined : {...group, total: 11500});
            await Onyx.update(updates.flatMap((update) => update?.failureData ?? []));
            expect((await getOnyxValue(key))?.data.group_200).toBeUndefined();
            expect((await getOnyxValue(key))?.search.invalidatedFromGroups?.group_200).toBe(true);
        });

        it.each(['USD', 'GBP'])('keeps later same-group expenses when repricing fails and waits for a refreshed aggregate: %s', async (currency) => {
            // Given a move reprices one of the cached group's expenses while other requests can still change that group.
            const query = buildSearchQueryJSON('type:expense groupBy:from from:200');
            if (!query) {
                throw new Error('Expected a valid grouped query');
            }
            const source = {...createRandomReport(9001), reportID: '9001', type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID: 200};
            const destination = {...source, reportID: '9002'};
            const transaction = {...createRandomTransaction(9901), transactionID: '9901', reportID: source.reportID, amount: -5000, currency: 'USD', cardID: CARD_ID};
            const key = `${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}` as const;
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}200` as const;
            const otherGroupKey = `${CONST.SEARCH.GROUP_PREFIX}777` as const;
            const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}` as const;
            const snapshotData: SearchResultDataType = {};
            snapshotData[groupKey] = {accountID: 200, count: 1, total: 5000, currency: 'USD'};
            snapshotData[otherGroupKey] = {accountID: 777, count: 1, total: 100, currency: 'USD'};
            snapshotData[transactionKey] = transaction;
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${source.reportID}`, source);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await Onyx.set(key, {
                search: {hash: query.hash, type: query.type, inputQuery: query.inputQuery, total: 5000},
                data: snapshotData,
            });
            await waitForBatchedUpdates();
            const buildUpdate = (expense: Transaction) =>
                getSearchOnyxUpdate({
                    transaction: expense,
                    iouReport: destination,
                    cardList: createMock<CardList>({[CARD_ID]: {cardID: CARD_ID, accountID: 200}}),
                    participant: {accountID: RORY_ACCOUNT_ID},
                    currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID},
                    transactionThreadReportID: undefined,
                });

            // When another expense reaches this group after the repricing request was queued.
            const repricing = buildUpdate({...transaction, reportID: destination.reportID, modifiedAmount: -7500, modifiedCurrency: currency});
            await Onyx.update(repricing?.optimisticData ?? []);
            await waitForBatchedUpdates();
            const laterExpense = {...transaction, transactionID: '9902', reportID: destination.reportID, amount: -1000};
            await Onyx.update(buildUpdate(laterExpense)?.optimisticData ?? []);
            expect((await getOnyxValue(key))?.data.group_200).toEqual(currency === 'USD' ? {accountID: 200, count: 2, total: 8500, currency: 'USD'} : undefined);
            await Onyx.update(repricing?.failureData ?? []);

            // Then rollback keeps both expenses and the unrelated group, without restoring an obsolete count or total.
            const rolledBack = await getOnyxValue(key);
            if (!rolledBack) {
                throw new Error('Expected the cached expenses to survive rollback');
            }
            expect(rolledBack?.data.group_200).toBeUndefined();
            expect(rolledBack?.search.total).toBeUndefined();
            expect(rolledBack?.search.invalidatedFromGroups?.group_200).toBe(true);
            expect(rolledBack?.data.transactions_9901?.modifiedAmount).toBe(transaction.modifiedAmount);
            expect(rolledBack?.data.transactions_9901?.amount).toBe(-5000);
            expect(rolledBack?.data.transactions_9902?.amount).toBe(-1000);
            expect(rolledBack?.data.group_777?.total).toBe(100);

            // When the cached marker survives storage and a third expense is queued before a Search refresh.
            await Onyx.set(key, structuredClone(rolledBack));
            await waitForBatchedUpdates();
            const thirdExpense = {...laterExpense, transactionID: '9903', amount: -2000};
            await Onyx.update(buildUpdate(thirdExpense)?.optimisticData ?? []);

            // Then a partial aggregate is not recreated, but the third expense remains available in the cache.
            const afterLaterWrite = await getOnyxValue(key);
            expect(afterLaterWrite?.data.group_200).toBeUndefined();
            expect(afterLaterWrite?.data.transactions_9903?.amount).toBe(-2000);
            expect(afterLaterWrite?.search.invalidatedFromGroups?.group_200).toBe(true);

            // When a successful Search supplies the complete aggregate and releases its invalidation.
            await Onyx.merge(key, {search: {invalidatedFromGroups: null}, data: {[groupKey]: {accountID: 200, count: 3, total: 8000, currency: 'USD'}}});
            await waitForBatchedUpdates();
            await Onyx.update(buildUpdate({...laterExpense, transactionID: '9904', amount: -500})?.optimisticData ?? []);

            // Then normal offline additions resume from the proven total rather than remaining blocked.
            expect((await getOnyxValue(key))?.data.group_200).toEqual({accountID: 200, count: 4, total: 8500, currency: 'USD'});
        });

        it.each([false, true])('preserves an existing grouped child snapshot and initializes a missing one: %s', async (isChildCached) => {
            // Given a From group whose child may already have another page of expenses
            jest.mocked(buildCannedSearchQuery).mockReturnValue('');
            const query = buildSearchQueryJSON(`type:expense groupBy:from from:${RORY_ACCOUNT_ID}`);
            if (!query) {
                throw new Error('Expected a valid From group');
            }
            const childQuery = buildSpecificGroupQuery(query, CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, RORY_ACCOUNT_ID);
            if (!childQuery) {
                throw new Error('Expected a valid child query');
            }
            const childKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${childQuery.hash}` as const;
            const cachedTransaction = {...createRandomTransaction(2), amount: -500};
            if (isChildCached) {
                const data: SearchResultDataType = {};
                data[`${ONYXKEYS.COLLECTION.TRANSACTION}${cachedTransaction.transactionID}`] = cachedTransaction;
                await Onyx.set(childKey, {
                    search: {hash: childQuery.hash, type: childQuery.type, offset: 50, hasMoreResults: true},
                    data,
                });
            }
            await waitForBatchedUpdates();
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(query);
            const transaction = {...createRandomTransaction(1), amount: -1200, reportID: CONST.REPORT.UNREPORTED_REPORT_ID};

            // When a moved expense is merged into the snapshot the row opens
            const updates = getSearchOnyxUpdate({transaction, participant: {accountID: RORY_ACCOUNT_ID}, transactionThreadReportID: undefined});
            await Onyx.update(updates?.optimisticData ?? []);
            await waitForBatchedUpdates();
            const child = await getOnyxValue(childKey);

            // Then cached pages and Show more survive, while a new child gets its initial defaults
            expect(child?.search?.offset).toBe(isChildCached ? 50 : 0);
            expect(child?.search?.hasMoreResults).toBe(isChildCached);
            expect(child?.data).toHaveProperty([`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]);
            if (isChildCached) {
                expect(child?.data).toHaveProperty([`${ONYXKEYS.COLLECTION.TRANSACTION}${cachedTransaction.transactionID}`]);
            }
        });

        it('patches a loaded snapshot that is not the active search using the query recorded on it', async () => {
            // Given a loaded `from:<me>` snapshot that is not the active search, with its query recorded on the
            // snapshot by the search() action, and a second loaded snapshot for the same query that has no recorded query
            jest.mocked(buildCannedSearchQuery).mockReturnValue('');
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            const fromMeQuery = `type:expense from:${RORY_ACCOUNT_ID}`;
            const fromMeHash = actualSearchQueryUtils.buildSearchQueryJSON(fromMeQuery)?.hash;
            const unrecordedHash = 515151;
            if (fromMeHash === undefined) {
                throw new Error('Failed to parse the from:<me> search query');
            }
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${fromMeHash}`, {search: {hash: fromMeHash, type: CONST.SEARCH.DATA_TYPES.EXPENSE, inputQuery: fromMeQuery}});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${unrecordedHash}`, {search: {hash: unrecordedHash, type: CONST.SEARCH.DATA_TYPES.EXPENSE}});
            await waitForBatchedUpdates();

            // When the user creates an expense from a chat
            const result = getSearchOnyxUpdate({
                transaction: {...createRandomTransaction(1), reportID: CONST.REPORT.UNREPORTED_REPORT_ID},
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                iouReport: undefined,
                iouAction: undefined,
                policy: undefined,
                transactionThreadReportID: undefined,
            });

            // Then the snapshot with a recorded query receives the expense, and the one without a recorded query is left alone
            const optimisticKeys = result?.optimisticData?.map((update) => update.key) ?? [];
            expect(optimisticKeys).toContain(`${ONYXKEYS.COLLECTION.SNAPSHOT}${fromMeHash}`);
            expect(optimisticKeys).not.toContain(`${ONYXKEYS.COLLECTION.SNAPSHOT}${unrecordedHash}`);
        });

        it('deduplicates policy writes per distinct snapshot hash in a batch while preserving byte-identical final snapshots across fresh and stale policies', async () => {
            // Given current-user expenses, both the unrestricted and From-me snapshots must receive the policy.
            jest.mocked(buildCannedSearchQuery).mockReturnValue('');
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            const expensesQuery = 'type:expense sortBy:date sortOrder:desc';
            const fromMeQuery = `type:expense from:${RORY_ACCOUNT_ID} sortBy:date sortOrder:desc`;
            const expensesQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(expensesQuery);
            const fromMeQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(fromMeQuery);
            if (!expensesQueryJSON || !fromMeQueryJSON) {
                throw new Error('Failed to build test search queries');
            }

            const policyID = 'policy-batch-1';
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
            const stalePolicy: Policy = {
                ...createRandomPolicy(1),
                id: policyID,
                name: 'Stale Workspace Name',
            };
            const freshPolicy: Policy = {
                ...createRandomPolicy(2),
                id: policyID,
                name: 'Fresh Xero Workspace',
            };
            const report: Report = {
                ...createRandomReport(101, undefined),
                reportID: 'report-101',
                ownerAccountID: RORY_ACCOUNT_ID,
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                currency: CONST.CURRENCY.USD,
            };
            const transactions: Transaction[] = [1, 2, 3].map((idx) => ({
                ...createRandomTransaction(idx),
                transactionID: `tx-batch-${idx}`,
                reportID: report.reportID,
                merchant: `Vendor ${idx}`,
                amount: -1000 * idx,
                currency: CONST.CURRENCY.USD,
            }));

            const expensesSnapKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${expensesQueryJSON.hash}` as const;
            const fromMeSnapKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${fromMeQueryJSON.hash}` as const;
            const seedSnapshots = async () => {
                await Onyx.clear();
                await Onyx.set(ONYXKEYS.SESSION, {email: RORY_EMAIL, accountID: RORY_ACCOUNT_ID});
                await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL, displayName: 'Rory'}});
                await Onyx.merge(expensesSnapKey, {
                    search: {hash: expensesQueryJSON.hash, type: expensesQueryJSON.type, inputQuery: expensesQuery},
                    data: {[policyKey]: stalePolicy},
                });
                await Onyx.merge(fromMeSnapKey, {
                    search: {hash: fromMeQueryJSON.hash, type: fromMeQueryJSON.type, inputQuery: fromMeQuery},
                    data: {},
                });
                await waitForBatchedUpdates();
            };

            // When the same expenses are written separately, capture the reference snapshots before batching them.
            await seedSnapshots();
            const unbatchedUpdates: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT | typeof ONYXKEYS.SEARCH_SNAPSHOT_ACCESS>> = [];
            for (const tx of transactions) {
                jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(expensesQueryJSON);
                const unbatched = getSearchOnyxUpdate({
                    transaction: tx,
                    participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                    iouReport: report,
                    policy: freshPolicy,
                    transactionThreadReportID: undefined,
                });
                // Standalone calls always preserve policy on every snapshot update
                expect(unbatched?.optimisticData.find((u) => u.key === expensesSnapKey)?.value).toHaveProperty(['data', policyKey], freshPolicy);
                expect(unbatched?.optimisticData.find((u) => u.key === fromMeSnapKey)?.value).toHaveProperty(['data', policyKey], freshPolicy);
                if (unbatched?.optimisticData) {
                    unbatchedUpdates.push(...unbatched.optimisticData);
                }
            }
            await Onyx.update(unbatchedUpdates);
            await waitForBatchedUpdates();
            const expectedExpensesSnap = await getOnyxValue(expensesSnapKey);
            const expectedFromMeSnap = await getOnyxValue(fromMeSnapKey);

            await seedSnapshots();
            const writtenSnapshotPolicyKeys = new Set<string>();
            const batchedUpdates: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT | typeof ONYXKEYS.SEARCH_SNAPSHOT_ACCESS>> = [];
            for (const tx of transactions) {
                jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(expensesQueryJSON);
                const batched = getSearchOnyxUpdate({
                    transaction: tx,
                    participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                    iouReport: report,
                    policy: freshPolicy,
                    transactionThreadReportID: undefined,
                    writtenSnapshotPolicyKeys,
                });
                if (batched?.optimisticData) {
                    batchedUpdates.push(...batched.optimisticData);
                }
            }

            // Policy should appear exactly once per distinct snapshot hash (2 total, not 6)
            const hasPolicyInUpdate = (update: OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT | typeof ONYXKEYS.SEARCH_SNAPSHOT_ACCESS>, targetKey: string): boolean => {
                if (update.key !== targetKey || !update.value || typeof update.value !== 'object' || !('data' in update.value)) {
                    return false;
                }
                const updateData = update.value.data;
                return !!updateData && typeof updateData === 'object' && policyKey in updateData;
            };
            const updatesWithPolicyForExpenses = batchedUpdates.filter((u) => hasPolicyInUpdate(u, expensesSnapKey));
            const updatesWithPolicyForFromMe = batchedUpdates.filter((u) => hasPolicyInUpdate(u, fromMeSnapKey));
            expect(updatesWithPolicyForExpenses).toHaveLength(1);
            expect(updatesWithPolicyForFromMe).toHaveLength(1);

            await Onyx.update(batchedUpdates);
            await waitForBatchedUpdates();

            const actualExpensesSnap = await getOnyxValue(expensesSnapKey);
            const actualFromMeSnap = await getOnyxValue(fromMeSnapKey);
            // Then deduplication preserves both complete snapshots, including the policy in the From-me results.
            expect(actualExpensesSnap).toEqual(expectedExpensesSnap);
            expect(actualFromMeSnap).toEqual(expectedFromMeSnap);
            expect(actualExpensesSnap?.data?.[policyKey]).toEqual(freshPolicy);
            expect(actualFromMeSnap?.data?.[policyKey]).toEqual(freshPolicy);

            // A snapshot can contain expenses from more than one workspace.
            const otherPolicy = {...freshPolicy, id: 'policy-batch-2'};
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(expensesQueryJSON);
            const otherUpdate = getSearchOnyxUpdate({
                transaction: {...createRandomTransaction(4), reportID: report.reportID},
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                iouReport: {...report, policyID: otherPolicy.id},
                policy: otherPolicy,
                transactionThreadReportID: undefined,
                writtenSnapshotPolicyKeys,
            });
            expect(otherUpdate?.optimisticData.find((update) => update.key === expensesSnapKey)?.value).toHaveProperty(
                ['data', `${ONYXKEYS.COLLECTION.POLICY}${otherPolicy.id}`],
                otherPolicy,
            );
        });

        it('still writes policy to a late-matching merchant-filtered snapshot on its first matching transaction in a batch', async () => {
            jest.mocked(buildCannedSearchQuery).mockReturnValue('');
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            const allQuery = 'type:expense sortBy:date sortOrder:desc';
            const coffeeQuery = 'type:expense merchant:Coffee sortBy:date sortOrder:desc';
            const allQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(allQuery);
            const coffeeQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(coffeeQuery);
            if (!allQueryJSON || !coffeeQueryJSON) {
                throw new Error('Failed to build merchant filter queries');
            }

            const policyID = 'policy-merchant-1';
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
            const policy: Policy = {...createRandomPolicy(3), id: policyID, name: 'Merchant Workspace'};
            const report: Report = {
                ...createRandomReport(102, undefined),
                reportID: 'report-102',
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            const allSnapKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${allQueryJSON.hash}` as const;
            const coffeeSnapKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${coffeeQueryJSON.hash}` as const;
            await Onyx.merge(allSnapKey, {search: {hash: allQueryJSON.hash, type: allQueryJSON.type, inputQuery: allQuery}, data: {}});
            await Onyx.merge(coffeeSnapKey, {search: {hash: coffeeQueryJSON.hash, type: coffeeQueryJSON.type, inputQuery: coffeeQuery}, data: {}});
            await waitForBatchedUpdates();

            const writtenSnapshotPolicyKeys = new Set<string>();

            // Expense #1 does NOT match merchant:Coffee, so only allSnapKey receives policy
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(allQueryJSON);
            const firstResult = getSearchOnyxUpdate({
                transaction: {...createRandomTransaction(1), transactionID: 'tx-flight', reportID: report.reportID, merchant: 'Delta Air', modifiedMerchant: undefined},
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                iouReport: report,
                policy,
                transactionThreadReportID: undefined,
                writtenSnapshotPolicyKeys,
            });
            expect(firstResult?.optimisticData.find((u) => u.key === allSnapKey)?.value).toHaveProperty(['data', policyKey], policy);
            expect(firstResult?.optimisticData.find((u) => u.key === coffeeSnapKey)).toBeUndefined();

            // Expense #2 matches merchant:Coffee for the FIRST time, so coffeeSnapKey MUST still receive policy while allSnapKey omits it
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(allQueryJSON);
            const secondResult = getSearchOnyxUpdate({
                transaction: {...createRandomTransaction(2), transactionID: 'tx-coffee', reportID: report.reportID, merchant: 'Blue Bottle Coffee', modifiedMerchant: undefined},
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                iouReport: report,
                policy,
                transactionThreadReportID: undefined,
                writtenSnapshotPolicyKeys,
            });
            const secondAllUpdate = secondResult?.optimisticData.find((u) => u.key === allSnapKey);
            const secondCoffeeUpdate = secondResult?.optimisticData.find((u) => u.key === coffeeSnapKey);
            expect(secondAllUpdate?.value).not.toHaveProperty(['data', policyKey]);
            expect(secondCoffeeUpdate?.value).toHaveProperty(['data', policyKey], policy);
        });

        it.each([
            {count: 0, total: 0, currency: 'USD', secondCurrency: 'USD', expectedTotal: 6000},
            {count: 3, total: 500, currency: 'USD', secondCurrency: 'USD', expectedTotal: 6500},
            {count: 1, total: 500, currency: 'EUR', secondCurrency: 'USD', expectedTotal: 500},
            {count: 0, total: 0, currency: 'USD', secondCurrency: 'EUR', expectedTotal: 2500},
        ])('accumulates grouped batch totals from $count expenses in $currency with a second $secondCurrency expense', async ({count, total, currency, secondCurrency, expectedTotal}) => {
            // Given current-user expenses, the grouped snapshot and its drill-down must use the same From identity.
            jest.mocked(buildCannedSearchQuery).mockReturnValue('');
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            const groupedQuery = 'type:expense groupBy:from';
            const groupedQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(groupedQuery);
            if (!groupedQueryJSON) {
                throw new Error('Failed to build grouped query');
            }
            const childQueryJSON = buildSpecificGroupQuery(groupedQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, RORY_ACCOUNT_ID);
            if (!childQueryJSON) {
                throw new Error('Failed to build grouped child query');
            }

            const policyID = 'policy-grouped-1';
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
            const policy: Policy = {...createRandomPolicy(4), id: policyID, name: 'Grouped Workspace'};
            const report: Report = {
                ...createRandomReport(103, undefined),
                reportID: 'report-103',
                ownerAccountID: RORY_ACCOUNT_ID,
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                currency: CONST.CURRENCY.USD,
            };

            const parentSnapKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${groupedQueryJSON.hash}` as const;
            const childSnapKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${childQueryJSON.hash}` as const;
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}${RORY_ACCOUNT_ID}` as const;

            await Onyx.merge(parentSnapKey, {
                search: {hash: groupedQueryJSON.hash, type: groupedQueryJSON.type, inputQuery: groupedQuery},
                data: {[groupKey]: {accountID: RORY_ACCOUNT_ID, count, total, currency}},
            });
            await waitForBatchedUpdates();

            const writtenSnapshotPolicyKeys = new Set<string>();
            const updatedSearchGroups = new Map<string, SearchMemberGroup>();

            // When the first expense matches the group, both snapshots need the policy for display.
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(groupedQueryJSON);
            const res1 = getSearchOnyxUpdate({
                transaction: {...createRandomTransaction(1), transactionID: 'tx-g1', reportID: report.reportID, amount: -2500, currency: CONST.CURRENCY.USD},
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                iouReport: report,
                policy,
                transactionThreadReportID: undefined,
                writtenSnapshotPolicyKeys,
                updatedSearchGroups,
            });
            // Then the parent and current-user drill-down each receive the policy once.
            expect(res1?.optimisticData.find((u) => u.key === parentSnapKey)?.value).toHaveProperty(['data', policyKey], policy);
            expect(res1?.optimisticData.find((u) => u.key === childSnapKey)?.value).toHaveProperty(['data', policyKey], policy);

            // Expense #2 omits policy on BOTH parent and child snapshots, while still passing full policy for group totals
            jest.mocked(getCurrentSearchQueryJSON).mockReturnValueOnce(groupedQueryJSON);
            const res2 = getSearchOnyxUpdate({
                transaction: {...createRandomTransaction(2), transactionID: 'tx-g2', reportID: report.reportID, amount: -3500, currency: secondCurrency},
                participant: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
                iouReport: report,
                policy,
                transactionThreadReportID: undefined,
                writtenSnapshotPolicyKeys,
                updatedSearchGroups,
            });
            expect(res2?.optimisticData.find((u) => u.key === parentSnapKey)?.value).not.toHaveProperty(['data', policyKey]);
            expect(res2?.optimisticData.find((u) => u.key === childSnapKey)?.value).not.toHaveProperty(['data', policyKey]);
            expect(res2?.optimisticData.find((u) => u.key === parentSnapKey)?.value).toHaveProperty(['data', groupKey, 'total'], expectedTotal);
            expect(res2?.optimisticData.find((u) => u.key === parentSnapKey)?.value).toHaveProperty(['data', groupKey, 'count'], count + 2);
            expect(res2?.optimisticData.find((u) => u.key === parentSnapKey)?.value).toHaveProperty(['data', groupKey, 'currency'], currency);
        });

        it('skips suggested searches for unrestricted and current user queries', () => {
            const suggestedSpy = jest.spyOn(SearchSuggestionUtils, 'getSuggestedSearches');
            const actualSearchQueryUtils = jest.requireActual<typeof SearchQueryUtils>('@src/libs/SearchQueryUtils');
            const expensesQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON('type:expense sortBy:date sortOrder:desc');
            const fromMeQueryJSON = actualSearchQueryUtils.buildSearchQueryJSON(`type:expense from:${RORY_ACCOUNT_ID} sortBy:date sortOrder:desc`);
            if (!expensesQueryJSON || !fromMeQueryJSON) {
                throw new Error('Failed to build common search queries');
            }

            const report: Report = {
                ...createRandomReport(104, undefined),
                reportID: 'report-104',
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };
            const tx: Transaction = {...createRandomTransaction(1), reportID: report.reportID, reimbursable: true};

            suggestedSpy.mockClear();
            expect(shouldOptimisticallyUpdateSearch(expensesQueryJSON, report, false, RORY_ACCOUNT_ID, tx)).toBe(true);
            expect(shouldOptimisticallyUpdateSearch(fromMeQueryJSON, report, false, RORY_ACCOUNT_ID, tx)).toBe(true);
            expect(suggestedSpy).not.toHaveBeenCalled();
            suggestedSpy.mockRestore();
        });
    });

    describe('getGroupPendingDeleteOnyxUpdate', () => {
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}42` as const;
        const otherGroupKey = `${CONST.SEARCH.GROUP_PREFIX}43` as const;

        it('flags each group optimistically and clears the flag on failure', () => {
            // A group row's snapshot entry outlives its child transactions, so the flag has to ride in the delete
            // request itself: without the failureData a failed delete would hide the group row for good.
            const result = getGroupPendingDeleteOnyxUpdate(1234, [groupKey, otherGroupKey]);

            expect(result?.optimisticData?.at(0)?.key).toBe(`${ONYXKEYS.COLLECTION.SNAPSHOT}1234`);
            expect(result?.optimisticData?.at(0)?.value).toHaveProperty(['data', groupKey, 'pendingAction'], CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
            expect(result?.optimisticData?.at(0)?.value).toHaveProperty(['data', otherGroupKey, 'pendingAction'], CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

            expect(result?.failureData?.at(0)?.key).toBe(`${ONYXKEYS.COLLECTION.SNAPSHOT}1234`);
            expect(result?.failureData?.at(0)?.value).toHaveProperty(['data', groupKey, 'pendingAction'], null);
            expect(result?.failureData?.at(0)?.value).toHaveProperty(['data', otherGroupKey, 'pendingAction'], null);
        });

        it('returns undefined for a delete that wipes out no whole group', () => {
            expect(getGroupPendingDeleteOnyxUpdate(1234, [])).toBeUndefined();
            expect(getGroupPendingDeleteOnyxUpdate(undefined, [groupKey])).toBeUndefined();
        });
    });
});
