/** Expense report groups page through the rows they already hold, so only they need a limit */
type ExpenseReportGroupParams = {
    isExpenseReportType: true;

    /** How many of the group's rows show before "Show more" */
    transactionsVisibleLimit: number;
};

/** Other groups ask their own search for more rows */
type SearchGroupParams = {
    isExpenseReportType: false;
    transactionsVisibleLimit?: never;
};

type GroupShowMoreStateParams = (ExpenseReportGroupParams | SearchGroupParams) & {
    /** How many rows the group holds, pending deletes included */
    transactionsCount: number;

    /** Whether the group's own search has rows it hasn't returned yet */
    hasMoreResults: boolean | undefined;

    /** Whether the group's own search is running */
    isLoading: boolean | undefined;

    /** Where the group's own search last started reading */
    offset: number | undefined;

    isOffline: boolean;
};

type GroupShowMoreState = {
    shouldDisplayShowMoreButton: boolean;
    shouldDisplayLoadingIndicator: boolean;
};

/**
 * Whether an open group shows its "Show more" link or its loading spinner below its rows.
 */
function getGroupShowMoreState(params: GroupShowMoreStateParams): GroupShowMoreState {
    const {isExpenseReportType, transactionsCount, hasMoreResults, isLoading, offset = 0, isOffline} = params;
    const hasMoreToShow = params.isExpenseReportType ? transactionsCount > params.transactionsVisibleLimit : !!hasMoreResults && !isOffline;

    // A group's first page shows the spinner only while it has no rows yet. Later pages always show it, below the rows already there.
    const isLoadingVisiblePage = (!transactionsCount && !!isLoading) || offset > 0;
    const shouldDisplayLoadingIndicator = !isExpenseReportType && !!isLoading && isLoadingVisiblePage;

    return {
        shouldDisplayShowMoreButton: hasMoreToShow && !shouldDisplayLoadingIndicator,
        shouldDisplayLoadingIndicator,
    };
}

export default getGroupShowMoreState;
