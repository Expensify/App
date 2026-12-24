import useRootNavigationState from '@hooks/useRootNavigationState';

import NAVIGATORS from '@src/NAVIGATORS';

import type {FlatNavSectionID} from './types';

import {findSearchTabRoute, getSearchTabEmptyStateSectionID} from './searchTabRouteUtils';

/**
 * The section whose empty state page the Search tab shows, undefined while it shows a search. An empty state page shows
 * no search, so the search key still names the search the user left.
 */
function useSearchTabEmptyStateSectionID(): FlatNavSectionID | undefined {
    // It is read from the Search tab route rather than the deepest focused screen, so an RHP opened over the empty state
    // does not hide it.
    return useRootNavigationState((state) => {
        const tabState = state?.routes.findLast((route) => route.name === NAVIGATORS.TAB_NAVIGATOR)?.state;
        return getSearchTabEmptyStateSectionID(findSearchTabRoute(tabState));
    });
}

export default useSearchTabEmptyStateSectionID;
