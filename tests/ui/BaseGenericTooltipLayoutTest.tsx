import {fireEvent, render, screen} from '@testing-library/react-native';

import BaseGenericTooltip from '@components/Tooltip/BaseGenericTooltip/index.native';

import type {StyleProp, ViewStyle} from 'react-native';
import type * as Reanimated from 'react-native-reanimated';

import React from 'react';
import {PixelRatio, StyleSheet} from 'react-native';

import createSharedValueMock from '../utils/createSharedValueMock';

// The same mock as jest/setup.ts, except that a shared value keeps its value between renders. The library's mock makes a new
// one on every render, while on a device the tooltip relies on the stored width to skip a layout it has already seen.
jest.mock('react-native-reanimated', () => {
    const reanimatedMock = jest.requireActual<typeof Reanimated>('react-native-reanimated/mock');
    const {useState} = jest.requireActual<typeof React>('react');
    return {
        ...reanimatedMock,
        makeMutable: reanimatedMock.useSharedValue,
        createAnimatedPropAdapter: jest.fn,
        dispatchCommand: jest.fn(),
        useReducedMotion: jest.fn,
        useSharedValue: <Value,>(initialValue: Value) => useState(() => reanimatedMock.useSharedValue(initialValue))[0],
    };
});

// The portal moves the tooltip to the root of the app; render it in place so the test can reach it.
jest.mock('@gorhom/portal', () => ({
    Portal: ({children}: {children: React.ReactNode}) => children,
}));

const TEXT = 'Long-press to mark all as read.';
const HEIGHT = 44;
const WIDTH = 273;
const ONE_PIXEL = 1 / PixelRatio.get();

type TestElement = ReturnType<typeof screen.getByText>;

function renderTooltip() {
    render(
        <BaseGenericTooltip
            animation={createSharedValueMock(1)}
            windowWidth={600}
            xOffset={280}
            yOffset={100}
            targetWidth={40}
            targetHeight={20}
            maxWidth={552}
            text={TEXT}
        />,
    );
}

/** The view that the tooltip measures itself with: the closest one above the text that has an onLayout handler */
function getWrapper(): TestElement {
    // The text is rendered inside a second Text, so it matches twice; both lead to the same wrapper
    let element: TestElement | null = screen.getAllByText(TEXT).at(0) ?? null;
    while (element && !(element.props as {onLayout?: unknown}).onLayout) {
        element = element.parent;
    }
    if (!element) {
        throw new Error('The tooltip wrapper was not found');
    }
    return element;
}

function layoutWrapper(width: number) {
    fireEvent(getWrapper(), 'layout', {nativeEvent: {layout: {x: 0, y: 0, width, height: HEIGHT}}});
}

function isViewStyle(style: unknown): style is StyleProp<ViewStyle> {
    return typeof style === 'object';
}

function getWrapperLeft(): number {
    const style: unknown = getWrapper().props.style;
    if (!isViewStyle(style)) {
        throw new Error('The tooltip wrapper has no style');
    }
    return Number(StyleSheet.flatten(style)?.left);
}

describe('BaseGenericTooltip layout on native', () => {
    it('settles when the measured width keeps flipping by one pixel', () => {
        renderTooltip();
        layoutWrapper(WIDTH);
        const settledLeft = getWrapperLeft();

        // Rounding the left edge to the pixel grid can make the next layout report one pixel more, then one pixel less, and so on
        layoutWrapper(WIDTH + ONE_PIXEL);
        layoutWrapper(WIDTH);
        layoutWrapper(WIDTH + ONE_PIXEL);

        expect(getWrapperLeft()).toBe(settledLeft);
    });

    it('moves to a new width that changes by more than a pixel', () => {
        renderTooltip();
        layoutWrapper(WIDTH);
        const leftBefore = getWrapperLeft();

        // A centered tooltip that grows by 60 moves left by half of that
        layoutWrapper(WIDTH + 60);

        expect(getWrapperLeft()).toBeCloseTo(leftBefore - 30);
    });
});
