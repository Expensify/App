/**
 * The visible flat nav sections without todo badges or resolved saved search titles, which are too expensive for an
 * always mounted consumer. It skips the beta check because consumers only mount when the beta is on.
 */
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {useSearchTypeMenuSectionsForNavigation} from '@hooks/useSearchTypeMenuSections';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {FlatNavLastSearchKeyBySection} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import type {FlatNavSection} from './types';

import FLAT_NAV from './FLAT_NAV';
import {buildFlatNavSavedSearchItems, buildFlatNavSections} from './FlatNavUtils';

const isNeedsApprovalRememberedSelector = (lastSearchKeyBySection: OnyxEntry<FlatNavLastSearchKeyBySection>) =>
    lastSearchKeyBySection?.[FLAT_NAV.SECTION.REPORTS] === CONST.SEARCH.SEARCH_KEYS.APPROVE;

const isRejectedOrHeldRememberedSelector = (lastSearchKeyBySection: OnyxEntry<FlatNavLastSearchKeyBySection>) => {
    const expensesSearchKey = lastSearchKeyBySection?.[FLAT_NAV.SECTION.EXPENSES];
    return expensesSearchKey === CONST.SEARCH.SEARCH_KEYS.REJECTED || expensesSearchKey === CONST.SEARCH.SEARCH_KEYS.HELD;
};

/**
 * While Search is not focused, the approval and draft watching stays idle, so Reports may lack "Needs approval". The
 * Reports row opens the search the user last had open in it, so while that search is "Needs approval" the section must
 * not fall back from a "Needs approval" that is still there. An approval workflow keeps it listed without any watching,
 * so the approvals are then watched only for a user who sees it through a report awaiting them alone. Expenses keeps
 * a remembered Rejected or Held the same way, since those are listed only while the user has a matching expense.
 */
function useFlatNavSectionRows(isSearchFocused: boolean): FlatNavSection[] {
    const {localeCompare} = useLocalize();
    const [isNeedsApprovalRemembered = false] = useOnyx(ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION, {selector: isNeedsApprovalRememberedSelector});
    const [isRejectedOrHeldRemembered = false] = useOnyx(ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION, {selector: isRejectedOrHeldRememberedSelector});
    const [isLoadingApp = false] = useOnyx(ONYXKEYS.IS_LOADING_APP);
    // Watch Bills during initial app load so the sidebar row populates once OpenApp hydrates reports, then freeze off Search until a bill or invoice report arrives.
    const typeMenuSections = useSearchTypeMenuSectionsForNavigation(isSearchFocused, true, isNeedsApprovalRemembered, isRejectedOrHeldRemembered, isLoadingApp);
    const [savedSearches] = useOnyx(ONYXKEYS.SAVED_SEARCHES);

    // Sorting by name avoids resolving titles, so for never renamed searches the Saved row may not open the first one the subnav lists.
    return buildFlatNavSections({
        typeMenuSections,
        savedSearchItems: buildFlatNavSavedSearchItems({
            savedSearches,
            localeCompare,
        }),
    });
}

export default useFlatNavSectionRows;
