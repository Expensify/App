/**
 * The items of the flat nav bar on narrow web: Home, Inbox, Expenses, Reports and More, as on the native bar. Search
 * shows under Expenses, Reports or More by the section of its search, and Insights and Workspaces show under More.
 */
import {isMoreItemSelectedByMenu, useMoreMenuActions, useMoreMenuState} from '@components/Navigation/MoreMenu/MoreMenuContext';

import FLAT_NAV_TAB_BAR_SLOT from '@libs/Navigation/FlatNavTabBar/FLAT_NAV_TAB_BAR_SLOT';
import getFlatNavTabBarSlot from '@libs/Navigation/FlatNavTabBar/getFlatNavTabBarSlot';
import getMoreTabItemID from '@libs/Navigation/MoreMenu/getMoreTabItemID';

import CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

import React from 'react';

import FlatNavMoreTabButton from './FlatNavMoreTabButton';
import FlatNavReportsTabButton from './FlatNavReportsTabButton';
import FlatNavSpendTabButton from './FlatNavSpendTabButton';
import HomeTabButton from './HomeTabButton';
import InboxTabButton from './InboxTabButton';
import NAVIGATION_TABS from './NAVIGATION_TABS';
import useFlatNavTabBarFocus from './useFlatNavTabBarFocus';
import useSearchKeyOnScreen from './useSearchKeyOnScreen';

type FlatNavTabBarItemsProps = {
    selectedTab: ValueOf<typeof NAVIGATION_TABS>;
};

function FlatNavTabBarItems({selectedTab}: FlatNavTabBarItemsProps) {
    const focus = useFlatNavTabBarFocus(selectedTab);
    const {moreMenuState} = useMoreMenuState();
    const {closeMoreMenu} = useMoreMenuActions();
    // While the More menu is up the bar shows More as selected over the screen the user is on.
    const selectedSlot = isMoreItemSelectedByMenu(moreMenuState) ? FLAT_NAV_TAB_BAR_SLOT.MORE : getFlatNavTabBarSlot(focus);
    const isSearchFocused = selectedTab === NAVIGATION_TABS.SEARCH;
    const searchKeyOnScreen = useSearchKeyOnScreen(isSearchFocused);

    return (
        <>
            {/* The menu leaves the bar in view, so a tap on another tab closes it while the tab does what it always does. */}
            <HomeTabButton
                selectedTab={selectedTab}
                isSelected={selectedSlot === FLAT_NAV_TAB_BAR_SLOT.HOME}
                onPress={closeMoreMenu}
            />
            <InboxTabButton
                selectedTab={selectedTab}
                isWideLayout={false}
                isSelected={selectedSlot === FLAT_NAV_TAB_BAR_SLOT.INBOX}
                onPress={closeMoreMenu}
            />
            <FlatNavSpendTabButton
                searchKey={CONST.SEARCH.SEARCH_KEYS.EXPENSES}
                isSearchFocused={isSearchFocused}
                searchKeyOnScreen={searchKeyOnScreen}
                isSelected={selectedSlot === FLAT_NAV_TAB_BAR_SLOT.EXPENSES}
            />
            <FlatNavReportsTabButton
                isSearchFocused={isSearchFocused}
                searchKeyOnScreen={searchKeyOnScreen}
                isSelected={selectedSlot === FLAT_NAV_TAB_BAR_SLOT.REPORTS}
            />
            <FlatNavMoreTabButton
                isSelected={selectedSlot === FLAT_NAV_TAB_BAR_SLOT.MORE}
                moreTabItemID={getMoreTabItemID(focus)}
                focusedTabRouteName={focus.focusedTabRouteName}
            />
        </>
    );
}

export default FlatNavTabBarItems;
