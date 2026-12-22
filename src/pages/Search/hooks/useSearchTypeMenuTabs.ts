// The tabs of the narrow Spend page with the search each one opens. It goes through every report and transaction for the
// counts, so only the tab row uses it. The swipe over the results gets the tabs from SearchTypeMenuTabsContext.
import {useSearchQueryContext} from '@components/Search/SearchContext';
import type {TabSelectorBaseItem} from '@components/TabSelector/types';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import {useSearchTypeMenuSectionsForNavigation} from '@hooks/useSearchTypeMenuSections';
import useStableReference from '@hooks/useStableReference';
import useThemeStyles from '@hooks/useThemeStyles';
import useTodoCounts from '@hooks/useTodoCounts';

import {setSearchContext} from '@libs/actions/Search';
import useActiveAccountingSubtabDefinition from '@libs/Navigation/FlatNav/useActiveAccountingSubtabDefinition';
import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {getValidLastQuery, normalizeDatePresetsInQuery} from '@libs/SearchQueryUtils';
import {
    getItemBadgeText,
    getLastSearchQuery,
    getSearchTypeMenuTabSentryLabel,
    SAVED_SEARCH_FALLBACK_ICON_NAME,
    SAVED_SEARCH_ICON_NAMES,
    SEARCH_TYPE_MENU_ICON_NAMES,
} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {isUnnamedSavedSearch} from '@src/selectors/SavedSearches';
import type {SaveSearchItem} from '@src/types/onyx/SaveSearch';

import {useNavigation} from '@react-navigation/native';
import {deepEqual} from 'fast-equals';
import Onyx from 'react-native-onyx';

import useResolvedSavedSearchTitles from './useResolvedSavedSearchTitles';
import useSavedSearchIcons from './useSavedSearchIcons';

type SearchTypeMenuTabs = {
    tabs: Array<TabSelectorBaseItem<SearchKey>>;
    activeTabKey: SearchKey | undefined;

    /** The query a tab opens: the one the user last left it with, or its default. The caller reads the saved filters, so the row does not render on each of their changes. */
    getTabQuery: (tabKey: SearchKey, searchFilters: Parameters<typeof getLastSearchQuery>[0]) => string | undefined;
    getTabDefaultQuery: (tabKey: SearchKey) => string | undefined;
    openTab: (tabKey: SearchKey) => Promise<void>;
};

type UseSearchTypeMenuTabsParams = {
    /** Whether the page is on screen. The counts and sections are not kept up to date while it is not. */
    isFocused: boolean;

    shouldResolveSavedSearchTitles: boolean;
};

function isHiddenSavedSearch(savedSearch: SaveSearchItem, isOffline: boolean) {
    return savedSearch.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && !isOffline;
}

function useSearchTypeMenuTabs({isFocused, shouldResolveSavedSearchTitles}: UseSearchTypeMenuTabsParams): SearchTypeMenuTabs {
    const {isOffline} = useNetwork();
    const navigation = useNavigation();
    const {translate, localeCompare} = useLocalize();
    const styles = useThemeStyles();
    const typeMenuSections = useSearchTypeMenuSectionsForNavigation(isFocused);
    const [savedSearches] = useOnyx(ONYXKEYS.SAVED_SEARCHES);
    const {counts: reportCounts} = useTodoCounts(isFocused);
    const {currentSearchKey} = useSearchQueryContext();
    const accountingSubtabDefinition = useActiveAccountingSubtabDefinition();
    const savedSearchTitles = useResolvedSavedSearchTitles(savedSearches, shouldResolveSavedSearchTitles);
    const expensifyIcons = useMemoizedLazyExpensifyIcons([...SEARCH_TYPE_MENU_ICON_NAMES, ...SAVED_SEARCH_ICON_NAMES]);

    // Resolve each saved search's icon once per collection change (see useSavedSearchIcons for why).
    const savedSearchIconNames = useSavedSearchIcons(savedSearches);

    const queryMap = new Map<SearchKey, {query: string; name?: string}>();
    const tabItems: Array<TabSelectorBaseItem<SearchKey>> = [];

    const savedSearchesTabItems: Array<TabSelectorBaseItem<SearchKey>> = savedSearches
        ? Object.entries(savedSearches)
              .map(([key, item]): TabSelectorBaseItem<SearchKey> | null => {
                  if (isHiddenSavedSearch(item, isOffline)) {
                      return null;
                  }

                  const title = isUnnamedSavedSearch(item) ? (savedSearchTitles.get(item.query) ?? item.name) : item.name;

                  const savedSearchKey = savedSearchIDToSearchKey(key);
                  queryMap.set(savedSearchKey, {query: item.query ?? '', name: item.name});

                  return {
                      key: savedSearchKey,
                      sentryLabel: CONST.SENTRY_LABEL.SEARCH.SAVED_SEARCH_TAB,
                      icon: expensifyIcons[savedSearchIconNames.get(item.query) ?? SAVED_SEARCH_FALLBACK_ICON_NAME],
                      title,
                      isDisabled: item.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                      pendingAction: item.pendingAction,
                      // Saved-search tabs opt into the long-press / right-click menu (share / delete) via onLongTabPress.
                      shouldEnableLongPress: true,
                  };
              })
              .filter((item) => item !== null)
              .sort((a, b) => localeCompare(a?.title ?? '', b?.title ?? ''))
        : [];

    // A subtab page lists only its own searches, the way the wide layout shows them as its tabs. A link can open a search
    // the user cannot see, and then the full list stays, since no pill could be selected.
    const isOnVisibleSearch = typeMenuSections.some((section) => section.menuItems.some((item) => item.key === currentSearchKey));
    const scopedSubtabDefinition = isOnVisibleSearch ? accountingSubtabDefinition : undefined;

    for (const section of typeMenuSections) {
        if (section.translationPath === 'search.savedSearchesMenuItemTitle') {
            if (!scopedSubtabDefinition) {
                tabItems.push(...savedSearchesTabItems);
            }
        } else {
            for (const item of section.menuItems) {
                if (scopedSubtabDefinition && !scopedSubtabDefinition.searchKeys.some((searchKey) => searchKey === item.key)) {
                    continue;
                }
                const badgeText = getItemBadgeText(item.key, reportCounts);
                const title = translate(item.translationPath);

                tabItems.push({
                    key: item.key,
                    sentryLabel: getSearchTypeMenuTabSentryLabel(item.key),
                    icon: expensifyIcons[item.icon],
                    title,
                    badgeText,
                    isBadgeCondensed: true,
                    badgeStyles: styles.tabSelectorBadge,
                });
                queryMap.set(item.key, {query: item.searchQuery});
            }
        }
    }

    // The sections are rebuilt on every policy, card or report write. Tab items must stay plain data for deepEqual to match.
    const stableMenu = useStableReference({tabItems, queryMap}, deepEqual);

    const getTabQuery: SearchTypeMenuTabs['getTabQuery'] = (tabKey, searchFilters) => {
        const searchData = stableMenu.queryMap.get(tabKey);
        return searchData ? normalizeDatePresetsInQuery(getValidLastQuery(getLastSearchQuery(searchFilters, tabKey), searchData.query, tabKey)) : undefined;
    };

    const getTabDefaultQuery = (tabKey: SearchKey) => {
        const searchData = stableMenu.queryMap.get(tabKey);
        return searchData ? normalizeDatePresetsInQuery(searchData.query) : undefined;
    };

    const openTab = async (tabKey: SearchKey) => {
        const query = getTabQuery(tabKey, await Onyx.get(ONYXKEYS.SEARCH_FILTERS));
        if (query === undefined) {
            return;
        }
        setSearchContext(false);
        navigation.dispatch({
            type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS,
            payload: {
                params: {q: query, name: stableMenu.queryMap.get(tabKey)?.name, rawQuery: undefined, searchKey: tabKey},
            },
        });
    };

    return {tabs: stableMenu.tabItems, activeTabKey: currentSearchKey, getTabQuery, getTabDefaultQuery, openTab};
}

export default useSearchTypeMenuTabs;
export {isHiddenSavedSearch};
export type {SearchTypeMenuTabs};
