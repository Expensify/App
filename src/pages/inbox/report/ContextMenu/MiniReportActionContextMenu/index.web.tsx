/**
 * On web, a chat list with a host renders the hover menu through `@gorhom/portal` into the list's `PortalHost`, over a copy
 * of its row's box that follows the row every frame. Focus guards keep the menu's buttons in the row's place in the Tab order.
 * Lists without a host render the menu inside the row.
 */
import AnchoredBox from '@components/AnchoredBox';
import Hoverable from '@components/Hoverable';
import LayoutPortal from '@components/LayoutPortal';

import useStyleUtils from '@hooks/useStyleUtils';

import FOCUSABLE_SELECTOR from '@libs/focusableSelector';
import moveMiniToolbarFocusWithArrowKey from '@libs/moveContextMenuFocusWithArrowKey';

import BaseReportActionContextMenu from '@pages/inbox/report/ContextMenu/BaseReportActionContextMenu';
import {MiniReportActionContextMenuHostStateContext} from '@pages/inbox/report/ContextMenu/MiniReportActionContextMenuHost/MiniReportActionContextMenuHostContext';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';

import React, {useContext, useEffect, useRef} from 'react';
import {View} from 'react-native';

import type MiniReportActionContextMenuProps from './types';

import FocusGuard, {FOCUS_GUARD_DATA_KEY} from './FocusGuard.web';

function MiniReportActionContextMenu({displayAsGroup = false, onHoverChange, ...rest}: MiniReportActionContextMenuProps) {
    const StyleUtils = useStyleUtils();
    const host = useContext(MiniReportActionContextMenuHostStateContext);
    const menuRef = useRef<ComponentRef<typeof View>>(null);
    const rowGuardRef = useRef<HTMLElement | null>(null);

    // The menu can unmount under the pointer without a mouseleave, for example when its row starts editing
    const onHoverChangeRef = useRef(onHoverChange);
    useEffect(() => {
        onHoverChangeRef.current = onHoverChange;
    });
    useEffect(() => () => onHoverChangeRef.current?.(false), []);

    const menu = (
        <View
            ref={menuRef}
            style={StyleUtils.getMiniReportActionContextMenuWrapperStyle(displayAsGroup)}
            dataSet={{[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: rest.isVisible ?? false}}
            onKeyDown={moveMiniToolbarFocusWithArrowKey}
        >
            <BaseReportActionContextMenu
                isMini
                {...rest}
            />
        </View>
    );

    if (!host || !rest.anchor) {
        return menu;
    }
    const {hostElement} = host;

    // The menu renders after all rows in the DOM, so the focus guards put its buttons back between the row and the row's content in the Tab order
    const focusMenuFromRow = (from: Element | null) => {
        const menuElement = menuRef.current;
        const rowGuard = rowGuardRef.current;
        if (!(menuElement instanceof HTMLElement) || !rowGuard) {
            return;
        }
        const buttons = getFocusableElements(menuElement, null);
        // The host comes after every row in the DOM, so focus that leaves the menu itself would otherwise look like it came from after the row
        // eslint-disable-next-line no-bitwise -- bit-test required to read DOM bit-field flags
        const isComingBack = !!from && !!(rowGuard.compareDocumentPosition(from) & Node.DOCUMENT_POSITION_FOLLOWING) && !hostElement.contains(from);
        (isComingBack ? buttons.at(-1) : buttons.at(0))?.focus({preventScroll: true});
    };
    const focusNextToRow = (direction: 'previous' | 'next') => {
        const rowGuard = rowGuardRef.current;
        if (!rowGuard) {
            return;
        }
        const position = direction === 'previous' ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
        // eslint-disable-next-line no-bitwise -- bit-test required to read DOM bit-field flags
        const candidates = getFocusableElements(document, hostElement).filter((element) => !!(rowGuard.compareDocumentPosition(element) & position));
        (direction === 'previous' ? candidates.at(-1) : candidates.at(0))?.focus();
    };

    return (
        <>
            <FocusGuard
                ref={rowGuardRef}
                onFocus={focusMenuFromRow}
            />
            <LayoutPortal portal={host.portal}>
                <AnchoredBox
                    anchor={rest.anchor}
                    hostElement={hostElement}
                >
                    <FocusGuard onFocus={() => focusNextToRow('previous')} />
                    {/* @gorhom/portal renders the menu outside the row's React tree, so the row gets a mouseleave when the pointer moves onto the menu and has to learn about the menu's hover separately */}
                    <Hoverable
                        shouldHandleScroll
                        onHoverIn={() => onHoverChange?.(true)}
                        onHoverOut={() => onHoverChange?.(false)}
                    >
                        {menu}
                    </Hoverable>
                    <FocusGuard onFocus={() => focusNextToRow('next')} />
                </AnchoredBox>
            </LayoutPortal>
        </>
    );
}

function getFocusableElements(root: ParentNode, excludedRoot: Element | null): HTMLElement[] {
    return [...root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter(
        (element) =>
            element.tabIndex >= 0 &&
            !element.matches(':disabled') &&
            element.getClientRects().length > 0 &&
            !element.closest(`[data-${FOCUS_GUARD_DATA_KEY}]`) &&
            !excludedRoot?.contains(element),
    );
}

export default MiniReportActionContextMenu;
