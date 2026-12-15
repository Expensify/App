import AnimatedPressableWithoutFeedback from '@components/AnimatedPressableWithoutFeedback';
import TransparentOverlay from '@components/AutoCompleteSuggestions/AutoCompleteSuggestionsPortal/TransparentOverlay/TransparentOverlay';
import FSClassContext from '@components/FSClassView/FSClassContext';
import Text from '@components/Text';

import useStyleUtils from '@hooks/useStyleUtils';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';
import type {LayoutChangeEvent, View as RNView} from 'react-native';

import {Portal} from '@gorhom/portal';
import React, {useContext, useMemo, useRef, useState} from 'react';
import {PixelRatio, View} from 'react-native';
import Animated, {useAnimatedStyle, useSharedValue} from 'react-native-reanimated';

import type {BaseGenericTooltipProps} from './types';

// Props will change frequently.
// On every tooltip hover, we update the position in state which will result in re-rendering.
// We also update the state on layout changes which will be triggered often.
// There will be n number of tooltip components in the page.
// It's good to memoize this one.
function BaseGenericTooltip({
    animation,
    windowWidth,
    xOffset,
    yOffset,
    targetWidth,
    targetHeight,
    shiftHorizontal = 0,
    shiftVertical = 0,
    text,
    numberOfLines,
    maxWidth = 0,
    renderTooltipContent,
    shouldForceRenderingBelow = false,
    anchorAlignment = {
        horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.CENTER,
        vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.BOTTOM,
    },
    wrapperStyle = {},
    shouldUseOverlay = false,
    onHideTooltip = () => {},
    shouldTeleportPortalToModalLayer = false,
    isEducationTooltip = false,
    onTooltipPress = () => {},
    computeHorizontalShiftForNative = false,
}: BaseGenericTooltipProps) {
    // The width of tooltip's inner content. Has to be undefined in the beginning
    // as a width of 0 will cause the content to be rendered of a width of 0,
    // which prevents us from measuring it correctly.
    const [contentMeasuredWidthState, setContentMeasuredWidth] = useState<number>();
    const contentMeasuredWidthAnimated = useSharedValue<number>(0);

    // The height of tooltip's wrapper.
    const [wrapperMeasuredHeightState, setWrapperMeasuredHeight] = useState<number>();
    const wrapperMeasuredHeightAnimated = useSharedValue<number>(0);
    const rootWrapper = useRef<ComponentRef<typeof RNView>>(null);

    const StyleUtils = useStyleUtils();
    // The tooltip renders in a portal, away from the screen it's anchored to, so it reads that screen's class here. A link's tooltip
    // shows its URL, which would be recorded in a masked chat otherwise.
    const fsClass = useContext(FSClassContext) ?? CONST.FULLSTORY.CLASS.UNMASK;
    const {rootWrapperStyle, textStyle, pointerWrapperStyle, pointerStyle} = useMemo(
        () =>
            StyleUtils.getTooltipStyles({
                tooltip: rootWrapper.current,
                windowWidth,
                xOffset,
                yOffset,
                tooltipTargetWidth: targetWidth,
                tooltipTargetHeight: targetHeight,
                maxWidth,
                tooltipContentWidth: contentMeasuredWidthState,
                tooltipWrapperHeight: wrapperMeasuredHeightState,
                manualShiftHorizontal: shiftHorizontal,
                manualShiftVertical: shiftVertical,
                shouldForceRenderingBelow,
                anchorAlignment,
                wrapperStyle,
                shouldAddHorizontalPadding: false,
                isEducationTooltip,
                computeHorizontalShiftForNative,
                // Setting the measured width would keep the tooltip at its old width when maxWidth grows (e.g. rotating back to portrait)
                shouldSetWidth: false,
            }),
        [
            StyleUtils,
            windowWidth,
            xOffset,
            yOffset,
            targetWidth,
            targetHeight,
            maxWidth,
            contentMeasuredWidthState,
            wrapperMeasuredHeightState,
            shiftHorizontal,
            shiftVertical,
            shouldForceRenderingBelow,
            anchorAlignment,
            wrapperStyle,
            isEducationTooltip,
            computeHorizontalShiftForNative,
        ],
    );

    const animationStyle = useAnimatedStyle(() => {
        return StyleUtils.getTooltipAnimatedStyles({
            tooltipContentWidth: contentMeasuredWidthAnimated.get(),
            tooltipWrapperHeight: wrapperMeasuredHeightAnimated.get(),
            currentSize: animation,
        });
    });

    let content;
    if (renderTooltipContent) {
        content = <View fsClass={fsClass}>{renderTooltipContent()}</View>;
    } else {
        content = (
            <Text
                numberOfLines={numberOfLines}
                style={textStyle}
                fsClass={fsClass}
            >
                <Text style={textStyle}>{text}</Text>
            </Text>
        );
    }

    const onWrapperLayout = (e: LayoutChangeEvent) => {
        const {height, width} = e.nativeEvent.layout;
        // The wrapper's left edge is computed from its last measured width, and rounding that edge to the pixel grid can make the
        // natural width flip by one pixel on every layout. Treat a change of one pixel or less as no change, so measuring settles.
        const widthChangeInPixels = Math.abs(PixelRatio.getPixelSizeForLayoutSize(width) - PixelRatio.getPixelSizeForLayoutSize(contentMeasuredWidthAnimated.get()));
        if (widthChangeInPixels <= 1 && height === wrapperMeasuredHeightAnimated.get()) {
            return;
        }
        // To avoid unnecessary re-renders of the content container when passing state values to useAnimatedStyle,
        // we use SharedValue for managing content and wrapper measurements.
        contentMeasuredWidthAnimated.set(width);
        wrapperMeasuredHeightAnimated.set(height);

        setContentMeasuredWidth(width);
        setWrapperMeasuredHeight(height);
    };

    // Rendered as two concrete branches rather than a single dynamic component. A union component
    // (AnimatedPressableWithoutFeedback | Animated.View) overflows tsc's union limit (TS2590) at the
    // style prop with reanimated's enlarged AnimatedStyle types.
    const wrapperChildren = (
        <>
            {content}
            <View style={pointerWrapperStyle}>
                <View style={pointerStyle} />
            </View>
        </>
    );

    return (
        <Portal hostName={shouldTeleportPortalToModalLayer ? 'modal' : undefined}>
            {shouldUseOverlay && (
                <TransparentOverlay
                    onPress={onHideTooltip}
                    sentryLabel={CONST.SENTRY_LABEL.TOOLTIP.OVERLAY}
                />
            )}
            {isEducationTooltip ? (
                <AnimatedPressableWithoutFeedback
                    sentryLabel={CONST.SENTRY_LABEL.TOOLTIP.EDUCATION_TOOLTIP}
                    style={[rootWrapperStyle, animationStyle]}
                    ref={rootWrapper}
                    onPress={onTooltipPress}
                    role={CONST.ROLE.TOOLTIP}
                    // Not one accessible element, so VoiceOver reaches the tooltip's text and its close button one by one
                    accessible={false}
                    onLayout={onWrapperLayout}
                >
                    {wrapperChildren}
                </AnimatedPressableWithoutFeedback>
            ) : (
                <Animated.View
                    style={[rootWrapperStyle, animationStyle]}
                    ref={rootWrapper}
                    onLayout={onWrapperLayout}
                >
                    {wrapperChildren}
                </Animated.View>
            )}
        </Portal>
    );
}

BaseGenericTooltip.displayName = 'BaseGenericTooltip';

export default React.memo(BaseGenericTooltip);
