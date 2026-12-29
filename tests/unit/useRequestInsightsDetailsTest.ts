import {act, renderHook} from '@testing-library/react-native';

import type {SearchQueryJSON} from '@components/Search/types';

import {getInsightsBiggestChanges, getInsightsDetails} from '@libs/actions/Insights';
import {search} from '@libs/actions/Search';

import type {InsightsDetailsQuery} from '@pages/Insights/details/buildInsightsDetailsQuery';
import useRequestInsightsDetails from '@pages/Insights/details/useRequestInsightsDetails';
import {buildTopExpensesQueryJSON} from '@pages/Insights/insightsQueries';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {InsightsBiggestChangesGroupBy} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createRandomTransaction from '../utils/collections/transaction';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const TRANSACTION_KEY = `${ONYXKEYS.COLLECTION.TRANSACTION}1` as const;

let mockIsOffline = false;
jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: mockIsOffline})));
let mockIsFocused = true;
jest.mock('@react-navigation/native', () => ({...jest.requireActual<Record<string, unknown>>('@react-navigation/native'), useIsFocused: () => mockIsFocused}));
jest.mock('@libs/actions/Insights', () => ({...jest.requireActual<Record<string, unknown>>('@libs/actions/Insights'), getInsightsDetails: jest.fn(), getInsightsBiggestChanges: jest.fn()}));
jest.mock('@libs/actions/Search', () => ({...jest.requireActual<Record<string, unknown>>('@libs/actions/Search'), search: jest.fn()}));

/** Builds a Details request stored under the given hashes. */
function buildDetailsQuery(hash: number, topExpensesSnapshotHash: number, loadsTopExpenses = true): InsightsDetailsQuery {
    return {
        jsonQuery: JSON.stringify({hash}),
        hash,
        topExpensesSnapshotHash,
        loadsTopExpenses,
        period: {start: '2026-01-01', end: '2026-03-31'},
        periodGroupBy: CONST.SEARCH.GROUP_BY.QUARTER,
        isTimeGrouped: false,
        isPeriodInProgress: false,
    };
}

const QUERY = buildDetailsQuery(1, 10);
const OTHER_QUERY = buildDetailsQuery(2, 20);
const TOP_EXPENSES_QUERY_JSON = buildTopExpensesQueryJSON('type:expense view:table date>=2026-01-01 date<=2026-03-31');

type RequestProps = {
    query: InsightsDetailsQuery | undefined;
    groupBy?: InsightsBiggestChangesGroupBy;
};

/** Adds the grouping to a query's payload, as the panel does, so each request names the grouping it asks for */
function withGroupBy(query: InsightsDetailsQuery, groupBy: InsightsBiggestChangesGroupBy, sections?: string[]): InsightsDetailsQuery {
    return {...query, jsonQuery: JSON.stringify({hash: query.hash, sections, biggestChangesGroupBy: groupBy})};
}

function renderRequest(
    query: InsightsDetailsQuery | undefined,
    topExpensesQueryJSON: Readonly<SearchQueryJSON> | undefined,
    groupBy?: InsightsBiggestChangesGroupBy,
    shouldRequestOnEveryReturn = false,
) {
    return renderHook<ReturnType<typeof useRequestInsightsDetails>, RequestProps>(
        (props) =>
            useRequestInsightsDetails(
                props.query && props.groupBy ? withGroupBy(props.query, props.groupBy) : props.query,
                topExpensesQueryJSON,
                shouldRequestOnEveryReturn,
                props.query && props.groupBy ? {query: withGroupBy(props.query, props.groupBy, [CONST.INSIGHTS.DETAILS_SECTION.BIGGEST_CHANGES]), groupBy: props.groupBy} : undefined,
            ),
        {initialProps: {query, groupBy}},
    );
}

describe('useRequestInsightsDetails', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(() => {
        mockIsOffline = false;
        mockIsFocused = true;
        jest.clearAllMocks();
    });

    afterEach(async () => {
        await act(() => Onyx.clear());
        await waitForBatchedUpdatesWithAct();
    });

    it('requests the panel with its Top expenses snapshot when it mounts', async () => {
        // Given the Details request of a clicked chart item
        // When the panel mounts
        renderRequest(QUERY, TOP_EXPENSES_QUERY_JSON);
        await waitForBatchedUpdatesWithAct();

        // Then it requests once, naming the snapshot the response fills with the Top expenses
        expect(getInsightsDetails).toHaveBeenCalledTimes(1);
        expect(getInsightsDetails).toHaveBeenCalledWith(QUERY.hash, QUERY.jsonQuery, QUERY.topExpensesSnapshotHash);
    });

    it('requests again when the query changes', async () => {
        // Given a panel that already requested its query
        const {rerender} = renderRequest(QUERY, TOP_EXPENSES_QUERY_JSON);
        await waitForBatchedUpdatesWithAct();

        // When the item or date range changes the query
        rerender({query: OTHER_QUERY});
        await waitForBatchedUpdatesWithAct();

        // Then it requests the new query, so the sections follow what the panel shows
        expect(getInsightsDetails).toHaveBeenCalledTimes(2);
        expect(getInsightsDetails).toHaveBeenLastCalledWith(OTHER_QUERY.hash, OTHER_QUERY.jsonQuery, OTHER_QUERY.topExpensesSnapshotHash);
    });

    it('waits for the network while offline and requests once back online', async () => {
        // Given a panel opened offline
        mockIsOffline = true;
        const {rerender} = renderRequest(QUERY, TOP_EXPENSES_QUERY_JSON);
        await waitForBatchedUpdatesWithAct();

        // Then it sends nothing, since the request would only fail
        expect(getInsightsDetails).not.toHaveBeenCalled();

        // When the device comes back online
        mockIsOffline = false;
        rerender({query: QUERY});
        await waitForBatchedUpdatesWithAct();

        // Then it requests the panel without the user having to retry
        expect(getInsightsDetails).toHaveBeenCalledTimes(1);
    });

    it('requests nothing when the panel regains focus without an expense change', async () => {
        // Given a panel that requested its query and lost focus to an expense opened from it
        const {rerender} = renderRequest(QUERY, TOP_EXPENSES_QUERY_JSON);
        await waitForBatchedUpdatesWithAct();
        mockIsFocused = false;
        rerender({query: QUERY});
        await waitForBatchedUpdatesWithAct();

        // When the user goes back without changing anything
        mockIsFocused = true;
        rerender({query: QUERY});
        await waitForBatchedUpdatesWithAct();

        // Then it doesn't request again, since the stored sections are still current
        expect(getInsightsDetails).toHaveBeenCalledTimes(1);
    });

    it('requests again when the user returns to a panel that fetches on every return', async () => {
        // Given a panel that fetches its sections every time the user returns to it, as Compliance does, and lost focus to an expense opened from it
        const {rerender} = renderRequest(QUERY, TOP_EXPENSES_QUERY_JSON, undefined, true);
        await waitForBatchedUpdatesWithAct();
        mockIsFocused = false;
        rerender({query: QUERY});
        await waitForBatchedUpdatesWithAct();

        // When the user goes back without changing anything
        mockIsFocused = true;
        rerender({query: QUERY});
        await waitForBatchedUpdatesWithAct();

        // Then it requests again with the same query
        expect(getInsightsDetails).toHaveBeenCalledTimes(2);
        expect(getInsightsDetails).toHaveBeenLastCalledWith(QUERY.hash, QUERY.jsonQuery, QUERY.topExpensesSnapshotHash);
    });

    it('requests again once visible after an expense changed behind it', async () => {
        // Given a panel that requested its query and lost focus to an expense opened from it
        await act(() => Onyx.multiSet({[ONYXKEYS.SESSION]: {accountID: 1, email: 'test@test.com'}, [TRANSACTION_KEY]: {...createRandomTransaction(1), transactionID: '1', amount: 100}}));
        const {rerender} = renderRequest(QUERY, TOP_EXPENSES_QUERY_JSON);
        await waitForBatchedUpdatesWithAct();
        mockIsFocused = false;
        rerender({query: QUERY});
        await waitForBatchedUpdatesWithAct();

        // When the expense is edited while the panel is hidden
        await act(() => Onyx.merge(TRANSACTION_KEY, {amount: 200}));
        await waitForBatchedUpdatesWithAct();

        // Then it doesn't request yet, since the panel isn't visible
        expect(getInsightsDetails).toHaveBeenCalledTimes(1);

        // When the user goes back
        mockIsFocused = true;
        rerender({query: QUERY});
        await waitForBatchedUpdatesWithAct();

        // Then it requests again, so an edit that moved the expense out of the item updates both sections
        expect(getInsightsDetails).toHaveBeenCalledTimes(2);
    });

    it('loads Top expenses through Search without a Details request', async () => {
        // Given a graph GetInsightsDetails doesn't support, so the panel has no Details request
        // When the panel mounts
        renderRequest(undefined, TOP_EXPENSES_QUERY_JSON);
        await waitForBatchedUpdatesWithAct();

        // Then it loads the Top expenses through Search, so the section still shows them
        expect(getInsightsDetails).not.toHaveBeenCalled();
        expect(search).toHaveBeenCalledTimes(1);
        expect(jest.mocked(search).mock.calls.at(0)?.[0].queryJSON.hash).toBe(TOP_EXPENSES_QUERY_JSON?.hash);
    });

    it('does not call Search when GetInsightsDetails loads the Top expenses', async () => {
        // Given a supported graph
        // When the panel mounts
        renderRequest(QUERY, TOP_EXPENSES_QUERY_JSON);
        await waitForBatchedUpdatesWithAct();

        // Then it doesn't search, since the Details response fills the same snapshot
        expect(search).not.toHaveBeenCalled();
    });

    it('loads Top expenses through Search when the Details request does not ask for them', async () => {
        // Given a graph whose Details request asks only for sections other than Top expenses
        const query = buildDetailsQuery(3, 30, false);

        // When the panel mounts
        renderRequest(query, TOP_EXPENSES_QUERY_JSON);
        await waitForBatchedUpdatesWithAct();

        // Then it requests the other sections without the snapshot, and loads the Top expenses through Search, since the Details response won't fill them
        expect(getInsightsDetails).toHaveBeenCalledWith(query.hash, query.jsonQuery, undefined);
        expect(search).toHaveBeenCalledTimes(1);
        expect(jest.mocked(search).mock.calls.at(0)?.[0].queryJSON.hash).toBe(TOP_EXPENSES_QUERY_JSON?.hash);
    });

    it('retries only GetInsightsDetails when the user retries the Summary', async () => {
        // Given a panel whose Details request leaves the Top expenses to Search
        const {result} = renderRequest(buildDetailsQuery(3, 30, false), TOP_EXPENSES_QUERY_JSON);
        await waitForBatchedUpdatesWithAct();
        jest.clearAllMocks();

        // When the user retries the Summary
        result.current.requestDetails();

        // Then Search doesn't run again, so a list that already loaded isn't replaced by a new Search error
        expect(getInsightsDetails).toHaveBeenCalledTimes(1);
        expect(search).not.toHaveBeenCalled();
    });

    it('retries only Search when the user retries the Top expenses', async () => {
        // Given a panel whose Details request leaves the Top expenses to Search
        const {result} = renderRequest(buildDetailsQuery(3, 30, false), TOP_EXPENSES_QUERY_JSON);
        await waitForBatchedUpdatesWithAct();
        jest.clearAllMocks();

        // When the user retries the Top expenses
        result.current.requestTopExpenses();

        // Then GetInsightsDetails isn't sent again, so a Summary that already loaded stays
        expect(search).toHaveBeenCalledTimes(1);
        expect(getInsightsDetails).not.toHaveBeenCalled();
    });

    it('requests nothing without a query', async () => {
        // Given a panel whose item has not resolved yet
        const {result} = renderRequest(undefined, undefined);
        await waitForBatchedUpdatesWithAct();

        // When the user retries
        result.current.requestDetails();

        // Then nothing is sent, since there's no query to send
        expect(getInsightsDetails).not.toHaveBeenCalled();
        expect(search).not.toHaveBeenCalled();
    });

    it('requests only Biggest changes when the user picks another grouping', async () => {
        // Given a panel that requested its sections grouped by category
        const {rerender} = renderRequest(QUERY, TOP_EXPENSES_QUERY_JSON, CONST.SEARCH.GROUP_BY.CATEGORY);
        await waitForBatchedUpdatesWithAct();

        // When the user groups Biggest changes by merchant
        rerender({query: QUERY, groupBy: CONST.SEARCH.GROUP_BY.MERCHANT});
        await waitForBatchedUpdatesWithAct();

        // Then only that section is fetched, since the others don't depend on the grouping
        expect(getInsightsDetails).toHaveBeenCalledTimes(1);
        expect(getInsightsBiggestChanges).toHaveBeenCalledTimes(1);
        expect(getInsightsBiggestChanges).toHaveBeenLastCalledWith(
            QUERY.hash,
            withGroupBy(QUERY, CONST.SEARCH.GROUP_BY.MERCHANT, [CONST.INSIGHTS.DETAILS_SECTION.BIGGEST_CHANGES]).jsonQuery,
            CONST.SEARCH.GROUP_BY.MERCHANT,
        );
    });

    it('requests only Biggest changes on a grouping change when the panel also fetches again on every return', async () => {
        // Given a panel that fetches its sections every time the user returns to it, as Compliance does
        const {rerender} = renderRequest(buildDetailsQuery(1, 10, false), TOP_EXPENSES_QUERY_JSON, CONST.SEARCH.GROUP_BY.FROM, true);
        await waitForBatchedUpdatesWithAct();

        // When the user picks another grouping without leaving the panel
        rerender({query: buildDetailsQuery(1, 10, false), groupBy: CONST.SEARCH.GROUP_BY.APPROVER});
        await waitForBatchedUpdatesWithAct();

        // Then only Biggest changes is fetched, so Top expenses doesn't search again
        expect(getInsightsDetails).toHaveBeenCalledTimes(1);
        expect(search).toHaveBeenCalledTimes(1);
        expect(getInsightsBiggestChanges).toHaveBeenCalledTimes(1);
    });

    it('requests every section once when the query and the grouping change together', async () => {
        // Given a panel that requested its sections grouped by category
        const {rerender} = renderRequest(QUERY, TOP_EXPENSES_QUERY_JSON, CONST.SEARCH.GROUP_BY.CATEGORY);
        await waitForBatchedUpdatesWithAct();

        // When the query and the grouping change in the same render, as when the workspaces in scope lose Spenders
        rerender({query: OTHER_QUERY, groupBy: CONST.SEARCH.GROUP_BY.MERCHANT});
        await waitForBatchedUpdatesWithAct();

        // Then only the full request is sent, for the new query and grouping
        expect(getInsightsDetails).toHaveBeenCalledTimes(2);
        expect(getInsightsDetails).toHaveBeenLastCalledWith(OTHER_QUERY.hash, withGroupBy(OTHER_QUERY, CONST.SEARCH.GROUP_BY.MERCHANT).jsonQuery, OTHER_QUERY.topExpensesSnapshotHash);
        expect(getInsightsBiggestChanges).not.toHaveBeenCalled();
    });

    it('requests every section once when reconnecting coincides with a grouping change', async () => {
        // Given a panel that requested its sections, then went offline
        const {rerender} = renderRequest(QUERY, TOP_EXPENSES_QUERY_JSON, CONST.SEARCH.GROUP_BY.CATEGORY);
        await waitForBatchedUpdatesWithAct();
        mockIsOffline = true;
        rerender({query: QUERY, groupBy: CONST.SEARCH.GROUP_BY.CATEGORY});
        await waitForBatchedUpdatesWithAct();

        // When the device reconnects in the same render as the grouping changes
        mockIsOffline = false;
        rerender({query: QUERY, groupBy: CONST.SEARCH.GROUP_BY.MERCHANT});
        await waitForBatchedUpdatesWithAct();

        // Then a single full request asks for the new grouping, without a separate Biggest changes request
        expect(getInsightsDetails).toHaveBeenCalledTimes(2);
        expect(getInsightsDetails).toHaveBeenLastCalledWith(QUERY.hash, withGroupBy(QUERY, CONST.SEARCH.GROUP_BY.MERCHANT).jsonQuery, QUERY.topExpensesSnapshotHash);
        expect(getInsightsBiggestChanges).not.toHaveBeenCalled();
    });
});
