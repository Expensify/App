/**
 * The search the Reports item of the flat nav tab bar opens while the Reports section remembers a search other than all
 * reports and My reports. Resolving that search builds every flat nav section, so the bar mounts a caller only then.
 */
import type {SearchKey} from '@libs/SearchKeyUtils';
import {getSpendTabSearch} from '@libs/SearchNavigationUtils';
import type {SpendTabSearch} from '@libs/SearchNavigationUtils';

import CONST from '@src/CONST';

import FLAT_NAV from './FLAT_NAV';
import {getFlatNavSectionItemToOpen} from './FlatNavUtils';
import useFlatNavSectionRows from './useFlatNavSectionRows';

/** `lastSearchKey` is the search the user last had open in the Reports section, which may no longer be listed there. */
function useRememberedReportsSearch(lastSearchKey: SearchKey): SpendTabSearch {
    // Reports opens the item the Reports row of the wide layout opens: the remembered search while it is still listed
    // in the Reports section, else all reports.
    const reportsSection = useFlatNavSectionRows(false).find((section) => section.id === FLAT_NAV.SECTION.REPORTS);
    const reportsItem = reportsSection ? getFlatNavSectionItemToOpen(reportsSection, lastSearchKey) : undefined;
    return reportsItem?.type === FLAT_NAV.ITEM_TYPE.CANNED_SEARCH ? {searchKey: reportsItem.key, searchQuery: reportsItem.searchQuery} : getSpendTabSearch(CONST.SEARCH.SEARCH_KEYS.REPORTS);
}

export default useRememberedReportsSearch;
