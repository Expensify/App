/**
 * The More menu of the flat nav bar on narrow web, drawn over the tabs above the JS bar. The bar's own items close the
 * menu as they are pressed, and the menu is closed here once the user is no longer where they opened it.
 */
import MoreMenu from '@components/Navigation/MoreMenu/MoreMenu';
import {useMoreMenuActions, useMoreMenuState} from '@components/Navigation/MoreMenu/MoreMenuContext';
import {useSearchQueryContext} from '@components/Search/SearchContext';

import usePrevious from '@hooks/usePrevious';

import {useIsFocused} from '@react-navigation/native';
import React, {useEffect} from 'react';

type TabNavigatorBarMoreMenuProps = {
    /** The key of the screen in view inside the focused tab, undefined before the tab navigator has a focused route */
    focusedRouteKey: string | undefined;

    /** Whether the focused tab shows its root screen, the only one with the bar under it */
    isFocusedTabAtRoot: boolean;

    /** Width of the bar in landscape, where it is sized to its items rather than spanning the window */
    tabBarWidth?: number;
};

/** Only a native bar sized to its items narrows the card by their icons, and the JS bar is not one. */
const TAB_BAR_ITEM_ICON_WIDTHS: number[] = [];

function TabNavigatorBarMoreMenu({focusedRouteKey, isFocusedTabAtRoot, tabBarWidth}: TabNavigatorBarMoreMenuProps) {
    const {moreMenuState} = useMoreMenuState();
    const {closeMoreMenu} = useMoreMenuActions();
    const {currentSearchKey} = useSearchQueryContext();
    // Whether the tabs are the screen in view, rather than one opened over them such as a report from a notification.
    const areTabsFocused = useIsFocused();
    // The page under the menu. The Search page takes another search as params and keeps its key, so the search counts too.
    const page = `${focusedRouteKey}:${currentSearchKey}`;
    const previousPage = usePrevious(page);
    // A navigation that does not come from the bar, such as a deep link or the browser's back button, leaves the menu
    // behind: it shows another page, even one of the same tab, pushes a screen over the tab's root, or opens a screen
    // over the tabs.
    const isMoreMenuLeftBehind = moreMenuState === 'open' && (page !== previousPage || !isFocusedTabAtRoot || !areTabsFocused);

    useEffect(() => {
        if (!isMoreMenuLeftBehind) {
            return;
        }
        closeMoreMenu();
    }, [isMoreMenuLeftBehind, closeMoreMenu]);

    // The provider outlives this menu, which a wider window unmounts with the narrow bar, and a menu left open would be
    // drawn again without a press once the window is narrow again.
    useEffect(() => closeMoreMenu, [closeMoreMenu]);

    return (
        <MoreMenu
            tabBarItemIconWidths={TAB_BAR_ITEM_ICON_WIDTHS}
            tabBarWidth={tabBarWidth}
        />
    );
}

export default TabNavigatorBarMoreMenu;
