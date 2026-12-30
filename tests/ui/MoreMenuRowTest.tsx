import {render, renderHook, screen} from '@testing-library/react-native';

import {MenuItemConfigContext, MenuItemInteractionContext} from '@components/MenuItem/MenuItemContext';
import MoreMenuItemIcon from '@components/Navigation/MoreMenu/MoreMenuItemIcon';
import MoreMenuRowIcon from '@components/Navigation/MoreMenu/MoreMenuRowIcon';
import MoreMenuRowTitle from '@components/Navigation/MoreMenu/MoreMenuRowTitle';

import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import MORE_MENU from '@libs/Navigation/MoreMenu/MORE_MENU';

import type IconAsset from '@src/types/utils/IconAsset';

import React from 'react';

// The icon is drawn from its props, so the tests read the colors the row asks for
jest.mock('@components/Navigation/MoreMenu/MoreMenuItemIcon', () => jest.fn(() => null));

const TITLE = 'Insights';
// eslint-disable-next-line react/function-component-definition -- A stand-in icon, since the icon component is mocked
const ICON: IconAsset = () => null;

type RowState = {
    isFocused?: boolean;
    isHovered?: boolean;
    isPressed?: boolean;
};

/** The pressed state is resolved inside the row's pressable and the test renderer cannot hold a press, so the row's state is provided directly */
function inRow(children: React.ReactNode, {isFocused = false, isHovered = false, isPressed = false}: RowState = {}) {
    return (
        <MenuItemConfigContext.Provider value={{isDisabled: false, isInteractive: true, isCompact: false, isFocused, shouldAllowTextSelection: false}}>
            <MenuItemInteractionContext.Provider value={{isHovered, isPressed}}>{children}</MenuItemInteractionContext.Provider>
        </MenuItemConfigContext.Provider>
    );
}

function renderIcon(isActive: boolean, state: RowState) {
    render(
        inRow(
            <MoreMenuRowIcon
                itemID={MORE_MENU.ITEM.WORKSPACES}
                src={ICON}
                isActive={isActive}
                indicatorColor="#ff0000"
            />,
            state,
        ),
    );
    return jest.mocked(MoreMenuItemIcon).mock.calls.at(-1)?.[0];
}

describe('MoreMenuRowIcon and MoreMenuRowTitle', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('draws a pressed entry title in full color until the press ends', () => {
        const {result: styles} = renderHook(() => useThemeStyles());

        // Given an entry that is not the active one, at rest
        const {rerender} = render(inRow(<MoreMenuRowTitle isActive={false}>{TITLE}</MoreMenuRowTitle>));

        // Then its title is muted, so the active entry stands out
        expect(screen.getByText(TITLE)).toHaveStyle(styles.current.textSupporting);

        // When the user puts a finger on it
        rerender(inRow(<MoreMenuRowTitle isActive={false}>{TITLE}</MoreMenuRowTitle>, {isPressed: true}));

        // Then the title loses the supporting color, so the press shows on the text as well as the background
        expect(screen.getByText(TITLE)).not.toHaveStyle(styles.current.textSupporting);
    });

    it('draws the active entry title bold and in full color', () => {
        const {result: styles} = renderHook(() => useThemeStyles());

        // Given the entry the user is on
        // When its title is rendered to show which entry is selected
        render(inRow(<MoreMenuRowTitle isActive>{TITLE}</MoreMenuRowTitle>));

        // Then its title is bold and not muted, as on the selected tab of the bar
        expect(screen.getByText(TITLE)).toHaveStyle(styles.current.textStrong);
        expect(screen.getByText(TITLE)).not.toHaveStyle(styles.current.textSupporting);
    });

    it.each([
        ['at rest', false, {}, 'componentBG'],
        ['active', true, {}, 'activeComponentBG'],
        ['hovered', false, {isHovered: true}, 'hoverComponentBG'],
        ['focused by the arrow keys', false, {isFocused: true}, 'hoverComponentBG'],
        ['pressed', false, {isPressed: true}, 'activeComponentBG'],
        ['active and pressed', true, {isPressed: true}, 'activeComponentBG'],
    ] as const)('rings the dot in the background the row paints when %s', (_name, isActive, state, expectedColor) => {
        const {result: theme} = renderHook(() => useTheme());

        // Given a row in that state
        // When its icon is drawn
        const iconProps = renderIcon(isActive, state);

        // Then the ring around the dot takes the row's background, so it reads as a gap cut out of the icon
        expect(iconProps?.backgroundColor).toBe(theme.current[expectedColor]);
    });

    it('draws a pressed entry icon in the pressed tab color, and the active entry in the selected tab color', () => {
        const {result: theme} = renderHook(() => useTheme());

        // Given an entry that is not the active one
        // When it is at rest, and then pressed
        // Then its icon takes the plain color, and then the color a pressed tab of the bar takes
        expect(renderIcon(false, {})?.fill).toBe(theme.current.icon);
        expect(renderIcon(false, {isPressed: true})?.fill).toBe(theme.current.success);

        // Given the entry the user is on
        // Then its icon keeps the selected tab color, pressed or not
        expect(renderIcon(true, {})?.fill).toBe(theme.current.iconMenu);
        expect(renderIcon(true, {isPressed: true})?.fill).toBe(theme.current.iconMenu);
    });
});
