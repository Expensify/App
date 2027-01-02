import {createContext, useContext} from 'react';

/** Config state of the menu item row */
type MenuItemConfig = {
    /** Whether the row is disabled */
    isDisabled: boolean;

    /** Whether the row responds to interactions */
    isInteractive: boolean;

    /** Keeps content and trailing spacing consistent with compact root rows, independently of compact popover styling */
    isCompact: boolean;

    /** Whether the row is the active one, e.g. the open tab, which its icon shows like a hover */
    isFocused: boolean;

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
    isFocused: false,
    shouldAllowTextSelection: false,
};

const DEFAULT_INTERACTION: MenuItemInteraction = {
    isHovered: false,
    isPressed: false,
};

/** State shared by a `MenuItem.Group` with the row inside it */
type MenuItemGroup = {
    /** Whether any part of the group is hovered, so the row highlights together with the content next to it */
    isHovered: boolean;

    /** Lets the row tell the group a press started or ended, so the group paints the pressed color across its content */
    setIsPressed: (isPressed: boolean) => void;
};

const MenuItemConfigContext = createContext<MenuItemConfig | undefined>(undefined);
const MenuItemInteractionContext = createContext<MenuItemInteraction | undefined>(undefined);

// Unlike the other contexts this one is optional: a row outside a group paints its own background
const MenuItemGroupContext = createContext<MenuItemGroup | undefined>(undefined);

// Whether the row sits on a card. The card is the color of a row hovered off a card, so a row on it hovers a shade darker
const MenuItemCardContext = createContext(false);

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

export {MenuItemCardContext, MenuItemConfigContext, MenuItemGroupContext, MenuItemInteractionContext, useMenuItemConfig, useMenuItemInteraction};
