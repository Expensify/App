import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import moveMiniToolbarFocusWithArrowKey from '@libs/moveContextMenuFocusWithArrowKey';

import BaseReportActionContextMenu from '@pages/inbox/report/ContextMenu/BaseReportActionContextMenu';
import MiniReportActionContextMenuHostContext from '@pages/inbox/report/ContextMenu/MiniReportActionContextMenuHost/MiniReportActionContextMenuHostContext';
import type {ContextMenuAnchor} from '@pages/inbox/report/ContextMenu/ReportActionContextMenu';

import CONST from '@src/CONST';

import type {ComponentRef, ReactNode, RefObject} from 'react';

import React, {useContext, useLayoutEffect, useRef} from 'react';
import ReactDOM from 'react-dom';
import {View} from 'react-native';

import type MiniReportActionContextMenuProps from './types';

function MiniReportActionContextMenu({displayAsGroup = false, ...rest}: MiniReportActionContextMenuProps) {
    const StyleUtils = useStyleUtils();
    const hostElement = useContext(MiniReportActionContextMenuHostContext);

    const menu = (
        <View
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

    if (!hostElement || !rest.anchor) {
        return menu;
    }

    // A React portal keeps the menu inside the row's React tree, so moving the pointer from the row onto the menu
    // does not fire the row's mouseleave, even though the menu is no longer a DOM child of the row
    return ReactDOM.createPortal(
        <AnchoredBox
            anchor={rest.anchor}
            hostElement={hostElement}
        >
            {menu}
        </AnchoredBox>,
        hostElement,
    );
}

type AnchoredBoxProps = {
    anchor: RefObject<ContextMenuAnchor>;
    hostElement: HTMLElement;
    children: ReactNode;
};

/** Covers the anchor's box inside the host, so the menu's own offsets place it where it sits inside the row. */
function AnchoredBox({anchor, hostElement, children}: AnchoredBoxProps) {
    const styles = useThemeStyles();
    const boxRef = useRef<ComponentRef<typeof View>>(null);

    useLayoutEffect(() => {
        let frameID = 0;
        // shortcut: follows the anchor every frame while the menu shows, which covers scrolling, resizing and rows
        // moving when others are added. Replace with ResizeObserver plus scroll listeners if the per-frame read shows up in profiles.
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

export default MiniReportActionContextMenu;
