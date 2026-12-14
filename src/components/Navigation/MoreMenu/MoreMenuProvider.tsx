/**
 * Keeps the More menu of the flat nav tab bar for the tab navigator around it: whether the menu is up, and the card of
 * its current opening. The More item opens the menu and MoreMenu draws it, wherever in the navigator each of them is.
 */
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React, {useState} from 'react';

import type {MoreMenuState} from './MoreMenuContext';

import {createMoreMenuCardVisibility, startMoreMenuCardExit} from './moreMenuCardMotion';
import {MoreMenuActionsContext, MoreMenuStateContext} from './MoreMenuContext';

function MoreMenuProvider({children}: ChildrenProps) {
    const [moreMenuState, setMoreMenuState] = useState<MoreMenuState>('closed');
    // Each opening gets values of its own, whose entry the menu runs as it mounts. A menu opened again while it animates
    // out is drawn afresh and plays its entrance again, and the end of the stopped exit, which native reports later, lands
    // on the values of the old menu.
    const [visibility, setVisibility] = useState(createMoreMenuCardVisibility);
    const [openingCount, setOpeningCount] = useState(0);
    // The tab the menu was opened over. A bar press switches the tab while the menu animates out, and the menu keeps
    // highlighting the entry it was opened on until it is gone.
    const [focusedTabRouteName, setFocusedTabRouteName] = useState<string>();

    const openMoreMenu = (tabRouteName: string | undefined) => {
        // A menu opened again while it animates out stops the exit, so its end does not unmount the menu.
        visibility.exit.stopAnimation();
        setVisibility(createMoreMenuCardVisibility());
        setFocusedTabRouteName(tabRouteName);
        setOpeningCount((count) => count + 1);
        setMoreMenuState('open');
    };

    // The exit starts before the state changes: a bar press renders the tab it opens at the end of the press, together
    // with this state, and the native driver starts the exit on the UI thread without waiting for that render.
    const exitMoreMenu = (closingState: Extract<MoreMenuState, 'closing' | 'closingAfterPick'>) => {
        if (moreMenuState !== 'open') {
            return;
        }
        startMoreMenuCardExit(visibility, ({finished}) => {
            if (!finished) {
                return;
            }
            // The end of a finished exit can arrive after the menu was opened again, so it unmounts only a closing menu.
            setMoreMenuState((previousState) => (previousState === 'open' ? previousState : 'closed'));
        });
        setMoreMenuState(closingState);
    };

    return (
        <MoreMenuStateContext.Provider value={{moreMenuState, moreMenuCard: {openingCount, visibility, focusedTabRouteName}}}>
            <MoreMenuActionsContext.Provider
                value={{
                    openMoreMenu,
                    closeMoreMenu: () => exitMoreMenu('closing'),
                    closeMoreMenuAfterPick: () => exitMoreMenu('closingAfterPick'),
                }}
            >
                {children}
            </MoreMenuActionsContext.Provider>
        </MoreMenuStateContext.Provider>
    );
}

export default MoreMenuProvider;
