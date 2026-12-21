import {render, renderHook, screen} from '@testing-library/react-native';

import {PINNED_END_GROUP_DATA_SET, PINNED_GROUP_DATA_SET} from '@components/Search/pinnedCellStyles/pinnedScrollVariables';
import {PinnedColumnsContext, PinnedGroupBackgroundContext} from '@components/Search/PinnedColumnsContext';
import type PinnedGroupComponent from '@components/Search/PinnedGroup';
import {ListScrollAxesContext} from '@components/Search/primitives/ListScrollAxesContext';
import type {SearchColumnType} from '@components/Search/types';

import useTheme from '@hooks/useTheme';

import type {PinnedColumnSide} from '@libs/SearchPinnedColumnsUtils';

import variables from '@styles/variables';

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
    isSelected?: boolean;
};

/** Renders a group with one cell, in a list that scrolls both ways unless told otherwise. */
function renderGroup(leftPinned: SearchColumnType[], {isScrollingBothAxes = true, rightPinned = [], side, isSelected = false}: RenderGroupOptions = {}) {
    render(
        <ListScrollAxesContext.Provider value={isScrollingBothAxes}>
            <PinnedColumnsContext.Provider value={{left: leftPinned, right: rightPinned}}>
                <PinnedGroupBackgroundContext.Provider value={ROW_BACKGROUND}>
                    <PinnedGroup
                        edgeInset={EDGE_INSET}
                        side={side}
                        isSelected={isSelected}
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

/** Flattened style of the group's border, its only hidden View. */
function getBorderStyle(): unknown {
    const border = screen.UNSAFE_queryAllByType(View).find((view) => view.props['aria-hidden'] === true);
    return StyleSheet.flatten(border?.props.style);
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

    it('keeps its border visible on a selected row', () => {
        // Given a pinned column, whose default border has the same color as a selected row's background
        const theme = renderHook(() => useTheme()).result.current;

        // When the group renders on an unselected row, then on a selected one
        renderGroup(PINNED);
        const unselectedBorder = getBorderStyle();
        screen.unmount();
        renderGroup(PINNED, {isSelected: true});
        const selectedBorder = getBorderStyle();

        // Then only the selected row's border switches to the selected border color, so it doesn't blend into the background
        expect(unselectedBorder).toMatchObject({borderRightWidth: 1, borderColor: theme.border});
        expect(selectedBorder).toMatchObject({borderRightWidth: 1, borderColor: theme.borderSelected});
    });

    it('holds its border a full gap past the last pinned column', () => {
        // Given a pinned column whose content fills it, like a receipt thumbnail (#109361)
        renderGroup(PINNED);

        // When the group renders
        const group = queryGroup();

        // Then it pads the gap its basis reserves, so its border sits as far from the content as the checkbox does, and it keeps that room
        // instead of handing it back to the row, so the next column stays a gap away from the border too
        expect(StyleSheet.flatten(group?.props.style)).toMatchObject({paddingRight: variables.searchTableColumnGap});
        expect(StyleSheet.flatten(group?.props.style)).not.toHaveProperty('marginRight');
    });

    it("keeps the right group's border visible on a selected row", () => {
        // Given a right-pinned column, whose default border has the same color as a selected row's background
        const theme = renderHook(() => useTheme()).result.current;

        // When the right group renders on an unselected row, then on a selected one
        renderGroup([], {rightPinned: PINNED, side: CONST.SEARCH.PINNED_COLUMN_SIDE.RIGHT});
        const unselectedBorder = getBorderStyle();
        screen.unmount();
        renderGroup([], {rightPinned: PINNED, side: CONST.SEARCH.PINNED_COLUMN_SIDE.RIGHT, isSelected: true});
        const selectedBorder = getBorderStyle();

        // Then its left border, the one facing the scrolling columns, switches to the selected border color only on the selected row
        expect(unselectedBorder).toMatchObject({borderLeftWidth: 1, borderColor: theme.border});
        expect(selectedBorder).toMatchObject({borderLeftWidth: 1, borderColor: theme.borderSelected});
    });

    it("holds the right group's border a full gap before its first pinned column", () => {
        // Given a right-pinned column whose content fills it, like a receipt thumbnail
        renderGroup([], {rightPinned: PINNED, side: CONST.SEARCH.PINNED_COLUMN_SIDE.RIGHT});

        // When the right group renders
        const group = screen.UNSAFE_queryAllByProps({dataSet: PINNED_END_GROUP_DATA_SET}).at(0);

        // Then it pads the gap its basis reserves before the column, and keeps that room instead of handing it back to the row,
        // so the column before the border stays a gap away from it too
        expect(StyleSheet.flatten(group?.props.style)).toMatchObject({paddingLeft: variables.searchTableColumnGap});
        expect(StyleSheet.flatten(group?.props.style)).not.toHaveProperty('marginLeft');
    });
});
