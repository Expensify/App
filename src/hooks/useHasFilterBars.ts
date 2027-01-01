import {useSearchQueryContext} from '@components/Search/SearchContext';

import {isSearchQuerySavable} from '@libs/SearchDisplayUtils';
import {hasFiltersChangedFromDefault} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {hasVisibleFilterChipsSelector} from '@src/selectors/AdvancedSearchFiltersForm';

import useOnyx from './useOnyx';
import usePermissions from './usePermissions';
import useShouldReturnTripRooms from './useShouldReturnTripRooms';

function useHasFilterBars() {
    const [hasVisibleFilterChips = false] = useOnyx(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM, {selector: hasVisibleFilterChipsSelector});
    const {currentSearchQueryJSON, currentDefaultSearchQueryJSON} = useSearchQueryContext();
    const {isBetaEnabled} = usePermissions();
    const shouldReturnTripRooms = useShouldReturnTripRooms(currentSearchQueryJSON?.type);
    const isBillPayBetaEnabled = isBetaEnabled(CONST.BETAS.NEW_DOT_BILL_PAY);

    return (
        hasVisibleFilterChips ||
        isSearchQuerySavable(currentSearchQueryJSON, currentDefaultSearchQueryJSON, undefined, shouldReturnTripRooms, isBillPayBetaEnabled) ||
        // Reset can still show by itself when validation hides Save and the filter chips.
        (!!currentSearchQueryJSON && !!currentDefaultSearchQueryJSON && hasFiltersChangedFromDefault(currentSearchQueryJSON, currentDefaultSearchQueryJSON))
    );
}

export default useHasFilterBars;
