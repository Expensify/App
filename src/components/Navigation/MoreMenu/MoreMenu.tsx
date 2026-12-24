/**
 * The More menu of the flat nav tab bar, as MoreMenuProvider keeps it. The native bar and the JS bar of narrow web both
 * draw it over their tabs, and it is mounted only while it is open or closing, so its data is not read the rest of the time.
 */
import React from 'react';

import {useMoreMenuActions, useMoreMenuState} from './MoreMenuContext';
import MoreMenuPopover from './MoreMenuPopover';

type MoreMenuProps = {
    /** Width of the icon of each item in the tab bar, which the card takes its width from where the bar is sized to its items */
    tabBarItemIconWidths: number[];

    /** Width of a bar sized to its items that starts at the left inset, which the card takes as its own */
    tabBarWidth?: number;
};

function MoreMenu({tabBarItemIconWidths, tabBarWidth}: MoreMenuProps) {
    const {moreMenuState, moreMenuCard} = useMoreMenuState();
    const {closeMoreMenu, closeMoreMenuAfterPick} = useMoreMenuActions();

    if (moreMenuState === 'closed' || !moreMenuCard) {
        return null;
    }

    return (
        <MoreMenuPopover
            key={moreMenuCard.openingCount}
            isVisible={moreMenuState === 'open'}
            onClose={closeMoreMenu}
            onItemPicked={closeMoreMenuAfterPick}
            visibility={moreMenuCard.visibility}
            focusedTabRouteName={moreMenuCard.focusedTabRouteName}
            tabBarItemIconWidths={tabBarItemIconWidths}
            tabBarWidth={tabBarWidth}
        />
    );
}

export default MoreMenu;
