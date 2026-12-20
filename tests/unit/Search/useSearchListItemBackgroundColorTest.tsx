import {renderHook} from '@testing-library/react-native';

import useSearchListItemBackgroundColor from '@components/Search/hooks/useSearchListItemBackgroundColor';
import {ListItemContext, ListItemHoverContext} from '@components/SelectionList/ListItemContext';

// The expected colors come straight from the default theme, which is what useStyleUtils resolves to outside a ThemeProvider.
// eslint-disable-next-line no-restricted-imports
import {defaultTheme} from '@styles/theme';

import React from 'react';

type RowState = {
    isSelected?: boolean;
    isDisabled?: boolean;
    isHovered?: boolean;
    isFocusVisible?: boolean;
    isInteractive?: boolean;
};

function renderBackgroundColor({isSelected = false, isDisabled = false, isHovered = false, isFocusVisible = false, isInteractive = true}: RowState) {
    const contextValue = {isFocused: isFocusVisible, isFocusVisible, shouldShowTooltip: false, isDisabled, isInteractive, shouldDisableAccessibleGrouping: false};
    const {result} = renderHook(() => useSearchListItemBackgroundColor(isSelected, isDisabled), {
        wrapper: ({children}) => (
            <ListItemContext.Provider value={contextValue}>
                <ListItemHoverContext.Provider value={isHovered}>{children}</ListItemHoverContext.Provider>
            </ListItemContext.Provider>
        ),
    });
    return result.current;
}

describe('useSearchListItemBackgroundColor', () => {
    it('returns the resting row color for a row in no state', () => {
        // Given a row that is not selected, hovered or focused
        // When its background color is read
        // Then it is the table row color, so a covering part is opaque and not transparent
        expect(renderBackgroundColor({})).toBe(defaultTheme.highlightBG);
    });

    it('returns the hover color for a hovered interactive row', () => {
        // Given an interactive row under the pointer
        // When its background color is read
        // Then it matches the hover background ListItemPressable paints
        expect(renderBackgroundColor({isHovered: true})).toBe(defaultTheme.hoverComponentBG);
    });

    it('returns the hover color for an unselected row with keyboard focus', () => {
        // Given an unselected row the keyboard focused, with the pointer elsewhere
        // When its background color is read
        // Then it is the hover color, as ListItemPressable shows it
        expect(renderBackgroundColor({isFocusVisible: true})).toBe(defaultTheme.hoverComponentBG);
    });

    it('keeps the resting color for a hovered row that is not interactive', () => {
        // Given a row under the pointer that ListItemPressable paints no hover background for
        // When its background color is read
        // Then it stays the resting color, so the pinned group and avatar ring don't light up on their own
        expect(renderBackgroundColor({isHovered: true, isInteractive: false})).toBe(defaultTheme.highlightBG);
    });

    it('returns the selected color for a selected row', () => {
        // Given a selected row without keyboard focus
        // When its background color is read
        // Then it is the selected color
        expect(renderBackgroundColor({isSelected: true})).toBe(defaultTheme.activeComponentBG);
    });

    it('keeps the selected color for a selected row under the pointer', () => {
        // Given a selected row under the pointer, without keyboard focus
        // When its background color is read
        // Then it stays the selected color
        expect(renderBackgroundColor({isSelected: true, isHovered: true})).toBe(defaultTheme.activeComponentBG);
    });

    it('returns the hover color for a selected row with keyboard focus and no pointer', () => {
        // Given a selected row the keyboard focused, with the pointer elsewhere
        // When its background color is read
        // Then it is the hover color, as ListItemPressable shows it
        expect(renderBackgroundColor({isSelected: true, isFocusVisible: true})).toBe(defaultTheme.hoverComponentBG);
    });

    it('returns the selected color for a selected, focused row under the pointer', () => {
        // Given a selected row with keyboard focus and the pointer on it
        // When its background color is read
        // Then the pointer brings the selected color back
        expect(renderBackgroundColor({isSelected: true, isFocusVisible: true, isHovered: true})).toBe(defaultTheme.activeComponentBG);
    });

    it('ignores hover and focus on a disabled row', () => {
        // Given a disabled row that is hovered and focused
        // When its background color is read
        // Then it is the resting color, since a disabled row shows no hover or focus background
        expect(renderBackgroundColor({isDisabled: true, isHovered: true, isFocusVisible: true})).toBe(defaultTheme.highlightBG);
    });

    it('keeps the selected color on a disabled, focused row', () => {
        // Given a selected row that is disabled and has keyboard focus
        // When its background color is read
        // Then it stays selected, because the focus rule doesn't apply to a disabled row
        expect(renderBackgroundColor({isSelected: true, isDisabled: true, isFocusVisible: true})).toBe(defaultTheme.activeComponentBG);
    });
});
