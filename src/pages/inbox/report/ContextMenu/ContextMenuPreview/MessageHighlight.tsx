// Keeps the pressed message readable over the dimmed chat while its context menu is open,
// and lifts it above the menu sheet when the sheet would cover it.
import useSafeAreaInsets from '@hooks/useSafeAreaInsets';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import React, {useEffect, useState} from 'react';
import Animated, {useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';

import type ContextMenuPreviewProps from './types';

import AnchorCopy from './AnchorCopy';

type MessageHighlightProps = Pick<ContextMenuPreviewProps, 'anchor' | 'sheetHeight'>;

type Frame = {x: number; y: number; width: number; height: number};

function MessageHighlight({anchor, sheetHeight}: MessageHighlightProps) {
    const styles = useThemeStyles();
    const {windowHeight} = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const [frame, setFrame] = useState<Frame>();
    const [isReady, setIsReady] = useState(false);
    const offset = useSharedValue(0);

    useEffect(() => {
        if (!anchor || !('measureInWindow' in anchor) || typeof anchor.measureInWindow !== 'function') {
            return;
        }
        anchor.measureInWindow((x: number, y: number, width: number, height: number) => setFrame({x, y, width, height}));
    }, [anchor]);

    const top = insets.top + variables.contextMenuPreviewGap;
    // A message the sheet would cover is lifted to rest right on the sheet, with no gap between it and its actions.
    const bottom = windowHeight - sheetHeight;
    const height = frame ? Math.min(frame.height, bottom - top) : 0;
    const targetOffset = frame && sheetHeight > 0 ? Math.min(Math.max(frame.y, top), bottom - height) - frame.y : 0;
    const isOnSheet = !!frame && sheetHeight > 0 && frame.y + targetOffset + height >= bottom;

    useEffect(() => {
        offset.set(withTiming(targetOffset, {duration: CONST.ANIMATED_TRANSITION}));
    }, [targetOffset, offset]);

    const animatedStyle = useAnimatedStyle(() => ({
        opacity: isReady ? 1 : 0,
        transform: [{translateY: offset.get()}],
    }));

    if (!frame) {
        return null;
    }

    return (
        <Animated.View style={[styles.contextMenuMessageHighlight(frame, height, isOnSheet), animatedStyle]}>
            <AnchorCopy
                anchor={anchor}
                width={frame.width}
                height={frame.height}
                onReady={() => setIsReady(true)}
            />
        </Animated.View>
    );
}

export default MessageHighlight;
