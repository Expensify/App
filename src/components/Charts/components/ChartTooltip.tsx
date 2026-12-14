import {useChartTooltipPortal} from '@components/Charts/context/ChartTooltipPortalContext';
import {TOOLTIP_BAR_GAP} from '@components/Charts/hooks';
import {markChartTouch, pinChartTooltip, unpinChartTooltip} from '@components/Charts/utils/pinnedChartTooltip';
import FSClassView from '@components/FSClassView';
import FSClassContext from '@components/FSClassView/FSClassContext';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import Text from '@components/Text';

import useSafeAreaInsets from '@hooks/useSafeAreaInsets';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import PopoverWithMeasuredContentUtils from '@libs/PopoverWithMeasuredContentUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';
import type {LayoutChangeEvent} from 'react-native';
import type {DerivedValue, SharedValue} from 'react-native-reanimated';

import {useIsFocused} from '@react-navigation/native';
import React, {useContext, useEffect, useEffectEvent, useRef, useState} from 'react';
import {View} from 'react-native';
import Animated, {useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import ChartTooltipAnchor from './ChartTooltipAnchor';
import ChartTooltipPortal from './ChartTooltipPortal';

type ChartTooltipProps = {
    /** Label text (e.g., "Airfare", "Amazon") */
    label: string;

    /** Shown under the label, like ChartTooltipSummary */
    children: ReactNode;

    /** The width of the chart container as displayed in the window */
    chartWidth: number;

    initialTooltipPosition: SharedValue<{x: number; y: number}>;

    /** Whether the tooltip should be shown, treated as always shown when omitted */
    isVisible?: DerivedValue<boolean>;

    /** Whether the rendered content belongs to the current target, so the old content is never drawn at the new position */
    isContentCurrent?: DerivedValue<boolean>;

    /** Updates the hovered point after the chart is moved in the window (e.g. via scroll) by the given offset */
    onChartMoved?: (deltaX: number, deltaY: number) => void;

    /** Hides the tooltip */
    onDismiss: () => void;

    /** Identifies the item the content belongs to, so the content is mounted again and laid out on each change of the item */
    contentKey?: number;

    /** Called once the content is laid out, which is the first moment it is on screen on native */
    onContentLayout?: () => void;

    /** Called after the tooltip is dismissed by a press on it */
    onPress?: () => void;
};

function ChartTooltip({label, children, chartWidth, initialTooltipPosition, isVisible, isContentCurrent, onChartMoved, onDismiss, contentKey, onContentLayout, onPress}: ChartTooltipProps) {
    const styles = useThemeStyles();
    const {windowWidth, windowHeight} = useWindowDimensions();
    const {top: safeAreaTop, bottom: safeAreaBottom} = useSafeAreaInsets();
    const portalContext = useChartTooltipPortal();
    const isScopedPortal = !!portalContext;
    const portalWidth = portalContext && portalContext.hostWidth > 0 ? portalContext.hostWidth : windowWidth;
    const portalHeight = portalContext && portalContext.hostHeight > 0 ? portalContext.hostHeight : windowHeight;

    /** Shared value to store the measured width of the tooltip container */
    const tooltipMeasuredWidth = useSharedValue(0);

    /** Shared value to store the measured height of the tooltip container */
    const tooltipMeasuredHeight = useSharedValue(0);

    /** Position of the chart's top-left corner in the tooltip's portal coordinate space */
    const origin = useSharedValue({x: 0, y: 0});

    /** Viewport-space position of the chart's top-left corner, tracked separately so host+chart shifts (e.g. sidebar toggle) still report hover deltas */
    const viewportOriginRef = useRef<{x: number; y: number} | null>(null);

    /** False until the origin is measured for the current showing, so the tooltip is never drawn at a stale position */
    const isOriginMeasured = useSharedValue(false);

    /** JS mirror of isVisible, which turns the anchor's position tracking on and off */
    const [isShown, setIsShown] = useState(false);

    // The size is set before the content is reported as laid out, so the tooltip is never revealed with the previous content's size
    const handleContentLayout = (event: LayoutChangeEvent) => {
        const {width, height} = event.nativeEvent.layout;
        if (width <= 0) {
            return;
        }
        tooltipMeasuredWidth.set(width);
        tooltipMeasuredHeight.set(height);
        onContentLayout?.();
    };

    useAnimatedReaction(
        () => isVisible?.get() ?? true,
        (isCurrentlyShown, wasShown) => {
            if (isCurrentlyShown === wasShown) {
                return;
            }
            if (!isCurrentlyShown) {
                isOriginMeasured.set(false);
            }
            scheduleOnRN(setIsShown, isCurrentlyShown);
        },
    );

    const isFocused = useIsFocused();

    // The tooltip is hidden when the screen loses focus or when the screen is touched
    useEffect(() => {
        if (!isShown) {
            return;
        }

        if (!isFocused) {
            onDismiss();
            return;
        }
        pinChartTooltip(onDismiss);
        return () => unpinChartTooltip(onDismiss);
    }, [isShown, isFocused, onDismiss]);

    const dismissOnWindowResize = useEffectEvent(() => {
        if (!isShown) {
            return;
        }
        onDismiss();
    });

    // The tooltip is hidden when the window is resized (e.g. on rotation)
    useEffect(() => {
        dismissOnWindowResize();
    }, [windowWidth, windowHeight]);

    const handleOriginChange = (x: number, y: number, viewportX = x, viewportY = y) => {
        const previousViewportOrigin = viewportOriginRef.current;
        const wasOriginMeasured = isOriginMeasured.get();
        origin.set({x, y});
        viewportOriginRef.current = {x: viewportX, y: viewportY};
        isOriginMeasured.set(true);

        // The cursor stays still while the page scrolls or layout shifts (e.g. sidebar toggle), so viewport movement is reported for the hover to be checked again
        if (!wasOriginMeasured || !previousViewportOrigin || (previousViewportOrigin.x === viewportX && previousViewportOrigin.y === viewportY)) {
            return;
        }
        onChartMoved?.(viewportX - previousViewportOrigin.x, viewportY - previousViewportOrigin.y);
    };

    /** Calculate the center point, ensuring the box doesn't overflow the left or right edges */
    const clampedCenter = useDerivedValue(() => {
        const {x} = initialTooltipPosition.get();
        const width = tooltipMeasuredWidth.get();
        const halfWidth = width / 2;

        return Math.max(halfWidth, Math.min(chartWidth - halfWidth, x));
    }, [initialTooltipPosition, tooltipMeasuredWidth, chartWidth]);

    /** Animated position of the tooltip, placed above the point and clamped within the portal layer; when scoped to a clipping host, allows top to slide smoothly beneath the host's top edge */
    const tooltipStyle = useAnimatedStyle(() => {
        const {y} = initialTooltipPosition.get();
        const {x: originX, y: originY} = origin.get();
        const width = tooltipMeasuredWidth.get();
        const height = tooltipMeasuredHeight.get();

        const left = originX + clampedCenter.get() - width / 2;
        const topAbove = originY + y - height;
        const shiftedLeft = left + PopoverWithMeasuredContentUtils.computeHorizontalShift(left, width, portalWidth);
        const isTooltipShown = (isVisible?.get() ?? true) && (isContentCurrent?.get() ?? true) && isOriginMeasured.get() && width > 0;

        if (isScopedPortal) {
            const maxTop = portalHeight - height;
            return {
                left: Math.max(0, Math.min(portalWidth - width, shiftedLeft)),
                top: Math.min(maxTop, topAbove),
                opacity: isTooltipShown ? 1 : 0,
            };
        }

        const minTop = safeAreaTop;
        const maxBottom = windowHeight - safeAreaBottom;
        const shiftedTop = topAbove + PopoverWithMeasuredContentUtils.computeVerticalShift(topAbove - minTop, height, maxBottom - minTop, 2 * TOOLTIP_BAR_GAP, true);

        return {
            left: Math.max(0, Math.min(windowWidth - width, shiftedLeft)),
            top: Math.max(minTop, Math.min(maxBottom - height, shiftedTop)),
            opacity: isTooltipShown ? 1 : 0,
        };
    }, [initialTooltipPosition, windowWidth, windowHeight, safeAreaTop, safeAreaBottom, isScopedPortal, portalWidth, portalHeight]);

    const content = (
        <View
            key={contentKey}
            style={[styles.chartTooltipBox, {minWidth: Math.min(variables.chartTooltipMinWidth, chartWidth), maxWidth: chartWidth}]}
            onLayout={handleContentLayout}
        >
            <Text style={styles.chartTooltipTitle}>{label}</Text>
            {children}
        </View>
    );

    // The tooltip renders on <body>, outside the app root's FullStory class, so it applies the class of the screen
    // that shows the chart itself. Without a masked container above, it's unmasked like the rest of the app.
    const fsClass = useContext(FSClassContext) ?? CONST.FULLSTORY.CLASS.UNMASK;

    const pressTooltip = () => {
        onDismiss();
        onPress?.();
    };

    return (
        <>
            <ChartTooltipAnchor
                isShown={isShown}
                onOriginChange={handleOriginChange}
            />
            {isFocused && (
                <ChartTooltipPortal>
                    <Animated.View
                        style={[styles.chartTooltipLayer, isScopedPortal && styles.pAbsolute, tooltipStyle]}
                        pointerEvents={onPress && isShown ? 'auto' : 'none'}
                        // Any touch start hides the pinned tooltip unless it's marked as on its chart, and a tap on the tooltip must keep it shown for the press to fire
                        onTouchStart={onPress ? () => markChartTouch(onDismiss) : undefined}
                    >
                        <FSClassView forwardedFSClass={fsClass}>
                            {onPress ? (
                                <PressableWithoutFeedback
                                    onPress={pressTooltip}
                                    accessibilityRole={CONST.ROLE.BUTTON}
                                    accessibilityLabel={label}
                                    sentryLabel={CONST.SENTRY_LABEL.CHART_TOOLTIP.PRESS}
                                >
                                    {content}
                                </PressableWithoutFeedback>
                            ) : (
                                content
                            )}
                        </FSClassView>
                    </Animated.View>
                </ChartTooltipPortal>
            )}
        </>
    );
}

ChartTooltip.displayName = 'ChartTooltip';

export default ChartTooltip;
