import type {ColorValue} from 'react-native';

import {createContext, useContext} from 'react';

type ListItemContextValue = {
    /** Whether the row is the list's focused row (keyboard index), regardless of whether the focus highlight is shown */
    isFocused: boolean;

    /**
     * Whether the row should render focus styling. True when the row is logically focused (keyboard index)
     * AND the highlight is allowed to show (initial highlight enabled or the user is keyboard-navigating),
     * so it can lag behind logical focus - see BaseSelectionList's isItemVisuallyFocused.
     */
    isFocusVisible: boolean;

    /** Whether text in the row should show a tooltip on overflow */
    shouldShowTooltip: boolean;

    /** Whether the row is disabled */
    isDisabled: boolean;

    /** Whether the row reacts to user interaction (item.isInteractive !== false) */
    isInteractive: boolean;

    /**
     * True when the row's pressable is not accessible as a single unit (accessible={false}), so the content
     * should group itself for screen readers and let separate right-side elements be focused independently.
     */
    shouldDisableAccessibleGrouping: boolean;
};

const ListItemContext = createContext<ListItemContextValue>({
    isFocused: false,
    isFocusVisible: false,
    shouldShowTooltip: false,
    isDisabled: false,
    isInteractive: true,
    shouldDisableAccessibleGrouping: false,
});

/**
 * Whether the row should render hover styling: the pointer is hovering the row's pressable (always false on
 * devices without hover support) and hover styling is not disabled for the row (shouldDisableHoverStyle).
 * Separate from ListItemContext for perf.
 */
const ListItemHoverContext = createContext<boolean>(false);

/**
 * The background the row's pressable shows in its current state, for parts that cover the row and must match it. Separate from
 * ListItemContext, since it changes on hover. `undefined` outside a row.
 */
const ListItemBackgroundContext = createContext<ColorValue | undefined>(undefined);

/**
 * Whether a single-select row takes the option role. A list row gets it from the same prop that decides whether the
 * list is a listbox. Rows rendered outside a list get `true`, so they are options unless their own prop opts out.
 */
const ListItemOptionRoleContext = createContext<boolean>(true);

function useListItemContext() {
    return useContext(ListItemContext);
}

function useListItemHovered() {
    return useContext(ListItemHoverContext);
}

function useListItemBackgroundColor() {
    return useContext(ListItemBackgroundContext);
}

function useListItemOptionRole() {
    return useContext(ListItemOptionRoleContext);
}

export {
    ListItemBackgroundContext,
    ListItemContext,
    ListItemHoverContext,
    ListItemOptionRoleContext,
    useListItemBackgroundColor,
    useListItemContext,
    useListItemHovered,
    useListItemOptionRole,
};
