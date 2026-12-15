import {useSearchSelectionActions} from '@components/Search/SearchContext';

import useOnyx from '@hooks/useOnyx';

import {getFlatNavItemRoute, navigateToFlatNavItem} from '@libs/SearchNavigationUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import type {FlatNavItem, FlatNavSection} from './types';

import {getFlatNavSectionItemToOpen} from './FlatNavUtils';

/**
 * Handlers that open a flat nav item on the query the user last left it with, the route it links to, and the item a
 * section opens: the one the user last had open in it. Anonymous-user interception and navigation spans stay with the
 * caller.
 */
function useFlatNavNavigation() {
    const [searchFilters] = useOnyx(ONYXKEYS.SEARCH_FILTERS);
    const [lastItemKeys] = useOnyx(ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION);
    const {clearSelectedTransactions} = useSearchSelectionActions();

    const getSectionItemToOpen = (section: FlatNavSection, isSectionOnScreen?: boolean) => getFlatNavSectionItemToOpen(section, lastItemKeys?.[section.id], isSectionOnScreen);
    const navigateToItem = (item: FlatNavItem) => navigateToFlatNavItem(item, searchFilters, clearSelectedTransactions);
    const getItemRoute = (item: FlatNavItem) => getFlatNavItemRoute(item, searchFilters);

    return {navigateToItem, getItemRoute, getSectionItemToOpen};
}

export default useFlatNavNavigation;
