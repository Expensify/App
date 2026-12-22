import type BaseModalProps from '@components/Modal/types';
import PopoverMenu from '@components/PopoverMenu';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import type {SearchQueryJSON} from '@components/Search/types';
import TabSelectorBase from '@components/TabSelector/TabSelectorBase';
import TabSelectorContextProvider from '@components/TabSelector/TabSelectorContext';
import type {TabSelectorBaseItem, TabSelectorBaseProps} from '@components/TabSelector/types';

import useDeleteSavedSearch from '@hooks/useDeleteSavedSearch';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useShareSavedSearch, {MENU_CLOSE_DELAY_MS} from '@hooks/useShareSavedSearch';
import useThemeStyles from '@hooks/useThemeStyles';

import {setSearchContext} from '@libs/actions/Search';
import {searchKeyToSavedSearchID} from '@libs/SearchKeyUtils';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {getOverflowMenu} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import type {ComponentRef} from 'react';

// NOTE: This component has a static twin in SearchPageNarrow/StaticSearchTypeMenu.tsx
// used for fast perceived performance. If you change the UI here, verify the
// static version still looks visually identical.
import {useIsFocused} from '@react-navigation/native';
import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import useSearchTypeMenuTabs, {isHiddenSavedSearch} from './hooks/useSearchTypeMenuTabs';
import {useSearchTypeMenuTabsActions} from './SearchPageNarrow/SearchTabSwipeArea/SearchTypeMenuTabsContext';

type SearchTypeMenuNarrowProps = Pick<TabSelectorBaseProps, 'swipeProgress'> & {
    queryJSON?: SearchQueryJSON;
    onTabPress?: () => void;
};

type SearchTypeMenuNarrowContentProps = Pick<TabSelectorBaseProps, 'swipeProgress'> & {
    tabs: Array<TabSelectorBaseItem<SearchKey>>;
    activeTabKey: SearchKey | undefined;
    onActiveTabPress?: (key: SearchKey) => void;
    onTabPress?: (key: SearchKey) => Promise<void>;
    onLongTabPress?: (key: SearchKey) => void;
    containerRef?: React.RefObject<ComponentRef<typeof View> | null>;
    children?: React.ReactNode;
};

function SearchTypeMenuNarrowContent({
    tabs,
    activeTabKey,
    swipeProgress,
    onActiveTabPress,
    onTabPress: onTabPressContent,
    onLongTabPress,
    containerRef,
    children,
}: SearchTypeMenuNarrowContentProps) {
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
                    swipeProgress={swipeProgress}
                    onActiveTabPress={onActiveTabPress}
                    onTabPress={onTabPressContent}
                    onLongTabPress={onLongTabPress}
                />
            </TabSelectorContextProvider>
            {children}
        </View>
    );
}

function SearchTypeMenuNarrow({queryJSON, onTabPress, swipeProgress}: SearchTypeMenuNarrowProps) {
    const {isOffline} = useNetwork();
    const {translate} = useLocalize();
    const isFocused = useIsFocused();
    const menuTabs = useSearchTypeMenuTabs({isFocused, shouldResolveSavedSearchTitles: !!queryJSON});
    const {tabs, activeTabKey, openTab} = menuTabs;
    const {shareTabs} = useSearchTypeMenuTabsActions();
    useEffect(() => shareTabs(menuTabs), [menuTabs, shareTabs]);
    const [restoreFocusType, setRestoreFocusType] = useState<BaseModalProps['restoreFocusType']>();

    const [savedSearches] = useOnyx(ONYXKEYS.SAVED_SEARCHES);

    const [savedSearchToModifyKey, setSavedSearchToModifyKey] = useState<SearchKey | null>(null);
    const menuAnchorRef = useRef<ComponentRef<typeof View>>(null);
    const {showDeleteModal} = useDeleteSavedSearch();

    const {copiedID, handleShare} = useShareSavedSearch();

    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Pencil', 'Trashcan', 'LinkCopy', 'Checkmark']);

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

    const handleActiveTabPress = () => {
        onTabPress?.();
        setSearchContext(false);
    };

    const switchTab = async (tabKey: SearchKey) => {
        onTabPress?.();
        await openTab(tabKey);
    };

    return (
        <SearchTypeMenuNarrowContent
            tabs={tabs}
            activeTabKey={activeTabKey}
            swipeProgress={swipeProgress}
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
