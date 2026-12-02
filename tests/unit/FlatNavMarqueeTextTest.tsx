/**
 * Tests for the scrolling label of a flat navigation subnav row.
 */
import {fireEvent, render, screen} from '@testing-library/react-native';

import FlatNavMarqueeText from '@components/Navigation/FlatNavigationBar/FlatNavMarqueeText';

import React from 'react';

type HostElement = ReturnType<typeof screen.getByText>;

const LABEL = 'A saved search with a name too long for its row';
const mockLabelWidth = 200.4;
const ROW_WIDTH = 100;

// Jest has no canvas to measure text with, so give the label a fixed width that does not fit its row.
jest.mock('@libs/measureTextWidth', () => ({
    __esModule: true,
    default: () => mockLabelWidth,
}));

/** The nearest host element above the given one, skipping the components in between. */
function getHostParent(element: HostElement): HostElement {
    let parent = element.parent;
    while (parent && typeof parent.type !== 'string') {
        parent = parent.parent;
    }
    if (!parent) {
        throw new Error('The element has no host parent');
    }
    return parent;
}

function renderCutLabel(isActive: boolean) {
    const result = render(
        <FlatNavMarqueeText
            variant="text"
            text={LABEL}
            isActive={isActive}
        />,
    );
    fireEvent(screen.getByText(LABEL), 'layout', {nativeEvent: {layout: {width: ROW_WIDTH}}});
    return result;
}

describe('FlatNavMarqueeText', () => {
    it('keeps the same label element when the row becomes active, so the tooltip over it still gets its mouseleave', () => {
        // Given a label cut at rest. Its row is not hovered yet, so it does not scroll.
        const {rerender} = renderCutLabel(false);
        const labelAtRest = screen.getByText(LABEL);

        // When the pointer enters the row and the label starts scrolling
        rerender(
            <FlatNavMarqueeText
                variant="text"
                text={LABEL}
                isActive
            />,
        );

        // Then the element under the cursor is not replaced, as the browser drops the mouseleave of a replaced element and
        // its tooltip would stay on screen
        const scrollingLabel = screen.getByText(LABEL);
        expect(scrollingLabel).toBe(labelAtRest);

        // Then the label is as wide as its full text, so the whole name can scroll into view instead of being cut
        expect(getHostParent(scrollingLabel)).toHaveStyle({width: Math.ceil(mockLabelWidth)});
    });

    it('drops the full width when the row stops being active, so the label is cut with an ellipsis again', () => {
        // Given a label scrolling while its row is hovered
        const {rerender} = renderCutLabel(true);

        // When the pointer leaves the row
        rerender(
            <FlatNavMarqueeText
                variant="text"
                text={LABEL}
                isActive={false}
            />,
        );

        // Then the label fits its row again, as only a label limited to the row's width shows the ellipsis
        expect(getHostParent(screen.getByText(LABEL))).not.toHaveStyle({width: Math.ceil(mockLabelWidth)});
    });
});
