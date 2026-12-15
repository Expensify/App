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
    const {navigateToItem, getItemRoute, getSectionItemToOpen} = useFlatNavNavigation();

    return (section: FlatNavSection) => {
        const item = getSectionItemToOpen(section, isSearchSelected && activeItem?.sectionID === section.id);
        if (!item) {
            return;
        }

        // The user is already looking at what the row opens.
        if (isSearchSelected && activeItem?.itemKey === item.key) {
            return;
        }

        clearSelectedText();
        interceptAnonymousUser(() => {
            // Only coming from another tab is a tab switch worth timing. Moving between sections is a navigation inside Search.
            if (!isSearchSelected) {
                startNavigateToReportsTabSpans({opensPreloadedSearch: doesRouteOpenPreloadedSearch(getItemRoute(item), getIdlePreloadedSearchQuery())});
            }
            navigateToItem(item);
        }, session);
    };
}

export default useFlatNavSectionPress;
