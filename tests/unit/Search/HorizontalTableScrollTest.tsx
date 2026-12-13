import {render} from '@testing-library/react-native';

import HorizontalTableScroll from '@components/Search/primitives/HorizontalTableScroll';
import {useIsListScrollingBothAxes, useListScroller} from '@components/Search/primitives/ListScrollAxesContext';
import type {SearchColumnType} from '@components/Search/types';

import CONST from '@src/CONST';

import type {ViewStyle} from 'react-native';

import React from 'react';

// Jest resolves native files, where the list never scrolls both ways, so the web value is forced here.
jest.mock('@components/Search/primitives/supportsTwoAxisList', () => ({
    __esModule: true,
    default: true,
}));

// Both hooks write to the DOM scroller, which doesn't exist here.
jest.mock('@components/Search/hooks/useTableScrollOffset', () => () => {});
jest.mock('@components/Search/hooks/usePinnedScrollVariables', () => () => {});

const TABLE_MIN_WIDTH = 900;
jest.mock('@libs/SearchUIUtils', () => ({
    getTableMinWidth: () => TABLE_MIN_WIDTH,
}));

const COLUMNS: SearchColumnType[] = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.MERCHANT];

type ListState = {
    isListScrollingBothAxes: boolean;
    contentWidthStyle: ViewStyle | undefined;
};

/** Renders the scroller around a list stand-in and returns what that list reads from it. */
function renderScroller({availableWidth, isHeaderVisible}: {availableWidth: number; isHeaderVisible: boolean}): ListState {
    const onListRender = jest.fn<void, [ListState]>();

    function List() {
        const isListScrollingBothAxes = useIsListScrollingBothAxes();
        const listScroller = useListScroller();
        onListRender({isListScrollingBothAxes, contentWidthStyle: listScroller?.contentWidthStyle});
        return null;
    }

    render(
        <HorizontalTableScroll
            columns={COLUMNS}
            type={CONST.SEARCH.DATA_TYPES.EXPENSE}
            isHeaderVisible={isHeaderVisible}
            dataKey={undefined}
            availableWidth={availableWidth}
            shouldListScrollBothAxes
        >
            <List />
        </HorizontalTableScroll>,
    );

    const lastRender = onListRender.mock.lastCall;
    if (!lastRender) {
        throw new Error('The list never rendered');
    }
    return lastRender[0];
}

describe('HorizontalTableScroll', () => {
    it('lets the list scroll both ways while the table fits, without widening its content', () => {
        // Given a table that fits its space, in a view whose list can scroll both ways
        // When the table is rendered with its header
        const listState = renderScroller({availableWidth: TABLE_MIN_WIDTH + 100, isHeaderVisible: true});

        // Then the list scrolls both ways, because pinned columns only hold in such a list and a pin must show its border right away
        expect(listState.isListScrollingBothAxes).toBe(true);
        // And its content gets no width, so it fills the list and a table that fits never shows a sideways scrollbar
        expect(listState.contentWidthStyle).toBeUndefined();
    });

    it('lays a table that overflows out at its own width', () => {
        // Given a table wider than its space
        // When the table is rendered with its header
        const listState = renderScroller({availableWidth: TABLE_MIN_WIDTH - 100, isHeaderVisible: true});

        // Then the list scrolls both ways across content as wide as the table, so it can scroll to the table's end
        expect(listState.isListScrollingBothAxes).toBe(true);
        expect(listState.contentWidthStyle).toEqual({width: TABLE_MIN_WIDTH});
    });

    it('leaves the list scrolling one way when the rows show as cards', () => {
        // Given a narrow layout, which shows rows as cards with no table header and no columns to pin
        // When the table is rendered
        const listState = renderScroller({availableWidth: TABLE_MIN_WIDTH + 100, isHeaderVisible: false});

        // Then the list scrolls only up and down
        expect(listState.isListScrollingBothAxes).toBe(false);
        expect(listState.contentWidthStyle).toBeUndefined();
    });
});
