import {act, render, renderHook, screen} from '@testing-library/react-native';

import {SearchQueryContext, SearchShouldUseLiveDataContext} from '@components/Search/SearchContextDefinitions';
import SearchResultsProvider from '@components/Search/SearchResultsProvider';
import {SearchScopeProvider} from '@components/Search/SearchScopeProvider';
import Text from '@components/Text';

import useOnyx from '@hooks/useOnyx';

import type {SearchKey} from '@libs/SearchKeyUtils';
import {getSuggestedSearches} from '@libs/SearchSuggestionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import type {OnyxEntry} from 'react-native-onyx';

import React, {use, useMemo} from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const SEARCH_HASH = 42;
const SNAPSHOT_KEY = `${ONYXKEYS.COLLECTION.SNAPSHOT}${SEARCH_HASH}` as const;
const REPORT_KEY = `${ONYXKEYS.COLLECTION.REPORT}1` as const;
const REPORT_MISSING_FROM_SNAPSHOT_KEY = `${ONYXKEYS.COLLECTION.REPORT}2` as const;
const POLICY_KEY = `${ONYXKEYS.COLLECTION.POLICY}A` as const;

const LIVE_REPORT: Report = {reportID: '1', reportName: 'Live report'};
const SNAPSHOT_REPORT: Report = {reportID: '1', reportName: 'Snapshot report'};
const REPORT_MISSING_FROM_SNAPSHOT: Report = {reportID: '2', reportName: 'Live only report'};
const LIVE_SESSION_EMAIL = 'live@expensify.com';

type SearchScreenProps = ChildrenProps & {
    shouldUseLiveData?: boolean;
};

function SearchScreen({children, isOnSearch = true, shouldUseLiveData = false}: SearchScreenProps) {
    const queryContext = use(SearchQueryContext);
    const queryContextWithHash = useMemo(() => ({...queryContext, currentSearchHash: SEARCH_HASH}), [queryContext]);

    return (
        <SearchScopeProvider isOnSearch={isOnSearch}>
            <SearchQueryContext.Provider value={queryContextWithHash}>
                <SearchShouldUseLiveDataContext value={shouldUseLiveData}>{children}</SearchShouldUseLiveDataContext>
            </SearchQueryContext.Provider>
        </SearchScopeProvider>
    );
}

function SearchScreenWithLiveData({children}: ChildrenProps) {
    return <SearchScreen shouldUseLiveData>{children}</SearchScreen>;
}

function SearchScreenOutsideSearchScope({children}: ChildrenProps) {
    return <SearchScreen isOnSearch={false}>{children}</SearchScreen>;
}

function selectReportName(report: OnyxEntry<Report>) {
    return report?.reportName;
}

async function renderReport(wrapper?: React.ComponentType<ChildrenProps>) {
    const rendered = renderHook(() => useOnyx(REPORT_KEY), {wrapper});
    await waitForBatchedUpdatesWithAct();
    return rendered;
}

beforeAll(() => Onyx.init({keys: ONYXKEYS}));

describe('useOnyx Search snapshot redirect', () => {
    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.multiSet({
            [REPORT_KEY]: LIVE_REPORT,
            [REPORT_MISSING_FROM_SNAPSHOT_KEY]: REPORT_MISSING_FROM_SNAPSHOT,
            [ONYXKEYS.SESSION]: {email: LIVE_SESSION_EMAIL},
        });
        await Onyx.merge(SNAPSHOT_KEY, {
            data: {
                [REPORT_KEY]: SNAPSHOT_REPORT,
                [POLICY_KEY]: {id: 'A', name: 'Snapshot policy'},
            },
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('reads live data outside Search', async () => {
        // Given a report whose live and snapshot copies differ
        // When it is read outside any Search scope
        const {result} = await renderReport();

        // Then the live copy is returned because only Search screens use snapshots
        expect(result.current[0]).toEqual(LIVE_REPORT);
    });

    it('reads the snapshot copy inside Search', async () => {
        // Given a report whose live and snapshot copies differ
        // When it is read on a Search screen
        const {result} = await renderReport(SearchScreen);

        // Then the snapshot copy is returned so the row matches the search results
        expect(result.current[0]).toEqual(SNAPSHOT_REPORT);
    });

    it('reads live data inside Search when live data is requested', async () => {
        // Given a Search screen that asks for live data
        // When a report is read on that screen
        const {result} = await renderReport(SearchScreenWithLiveData);

        // Then the live copy is returned because the screen opted out of snapshots
        expect(result.current[0]).toEqual(LIVE_REPORT);
    });

    it('reads live data when the Search scope is turned off', async () => {
        // Given a Search screen with a search hash but a scope marked as not on Search
        // When a report is read on that screen
        const {result} = await renderReport(SearchScreenOutsideSearchScope);

        // Then the live copy is returned because the scope decides whether snapshots apply
        expect(result.current[0]).toEqual(LIVE_REPORT);
    });

    it('passes the snapshot copy to the selector inside Search', async () => {
        // Given a report whose live and snapshot copies have different names
        // When its name is read through a selector on a Search screen
        const {result} = renderHook(() => useOnyx(REPORT_KEY, {selector: selectReportName}), {wrapper: SearchScreen});
        await waitForBatchedUpdatesWithAct();

        // Then the selector sees the snapshot copy so it matches the search results
        expect(result.current[0]).toBe(SNAPSHOT_REPORT.reportName);
    });

    it('passes the live copy to the selector outside Search', async () => {
        // Given a report whose live and snapshot copies have different names
        // When its name is read through a selector outside any Search scope
        const {result} = renderHook(() => useOnyx(REPORT_KEY, {selector: selectReportName}));
        await waitForBatchedUpdatesWithAct();

        // Then the selector sees the live copy because only Search screens use snapshots
        expect(result.current[0]).toBe(LIVE_REPORT.reportName);
    });

    it('returns only the snapshot members of a collection inside Search', async () => {
        // Given two live reports and a snapshot that holds only one of them next to a policy
        // When the report collection is read on a Search screen
        const {result} = renderHook(() => useOnyx(ONYXKEYS.COLLECTION.REPORT), {wrapper: SearchScreen});
        await waitForBatchedUpdatesWithAct();

        // Then only the snapshot report comes back so the list matches the search results
        expect(result.current[0]).toEqual({[REPORT_KEY]: SNAPSHOT_REPORT});
    });

    it('returns nothing inside Search for a report the snapshot does not hold', async () => {
        // Given a report that exists live but is missing from the snapshot
        // When it is read on a Search screen
        const {result} = renderHook(() => useOnyx(REPORT_MISSING_FROM_SNAPSHOT_KEY), {wrapper: SearchScreen});
        await waitForBatchedUpdatesWithAct();

        // Then nothing is returned because Search never falls back to live data
        expect(result.current[0]).toBeUndefined();
    });

    it('reads live data inside Search for keys that snapshots do not copy', async () => {
        // Given a live session, which snapshots never hold
        // When it is read on a Search screen
        const {result} = renderHook(() => useOnyx(ONYXKEYS.SESSION), {wrapper: SearchScreen});
        await waitForBatchedUpdatesWithAct();

        // Then the live value is returned because only snapshot keys are redirected
        expect(result.current[0]?.email).toBe(LIVE_SESSION_EMAIL);
    });

    it('never redirects a snapshot key inside Search', async () => {
        // Given a snapshot that holds a report
        // When the snapshot key itself is read on a Search screen
        const {result} = renderHook(() => useOnyx(SNAPSHOT_KEY), {wrapper: SearchScreen});
        await waitForBatchedUpdatesWithAct();

        // Then the whole snapshot is returned so Search can read its own results
        expect(result.current[0]?.data?.[REPORT_KEY]).toEqual(SNAPSHOT_REPORT);
    });

    it('returns nothing inside a Search scope that has no search hash', async () => {
        // Given a Search scope without a search query, so the default search hash applies
        // When a report that exists live is read in that scope
        const {result} = await renderReport(SearchScopeProvider);

        // Then nothing is returned because the default hash has no snapshot
        expect(result.current[0]).toBeUndefined();
    });
});

describe('useOnyx Search snapshot updates', () => {
    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(REPORT_KEY, LIVE_REPORT);
        await Onyx.merge(SNAPSHOT_KEY, {data: {[REPORT_KEY]: SNAPSHOT_REPORT, [POLICY_KEY]: {id: 'A', name: 'Snapshot policy'}}});
        await waitForBatchedUpdatesWithAct();
    });

    it.each([
        [
            'does not re-render a read of one snapshot entry when another entry of the snapshot changes',
            () => Onyx.merge(SNAPSHOT_KEY, {data: {[POLICY_KEY]: {name: 'Edited policy'}}}),
            SNAPSHOT_REPORT.reportName,
            false,
        ],
        ['re-renders a read of one snapshot entry when that entry changes', () => Onyx.merge(SNAPSHOT_KEY, {data: {[REPORT_KEY]: {reportName: 'Edited report'}}}), 'Edited report', true],
    ])('%s', async (_description, writeSnapshot, expectedReportName, shouldRender) => {
        // Given a report read on a Search screen without a selector
        let renderCount = 0;
        const {result} = renderHook(
            () => {
                renderCount++;
                return useOnyx(REPORT_KEY);
            },
            {wrapper: SearchScreen},
        );
        await waitForBatchedUpdatesWithAct();
        const renderCountBeforeWrite = renderCount;

        // When an expense update writes one entry of the snapshot
        await act(writeSnapshot);
        await waitForBatchedUpdatesWithAct();

        // Then the reader shows the snapshot copy of its report
        expect(result.current[0]?.reportName).toBe(expectedReportName);

        // And it re-renders only when its own entry changed, as a read outside Search would
        expect(renderCount > renderCountBeforeWrite).toBe(shouldRender);
    });

    it('keeps the snapshot copy inside Search after a plain merge to live data', async () => {
        // Given a report read on a Search screen
        const {result} = await renderReport(SearchScreen);

        // When the live report is changed with a plain merge
        await act(() => Onyx.merge(REPORT_KEY, {reportName: 'Merged report'}));
        await waitForBatchedUpdatesWithAct();

        // Then Search still shows the snapshot copy because only Onyx.update syncs snapshots
        expect(result.current[0]).toEqual(SNAPSHOT_REPORT);
    });

    it('applies an update to snapshot fields but not to new fields', async () => {
        // Given a report read on a Search screen whose snapshot copy has no description
        const {result} = await renderReport(SearchScreen);

        // When an update changes the name and adds a description
        await act(() => Onyx.update([{onyxMethod: Onyx.METHOD.MERGE, key: REPORT_KEY, value: {reportName: 'Updated report', description: 'New description'}}]));
        await waitForBatchedUpdatesWithAct();

        // Then Search shows the new name but not the description the snapshot never had
        expect(result.current[0]).toEqual({...SNAPSHOT_REPORT, reportName: 'Updated report'});
    });
});

function SearchScreenWithResultsProvider({children}: ChildrenProps) {
    const queryContext = use(SearchQueryContext);

    return (
        <SearchScopeProvider>
            <SearchQueryContext value={{...queryContext, currentSearchHash: SEARCH_HASH}}>
                <SearchResultsProvider>{children}</SearchResultsProvider>
            </SearchQueryContext>
        </SearchScopeProvider>
    );
}

const SUGGESTED_SEARCHES = getSuggestedSearches();

function SearchScreenForKey({children, searchKey}: ChildrenProps & {searchKey: SearchKey}) {
    const queryContext = use(SearchQueryContext);
    const searchQueryContext = {
        ...queryContext,
        currentSearchHash: SEARCH_HASH,
        currentSearchKey: searchKey,
        currentSearchQueryJSON: SUGGESTED_SEARCHES[searchKey].searchQueryJSON,
        suggestedSearches: SUGGESTED_SEARCHES,
    };

    return (
        <SearchScopeProvider>
            <SearchQueryContext value={searchQueryContext}>
                <SearchResultsProvider>{children}</SearchResultsProvider>
            </SearchQueryContext>
        </SearchScopeProvider>
    );
}

describe('useOnyx Search snapshot with the results provider', () => {
    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(REPORT_KEY, LIVE_REPORT);
        await Onyx.merge(SNAPSHOT_KEY, {data: {[REPORT_KEY]: SNAPSHOT_REPORT}});
        await waitForBatchedUpdatesWithAct();
    });

    it('does not re-render a selector consumer when an unrelated part of the snapshot changes', async () => {
        // Given a report name read through a selector on a Search screen
        let renderCount = 0;
        const {result} = renderHook(
            () => {
                renderCount++;
                return useOnyx(REPORT_KEY, {selector: selectReportName});
            },
            {wrapper: SearchScreenWithResultsProvider},
        );
        await waitForBatchedUpdatesWithAct();
        const renderCountBeforeMerge = renderCount;

        // When another key and the sort order of the same snapshot change, as they do whenever a search page loads or is re-sorted
        await act(() => Onyx.merge(SNAPSHOT_KEY, {search: {sortOrder: CONST.SEARCH.SORT_ORDER.ASC}, data: {[POLICY_KEY]: {id: 'A', name: 'Snapshot policy'}}}));
        await waitForBatchedUpdatesWithAct();

        // Then the consumer does not re-render, because the selected value and the snapshot redirect are unchanged
        expect(result.current[0]).toBe(SNAPSHOT_REPORT.reportName);
        expect(renderCount).toBe(renderCountBeforeMerge);
    });

    it('switches between the snapshot and live data when the search switches between a regular and a to-do search', async () => {
        // Given a report read through the real results provider on a regular search
        function ReportName() {
            const [reportName] = useOnyx(REPORT_KEY, {selector: selectReportName});
            return <Text>{reportName}</Text>;
        }
        const {rerender} = render(
            <SearchScreenForKey searchKey={CONST.SEARCH.SEARCH_KEYS.EXPENSES}>
                <ReportName />
            </SearchScreenForKey>,
        );
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText(SNAPSHOT_REPORT.reportName ?? '')).toBeOnTheScreen();

        // When the user switches to a to-do search
        rerender(
            <SearchScreenForKey searchKey={CONST.SEARCH.SEARCH_KEYS.SUBMIT}>
                <ReportName />
            </SearchScreenForKey>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the live copy is read, because to-do searches build their results from live data
        expect(screen.getByText(LIVE_REPORT.reportName ?? '')).toBeOnTheScreen();

        // When the user switches back to the regular search
        rerender(
            <SearchScreenForKey searchKey={CONST.SEARCH.SEARCH_KEYS.EXPENSES}>
                <ReportName />
            </SearchScreenForKey>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the snapshot copy is read again, so only the live-data context flipping is needed to switch sources
        expect(screen.getByText(SNAPSHOT_REPORT.reportName ?? '')).toBeOnTheScreen();
    });
});

describe('useOnyx Search snapshot personal details formats', () => {
    const ALICE_ID = 1;
    const BOB_ID = 2;
    const ALICE_KEY = `${ONYXKEYS.COLLECTION.PERSONAL_DETAILS}${ALICE_ID}` as const;
    const BOB_KEY = `${ONYXKEYS.COLLECTION.PERSONAL_DETAILS}${BOB_ID}` as const;
    const LEGACY_ALICE = {accountID: ALICE_ID, login: 'alice@example.com', displayName: 'Legacy Alice'};
    const COLLECTION_ALICE = {accountID: ALICE_ID, login: 'alice@example.com', displayName: 'Alice'};
    const BOB = {accountID: BOB_ID, login: 'bob@example.com'};

    beforeEach(() => Onyx.clear());

    it('reads the collection from a snapshot that only has the legacy list', async () => {
        // Given a snapshot written in the legacy format
        await Onyx.merge(SNAPSHOT_KEY, {data: {[ONYXKEYS.PERSONAL_DETAILS_LIST]: {[ALICE_ID]: LEGACY_ALICE, [BOB_ID]: BOB}}});

        // When the collection and one member are read on a Search screen
        const {result} = renderHook(() => [useOnyx(ONYXKEYS.COLLECTION.PERSONAL_DETAILS)[0], useOnyx(BOB_KEY)[0]] as const, {wrapper: SearchScreen});
        await waitForBatchedUpdatesWithAct();

        // Then both come from the legacy list, so Search rows still show names
        expect(result.current[0]).toEqual({[ALICE_KEY]: LEGACY_ALICE, [BOB_KEY]: BOB});
        expect(result.current[1]).toEqual(BOB);
    });

    it('prefers collection members over the legacy list', async () => {
        // Given a snapshot with both formats, where only the legacy list has Bob
        await Onyx.merge(SNAPSHOT_KEY, {data: {[ONYXKEYS.PERSONAL_DETAILS_LIST]: {[ALICE_ID]: LEGACY_ALICE, [BOB_ID]: BOB}, [ALICE_KEY]: COLLECTION_ALICE}});

        // When the collection and Alice are read on a Search screen
        const {result} = renderHook(() => [useOnyx(ONYXKEYS.COLLECTION.PERSONAL_DETAILS)[0], useOnyx(ALICE_KEY)[0]] as const, {wrapper: SearchScreen});
        await waitForBatchedUpdatesWithAct();

        // Then Alice comes from the collection and Bob is still filled in from the legacy list
        expect(result.current[0]).toEqual({[ALICE_KEY]: COLLECTION_ALICE, [BOB_KEY]: BOB});
        expect(result.current[1]).toEqual(COLLECTION_ALICE);
    });

    it('shares one copy of the collection between readers until the snapshot changes', async () => {
        // Given two rows that read people from the same snapshot
        await Onyx.merge(SNAPSHOT_KEY, {data: {[ONYXKEYS.PERSONAL_DETAILS_LIST]: {[ALICE_ID]: LEGACY_ALICE}}});
        const {result} = renderHook(() => [useOnyx(ONYXKEYS.COLLECTION.PERSONAL_DETAILS)[0], useOnyx(ONYXKEYS.COLLECTION.PERSONAL_DETAILS)[0]] as const, {wrapper: SearchScreen});
        await waitForBatchedUpdatesWithAct();
        const [firstRow, secondRow] = result.current;

        // When the snapshot gets another person
        await act(() => Onyx.merge(SNAPSHOT_KEY, {data: {[BOB_KEY]: BOB}}));
        await waitForBatchedUpdatesWithAct();

        // Then the rows shared one copy, because building it goes through the whole snapshot, and the new person still shows up
        expect(firstRow).toEqual({[ALICE_KEY]: LEGACY_ALICE});
        expect(secondRow).toBe(firstRow);
        expect(result.current[0]).toEqual({[ALICE_KEY]: LEGACY_ALICE, [BOB_KEY]: BOB});
    });
});
