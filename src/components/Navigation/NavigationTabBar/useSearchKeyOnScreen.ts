import {useSearchQueryContext} from '@components/Search/SearchContext';

import useSearchTabEmptyStateSectionID from '@libs/Navigation/FlatNav/useSearchTabEmptyStateSectionID';
import type {SearchKey} from '@libs/SearchKeyUtils';

/**
 * The search the Search page shows, undefined off Search and on an empty state page. The search key outlives both, so it
 * still names the search the user left.
 */
function useSearchKeyOnScreen(isSearchFocused: boolean): SearchKey | undefined {
    const {currentSearchKey} = useSearchQueryContext();
    const emptyStateSectionID = useSearchTabEmptyStateSectionID();

    return isSearchFocused && !emptyStateSectionID ? currentSearchKey : undefined;
}

export default useSearchKeyOnScreen;
