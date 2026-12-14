import {useSearchQueryContext} from '@components/Search/SearchContext';

import useRootNavigationState from '@hooks/useRootNavigationState';

import {findSearchTabRoute, getSearchTabEmptyStateSectionID} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/nativeTabItemUtils';

import NAVIGATORS from '@src/NAVIGATORS';

import type {ActiveFlatNavItem, FlatNavSection} from './types';

import {getActiveFlatNavItem} from './FlatNavUtils';

/**
 * The section and item of the current search. The search key outlives the Search page, so the caller says whether the
 * Search page is the one on screen: that is `selectedTab` on web and the focused route on native.
 */
function useActiveFlatNavItem(sections: FlatNavSection[], isSearchFocused: boolean): ActiveFlatNavItem | undefined {
    const {currentSearchKey} = useSearchQueryContext();
    // An empty state page shows no search, so the search key still names the search the user left. It is read from the
    // Search tab route rather than the deepest focused screen, so an RHP opened over the empty state does not hide it.
    const emptyStateSectionID = useRootNavigationState((state) => {
        const tabState = state?.routes.findLast((route) => route.name === NAVIGATORS.TAB_NAVIGATOR)?.state;
        return getSearchTabEmptyStateSectionID(findSearchTabRoute(tabState));
    });

    if (!isSearchFocused) {
        return undefined;
    }
    if (emptyStateSectionID) {
        return {sectionID: emptyStateSectionID, itemKey: undefined, isEmptyState: true};
    }
    return getActiveFlatNavItem(sections, currentSearchKey);
}

export default useActiveFlatNavItem;
