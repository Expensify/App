/**
 * On web, a chat list with a host renders the hover menu through `@gorhom/portal` into the list's `PortalHost`, over a copy
 * of its row's box that follows the row every frame. Focus guards keep the menu's buttons in the row's place in the Tab order.
 * Lists without a host render the menu inside the row.
 */
import AnchoredBox from '@components/AnchoredBox';
import Hoverable from '@components/Hoverable';
import LayoutPortal from '@components/LayoutPortal';

import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import moveMiniToolbarFocusWithArrowKey from '@libs/moveContextMenuFocusWithArrowKey';

import BaseReportActionContextMenu from '@pages/inbox/report/ContextMenu/BaseReportActionContextMenu';
import {MiniReportActionContextMenuHostStateContext} from '@pages/inbox/report/ContextMenu/MiniReportActionContextMenuHost/MiniReportActionContextMenuHostContext';

import CONST from '@src/CONST';

import type {ComponentRef, MouseEvent} from 'react';
import type {KeyDownEvent} from 'react-native';

import React, {useContext, useEffect, useId, useLayoutEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import type {FocusGuardPosition} from './getFocusTargetFromGuard.web';
import type MiniReportActionContextMenuProps from './types';

import FocusGuard from './FocusGuard.web';
import getFocusTargetFromGuard, {getFocusTargetFromGuardKeyPress} from './getFocusTargetFromGuard.web';

function MiniReportActionContextMenu({displayAsGroup = false, onHoverChange, onSecondaryInteraction, ...rest}: MiniReportActionContextMenuProps) {
    const StyleUtils = useStyleUtils();
    const styles = useThemeStyles();
    const menuID = useId();
    const host = useContext(MiniReportActionContextMenuHostStateContext);
    const menuRef = useRef<ComponentRef<typeof View>>(null);
    const rowGuardRef = useRef<HTMLElement | null>(null);
    const [isKeptOpen, setIsKeptOpen] = useState(false);

    // The menu can unmount under the pointer without a mouseleave, for example when its row starts editing
    const onHoverChangeRef = useRef(onHoverChange);
    useEffect(() => {
        onHoverChangeRef.current = onHoverChange;
    });
    useEffect(() => () => onHoverChangeRef.current?.(false), []);

    // When the floating menu unmounts with focus inside it, Tab should go on from its row, as when the menu rendered there. Focus moves to the row's
    // guard, which unmounts in this commit, and the menu, which the host removes only in its next render, turns inert so React can't refocus it.
    useLayoutEffect(
        () => () => {
            const menuElement = menuRef.current;
            const rowGuard = rowGuardRef.current;
            if (!rowGuard || !(menuElement instanceof HTMLElement) || !menuElement.contains(document.activeElement)) {
                return;
            }
            menuElement.inert = true;
            rowGuard.focus({preventScroll: true});
        },
        [],
    );

    // Inside the row, a right-click on the menu reaches the row's own listener. From the host it has to be handed to the row the same way.
    const showRowContextMenu = (event: MouseEvent<HTMLElement>) => {
        if (!onSecondaryInteraction) {
            return;
        }
        event.stopPropagation();
        event.preventDefault();
        onSecondaryInteraction(event.nativeEvent);
    };

    const menu = (
        <View
            ref={menuRef}
            id={menuID}
            style={StyleUtils.getMiniReportActionContextMenuWrapperStyle(displayAsGroup)}
            dataSet={{[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: rest.isVisible ?? false}}
            onKeyDown={moveMiniToolbarFocusWithArrowKey}
            onContextMenu={host ? showRowContextMenu : undefined}
        >
            <BaseReportActionContextMenu
                isMini
                {...rest}
                onShouldKeepOpenChange={setIsKeptOpen}
            />
        </View>
    );

    if (!host || !rest.anchor) {
        return menu;
    }
    const {hostElement} = host;

    // The menu renders after all rows in the DOM, so the focus guards put its buttons back between the row and the row's content in the Tab order
    const moveFocusFromGuard = (guard: FocusGuardPosition, from: Element | null) => {
        const menuElement = menuRef.current;
        const rowGuard = rowGuardRef.current;
        if (!(menuElement instanceof HTMLElement) || !rowGuard) {
            return;
        }
        // Entering the menu keeps the list where it is, because the menu floats over its row; leaving it scrolls to the next control like Tab does
        getFocusTargetFromGuard({guard, from, rowGuard, menuElement, hostElement})?.focus({preventScroll: guard === 'row'});
    };

    const moveFocusPastHost = (guard: Exclude<FocusGuardPosition, 'row'>, event: KeyDownEvent) => {
        if (event.nativeEvent.key !== CONST.KEYBOARD_SHORTCUTS.TAB.shortcutKey) {
            return;
        }
        const target = getFocusTargetFromGuardKeyPress({guard, isBackward: event.nativeEvent.shiftKey, hostElement});
        if (!target) {
            return;
        }
        event.preventDefault();
        target.focus();
    };

    return (
        <>
            <FocusGuard
                ref={rowGuardRef}
                onFocus={(from) => moveFocusFromGuard('row', from)}
            />
            {/* Screen readers find the menu where the row's own menu would be, not after the last row where the host renders it */}
            <View
                aria-owns={menuID}
                style={styles.pAbsolute}
            />
            <LayoutPortal portal={host.portal}>
                <AnchoredBox
                    anchor={rest.anchor}
                    hostElement={hostElement}
                    shouldFollowAnchor={!!rest.isVisible || isKeptOpen}
                >
                    <FocusGuard
                        onFocus={(from) => moveFocusFromGuard('menuStart', from)}
                        onKeyDown={(event) => moveFocusPastHost('menuStart', event)}
                    />
                    {/* @gorhom/portal renders the menu outside the row's React tree, so the row gets a mouseleave when the pointer moves onto the menu and has to learn about the menu's hover separately */}
                    <Hoverable
                        shouldHandleScroll
                        onHoverIn={() => onHoverChange?.(true)}
                        onHoverOut={() => onHoverChange?.(false)}
                    >
                        {menu}
                    </Hoverable>
                    <FocusGuard
                        onFocus={(from) => moveFocusFromGuard('menuEnd', from)}
                        onKeyDown={(event) => moveFocusPastHost('menuEnd', event)}
                    />
                </AnchoredBox>
            </LayoutPortal>
        </>
    );
}

export default MiniReportActionContextMenu;
