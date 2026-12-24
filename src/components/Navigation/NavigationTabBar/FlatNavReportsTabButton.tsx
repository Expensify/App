/**
 * The Reports tab of the flat nav bar on narrow web. As on the native bar, it opens the search the user last had open
 * in the Reports section, and all reports while a search of that section is already on screen.
 */
import useOnyx from '@hooks/useOnyx';

import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import {getFlatNavSectionIDForSearchKey} from '@libs/Navigation/FlatNav/FlatNavUtils';
import useRememberedReportsSearch from '@libs/Navigation/FlatNav/useRememberedReportsSearch';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {buildMyReportsSearchQuery} from '@libs/SearchSuggestionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {FlatNavLastSearchKeyBySection} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {accountIDSelector} from '@selectors/Session';
import React from 'react';

import FlatNavSpendTabButton from './FlatNavSpendTabButton';

type FlatNavReportsTabButtonProps = {
    /** Whether the Search page is the one on screen */
    isSearchFocused: boolean;

    /** The search the Search page shows. Undefined off Search and on an empty state page. */
    searchKeyOnScreen: SearchKey | undefined;

    isSelected: boolean;
};

type RememberedReportsTabButtonProps = FlatNavReportsTabButtonProps & {
    /** The search the user last had open in the Reports section, which may no longer be listed there */
    lastSearchKey: SearchKey;

    /** Whether Search shows a search of the Reports section, which makes the tab open all reports */
    isReportsSectionOnScreen: boolean;
};

const reportsLastSearchKeySelector = (lastSearchKeyBySection: OnyxEntry<FlatNavLastSearchKeyBySection>) => lastSearchKeyBySection?.[FLAT_NAV.SECTION.REPORTS];

function RememberedReportsTabButton({lastSearchKey, isReportsSectionOnScreen, isSearchFocused, searchKeyOnScreen, isSelected}: RememberedReportsTabButtonProps) {
    const rememberedSearch = useRememberedReportsSearch(lastSearchKey);

    return (
        <FlatNavSpendTabButton
            searchKey={CONST.SEARCH.SEARCH_KEYS.REPORTS}
            search={isReportsSectionOnScreen ? undefined : rememberedSearch}
            isSearchFocused={isSearchFocused}
            searchKeyOnScreen={searchKeyOnScreen}
            isSelected={isSelected}
        />
    );
}

function FlatNavReportsTabButton({isSearchFocused, searchKeyOnScreen, isSelected}: FlatNavReportsTabButtonProps) {
    const [accountID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const [lastSearchKey] = useOnyx(ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION, {selector: reportsLastSearchKeySelector});
    // A press while Search shows a search of the Reports section opens all reports rather than the remembered search,
    // as the Reports row of the wide layout does.
    const isReportsSectionOnScreen = getFlatNavSectionIDForSearchKey(searchKeyOnScreen) === FLAT_NAV.SECTION.REPORTS;
    const isMyReportsRemembered = lastSearchKey === CONST.SEARCH.SEARCH_KEYS.MY_REPORTS;

    // All reports and My reports are listed for every user, so only the other searches of the Reports section need the
    // sections built to tell whether they can still be opened.
    if (lastSearchKey && lastSearchKey !== CONST.SEARCH.SEARCH_KEYS.REPORTS && !isMyReportsRemembered) {
        return (
            <RememberedReportsTabButton
                lastSearchKey={lastSearchKey}
                isReportsSectionOnScreen={isReportsSectionOnScreen}
                isSearchFocused={isSearchFocused}
                searchKeyOnScreen={searchKeyOnScreen}
                isSelected={isSelected}
            />
        );
    }

    const shouldOpenMyReports = isMyReportsRemembered && !!accountID && !isReportsSectionOnScreen;
    return (
        <FlatNavSpendTabButton
            searchKey={CONST.SEARCH.SEARCH_KEYS.REPORTS}
            search={shouldOpenMyReports ? {searchKey: CONST.SEARCH.SEARCH_KEYS.MY_REPORTS, searchQuery: buildMyReportsSearchQuery(accountID)} : undefined}
            isSearchFocused={isSearchFocused}
            searchKeyOnScreen={searchKeyOnScreen}
            isSelected={isSelected}
        />
    );
}

export default FlatNavReportsTabButton;
