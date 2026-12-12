import {render, screen} from '@testing-library/react-native';

import {PINNED_END_GROUP_DATA_SET, PINNED_GROUP_DATA_SET} from '@components/Search/pinnedCellStyles/pinnedScrollVariables';
import {PinnedColumnsContext, PinnedGroupBackgroundContext} from '@components/Search/PinnedColumnsContext';
import type PinnedGroupComponent from '@components/Search/PinnedGroup';
import {ListScrollAxesContext} from '@components/Search/primitives/ListScrollAxesContext';
import type {SearchColumnType} from '@components/Search/types';

import type {PinnedColumnSide} from '@libs/SearchPinnedColumnsUtils';

import CONST from '@src/CONST';

import React from 'react';
import {StyleSheet, View} from 'react-native';

// Jest resolves the native pass-through, so the web group is loaded by its file name.
const {default: PinnedGroup} = jest.requireActual<{default: typeof PinnedGroupComponent}>('@components/Search/PinnedGroup/index.tsx');

const PINNED: SearchColumnType[] = [CONST.SEARCH.TABLE_COLUMNS.MERCHANT];
const EDGE_INSET = 12;
const ROW_BACKGROUND = '#123456';

type RenderGroupOptions = {
    isScrollingBothAxes?: boolean;
    rightPinned?: SearchColumnType[];
    side?: PinnedColumnSide;
};

/** Renders a group with one cell, in a list that scrolls both ways unless told otherwise. */
function renderGroup(leftPinned: SearchColumnType[], {isScrollingBothAxes = true, rightPinned = [], side}: RenderGroupOptions = {}) {
    render(
        <ListScrollAxesContext.Provider value={isScrollingBothAxes}>
            <PinnedColumnsContext.Provider value={{left: leftPinned, right: rightPinned}}>
                <PinnedGroupBackgroundContext.Provider value={ROW_BACKGROUND}>
                    <PinnedGroup
                        edgeInset={EDGE_INSET}
                        side={side}
                    >
                        <View testID="cell" />
                    </PinnedGroup>
                </PinnedGroupBackgroundContext.Provider>
            </PinnedColumnsContext.Provider>
        </ListScrollAxesContext.Provider>,
    );
}

function queryGroup() {
    return screen.UNSAFE_queryAllByProps({dataSet: PINNED_GROUP_DATA_SET}).at(0);
}

describe('PinnedGroup', () => {
    it('renders its cells as plain row cells while pins do not hold', () => {
        // Given a row with no pins, and one with pins in a list that only scrolls vertically
        renderGroup([]);
        const groupWithoutPins = queryGroup();
        screen.unmount();
        renderGroup(PINNED, {isScrollingBothAxes: false});

        // When the group renders
        const groupInVerticalList = queryGroup();

        // Then the cells stay in the row, with no group around them
        expect(groupWithoutPins).toBeUndefined();
        expect(groupInVerticalList).toBeUndefined();
        expect(screen.getByTestId('cell')).toBeTruthy();
    });

    it('wraps its cells in a group that covers the row padding with the row background while pins hold', () => {
        // Given a pinned column in a list that scrolls both ways
        renderGroup(PINNED);

        // When the group renders
        const group = queryGroup();

        // Then the cells sit in a group that reaches over the row padding and paints the row background
        expect(group).toBeDefined();
        expect(StyleSheet.flatten(group?.props.style)).toMatchObject({marginLeft: -EDGE_INSET, paddingLeft: EDGE_INSET, backgroundColor: ROW_BACKGROUND});
        expect(screen.getByTestId('cell')).toBeTruthy();
    });

    it('holds a right group to the right edge, covering the row padding there, only while right pins hold', () => {
        // Given a right group in a row with only left pins, and one in a row with a right pin
        renderGroup(PINNED, {side: CONST.SEARCH.PINNED_COLUMN_SIDE.RIGHT});
        const groupWithoutRightPins = screen.UNSAFE_queryAllByProps({dataSet: PINNED_END_GROUP_DATA_SET}).at(0);
        screen.unmount();
        renderGroup([], {rightPinned: PINNED, side: CONST.SEARCH.PINNED_COLUMN_SIDE.RIGHT});

        // When the group renders
        const group = screen.UNSAFE_queryAllByProps({dataSet: PINNED_END_GROUP_DATA_SET}).at(0);

        // Then only the right pin makes a group, which sticks to the right and reaches over the row's right padding with the row background
        expect(groupWithoutRightPins).toBeUndefined();
        expect(StyleSheet.flatten(group?.props.style)).toMatchObject({position: 'sticky', right: 0, marginRight: -EDGE_INSET, paddingRight: EDGE_INSET, backgroundColor: ROW_BACKGROUND});
        expect(queryGroup()).toBeUndefined();
    });
});
