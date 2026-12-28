/** The column menu's pin items: pin the column to the left or right edge, or unpin it from the edge it's pinned to. */
import ColumnHeaderMenu from '@components/Table/ColumnHeaderMenu';
import {useColumnResizeController} from '@components/Table/columnResize/ColumnResizeContext';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';

import type {PinnedColumns, PinnedColumnSide} from '@libs/SearchPinnedColumnsUtils';
import {getPinnedSide} from '@libs/SearchPinnedColumnsUtils';

import CONST from '@src/CONST';

import React from 'react';

import type {SearchColumnType} from './types';

import {PINNED_GROUP_TRAILING_INSET} from './pinnedCellStyles';
import {useLeftPinnedColumns} from './PinnedColumnsContext';
import {useIsListScrollingBothAxes} from './primitives/ListScrollAxesContext';
import {useSortableColumn} from './SortableColumnContext';

type SearchColumnPinItemsProps = {
    /** The query's pins, each edge in the order its columns were pinned. */
    pinnedColumns: PinnedColumns;

    /** Pins a column to an edge, or unpins it when no edge is given. */
    pinColumn: (column: SearchColumnType, side: PinnedColumnSide | undefined) => void;
};

/** A `SortableColumnMenu` child. A column pinned to an edge offers Unpin in place of pinning it there again. */
function SearchColumnPinItems({pinnedColumns, pinColumn}: SearchColumnPinItemsProps) {
    const {columnName} = useSortableColumn();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Pin']);

    const columnResize = useColumnResizeController();
    const isListScrollingBothAxes = useIsListScrollingBothAxes();
    const leftPinnedColumns = useLeftPinnedColumns();

    const pinnedSide = getPinnedSide(pinnedColumns, columnName);
    const isPinnedLeft = pinnedSide === CONST.SEARCH.PINNED_COLUMN_SIDE.LEFT;
    const isPinnedRight = pinnedSide === CONST.SEARCH.PINNED_COLUMN_SIDE.RIGHT;

    const pinColumnTo = (side: PinnedColumnSide | undefined) => {
        // A column pinned to the left or unpinned from it would move to the width it had at the last save.
        // The widths on screen are saved first, so it stays as wide as it is.
        if (isListScrollingBothAxes && (isPinnedLeft || side === CONST.SEARCH.PINNED_COLUMN_SIDE.LEFT)) {
            // The last left pin to go gives the row the pinned group's inset back.
            const isLastLeftPin = isPinnedLeft && leftPinnedColumns.length === 1;
            columnResize?.saveShownColumnWidths(isLastLeftPin ? PINNED_GROUP_TRAILING_INSET : 0);
        }

        pinColumn(columnName, side);
    };

    return (
        <>
            <ColumnHeaderMenu.Item
                text={translate(isPinnedLeft ? 'search.columnMenu.unpin' : 'search.columnMenu.pinLeft')}
                icon={icons.Pin}
                onSelect={() => pinColumnTo(isPinnedLeft ? undefined : CONST.SEARCH.PINNED_COLUMN_SIDE.LEFT)}
                sentryLabel={isPinnedLeft ? CONST.SENTRY_LABEL.SEARCH.COLUMN_MENU_ITEM.UNPIN : CONST.SENTRY_LABEL.SEARCH.COLUMN_MENU_ITEM.PIN_LEFT}
            />
            <ColumnHeaderMenu.Item
                text={translate(isPinnedRight ? 'search.columnMenu.unpin' : 'search.columnMenu.pinRight')}
                icon={icons.Pin}
                onSelect={() => pinColumnTo(isPinnedRight ? undefined : CONST.SEARCH.PINNED_COLUMN_SIDE.RIGHT)}
                sentryLabel={isPinnedRight ? CONST.SENTRY_LABEL.SEARCH.COLUMN_MENU_ITEM.UNPIN : CONST.SENTRY_LABEL.SEARCH.COLUMN_MENU_ITEM.PIN_RIGHT}
            />
            <ColumnHeaderMenu.Separator />
        </>
    );
}

export default SearchColumnPinItems;
