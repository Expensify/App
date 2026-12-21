/**
 * Tests for the web Tooltip wrapper, covering how it hands hover tracking down to Hoverable.
 */
import {act, fireEvent, render, screen} from '@testing-library/react-native';

import type TooltipProps from '@components/Tooltip/types';
import type {GenericTooltipState} from '@components/Tooltip/types';

import type {HTMLAttributes, ReactNode, Ref} from 'react';

import React from 'react';

jest.mock('@libs/DeviceCapabilities', () => ({
    hasHoverSupport: () => true,
}));

// The Hoverable module resolves to its native variant in Jest, which ignores hover, so use the web implementation.
jest.mock('@components/Hoverable', () => jest.requireActual<{default: unknown}>('@components/Hoverable/ActiveHoverable.web').default);

// The real bounds observer measures DOM nodes, which the test renderer does not have.
jest.mock('@react-ng/bounds-observer', () => ({
    BoundsObserver: ({children}: {children: ReactNode}) => children,
}));

// Replace the tooltip bubble with a marker that is rendered while the tooltip is visible.
jest.mock('@components/Tooltip/GenericTooltip', () => {
    const mockReact = jest.requireActual<typeof React>('react');
    return {
        __esModule: true,
        default: function MockGenericTooltip({children}: {children: (state: GenericTooltipState) => ReactNode}) {
            const [isVisible, setIsVisible] = mockReact.useState(false);
            return mockReact.createElement(
                mockReact.Fragment,
                null,
                isVisible ? mockReact.createElement('tooltip-bubble', {testID: 'tooltip-bubble'}) : null,
                children({isVisible, showTooltip: () => setIsVisible(true), hideTooltip: () => setIsVisible(false), updateTargetBounds: () => {}}),
            );
        },
    };
});

// Jest resolves the Tooltip folder to its native variant, which renders only the children, so load the web file directly.
const {default: Tooltip} = jest.requireActual<{default: React.ComponentType<TooltipProps>}>('../../src/components/Tooltip/BaseTooltip/index.web.tsx');

type HostTargetProps = HTMLAttributes<HTMLElement> & {
    testID: string;
    ref?: Ref<HTMLElement>;
};

/** Renders a host element, so the test renderer resolves refs to the node from createNodeMock instead of a component instance. */
function HostTarget({ref, ...props}: HostTargetProps) {
    return React.createElement('tooltip-target', {...props, ref});
}

describe('BaseTooltip', () => {
    it('hides the tooltip on a native mouseleave when shouldUseNativeHoverEvents is set, even if React misses the synthetic one', () => {
        // Given a tooltip that tracks native hover events. The test renderer has no DOM, so the target's host element is an
        // EventTarget the test can dispatch native events on.
        const hostElement = new EventTarget();
        render(
            <Tooltip
                text="Full saved search name"
                shouldUseNativeHoverEvents
            >
                <HostTarget testID="target" />
            </Tooltip>,
            {createNodeMock: () => hostElement},
        );

        // When the browser fires a native mouseenter on the target
        act(() => {
            hostElement.dispatchEvent(new Event('mouseenter'));
        });

        // Then the tooltip is shown
        expect(screen.getByTestId('tooltip-bubble')).toBeTruthy();

        // When the pointer leaves and only the native mouseleave fires, as when React misses the synthetic one
        act(() => {
            hostElement.dispatchEvent(new Event('mouseleave'));
        });

        // Then the tooltip is hidden, so it cannot stay on screen next to the tooltip of the next hovered target
        expect(screen.queryByTestId('tooltip-bubble')).toBeNull();
    });

    it('follows the synthetic hover events by default', () => {
        // Given a tooltip with the default hover tracking, which every other tooltip in the app relies on
        render(
            <Tooltip text="Full saved search name">
                <HostTarget testID="target" />
            </Tooltip>,
            {createNodeMock: () => new EventTarget()},
        );

        // When React delivers a synthetic mouseenter
        fireEvent(screen.getByTestId('target'), 'mouseEnter', {clientX: 0, clientY: 0});

        // Then the tooltip is shown
        expect(screen.getByTestId('tooltip-bubble')).toBeTruthy();

        // When React delivers a synthetic mouseleave
        fireEvent(screen.getByTestId('target'), 'mouseLeave', {});

        // Then the tooltip is hidden again
        expect(screen.queryByTestId('tooltip-bubble')).toBeNull();
    });
});
