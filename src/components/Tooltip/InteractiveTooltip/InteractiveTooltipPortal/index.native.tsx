import TransparentOverlay from '@components/AutoCompleteSuggestions/AutoCompleteSuggestionsPortal/TransparentOverlay/TransparentOverlay';
import {getTooltipCoordinates} from '@components/Tooltip/EducationalTooltip/measureTooltipCoordinate';
import {InteractiveTooltipActionsContext} from '@components/Tooltip/InteractiveTooltip/InteractiveTooltipContext';

import useSafeAreaInsets from '@hooks/useSafeAreaInsets';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';
import type {LayoutChangeEvent, View as RNView} from 'react-native';

import {Portal} from '@gorhom/portal';
import React, {useEffect, useEffectEvent, useRef, useState} from 'react';
import {PixelRatio, View} from 'react-native';

import type InteractiveTooltipPortalProps from './types';

// Native rotation animations can finish updating safe-area insets after the initial resize debounce.
const ORIENTATION_SETTLE_DELAY_MS = 400;

function InteractiveTooltipPortal({
    children,
    anchorBounds,
    isPinned,
    actionsValue,
    anchorAlignment,
    maxWidth,
    shiftHorizontal = 0,
    shiftVertical = 0,
    shouldForceRenderingBelow = false,
    shouldTeleportPortalToModalLayer = false,
}: InteractiveTooltipPortalProps) {
    const {windowWidth, windowHeight} = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const StyleUtils = useStyleUtils();
    const styles = useThemeStyles();
    const [contentMeasuredWidth, setContentMeasuredWidth] = useState<number>();
    const [wrapperMeasuredHeight, setWrapperMeasuredHeight] = useState<number>();
    const [portalOrigin, setPortalOrigin] = useState({x: 0, y: 0});
    const portalOriginRef = useRef<ComponentRef<typeof RNView> | null>(null);
    const lastPortalSizeRef = useRef<{width: number; height: number} | undefined>(undefined);
    const portalRemeasureTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const effectiveMaxWidth = Math.max(0, Math.min(maxWidth ?? 0, windowWidth - 2 * variables.gutterWidth));

    useEffect(() => {
        return () => {
            if (!portalRemeasureTimerRef.current) {
                return;
            }
            clearTimeout(portalRemeasureTimerRef.current);
            portalRemeasureTimerRef.current = undefined;
        };
    }, []);

    const {rootWrapperStyle, pointerWrapperStyle, pointerStyle, overlayStyle} = StyleUtils.getTooltipStyles({
        tooltip: null,
        windowWidth,
        xOffset: anchorBounds.x - portalOrigin.x,
        yOffset: anchorBounds.y - portalOrigin.y,
        tooltipTargetWidth: anchorBounds.width,
        tooltipTargetHeight: anchorBounds.height,
        maxWidth: effectiveMaxWidth,
        tooltipContentWidth: contentMeasuredWidth,
        tooltipWrapperHeight: wrapperMeasuredHeight,
        manualShiftHorizontal: shiftHorizontal,
        manualShiftVertical: shiftVertical,
        shouldForceRenderingBelow,
        anchorAlignment,
        wrapperStyle: {},
        shouldAddHorizontalPadding: false,
        isInteractive: true,
        computeHorizontalShiftForNative: true,
        // Setting a fixed width keeps the tooltip at its old width when maxWidth grows after rotation.
        shouldSetWidth: false,
    });

    const measureWrapperLayout = (event: LayoutChangeEvent) => {
        const {width, height} = event.nativeEvent.layout;
        // Yoga rounds layout edges to the pixel grid, so ignoring a 1px width jitter lets self-measured positioning settle.
        const widthChangeInPixels =
            contentMeasuredWidth === undefined ? Infinity : Math.abs(PixelRatio.getPixelSizeForLayoutSize(width) - PixelRatio.getPixelSizeForLayoutSize(contentMeasuredWidth));
        if (widthChangeInPixels <= 1 && height === wrapperMeasuredHeight) {
            return;
        }
        setContentMeasuredWidth(width);
        setWrapperMeasuredHeight(height);
    };

    const measurePortalOrigin = () => {
        const portalElement = portalOriginRef.current;
        if (!portalElement) {
            return;
        }
        // Measure the portal host in the same coordinate space as the trigger so display cutouts and status bar offsets cancel out.
        getTooltipCoordinates(portalElement, ({x, y}) => {
            setPortalOrigin((prev) => (prev.x === x && prev.y === y ? prev : {x, y}));
        });
    };

    const onViewportMetricsChange = useEffectEvent(() => {
        measurePortalOrigin();
    });

    useEffect(() => {
        onViewportMetricsChange();
        const debounceTimer = setTimeout(onViewportMetricsChange, CONST.TIMING.RESIZE_DEBOUNCE_TIME);
        const orientationSettleTimer = setTimeout(onViewportMetricsChange, ORIENTATION_SETTLE_DELAY_MS);
        return () => {
            clearTimeout(debounceTimer);
            clearTimeout(orientationSettleTimer);
        };
    }, [windowWidth, windowHeight, insets.top, insets.right, insets.bottom, insets.left]);

    const remeasureOnPortalLayout = (event: LayoutChangeEvent) => {
        measurePortalOrigin();
        const {width, height} = event.nativeEvent.layout;
        const previousSize = lastPortalSizeRef.current;
        lastPortalSizeRef.current = {width, height};

        if (!previousSize || (previousSize.width === width && previousSize.height === height)) {
            return;
        }

        // Fixed-size trigger cells do not fire onLayout on rotation, so re-measure when the full-screen portal resizes.
        actionsValue.remeasureTrigger();
        if (portalRemeasureTimerRef.current) {
            clearTimeout(portalRemeasureTimerRef.current);
        }
        portalRemeasureTimerRef.current = setTimeout(() => {
            portalRemeasureTimerRef.current = undefined;
            measurePortalOrigin();
            actionsValue.remeasureTrigger();
        }, CONST.TIMING.RESIZE_DEBOUNCE_TIME);
    };

    return (
        <Portal hostName={shouldTeleportPortalToModalLayer ? 'modal' : undefined}>
            {/* @gorhom/portal mounts children under PortalProvider outside InteractiveTooltip.Root, so re-provide actions here. */}
            <InteractiveTooltipActionsContext.Provider value={actionsValue}>
                <View
                    ref={portalOriginRef}
                    style={styles.fullScreen}
                    pointerEvents="none"
                    onLayout={remeasureOnPortalLayout}
                />
                {isPinned && (
                    <TransparentOverlay
                        onPress={actionsValue.closeTooltip}
                        sentryLabel={CONST.SENTRY_LABEL.TOOLTIP.OVERLAY}
                        style={overlayStyle}
                    />
                )}
                <View
                    style={rootWrapperStyle}
                    role={CONST.ROLE.TOOLTIP}
                    onLayout={measureWrapperLayout}
                >
                    <View fsClass={CONST.FULLSTORY.CLASS.UNMASK}>{children}</View>
                    <View style={pointerWrapperStyle}>
                        <View style={pointerStyle} />
                    </View>
                </View>
            </InteractiveTooltipActionsContext.Provider>
        </Portal>
    );
}

export default InteractiveTooltipPortal;
