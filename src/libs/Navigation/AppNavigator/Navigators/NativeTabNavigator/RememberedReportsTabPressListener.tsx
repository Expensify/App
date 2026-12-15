/**
 * The press of the Reports item of the flat nav native bar while the Reports section remembers a search other than all
 * reports and My reports. Resolving that search builds every flat nav section, so it mounts only then, and the tab press listeners
 * handle the press of Reports themselves the rest of the time.
 */
import useOnyx from '@hooks/useOnyx';

import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import {getFlatNavSectionItemToOpen} from '@libs/Navigation/FlatNav/FlatNavUtils';
import useFlatNavSectionRows from '@libs/Navigation/FlatNav/useFlatNavSectionRows';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {getSpendTabSearch} from '@libs/SearchNavigationUtils';
import type {SpendTabSearch} from '@libs/SearchNavigationUtils';
import {getLastSearchQuery} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect} from 'react';

import type {NativeTabLayoutProps} from './NativeTabLayout';

type RememberedReportsTabPressListenerProps = {
    reportsNavigation: NativeTabLayoutProps['descriptors'][string]['navigation'];

    /** The search the user last had open in the Reports section, which may no longer be listed there */
    lastSearchKey: SearchKey;

    /** Opens the search a press on Reports resolves to, on the query the user last left that search with */
    onPress: (search: SpendTabSearch, lastSearchQuery: string | undefined) => void;
};

function RememberedReportsTabPressListener({reportsNavigation, lastSearchKey, onPress}: RememberedReportsTabPressListenerProps) {
    // Reports opens the item the Reports row of the wide layout opens: the remembered search while it is still listed
    // in the Reports section, else all reports.
    const reportsSection = useFlatNavSectionRows(false).find((section) => section.id === FLAT_NAV.SECTION.REPORTS);
    const reportsItem = reportsSection ? getFlatNavSectionItemToOpen(reportsSection, lastSearchKey) : undefined;
    const search: SpendTabSearch =
        reportsItem?.type === FLAT_NAV.ITEM_TYPE.CANNED_SEARCH ? {searchKey: reportsItem.key, searchQuery: reportsItem.searchQuery} : getSpendTabSearch(CONST.SEARCH.SEARCH_KEYS.REPORTS);
    const [lastSearchQuery] = useOnyx(ONYXKEYS.SEARCH_FILTERS, {selector: (searchFilters) => getLastSearchQuery(searchFilters, search.searchKey)});

    useEffect(() => reportsNavigation.addListener('tabPress', () => onPress(search, lastSearchQuery)), [reportsNavigation, onPress, search, lastSearchQuery]);

    return null;
}

export default RememberedReportsTabPressListener;
