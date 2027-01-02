import {act, render} from '@testing-library/react-native';

import MoneyRequestReportNavigation, {isNavigableReportID} from '@components/MoneyRequestReportView/MoneyRequestReportNavigation';
import type PrevNextButtons from '@components/PrevNextButtons';
import type {LoadNextPageOptions, LoadNextPageResult, SearchNextPageState} from '@components/Search/types';

import openReportInPlace from '@libs/Navigation/helpers/openReportInPlace';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {ComponentProps} from 'react';

import React from 'react';

const SEARCH_HASH = 123;

const NEXT_PAGE_STATE: SearchNextPageState = {
    canLoadNextPage: false,
    isLoadingNextPage: false,
    didLastPageFail: false,
    loadedOffset: 0,
    answeredOffset: 0,
    liveRowLimit: CONST.SEARCH.RESULTS_PAGE_SIZE,
};

let mockSortedReportIDs: ReadonlyArray<string | undefined> = CONST.EMPTY_ARRAY;
let mockSortedReportIDsAnsweredOffset = 0;
let mockShouldUseLiveData = false;
let mockNextPageState = NEXT_PAGE_STATE;
let mockSearchData: Record<string, unknown> = {};
let mockCurrentSearchHash = SEARCH_HASH;
const mockLoadNextPage = jest.fn<LoadNextPageResult, [LoadNextPageOptions]>();

jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => ({currentSearchHash: mockCurrentSearchHash}),
    useSearchResultsContext: () => ({
        sortedReportIDs: mockSortedReportIDs,
        sortedReportIDsAnsweredOffset: mockSortedReportIDsAnsweredOffset,
        shouldUseLiveData: mockShouldUseLiveData,
        nextPageState: mockNextPageState,
        currentSearchResults: {data: mockSearchData},
    }),
    useSearchResultsActions: () => ({loadNextPage: mockLoadNextPage}),
}));

let mockLastSearchHash: number | undefined = SEARCH_HASH;
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: () => [mockLastSearchHash],
}));

let mockFallbackReports: Array<string | undefined> = [];
const mockUseSearchSections = jest.fn(() => ({allReports: mockFallbackReports}));
const mockMountFallbackList = jest.fn();
jest.mock('@hooks/useSearchSections', () => {
    const {useState} = jest.requireActual<typeof React>('react');
    return {
        __esModule: true,
        default: function useMockSearchSections() {
            useState(mockMountFallbackList);
            return mockUseSearchSections();
        },
    };
});

jest.mock('@hooks/useFilterPendingDeleteReports', () => ({
    __esModule: true,
    default: (ids: ReadonlyArray<string | undefined>) => ids.filter(Boolean),
}));

let mockIsOffline = false;
jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: () => ({isOffline: mockIsOffline}),
}));

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string) => key}),
}));

jest.mock('@hooks/useThemeStyles', () => ({
    __esModule: true,
    default: () => ({}),
}));

jest.mock('@react-navigation/native', () => ({
    useIsFocused: () => true,
}));

jest.mock('@libs/Navigation/helpers/openReportInPlace', () => ({
    __esModule: true,
    default: jest.fn(),
}));

type ButtonsProps = ComponentProps<typeof PrevNextButtons>;
let mockButtonsProps: ButtonsProps | undefined;
jest.mock('@components/PrevNextButtons', () => ({
    __esModule: true,
    default: (props: ButtonsProps) => {
        mockButtonsProps = props;
        return null;
    },
}));

let mockCounterProps: {current: number; total: number} | undefined;
jest.mock('@components/MoneyRequestReportView/MoneyRequestReportNavigationCounter', () => ({
    __esModule: true,
    default: (props: {current: number; total: number}) => {
        mockCounterProps = props;
        return null;
    },
}));

const mockOpenReportInPlace = jest.mocked(openReportInPlace);

const reportIDs = (from: number, to: number) => Array.from({length: to - from + 1}, (_, index) => `${from + index}`);

const renderNavigation = (reportID: string) =>
    render(
        <MoneyRequestReportNavigation
            reportID={reportID}
            shouldDisplayNarrowVersion={false}
        />,
    );

const pressNext = () => act(() => mockButtonsProps?.onNext());

/**
 * Regression guard for https://github.com/Expensify/App/issues/99627: an unreported (self-DM) expense is grouped
 * under the "0" placeholder rather than a real report, so it inflated the "x of y" counter with an entry the Reports
 * list never showed, and paging onto it landed the user on an empty report.
 */
describe('isNavigableReportID', () => {
    it('accepts a real report', () => {
        expect(isNavigableReportID('12345')).toBe(true);
    });

    it('rejects the unreported placeholder', () => {
        expect(isNavigableReportID(CONST.REPORT.UNREPORTED_REPORT_ID)).toBe(false);
    });

    it.each([
        ['undefined', undefined],
        ['an empty string', ''],
    ])('rejects %s', (_label, reportID) => {
        expect(isNavigableReportID(reportID)).toBe(false);
    });
});

describe('MoneyRequestReportNavigation', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockSortedReportIDs = CONST.EMPTY_ARRAY;
        mockSortedReportIDsAnsweredOffset = 0;
        mockShouldUseLiveData = false;
        mockNextPageState = NEXT_PAGE_STATE;
        mockSearchData = {};
        mockCurrentSearchHash = SEARCH_HASH;
        mockLastSearchHash = SEARCH_HASH;
        mockFallbackReports = [];
        mockIsOffline = false;
        mockButtonsProps = undefined;
        mockCounterProps = undefined;
        mockLoadNextPage.mockReturnValue({wantedOffset: CONST.SEARCH.RESULTS_PAGE_SIZE, isRequested: true});
        jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback) => {
            callback(0);
            return 0;
        });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('pages through the report IDs the Search list published', () => {
        // Given a Search list that published three reports, with the second one open
        mockSortedReportIDs = ['1', '2', '3'];
        renderNavigation('2');

        // When the user presses Next
        pressNext();

        // Then the counter follows the list and the report after the open one opens, because the arrows read the list's own order
        expect(mockCounterProps).toEqual({current: 2, total: 3});
        expect(mockOpenReportInPlace).toHaveBeenCalledWith('3');
    });

    it('hides the arrows when the last search was not an expense report search', () => {
        // Given a list of reports but a last search of another type
        mockSortedReportIDs = ['1', '2', '3'];
        mockLastSearchHash = undefined;

        // When the navigation renders
        renderNavigation('2');

        // Then no arrows show, because only expense report searches list one report per row
        expect(mockButtonsProps).toBeUndefined();
    });

    it('opens the next report on one press when Next has to load a page first', () => {
        // Given the last loaded report of a search that has more pages
        mockSortedReportIDs = reportIDs(1, 50);
        mockNextPageState = {...NEXT_PAGE_STATE, canLoadNextPage: true};
        const {rerender} = renderNavigation('50');
        expect(mockButtonsProps?.isNextButtonDisabled).toBe(false);

        // When the user presses Next and the page the shared search state requested lands
        pressNext();
        expect(mockLoadNextPage).toHaveBeenCalledWith({rowCount: 50, skipWaitForWrites: true});
        expect(mockOpenReportInPlace).not.toHaveBeenCalled();
        mockSortedReportIDs = reportIDs(1, 100);
        rerender(
            <MoneyRequestReportNavigation
                reportID="50"
                shouldDisplayNarrowVersion={false}
            />,
        );

        // Then report 51 opens without a second press, because the press was held until its page arrived
        expect(mockOpenReportInPlace).toHaveBeenCalledWith('51');
        expect(mockLoadNextPage).toHaveBeenCalledTimes(1);
    });

    it('disables Next on the last loaded report while offline', () => {
        // Given the last loaded report of a search that has more pages
        mockSortedReportIDs = reportIDs(1, 50);
        mockNextPageState = {...NEXT_PAGE_STATE, canLoadNextPage: true};

        // When the device is offline
        mockIsOffline = true;
        renderNavigation('50');

        // Then Next is disabled and nothing is requested, because the next page cannot load offline
        expect(mockButtonsProps?.isNextButtonDisabled).toBe(true);
        pressNext();
        expect(mockLoadNextPage).not.toHaveBeenCalled();
    });

    it('keeps loading pages a refresh dropped until the next report is back', () => {
        // Given report 100 of 150 loaded reports is open
        mockSortedReportIDs = reportIDs(1, 150);
        mockNextPageState = {...NEXT_PAGE_STATE, canLoadNextPage: true};
        const {rerender} = renderNavigation('100');
        const rerenderNavigation = () =>
            rerender(
                <MoneyRequestReportNavigation
                    reportID="100"
                    shouldDisplayNarrowVersion={false}
                />,
            );

        // When Submit refreshes the search from its first page, which leaves 50 reports without the open one, and the user presses Next
        mockSortedReportIDs = reportIDs(1, 50);
        rerenderNavigation();
        expect(mockCounterProps).toEqual({current: 100, total: 150});
        pressNext();
        expect(mockLoadNextPage).toHaveBeenCalledTimes(1);
        mockSortedReportIDs = reportIDs(1, 99);
        rerenderNavigation();

        // Then the first page that lands does not reach the open report's place, so the next one is requested without another press
        expect(mockOpenReportInPlace).not.toHaveBeenCalled();
        expect(mockLoadNextPage).toHaveBeenCalledTimes(2);

        // And once the report after the open one is back it opens
        mockSortedReportIDs = [...reportIDs(1, 99), ...reportIDs(101, 150)];
        rerenderNavigation();
        expect(mockOpenReportInPlace).toHaveBeenCalledWith('101');
    });

    it('opens the report before the open one when a refresh drops its page', () => {
        // Given report 80 of 100 loaded reports is open
        mockSortedReportIDs = reportIDs(1, 100);
        mockNextPageState = {...NEXT_PAGE_STATE, canLoadNextPage: true, loadedOffset: CONST.SEARCH.RESULTS_PAGE_SIZE, answeredOffset: CONST.SEARCH.RESULTS_PAGE_SIZE};
        const {rerender} = renderNavigation('80');

        // When a refresh from the first page leaves only the first 50 reports and the user presses Previous
        mockSortedReportIDs = reportIDs(1, 50);
        mockNextPageState = {...NEXT_PAGE_STATE, canLoadNextPage: true};
        rerender(
            <MoneyRequestReportNavigation
                reportID="80"
                shouldDisplayNarrowVersion={false}
            />,
        );
        act(() => mockButtonsProps?.onPrevious());

        // Then report 79 opens and the counter keeps the reports that were loaded, because the list that dropped the page no longer holds them
        expect(mockOpenReportInPlace).toHaveBeenCalledWith('79');
        expect(mockCounterProps).toEqual({current: 80, total: 100});
    });

    it('opens the report that followed the open one when an earlier report leaves with it', () => {
        // Given report 3 of five is open in a live search
        mockShouldUseLiveData = true;
        mockSortedReportIDs = reportIDs(1, 5);
        const {rerender} = renderNavigation('3');

        // When one update removes report 1 and the open report, as a bulk approval from another client does, and the user presses Next
        mockSortedReportIDs = ['2', '4', '5'];
        rerender(
            <MoneyRequestReportNavigation
                reportID="3"
                shouldDisplayNarrowVersion={false}
            />,
        );
        pressNext();

        // Then report 4 opens, because the report that followed the open one is still in the list and the old index now points past it
        expect(mockOpenReportInPlace).toHaveBeenCalledWith('4');
    });

    it('opens the report after the one before the open one when the report that followed it leaves too', () => {
        // Given report 3 of six is open in a live search
        mockShouldUseLiveData = true;
        mockSortedReportIDs = reportIDs(1, 6);
        const {rerender} = renderNavigation('3');

        // When one update removes report 1, the open report and report 4, and the user presses Next
        mockSortedReportIDs = ['2', '5', '6'];
        rerender(
            <MoneyRequestReportNavigation
                reportID="3"
                shouldDisplayNarrowVersion={false}
            />,
        );
        pressNext();

        // Then report 5 opens, because it now follows report 2, the report before the open one
        expect(mockOpenReportInPlace).toHaveBeenCalledWith('5');
    });

    it('asks for a failed page only once per press', () => {
        // Given the last loaded report of a to-do search that has more pages
        mockSortedReportIDs = reportIDs(1, 50);
        mockNextPageState = {...NEXT_PAGE_STATE, canLoadNextPage: true};
        const {rerender} = renderNavigation('50');
        const rerenderNavigation = () =>
            rerender(
                <MoneyRequestReportNavigation
                    reportID="50"
                    shouldDisplayNarrowVersion={false}
                />,
            );

        // When the user presses Next and the page request fails
        pressNext();
        mockNextPageState = {...NEXT_PAGE_STATE, canLoadNextPage: true, isLoadingNextPage: true};
        rerenderNavigation();
        mockNextPageState = {...NEXT_PAGE_STATE, canLoadNextPage: true, didLastPageFail: true};
        rerenderNavigation();

        // Then the page is not asked for again on its own and Next can be pressed to retry, because a failing server would otherwise get a request after every failure
        expect(mockLoadNextPage).toHaveBeenCalledTimes(1);
        expect(mockButtonsProps?.isNextButtonDisabled).toBe(false);

        // And a second press asks for it once more, then waits for the next press if it fails again
        pressNext();
        expect(mockLoadNextPage).toHaveBeenCalledTimes(2);
        mockNextPageState = {...NEXT_PAGE_STATE, canLoadNextPage: true, isLoadingNextPage: true};
        rerenderNavigation();
        mockNextPageState = {...NEXT_PAGE_STATE, canLoadNextPage: true, didLastPageFail: true};
        rerenderNavigation();
        expect(mockLoadNextPage).toHaveBeenCalledTimes(2);
        expect(mockOpenReportInPlace).not.toHaveBeenCalled();
    });

    it('keeps Next disabled after the last result leaves a refreshed search', () => {
        // Given the last report of a fully loaded search is open
        mockSortedReportIDs = reportIDs(1, 105);
        const {rerender} = renderNavigation('105');
        expect(mockButtonsProps?.isNextButtonDisabled).toBe(true);

        // When Submit refreshes the search from its first page, which reports more pages again
        mockSortedReportIDs = reportIDs(1, 50);
        mockNextPageState = {...NEXT_PAGE_STATE, canLoadNextPage: true};
        rerender(
            <MoneyRequestReportNavigation
                reportID="105"
                shouldDisplayNarrowVersion={false}
            />,
        );

        // Then Next stays disabled and Previous still works, because nothing came after that report before the refresh
        expect(mockCounterProps).toEqual({current: 105, total: 105});
        expect(mockButtonsProps?.isNextButtonDisabled).toBe(true);
        expect(mockButtonsProps?.isPrevButtonDisabled).toBe(false);
        pressNext();
        expect(mockLoadNextPage).not.toHaveBeenCalled();
    });

    it('keeps the last result when a refetch reports more pages before its shorter list is published', () => {
        // Given the last report of a fully loaded search is open
        mockSortedReportIDs = reportIDs(1, 94);
        mockNextPageState = {...NEXT_PAGE_STATE, loadedOffset: CONST.SEARCH.RESULTS_PAGE_SIZE, answeredOffset: CONST.SEARCH.RESULTS_PAGE_SIZE};
        const {rerender} = renderNavigation('94');
        const rerenderNavigation = () =>
            rerender(
                <MoneyRequestReportNavigation
                    reportID="94"
                    shouldDisplayNarrowVersion={false}
                />,
            );

        // When a first page refetch lands, which updates the paging state one render before the list
        mockNextPageState = {...NEXT_PAGE_STATE, canLoadNextPage: true};
        rerenderNavigation();
        mockSortedReportIDs = reportIDs(1, 50);
        rerenderNavigation();

        // Then Next stays disabled, because the report was already known to be the last result
        expect(mockCounterProps).toEqual({current: 94, total: 94});
        expect(mockButtonsProps?.isNextButtonDisabled).toBe(true);
    });

    it('holds the press while the page has landed but its list is not published yet', () => {
        // Given a press on Next that requested the last page of the search
        mockSortedReportIDs = reportIDs(1, 50);
        mockNextPageState = {...NEXT_PAGE_STATE, canLoadNextPage: true};
        const {rerender} = renderNavigation('50');
        const rerenderNavigation = () =>
            rerender(
                <MoneyRequestReportNavigation
                    reportID="50"
                    shouldDisplayNarrowVersion={false}
                />,
            );
        pressNext();

        // When the page lands and reports no more pages, one render before the list holds its reports
        mockNextPageState = {...NEXT_PAGE_STATE, loadedOffset: CONST.SEARCH.RESULTS_PAGE_SIZE, answeredOffset: CONST.SEARCH.RESULTS_PAGE_SIZE};
        rerenderNavigation();
        mockSortedReportIDs = reportIDs(1, 94);
        rerenderNavigation();

        // Then report 51 still opens, because the press is only dropped once the list has caught up with the page
        expect(mockOpenReportInPlace).toHaveBeenCalledWith('51');
    });

    it('drops the held press when the search has nothing more to load', () => {
        // Given a press on Next that is waiting for the next page
        mockSortedReportIDs = reportIDs(1, 50);
        mockNextPageState = {...NEXT_PAGE_STATE, canLoadNextPage: true};
        const {rerender} = renderNavigation('50');
        pressNext();

        // When that page lands without any report after the open one
        mockNextPageState = NEXT_PAGE_STATE;
        rerender(
            <MoneyRequestReportNavigation
                reportID="50"
                shouldDisplayNarrowVersion={false}
            />,
        );

        // Then Next is disabled and a report that shows up later does not open by itself
        expect(mockButtonsProps?.isNextButtonDisabled).toBe(true);
        mockSortedReportIDs = reportIDs(1, 51);
        rerender(
            <MoneyRequestReportNavigation
                reportID="50"
                shouldDisplayNarrowVersion={false}
            />,
        );
        expect(mockOpenReportInPlace).not.toHaveBeenCalled();
    });

    it('drops the held press when the page it waits for lands empty', () => {
        // Given a press on Next that is waiting for the page after the 50 loaded reports
        mockSortedReportIDs = reportIDs(1, 50);
        mockNextPageState = {...NEXT_PAGE_STATE, canLoadNextPage: true};
        const {rerender} = renderNavigation('50');
        const rerenderNavigation = () =>
            rerender(
                <MoneyRequestReportNavigation
                    reportID="50"
                    shouldDisplayNarrowVersion={false}
                />,
            );
        pressNext();

        // When that page lands with no reports and the Search list publishes its unchanged rows for it
        mockNextPageState = {...NEXT_PAGE_STATE, loadedOffset: CONST.SEARCH.RESULTS_PAGE_SIZE, answeredOffset: CONST.SEARCH.RESULTS_PAGE_SIZE};
        rerenderNavigation();
        mockSortedReportIDsAnsweredOffset = CONST.SEARCH.RESULTS_PAGE_SIZE;
        rerenderNavigation();

        // Then Next is disabled and a report that shows up later does not open by itself, because the list already holds that page
        expect(mockButtonsProps?.isNextButtonDisabled).toBe(true);
        mockSortedReportIDs = reportIDs(1, 51);
        rerenderNavigation();
        expect(mockOpenReportInPlace).not.toHaveBeenCalled();
    });

    it('opens the next report once the page it waited for lands and its list is published', () => {
        // Given a press on Next at the last of 50 loaded reports, after the list published the answered first page
        mockSortedReportIDs = reportIDs(1, 50);
        mockNextPageState = {...NEXT_PAGE_STATE, canLoadNextPage: true};
        const {rerender} = renderNavigation('50');
        const rerenderNavigation = () =>
            rerender(
                <MoneyRequestReportNavigation
                    reportID="50"
                    shouldDisplayNarrowVersion={false}
                />,
            );
        pressNext();

        // When the request moves the cursor to the next page before its response, then the response lands one render before the list
        mockNextPageState = {...NEXT_PAGE_STATE, canLoadNextPage: true, isLoadingNextPage: true, loadedOffset: CONST.SEARCH.RESULTS_PAGE_SIZE};
        rerenderNavigation();
        mockNextPageState = {...NEXT_PAGE_STATE, canLoadNextPage: true, loadedOffset: CONST.SEARCH.RESULTS_PAGE_SIZE, answeredOffset: CONST.SEARCH.RESULTS_PAGE_SIZE};
        rerenderNavigation();
        expect(mockOpenReportInPlace).not.toHaveBeenCalled();
        mockSortedReportIDs = reportIDs(1, 97);
        mockSortedReportIDsAnsweredOffset = CONST.SEARCH.RESULTS_PAGE_SIZE;
        rerenderNavigation();

        // Then report 51 opens on that one press, because the list only counts as caught up once it holds the answered page
        expect(mockOpenReportInPlace).toHaveBeenCalledWith('51');
    });

    it('keeps asking for pages after reports leave a live search', () => {
        // Given a to-do search with two pages loaded, where approving a report left 99 rows
        mockShouldUseLiveData = true;
        mockSortedReportIDs = reportIDs(1, 99);
        mockSortedReportIDsAnsweredOffset = CONST.SEARCH.RESULTS_PAGE_SIZE;
        mockNextPageState = {...NEXT_PAGE_STATE, canLoadNextPage: true, loadedOffset: CONST.SEARCH.RESULTS_PAGE_SIZE, answeredOffset: CONST.SEARCH.RESULTS_PAGE_SIZE};
        renderNavigation('99');

        // When the user presses Next on the last loaded report
        expect(mockButtonsProps?.isNextButtonDisabled).toBe(false);
        pressNext();

        // Then the next page is requested, because rows that leave a live search are not a missing page
        expect(mockLoadNextPage).toHaveBeenCalledWith({rowCount: 99, skipWaitForWrites: true});
    });

    it('keeps the list it built when the arrows appear', () => {
        // Given no Search list is mounted, so the navigation builds the list itself
        mockFallbackReports = ['1', '2', '3'];
        mockSearchData = {[`${ONYXKEYS.COLLECTION.REPORT}2`]: {}};

        // When the built list makes the arrows show
        renderNavigation('2');
        expect(mockCounterProps).toEqual({current: 2, total: 3});

        // Then the list is built by one mount, because remounting it would set up every subscription it reads again
        expect(mockMountFallbackList).toHaveBeenCalledTimes(1);
    });

    it('builds the list itself when no Search list is mounted', () => {
        // Given no Search list has published report IDs, and the open report is in the results of the last search
        mockFallbackReports = ['1', '2', '3'];
        mockSearchData = {[`${ONYXKEYS.COLLECTION.REPORT}2`]: {}};

        // When the navigation renders
        renderNavigation('2');
        pressNext();

        // Then the arrows page through the list built from the shared search results
        expect(mockCounterProps).toEqual({current: 2, total: 3});
        expect(mockOpenReportInPlace).toHaveBeenCalledWith('3');
    });

    it('does not build its own list while a Search list publishes one', () => {
        // Given a mounted Search list
        mockSortedReportIDs = ['1', '2', '3'];
        mockSearchData = {[`${ONYXKEYS.COLLECTION.REPORT}2`]: {}};

        // When the navigation renders
        renderNavigation('2');

        // Then the heavier list build stays unmounted, because the list's own order is already shared
        expect(mockUseSearchSections).not.toHaveBeenCalled();
    });

    it('does not build its own list for a search other than the current one', () => {
        // Given the last search a report was opened from is not the search the shared paging state follows
        mockFallbackReports = ['1', '2', '3'];
        mockSearchData = {[`${ONYXKEYS.COLLECTION.REPORT}2`]: {}};
        mockCurrentSearchHash = SEARCH_HASH + 1;

        // When the navigation renders
        renderNavigation('2');

        // Then no arrows show, because the next page would be requested for another search
        expect(mockUseSearchSections).not.toHaveBeenCalled();
        expect(mockButtonsProps).toBeUndefined();
    });
});
