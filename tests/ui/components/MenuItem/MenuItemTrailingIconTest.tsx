import {render, renderHook, screen} from '@testing-library/react-native';

import Icon from '@components/Icon';
import MenuItem from '@components/MenuItem';
import {MenuItemConfigContext, MenuItemInteractionContext} from '@components/MenuItem/MenuItemContext';

import useTheme from '@hooks/useTheme';

import variables from '@styles/variables';

import React from 'react';

function MockIcon() {
    return null;
}

describe('MenuItem.TrailingIcon', () => {
    it.each([
        {name: 'idle', isHovered: false, isPressed: false, isComplete: false, isDisabled: false, isInteractive: true, color: 'icon'},
        {name: 'hovered', isHovered: true, isPressed: false, isComplete: false, isDisabled: false, isInteractive: true, color: 'iconHovered'},
        {name: 'pressed', isHovered: false, isPressed: true, isComplete: false, isDisabled: false, isInteractive: true, color: 'iconHovered'},
        {name: 'complete', isHovered: false, isPressed: false, isComplete: true, isDisabled: false, isInteractive: true, color: 'iconSuccessFill'},
        {name: 'complete and pressed', isHovered: true, isPressed: true, isComplete: true, isDisabled: false, isInteractive: true, color: 'iconSuccessFill'},
        {name: 'disabled', isHovered: true, isPressed: true, isComplete: true, isDisabled: true, isInteractive: true, color: 'icon'},
        {name: 'not interactive', isHovered: true, isPressed: true, isComplete: true, isDisabled: false, isInteractive: false, color: 'icon'},
    ] as const)('uses the row color when $name', ({isHovered, isPressed, isComplete, isDisabled, isInteractive, color}) => {
        // Given the trailing icon should follow row interaction only while enabled and interactive
        const {result} = renderHook(() => useTheme());

        // When a caller supplies its own glyph and completion state through the compound API
        render(
            <MenuItemConfigContext.Provider value={{isDisabled, isInteractive, isCompact: false, isFocused: false, shouldAllowTextSelection: false}}>
                <MenuItemInteractionContext.Provider value={{isHovered, isPressed}}>
                    <MenuItem.TrailingIcon
                        src={MockIcon}
                        isComplete={isComplete}
                    />
                </MenuItemInteractionContext.Provider>
            </MenuItemConfigContext.Provider>,
        );

        // Then the glyph keeps its trailing dimensions and the appropriate theme color
        expect(screen.UNSAFE_getByType(Icon).props).toEqual(
            expect.objectContaining({
                src: MockIcon,
                fill: result.current[color],
                width: variables.iconSizeNormal,
                height: variables.iconSizeNormal,
            }),
        );
    });
});
