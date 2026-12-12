import {renderHook} from '@testing-library/react-native';

import type {SearchColumnSizing} from '@components/Search/hooks/useSearchColumnWidths';
import {getScaledPinnedColumnStyle} from '@components/Search/pinnedCellStyles';
import {PINNED_LINE_WIDTH_VARIABLE} from '@components/Search/pinnedCellStyles/pinnedScrollVariables';
import {PinnedColumnsContext, usePinnedColumnSplit, usePinnedLineStyle} from '@components/Search/PinnedColumnsContext';
import {ListScrollAxesContext} from '@components/Search/primitives/ListScrollAxesContext';
import {SearchColumnWidthsProvider, useSearchColumnStyles} from '@components/Search/SearchColumnWidthsContext';
import type {SearchColumnType} from '@components/Search/types';
import {getColumnWidthValue} from '@components/Table/columnResize/columnWidthExpressions';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import React from 'react';

const {MERCHANT, DESCRIPTION, DATE, TOTAL_AMOUNT} = CONST.SEARCH.TABLE_COLUMNS;

const ROW_PADDING = 12;
const GAP = variables.searchTableColumnGap;
const CHECKBOX = variables.tableCheckboxColumnWidth;

/** Columns are plain names here. */
const getColumnName = (column: SearchColumnType) => column;

/** A fixed column's width as a pinned column paints it, narrowed while the pinned columns don't fit. */
function getPinnedWidth(width: number | string) {
    return getScaledPinnedColumnStyle({width}).width;
}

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
                <PinnedColumnsContext.Provider value={leftPinned}>{children}</PinnedColumnsContext.Provider>
            </SearchColumnWidthsProvider>
        </ListScrollAxesContext.Provider>
    );
    return renderHook(callback, {wrapper}).result.current;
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

        // Then the line starts after the padding and ends at the group's border
        expect(lineStyle).toMatchObject({position: 'sticky', left: ROW_PADDING, width: `calc(var(${PINNED_LINE_WIDTH_VARIABLE}) - ${ROW_PADDING}px)`, borderRightWidth: 1});
    });

    it('sizes the group from its columns, so a growing pinned column keeps the width it has without the group', () => {
        // Given growing Merchant and fixed-width Description pinned
        // When a row with a checkbox sizes its group
        const flexStyle = renderWithLeftPins(
            [MERCHANT, DESCRIPTION],
            () => usePinnedColumnSplit({columns: [MERCHANT, DESCRIPTION], getColumnName, edgeInset: ROW_PADDING, hasCheckbox: true, columnStyleOptions: {}}).pinnedGroupFlexStyle,
        );

        // Then the basis adds up the padding, checkbox, gaps and columns, and the group grows like Merchant. Both columns
        // narrow with the other pinned columns, the growing one from its basis, so their parts of the basis narrow with their cells
        const merchantBasis = SIZED_COLUMNS[MERCHANT]?.width ?? 0;
        const descriptionBasis = SIZED_COLUMNS[DESCRIPTION]?.contentWidth ?? 0;
        expect(flexStyle).toEqual({
            flexGrow: 1,
            flexShrink: 1,
            flexBasis: `calc(${ROW_PADDING}px + ${CHECKBOX}px + ${GAP}px + ${getPinnedWidth(merchantBasis)} + ${GAP}px + ${getPinnedWidth(descriptionBasis)})`,
        });
    });

    it("counts a flex column's basis as zero before the table is sized, so pinning it doesn't change its width", () => {
        // Given Total pinned, with both `flex: 1` and a width, before the table is sized
        const wrapper = ({children}: React.PropsWithChildren) => (
            <ListScrollAxesContext.Provider value>
                <PinnedColumnsContext.Provider value={[TOTAL_AMOUNT]}>{children}</PinnedColumnsContext.Provider>
            </ListScrollAxesContext.Provider>
        );

        // When a row with a checkbox sizes its group
        const flexStyle = renderHook(
            () => usePinnedColumnSplit({columns: [TOTAL_AMOUNT], getColumnName, edgeInset: ROW_PADDING, hasCheckbox: true, columnStyleOptions: {}}).pinnedGroupFlexStyle,
            {wrapper},
        ).result.current;

        // Then Total adds nothing to the basis, like its own cell
        expect(flexStyle).toMatchObject({flexGrow: 1, flexBasis: `calc(${ROW_PADDING}px + ${CHECKBOX}px + ${GAP}px + 0px)`});
    });

    it('leaves the checkbox out of the basis of a row that has none', () => {
        // Given a pinned column in a row with a trailing radio, no checkbox
        // When the row sizes its group
        const flexStyle = renderWithLeftPins(
            [MERCHANT],
            () => usePinnedColumnSplit({columns: [MERCHANT], getColumnName, edgeInset: ROW_PADDING, hasCheckbox: false, columnStyleOptions: {}}).pinnedGroupFlexStyle,
        );

        // Then the basis is padding plus the column
        expect(flexStyle?.flexBasis).toBe(`calc(${ROW_PADDING}px + ${getPinnedWidth(SIZED_COLUMNS[MERCHANT]?.width ?? 0)})`);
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

        // Then the basis uses the columns' width variables, narrowed like their cells, and doesn't grow or shrink
        expect(flexStyle).toEqual({
            flexGrow: 0,
            flexShrink: 0,
            flexBasis: `calc(${ROW_PADDING}px + ${CHECKBOX}px + ${GAP}px + ${getPinnedWidth(getColumnWidthValue(MERCHANT, 190))} + ${GAP}px + ${getPinnedWidth(getColumnWidthValue(DESCRIPTION, 130))})`,
        });
    });

    it("narrows only the pinned columns' cells, so the columns after the group keep the widths they were given", () => {
        // Given Merchant pinned and Description not, in a resizable table
        const resizableColumnWidths = {[MERCHANT]: 190, [DESCRIPTION]: 130};

        // When the heading and rows read both columns' styles
        const columnStyles = renderWithLeftPins(
            [MERCHANT],
            () => {
                const getSearchColumnStyles = useSearchColumnStyles();
                return {merchant: getSearchColumnStyles(MERCHANT), description: getSearchColumnStyles(DESCRIPTION)};
            },
            {resizableColumnWidths},
        );

        // Then Merchant paints at its saved width times the pinned columns' factor, and Description at its saved width
        expect(columnStyles.merchant).toMatchObject({width: getPinnedWidth(getColumnWidthValue(MERCHANT, 190)), minWidth: getPinnedWidth(getColumnWidthValue(MERCHANT, 190))});
        expect(columnStyles.description).toMatchObject({width: getColumnWidthValue(DESCRIPTION, 130), minWidth: getColumnWidthValue(DESCRIPTION, 130)});
    });

    it("leaves a pinned column's width alone where pins don't hold, since nothing covers the table there", () => {
        // Given Merchant pinned in a list that doesn't scroll sideways itself
        const resizableColumnWidths = {[MERCHANT]: 190};

        // When a row reads Merchant's style
        const merchantStyle = renderWithLeftPins([MERCHANT], () => useSearchColumnStyles()(MERCHANT), {resizableColumnWidths, isScrollingBothAxes: false});

        // Then it paints at its saved width, as on native
        expect(merchantStyle).toMatchObject({width: getColumnWidthValue(MERCHANT, 190)});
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
        expect(flexStyle?.flexBasis).toBe(`calc(${ROW_PADDING}px + ${variables.w102}px)`);
    });
});
