import {createContext, useContext} from 'react';

/** Config state of the menu item row */
type MenuItemConfig = {
    /** Whether the row is disabled */
    isDisabled: boolean;

    /** Whether the row responds to interactions */
    isInteractive: boolean;

    /** Keeps content and trailing spacing consistent with compact root rows, independently of compact popover styling */
    isCompact: boolean;

    /** Whether the row opts into browser selection of explicitly marked values */
    shouldAllowTextSelection: boolean;
};

/** Interaction state of the menu item row */
type MenuItemInteraction = {
    /** Whether the row is currently hovered */
    isHovered: boolean;

    /** Whether the row is currently pressed */
    isPressed: boolean;
};

const DEFAULT_CONFIG: MenuItemConfig = {
    isDisabled: false,
    isInteractive: false,
    isCompact: false,
    shouldAllowTextSelection: false,
};

const DEFAULT_INTERACTION: MenuItemInteraction = {
    isHovered: false,
    isPressed: false,
};

const MenuItemConfigContext = createContext<MenuItemConfig | undefined>(undefined);
const MenuItemInteractionContext = createContext<MenuItemInteraction | undefined>(undefined);
/** State of a `MenuItem.SharedBackground`, which paints the background behind its row and the content under it */
type MenuItemSharedBackgroundState = {
    /** Whether the pointer is anywhere over the block */
    isHovered: boolean;

    /** Receives the row's press, so the block paints the pressed background */
    reportPress: (isPressed: boolean) => void;
};

const DEFAULT_SHARED_BACKGROUND: MenuItemSharedBackgroundState = {
    isHovered: false,
    reportPress: () => {},
};

const MenuItemSharedBackgroundContext = createContext<MenuItemSharedBackgroundState | undefined>(undefined);

function warnMissingProvider() {
    if (!__DEV__) {
        return;
    }
    console.error('MenuItem sub-components must be rendered inside <MenuItem.Root>');
}

function useMenuItemConfig(): MenuItemConfig {
    const state = useContext(MenuItemConfigContext);
    if (!state) {
        warnMissingProvider();
        return DEFAULT_CONFIG;
    }
    return state;
}

function useMenuItemInteraction(): MenuItemInteraction {
    const state = useContext(MenuItemInteractionContext);
    if (!state) {
        warnMissingProvider();
        return DEFAULT_INTERACTION;
    }
    return state;
}

function useMenuItemSharedBackground(): MenuItemSharedBackgroundState {
    const state = useContext(MenuItemSharedBackgroundContext);
    if (!state) {
        if (__DEV__) {
            console.error('MenuItem.SharedBackgroundRoot must be rendered inside <MenuItem.SharedBackground>');
        }
        return DEFAULT_SHARED_BACKGROUND;
    }
    return state;
}

export {MenuItemConfigContext, MenuItemInteractionContext, MenuItemSharedBackgroundContext, useMenuItemConfig, useMenuItemInteraction, useMenuItemSharedBackground};
