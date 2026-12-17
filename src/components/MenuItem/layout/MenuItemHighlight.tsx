/**
 * Wraps a `MenuItem.Root` in a background that flashes once, so a screen can point out a row
 * that just appeared, such as a field the form started asking for.
 */
import useAnimatedHighlightStyle from '@hooks/useAnimatedHighlightStyle';
import useTheme from '@hooks/useTheme';

import type {PropsWithChildren} from 'react';

import React from 'react';
import Animated from 'react-native-reanimated';

type MenuItemHighlightProps = PropsWithChildren<{
    /** Whether to flash the background when the row mounts */
    isHighlighted: boolean;
}>;

function MenuItemHighlight({isHighlighted, children}: MenuItemHighlightProps) {
    const theme = useTheme();
    const animatedHighlightStyle = useAnimatedHighlightStyle({
        shouldHighlight: isHighlighted,
        highlightKey: undefined,
        highlightColor: theme.messageHighlightBG,
        itemEnterDelay: 0,
    });

    return <Animated.View style={animatedHighlightStyle}>{children}</Animated.View>;
}

export default MenuItemHighlight;
export type {MenuItemHighlightProps};
