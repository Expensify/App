/**
 * Flashes the background of a row of the workspace sidebar, such as the row of a feature the user just enabled, so
 * they can see where it went.
 */
import useAnimatedHighlightStyle from '@hooks/useAnimatedHighlightStyle';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import type {PropsWithChildren} from 'react';

import React from 'react';
import Animated from 'react-native-reanimated';

type WorkspaceMenuItemHighlightProps = PropsWithChildren<{
    /** Whether to flash the row's background */
    isHighlighted: boolean;
}>;

function WorkspaceMenuItemHighlight({isHighlighted, children}: WorkspaceMenuItemHighlightProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    // The flash takes the row's size and corners, so it covers the row and nothing around it
    const {height, borderRadius} = styles.sectionMenuItem(shouldUseNarrowLayout);
    const animatedHighlightStyle = useAnimatedHighlightStyle({
        shouldHighlight: isHighlighted,
        highlightKey: undefined,
        height,
        borderRadius,
        highlightColor: theme.messageHighlightBG,
        highlightEndDelay: CONST.ANIMATED_HIGHLIGHT_WORKSPACE_FEATURE_ITEM_END_DELAY,
        highlightEndDuration: CONST.ANIMATED_HIGHLIGHT_WORKSPACE_FEATURE_ITEM_END_DURATION,
    });

    return <Animated.View style={animatedHighlightStyle}>{children}</Animated.View>;
}

export default WorkspaceMenuItemHighlight;
