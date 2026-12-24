import {useSearchQueryContext} from '@components/Search/SearchContext';

import type {ActiveFlatNavItem, FlatNavSection} from './types';

import {getActiveFlatNavItem} from './FlatNavUtils';
import useSearchTabEmptyStateSectionID from './useSearchTabEmptyStateSectionID';

/**
 * The section and item of the current search. The search key outlives the Search page, so the caller says whether the
 * Search page is the one on screen: that is `selectedTab` on web and the focused route on native.
 */
function useActiveFlatNavItem(sections: FlatNavSection[], isSearchFocused: boolean): ActiveFlatNavItem | undefined {
    const {currentSearchKey} = useSearchQueryContext();
    const emptyStateSectionID = useSearchTabEmptyStateSectionID();

    if (!isSearchFocused) {
        return undefined;
    }
    if (emptyStateSectionID) {
        return {sectionID: emptyStateSectionID, itemKey: undefined, isEmptyState: true};
    }
    return getActiveFlatNavItem(sections, currentSearchKey);
}

export default useActiveFlatNavItem;
