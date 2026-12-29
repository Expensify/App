import type {TableData, TableRow} from '@components/Table/types';

import useAndroidBackButtonHandler from '@hooks/useAndroidBackButtonHandler';
import usePrevious from '@hooks/usePrevious';
import useShiftRangeSelection from '@hooks/useShiftRangeSelection';

import {applyShiftRangeBatchToKeySet} from '@libs/shiftRangeSelection';

import {useEffect, useEffectEvent} from 'react';

import type {MiddlewareHookResult} from './types';

type UseSelectionProps<DataType extends TableData> = {
    data: DataType[];

    selectedKeys: ReadonlySet<string>;

    /** The list of actively applied filters */
    currentFilters: Record<string, unknown>;

    /** The search string currently applied to the table */
    activeSearchString: string;

    /** Callback that is fired when the selection of rows in the table changes */
    onRowSelectionChange?: (selectedRowKeys: ReadonlySet<string>) => void;

    /** Whether the mobile selection mode is currently on */
    isSelectionModeEnabled: boolean;

    /** Turns the mobile selection mode on or off */
    setSelectionModeEnabled: (isEnabled: boolean) => void;

    /** Whether the selection survives a change to the search string or the filters */
    shouldPreserveSelectionOnSearchAndFilter?: boolean;

    /** Whether selection is always on, so there is no selection mode for the user to leave */
    shouldAlwaysEnableSelection?: boolean;
};

type SelectionMethods = {
    /** Callback to either select or unselect all rows in the table */
    handleSelectAll: () => void;

    /** Callback to select multiple rows in the table, while holding shift and clicking on a row */
    handleMultipleRowSelection: (keyForList: string) => void;

    /** Callback to select a single row in the table */
    handleSingleRowSelection: (keyForList: string) => void;

    /** Clear all of the currently selected rows in the table */
    clearSelection: () => void;
};

type UseSelectionResult<DataType extends TableData> = MiddlewareHookResult<DataType, SelectionMethods, TableRow<DataType>> & {
    /** The number of rows that can be selected after the search and filters are applied */
    selectableCount: number;
};

type SelectionState<DataType extends TableData> = {
    /** The keys of the rows that can be selected, in table order */
    selectableKeys: ReadonlySet<string>;

    selectedKeys: ReadonlySet<string>;

    /** The data with each row's selected flag applied */
    rows: Array<TableRow<DataType>>;

    /** Where each row sits in `rows`, so a selection change can find the rows it touches. A shared key maps to its first row */
    indexByKey: Map<string, number>;

    /** Whether two rows share a key. A key then maps to several rows, so a selection change can't be applied to just one of them */
    hasDuplicateKeys: boolean;
};

// Cloning every row on each selection change is too slow for very large tables, so the last state is kept per data array.
// While the data is unchanged, only the rows whose selected flag flipped are replaced.
const selectionStateCache = new WeakMap<WeakKey, SelectionState<TableData>>();

function getSelectionState<DataType extends TableData>(data: DataType[], selectedKeys: ReadonlySet<string>): SelectionState<DataType> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the entry was stored for this exact data array, so its rows were built from the same item type
    const cachedState = selectionStateCache.get(data) as SelectionState<DataType> | undefined;
    if (cachedState?.selectedKeys === selectedKeys) {
        return cachedState;
    }

    if (!cachedState || cachedState.hasDuplicateKeys) {
        const selectableKeys = new Set<string>();
        const indexByKey = new Map<string, number>();
        let hasDuplicateKeys = false;
        const rows = data.map((item, index) => {
            if (indexByKey.has(item.keyForList)) {
                hasDuplicateKeys = true;
            } else {
                indexByKey.set(item.keyForList, index);
            }
            if (!item.disabled && !item.isSelectionDisabled) {
                selectableKeys.add(item.keyForList);
            }
            return {...item, selected: selectedKeys.has(item.keyForList)};
        });

        const state = {selectableKeys, selectedKeys, rows, indexByKey, hasDuplicateKeys};
        selectionStateCache.set(data, state);
        return state;
    }

    const rows = [...cachedState.rows];
    const updateRowSelection = (key: string) => {
        const index = cachedState.indexByKey.get(key);
        if (index !== undefined) {
            rows[index] = {...rows[index], selected: selectedKeys.has(key)};
        }
    };

    for (const key of selectedKeys) {
        if (!cachedState.selectedKeys.has(key)) {
            updateRowSelection(key);
        }
    }
    for (const key of cachedState.selectedKeys) {
        if (!selectedKeys.has(key)) {
            updateRowSelection(key);
        }
    }

    const state = {...cachedState, selectedKeys, rows};
    selectionStateCache.set(data, state);
    return state;
}

export default function useSelection<DataType extends TableData>({
    data,
    selectedKeys,
    currentFilters,
    activeSearchString,
    onRowSelectionChange,
    isSelectionModeEnabled,
    setSelectionModeEnabled,
    shouldPreserveSelectionOnSearchAndFilter,
    shouldAlwaysEnableSelection,
}: UseSelectionProps<DataType>): UseSelectionResult<DataType> {
    const {selectableKeys, rows: tableRowData, indexByKey} = getSelectionState(data, selectedKeys);

    const findRow = (keyForList: string) => {
        const index = indexByKey.get(keyForList);
        return index === undefined ? undefined : data.at(index);
    };

    const rangeApi = useShiftRangeSelection<DataType>({
        items: data,
        getItemKey: (item) => item.keyForList,
        keyIndex: indexByKey,
        isItemSelected: (item) => selectedKeys.has(item.keyForList),
        isDisabledItem: (item) => !!item.disabled || !!item.isSelectionDisabled,
        onApplyRange: (batch) => onRowSelectionChange?.(applyShiftRangeBatchToKeySet(batch, selectedKeys, (item) => item.keyForList)),
    });

    // The shift anchor deliberately survives clears — a vanished anchor re-resolves and stale deselects are no-ops, so the next shift+click still ranges from the last click.
    const clearSelection = () => {
        onRowSelectionChange?.(new Set());
    };

    // Disable selection mode when the Android hardware back button is pressed. A table that is always in selection mode
    // has none to leave, so the press has to fall through to navigation instead.
    const androidBackButtonDisableSelectionMode = () => {
        if (!isSelectionModeEnabled || shouldAlwaysEnableSelection) {
            return false;
        }

        clearSelection();
        setSelectionModeEnabled(false);
        return true;
    };

    useAndroidBackButtonHandler(androidBackButtonDisableSelectionMode);

    // When selection mode is turned off, clear the list of selected keys, so that re-enabling selection mode doesn't retain rows
    const wasSelectionModeEnabled = usePrevious(isSelectionModeEnabled);
    useEffect(() => {
        if (!wasSelectionModeEnabled || isSelectionModeEnabled) {
            return;
        }

        clearSelection();
    }, [isSelectionModeEnabled, selectedKeys.size, clearSelection, wasSelectionModeEnabled]);

    // An effect event, so the effect below reads the latest selection without re-running (and clearing) when the selection itself changes.
    const clearSelectionIfAny = useEffectEvent(() => {
        // Clearing an empty selection would render the table again on every keystroke.
        if (!selectedKeys.size) {
            return;
        }

        clearSelection();
    });

    // When the table filters or the search string change, clear the current selection
    useEffect(() => {
        if (shouldPreserveSelectionOnSearchAndFilter) {
            return;
        }

        clearSelectionIfAny();
    }, [currentFilters, activeSearchString, clearSelection, shouldPreserveSelectionOnSearchAndFilter]);

    // When the table unmounts, clear the selection through the owner's latest callback rather than the one the table mounted with
    const clearSelectionOnUnmount = useEffectEvent(clearSelection);
    useEffect(() => () => clearSelectionOnUnmount(), []);

    /**
     * When the select all checkbox is toggled, select or deselect all of the
     * rows in the table
     */
    const handleSelectAll = () => {
        // A partial selection is cleared too, so the header checkbox acts as a clear while it is indeterminate.
        if (selectedKeys.size > 0) {
            clearSelection();
            return;
        }

        onRowSelectionChange?.(selectableKeys);
        rangeApi.seedFullRange();
    };

    /**
     * When a single row is selected in the table, update the selection state to toggle the selection either
     * on or off
     */
    const handleSingleRowSelection = (keyForList: string) => {
        const item = findRow(keyForList);
        if (!item || item.disabled || item.isSelectionDisabled) {
            return;
        }

        rangeApi.notifyAnchor(item);

        const nextSelectedKeys = new Set(selectedKeys);
        if (!nextSelectedKeys.delete(keyForList)) {
            nextSelectedKeys.add(keyForList);
        }

        onRowSelectionChange?.(nextSelectedKeys);
    };

    // The hook rejects disabled targets itself.
    const handleMultipleRowSelection = (keyForList: string) => {
        const item = findRow(keyForList);
        if (!item) {
            return;
        }
        rangeApi.applyShiftClick(item, true);
    };

    const middleware = () => {
        return tableRowData;
    };

    return {
        middleware,
        selectableCount: selectableKeys.size,
        methods: {
            handleSelectAll,
            handleMultipleRowSelection,
            handleSingleRowSelection,
            clearSelection,
        },
    };
}

export type {SelectionMethods, UseSelectionProps, UseSelectionResult};
