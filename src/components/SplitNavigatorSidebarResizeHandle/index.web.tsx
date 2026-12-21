import PaneResizeHandle from '@components/ResizeHandle/PaneResizeHandle';

import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSplitNavigatorSidebarWidth from '@hooks/useSplitNavigatorSidebarWidth';
import useThemeStyles from '@hooks/useThemeStyles';

import {getSplitNavigatorSidebarWidthOnyxKey} from '@libs/Navigation/AppNavigator/getSplitNavigatorSidebarWidth';
import {getSplitNavigatorSidebarWidthVariable} from '@libs/Navigation/helpers/splitNavigatorSidebarWidth';

import React from 'react';

import type SplitNavigatorSidebarResizeHandleProps from './types';

/**
 * Drags the LHN's right edge, where it meets the central pane. Rendered by the wrapper that offsets the central pane,
 * so it sits on the boundary and follows it. Only shown on a wide layout, where the LHN and the central pane sit side by side.
 */
function SplitNavigatorSidebarResizeHandle({sidebarScreenName}: SplitNavigatorSidebarResizeHandleProps) {
    const styles = useThemeStyles();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {width, bounds, defaultWidth} = useSplitNavigatorSidebarWidth(sidebarScreenName);

    if (shouldUseNarrowLayout) {
        return null;
    }

    return (
        <PaneResizeHandle
            edge="right"
            onyxKey={getSplitNavigatorSidebarWidthOnyxKey(sidebarScreenName)}
            width={width}
            bounds={bounds}
            defaultWidth={defaultWidth}
            liveWidth={getSplitNavigatorSidebarWidthVariable(sidebarScreenName)}
            style={styles.paneEdgeResizeHandle}
        />
    );
}

export default SplitNavigatorSidebarResizeHandle;
