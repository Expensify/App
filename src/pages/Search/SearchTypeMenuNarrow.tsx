import type BaseModalProps from '@components/Modal/types';
import PopoverMenu from '@components/PopoverMenu';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import {useSearchQueryContext} from '@components/Search/SearchContext';
import type {SearchQueryJSON} from '@components/Search/types';
import TabSelectorBase from '@components/TabSelector/TabSelectorBase';
import TabSelectorContextProvider from '@components/TabSelector/TabSelectorContext';
import type {TabSelectorBaseItem} from '@components/TabSelector/types';

import useDeleteSavedSearch from '@hooks/useDeleteSavedSearch';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {useSearchTypeMenuSectionsForNavigation} from '@hooks/useSearchTypeMenuSections';
import useShareSavedSearch, {MENU_CLOSE_DELAY_MS} from '@hooks/useShareSavedSearch';
import useStableReference from '@hooks/useStableReference';
import useThemeStyles from '@hooks/useThemeStyles';
import useTodoCounts from '@hooks/useTodoCounts';

import {setSearchContext} from '@libs/actions/Search';
import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import {buildFlatNavSavedSearchItems, buildFlatNavSections, getFlatNavNarrowTabs} from '@libs/Navigation/FlatNav/FlatNavUtils';
import useActiveAccountingSubtabDefinition from '@libs/Navigation/FlatNav/useActiveAccountingSubtabDefinition';
import {savedSearchIDToSearchKey, searchKeyToSavedSearchID} from '@libs/SearchKeyUtils';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {getValidLastQuery, normalizeDatePresetsInQuery} from '@libs/SearchQueryUtils';
import {
    getItemBadgeText,
    getLastSearchQuery,
    getOverflowMenu,
    getSearchTypeMenuTabSentryLabel,
    SAVED_SEARCH_FALLBACK_ICON_NAME,
    SAVED_SEARCH_ICON_NAMES,
    SEARCH_TYPE_MENU_ICON_NAMES,
} from '@libs/SearchUIUtils';
import type {SearchTypeMenuItem} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import {isUnnamedSavedSearch} from '@src/selectors/SavedSearches';
import type {SaveSearchItem} from '@src/types/onyx/SaveSearch';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import type {ComponentRef} from 'react';

// NOTE: This component has a static twin in SearchPageNarrow/StaticSearchTypeMenu.tsx
// used for fast perceived performance. If you change the UI here, verify the
// static version still looks visually identical.
import {useIsFocused, useNavigation} from '@react-navigation/native';
import {deepEqual} from 'fast-equals';
import React, {useRef, useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import useResolvedSavedSearchTitles from './hooks/useResolvedSavedSearchTitles';
import useSavedSearchIcons from './hooks/useSavedSearchIcons';

type SearchTypeMenuNarrowProps = {
    queryJSON?: SearchQueryJSON;
    onTabPress?: () => void;
};

type SearchTypeMenuNarrowContentProps = {
    tabs: Array<TabSelectorBaseItem<SearchKey>>;
    activeTabKey: SearchKey | undefined;
    onActiveTabPress?: (key: SearchKey) => void;
    onTabPress?: (key: SearchKey) => Promise<void>;
    onLongTabPress?: (key: SearchKey) => void;
    containerRef?: React.RefObject<ComponentRef<typeof View> | null>;
    children?: React.ReactNode;
};

function SearchTypeMenuNarrowContent({tabs, activeTabKey, onActiveTabPress, onTabPress: onTabPressContent, onLongTabPress, containerRef, children}: SearchTypeMenuNarrowContentProps) {
    const styles = useThemeStyles();
    const {pageGutter} = useLayoutSpacing();

    return (
        <View
            ref={containerRef}
            style={[styles.appBG, styles.pt1]}
        >
            <TabSelectorContextProvider activeTabKey={activeTabKey}>
                <TabSelectorBase
                    contentContainerStyles={pageGutter}
                    tabs={tabs}
                    activeTabKey={activeTabKey}
                    onActiveTabPress={onActiveTabPress}
                    onTabPress={onTabPressContent}
                    onLongTabPress={onLongTabPress}
                />
            </TabSelectorContextProvider>
            {children}
        </View>
    );
}

function isHiddenSavedSearch(savedSearch: SaveSearchItem, isOffline: boolean) {
    return savedSearch.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && !isOffline;
}

function SearchTypeMenuNarrow({queryJSON, onTabPress}: SearchTypeMenuNarrowProps) {
    const {isOffline} = useNetwork();
    const {isBetaEnabled} = usePermissions();
    const navigation = useNavigation();
    const {translate, localeCompare} = useLocalize();
    const styles = useThemeStyles();
    const isFocused = useIsFocused();
    const typeMenuSections = useSearchTypeMenuSectionsForNavigation(isFocused);
    const [restoreFocusType, setRestoreFocusType] = useState<BaseModalProps['restoreFocusType']>();

    const [savedSearches] = useOnyx(ONYXKEYS.SAVED_SEARCHES);
    const {counts: reportCounts} = useTodoCounts(isFocused);
    const {currentSearchKey} = useSearchQueryContext();
    const accountingSubtabDefinition = useActiveAccountingSubtabDefinition();

    const savedSearchTitles = useResolvedSavedSearchTitles(savedSearches, !!queryJSON);

    const [savedSearchToModifyKey, setSavedSearchToModifyKey] = useState<SearchKey | null>(null);
    const menuAnchorRef = useRef<ComponentRef<typeof View>>(null);
    const {showDeleteModal} = useDeleteSavedSearch();

    const {copiedID, handleShare} = useShareSavedSearch();

    const expensifyIcons = useMemoizedLazyExpensifyIcons([...SEARCH_TYPE_MENU_ICON_NAMES, ...SAVED_SEARCH_ICON_NAMES, 'Trashcan', 'LinkCopy', 'Checkmark']);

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

    const buildCannedSearchTab = (key: SearchKey, translationPath: TranslationPaths, iconName: SearchTypeMenuItem['icon']): TabSelectorBaseItem<SearchKey> => ({
        key,
        sentryLabel: getSearchTypeMenuTabSentryLabel(key),
        icon: expensifyIcons[iconName],
        title: translate(translationPath),
        badgeText: getItemBadgeText(key, reportCounts),
        isBadgeCondensed: true,
        badgeStyles: styles.tabSelectorBadge,
    });

    // With flat nav, the page lists only the searches of the section it shows, the way the flat navigation bar lists
    // them under the section's row.
    const sectionTabs = isBetaEnabled(CONST.BETAS.FLAT_NAV)
        ? getFlatNavNarrowTabs({
              sections: buildFlatNavSections({typeMenuSections, savedSearchItems: buildFlatNavSavedSearchItems({savedSearches, localeCompare})}),
              searchKey: currentSearchKey,
              isOffline,
              accountingSubtabDefinition,
          })
        : undefined;

    if (sectionTabs?.sectionID === FLAT_NAV.SECTION.SAVED) {
        tabItems.push(...savedSearchesTabItems);
    } else if (sectionTabs) {
        for (const item of sectionTabs.items) {
            if (item.type !== FLAT_NAV.ITEM_TYPE.CANNED_SEARCH) {
                continue;
            }
            tabItems.push(buildCannedSearchTab(item.key, item.translationPath, item.iconName));
            queryMap.set(item.key, {query: item.searchQuery});
        }
    } else {
        for (const section of typeMenuSections) {
            if (section.translationPath === 'search.savedSearchesMenuItemTitle') {
                tabItems.push(...savedSearchesTabItems);
            } else {
                for (const item of section.menuItems) {
                    tabItems.push(buildCannedSearchTab(item.key, item.translationPath, item.icon));
                    queryMap.set(item.key, {query: item.searchQuery});
                }
            }
        }
    }

    // The sections are rebuilt on every policy, card or report write. Tab items must stay plain data for deepEqual to match.
    const stableMenu = useStableReference({tabItems, queryMap}, deepEqual);

    const savedSearchIDToModify = searchKeyToSavedSearchID(savedSearchToModifyKey ?? undefined);
    const savedSearchToModify = savedSearchIDToModify ? savedSearches?.[savedSearchIDToModify] : undefined;
    const popoverMenuItems: PopoverMenuItem[] =
        savedSearchIDToModify && savedSearchToModify && !isHiddenSavedSearch(savedSearchToModify, isOffline)
            ? getOverflowMenu(expensifyIcons, savedSearchIDToModify, translate, showDeleteModal, true, () => setSavedSearchToModifyKey(null), {
                  onShare: () => {
                      handleShare(savedSearchIDToModify, savedSearchToModify.query);
                      setTimeout(() => setSavedSearchToModifyKey(null), MENU_CLOSE_DELAY_MS);
                  },
                  isCopied: copiedID === savedSearchIDToModify,
              })
            : getEmptyArray<PopoverMenuItem>();
    const shouldShowSavedSearchPopover = savedSearchToModifyKey && popoverMenuItems.length > 0;

    const handleActiveTabPress = (tabKey: SearchKey) => {
        const searchData = stableMenu.queryMap.get(tabKey);
        if (!searchData) {
            return;
        }
        onTabPress?.();
        setSearchContext(false);
    };

    const switchTab = async (tabKey: SearchKey) => {
        const searchData = stableMenu.queryMap.get(tabKey);
        if (!searchData) {
            return;
        }
        onTabPress?.();
        const searchFilters = await Onyx.get(ONYXKEYS.SEARCH_FILTERS);
        const query = normalizeDatePresetsInQuery(getValidLastQuery(getLastSearchQuery(searchFilters, tabKey), searchData.query, tabKey));
        setSearchContext(false);
        navigation.dispatch({
            type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS,
            payload: {
                params: {q: query, name: searchData.name, rawQuery: undefined, searchKey: tabKey},
            },
        });
    };

    return (
        <SearchTypeMenuNarrowContent
            tabs={stableMenu.tabItems}
            activeTabKey={currentSearchKey}
            onActiveTabPress={handleActiveTabPress}
            onTabPress={switchTab}
            onLongTabPress={setSavedSearchToModifyKey}
            containerRef={menuAnchorRef}
        >
            <PopoverMenu
                onClose={() => setSavedSearchToModifyKey(null)}
                onModalHide={() => setRestoreFocusType(undefined)}
                isVisible={!!shouldShowSavedSearchPopover}
                // This component is only displayed when isSmallScreenWidth is true, so
                // anchorPosition is ignored anyway
                anchorPosition={{horizontal: 0, vertical: 0}}
                anchorAlignment={{
                    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT,
                    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.BOTTOM,
                }}
                onItemSelected={(item) => {
                    setRestoreFocusType(CONST.MODAL.RESTORE_FOCUS_TYPE.PRESERVE);
                    if (item?.shouldCloseModalOnSelect !== false) {
                        setSavedSearchToModifyKey(null);
                    }
                }}
                menuItems={popoverMenuItems}
                anchorRef={menuAnchorRef}
                shouldEnableNewFocusManagement
                restoreFocusType={restoreFocusType}
                enableEdgeToEdgeBottomSafeAreaPadding
            />
        </SearchTypeMenuNarrowContent>
    );
}

export {SearchTypeMenuNarrowContent};
export default SearchTypeMenuNarrow;
export type {SearchTypeMenuNarrowProps};
