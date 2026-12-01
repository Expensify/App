import MenuItemList from '@components/MenuItemList';
import {useSearchSidebarCollapse} from '@components/Navigation/SearchSidebarCollapseStore';
import {useSearchQueryContext} from '@components/Search/SearchContext';

import useDeleteSavedSearch from '@hooks/useDeleteSavedSearch';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useShareSavedSearch from '@hooks/useShareSavedSearch';
import useThemeStyles from '@hooks/useThemeStyles';

import type {SearchKey} from '@libs/SearchKeyUtils';
import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import {navigateToSearch} from '@libs/SearchNavigationUtils';
import {getValidLastQuery, normalizeDatePresetsInQuery} from '@libs/SearchQueryUtils';
import type {SavedSearchMenuItem} from '@libs/SearchUIUtils';
import {createBaseSavedSearchMenuItem, getLastSearchQuery, getOverflowMenu as getOverflowMenuUtil, SAVED_SEARCH_FALLBACK_ICON_NAME, SAVED_SEARCH_ICON_NAMES} from '@libs/SearchUIUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SaveSearchItem} from '@src/types/onyx/SaveSearch';
import type IconAsset from '@src/types/utils/IconAsset';

import {hasUnnamedSavedSearchSelector, isUnnamedSavedSearch} from '@selectors/SavedSearches';
import React from 'react';
import Onyx from 'react-native-onyx';

import useResolvedSavedSearchTitles from './hooks/useResolvedSavedSearchTitles';
import useSavedSearchIcons from './hooks/useSavedSearchIcons';
import SavedSearchItemThreeDotMenu from './SavedSearchItemThreeDotMenu';
import SearchTypeMenuItem from './SearchTypeMenuItem';

const EMPTY_SAVED_SEARCH_TITLES: ReadonlyMap<string, string> = new Map<string, string>();

type SavedSearchMenuItemBuilderParams = {
    item: SaveSearchItem;
    onPress: () => Promise<void>;
    key: string;
    index: number;
    currentSearchKey: SearchKey | undefined;
    title: string;
    getOverflowMenu: (itemSavedSearchID: string, itemQuery: string) => ReturnType<typeof getOverflowMenuUtil>;
    itemStyle: SavedSearchMenuItem['style'];
    isCopied: boolean;
    icon: IconAsset;
};

function buildSavedSearchMenuItem({
    item,
    onPress,
    key,
    index,
    currentSearchKey,
    title,
    getOverflowMenu,
    itemStyle,
    isCopied,
    icon,
}: SavedSearchMenuItemBuilderParams): SavedSearchMenuItem & {icon: IconAsset} {
    const savedSearchKey = savedSearchIDToSearchKey(key);
    const isItemFocused = savedSearchKey === currentSearchKey;
    const baseMenuItem: SavedSearchMenuItem = createBaseSavedSearchMenuItem(item, key, index, title, isItemFocused);

    return {
        ...baseMenuItem,
        icon,
        role: CONST.ROLE.TAB,
        sentryLabel: CONST.SENTRY_LABEL.SEARCH.SAVED_SEARCH_MENU_ITEM,
        onPress,
        rightComponent: (
            <SavedSearchItemThreeDotMenu
                menuItems={getOverflowMenu(key, item.query)}
                isDisabledItem={item.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}
                isCopied={isCopied}
            />
        ),
        style: itemStyle,
    };
}

type SavedSearchListBodyProps = {
    /** Resolved titles by raw query, only read for saved searches that have no custom name */
    savedSearchTitles: ReadonlyMap<string, string>;
};

function SavedSearchListBody({savedSearchTitles}: SavedSearchListBodyProps) {
    const styles = useThemeStyles();
    const {translate, localeCompare} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {isVisuallyCollapsed} = useSearchSidebarCollapse();

    const [savedSearches] = useOnyx(ONYXKEYS.SAVED_SEARCHES);
    const {currentSearchKey} = useSearchQueryContext();

    const {showDeleteModal} = useDeleteSavedSearch();

    const expensifyIcons = useMemoizedLazyExpensifyIcons([...SAVED_SEARCH_ICON_NAMES, 'Pencil', 'Trashcan', 'LinkCopy', 'Checkmark']);
    const {copiedID, handleShare} = useShareSavedSearch();

    const openSavedSearch = async (key: string, item: SaveSearchItem) => {
        // A one-shot read, because the query this search was last left with is only needed once the row is pressed.
        // Subscribing to it would add a render each time a search saves its last-used query.
        const searchFilters = await Onyx.get(ONYXKEYS.SEARCH_FILTERS);
        const savedSearchKey = savedSearchIDToSearchKey(key);
        const itemQuery = normalizeDatePresetsInQuery(getValidLastQuery(getLastSearchQuery(searchFilters, savedSearchKey), item.query));
        navigateToSearch({query: itemQuery, name: item.name, searchKey: savedSearchKey});
    };

    const getOverflowMenu = (itemID: string, itemQuery: string) =>
        getOverflowMenuUtil(expensifyIcons, itemID, translate, showDeleteModal, false, undefined, {
            onShare: () => handleShare(itemID, itemQuery),
            isCopied: copiedID === itemID,
        });

    const itemStyle = [styles.alignItemsCenter];

    // Resolve each saved search's icon once per collection change (see useSavedSearchIcons for why).
    const savedSearchIconNames = useSavedSearchIcons(savedSearches);

    const savedSearchesMenuItems = savedSearches
        ? Object.entries(savedSearches)
              .map(([key, item], index) =>
                  buildSavedSearchMenuItem({
                      item,
                      onPress: () => openSavedSearch(key, item),
                      key,
                      index,
                      currentSearchKey,
                      title: isUnnamedSavedSearch(item) ? (savedSearchTitles.get(item.query) ?? item.name) : item.name,
                      getOverflowMenu,
                      itemStyle,
                      isCopied: copiedID === key,
                      icon: expensifyIcons[savedSearchIconNames.get(item.query) ?? SAVED_SEARCH_FALLBACK_ICON_NAME],
                  }),
              )
              .sort((a, b) => localeCompare(a.title ?? '', b.title ?? ''))
        : [];

    if (isVisuallyCollapsed) {
        return savedSearchesMenuItems.map((item) => (
            <SearchTypeMenuItem
                key={item.key}
                title={item.title ?? ''}
                icon={item.icon}
                focused={item.focused}
                sentryLabel={CONST.SENTRY_LABEL.SEARCH.SAVED_SEARCH_MENU_ITEM}
                onPress={(event) => {
                    if (item.disabled || !item.onPress || !event) {
                        return;
                    }
                    return item.onPress(event);
                }}
            />
        ));
    }

    return (
        <MenuItemList
            menuItems={savedSearchesMenuItems}
            wrapperStyle={[styles.sectionMenuItem(shouldUseNarrowLayout), styles.searchTypeMenuItemPadding]}
            iconWidth={variables.iconSizeNormal}
            iconHeight={variables.iconSizeNormal}
            shouldUseSingleExecution
        />
    );
}

/**
 * Reads the wide slice of Onyx that resolving a title needs (reports, policies, cards, personal details...).
 * Kept apart from the list body so those writes rerender only this component, and the body only when a title actually changes.
 */
function SavedSearchListWithResolvedTitles() {
    const [savedSearches] = useOnyx(ONYXKEYS.SAVED_SEARCHES);
    const savedSearchTitles = useResolvedSavedSearchTitles(savedSearches);

    return <SavedSearchListBody savedSearchTitles={savedSearchTitles} />;
}

function SavedSearchList() {
    // A saved search named after its raw query gets a title resolved from reports, policies, cards and similar data.
    // When every saved search has a custom name, none of that data is subscribed to.
    const [hasUnnamedSavedSearch = false] = useOnyx(ONYXKEYS.SAVED_SEARCHES, {selector: hasUnnamedSavedSearchSelector});

    if (hasUnnamedSavedSearch) {
        return <SavedSearchListWithResolvedTitles />;
    }

    return <SavedSearchListBody savedSearchTitles={EMPTY_SAVED_SEARCH_TITLES} />;
}

export default SavedSearchList;
