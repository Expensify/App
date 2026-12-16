import getGroupShowMoreState from '@components/Search/SearchList/ListItem/getGroupShowMoreState';

const SEARCH_GROUP_DEFAULTS = {
    isExpenseReportType: false,
    transactionsCount: 5,
    hasMoreResults: false,
    isLoading: false,
    offset: 0,
    isOffline: false,
} as const;

describe('getGroupShowMoreState', () => {
    describe('expense report groups', () => {
        it.each([
            ['below the limit hides Show more', 3, false],
            ['at the limit hides Show more', 5, false],
            ['above the limit shows Show more', 6, true],
        ])('a group with its row count %s', (_case, transactionsCount, expectedShowMore) => {
            // Given an expense report group that pages through rows it already holds, showing 5 of them
            // When its state is computed, with its search still loading more rows from the server
            const state = getGroupShowMoreState({
                isExpenseReportType: true,
                transactionsVisibleLimit: 5,
                transactionsCount,
                hasMoreResults: true,
                isLoading: true,
                offset: 10,
                isOffline: true,
            });

            // Then only the rows it holds decide Show more, and it never shows the spinner, because it doesn't ask its search for more
            expect(state).toEqual({shouldDisplayShowMoreButton: expectedShowMore, shouldDisplayLoadingIndicator: false});
        });
    });

    describe('search groups', () => {
        it('shows Show more while its search has more rows', () => {
            // Given a search group whose search has rows it hasn't returned yet
            // When its state is computed while online
            const state = getGroupShowMoreState({...SEARCH_GROUP_DEFAULTS, hasMoreResults: true});

            // Then the link is shown so the user can ask for the next page
            expect(state).toEqual({shouldDisplayShowMoreButton: true, shouldDisplayLoadingIndicator: false});
        });

        it('hides Show more when its search has no more rows', () => {
            // Given a search group whose search returned everything
            // When its state is computed
            const state = getGroupShowMoreState(SEARCH_GROUP_DEFAULTS);

            // Then there is nothing to ask for, so neither the link nor the spinner shows
            expect(state).toEqual({shouldDisplayShowMoreButton: false, shouldDisplayLoadingIndicator: false});
        });

        it('hides Show more while offline', () => {
            // Given a search group whose search has more rows
            // When its state is computed while offline
            const state = getGroupShowMoreState({...SEARCH_GROUP_DEFAULTS, hasMoreResults: true, isOffline: true});

            // Then the link is hidden, because the next page can't be fetched without a connection
            expect(state).toEqual({shouldDisplayShowMoreButton: false, shouldDisplayLoadingIndicator: false});
        });

        it('shows the spinner instead of Show more while the first page loads with no rows yet', () => {
            // Given a search group loading its first page before any row arrived
            // When its state is computed
            const state = getGroupShowMoreState({...SEARCH_GROUP_DEFAULTS, transactionsCount: 0, hasMoreResults: true, isLoading: true});

            // Then the spinner stands in for the empty group and the link is hidden
            expect(state).toEqual({shouldDisplayShowMoreButton: false, shouldDisplayLoadingIndicator: true});
        });

        it('hides the spinner while the first page reloads over rows it already has', () => {
            // Given a search group refreshing its first page while its rows are still on screen
            // When its state is computed
            const state = getGroupShowMoreState({...SEARCH_GROUP_DEFAULTS, hasMoreResults: true, isLoading: true});

            // Then the rows stay without a spinner, and Show more stays for the page after them
            expect(state).toEqual({shouldDisplayShowMoreButton: true, shouldDisplayLoadingIndicator: false});
        });

        it('shows the spinner instead of Show more while a later page loads', () => {
            // Given a search group loading a later page below the rows it already shows
            // When its state is computed
            const state = getGroupShowMoreState({...SEARCH_GROUP_DEFAULTS, hasMoreResults: true, isLoading: true, offset: 50});

            // Then the spinner takes the link's place, so the user can't ask for the same page twice
            expect(state).toEqual({shouldDisplayShowMoreButton: false, shouldDisplayLoadingIndicator: true});
        });
    });
});
