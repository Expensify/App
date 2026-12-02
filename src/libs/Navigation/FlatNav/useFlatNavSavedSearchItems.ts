import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import {SAVED_SEARCH_FALLBACK_ICON_NAME} from '@libs/SearchUIUtils';

import useResolvedSavedSearchTitles from '@pages/Search/hooks/useResolvedSavedSearchTitles';
import useSavedSearchIcons from '@pages/Search/hooks/useSavedSearchIcons';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {isUnnamedSavedSearch} from '@src/selectors/SavedSearches';

import type {FlatNavSavedSearchItem} from './types';

import FLAT_NAV from './FLAT_NAV';

/**
 * The saved searches of the Saved section, with their titles and icons resolved and sorted the way the Spend menu lists them. Resolving a
 * title reads a wide slice of Onyx, so `enabled` lets a consumer that is off screen skip it.
 */
function useFlatNavSavedSearchItems(enabled = true): FlatNavSavedSearchItem[] {
    const {localeCompare} = useLocalize();

    const [savedSearches] = useOnyx(ONYXKEYS.SAVED_SEARCHES);
    const savedSearchTitles = useResolvedSavedSearchTitles(savedSearches, enabled);
    const savedSearchIconNames = useSavedSearchIcons(savedSearches);

    return Object.entries(savedSearches ?? {})
        .map(([savedSearchID, item]): FlatNavSavedSearchItem => {
            return {
                type: FLAT_NAV.ITEM_TYPE.SAVED_SEARCH,
                key: savedSearchIDToSearchKey(savedSearchID),
                sectionID: FLAT_NAV.SECTION.SAVED,
                savedSearchID,
                name: item.name,
                title: isUnnamedSavedSearch(item) ? (savedSearchTitles.get(item.query) ?? item.name) : item.name,
                query: item.query,
                iconName: savedSearchIconNames.get(item.query) ?? SAVED_SEARCH_FALLBACK_ICON_NAME,
                pendingAction: item.pendingAction,
                isDisabled: item.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            };
        })
        .sort((a, b) => localeCompare(a.title, b.title));
}

export default useFlatNavSavedSearchItems;
