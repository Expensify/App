/**
 * The More menu of the flat nav bar on narrow web, drawn over the tabs above the JS bar. The bar's own items close the
 * menu as they are pressed, and the menu is closed here once the user is no longer where they opened it.
 */
import MoreMenu from '@components/Navigation/MoreMenu/MoreMenu';
import {useMoreMenuActions, useMoreMenuState} from '@components/Navigation/MoreMenu/MoreMenuContext';

import {useIsFocused} from '@react-navigation/native';
import React, {useEffect} from 'react';

type TabNavigatorBarMoreMenuProps = {
    /** The focused route of the tab navigator */
    focusedTabRouteName: string | undefined;

    /** Whether the focused tab shows its root screen, the only one with the bar under it */
    isFocusedTabAtRoot: boolean;
};

/** Only a native bar sized to its items narrows the card by their icons, and the JS bar is not one. */
const TAB_BAR_ITEM_ICON_WIDTHS: number[] = [];

function TabNavigatorBarMoreMenu({focusedTabRouteName, isFocusedTabAtRoot}: TabNavigatorBarMoreMenuProps) {
    const {moreMenuState, moreMenuCard} = useMoreMenuState();
    const {closeMoreMenu} = useMoreMenuActions();
    // Whether the tabs are the screen in view, rather than one opened over them such as a report from a notification.
    const areTabsFocused = useIsFocused();
    // A navigation that does not come from the bar, such as a deep link or the browser's back button, leaves the menu
    // behind: it moves to another tab, pushes a screen over the tab's root, or opens a screen over the tabs.
    const isMoreMenuLeftBehind = moreMenuState === 'open' && (focusedTabRouteName !== moreMenuCard?.focusedTabRouteName || !isFocusedTabAtRoot || !areTabsFocused);

    useEffect(() => {
        if (!isMoreMenuLeftBehind) {
            return;
        }
        closeMoreMenu();
    }, [isMoreMenuLeftBehind, closeMoreMenu]);

    return <MoreMenu tabBarItemIconWidths={TAB_BAR_ITEM_ICON_WIDTHS} />;
}

export default TabNavigatorBarMoreMenu;
