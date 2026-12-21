import {fireEvent, render, screen} from '@testing-library/react-native';

import {SPEND_STAT_GRID_ROW_BREAK_TEST_ID} from '@pages/home/YourSpendSection/const';
import SpendStatGrid from '@pages/home/YourSpendSection/SpendStatGrid';

import React, {useEffect} from 'react';
import {View} from 'react-native';

jest.mock('@hooks/useResponsiveLayout', () => ({
    __esModule: true,
    default: jest.fn(() => ({shouldUseNarrowLayout: false})),
}));

const CARD_IDS = ['c1', 'c2', 'c3'];

const mountCounts = new Map<string, number>();

function CountedCard({id}: {id: string}) {
    useEffect(() => {
        mountCounts.set(id, (mountCounts.get(id) ?? 0) + 1);
    }, [id]);
    return <View testID={id} />;
}

function renderThreeCards() {
    const cards = CARD_IDS.map((id) => (
        <CountedCard
            key={id}
            id={id}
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
    const rows: string[][] = [[]];
    for (const cell of grid?.children ?? []) {
        if (typeof cell === 'string') {
            continue;
        }
        if (cell.props.testID === SPEND_STAT_GRID_ROW_BREAK_TEST_ID) {
            rows.push([]);
            continue;
        }
        rows.at(-1)?.push(...CARD_IDS.filter((id) => cell.findAll((node) => node.props.testID === id).length > 0));
    }
    return rows;
}

describe('SpendStatGrid', () => {
    beforeEach(() => {
        mountCounts.clear();
    });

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

    it('keeps every stat mounted when a resize regroups the rows', () => {
        // Given three cards laid out in one row
        const grid = renderThreeCards();
        fireEvent(grid, 'layout', {nativeEvent: {layout: {width: 430, height: 100, x: 0, y: 0}}});

        // When the column narrows so the third card moves to a row of its own
        fireEvent(grid, 'layout', {nativeEvent: {layout: {width: 272, height: 100, x: 0, y: 0}}});

        // Then no card remounts, so its card image does not blink while the window is resized
        expect(getRowTexts()).toEqual([['c1', 'c2'], ['c3']]);
        expect(Object.fromEntries(mountCounts)).toEqual({c1: 1, c2: 1, c3: 1});
    });
});
