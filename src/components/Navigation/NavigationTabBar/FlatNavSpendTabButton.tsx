/** The Expenses or Reports tab of the flat nav bar on narrow web, which opens Search on the query the user last left the tab's search with. */
import {useMoreMenuActions} from '@components/Navigation/MoreMenu/MoreMenuContext';
import {PressableWithFeedback} from '@components/Pressable';
import {useSearchSelectionActions} from '@components/Search/SearchContext';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import openSearchFromTabBar from '@libs/Navigation/FlatNavTabBar/openSearchFromTabBar';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {getSpendTabRoute, getSpendTabSearch, navigateToSpendTab} from '@libs/SearchNavigationUtils';
import type {SpendTabSearch, SpendTabSearchKey} from '@libs/SearchNavigationUtils';
import {getLastSearchQuery} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {authTokenTypeSelector} from '@selectors/Session';
import React from 'react';

import TabBarItem from './TabBarItem';
import useSignedInLinkRoute from './useSignedInLinkRoute';

type FlatNavSpendTabButtonProps = {
    /** The tab, named by its own search */
    searchKey: SpendTabSearchKey;

    /** The search the tab opens. Defaults to the tab's own search, e.g. all reports for Reports. */
    search?: SpendTabSearch;

    /** Whether the Search page is the one on screen */
    isSearchFocused: boolean;

    /** The search the Search page shows. Undefined off Search and on an empty state page. */
    searchKeyOnScreen: SearchKey | undefined;

    isSelected: boolean;
};

function FlatNavSpendTabButton({searchKey, search = getSpendTabSearch(searchKey), isSearchFocused, searchKeyOnScreen, isSelected}: FlatNavSpendTabButtonProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Receipt', 'Document']);
    const isReportsTab = searchKey === CONST.SEARCH.SEARCH_KEYS.REPORTS;
    const [lastSearchQuery] = useOnyx(ONYXKEYS.SEARCH_FILTERS, {selector: (searchFilters) => getLastSearchQuery(searchFilters, search.searchKey)});
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const getSignedInLinkRoute = useSignedInLinkRoute();
    const {closeMoreMenu} = useMoreMenuActions();
    const label = translate(isReportsTab ? 'common.reports' : 'common.expenses');

    const openSpendTab = () => {
        closeMoreMenu();
        // A tap on the search already on screen does nothing, as on the native bar.
        if (searchKeyOnScreen === search.searchKey) {
            return;
        }
        openSearchFromTabBar(() => navigateToSpendTab(search, lastSearchQuery, clearSelectedTransactions), isSearchFocused, session);
    };

    return (
        <PressableWithFeedback
            onPress={openSpendTab}
            linkRoute={getSignedInLinkRoute(getSpendTabRoute(search, lastSearchQuery))}
            role={CONST.ROLE.TAB}
            accessibilityLabel={label}
            accessibilityState={{selected: isSelected}}
            wrapperStyle={styles.navigationTabBarSlot}
            style={styles.navigationTabBarItem}
            sentryLabel={isReportsTab ? CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.REPORTS : CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.EXPENSES}
        >
            <TabBarItem
                icon={isReportsTab ? expensifyIcons.Document : expensifyIcons.Receipt}
                label={label}
                isSelected={isSelected}
                numberOfLines={1}
            />
        </PressableWithFeedback>
    );
}

export default FlatNavSpendTabButton;
