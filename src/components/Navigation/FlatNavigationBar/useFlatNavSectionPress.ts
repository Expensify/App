/** Press handler for opening a flat nav section's default item. */
import useOnyx from '@hooks/useOnyx';

import clearSelectedText from '@libs/clearSelectedText/clearSelectedText';
import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import {doesRouteOpenPreloadedSearch} from '@libs/Navigation/FlatNav/FlatNavUtils';
import type {ActiveFlatNavItem, FlatNavSection} from '@libs/Navigation/FlatNav/types';
import useFlatNavNavigation from '@libs/Navigation/FlatNav/useFlatNavNavigation';
import {getIdlePreloadedSearchQuery} from '@libs/Navigation/helpers/searchTabPreloadStore';
import {startNavigateToReportsTabSpans} from '@libs/telemetry/startTabNavigationSpans';

import ONYXKEYS from '@src/ONYXKEYS';

type UseFlatNavSectionPressParams = {
    /** Whether the Search page is the one on screen, which makes the press a move between sections instead of a tab switch */
    isSearchSelected: boolean;

    activeItem: ActiveFlatNavItem | undefined;
};

/** Returns the handler that opens the item a section lands on, on the query the user last left it with. */
function useFlatNavSectionPress({isSearchSelected, activeItem}: UseFlatNavSectionPressParams) {
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const {navigateToSection, getSectionRoute, getSectionItemToOpen} = useFlatNavNavigation();

    return (section: FlatNavSection) => {
        const isSectionOnScreen = isSearchSelected && activeItem?.sectionID === section.id;
        const sectionRoute = getSectionRoute(section, isSectionOnScreen);
        if (!sectionRoute) {
            return;
        }

        // The user is already looking at what the row opens. Without an item to open that is the section's empty state. A search that
        // only belongs to the section, e.g. a deleted saved search reached with Back, is not it, so the row still opens the empty state.
        const item = getSectionItemToOpen(section, isSectionOnScreen);
        const isAlreadyOpen = item ? activeItem?.itemKey === item.key : !!activeItem?.isEmptyState && activeItem.sectionID === section.id;
        if (isSearchSelected && isAlreadyOpen) {
            return;
        }

        clearSelectedText();
        interceptAnonymousUser(() => {
            // Only coming from another tab is a tab switch worth timing. Moving between sections is a navigation inside Search.
            if (!isSearchSelected) {
                startNavigateToReportsTabSpans({opensPreloadedSearch: doesRouteOpenPreloadedSearch(sectionRoute, getIdlePreloadedSearchQuery())});
            }
            navigateToSection(section, isSectionOnScreen);
        }, session);
    };
}

export default useFlatNavSectionPress;
