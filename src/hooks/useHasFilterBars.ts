import {useSearchQueryContext} from '@components/Search/SearchContext';

import {isSearchQuerySavable} from '@libs/SearchDisplayUtils';
import {hasFiltersChangedFromDefault} from '@libs/SearchQueryUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import {hasVisibleFilterChipsSelector} from '@src/selectors/AdvancedSearchFiltersForm';

import useOnyx from './useOnyx';
import useShouldReturnTripRooms from './useShouldReturnTripRooms';

function useHasFilterBars() {
    const [hasVisibleFilterChips = false] = useOnyx(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM, {selector: hasVisibleFilterChipsSelector});
    const {currentSearchQueryJSON, currentDefaultSearchQueryJSON} = useSearchQueryContext();
    const shouldReturnTripRooms = useShouldReturnTripRooms(currentSearchQueryJSON?.type);

    return (
        hasVisibleFilterChips ||
        isSearchQuerySavable(currentSearchQueryJSON, currentDefaultSearchQueryJSON, undefined, shouldReturnTripRooms) ||
        // Reset can still show by itself when validation hides Save and the filter chips.
        (!!currentSearchQueryJSON && !!currentDefaultSearchQueryJSON && hasFiltersChangedFromDefault(currentSearchQueryJSON, currentDefaultSearchQueryJSON))
    );
}

export default useHasFilterBars;
