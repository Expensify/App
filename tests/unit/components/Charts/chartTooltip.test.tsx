import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ChartTooltip from '@components/Charts/components/ChartTooltip';
import type ChartTooltipAnchorProps from '@components/Charts/components/ChartTooltipAnchor/types';
import {ChartTooltipPortalContext} from '@components/Charts/context/ChartTooltipPortalContext';
import type {ChartTooltipPortalContextValue} from '@components/Charts/context/ChartTooltipPortalContext';
import Text from '@components/Text';

import type {StyleProp, ViewStyle} from 'react-native';

import React, {useRef} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, * as Reanimated from 'react-native-reanimated';

const {makeMutable} = Reanimated;

let latestOnOriginChange: ((x: number, y: number, viewportX?: number, viewportY?: number) => void) | undefined;

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useIsFocused: () => true,
}));

jest.mock('@hooks/useWindowDimensions', () => () => ({
    windowWidth: 1000,
    windowHeight: 800,
}));

jest.mock('@hooks/useSafeAreaInsets', () => () => ({
    top: 44,
    bottom: 34,
    left: 0,
    right: 0,
}));

jest.mock('@components/Charts/components/ChartTooltipPortal', () => ({
    __esModule: true,
    default: ({children}: {children?: React.ReactNode}) => children ?? null,
}));

jest.mock('@components/Charts/components/ChartTooltipAnchor', () => ({
    __esModule: true,
    default: ({onOriginChange}: ChartTooltipAnchorProps) => {
        latestOnOriginChange = onOriginChange;
        return null;
    },
}));

/** Flushes worklet callbacks scheduled on fake timers by react-native-worklets mock */
function flushWorklets() {
    act(() => {
        jest.runOnlyPendingTimers();
    });
}

function extractTooltipLayerStyle({props}: {props: {style?: StyleProp<ViewStyle>}}): {flattened: ViewStyle; overrideStyle: unknown} {
    return {
        flattened: StyleSheet.flatten(props.style) ?? {},
        overrideStyle: Array.isArray(props.style) ? props.style.at(1) : undefined,
    };
}

function getTooltipLayerStyle(): {flattened: ViewStyle; overrideStyle: unknown} {
    const animatedView = screen.UNSAFE_getByType(Animated.View);
    return extractTooltipLayerStyle(animatedView);
}

function triggerContentLayout(width: number, height: number) {
    let node: ReturnType<typeof screen.getByText> | null = screen.getByText('Airfare');
    while (node && typeof (node.props as {onLayout?: unknown}).onLayout !== 'function') {
        node = node.parent;
    }
    if (!node) {
        throw new Error('Expected tooltip content container with onLayout');
    }
    fireEvent(node, 'layout', {
        nativeEvent: {layout: {x: 0, y: 0, width, height}},
    });
}

describe('ChartTooltip scoped vs unscoped placement', () => {
    beforeEach(() => {
        latestOnOriginChange = undefined;
        jest.clearAllMocks();
        // react-native-reanimated/mock recreates shared values on every render; back them with useRef so layout and origin updates persist across re-renders
        jest.spyOn(Reanimated, 'useSharedValue').mockImplementation(<T,>(initialValue: T) => {
            const sharedValueRef = useRef<Reanimated.SharedValue<T> | null>(null);
            if (!sharedValueRef.current) {
                sharedValueRef.current = makeMutable(initialValue);
            }
            return sharedValueRef.current;
        });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('uses absolute positioning, allows negative top for toolbar tuck-under, and clamps horizontally to hostWidth when scoped', () => {
        // Given a tooltip rendered inside a scoped clipping host (400x300) whose hovered point has scrolled near the top toolbar
        const portalContext: ChartTooltipPortalContextValue = {
            hostName: 'insights-host',
            hostElement: null,
            hostWidth: 400,
            hostHeight: 300,
        };
        const initialTooltipPosition = makeMutable({x: 350, y: 30});
        const onDismiss = jest.fn();
        const renderTooltip = () => (
            <ChartTooltipPortalContext.Provider value={portalContext}>
                <ChartTooltip
                    label="Airfare"
                    chartWidth={360}
                    initialTooltipPosition={initialTooltipPosition}
                    onDismiss={onDismiss}
                >
                    <Text>$120.00</Text>
                </ChartTooltip>
            </ChartTooltipPortalContext.Provider>
        );
        const {rerender} = render(renderTooltip());
        flushWorklets();

        // When the tooltip content is measured (200x60) and the chart origin sits near the top-right edge of the host
        act(() => {
            latestOnOriginChange?.(100, 10);
        });
        triggerContentLayout(200, 60);
        rerender(renderTooltip());
        flushWorklets();

        // Then the tooltip layer applies styles.pAbsolute, clamps left inside hostWidth (400 - 200 - 12 gutter = 188, not 260 against windowWidth),
        // and lets top slide to -20 (originY 10 + y 30 - height 60) instead of clamping to safeAreaTop (44) or flipping below
        const {flattened, overrideStyle} = getTooltipLayerStyle();
        expect(overrideStyle).toEqual({position: 'absolute'});
        expect(flattened.position).toBe('absolute');
        expect(flattened.left).toBe(188);
        expect(flattened.top).toBe(-20);
        expect(flattened.opacity).toBe(1);
    });

    it('clamps the bottom edge of a scoped tooltip within hostHeight without flipping', () => {
        // Given a tooltip rendered inside a scoped host (400x300) near the bottom edge
        const portalContext: ChartTooltipPortalContextValue = {
            hostName: 'search-host',
            hostElement: null,
            hostWidth: 400,
            hostHeight: 300,
        };
        const initialTooltipPosition = makeMutable({x: 100, y: 350});
        const onDismiss = jest.fn();
        const renderTooltip = () => (
            <ChartTooltipPortalContext.Provider value={portalContext}>
                <ChartTooltip
                    label="Airfare"
                    chartWidth={360}
                    initialTooltipPosition={initialTooltipPosition}
                    onDismiss={onDismiss}
                >
                    <View>
                        <Text>$120.00</Text>
                    </View>
                </ChartTooltip>
            </ChartTooltipPortalContext.Provider>
        );
        const {rerender} = render(renderTooltip());
        flushWorklets();

        // When the tooltip content is measured (200x60) below the host bottom boundary
        act(() => {
            latestOnOriginChange?.(20, 20);
        });
        triggerContentLayout(200, 60);
        rerender(renderTooltip());
        flushWorklets();

        // Then top is clamped to hostHeight - height (240) while remaining visible
        const {flattened} = getTooltipLayerStyle();
        expect(flattened.top).toBe(240);
        expect(flattened.opacity).toBe(1);
    });

    it('preserves safeAreaTop clamping and vertical flipping when rendered outside a scoped portal host', () => {
        // Given a tooltip rendered outside any ChartTooltipPortalHost where window safeAreaTop is 44
        const initialTooltipPosition = makeMutable({x: 150, y: 30});
        const onDismiss = jest.fn();
        const renderTooltip = () => (
            <ChartTooltip
                label="Airfare"
                chartWidth={360}
                initialTooltipPosition={initialTooltipPosition}
                onDismiss={onDismiss}
            >
                <Text>$120.00</Text>
            </ChartTooltip>
        );
        const {rerender} = render(renderTooltip());
        flushWorklets();

        // When the chart origin is at y=10 so placing the 60px tooltip above y=30 would cross safeAreaTop (topAbove = -20 < 44)
        act(() => {
            latestOnOriginChange?.(100, 10);
        });
        triggerContentLayout(200, 60);
        rerender(renderTooltip());
        flushWorklets();

        // Then the unscoped fallback omits the absolute positioning override and preserves safeAreaTop clamping / vertical flip
        const {flattened, overrideStyle} = getTooltipLayerStyle();
        expect(overrideStyle).toBe(false);
        expect(flattened.top).toBeGreaterThanOrEqual(44);
        expect(flattened.opacity).toBe(1);
    });

    it('reports viewport-space deltas to onChartMoved when the scoped host and chart shift together (e.g. sidebar toggle)', () => {
        // Given a scoped tooltip whose host and chart sit inside a layout shifted by a collapsible sidebar
        const portalContext: ChartTooltipPortalContextValue = {
            hostName: 'search-wide-host',
            hostElement: null,
            hostWidth: 800,
            hostHeight: 500,
        };
        const initialTooltipPosition = makeMutable({x: 200, y: 120});
        const onChartMoved = jest.fn();
        const onDismiss = jest.fn();
        render(
            <ChartTooltipPortalContext.Provider value={portalContext}>
                <ChartTooltip
                    label="Airfare"
                    chartWidth={700}
                    initialTooltipPosition={initialTooltipPosition}
                    onChartMoved={onChartMoved}
                    onDismiss={onDismiss}
                >
                    <Text>$120.00</Text>
                </ChartTooltip>
            </ChartTooltipPortalContext.Provider>,
        );
        flushWorklets();

        // When the sidebar collapses so both portal host and chart shift left by 260px in the viewport (host-relative origin stays 48, 80)
        act(() => {
            latestOnOriginChange?.(48, 80, 380, 214);
        });
        expect(onChartMoved).not.toHaveBeenCalled();

        act(() => {
            latestOnOriginChange?.(48, 80, 120, 214);
        });

        // Then onChartMoved still receives the exact viewport delta (-260, 0) so hover recalculates under the stationary cursor
        expect(onChartMoved).toHaveBeenCalledTimes(1);
        expect(onChartMoved).toHaveBeenCalledWith(-260, 0);
    });
});
