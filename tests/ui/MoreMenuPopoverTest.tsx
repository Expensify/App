import {act, fireEvent, render, screen} from '@testing-library/react-native';

import FocusableMenuItem from '@components/FocusableMenuItem';
import type {MenuItemProps} from '@components/MenuItem';
import {createMoreMenuCardVisibility} from '@components/Navigation/MoreMenu/moreMenuCardMotion';
import MoreMenuPopover from '@components/Navigation/MoreMenu/MoreMenuPopover';

import {willAlertModalBecomeVisible} from '@libs/actions/Modal';
import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import {FLAT_NAV_SECTION_DEFINITIONS} from '@libs/Navigation/FlatNav/FlatNavUtils';
import type {FlatNavSavedSearchItem, FlatNavSection} from '@libs/Navigation/FlatNav/types';
import useFlatNavSections from '@libs/Navigation/FlatNav/useFlatNavSections';
import MORE_MENU from '@libs/Navigation/MoreMenu/MORE_MENU';
import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import {startNavigateToReportsTabSpans} from '@libs/telemetry/startTabNavigationSpans';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {HardwareBackPressEvent} from '@src/types/utils/ReactNativeCompat';

import type {GestureResponderEvent} from 'react-native';

import React from 'react';
import {BackHandler} from 'react-native';
import Onyx from 'react-native-onyx';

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
jest.mock('@libs/actions/Modal', () => ({willAlertModalBecomeVisible: jest.fn()}));
jest.mock('@libs/interceptAnonymousUser', () => jest.fn((callback: () => void) => callback()));

// The keyboard shortcut manager listens for real key events, which the test renderer never dispatches, so the menu's
// active handlers are captured by key to be invoked directly.
const mockShortcutHandlers = new Map<string, () => void>();
jest.mock('@hooks/useKeyboardShortcut', () => ({
    __esModule: true,
    default: (shortcut: {shortcutKey: string}, callback: () => void, config: {isActive?: boolean} = {}) => {
        if (config.isActive) {
            mockShortcutHandlers.set(shortcut.shortcutKey, callback);
            return;
        }
        mockShortcutHandlers.delete(shortcut.shortcutKey);
    },
}));

// The arrow keys move the focus through key events too, so the row they would have reached is set directly.
let mockFocusedIndex = -1;
let mockTabBarSideGap = 0;
jest.mock('@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useNativeTabBarOptions', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useNativeTabBarOptions'),
    getTabBarSideGap: () => mockTabBarSideGap,
}));
jest.mock('@hooks/useArrowKeyFocusManager', () => () => [mockFocusedIndex, jest.fn()]);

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
    [ROW_SENTRY_LABELS.INVOICES]: MORE_MENU.ITEM.INVOICES,
    [ROW_SENTRY_LABELS.ACCOUNTING]: MORE_MENU.ITEM.ACCOUNTING,
    [ROW_SENTRY_LABELS.SAVED]: MORE_MENU.ITEM.SAVED,
    [ROW_SENTRY_LABELS.INSIGHTS]: MORE_MENU.ITEM.INSIGHTS,
    [ROW_SENTRY_LABELS.WORKSPACES]: MORE_MENU.ITEM.WORKSPACES,
} as Record<string, string>;

const onClose = jest.fn();
// Opens the picked entry as the opener of the menu does once it has started closing the menu, and keeps what each entry
// handed back
const pickedItemOpenings: Array<Promise<void> | void> = [];
const onItemPicked = jest.fn((openItem: () => Promise<void> | void) => {
    pickedItemOpenings.push(openItem());
});

/** Waits for the lookups the picked entries handed back, so their navigation has run. */
function waitForPickedItemOpenings() {
    return Promise.all(pickedItemOpenings.filter((opening): opening is Promise<void> => !!opening));
}

const visibility = createMoreMenuCardVisibility();

function getMenu(isVisible: boolean, focusedTabRouteName: string) {
    return (
        <MoreMenuPopover
            isVisible={isVisible}
            onClose={onClose}
            onItemPicked={onItemPicked}
            visibility={visibility}
            focusedTabRouteName={focusedTabRouteName}
            tabBarItemIconWidths={[]}
        />
    );
}

function renderMenu(isVisible: boolean, focusedTabRouteName: string) {
    return render(getMenu(isVisible, focusedTabRouteName));
}

const hardwareBackHandlers: Array<(event: HardwareBackPressEvent) => boolean | null | undefined> = [];

/** React Native calls `hardwareBackPress` subscribers newest first and stops at the first one that returns true, so this does the same. */
function pressHardwareBack(): boolean {
    return hardwareBackHandlers.toReversed().some((handler) => handler({type: 'hardwareBackPress', timeStamp: 0}) === true);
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
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        jest.clearAllMocks();
        pickedItemOpenings.length = 0;
        jest.mocked(useFlatNavSections).mockReturnValue(SECTIONS);
        mockShortcutHandlers.clear();
        mockFocusedIndex = -1;
        mockTabBarSideGap = 0;
        hardwareBackHandlers.length = 0;
        jest.spyOn(BackHandler, 'addEventListener').mockImplementation((event, handler) => {
            hardwareBackHandlers.push(handler);
            return {
                remove: () => {
                    const index = hardwareBackHandlers.indexOf(handler);
                    if (index < 0) {
                        return;
                    }
                    hardwareBackHandlers.splice(index, 1);
                },
            };
        });
    });

    afterEach(async () => {
        jest.restoreAllMocks();
        await Onyx.clear();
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

    it('opens each entry the way its tab opens it', async () => {
        // Given the menu open over Home
        renderMenu(true, SCREENS.HOME);

        const insightsNavigation = Promise.resolve();
        mockNavigateToInsights.mockReturnValue(insightsNavigation);
        const workspacesNavigation = Promise.resolve();
        mockNavigateToWorkspaces.mockReturnValue(workspacesNavigation);

        // When each row is pressed
        await act(async () => {
            getMenuItem(MORE_MENU.ITEM.SAVED).onPress?.(createMock<GestureResponderEvent>({}));
            getMenuItem(MORE_MENU.ITEM.INSIGHTS).onPress?.(createMock<GestureResponderEvent>({}));
            getMenuItem(MORE_MENU.ITEM.WORKSPACES).onPress?.(createMock<GestureResponderEvent>({}));
            await waitForPickedItemOpenings();
        });

        // Then Saved opens its section in Search with the Spend spans, Insights its last dashboard and Workspaces what
        // the Workspaces tab restores
        expect(mockNavigateToSection).toHaveBeenCalledWith(expect.objectContaining({id: FLAT_NAV.SECTION.SAVED}));
        expect(startNavigateToReportsTabSpans).toHaveBeenCalledTimes(1);
        expect(mockNavigateToInsights).toHaveBeenCalledTimes(1);
        expect(mockNavigateToWorkspaces).toHaveBeenCalledTimes(1);
        // And each press reports the pick, which closes the menu so it does not cover the screen the row opens
        expect(onItemPicked).toHaveBeenCalledTimes(3);
        expect(onClose).not.toHaveBeenCalled();
        // And every pick hands over the lookup it navigates after, so the opener can wait for it
        expect(pickedItemOpenings.at(0)).toBeInstanceOf(Promise);
        expect(pickedItemOpenings.at(1)).toBe(insightsNavigation);
        expect(pickedItemOpenings.at(2)).toBe(workspacesNavigation);
    });

    it('opens a section for the stored session', async () => {
        // Given an anonymous user and the menu open over Home
        await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});
        renderMenu(true, SCREENS.HOME);

        // When the Saved row is pressed
        await act(async () => {
            getMenuItem(MORE_MENU.ITEM.SAVED).onPress?.(createMock<GestureResponderEvent>({}));
            await waitForPickedItemOpenings();
        });

        // Then the anonymous user check gets the session stored at the press, so it can send the user to sign in
        expect(interceptAnonymousUser).toHaveBeenCalledWith(expect.any(Function), expect.objectContaining({authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS}));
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

    it('closes on a tap beside a bar narrower than the window, and takes no touches there while closing', () => {
        // Given the open menu over a bar that leaves a free strip on each side of the window
        mockTabBarSideGap = 200;
        const {rerender} = renderMenu(true, SCREENS.HOME);

        // When the user taps beside the bar, on either side
        fireEvent(screen.getByTestId('MoreMenuBarSideBackdrop-left', {includeHiddenElements: true}), 'pressIn');
        fireEvent(screen.getByTestId('MoreMenuBarSideBackdrop-right', {includeHiddenElements: true}), 'pressIn');

        // Then the menu closes, as on a tap above the bar, so the screen under the menu takes no tap there
        expect(onClose).toHaveBeenCalledTimes(2);

        // When the menu is closing
        rerender(getMenu(false, SCREENS.HOME));

        // Then nothing beside the bar takes touches, so the screen under it gets them again
        expect(screen.queryByTestId('MoreMenuBarSideBackdrop-left', {includeHiddenElements: true})).toBeNull();
        expect(screen.queryByTestId('MoreMenuBarSideBackdrop-right', {includeHiddenElements: true})).toBeNull();
    });

    it('covers nothing beside a bar that spans the window', () => {
        // Given a bar with no free strip beside it, whose edges would lose their taps to anything drawn over them
        mockTabBarSideGap = 0;

        // When the menu is open
        renderMenu(true, SCREENS.HOME);

        // Then nothing is drawn beside the bar
        expect(screen.queryByTestId('MoreMenuBarSideBackdrop-left', {includeHiddenElements: true})).toBeNull();
        expect(screen.queryByTestId('MoreMenuBarSideBackdrop-right', {includeHiddenElements: true})).toBeNull();
    });

    it('closes on Android back while open, and leaves the press to the screen while closing', () => {
        // Given the menu open over Home
        const {rerender} = renderMenu(true, SCREENS.HOME);

        // When the user presses the system back button
        const wasPressConsumed = pressHardwareBack();

        // Then the menu closes and keeps the press, so the screen under it does not go back as well
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(wasPressConsumed).toBe(true);

        // When back is pressed again while the card fades out
        rerender(getMenu(false, SCREENS.HOME));
        const wasSecondPressConsumed = pressHardwareBack();

        // Then the press goes to the screen, since a closing menu no longer covers it
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(wasSecondPressConsumed).toBe(false);
    });

    it('closes on Escape only while open', () => {
        // Given the menu open over Home
        const {rerender} = renderMenu(true, SCREENS.HOME);

        // When the user presses Escape
        mockShortcutHandlers.get(CONST.KEYBOARD_SHORTCUTS.ESCAPE.shortcutKey)?.();

        // Then the menu closes
        expect(onClose).toHaveBeenCalledTimes(1);

        // When the menu is closing
        rerender(getMenu(false, SCREENS.HOME));

        // Then it no longer takes Escape, which belongs to the screen under it again
        expect(mockShortcutHandlers.has(CONST.KEYBOARD_SHORTCUTS.ESCAPE.shortcutKey)).toBe(false);
    });

    it('opens the row the keyboard focus is on with Enter', () => {
        // Given the menu open over Home with no row focused
        const {rerender} = renderMenu(true, SCREENS.HOME);

        // When no arrow key has moved the focus yet
        // Then the menu does not take Enter, which would otherwise open a row the user did not pick
        expect(mockShortcutHandlers.has(CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey)).toBe(false);

        // When the arrow keys reach Insights and the user presses Enter
        mockFocusedIndex = getMenuItems().findIndex((item) => item.key === MORE_MENU.ITEM.INSIGHTS);
        rerender(getMenu(true, SCREENS.HOME));
        mockShortcutHandlers.get(CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey)?.();

        // Then Insights opens the way a press on it does, and the menu closes as after a pick
        expect(getMenuItem(MORE_MENU.ITEM.INSIGHTS).focused).toBe(true);
        expect(mockNavigateToInsights).toHaveBeenCalledTimes(1);
        expect(mockNavigateToWorkspaces).not.toHaveBeenCalled();
        expect(onItemPicked).toHaveBeenCalledTimes(1);
        expect(onClose).not.toHaveBeenCalled();
    });

    it('reports itself as an open popover only while open', () => {
        // Given the menu open over Home
        const {rerender} = renderMenu(true, SCREENS.HOME);

        // When it is shown
        // Then it is reported as a popover, which hides the product training tooltips that would cover it
        expect(willAlertModalBecomeVisible).toHaveBeenCalledTimes(1);
        expect(willAlertModalBecomeVisible).toHaveBeenLastCalledWith(true, true);

        // When the menu starts closing
        rerender(getMenu(false, SCREENS.HOME));

        // Then the report is taken back before the card is gone, so the tooltips return with the screen
        expect(willAlertModalBecomeVisible).toHaveBeenCalledTimes(2);
        expect(willAlertModalBecomeVisible).toHaveBeenLastCalledWith(false);
    });

    it('takes back its popover report when it is removed while open', () => {
        // Given the menu open over Home
        const {unmount} = renderMenu(true, SCREENS.HOME);

        // When the menu is removed without closing first, as when the tabs unmount
        unmount();

        // Then no popover stays reported, which would keep every tooltip hidden
        expect(willAlertModalBecomeVisible).toHaveBeenLastCalledWith(false);
    });
});
