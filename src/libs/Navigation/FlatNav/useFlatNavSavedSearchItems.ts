import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import useResolvedSavedSearchTitles from '@pages/Search/hooks/useResolvedSavedSearchTitles';
import useSavedSearchIcons from '@pages/Search/hooks/useSavedSearchIcons';

import ONYXKEYS from '@src/ONYXKEYS';

import type {FlatNavSavedSearchItem} from './types';

import {buildFlatNavSavedSearchItems} from './FlatNavUtils';

/**
 * The saved searches of the Saved section, with their titles and icons resolved and sorted the way the Spend menu lists them. Resolving a
 * title reads a wide slice of Onyx, so `enabled` lets a consumer that is off screen skip it.
 */
function useFlatNavSavedSearchItems(enabled = true): FlatNavSavedSearchItem[] {
    const {localeCompare} = useLocalize();

    const [savedSearches] = useOnyx(ONYXKEYS.SAVED_SEARCHES);
    const savedSearchTitles = useResolvedSavedSearchTitles(savedSearches, enabled);
    const savedSearchIconNames = useSavedSearchIcons(savedSearches);

    return buildFlatNavSavedSearchItems({savedSearches, localeCompare, titlesByQuery: savedSearchTitles, iconNamesByQuery: savedSearchIconNames});
}

export default useFlatNavSavedSearchItems;
