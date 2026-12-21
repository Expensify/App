import {renderHook} from '@testing-library/react-native';

import type {SearchColumnSizing} from '@components/Search/hooks/useSearchColumnWidths';
import {PINNED_GROUP_TRAILING_INSET} from '@components/Search/pinnedCellStyles';
import {PINNED_END_LINE_WIDTH_VARIABLE, PINNED_LINE_WIDTH_VARIABLE} from '@components/Search/pinnedCellStyles/pinnedScrollVariables';
import {
    PinnedColumnsContext,
    PinnedGroupBackgroundContext,
    usePinnedColumnSplit,
    usePinnedEndLineStyle,
    usePinnedGroupTrailingInset,
    usePinnedLineStyle,
} from '@components/Search/PinnedColumnsContext';
import {ListScrollAxesContext} from '@components/Search/primitives/ListScrollAxesContext';
import {SearchColumnWidthsProvider} from '@components/Search/SearchColumnWidthsContext';
import type {SearchColumnType} from '@components/Search/types';
import {getColumnWidthValue} from '@components/Table/columnResize/columnWidthExpressions';

import useTheme from '@hooks/useTheme';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import React from 'react';

const {MERCHANT, DESCRIPTION, DATE, TOTAL_AMOUNT, ACTION} = CONST.SEARCH.TABLE_COLUMNS;

const ROW_PADDING = 12;
const GAP = variables.searchTableColumnGap;
const CHECKBOX = variables.tableCheckboxColumnWidth;
const TRAILING = PINNED_GROUP_TRAILING_INSET;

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
    rightPinned?: SearchColumnType[];
    rowBackground?: string;
};

/** Renders in a sized two-axis list (where pins hold) unless options say otherwise. */
function renderWithLeftPins<Result>(
    leftPinned: SearchColumnType[],
    callback: () => Result,
    {isScrollingBothAxes = true, resizableColumnWidths, rightPinned = [], rowBackground}: RenderOptions = {},
) {
    const wrapper = ({children}: React.PropsWithChildren) => (
        <ListScrollAxesContext.Provider value={isScrollingBothAxes}>
            <SearchColumnWidthsProvider
                columnWidths={SIZED_COLUMNS}
                sizedColumns={new Set([MERCHANT, DESCRIPTION])}
                columnOptions={{}}
                resizableColumnWidths={resizableColumnWidths}
            >
                <PinnedColumnsContext.Provider value={{left: leftPinned, right: rightPinned}}>
                    <PinnedGroupBackgroundContext.Provider value={rowBackground}>{children}</PinnedGroupBackgroundContext.Provider>
                </PinnedColumnsContext.Provider>
            </SearchColumnWidthsProvider>
        </ListScrollAxesContext.Provider>
    );
    return renderHook(callback, {wrapper}).result.current;
}

/** Renders with only right pins, in a sized two-axis list unless options say otherwise. */
function renderWithRightPins<Result>(rightPinned: SearchColumnType[], callback: () => Result, options: Omit<RenderOptions, 'rightPinned'> = {}) {
    return renderWithLeftPins([], callback, {...options, rightPinned});
}

describe('pinned columns', () => {
    it('leaves every row flat outside a table that holds pins', () => {
        // Given a table outside the pinned columns provider (every non-Spend table)

        // When a row asks for its group and error line style
        const {split, lineStyle} = renderHook(() => ({
            split: usePinnedColumnSplit({columns: [MERCHANT, DATE], getColumnName, edgeInset: ROW_PADDING, hasCheckbox: true, columnStyleOptions: {}}),
            lineStyle: usePinnedLineStyle(ROW_PADDING),
        })).result.current;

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
            pinsFirst: usePinnedColumnSplit({columns: [MERCHANT, DESCRIPTION, DATE], getColumnName, edgeInset: ROW_PADDING, hasCheckbox: true, columnStyleOptions: {}}),
            pinsLater: usePinnedColumnSplit({columns: [DATE, MERCHANT], getColumnName, edgeInset: ROW_PADDING, hasCheckbox: true, columnStyleOptions: {}}),
        }));

        // Then only leading pins are grouped; a non-leading pin stays in place
        expect(counts.pinsFirst.pinnedColumns).toEqual([MERCHANT, DESCRIPTION]);
        expect(counts.pinsFirst.otherColumns).toEqual([DATE]);
        expect(counts.pinsLater.pinnedColumns).toEqual([]);
    });

    it('does not hold pins where the list only scrolls vertically inside an outer horizontal ScrollView', () => {
        // Given Merchant pinned in a list that doesn't scroll sideways itself
        // When a row asks for its group and error line style
        const result = renderWithLeftPins(
            [MERCHANT],
            () => ({
                split: usePinnedColumnSplit({columns: [MERCHANT, DATE], getColumnName, edgeInset: ROW_PADDING, hasCheckbox: true, columnStyleOptions: {}}),
                lineStyle: usePinnedLineStyle(ROW_PADDING),
            }),
            {
                isScrollingBothAxes: false,
            },
        );

        // Then nothing is grouped, as on native
        expect(result.split.pinnedColumns).toEqual([]);
        expect(result.lineStyle).toBeUndefined();
    });

    it("keeps a row's error line where it rests and ends it where the pinned group does", () => {
        // Given a pinned column (design cuts error lines at the group)
        // When a row asks for its error line style
        const lineStyle = renderWithLeftPins([DATE], () => usePinnedLineStyle(ROW_PADDING));

        // Then the line starts after the padding and ends at the group's border, with the group's trailing gap before it
        expect(lineStyle).toMatchObject({
            position: 'sticky',
            left: ROW_PADDING,
            width: `calc(var(${PINNED_LINE_WIDTH_VARIABLE}) - ${ROW_PADDING}px)`,
            paddingRight: PINNED_GROUP_TRAILING_INSET,
            borderRightWidth: 1,
        });
    });

    it("keeps the error line's border visible on a selected row", () => {
        // Given a pinned column, whose default border has the selected row's background color
        // When an unselected and a selected row ask for their error line style
        const {unselected, selected, theme} = renderWithLeftPins([DATE], () => ({
            unselected: usePinnedLineStyle(ROW_PADDING, false),
            selected: usePinnedLineStyle(ROW_PADDING, true),
            theme: useTheme(),
        }));

        // Then only the selected row's border switches to the selected border color, like the group's, so it doesn't blend into the background
        expect(unselected?.borderColor).toBe(theme.border);
        expect(selected?.borderColor).toBe(theme.borderSelected);
    });

    it('sizes the group from its columns, so a growing pinned column keeps the width it has without the group', () => {
        // Given growing Merchant and fixed-width Description pinned
        // When a row with a checkbox sizes its group
        const flexStyle = renderWithLeftPins(
            [MERCHANT, DESCRIPTION],
            () => usePinnedColumnSplit({columns: [MERCHANT, DESCRIPTION], getColumnName, edgeInset: ROW_PADDING, hasCheckbox: true, columnStyleOptions: {}}).pinnedGroupFlexStyle,
        );

        // Then the basis adds up the padding, checkbox, gaps, columns and the gap the group keeps after them, and the group grows like Merchant
        const merchantBasis = SIZED_COLUMNS[MERCHANT]?.width ?? 0;
        const descriptionBasis = SIZED_COLUMNS[DESCRIPTION]?.contentWidth ?? 0;
        expect(flexStyle).toEqual({
            flexGrow: 1,
            flexShrink: 1,
            flexBasis: `calc(${ROW_PADDING}px + ${CHECKBOX}px + ${GAP}px + ${merchantBasis}px + ${GAP}px + ${descriptionBasis}px + ${TRAILING}px)`,
        });
    });

    it("counts a flex column's basis as zero before the table is sized, so pinning it doesn't change its width", () => {
        // Given Total pinned, with both `flex: 1` and a width, before the table is sized
        const wrapper = ({children}: React.PropsWithChildren) => (
            <ListScrollAxesContext.Provider value>
                <PinnedColumnsContext.Provider value={{left: [TOTAL_AMOUNT], right: []}}>{children}</PinnedColumnsContext.Provider>
            </ListScrollAxesContext.Provider>
        );

        // When a row with a checkbox sizes its group
        const flexStyle = renderHook(
            () => usePinnedColumnSplit({columns: [TOTAL_AMOUNT], getColumnName, edgeInset: ROW_PADDING, hasCheckbox: true, columnStyleOptions: {}}).pinnedGroupFlexStyle,
            {wrapper},
        ).result.current;

        // Then Total adds nothing to the basis, like its own cell
        expect(flexStyle).toMatchObject({flexGrow: 1, flexBasis: `calc(${ROW_PADDING}px + ${CHECKBOX}px + ${GAP}px + 0px + ${TRAILING}px)`});
    });

    it('leaves the checkbox out of the basis of a row that has none', () => {
        // Given a pinned column in a row with a trailing radio, no checkbox
        // When the row sizes its group
        const flexStyle = renderWithLeftPins(
            [MERCHANT],
            () => usePinnedColumnSplit({columns: [MERCHANT], getColumnName, edgeInset: ROW_PADDING, hasCheckbox: false, columnStyleOptions: {}}).pinnedGroupFlexStyle,
        );

        // Then the basis is padding plus the column and the gap the group keeps after it
        expect(flexStyle?.flexBasis).toBe(`calc(${ROW_PADDING}px + ${SIZED_COLUMNS[MERCHANT]?.width ?? 0}px + ${TRAILING}px)`);
    });

    it("follows the columns' width variables while they are resizable, so a drag resizes the group without a render", () => {
        // Given Merchant and Description pinned in a resizable table
        const resizableColumnWidths = {[MERCHANT]: 190, [DESCRIPTION]: 130};

        // When a row sizes its group
        const flexStyle = renderWithLeftPins(
            [MERCHANT, DESCRIPTION],
            () => usePinnedColumnSplit({columns: [MERCHANT, DESCRIPTION], getColumnName, edgeInset: ROW_PADDING, hasCheckbox: true, columnStyleOptions: {}}).pinnedGroupFlexStyle,
            {
                resizableColumnWidths,
            },
        );

        // Then the basis uses the columns' width variables and doesn't grow or shrink
        expect(flexStyle).toEqual({
            flexGrow: 0,
            flexShrink: 0,
            flexBasis: `calc(${ROW_PADDING}px + ${CHECKBOX}px + ${GAP}px + ${getColumnWidthValue(MERCHANT, 190)} + ${GAP}px + ${getColumnWidthValue(DESCRIPTION, 130)} + ${TRAILING}px)`,
        });
    });

    it("sizes the group with the cells' width variants, so a wide Date column fits inside it", () => {
        // Given Date pinned, where only the row knows it shows years
        const pinned = [DATE];

        // When the row sizes its group with the options its Date cell uses
        const flexStyle = renderWithLeftPins(
            pinned,
            () => usePinnedColumnSplit({columns: [DATE], getColumnName, edgeInset: ROW_PADDING, hasCheckbox: false, columnStyleOptions: {isDateColumnWide: true}}).pinnedGroupFlexStyle,
        );

        // Then the basis uses the wide Date width
        expect(flexStyle?.flexBasis).toBe(`calc(${ROW_PADDING}px + ${variables.w102}px + ${TRAILING}px)`);
    });

    it('asks the table for the room the pinned group keeps after its last column only while pins hold', () => {
        // Given Merchant pinned left, read from above the list, where whether it scrolls both ways is passed in instead of read from context

        // When the table asks how much room the group adds, for a list that scrolls both ways, one that doesn't, and with no pins
        const inBothAxes = renderWithLeftPins([MERCHANT], () => usePinnedGroupTrailingInset(true));
        const inOneAxis = renderWithLeftPins([MERCHANT], () => usePinnedGroupTrailingInset(false));
        const withoutPins = renderWithLeftPins([], () => usePinnedGroupTrailingInset(true));

        // Then only the list where pins hold gets the group's trailing gap, so the columns of every other table keep their room
        expect(inBothAxes).toBe(TRAILING);
        expect(inOneAxis).toBe(0);
        expect(withoutPins).toBe(0);
    });

    it('asks the table for the room of every pinned group that holds', () => {
        // Given Description pinned right, alone and together with Merchant pinned left, read from above the list
        // When the table asks how much room the groups add, in a list that scrolls both ways and in one that doesn't
        const rightOnly = renderWithRightPins([DESCRIPTION], () => usePinnedGroupTrailingInset(true));
        const bothGroups = renderWithLeftPins([MERCHANT], () => usePinnedGroupTrailingInset(true), {rightPinned: [DESCRIPTION]});
        const rightInOneAxis = renderWithRightPins([DESCRIPTION], () => usePinnedGroupTrailingInset(false));

        // Then the right group's gap before its first column is counted like the left group's, so two held groups don't push the last column out of the row
        expect(rightOnly).toBe(TRAILING);
        expect(bothGroups).toBe(2 * TRAILING);
        expect(rightInOneAxis).toBe(0);
    });

    it('groups the right-pinned columns that end the row, with the Action column after them', () => {
        // Given Merchant and Description pinned right
        const pinned = [MERCHANT, DESCRIPTION];

        // When one row ends with the pins and the Action column, and another has an unpinned column after them
        const splits = renderWithRightPins(pinned, () => ({
            pinsLast: usePinnedColumnSplit({columns: [DATE, MERCHANT, DESCRIPTION, ACTION], getColumnName, edgeInset: ROW_PADDING, hasCheckbox: true, columnStyleOptions: {}}),
            pinsEarlier: usePinnedColumnSplit({columns: [MERCHANT, DESCRIPTION, DATE, ACTION], getColumnName, edgeInset: ROW_PADDING, hasCheckbox: true, columnStyleOptions: {}}),
        }));

        // Then the trailing pins and Action form the right group, so Action stays at the row's end; pins that don't end the row stay in place
        expect(splits.pinsLast.rightPinnedColumns).toEqual([MERCHANT, DESCRIPTION, ACTION]);
        expect(splits.pinsLast.otherColumns).toEqual([DATE]);
        expect(splits.pinsLast.pinnedColumns).toEqual([]);
        expect(splits.pinsEarlier.rightPinnedColumns).toEqual([]);
        expect(splits.pinsEarlier.otherColumns).toEqual([MERCHANT, DESCRIPTION, DATE, ACTION]);
    });

    it('keeps the Action column in place when no right-pinned column comes before it', () => {
        // Given Merchant pinned right in a row where it isn't next to the Action column
        // When the row splits its columns
        const split = renderWithRightPins([MERCHANT], () =>
            usePinnedColumnSplit({columns: [MERCHANT, DATE, ACTION], getColumnName, edgeInset: ROW_PADDING, hasCheckbox: true, columnStyleOptions: {}}),
        );

        // Then there's no right group, so Action isn't held on its own
        expect(split.rightPinnedColumns).toEqual([]);
        expect(split.rightPinnedGroupFlexStyle).toBeUndefined();
        expect(split.otherColumns).toEqual([MERCHANT, DATE, ACTION]);
    });

    it('holds both groups at once, with the unpinned columns between them', () => {
        // Given Date pinned left and Merchant pinned right
        // When a row splits its columns
        const split = renderWithLeftPins(
            [DATE],
            () => usePinnedColumnSplit({columns: [DATE, DESCRIPTION, MERCHANT, ACTION], getColumnName, edgeInset: ROW_PADDING, hasCheckbox: true, columnStyleOptions: {}}),
            {rightPinned: [MERCHANT]},
        );

        // Then each edge gets its own group and Description scrolls between them
        expect(split.pinnedColumns).toEqual([DATE]);
        expect(split.otherColumns).toEqual([DESCRIPTION]);
        expect(split.rightPinnedColumns).toEqual([MERCHANT, ACTION]);
    });

    it('does not hold right pins where the list only scrolls vertically', () => {
        // Given Merchant pinned right in a list that doesn't scroll sideways itself
        // When a row asks for its split and error line end
        const result = renderWithRightPins(
            [MERCHANT],
            () => ({
                split: usePinnedColumnSplit({columns: [DATE, MERCHANT], getColumnName, edgeInset: ROW_PADDING, hasCheckbox: true, columnStyleOptions: {}}),
                endLineStyle: usePinnedEndLineStyle(ROW_PADDING),
            }),
            {isScrollingBothAxes: false},
        );

        // Then nothing is grouped, as on native
        expect(result.split.rightPinnedColumns).toEqual([]);
        expect(result.endLineStyle).toBeUndefined();
    });

    it("sizes the right group from its columns, the trailing arrow and the row padding it covers, so it matches the header's", () => {
        // Given Merchant pinned right before Description, which ends the row here
        // When a row sizes its right group
        const flexStyle = renderWithRightPins(
            [MERCHANT, DESCRIPTION],
            () => usePinnedColumnSplit({columns: [DATE, MERCHANT, DESCRIPTION], getColumnName, edgeInset: ROW_PADDING, hasCheckbox: true, columnStyleOptions: {}}).rightPinnedGroupFlexStyle,
        );

        // Then the basis adds up the gap the group keeps before its columns, the columns and gaps, then the arrow and the padding after it, and the group grows like Merchant
        const merchantBasis = SIZED_COLUMNS[MERCHANT]?.width ?? 0;
        const descriptionBasis = SIZED_COLUMNS[DESCRIPTION]?.contentWidth ?? 0;
        expect(flexStyle).toEqual({
            flexGrow: 1,
            flexShrink: 1,
            flexBasis: `calc(${TRAILING}px + ${merchantBasis}px + ${GAP}px + ${descriptionBasis}px + ${GAP}px + ${variables.iconSizeNormal}px + ${ROW_PADDING}px)`,
        });
    });

    it("ends a row's error line with the right group's background and edge while right pins hold", () => {
        // Given Merchant pinned right in a row with a hover background
        // When the row asks for its error line end
        const endLineStyle = renderWithRightPins([MERCHANT], () => usePinnedEndLineStyle(ROW_PADDING), {rowBackground: '#123456'});

        // Then the end sticks to the right edge, as wide as the group and covering the row padding, painted like the group
        expect(endLineStyle).toMatchObject({
            position: 'sticky',
            right: 0,
            marginLeft: 'auto',
            marginRight: -ROW_PADDING,
            width: `var(${PINNED_END_LINE_WIDTH_VARIABLE})`,
            borderLeftWidth: 1,
            backgroundColor: '#123456',
        });
    });

    it("keeps the border of the error line's end visible on a selected row", () => {
        // Given a right-pinned column, whose default border has the selected row's background color
        // When an unselected and a selected row ask for their error line end
        const {unselected, selected, theme} = renderWithRightPins([MERCHANT], () => ({
            unselected: usePinnedEndLineStyle(ROW_PADDING, false),
            selected: usePinnedEndLineStyle(ROW_PADDING, true),
            theme: useTheme(),
        }));

        // Then only the selected row's border switches to the selected border color, like the right group's, so it doesn't blend into the background
        expect(unselected?.borderColor).toBe(theme.border);
        expect(selected?.borderColor).toBe(theme.borderSelected);
    });
});
