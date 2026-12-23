import {act, fireEvent, render, screen} from '@testing-library/react-native';

import type * as ChartTooltipAnchorWebModule from '@components/Charts/components/ChartTooltipAnchor/index.web.tsx';
import ChartTooltipPortalNative from '@components/Charts/components/ChartTooltipPortal/index.native';
import type * as ChartTooltipPortalWebModule from '@components/Charts/components/ChartTooltipPortal/index.web.tsx';
import ChartTooltipPortalHostNative from '@components/Charts/components/ChartTooltipPortalHost/index.native';
import type * as ChartTooltipPortalHostWebModule from '@components/Charts/components/ChartTooltipPortalHost/index.web.tsx';
import {ChartTooltipPortalContext, useChartTooltipPortal} from '@components/Charts/context/ChartTooltipPortalContext';
import type {ChartTooltipPortalContextValue} from '@components/Charts/context/ChartTooltipPortalContext';
import Text from '@components/Text';

import type {ViewProps, ViewStyle} from 'react-native';

import React from 'react';
import {StyleSheet, View} from 'react-native';

type MockPortalProps = {
    hostName?: string;
    children?: React.ReactNode;
};

type MockPortalHostProps = {
    name: string;
};

type MockBoundsObserverProps = {
    enabled?: boolean;
    onBoundsChange: (bounds: {x: number; y: number; width: number; height: number}) => void;
    children?: React.ReactNode;
};

const mockPortal = jest.fn(({children}: MockPortalProps) => children ?? null);
const mockPortalHost = jest.fn<null, [MockPortalHostProps]>(() => null);
const mockBoundsObserver = jest.fn(({children}: MockBoundsObserverProps) => children ?? null);
const mockCreatePortal = jest.fn<React.ReactNode, [React.ReactNode, Element | DocumentFragment]>((children) => children);

jest.mock('react-dom', () => ({
    createPortal: (children: React.ReactNode, container: Element | DocumentFragment) => mockCreatePortal(children, container),
}));

jest.mock('@gorhom/portal', () => ({
    Portal: (props: MockPortalProps) => mockPortal(props),
    PortalHost: (props: MockPortalHostProps) => mockPortalHost(props),
}));

jest.mock('@react-ng/bounds-observer', () => ({
    BoundsObserver: (props: MockBoundsObserverProps) => mockBoundsObserver(props),
}));

// The React Native Jest preset resolves index.native.tsx first, so the web variants are loaded explicitly by file name
const ChartTooltipPortalHostWeb = jest.requireActual<typeof ChartTooltipPortalHostWebModule>('@components/Charts/components/ChartTooltipPortalHost/index.web.tsx').default;
const ChartTooltipPortalWeb = jest.requireActual<typeof ChartTooltipPortalWebModule>('@components/Charts/components/ChartTooltipPortal/index.web.tsx').default;
const ChartTooltipAnchorWeb = jest.requireActual<typeof ChartTooltipAnchorWebModule>('@components/Charts/components/ChartTooltipAnchor/index.web.tsx').default;

function PortalContextConsumer({onValue}: {onValue: (value: ChartTooltipPortalContextValue | null) => void}) {
    const contextValue = useChartTooltipPortal();
    onValue(contextValue);
    return null;
}

function getFlattenedViewStyle({props}: {props: ViewProps}): ViewStyle {
    return StyleSheet.flatten(props.style) ?? {};
}

describe('ChartTooltipPortalHost, ChartTooltipPortal, and ChartTooltipAnchor', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    describe('ChartTooltipPortalHost (web)', () => {
        it('provides scoped portal context with clipping styles and updates host dimensions on layout when enabled', () => {
            // Given a web ChartTooltipPortalHost enabled around scrollable chart content
            const capturedValues: Array<ChartTooltipPortalContextValue | null> = [];
            render(
                <ChartTooltipPortalHostWeb>
                    <PortalContextConsumer onValue={(value) => capturedValues.push(value)} />
                </ChartTooltipPortalHostWeb>,
            );

            // When the host container lays out with concrete dimensions
            const hostView = screen.UNSAFE_getByType(View);
            fireEvent(hostView, 'layout', {nativeEvent: {layout: {x: 0, y: 120, width: 840, height: 600}}});

            // Then consumers receive the scoped host context with updated width/height and clipping stacking styles are applied
            const latestValue = capturedValues.at(-1);
            expect(latestValue).not.toBeNull();
            expect(latestValue?.hostName).toBeTruthy();
            expect(latestValue?.hostWidth).toBe(840);
            expect(latestValue?.hostHeight).toBe(600);

            expect(getFlattenedViewStyle(hostView)).toMatchObject({
                overflow: 'hidden',
                position: 'relative',
                zIndex: 0,
            });
        });

        it('provides null context and omits clipping styles when disabled', () => {
            // Given a web ChartTooltipPortalHost with enabled=false (e.g. mobile web landscape where headers scroll away)
            const capturedValues: Array<ChartTooltipPortalContextValue | null> = [];
            render(
                <ChartTooltipPortalHostWeb enabled={false}>
                    <PortalContextConsumer onValue={(value) => capturedValues.push(value)} />
                </ChartTooltipPortalHostWeb>,
            );

            // When the host renders disabled
            const hostView = screen.UNSAFE_getByType(View);
            const flattenedStyle = getFlattenedViewStyle(hostView);

            // Then consumers receive null so tooltips keep the document.body fallback and no clipping styles are applied
            expect(capturedValues.at(-1)).toBeNull();
            expect(flattenedStyle.overflow).toBeUndefined();
            expect(flattenedStyle.zIndex).toBeUndefined();
        });
    });

    describe('ChartTooltipPortalHost (native)', () => {
        it('mounts a named PortalHost inside a clipping View and provides host dimensions when enabled', () => {
            // Given a native ChartTooltipPortalHost enabled around chart content
            const capturedValues: Array<ChartTooltipPortalContextValue | null> = [];
            render(
                <ChartTooltipPortalHostNative>
                    <PortalContextConsumer onValue={(value) => capturedValues.push(value)} />
                </ChartTooltipPortalHostNative>,
            );

            // When the native host container lays out
            const hostView = screen.UNSAFE_getByType(View);
            fireEvent(hostView, 'layout', {nativeEvent: {layout: {x: 0, y: 100, width: 390, height: 520}}});

            // Then a matching named PortalHost is mounted inside the clipping container and consumers get the hostName and size
            const latestValue = capturedValues.at(-1);
            expect(latestValue).not.toBeNull();
            expect(latestValue?.hostName).toBeTruthy();
            expect(latestValue?.hostElement).toBeNull();
            expect(latestValue?.hostWidth).toBe(390);
            expect(latestValue?.hostHeight).toBe(520);
            expect(mockPortalHost).toHaveBeenCalledWith({name: latestValue?.hostName});

            expect(getFlattenedViewStyle(hostView)).toMatchObject({
                overflow: 'hidden',
                position: 'relative',
                zIndex: 0,
            });
        });

        it('provides null context and omits PortalHost when disabled', () => {
            // Given a native ChartTooltipPortalHost with enabled=false
            const capturedValues: Array<ChartTooltipPortalContextValue | null> = [];
            render(
                <ChartTooltipPortalHostNative enabled={false}>
                    <PortalContextConsumer onValue={(value) => capturedValues.push(value)} />
                </ChartTooltipPortalHostNative>,
            );

            // When it renders disabled
            // Then no scoped PortalHost is mounted and context is null so tooltips fall back to the root Portal host
            expect(capturedValues.at(-1)).toBeNull();
            expect(mockPortalHost).not.toHaveBeenCalled();
        });
    });

    describe('ChartTooltipPortal (web)', () => {
        it('portals tooltip content into the scoped host DOM element when hostElement is mounted', () => {
            // Given a mounted host DOM element provided via ChartTooltipPortalContext
            const hostElement = document.createElement('div');
            const contextValue: ChartTooltipPortalContextValue = {
                hostName: 'insights-host',
                hostElement,
                hostWidth: 800,
                hostHeight: 500,
            };

            // When ChartTooltipPortal renders inside the scoped context
            render(
                <ChartTooltipPortalContext.Provider value={contextValue}>
                    <ChartTooltipPortalWeb>
                        <Text>Scoped tooltip</Text>
                    </ChartTooltipPortalWeb>
                </ChartTooltipPortalContext.Provider>,
            );

            // Then ReactDOM.createPortal targets the scoped host element instead of document.body so overflow clipping applies
            expect(mockCreatePortal).toHaveBeenCalledTimes(1);
            expect(mockCreatePortal.mock.calls.at(0)?.at(1)).toBe(hostElement);
        });

        it('renders null without falling back to document.body while a scoped host has not attached its DOM element yet', () => {
            // Given a scoped context whose hostElement is not yet attached on the initial render pass
            const contextValue: ChartTooltipPortalContextValue = {
                hostName: 'insights-host',
                hostElement: null,
                hostWidth: 0,
                hostHeight: 0,
            };

            // When ChartTooltipPortal renders before hostElement is ready
            const {toJSON} = render(
                <ChartTooltipPortalContext.Provider value={contextValue}>
                    <ChartTooltipPortalWeb>
                        <Text>Pending tooltip</Text>
                    </ChartTooltipPortalWeb>
                </ChartTooltipPortalContext.Provider>,
            );

            // Then nothing is portaled to document.body so the tooltip never flashes above the fixed toolbar
            expect(mockCreatePortal).not.toHaveBeenCalled();
            expect(toJSON()).toBeNull();
        });

        it('falls back to document.body when no ChartTooltipPortalContext is present', () => {
            // Given a chart rendered outside any ChartTooltipPortalHost
            // When ChartTooltipPortal renders without scoped context
            render(
                <ChartTooltipPortalWeb>
                    <Text>Unscoped tooltip</Text>
                </ChartTooltipPortalWeb>,
            );

            // Then ReactDOM.createPortal preserves the existing document.body target
            expect(mockCreatePortal).toHaveBeenCalledTimes(1);
            expect(mockCreatePortal.mock.calls.at(0)?.at(1)).toBe(document.body);
        });
    });

    describe('ChartTooltipPortal (native)', () => {
        it('targets the scoped hostName when ChartTooltipPortalContext is provided', () => {
            // Given a native scoped portal context with a named host
            const contextValue: ChartTooltipPortalContextValue = {
                hostName: 'search-narrow-host',
                hostElement: null,
                hostWidth: 390,
                hostHeight: 520,
            };

            // When ChartTooltipPortal renders inside the scoped context
            render(
                <ChartTooltipPortalContext.Provider value={contextValue}>
                    <ChartTooltipPortalNative>
                        <Text>Native scoped tooltip</Text>
                    </ChartTooltipPortalNative>
                </ChartTooltipPortalContext.Provider>,
            );

            // Then @gorhom/portal mounts the tooltip into the named PortalHost inside the clipping view
            expect(mockPortal).toHaveBeenCalledWith(expect.objectContaining({hostName: 'search-narrow-host'}));
        });

        it('falls back to the root Portal host when no ChartTooltipPortalContext is present', () => {
            // Given a chart rendered outside any ChartTooltipPortalHost on native
            // When ChartTooltipPortal renders without scoped context
            render(
                <ChartTooltipPortalNative>
                    <Text>Native unscoped tooltip</Text>
                </ChartTooltipPortalNative>,
            );

            // Then hostName is undefined so @gorhom/portal uses the root PortalHost
            expect(mockPortal).toHaveBeenCalledWith(expect.objectContaining({hostName: undefined}));
        });
    });

    describe('ChartTooltipAnchor (web)', () => {
        it('reports host-relative origin coordinates when rendered inside a scoped host', () => {
            // Given a scoped web portal host positioned at (260, 134) in the viewport
            const hostElement = document.createElement('div');
            jest.spyOn(hostElement, 'getBoundingClientRect').mockReturnValue({
                x: 260,
                y: 134,
                left: 260,
                top: 134,
                right: 1160,
                bottom: 834,
                width: 900,
                height: 700,
                toJSON: () => ({}),
            });
            const contextValue: ChartTooltipPortalContextValue = {
                hostName: 'search-wide-host',
                hostElement,
                hostWidth: 900,
                hostHeight: 700,
            };
            const onOriginChange = jest.fn<void, [number, number, number?, number?]>();

            render(
                <ChartTooltipPortalContext.Provider value={contextValue}>
                    <ChartTooltipAnchorWeb
                        isShown
                        onOriginChange={onOriginChange}
                    />
                </ChartTooltipPortalContext.Provider>,
            );

            // When BoundsObserver reports the chart anchor's viewport bounds at (300, 180)
            const observerProps = mockBoundsObserver.mock.calls.at(-1)?.at(0);
            expect(observerProps?.enabled).toBe(true);
            act(() => {
                observerProps?.onBoundsChange({x: 300, y: 180, width: 0, height: 0});
            });

            // Then the reported origin subtracts the host's top-left rect while preserving viewport coordinates for hover delta tracking
            expect(onOriginChange).toHaveBeenCalledWith(40, 46, 300, 180);
        });

        it('keeps BoundsObserver disabled until hostElement is attached inside a scoped host', () => {
            // Given a scoped context whose hostElement has not attached yet
            const contextValue: ChartTooltipPortalContextValue = {
                hostName: 'search-wide-host',
                hostElement: null,
                hostWidth: 0,
                hostHeight: 0,
            };
            const onOriginChange = jest.fn<void, [number, number, number?, number?]>();

            // When ChartTooltipAnchor renders while hostElement is still null
            render(
                <ChartTooltipPortalContext.Provider value={contextValue}>
                    <ChartTooltipAnchorWeb
                        isShown
                        onOriginChange={onOriginChange}
                    />
                </ChartTooltipPortalContext.Provider>,
            );

            // Then BoundsObserver stays disabled so raw viewport coordinates are never misinterpreted as host-relative
            const observerProps = mockBoundsObserver.mock.calls.at(-1)?.at(0);
            expect(observerProps?.enabled).toBe(false);
            act(() => {
                observerProps?.onBoundsChange({x: 300, y: 180, width: 0, height: 0});
            });
            expect(onOriginChange).not.toHaveBeenCalled();
        });

        it('reports raw window coordinates when no scoped host context is present', () => {
            // Given an unscoped chart outside any ChartTooltipPortalHost
            const onOriginChange = jest.fn<void, [number, number, number?, number?]>();

            render(
                <ChartTooltipPortalContext.Provider value={null}>
                    <ChartTooltipAnchorWeb
                        isShown
                        onOriginChange={onOriginChange}
                    />
                </ChartTooltipPortalContext.Provider>,
            );

            // When BoundsObserver reports window coordinates at (300, 180)
            const observerProps = mockBoundsObserver.mock.calls.at(-1)?.at(0);
            expect(observerProps?.enabled).toBe(true);
            act(() => {
                observerProps?.onBoundsChange({x: 300, y: 180, width: 0, height: 0});
            });

            // Then the window coordinates pass through unchanged for root fixed positioning and viewport tracking
            expect(onOriginChange).toHaveBeenCalledWith(300, 180, 300, 180);
        });
    });
});
