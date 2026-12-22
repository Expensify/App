import type {TableData, TableRow} from '@components/Table/types';

import useAndroidBackButtonHandler from '@hooks/useAndroidBackButtonHandler';
import usePrevious from '@hooks/usePrevious';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useShiftRangeSelection from '@hooks/useShiftRangeSelection';

import {applyShiftRangeBatchToKeySet} from '@libs/shiftRangeSelection';

import {useIsFocused} from '@react-navigation/native';
import {useEffect, useEffectEvent} from 'react';

import type {MiddlewareHookResult} from './types';

type UseSelectionProps<DataType extends TableData> = {
    data: DataType[];

    /** The number of non-disabled items in the original (pre-search/filter) data */
    originalSelectableCount: number;

    selectedKeys: string[];

    /** The list of actively applied filters */
    currentFilters: Record<string, unknown>;

    /** The search string currently applied to the table */
    activeSearchString: string;

    /** Callback that is fired when the selection of rows in the table changes */
    onRowSelectionChange?: (selectedRowKeys: string[]) => void;

    /** Whether the selection mode should key off the real screen size instead of shouldUseNarrowLayout (for tables inside a narrow pane modal / RHP) */
    shouldEnableSelectionInNarrowPaneModal?: boolean;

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

    /** Selects every selectable row in the current view. Unlike `handleSelectAll`, it never clears the rows already selected */
    selectAllRows: () => void;

    /** Callback to select multiple rows in the table, while holding shift and clicking on a row */
    handleMultipleRowSelection: (keyForList: string) => void;

    /** Callback to select a single row in the table */
    handleSingleRowSelection: (keyForList: string) => void;

    /** Makes a row the start of the next range, without changing the selection. A row that can't be selected is ignored */
    setSelectionAnchor: (keyForList: string) => void;

    /** Clear all of the currently selected rows in the table */
    clearSelection: () => void;
};

type UseSelectionResult<DataType extends TableData> = MiddlewareHookResult<DataType, SelectionMethods, TableRow<DataType>>;

type SelectionState<DataType extends TableData> = {
    /** The keys of the rows that can be selected, in table order */
    selectableKeys: string[];

    selectedKeys: string[];
    selectedKeySet: Set<string>;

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

function getSelectionState<DataType extends TableData>(data: DataType[], selectedKeys: string[]): SelectionState<DataType> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the entry was stored for this exact data array, so its rows were built from the same item type
    const cachedState = selectionStateCache.get(data) as SelectionState<DataType> | undefined;
    if (cachedState?.selectedKeys === selectedKeys) {
        return cachedState;
    }

    const selectedKeySet = new Set(selectedKeys);

    if (!cachedState || cachedState.hasDuplicateKeys) {
        const selectableKeys: string[] = [];
        const indexByKey = new Map<string, number>();
        let hasDuplicateKeys = false;
        const rows = data.map((item, index) => {
            if (indexByKey.has(item.keyForList)) {
                hasDuplicateKeys = true;
            } else {
                indexByKey.set(item.keyForList, index);
            }
            if (!item.disabled && !item.isSelectionDisabled) {
                selectableKeys.push(item.keyForList);
            }
            return {...item, selected: selectedKeySet.has(item.keyForList)};
        });

        const state = {selectableKeys, selectedKeys, selectedKeySet, rows, indexByKey, hasDuplicateKeys};
        selectionStateCache.set(data, state);
        return state;
    }

    const rows = [...cachedState.rows];
    const updateRowSelection = (key: string) => {
        const index = cachedState.indexByKey.get(key);
        if (index !== undefined) {
            rows[index] = {...rows[index], selected: selectedKeySet.has(key)};
        }
    };

    for (const key of selectedKeySet) {
        if (!cachedState.selectedKeySet.has(key)) {
            updateRowSelection(key);
        }
    }
    for (const key of cachedState.selectedKeySet) {
        if (!selectedKeySet.has(key)) {
            updateRowSelection(key);
        }
    }

    const state = {...cachedState, selectedKeys, selectedKeySet, rows};
    selectionStateCache.set(data, state);
    return state;
}

export default function useSelection<DataType extends TableData>({
    data,
    originalSelectableCount,
    selectedKeys,
    currentFilters,
    activeSearchString,
    onRowSelectionChange,
    shouldEnableSelectionInNarrowPaneModal,
    isSelectionModeEnabled,
    setSelectionModeEnabled,
    shouldPreserveSelectionOnSearchAndFilter,
    shouldAlwaysEnableSelection,
}: UseSelectionProps<DataType>): UseSelectionResult<DataType> {
    // When a table opts into selection inside a narrow pane modal (RHP), the selection-mode auto-sync keys off the real
    // screen size (isSmallScreenWidth) so it behaves correctly there (shouldUseNarrowLayout is always true in an RHP).
    // Otherwise it keeps the original shouldUseNarrowLayout behavior, so central-pane tables are unaffected.
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {shouldUseNarrowLayout, isSmallScreenWidth} = useResponsiveLayout();
    const selectionUsesNarrowLayout = shouldEnableSelectionInNarrowPaneModal ? isSmallScreenWidth : shouldUseNarrowLayout;
    const isFocused = useIsFocused();

    const {selectableKeys, selectedKeySet, rows: tableRowData, indexByKey} = getSelectionState(data, selectedKeys);

    const findRow = (keyForList: string) => {
        const index = indexByKey.get(keyForList);
        return index === undefined ? undefined : data.at(index);
    };

    const rangeApi = useShiftRangeSelection<DataType>({
        items: data,
        getItemKey: (item) => item.keyForList,
        keyIndex: indexByKey,
        isItemSelected: (item) => selectedKeySet.has(item.keyForList),
        isDisabledItem: (item) => !!item.disabled || !!item.isSelectionDisabled,
        onApplyRange: (batch) => onRowSelectionChange?.(applyShiftRangeBatchToKeySet(batch, selectedKeys, (item) => item.keyForList)),
    });

    // The shift anchor deliberately survives clears — a vanished anchor re-resolves and stale deselects are no-ops, so the next shift+click still ranges from the last click.
    const clearSelection = () => {
        onRowSelectionChange?.([]);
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

    // Sync the selection mode with the screen size & selection state
    useEffect(() => {
        // Selection mode is app wide, so a table in a background tab would turn off the mode a focused screen just enabled.
        if (!isFocused) {
            return;
        }

        const isMobileMissingSelectionMode = selectionUsesNarrowLayout && !isSelectionModeEnabled && selectedKeys.length;
        const isDesktopWithoutSelectableKeys = isSelectionModeEnabled && !selectableKeys.length && !selectionUsesNarrowLayout;
        const isSelectionModeEnabledWithoutSelectableKeys = isSelectionModeEnabled && !selectableKeys.length && !originalSelectableCount;

        if (isMobileMissingSelectionMode) {
            setSelectionModeEnabled(true);
        } else if (isDesktopWithoutSelectableKeys || isSelectionModeEnabledWithoutSelectableKeys) {
            setSelectionModeEnabled(false);
        }
        // setSelectionModeEnabled is omitted from the dependencies below because a caller is free to pass an inline
        // callback, and re-running this effect on every render would fight the selection mode it just set.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isFocused, selectionUsesNarrowLayout, isSelectionModeEnabled, selectedKeys.length, originalSelectableCount, selectableKeys.length]);

    // When selection mode is turned off, clear the list of selected keys, so that re-enabling selection mode doesn't retain rows
    const wasSelectionModeEnabled = usePrevious(isSelectionModeEnabled);
    useEffect(() => {
        if (!wasSelectionModeEnabled || isSelectionModeEnabled) {
            return;
        }

        clearSelection();
    }, [isSelectionModeEnabled, selectedKeys.length, clearSelection, wasSelectionModeEnabled]);

    // An effect event, so the effect below reads the latest selection without re-running (and clearing) when the selection itself changes.
    const clearSelectionIfAny = useEffectEvent(() => {
        // Clearing an empty selection still hands the page a new empty array, which renders the whole table again on every keystroke.
        if (!selectedKeys.length) {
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
        if (selectedKeys.length > 0) {
            onRowSelectionChange?.([]);
            return;
        }

        onRowSelectionChange?.(selectableKeys);
        rangeApi.seedFullRange();
    };

    const selectAllRows = () => {
        const missingKeys = selectableKeys.filter((key) => !selectedKeySet.has(key));
        // An unchanged selection in a new array would still render the whole table again.
        if (missingKeys.length > 0) {
            onRowSelectionChange?.([...selectedKeys, ...missingKeys]);
        }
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

        if (selectedKeySet.has(keyForList)) {
            onRowSelectionChange?.(selectedKeys.filter((key) => key !== keyForList));
            return;
        }

        onRowSelectionChange?.([...selectedKeys, keyForList]);
    };

    const setSelectionAnchor = (keyForList: string) => {
        const item = findRow(keyForList);
        if (item) {
            rangeApi.notifyAnchor(item);
        }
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
        methods: {
            handleSelectAll,
            selectAllRows,
            handleMultipleRowSelection,
            handleSingleRowSelection,
            setSelectionAnchor,
            clearSelection,
        },
    };
}

export type {SelectionMethods, UseSelectionProps, UseSelectionResult};
