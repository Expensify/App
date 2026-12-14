import {fireEvent, render, screen} from '@testing-library/react-native';

import type TextWithTooltip from '@components/TextWithTooltip';
import Tooltip from '@components/Tooltip';
import type {TooltipExtendedProps} from '@components/Tooltip/types';

import React from 'react';

jest.mock('@components/Tooltip', () => ({
    __esModule: true,
    default: ({children}: TooltipExtendedProps) => children,
}));

// Jest resolves the native component by default; only the web component measures overflow.
const WebTextWithTooltip = jest.requireActual<{default: typeof TextWithTooltip}>('../../../src/components/TextWithTooltip/index.tsx').default;

describe('TextWithTooltip (web)', () => {
    it('updates tooltip eligibility when a recycled cell changes text without a layout event', () => {
        // Given a cell with a fixed 200px width, where each character takes 10px
        const shortText = 'Taxi';
        const longText = 'A merchant name that does not fit in the cell';
        let currentText = shortText;
        const renderCell = (text: string) => (
            <WebTextWithTooltip
                text={text}
                shouldShowTooltip
            />
        );
        const {rerender} = render(renderCell(shortText));
        Object.defineProperties(screen.getByText(shortText).parent?.instance, {
            scrollWidth: {get: () => currentText.length * 10},
            offsetWidth: {value: 200},
            scrollHeight: {value: 20},
            offsetHeight: {value: 20},
        });
        expect(screen.UNSAFE_getByType(Tooltip).props.shouldRender).toBe(false);

        // When the same cell receives a long name without a layout event
        currentText = longText;
        rerender(renderCell(longText));

        // Then the full name becomes available through a tooltip
        expect(screen.UNSAFE_getByType(Tooltip).props.shouldRender).toBe(true);

        // When the cell is reused for a short name and then a long one again
        currentText = shortText;
        rerender(renderCell(shortText));
        expect(screen.UNSAFE_getByType(Tooltip).props.shouldRender).toBe(false);
        currentText = longText;
        rerender(renderCell(longText));

        // Then eligibility follows the current text in both directions
        expect(screen.UNSAFE_getByType(Tooltip).props.shouldRender).toBe(true);
    });

    it('disables tooltips explicitly and measures again when they are re-enabled', () => {
        // Given a cell whose text initially overflows its box
        const text = 'A long category name';
        let scrollWidth = 300;
        const renderCell = (shouldShowTooltip: boolean) => (
            <WebTextWithTooltip
                text={text}
                shouldShowTooltip={shouldShowTooltip}
            />
        );
        const {rerender} = render(renderCell(true));
        const element: unknown = screen.getByText(text).parent?.instance;
        Object.defineProperties(element, {
            scrollWidth: {get: () => scrollWidth},
            offsetWidth: {value: 200},
            scrollHeight: {value: 20},
            offsetHeight: {value: 20},
        });
        fireEvent(screen.getByText(text), 'layout', {nativeEvent: {target: element}});
        expect(screen.UNSAFE_getByType(Tooltip).props.shouldRender).toBe(true);

        // When tooltips are disabled without changing the text or layout
        rerender(renderCell(false));

        // Then a previously eligible cell no longer has a tooltip
        expect(screen.UNSAFE_getByType(Tooltip).props.shouldRender).toBe(false);

        // When the text fits by the time tooltips are enabled again
        scrollWidth = 100;
        rerender(renderCell(true));

        // Then the previous eligibility is not reused
        expect(screen.UNSAFE_getByType(Tooltip).props.shouldRender).toBe(false);
    });

    it('keeps measuring overflow when the cell is resized', () => {
        // Given text that fits in its original box
        const text = 'Merchant';
        let offsetWidth = 200;
        render(
            <WebTextWithTooltip
                text={text}
                shouldShowTooltip
            />,
        );
        const element: unknown = screen.getByText(text).parent?.instance;
        Object.defineProperties(element, {
            scrollWidth: {value: 100},
            offsetWidth: {get: () => offsetWidth},
            scrollHeight: {value: 20},
            offsetHeight: {value: 20},
        });
        expect(screen.UNSAFE_getByType(Tooltip).props.shouldRender).toBe(false);

        // When the column becomes narrower than the text
        offsetWidth = 50;
        fireEvent(screen.getByText(text), 'layout', {nativeEvent: {target: element}});

        // Then a tooltip is enabled
        expect(screen.UNSAFE_getByType(Tooltip).props.shouldRender).toBe(true);

        // When the column grows to fit the text again
        offsetWidth = 200;
        fireEvent(screen.getByText(text), 'layout', {nativeEvent: {target: element}});

        // Then the tooltip is disabled
        expect(screen.UNSAFE_getByType(Tooltip).props.shouldRender).toBe(false);
    });
});
