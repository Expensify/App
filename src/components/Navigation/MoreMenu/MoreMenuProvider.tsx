/**
 * Keeps the More menu of the flat nav tab bar for the tab navigator around it: whether the menu is up, and the card of
 * its current opening. The More item opens the menu and MoreMenu draws it, wherever in the navigator each of them is.
 */
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React, {useRef, useState} from 'react';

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
    // The actions read the menu from here and not from the render they were made in, so they stay the same functions
    // for as long as the provider is mounted. A component that only calls them does not render with every opening, and
    // an effect that depends on them does not run again.
    const menu = useRef({state: moreMenuState, visibility});

    const openMoreMenu = (tabRouteName: string | undefined) => {
        // A menu opened again while it animates out stops the exit, so its end does not unmount the menu.
        menu.current.visibility.exit.stopAnimation();
        const openingVisibility = createMoreMenuCardVisibility();
        menu.current = {state: 'open', visibility: openingVisibility};
        setVisibility(openingVisibility);
        setFocusedTabRouteName(tabRouteName);
        setOpeningCount((count) => count + 1);
        setMoreMenuState('open');
    };

    // The exit starts before the state changes: a bar press renders the tab it opens at the end of the press, together
    // with this state, and the native driver starts the exit on the UI thread without waiting for that render.
    const exitMoreMenu = (closingState: Extract<MoreMenuState, 'closing' | 'closingAfterPick'>, openPickedItem?: () => Promise<void> | void) => {
        if (menu.current.state !== 'open') {
            openPickedItem?.();
            return;
        }
        // The end of a finished exit can arrive after the menu was opened again, so it unmounts only the menu this exit closed.
        const unmountClosedMoreMenu = () => {
            if (menu.current.state !== closingState) {
                return;
            }
            menu.current.state = 'closed';
            setMoreMenuState('closed');
        };
        let pickedItemOpening: Promise<void> | void;
        startMoreMenuCardExit(menu.current.visibility, ({finished}) => {
            if (!finished) {
                return;
            }
            if (!pickedItemOpening) {
                unmountClosedMoreMenu();
                return;
            }
            // An entry that opens after a lookup can navigate after the exit has ended. The menu keeps the More item
            // selected until then, or the selection would go back to the tab under the menu and return.
            pickedItemOpening.finally(unmountClosedMoreMenu);
        });
        menu.current.state = closingState;
        setMoreMenuState(closingState);
        pickedItemOpening = openPickedItem?.();
    };
    const closeMoreMenu = () => exitMoreMenu('closing');
    const closeMoreMenuAfterPick = (openPickedItem: () => Promise<void> | void) => exitMoreMenu('closingAfterPick', openPickedItem);

    return (
        <MoreMenuStateContext.Provider value={{moreMenuState, moreMenuCard: {openingCount, visibility, focusedTabRouteName}}}>
            <MoreMenuActionsContext.Provider value={{openMoreMenu, closeMoreMenu, closeMoreMenuAfterPick}}>{children}</MoreMenuActionsContext.Provider>
        </MoreMenuStateContext.Provider>
    );
}

export default MoreMenuProvider;
