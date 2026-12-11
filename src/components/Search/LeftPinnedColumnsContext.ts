/**
 * Which Spend columns are pinned left and whether they hold. Apart from the rest of the pinned columns' contexts, since the
 * column styles read it to narrow the pinned columns, and those contexts read the column styles in turn.
 */
import {NO_PINNED_COLUMNS} from '@libs/SearchPinnedColumnsUtils';

import {createContext, useContext} from 'react';

import type {SearchColumnType} from './types';

import {useIsListScrollingBothAxes} from './primitives/ListScrollAxesContext';

const PinnedColumnsContext = createContext<SearchColumnType[]>(NO_PINNED_COLUMNS.left);

function useLeftPinnedColumns(): SearchColumnType[] {
    return useContext(PinnedColumnsContext);
}

/** Pins stick to the nearest scroller, so they hold only in a two-axis list. */
function useShouldHoldPins(): boolean {
    const leftPinned = useLeftPinnedColumns();
    const isListScrollingBothAxes = useIsListScrollingBothAxes();
    return leftPinned.length > 0 && isListScrollingBothAxes;
}

export {PinnedColumnsContext, useLeftPinnedColumns, useShouldHoldPins};
