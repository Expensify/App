import {useSearchSelectionActions} from '@components/Search/SearchContext';

import useOnyx from '@hooks/useOnyx';

import {getFlatNavSectionRoute, navigateToFlatNavItem, navigateToFlatNavSection} from '@libs/SearchNavigationUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import type {FlatNavItem, FlatNavSection} from './types';

import {useFlatNavLastItemKeys} from './FlatNavLastItemKeysContext';
import {getFlatNavSectionDefaultItem} from './FlatNavUtils';

/**
 * Handlers that open a flat nav item or section on the query the user last left it with, and the route a section row
 * links to. A section opens the item the user last had open in it. Anonymous-user interception and navigation spans
 * stay with the caller.
 */
function useFlatNavNavigation() {
    const [searchFilters] = useOnyx(ONYXKEYS.SEARCH_FILTERS);
    const lastFlatNavItemKeys = useFlatNavLastItemKeys();
    const {clearSelectedTransactions} = useSearchSelectionActions();

    const getSectionDefaultItem = (section: FlatNavSection) => getFlatNavSectionDefaultItem(section, lastFlatNavItemKeys[section.id]);
    const navigateToItem = (item: FlatNavItem) => navigateToFlatNavItem(item, searchFilters, clearSelectedTransactions);
    const navigateToSection = (section: FlatNavSection) => navigateToFlatNavSection(section, searchFilters, lastFlatNavItemKeys[section.id], clearSelectedTransactions);
    const getSectionRoute = (section: FlatNavSection) => getFlatNavSectionRoute(section, searchFilters, lastFlatNavItemKeys[section.id]);

    return {navigateToItem, navigateToSection, getSectionRoute, getSectionDefaultItem};
}

export default useFlatNavNavigation;
