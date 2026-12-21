import {useSearchSidebarCollapse} from '@components/Navigation/SearchSidebarCollapseStore';
import {useSearchQueryContext} from '@components/Search/SearchContext';

import useDeleteSavedSearch from '@hooks/useDeleteSavedSearch';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useShareSavedSearch from '@hooks/useShareSavedSearch';
import useSingleExecution from '@hooks/useSingleExecution';

import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import {navigateToSearch} from '@libs/SearchNavigationUtils';
import {getValidLastQuery, normalizeDatePresetsInQuery} from '@libs/SearchQueryUtils';
import {getLastSearchQuery, getOverflowMenu as getOverflowMenuUtil, SAVED_SEARCH_FALLBACK_ICON_NAME, SAVED_SEARCH_ICON_NAMES} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SaveSearchItem} from '@src/types/onyx/SaveSearch';

import {hasUnnamedSavedSearchSelector, isUnnamedSavedSearch} from '@selectors/SavedSearches';
import React from 'react';
import Onyx from 'react-native-onyx';

import useResolvedSavedSearchTitles from './hooks/useResolvedSavedSearchTitles';
import useSavedSearchIcons from './hooks/useSavedSearchIcons';
import SavedSearchListRow from './SavedSearchListRow';
import SearchTypeMenuItem from './SearchTypeMenuItem';

const EMPTY_SAVED_SEARCH_TITLES: ReadonlyMap<string, string> = new Map<string, string>();

type SavedSearchListBodyProps = {
    /** Resolved titles by raw query, only read for saved searches that have no custom name */
    savedSearchTitles: ReadonlyMap<string, string>;
};

function SavedSearchListBody({savedSearchTitles}: SavedSearchListBodyProps) {
    const {translate, localeCompare} = useLocalize();
    const {singleExecution} = useSingleExecution();
    const {isVisuallyCollapsed} = useSearchSidebarCollapse();

    const [savedSearches] = useOnyx(ONYXKEYS.SAVED_SEARCHES);
    const {currentSearchKey} = useSearchQueryContext();

    const {showDeleteModal} = useDeleteSavedSearch();

    const expensifyIcons = useMemoizedLazyExpensifyIcons([...SAVED_SEARCH_ICON_NAMES, 'Pencil', 'Trashcan', 'LinkCopy', 'Checkmark']);
    const {copiedID, handleShare} = useShareSavedSearch();

    const openSavedSearch = async (key: string, item: SaveSearchItem) => {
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

    // Resolve each saved search's icon once per collection change (see useSavedSearchIcons for why).
    const savedSearchIconNames = useSavedSearchIcons(savedSearches);

    const savedSearchRows = savedSearches
        ? Object.entries(savedSearches)
              .map(([key, item]) => ({
                  key,
                  item,
                  title: isUnnamedSavedSearch(item) ? (savedSearchTitles.get(item.query) ?? item.name) : item.name,
                  icon: expensifyIcons[savedSearchIconNames.get(item.query) ?? SAVED_SEARCH_FALLBACK_ICON_NAME],
                  isFocused: savedSearchIDToSearchKey(key) === currentSearchKey,
                  isDisabled: item.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
              }))
              .sort((a, b) => localeCompare(a.title, b.title))
        : [];

    if (isVisuallyCollapsed) {
        return savedSearchRows.map(({key, item, title, icon, isFocused, isDisabled}) => (
            <SearchTypeMenuItem
                key={key}
                title={title}
                icon={icon}
                focused={isFocused}
                sentryLabel={CONST.SENTRY_LABEL.SEARCH.SAVED_SEARCH_MENU_ITEM}
                onPress={(event) => {
                    if (isDisabled || !event) {
                        return;
                    }
                    return openSavedSearch(key, item);
                }}
            />
        ));
    }

    return savedSearchRows.map(({key, item, title, icon, isFocused, isDisabled}) => (
        <SavedSearchListRow
            key={key}
            title={title}
            icon={icon}
            isFocused={isFocused}
            isDisabled={isDisabled}
            pendingAction={item.pendingAction}
            onPress={singleExecution(() => openSavedSearch(key, item))}
            overflowMenuItems={getOverflowMenu(key, item.query)}
            isCopied={copiedID === key}
        />
    ));
}

function SavedSearchListWithResolvedTitles() {
    const [savedSearches] = useOnyx(ONYXKEYS.SAVED_SEARCHES);
    const savedSearchTitles = useResolvedSavedSearchTitles(savedSearches);

    return <SavedSearchListBody savedSearchTitles={savedSearchTitles} />;
}

function SavedSearchList() {
    const [hasUnnamedSavedSearch = false] = useOnyx(ONYXKEYS.SAVED_SEARCHES, {selector: hasUnnamedSavedSearchSelector});

    if (hasUnnamedSavedSearch) {
        return <SavedSearchListWithResolvedTitles />;
    }

    return <SavedSearchListBody savedSearchTitles={EMPTY_SAVED_SEARCH_TITLES} />;
}

export default SavedSearchList;
