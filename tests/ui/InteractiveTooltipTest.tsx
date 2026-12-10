import {act, fireEvent, render, screen} from '@testing-library/react-native';

import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import Text from '@components/Text';
import * as measureTooltipCoordinateModule from '@components/Tooltip/EducationalTooltip/measureTooltipCoordinate';
import InteractiveTooltip, {useInteractiveTooltipActions} from '@components/Tooltip/InteractiveTooltip';

import type * as UseWindowDimensionsModule from '@hooks/useWindowDimensions';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {TooltipAnchorAlignment} from '@src/types/utils/AnchorAlignment';

import type {LayoutRectangle, StyleProp, ViewStyle} from 'react-native';

import {PortalProvider} from '@gorhom/portal';
import React from 'react';
import {StyleSheet, View} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';

let mockWindowDimensions = {windowWidth: 430, windowHeight: 932};

jest.mock('@hooks/useWindowDimensions', () => ({
    __esModule: true,
    default: () => ({
        ...jest.requireActual<typeof UseWindowDimensionsModule>('@hooks/useWindowDimensions').default(),
        ...mockWindowDimensions,
    }),
}));

const mockGetTooltipCoordinates = jest.spyOn(measureTooltipCoordinateModule, 'getTooltipCoordinates');

const INITIAL_METRICS = {
    frame: {x: 0, y: 0, width: 430, height: 932},
    insets: {top: 24, left: 0, right: 0, bottom: 24},
};

function TriggerButton() {
    const {openTooltip, closeTooltip} = useInteractiveTooltipActions();

    return (
        <View>
            <PressableWithoutFeedback
                testID="open-tooltip-trigger"
                accessibilityLabel="Open tooltip"
                role={CONST.ROLE.BUTTON}
                sentryLabel={CONST.SENTRY_LABEL.TOOLTIP.OVERLAY}
                onPress={openTooltip}
            >
                <Text>Trigger</Text>
            </PressableWithoutFeedback>
            <PressableWithoutFeedback
                testID="close-tooltip-button"
                accessibilityLabel="Close tooltip"
                role={CONST.ROLE.BUTTON}
                sentryLabel={CONST.SENTRY_LABEL.TOOLTIP.OVERLAY}
                onPress={closeTooltip}
            >
                <Text>Close</Text>
            </PressableWithoutFeedback>
        </View>
    );
}

function InteractiveTooltipTree({anchorAlignment}: {anchorAlignment?: TooltipAnchorAlignment}) {
    return (
        <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
            <PortalProvider>
                <InteractiveTooltip.Root anchorAlignment={anchorAlignment}>
                    <InteractiveTooltip.Trigger>
                        <TriggerButton />
                    </InteractiveTooltip.Trigger>
                    <InteractiveTooltip.Content>
                        <Text testID="tooltip-content">Tooltip Body</Text>
                    </InteractiveTooltip.Content>
                </InteractiveTooltip.Root>
            </PortalProvider>
        </SafeAreaProvider>
    );
}

function getTooltipWrapper() {
    let element: ReturnType<typeof screen.getByTestId> | null = screen.getByTestId('tooltip-content');
    while (element && !(element.props as {onLayout?: unknown}).onLayout) {
        element = element.parent;
    }
    if (!element) {
        throw new Error('Tooltip wrapper not found');
    }
    return element;
}

function getTriggerContainer() {
    let element: ReturnType<typeof screen.getByTestId> | null = screen.getByTestId('open-tooltip-trigger');
    while (element && !(element.props as {onLayout?: unknown}).onLayout) {
        element = element.parent;
    }
    if (!element) {
        throw new Error('Trigger container not found');
    }
    return element;
}

describe('InteractiveTooltip', () => {
    beforeEach(() => {
        mockWindowDimensions = {windowWidth: 430, windowHeight: 932};
        mockGetTooltipCoordinates.mockReset();
    });

    it('does not measure on layout when the tooltip is closed', () => {
        // Given a closed interactive tooltip
        render(<InteractiveTooltipTree />);
        const triggerContainer = getTriggerContainer();

        // When the trigger lays out while the tooltip is closed
        fireEvent(triggerContainer, 'layout', {nativeEvent: {layout: {x: 0, y: 100, width: 50, height: 28}}});

        // Then no measurement is performed and the tooltip remains hidden
        expect(mockGetTooltipCoordinates).not.toHaveBeenCalled();
        expect(screen.queryByTestId('tooltip-content')).toBeNull();
    });

    it('re-measures and repositions when trigger layout changes while visible', () => {
        // Given an open interactive tooltip measured at portrait coordinates
        let currentBounds: LayoutRectangle = {x: 340, y: 250, width: 50, height: 28};
        mockGetTooltipCoordinates.mockImplementation((_target, callback) => {
            callback(currentBounds);
        });

        render(<InteractiveTooltipTree />);

        fireEvent.press(screen.getByTestId('open-tooltip-trigger'));
        expect(screen.getByTestId('tooltip-content')).toBeTruthy();

        const tooltipWrapper = getTooltipWrapper();
        fireEvent(tooltipWrapper, 'layout', {nativeEvent: {layout: {x: 0, y: 0, width: 200, height: 40}}});

        const portraitTop = StyleSheet.flatten((getTooltipWrapper().props as {style?: StyleProp<ViewStyle>}).style).top;

        // When the trigger moves to new coordinates and fires onLayout
        currentBounds = {x: 820, y: 140, width: 50, height: 28};
        const triggerContainer = getTriggerContainer();
        fireEvent(triggerContainer, 'layout', {nativeEvent: {layout: {x: 820, y: 140, width: 50, height: 28}}});

        // Then the trigger is re-measured and the tooltip repositions while staying visible
        const landscapeTop = StyleSheet.flatten((getTooltipWrapper().props as {style?: StyleProp<ViewStyle>}).style).top;

        expect(mockGetTooltipCoordinates).toHaveBeenCalledTimes(2);
        expect(landscapeTop).not.toBe(portraitTop);
        expect(screen.getByTestId('tooltip-content')).toBeTruthy();
    });

    it('re-measures when window dimensions change and again after layout settles', () => {
        // Given an open interactive tooltip whose native list row finishes laying out after the first dimension tick
        jest.useFakeTimers();
        try {
            let currentBounds: LayoutRectangle = {x: 340, y: 250, width: 50, height: 28};
            let triggerMeasureCount = 0;
            let triggerNode: unknown;
            mockGetTooltipCoordinates.mockImplementation((target, callback) => {
                triggerNode ??= target;
                if (target !== triggerNode) {
                    callback({x: 0, y: 0, width: mockWindowDimensions.windowWidth, height: mockWindowDimensions.windowHeight});
                    return;
                }
                triggerMeasureCount += 1;
                callback(currentBounds);
            });

            const {rerender} = render(<InteractiveTooltipTree />);

            fireEvent.press(screen.getByTestId('open-tooltip-trigger'));
            fireEvent(getTooltipWrapper(), 'layout', {nativeEvent: {layout: {x: 0, y: 0, width: 200, height: 40}}});
            expect(triggerMeasureCount).toBe(1);

            const portraitLeft = StyleSheet.flatten((getTooltipWrapper().props as {style?: StyleProp<ViewStyle>}).style).left;

            // When window dimensions change while native layout still reports portrait bounds on the first pass
            mockWindowDimensions = {windowWidth: 932, windowHeight: 430};
            rerender(<InteractiveTooltipTree />);
            expect(triggerMeasureCount).toBe(2);

            // And native layout lands at landscape coordinates before the settle timer fires
            currentBounds = {x: 820, y: 140, width: 50, height: 28};
            act(() => {
                jest.advanceTimersByTime(CONST.TIMING.RESIZE_DEBOUNCE_TIME);
            });

            // Then the settled re-measurement updates the tooltip position to the landscape bounds
            const landscapeLeft = StyleSheet.flatten((getTooltipWrapper().props as {style?: StyleProp<ViewStyle>}).style).left;
            expect(triggerMeasureCount).toBe(3);
            expect(landscapeLeft).not.toBe(portraitLeft);
        } finally {
            jest.useRealTimers();
        }
    });

    it('re-measures and subtracts the portal host origin when the full-screen portal container resizes on rotation', () => {
        // Given an open interactive tooltip with a portal host offset (e.g. Android landscape camera cutout)
        let currentTriggerBounds: LayoutRectangle = {x: 340, y: 250, width: 50, height: 28};
        let currentPortalOrigin: LayoutRectangle = {x: 0, y: 0, width: 430, height: 932};
        const getPortalResizeObserver = () =>
            screen
                .UNSAFE_getAllByType(View)
                .find((node) => (node.props as {pointerEvents?: string; onLayout?: unknown}).pointerEvents === 'none' && !!(node.props as {onLayout?: unknown}).onLayout);

        let portalNode: unknown;
        mockGetTooltipCoordinates.mockImplementation((target, callback) => {
            if (portalNode && target === portalNode) {
                callback(currentPortalOrigin);
                return;
            }
            callback(currentTriggerBounds);
        });

        render(
            <InteractiveTooltipTree
                anchorAlignment={{
                    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT,
                    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
                }}
            />,
        );
        fireEvent.press(screen.getByTestId('open-tooltip-trigger'));
        fireEvent(getTooltipWrapper(), 'layout', {nativeEvent: {layout: {x: 0, y: 0, width: 200, height: 40}}});

        const portalResizeObserver = getPortalResizeObserver();
        if (!portalResizeObserver) {
            throw new Error('Portal resize observer not found');
        }
        portalNode = portalResizeObserver.instance;

        fireEvent(portalResizeObserver, 'layout', {nativeEvent: {layout: {x: 0, y: 0, width: 430, height: 932}}});
        const callsAfterInitialPortalLayout = mockGetTooltipCoordinates.mock.calls.length;

        // When the portal container resizes to landscape with a 48px left cutout offset and no trigger onLayout fires
        currentPortalOrigin = {x: 48, y: 0, width: 932, height: 430};
        currentTriggerBounds = {x: 848, y: 140, width: 50, height: 28};
        mockWindowDimensions = {windowWidth: 932, windowHeight: 430};
        fireEvent(portalResizeObserver, 'layout', {nativeEvent: {layout: {x: 0, y: 0, width: 932, height: 430}}});

        // Then the portal origin and trigger are re-measured, and the cutout offset is subtracted from the tooltip position
        expect(mockGetTooltipCoordinates.mock.calls.length).toBeGreaterThan(callsAfterInitialPortalLayout);
        const landscapeLeft = Number(StyleSheet.flatten((getTooltipWrapper().props as {style?: StyleProp<ViewStyle>}).style).left);
        // Right-aligned tooltip: (xOffset - portalOrigin.x) + targetWidth - tooltipWidth = (848 - 48) + 50 - 201 = 649
        expect(landscapeLeft).toBe(649);
    });

    it('does not reopen a closed tooltip if a pending measurement resolves after close', () => {
        // Given a tooltip measurement that has not resolved yet
        let pendingCallback: ((bounds: LayoutRectangle) => void) | undefined;
        mockGetTooltipCoordinates.mockImplementation((_target, callback) => {
            pendingCallback = callback;
        });

        render(<InteractiveTooltipTree />);

        fireEvent.press(screen.getByTestId('open-tooltip-trigger'));
        expect(pendingCallback).toBeDefined();

        // When the tooltip is closed before the pending measurement resolves
        fireEvent.press(screen.getByTestId('close-tooltip-button'));

        act(() => {
            pendingCallback?.({x: 340, y: 250, width: 50, height: 28});
        });

        // Then the stale measurement does not reopen the tooltip
        expect(screen.queryByTestId('tooltip-content')).toBeNull();
    });

    it('shifts a right-aligned tooltip inside the horizontal gutter on narrow screens', () => {
        // Given a narrow viewport and a right-aligned trigger near the right edge
        mockWindowDimensions = {windowWidth: 320, windowHeight: 568};
        mockGetTooltipCoordinates.mockImplementation((_target, callback) => {
            callback({x: 250, y: 200, width: 50, height: 28});
        });

        render(
            <InteractiveTooltipTree
                anchorAlignment={{
                    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT,
                    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
                }}
            />,
        );

        // When the tooltip opens and measures a wide content width
        fireEvent.press(screen.getByTestId('open-tooltip-trigger'));
        fireEvent(getTooltipWrapper(), 'layout', {nativeEvent: {layout: {x: 0, y: 0, width: 310, height: 40}}});

        // Then the tooltip is shifted into the viewport instead of overflowing the left edge, and maxWidth is capped
        const flattenedStyle = StyleSheet.flatten((getTooltipWrapper().props as {style?: StyleProp<ViewStyle>}).style);
        expect(Number(flattenedStyle.left)).toBeGreaterThanOrEqual(variables.gutterWidth);
        expect(flattenedStyle.maxWidth).toBe(320 - 2 * variables.gutterWidth);
        expect(flattenedStyle.width).toBeUndefined();
    });

    it('updates tooltip horizontal position when width changes without a height change', () => {
        // Given an open right-aligned tooltip with an initial measured layout
        mockGetTooltipCoordinates.mockImplementation((_target, callback) => {
            callback({x: 340, y: 250, width: 50, height: 28});
        });

        render(
            <InteractiveTooltipTree
                anchorAlignment={{
                    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT,
                    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
                }}
            />,
        );

        fireEvent.press(screen.getByTestId('open-tooltip-trigger'));
        fireEvent(getTooltipWrapper(), 'layout', {nativeEvent: {layout: {x: 0, y: 0, width: 200, height: 40}}});
        const initialLeft = StyleSheet.flatten((getTooltipWrapper().props as {style?: StyleProp<ViewStyle>}).style).left;

        // When the tooltip width grows with the same height (e.g. maxWidth increases after rotation)
        fireEvent(getTooltipWrapper(), 'layout', {nativeEvent: {layout: {x: 0, y: 0, width: 280, height: 40}}});

        // Then the horizontal position recalculates for the wider tooltip
        const updatedLeft = StyleSheet.flatten((getTooltipWrapper().props as {style?: StyleProp<ViewStyle>}).style).left;
        expect(updatedLeft).not.toBe(initialLeft);
    });
});
