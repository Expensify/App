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
const WebTextWithTooltip = jest.requireActual<{default: typeof TextWithTooltip}>('../../../src/components/TextWithTooltip/index.web.tsx').default;

describe('TextWithTooltip (web)', () => {
    it('updates tooltip eligibility when text changes without a layout event', () => {
        // Given text with a fixed 200px available width, where each character takes 10px
        const shortText = 'Short';
        const longText = 'Long text that does not fit in the available width';
        let currentText = shortText;
        const renderTextWithTooltip = (text: string) => (
            <WebTextWithTooltip
                text={text}
                shouldShowTooltip
            />
        );
        const {rerender} = render(renderTextWithTooltip(shortText));
        Object.defineProperties(screen.getByText(shortText).parent?.instance, {
            scrollWidth: {get: () => currentText.length * 10},
            offsetWidth: {value: 200},
            scrollHeight: {value: 20},
            offsetHeight: {value: 20},
        });
        expect(screen.UNSAFE_getByType(Tooltip).props.shouldRender).toBe(false);

        // When the component receives long text without a layout event
        currentText = longText;
        rerender(renderTextWithTooltip(longText));

        // Then the full text becomes available through a tooltip
        expect(screen.UNSAFE_getByType(Tooltip).props.shouldRender).toBe(true);

        // When the text becomes short again without a layout event
        currentText = shortText;
        rerender(renderTextWithTooltip(shortText));

        // Then the tooltip is disabled because the text fits
        expect(screen.UNSAFE_getByType(Tooltip).props.shouldRender).toBe(false);

        // When the text becomes long again without a layout event
        currentText = longText;
        rerender(renderTextWithTooltip(longText));

        // Then the tooltip is enabled again
        expect(screen.UNSAFE_getByType(Tooltip).props.shouldRender).toBe(true);
    });

    it('disables tooltips explicitly and measures again when they are re-enabled', () => {
        // Given text that initially overflows its available width
        const text = 'Long text';
        let scrollWidth = 300;
        const renderTextWithTooltip = (shouldShowTooltip: boolean) => (
            <WebTextWithTooltip
                text={text}
                shouldShowTooltip={shouldShowTooltip}
            />
        );
        const {rerender} = render(renderTextWithTooltip(true));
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
        rerender(renderTextWithTooltip(false));

        // Then the previously eligible text no longer has a tooltip
        expect(screen.UNSAFE_getByType(Tooltip).props.shouldRender).toBe(false);

        // When the text fits by the time tooltips are enabled again
        scrollWidth = 100;
        rerender(renderTextWithTooltip(true));

        // Then the previous eligibility is not reused
        expect(screen.UNSAFE_getByType(Tooltip).props.shouldRender).toBe(false);
    });

    it('keeps measuring overflow when the available width changes', () => {
        // Given text that fits in its original available width
        const text = 'Text';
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

        // When the available width becomes narrower than the text
        offsetWidth = 50;
        fireEvent(screen.getByText(text), 'layout', {nativeEvent: {target: element}});

        // Then a tooltip is enabled
        expect(screen.UNSAFE_getByType(Tooltip).props.shouldRender).toBe(true);

        // When the available width grows to fit the text again
        offsetWidth = 200;
        fireEvent(screen.getByText(text), 'layout', {nativeEvent: {target: element}});

        // Then the tooltip is disabled
        expect(screen.UNSAFE_getByType(Tooltip).props.shouldRender).toBe(false);
    });

    it('reports hover only while the text is truncated, and always reports leaving', () => {
        // Given text that fits its available width, with a caller listening for tooltip hover
        const text = 'Text';
        let offsetWidth = 200;
        const onTooltipHoverChange = jest.fn();
        render(
            <WebTextWithTooltip
                text={text}
                shouldShowTooltip
                onTooltipHoverChange={onTooltipHoverChange}
            />,
        );
        const element: unknown = screen.getByText(text).parent?.instance;
        Object.defineProperties(element, {
            scrollWidth: {value: 100},
            offsetWidth: {get: () => offsetWidth},
            scrollHeight: {value: 20},
            offsetHeight: {value: 20},
        });

        // When the pointer enters the text
        fireEvent(screen.getByText(text), 'mouseEnter');

        // Then nothing is reported, because text that fits has no tooltip to open
        expect(onTooltipHoverChange).not.toHaveBeenCalled();

        // When the text is truncated and the pointer enters it, then leaves
        offsetWidth = 50;
        fireEvent(screen.getByText(text), 'layout', {nativeEvent: {target: element}});
        fireEvent(screen.getByText(text), 'mouseEnter');
        fireEvent(screen.getByText(text), 'mouseLeave');

        // Then the caller learns when the tooltip's hover starts and ends
        expect(onTooltipHoverChange.mock.calls).toEqual([[true], [false]]);
    });
});
