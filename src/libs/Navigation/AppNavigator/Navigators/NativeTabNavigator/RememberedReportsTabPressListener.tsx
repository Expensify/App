/**
 * The press of the Reports item of the flat nav native bar while the Reports section remembers a search other than all
 * reports and My reports. Resolving that search builds every flat nav section, so it mounts only then, and the tab press listeners
 * handle the press of Reports themselves the rest of the time.
 */
import useOnyx from '@hooks/useOnyx';

import useRememberedReportsSearch from '@libs/Navigation/FlatNav/useRememberedReportsSearch';
import type {SearchKey} from '@libs/SearchKeyUtils';
import type {SpendTabSearch} from '@libs/SearchNavigationUtils';
import {getLastSearchQuery} from '@libs/SearchUIUtils';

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
    const search = useRememberedReportsSearch(lastSearchKey);
    const [lastSearchQuery] = useOnyx(ONYXKEYS.SEARCH_FILTERS, {selector: (searchFilters) => getLastSearchQuery(searchFilters, search.searchKey)});

    useEffect(() => reportsNavigation.addListener('tabPress', () => onPress(search, lastSearchQuery)), [reportsNavigation, onPress, search, lastSearchQuery]);

    return null;
}

export default RememberedReportsTabPressListener;
