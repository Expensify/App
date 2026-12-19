import {useSearchSelectionContext} from '@components/Search/SearchContext';
import {useSelectionCounts} from '@components/Search/SearchSelectionProvider';
import type {SearchQueryJSON} from '@components/Search/types';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import CONST from '@src/CONST';

/**
 * Whether the wide layout's floating bulk action bar is showing for the current selection.
 *
 * Both the bar and the list underneath it depend on this: the list has to reserve the space the bar floats over, or its
 * last rows sit behind the bar once you scroll to the bottom. Keeping the rule here stops the two from drifting apart.
 *
 * Expenses selected inside a report have their own toolbar. Count only Search rows here, including the case
 * where selecting all matching expenses or reports sets a flag without selecting individual rows.
 */
function useShouldShowBulkActionBar(queryJSON: SearchQueryJSON): boolean {
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {areAllMatchingItemsSelected} = useSearchSelectionContext();
    const {selected} = useSelectionCounts();

    if (shouldUseNarrowLayout) {
        return false;
    }

    const supportsAllMatchingExclusions = queryJSON.type === CONST.SEARCH.DATA_TYPES.EXPENSE || queryJSON.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT;
    return selected > 0 || (supportsAllMatchingExclusions && areAllMatchingItemsSelected);
}

export default useShouldShowBulkActionBar;
