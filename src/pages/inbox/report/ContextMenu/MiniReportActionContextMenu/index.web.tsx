/**
 * On web, a chat list with a host renders the hover menu through `@gorhom/portal` into the list's `PortalHost`, over a copy
 * of its row's box that follows the row every frame. Focus guards keep the menu's buttons in the row's place in the Tab order.
 * Lists without a host render the menu inside the row.
 */
import Hoverable from '@components/Hoverable';

import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import FOCUSABLE_SELECTOR from '@libs/focusableSelector';
import mergeRefs from '@libs/mergeRefs';
import moveMiniToolbarFocusWithArrowKey from '@libs/moveContextMenuFocusWithArrowKey';

import BaseReportActionContextMenu from '@pages/inbox/report/ContextMenu/BaseReportActionContextMenu';
import {MiniReportActionContextMenuHostStateContext} from '@pages/inbox/report/ContextMenu/MiniReportActionContextMenuHost/MiniReportActionContextMenuHostContext';
import type {ContextMenuAnchor} from '@pages/inbox/report/ContextMenu/ReportActionContextMenu';

import CONST from '@src/CONST';

import type {ComponentRef, ReactNode, Ref, RefObject} from 'react';
import type {NativeSyntheticEvent, TargetedEvent} from 'react-native';

import {usePortal} from '@gorhom/portal';
import React, {useContext, useEffect, useId, useLayoutEffect, useRef} from 'react';
import {View} from 'react-native';

import type MiniReportActionContextMenuProps from './types';

const FOCUS_GUARD_DATA_KEY = 'mini-report-action-context-menu-focus-guard';

function MiniReportActionContextMenu({displayAsGroup = false, onHoverChange, ...rest}: MiniReportActionContextMenuProps) {
    const StyleUtils = useStyleUtils();
    const host = useContext(MiniReportActionContextMenuHostStateContext);
    const menuRef = useRef<ComponentRef<typeof View>>(null);
    const rowGuardRef = useRef<HTMLElement | null>(null);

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

    const hostElement = host?.hostElement;
    if (!host || !hostElement || !rest.anchor) {
        return menu;
    }

    // The menu renders after all rows in the DOM, so the focus guards put its buttons back between the row and the row's content in the Tab order
    const focusMenuFromRow = (from: Element | null) => {
        const menuElement = menuRef.current;
        const rowGuard = rowGuardRef.current;
        if (!(menuElement instanceof HTMLElement) || !rowGuard) {
            return;
        }
        const buttons = getFocusableElements(menuElement, null);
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
            <LayoutPortal hostName={host.hostName}>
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
                    <ResetHoverOnUnmount onHoverChange={onHoverChange} />
                </AnchoredBox>
            </LayoutPortal>
        </>
    );
}

type LayoutPortalProps = {
    /** The name of the `PortalHost` to render into */
    hostName: string;

    /** The content to render in the host */
    children: ReactNode;
};

/**
 * Like `Portal` from @gorhom/portal, but hands the content to the host in a layout effect instead of an effect. The host
 * then renders it before the browser paints, so the menu changes in the same frame as its row.
 */
function LayoutPortal({hostName, children}: LayoutPortalProps) {
    const {addPortal, removePortal} = usePortal(hostName);
    const name = useId();
    useLayoutEffect(() => {
        addPortal(name, children);
    });
    useLayoutEffect(() => () => removePortal(name), [name, removePortal]);
    return null;
}

type AnchoredBoxProps = {
    /** The row element whose box this box copies */
    anchor: RefObject<ContextMenuAnchor>;

    /** The element that holds the `PortalHost`, which the anchor is measured against */
    hostElement: HTMLElement;

    /** The content placed over the anchor */
    children: ReactNode;
};

/** Covers the anchor's box inside the host, so the menu's own offsets place it where it sits inside the row. */
function AnchoredBox({anchor, hostElement, children}: AnchoredBoxProps) {
    const styles = useThemeStyles();
    const boxRef = useRef<ComponentRef<typeof View>>(null);

    useLayoutEffect(() => {
        let frameID = 0;
        // shortcut: follows the anchor every frame while the menu shows, which covers scrolling, resizing and rows
        // moving when others are added. Replace with a ResizeObserver if the per-frame read shows up in profiles.
        const followAnchor = () => {
            const box = boxRef.current;
            const anchorElement = anchor.current;
            if (box instanceof HTMLElement && anchorElement instanceof HTMLElement) {
                const anchorRect = anchorElement.getBoundingClientRect();
                const hostRect = hostElement.getBoundingClientRect();
                box.style.top = `${anchorRect.top - hostRect.top}px`;
                box.style.left = `${anchorRect.left - hostRect.left}px`;
                box.style.width = `${anchorRect.width}px`;
                box.style.height = `${anchorRect.height}px`;
            }
            frameID = requestAnimationFrame(followAnchor);
        };
        followAnchor();
        return () => cancelAnimationFrame(frameID);
    }, [anchor, hostElement]);

    return (
        <View
            ref={boxRef}
            style={[styles.pAbsolute, styles.pointerEventsBoxNone]}
        >
            {children}
        </View>
    );
}

type FocusGuardProps = {
    /** Called with the element that had focus before the guard */
    onFocus: (from: Element | null) => void;

    /** Receives the guard's DOM element, which marks the row's place in the Tab order */
    ref?: Ref<HTMLElement | null>;
};

/** An invisible Tab stop that hands focus on to where the menu would be if it rendered inside its row. */
function FocusGuard({onFocus, ref}: FocusGuardProps) {
    const styles = useThemeStyles();
    const attachElement = (node: ComponentRef<typeof View> | null) => {
        mergeRefs(ref)(node instanceof HTMLElement ? node : null);
    };

    return (
        <View
            ref={attachElement}
            focusable
            aria-hidden
            dataSet={{[FOCUS_GUARD_DATA_KEY]: true}}
            style={[styles.pAbsolute, styles.screenReaderOnlyAnchor, styles.pointerEventsNone]}
            onFocus={(event: NativeSyntheticEvent<TargetedEvent>) => {
                const nativeEvent: unknown = event.nativeEvent;
                onFocus(nativeEvent instanceof FocusEvent && nativeEvent.relatedTarget instanceof Element ? nativeEvent.relatedTarget : null);
            }}
        />
    );
}

/** The menu can unmount under the pointer without a mouseleave, for example when its row starts editing. */
function ResetHoverOnUnmount({onHoverChange}: Pick<MiniReportActionContextMenuProps, 'onHoverChange'>) {
    const onHoverChangeRef = useRef(onHoverChange);
    useEffect(() => {
        onHoverChangeRef.current = onHoverChange;
    });
    useEffect(() => () => onHoverChangeRef.current?.(false), []);
    return null;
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
