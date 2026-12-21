import {fireEvent, render, screen} from '@testing-library/react-native';

import SpendStatGrid from '@pages/home/YourSpendSection/SpendStatGrid';

import React from 'react';
import {View} from 'react-native';

jest.mock('@hooks/useResponsiveLayout', () => ({
    __esModule: true,
    default: jest.fn(() => ({shouldUseNarrowLayout: false})),
}));

const CARD_IDS = ['c1', 'c2', 'c3'];

function renderThreeCards() {
    const cards = CARD_IDS.map((id) => (
        <View
            key={id}
            testID={id}
        />
    ));
    render(
        <View testID="grid-parent">
            <SpendStatGrid cards={cards} />
        </View>,
    );
    // The grid's outer view is the one that measures its width.
    const grid = screen
        .getByTestId('grid-parent')
        .findAll((node) => typeof node.type === 'string' && typeof node.props.onLayout === 'function')
        .at(0);
    if (!grid) {
        throw new Error('SpendStatGrid did not render');
    }
    return grid;
}

function getRowTexts() {
    const grid = screen
        .getByTestId('grid-parent')
        .findAll((node) => typeof node.type === 'string' && typeof node.props.onLayout === 'function')
        .at(0);
    const rows = grid?.children ?? [];
    return rows.map((row) => (typeof row === 'string' ? [] : CARD_IDS.filter((id) => row.findAll((node) => node.props.testID === id).length > 0)));
}

describe('SpendStatGrid', () => {
    it('keeps three cards in one row when the column is wide enough', () => {
        // Given three cards on a wide screen
        const grid = renderThreeCards();

        // When the grid measures a width that leaves each stat a comfortable column
        fireEvent(grid, 'layout', {nativeEvent: {layout: {width: 430, height: 100, x: 0, y: 0}}});

        // Then all three share a row, as the design lays them out
        expect(getRowTexts()).toEqual([['c1', 'c2', 'c3']]);
    });

    it('falls back to two per row when three columns would be too narrow for the amounts', () => {
        // Given three cards on a wide screen whose Home column is squeezed, e.g. by the expanded navigation
        const grid = renderThreeCards();

        // When the grid measures a width too small for three stats
        fireEvent(grid, 'layout', {nativeEvent: {layout: {width: 272, height: 100, x: 0, y: 0}}});

        // Then the third card moves to its own row so no amount runs into the next one
        expect(getRowTexts()).toEqual([['c1', 'c2'], ['c3']]);
    });

    it('stays hidden on a wide screen until it knows its width', () => {
        // Given three cards on a wide screen, where the row size depends on the measured width
        const grid = renderThreeCards();

        // When nothing has been measured yet, as on web before the first layout event
        // Then the grid is invisible, so it never paints three per row and then jumps to two
        expect(grid).toHaveStyle({opacity: 0});

        // When the width arrives
        fireEvent(grid, 'layout', {nativeEvent: {layout: {width: 272, height: 100, x: 0, y: 0}}});

        // Then the grid shows, already in its final layout
        expect(grid).not.toHaveStyle({opacity: 0});
    });
});
