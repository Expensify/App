import {renderHook} from '@testing-library/react-native';

import type {SearchColumnSizing} from '@components/Search/hooks/useSearchColumnWidths';
import {PINNED_LINE_WIDTH_VARIABLE} from '@components/Search/pinnedCellStyles/pinnedScrollVariables';
import {PinnedColumnsProvider, usePinnedColumnSplit, usePinnedLineStyle} from '@components/Search/PinnedColumnsContext';
import {ListScrollAxesContext} from '@components/Search/primitives/ListScrollAxesContext';
import {SearchColumnWidthsProvider} from '@components/Search/SearchColumnWidthsContext';
import type {SearchColumnType} from '@components/Search/types';
import {getColumnWidthValue} from '@components/Table/columnResize/columnWidthExpressions';

import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import React from 'react';

const {MERCHANT, DESCRIPTION, DATE, TOTAL_AMOUNT} = CONST.SEARCH.TABLE_COLUMNS;

const ROW_PADDING = 12;
const GAP = variables.searchTableColumnGap;
const CHECKBOX = variables.tableCheckboxColumnWidth;

/** Columns are plain names here. */
const getColumnName = (column: SearchColumnType) => column;

/** Merchant grows into spare space; Description stays at content width. */
const SIZED_COLUMNS: Partial<Record<SearchColumnType, SearchColumnSizing>> = {
    [MERCHANT]: {width: 130, minWidth: 80, contentWidth: 400, shouldHug: false},
    [DESCRIPTION]: {width: undefined, minWidth: 60, contentWidth: 130, shouldHug: true},
};

type RenderOptions = {
    isScrollingBothAxes?: boolean;
    resizableColumnWidths?: Partial<Record<SearchColumnType, number>>;
};

/** Renders in a sized two-axis list (where pins hold) unless options say otherwise. */
function renderWithLeftPins<Result>(leftPinned: SearchColumnType[], callback: () => Result, {isScrollingBothAxes = true, resizableColumnWidths}: RenderOptions = {}) {
    const wrapper = ({children}: React.PropsWithChildren) => (
        <ListScrollAxesContext.Provider value={isScrollingBothAxes}>
            <SearchColumnWidthsProvider
                columnWidths={SIZED_COLUMNS}
                sizedColumns={new Set([MERCHANT, DESCRIPTION])}
                columnOptions={{}}
                resizableColumnWidths={resizableColumnWidths}
            >
                <PinnedColumnsProvider leftPinned={leftPinned}>{children}</PinnedColumnsProvider>
            </SearchColumnWidthsProvider>
        </ListScrollAxesContext.Provider>
    );
    return renderHook(callback, {wrapper}).result.current;
}

describe('pinned columns', () => {
    it('leaves every row flat outside a table that holds pins', () => {
        // Given a table outside the pinned columns provider (every non-Spend table)

        // When a row asks for its group and error line style
        const {split, lineStyle} = renderHook(() => ({split: usePinnedColumnSplit([MERCHANT, DATE], getColumnName, ROW_PADDING, true, {}), lineStyle: usePinnedLineStyle()})).result.current;

        // Then nothing is grouped, so it renders as before
        expect(split.pinnedColumns).toEqual([]);
        expect(split.otherColumns).toEqual([MERCHANT, DATE]);
        expect(lineStyle).toBeUndefined();
    });

    it('groups only the pinned columns that lead the row', () => {
        // Given Merchant and Description pinned left
        const pinned = [MERCHANT, DESCRIPTION];

        // When one row leads with the pins and another with an unpinned column
        const counts = renderWithLeftPins(pinned, () => ({
            pinsFirst: usePinnedColumnSplit([MERCHANT, DESCRIPTION, DATE], getColumnName, ROW_PADDING, true, {}),
            pinsLater: usePinnedColumnSplit([DATE, MERCHANT], getColumnName, ROW_PADDING, true, {}),
        }));

        // Then only leading pins are grouped; a non-leading pin stays in place
        expect(counts.pinsFirst.pinnedColumns).toEqual([MERCHANT, DESCRIPTION]);
        expect(counts.pinsFirst.otherColumns).toEqual([DATE]);
        expect(counts.pinsLater.pinnedColumns).toEqual([]);
    });

    it('does not hold pins where the list only scrolls vertically inside an outer horizontal ScrollView', () => {
        // Given Merchant pinned in a list that doesn't scroll sideways itself
        // When a row asks for its group and error line style
        const result = renderWithLeftPins([MERCHANT], () => ({split: usePinnedColumnSplit([MERCHANT, DATE], getColumnName, ROW_PADDING, true, {}), lineStyle: usePinnedLineStyle()}), {
            isScrollingBothAxes: false,
        });

        // Then nothing is grouped, as on native
        expect(result.split.pinnedColumns).toEqual([]);
        expect(result.lineStyle).toBeUndefined();
    });

    it("keeps a row's error line where it rests and ends it where the pinned group does", () => {
        // Given a pinned column (design cuts error lines at the group)
        // When a row asks for its error line style
        const {lineStyle, rowPadding} = renderWithLeftPins([DATE], () => ({lineStyle: usePinnedLineStyle(), rowPadding: useThemeStyles().ph3.paddingHorizontal}));

        // Then the line sticks after the padding and spans the group width minus padding, with the group's border on its right edge
        expect(lineStyle).toMatchObject({position: 'sticky', left: rowPadding, width: `calc(var(${PINNED_LINE_WIDTH_VARIABLE}) - ${rowPadding}px)`, borderRightWidth: 1});
    });

    it('sizes the group from its columns, so a growing pinned column keeps the width it has without the group', () => {
        // Given growing Merchant and fixed-width Description pinned
        // When a row with a checkbox sizes its group
        const flexStyle = renderWithLeftPins([MERCHANT, DESCRIPTION], () => usePinnedColumnSplit([MERCHANT, DESCRIPTION], getColumnName, ROW_PADDING, true, {}).pinnedGroupFlexStyle);

        // Then the basis is padding + checkbox + gaps + column bases, growing by Merchant's share, so columns get what they would alone
        const merchantBasis = SIZED_COLUMNS[MERCHANT]?.width ?? 0;
        const descriptionBasis = SIZED_COLUMNS[DESCRIPTION]?.contentWidth ?? 0;
        expect(flexStyle).toEqual({
            flexGrow: 1,
            flexShrink: 1,
            flexBasis: `calc(${ROW_PADDING}px + ${CHECKBOX}px + ${GAP}px + ${merchantBasis}px + ${GAP}px + ${descriptionBasis}px)`,
        });
    });

    it("counts a flex column's basis as zero before the table is sized, so pinning it doesn't change its width", () => {
        // Given Total, a column with both `flex: 1` and a width, pinned in a table whose columns aren't sized yet
        const wrapper = ({children}: React.PropsWithChildren) => (
            <ListScrollAxesContext.Provider value>
                <PinnedColumnsProvider leftPinned={[TOTAL_AMOUNT]}>{children}</PinnedColumnsProvider>
            </ListScrollAxesContext.Provider>
        );

        // When a row with a checkbox sizes its group
        const flexStyle = renderHook(() => usePinnedColumnSplit([TOTAL_AMOUNT], getColumnName, ROW_PADDING, true, {}).pinnedGroupFlexStyle, {wrapper}).result.current;

        // Then Total adds no basis, matching its cell, where `flex: 1` sets a zero basis and the browser ignores the width
        expect(flexStyle).toMatchObject({flexGrow: 1, flexBasis: `calc(${ROW_PADDING}px + ${CHECKBOX}px + ${GAP}px + 0px)`});
    });

    it('leaves the checkbox out of the basis of a row that has none', () => {
        // Given a pinned column in a row with a trailing radio, no checkbox
        // When the row sizes its group
        const flexStyle = renderWithLeftPins([MERCHANT], () => usePinnedColumnSplit([MERCHANT], getColumnName, ROW_PADDING, false, {}).pinnedGroupFlexStyle);

        // Then the basis is padding plus the column
        expect(flexStyle?.flexBasis).toBe(`calc(${ROW_PADDING}px + ${SIZED_COLUMNS[MERCHANT]?.width ?? 0}px)`);
    });

    it("follows the columns' width variables while they are resizable, so a drag resizes the group without a render", () => {
        // Given Merchant and Description pinned in a resizable table
        const resizableColumnWidths = {[MERCHANT]: 190, [DESCRIPTION]: 130};

        // When a row sizes its group
        const flexStyle = renderWithLeftPins([MERCHANT, DESCRIPTION], () => usePinnedColumnSplit([MERCHANT, DESCRIPTION], getColumnName, ROW_PADDING, true, {}).pinnedGroupFlexStyle, {
            resizableColumnWidths,
        });

        // Then the basis uses the columns' width variables and doesn't grow or shrink
        expect(flexStyle).toEqual({
            flexGrow: 0,
            flexShrink: 0,
            flexBasis: `calc(${ROW_PADDING}px + ${CHECKBOX}px + ${GAP}px + ${getColumnWidthValue(MERCHANT, 190)} + ${GAP}px + ${getColumnWidthValue(DESCRIPTION, 130)})`,
        });
    });

    it("sizes the group with the cells' width variants, so a wide Date column fits inside it", () => {
        // Given Date pinned in a table that doesn't size it, where only the row knows it shows years
        const pinned = [DATE];

        // When the row sizes its group with the options its Date cell uses
        const flexStyle = renderWithLeftPins(pinned, () => usePinnedColumnSplit([DATE], getColumnName, ROW_PADDING, false, {isDateColumnWide: true}).pinnedGroupFlexStyle);

        // Then the basis uses the wide Date width, so the cell doesn't spill over the next column
        expect(flexStyle?.flexBasis).toBe(`calc(${ROW_PADDING}px + ${variables.w102}px)`);
    });
});
