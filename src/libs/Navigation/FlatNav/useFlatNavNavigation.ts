import {useSearchSelectionActions} from '@components/Search/SearchContext';

import useOnyx from '@hooks/useOnyx';

import {getFlatNavItemRoute, navigateToFlatNavItem} from '@libs/SearchNavigationUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import type {FlatNavItem, FlatNavSection} from './types';

import {getFlatNavSectionItemToOpen} from './FlatNavUtils';

/**
 * Handlers that open a flat nav item or section on the query the user last left it with, and the route a section row
 * links to. A section opens the item the user last had open in it. Anonymous-user interception and navigation spans
 * stay with the caller.
 */
function useFlatNavNavigation() {
    const [searchFilters] = useOnyx(ONYXKEYS.SEARCH_FILTERS);
    const [lastItemKeys] = useOnyx(ONYXKEYS.FLAT_NAV_LAST_ITEM_KEYS);
    const {clearSelectedTransactions} = useSearchSelectionActions();

    const getSectionItemToOpen = (section: FlatNavSection) => getFlatNavSectionItemToOpen(section, lastItemKeys?.[section.id]);
    const navigateToItem = (item: FlatNavItem) => navigateToFlatNavItem(item, searchFilters, clearSelectedTransactions);
    const getItemRoute = (item: FlatNavItem) => getFlatNavItemRoute(item, searchFilters);
    const navigateToSection = (section: FlatNavSection) => {
        const item = getSectionItemToOpen(section);
        if (item) {
            navigateToItem(item);
        }
    };
    const getSectionRoute = (section: FlatNavSection) => {
        const item = getSectionItemToOpen(section);
        return item ? getItemRoute(item) : undefined;
    };

    return {navigateToItem, navigateToSection, getItemRoute, getSectionRoute, getSectionItemToOpen};
}

export default useFlatNavNavigation;
