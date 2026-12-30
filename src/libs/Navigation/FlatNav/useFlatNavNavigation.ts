import {useSearchSelectionActions} from '@components/Search/SearchContext';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useOnyx from '@hooks/useOnyx';

import {getFlatNavItemRoute, navigateToFlatNavItem, navigateToFlatNavRoute} from '@libs/SearchNavigationUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';

import type {FlatNavItem, FlatNavSection} from './types';

import {getFlatNavSectionItemToOpen, getUnconfirmedDualRoleItem} from './FlatNavUtils';

/**
 * Handlers that open a flat nav item on the query the user last left it with, the route it links to, and the item a
 * section opens: the one the user last had open in it. A section with no item that can be opened opens its empty
 * state. Anonymous-user interception and navigation spans stay with the caller.
 */
function useFlatNavNavigation() {
    const [searchFilters] = useOnyx(ONYXKEYS.SEARCH_FILTERS);
    const [lastItemKeys] = useOnyx(ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION);
    const [hasFreshSearchPageData = false] = useOnyx(ONYXKEYS.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA);
    const {accountID} = useCurrentUserPersonalDetails();
    const {clearSelectedTransactions} = useSearchSelectionActions();

    const getSectionItemToOpen = (section: FlatNavSection, isSectionOnScreen?: boolean) => {
        const lastItemKey = lastItemKeys?.[section.id];
        // The row of the section on screen opens its own search whatever the role, so only a press from elsewhere keeps
        // the remembered My expenses or My reports
        const unconfirmedDualRoleItem = isSectionOnScreen ? undefined : getUnconfirmedDualRoleItem(section, lastItemKey, hasFreshSearchPageData, accountID);
        return unconfirmedDualRoleItem ?? getFlatNavSectionItemToOpen(section, lastItemKey, isSectionOnScreen);
    };
    const navigateToItem = (item: FlatNavItem) => navigateToFlatNavItem(item, searchFilters, clearSelectedTransactions);
    const getItemRoute = (item: FlatNavItem) => getFlatNavItemRoute(item, searchFilters);

    /** The route a section row opens and links to: its item to open, otherwise its empty state. Undefined when it has neither. */
    const getSectionRoute = (section: FlatNavSection, isSectionOnScreen?: boolean): Route | undefined => {
        const item = getSectionItemToOpen(section, isSectionOnScreen);
        return item ? getItemRoute(item) : section.emptyStateRoute;
    };

    /** Opens the page a section lands on: its item to open, otherwise its empty state. Does nothing when it has neither. */
    const navigateToSection = (section: FlatNavSection, isSectionOnScreen?: boolean) => {
        const item = getSectionItemToOpen(section, isSectionOnScreen);
        if (item) {
            navigateToItem(item);
            return;
        }
        if (section.emptyStateRoute) {
            navigateToFlatNavRoute(section.emptyStateRoute, clearSelectedTransactions);
        }
    };

    return {navigateToItem, getItemRoute, getSectionItemToOpen, getSectionRoute, navigateToSection};
}

export default useFlatNavNavigation;
