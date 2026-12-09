import {render, renderHook, screen} from '@testing-library/react-native';

import {PINNED_GROUP_TRAILING_INSET} from '@components/Search/pinnedCellStyles';
import {PINNED_GROUP_DATA_SET} from '@components/Search/pinnedCellStyles/pinnedScrollVariables';
import {PinnedColumnsContext, PinnedGroupBackgroundContext} from '@components/Search/PinnedColumnsContext';
import type PinnedGroupComponent from '@components/Search/PinnedGroup';
import {ListScrollAxesContext} from '@components/Search/primitives/ListScrollAxesContext';
import type {SearchColumnType} from '@components/Search/types';

import useTheme from '@hooks/useTheme';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import React from 'react';
import {StyleSheet, View} from 'react-native';

// Jest resolves the native pass-through, so the web group is loaded by its file name.
const {default: PinnedGroup} = jest.requireActual<{default: typeof PinnedGroupComponent}>('@components/Search/PinnedGroup/index.tsx');

const PINNED: SearchColumnType[] = [CONST.SEARCH.TABLE_COLUMNS.MERCHANT];
const EDGE_INSET = 12;
const ROW_BACKGROUND = '#123456';

/** Renders a group with one cell, in a list that scrolls both ways unless told otherwise. */
function renderGroup(leftPinned: SearchColumnType[], {isScrollingBothAxes = true, isSelected = false} = {}) {
    render(
        <ListScrollAxesContext.Provider value={isScrollingBothAxes}>
            <PinnedColumnsContext.Provider value={leftPinned}>
                <PinnedGroupBackgroundContext.Provider value={ROW_BACKGROUND}>
                    <PinnedGroup
                        edgeInset={EDGE_INSET}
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

/** Flattened style of the group's right border, its only hidden View. */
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

    it('holds its border half a gap past the last pinned column without moving the next column', () => {
        // Given a pinned column whose content fills it, like a receipt thumbnail (#109361)
        renderGroup(PINNED);

        // When the group renders
        const group = queryGroup();

        // Then it pads the half gap its basis reserves, so its border clears the content, and its margin hands that room back to the row,
        // so the column after it stays where it is without pins
        expect(StyleSheet.flatten(group?.props.style)).toMatchObject({paddingRight: PINNED_GROUP_TRAILING_INSET, marginRight: -PINNED_GROUP_TRAILING_INSET});
        expect(PINNED_GROUP_TRAILING_INSET).toBe(variables.searchTableColumnGap / 2);
    });
});
