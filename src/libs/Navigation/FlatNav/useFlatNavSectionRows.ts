/**
 * The visible flat nav sections without todo badges or resolved saved search titles, which are too expensive for an
 * always mounted consumer. It skips the beta check because consumers only mount when the beta is on.
 */
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {useSearchTypeMenuSectionsForNavigation} from '@hooks/useSearchTypeMenuSections';

import ONYXKEYS from '@src/ONYXKEYS';
import {accountIDSelector} from '@src/selectors/Session';

import type {FlatNavSection} from './types';

import {buildFlatNavSavedSearchItems, buildFlatNavSections} from './FlatNavUtils';

/**
 * While Search is not focused, the approval and draft watching stays idle, so Reports may lack "Needs approval". That is
 * safe because the rows show no subnav then and the item a row opens does not change.
 */
function useFlatNavSectionRows(isSearchFocused: boolean): FlatNavSection[] {
    const {localeCompare} = useLocalize();
    const typeMenuSections = useSearchTypeMenuSectionsForNavigation(isSearchFocused, true);
    const [savedSearches] = useOnyx(ONYXKEYS.SAVED_SEARCHES);
    const [currentUserAccountID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});

    // Sorting by name avoids resolving titles, so for never renamed searches the Saved row may not open the first one the subnav lists.
    return buildFlatNavSections({
        typeMenuSections,
        savedSearchItems: buildFlatNavSavedSearchItems({
            savedSearches,
            localeCompare,
        }),
        currentUserAccountID,
    });
}

export default useFlatNavSectionRows;
