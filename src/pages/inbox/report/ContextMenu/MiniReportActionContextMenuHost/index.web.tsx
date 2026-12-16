/**
 * Renders an overlay above a list of chat messages and lets each row portal its hover menu into it,
 * so rows never have to paint outside their own box or stack above the rows next to them to show the menu.
 */
import useThemeStyles from '@hooks/useThemeStyles';

import type ChildrenProps from '@src/types/utils/ChildrenProps';

import type {ComponentRef} from 'react';

import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';

import MiniReportActionContextMenuHostContext from './MiniReportActionContextMenuHostContext';

function MiniReportActionContextMenuHost({children}: ChildrenProps) {
    const styles = useThemeStyles();
    const [hostElement, setHostElement] = useState<HTMLElement | null>(null);

    const attachHostElement = (node: ComponentRef<typeof View> | null) => {
        setHostElement(node instanceof HTMLElement ? node : null);
    };

    return (
        <MiniReportActionContextMenuHostContext.Provider value={hostElement}>
            {children}
            {/* The parent view is positioned on web, so this fills the list area and clips the menu at its edges like the scroll view did */}
            <View
                ref={attachHostElement}
                style={[StyleSheet.absoluteFill, styles.overflowHidden, styles.pointerEventsBoxNone]}
            />
        </MiniReportActionContextMenuHostContext.Provider>
    );
}

export default MiniReportActionContextMenuHost;
