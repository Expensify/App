/**
 * The More menu of the flat nav tab bar. The tab navigator owns it, because the bar shows the More item as selected for
 * as long as the menu is up, and the More item that opens the menu is drawn apart from the menu itself: the native bar
 * reports its presses to listeners inside the navigator, and the JS bar of narrow web is drawn under the menu.
 */
import {createContext, useContext} from 'react';

import type {MoreMenuCardVisibility} from './moreMenuCardMotion';

/** `closingAfterPick` is a menu closing because the user picked one of its entries, which is opened once it has closed. */
type MoreMenuState = 'closed' | 'open' | 'closing' | 'closingAfterPick';

/** What the mounted menu draws, which each opening replaces. */
type MoreMenuCard = {
    /** Counts the openings, so a menu opened again while it animates out is mounted afresh */
    openingCount: number;

    /** How far the card of this opening has come in and gone out */
    visibility: MoreMenuCardVisibility;

    /** The tab the menu was opened over, which decides the highlighted entry until the menu is gone */
    focusedTabRouteName: string | undefined;
};

type MoreMenuStateContextValue = {
    moreMenuState: MoreMenuState;

    /** Undefined outside the tab navigator that owns the menu */
    moreMenuCard: MoreMenuCard | undefined;
};

type MoreMenuActionsContextValue = {
    /** Opens the menu over the focused tab of the tab navigator */
    openMoreMenu: (focusedTabRouteName: string | undefined) => void;

    /** Closes an open menu without a pick, as a tap outside it does */
    closeMoreMenu: () => void;

    /** Closes an open menu whose entry the user picked, and opens that entry */
    closeMoreMenuAfterPick: (openPickedItem: () => Promise<void> | void) => void;
};

const MoreMenuStateContext = createContext<MoreMenuStateContextValue>({moreMenuState: 'closed', moreMenuCard: undefined});

const MoreMenuActionsContext = createContext<MoreMenuActionsContextValue>({
    openMoreMenu: () => {},
    closeMoreMenu: () => {},
    closeMoreMenuAfterPick: (openPickedItem) => {
        openPickedItem();
    },
});

/**
 * Whether the menu keeps the More item selected. A menu closed without a pick gives the selection back as soon as it
 * starts closing. After a pick the item stays selected until the menu has closed and the entry opens, since every entry
 * is shown under the More item and the selection would otherwise leave it and come back.
 */
function isMoreItemSelectedByMenu(moreMenuState: MoreMenuState) {
    return moreMenuState === 'open' || moreMenuState === 'closingAfterPick';
}

function useMoreMenuState(): MoreMenuStateContextValue {
    return useContext(MoreMenuStateContext);
}

function useMoreMenuActions(): MoreMenuActionsContextValue {
    return useContext(MoreMenuActionsContext);
}

export {isMoreItemSelectedByMenu, MoreMenuActionsContext, MoreMenuStateContext, useMoreMenuActions, useMoreMenuState};
export type {MoreMenuActionsContextValue, MoreMenuState};
