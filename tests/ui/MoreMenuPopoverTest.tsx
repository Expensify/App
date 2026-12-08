import {act, fireEvent, render, screen} from '@testing-library/react-native';

import FocusableMenuItem from '@components/FocusableMenuItem';
import type {MenuItemProps} from '@components/MenuItem';
import MoreMenuPopover from '@components/Navigation/MoreMenu/MoreMenuPopover';

import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import {FLAT_NAV_SECTION_DEFINITIONS} from '@libs/Navigation/FlatNav/FlatNavUtils';
import type {FlatNavSavedSearchItem, FlatNavSection} from '@libs/Navigation/FlatNav/types';
import useFlatNavSections from '@libs/Navigation/FlatNav/useFlatNavSections';
import MORE_MENU from '@libs/Navigation/MoreMenu/MORE_MENU';
import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import {startNavigateToReportsTabSpans} from '@libs/telemetry/startTabNavigationSpans';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import type {GestureResponderEvent} from 'react-native';

import React from 'react';
// The menu takes its visibility as an Animated.Value from 'react-native'.
// eslint-disable-next-line no-restricted-imports
import {Animated} from 'react-native';

import createMock from '../utils/createMock';

const mockNavigateToSection = jest.fn();
const mockNavigateToInsights = jest.fn();
const mockNavigateToWorkspaces = jest.fn();

jest.mock('@components/FocusableMenuItem', () => jest.fn(() => null));
jest.mock('@hooks/useLocalize', () => () => ({translate: (path: string) => path}));
jest.mock('@libs/Navigation/FlatNav/useFlatNavSections', () => jest.fn());
jest.mock('@libs/Navigation/FlatNav/useActiveFlatNavItem', () =>
    jest.fn((sections: unknown, isSearchFocused: boolean) => (isSearchFocused ? {sectionID: 'accounting', itemKey: undefined} : undefined)),
);
jest.mock('@libs/Navigation/FlatNav/useFlatNavNavigation', () => () => ({navigateToSection: mockNavigateToSection}));
jest.mock('@components/Navigation/NavigationTabBar/useInsightsTabNavigation', () => () => mockNavigateToInsights);
jest.mock('@hooks/useRestoreWorkspacesTabOnNavigate', () => () => mockNavigateToWorkspaces);
jest.mock('@hooks/useWorkspacesTabIndicatorStatus', () => () => ({indicatorColor: '#ff0000', status: 'hasPolicyErrors'}));
jest.mock('@libs/telemetry/startTabNavigationSpans', () => ({startNavigateToReportsTabSpans: jest.fn()}));

/** The More menu lists a section only when it has a search to open, and any item that can be opened will do here. */
const SAVED_SEARCH_ITEM: FlatNavSavedSearchItem = {
    type: FLAT_NAV.ITEM_TYPE.SAVED_SEARCH,
    key: savedSearchIDToSearchKey('1'),
    sectionID: FLAT_NAV.SECTION.SAVED,
    savedSearchID: '1',
    name: 'Saved 1',
    title: 'Saved 1',
    query: 'type:expense',
    iconName: 'Bookmark',
    isDisabled: false,
};

const SECTIONS: FlatNavSection[] = FLAT_NAV_SECTION_DEFINITIONS.filter((definition) => definition.id !== FLAT_NAV.SECTION.TRAVEL).map(({id, translationPath, iconName}) => ({
    id,
    translationPath,
    iconName,
    items: [SAVED_SEARCH_ITEM],
    badgeText: id === FLAT_NAV.SECTION.ACCOUNTING ? '3' : undefined,
}));

const ROW_SENTRY_LABELS = CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.MORE_MENU;

/** The rows in the order the card draws them, keyed by the More menu entry each one opens. */
const ROW_KEYS = {
    [ROW_SENTRY_LABELS.ACCOUNTING]: MORE_MENU.ITEM.ACCOUNTING,
    [ROW_SENTRY_LABELS.SAVED]: MORE_MENU.ITEM.SAVED,
    [ROW_SENTRY_LABELS.INSIGHTS]: MORE_MENU.ITEM.INSIGHTS,
    [ROW_SENTRY_LABELS.WORKSPACES]: MORE_MENU.ITEM.WORKSPACES,
} as Record<string, string>;

const onClose = jest.fn();

function renderMenu(isVisible: boolean, focusedTabRouteName: string) {
    render(
        <MoreMenuPopover
            isVisible={isVisible}
            onClose={onClose}
            visibility={new Animated.Value(1)}
            focusedTabRouteName={focusedTabRouteName}
        />,
    );
}

/** The props of each row of the last render. */
function getMenuItems(): Array<MenuItemProps & {key: string}> {
    const rows = jest.mocked(FocusableMenuItem).mock.calls.map(([props]) => ({...props, key: ROW_KEYS[props.sentryLabel ?? ''] ?? ''}));
    return rows.slice(-Object.keys(ROW_KEYS).length);
}

function getMenuItem(key: string) {
    const item = getMenuItems().find((menuItem) => menuItem.key === key);
    if (!item) {
        throw new Error(`No ${key} row`);
    }
    return item;
}

describe('MoreMenuPopover', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(useFlatNavSections).mockReturnValue(SECTIONS);
    });

    it('highlights the entry the user is on', () => {
        // Given Search focused on an Accounting search
        renderMenu(true, NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);

        // When the menu is shown
        // Then only Accounting keeps its highlight on press, since that is where the user is, and it carries its todo badge in green
        expect(
            getMenuItems()
                .filter((item) => item.shouldRemoveHoverBackground)
                .map((item) => item.key),
        ).toEqual([MORE_MENU.ITEM.ACCOUNTING]);
        expect(getMenuItem(MORE_MENU.ITEM.ACCOUNTING).badgeText).toBe('3');
        expect(getMenuItem(MORE_MENU.ITEM.ACCOUNTING).isBadgeSuccess).toBe(true);
        // And only Accounting has a bold title, so the highlighted row reads as the selected one as in the bar
        expect(
            getMenuItems()
                .filter((item) => !item.shouldShowBasicTitle)
                .map((item) => item.key),
        ).toEqual([MORE_MENU.ITEM.ACCOUNTING]);
        // And only Accounting is announced as selected, so screen readers hear what the highlight shows
        expect(
            getMenuItems()
                .filter((item) => item.accessibilityState?.selected)
                .map((item) => item.key),
        ).toEqual([MORE_MENU.ITEM.ACCOUNTING]);
    });

    it('shows the Workspaces dot on the Workspaces icon and announces it', () => {
        // Given workspaces that need the user's attention
        renderMenu(true, SCREENS.HOME);

        // When the icons of the rows are drawn
        render(
            <>
                {getMenuItems().map((item) => (
                    <React.Fragment key={item.key}>{item.leftComponent}</React.Fragment>
                ))}
            </>,
        );

        // Then the dot sits on the Workspaces icon only, as on the Workspaces tab of the wide bar
        expect(screen.getAllByTestId(/^MoreMenuItemStatusIndicator-/)).toHaveLength(1);
        expect(screen.getByTestId(`MoreMenuItemStatusIndicator-${MORE_MENU.ITEM.WORKSPACES}`)).toBeOnTheScreen();
        // And a screen reader hears why the dot is there, since it carries no text of its own
        expect(getMenuItem(MORE_MENU.ITEM.WORKSPACES).accessibilityLabel).toBe('common.workspacesTabTitle. common.yourReviewIsRequired');
        expect(getMenuItem(MORE_MENU.ITEM.INSIGHTS).accessibilityLabel).toBe(getMenuItem(MORE_MENU.ITEM.INSIGHTS).title);
    });

    it('draws a pressed entry like a hovered row of the wide layout until the press ends', () => {
        // Given the menu open on Home, so no entry is the active one
        renderMenu(true, SCREENS.HOME);
        const restingInsights = getMenuItem(MORE_MENU.ITEM.INSIGHTS);

        // When the user puts a finger on Insights
        act(() => getMenuItem(MORE_MENU.ITEM.INSIGHTS).onPressIn?.());

        // Then Insights takes the hover background and its title loses the supporting color, while the other rows stay as they were
        const pressedInsights = getMenuItem(MORE_MENU.ITEM.INSIGHTS);
        expect(pressedInsights.wrapperStyle).not.toEqual(restingInsights.wrapperStyle);
        expect(pressedInsights.titleStyle).not.toEqual(restingInsights.titleStyle);
        expect(getMenuItem(MORE_MENU.ITEM.SAVED).titleStyle).toEqual(restingInsights.titleStyle);

        // When the finger lifts
        act(() => getMenuItem(MORE_MENU.ITEM.INSIGHTS).onPressOut?.());

        // Then Insights rests again
        expect(getMenuItem(MORE_MENU.ITEM.INSIGHTS).wrapperStyle).toEqual(restingInsights.wrapperStyle);
        expect(getMenuItem(MORE_MENU.ITEM.INSIGHTS).titleStyle).toEqual(restingInsights.titleStyle);
    });

    it.each([true, false])('reads the sections only while it is open: open %s', (isVisible) => {
        // Given the menu mounted, open or closing
        renderMenu(isVisible, SCREENS.HOME);

        // When its sections are read
        // Then they are paused while it is closed, so a closing menu classifies no todos and builds no saved search titles
        expect(useFlatNavSections).toHaveBeenLastCalledWith({isActive: isVisible});
    });

    it('opens each entry the way its tab opens it', () => {
        // Given the menu open over Home
        renderMenu(true, SCREENS.HOME);

        // When each row is pressed
        getMenuItem(MORE_MENU.ITEM.SAVED).onPress?.(createMock<GestureResponderEvent>({}));
        getMenuItem(MORE_MENU.ITEM.INSIGHTS).onPress?.(createMock<GestureResponderEvent>({}));
        getMenuItem(MORE_MENU.ITEM.WORKSPACES).onPress?.(createMock<GestureResponderEvent>({}));

        // Then Saved opens its section in Search with the Spend spans, Insights its last dashboard and Workspaces what
        // the Workspaces tab restores
        expect(mockNavigateToSection).toHaveBeenCalledWith(expect.objectContaining({id: FLAT_NAV.SECTION.SAVED}));
        expect(startNavigateToReportsTabSpans).toHaveBeenCalledTimes(1);
        expect(mockNavigateToInsights).toHaveBeenCalledTimes(1);
        expect(mockNavigateToWorkspaces).toHaveBeenCalledTimes(1);
        // And each press closes the menu, so it does not cover the screen the row opens
        expect(onClose).toHaveBeenCalledTimes(3);
    });

    it('closes on a tap outside the card, and takes no touches or screen reader focus while closing', () => {
        // Given the menu open over Home
        renderMenu(true, SCREENS.HOME);

        // When the user taps the screen outside the card
        fireEvent(screen.getByLabelText('modal.backdropLabel'), 'pressIn');

        // Then the menu closes
        expect(onClose).toHaveBeenCalledTimes(1);

        // When the menu is closing, its card fading out
        renderMenu(false, SCREENS.HOME);

        // Then the area that takes the outside tap is gone and the card takes no touches, so the screen takes them again
        expect(screen.queryByLabelText('modal.backdropLabel')).toBeNull();
        expect(screen.getByTestId('MoreMenuCard', {includeHiddenElements: true})).toHaveProp('pointerEvents', 'none');
        // And screen readers no longer reach its rows, which would otherwise tap the screen under the fading card
        expect(screen.getByTestId('MoreMenuCard', {includeHiddenElements: true})).toHaveProp('importantForAccessibility', 'no-hide-descendants');
    });
});
