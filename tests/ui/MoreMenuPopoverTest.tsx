import {act, fireEvent, render, renderHook, screen, within} from '@testing-library/react-native';

import Badge from '@components/Badge';
import {createMoreMenuCardVisibility} from '@components/Navigation/MoreMenu/moreMenuCardMotion';
import MoreMenuPopover from '@components/Navigation/MoreMenu/MoreMenuPopover';
import ScrollView from '@components/ScrollView';

import useThemeStyles from '@hooks/useThemeStyles';

import {willAlertModalBecomeVisible} from '@libs/actions/Modal';
import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import {FLAT_NAV_SECTION_DEFINITIONS} from '@libs/Navigation/FlatNav/FlatNavUtils';
import type {FlatNavSavedSearchItem, FlatNavSection} from '@libs/Navigation/FlatNav/types';
import useFlatNavSections from '@libs/Navigation/FlatNav/useFlatNavSections';
import MORE_MENU from '@libs/Navigation/MoreMenu/MORE_MENU';
import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import {startNavigateToReportsTabSpans} from '@libs/telemetry/startTabNavigationSpans';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {HardwareBackPressEvent} from '@src/types/utils/ReactNativeCompat';

import React from 'react';
// eslint-disable-next-line no-restricted-imports -- The menu scrolls through the React Native scroll view the wrapper renders, so the test spies on its scrollTo
import {BackHandler, ScrollView as RNScrollView, StyleSheet} from 'react-native';
import Onyx from 'react-native-onyx';

const mockNavigateToSection = jest.fn();
const mockNavigateToInsights = jest.fn();
const mockNavigateToWorkspaces = jest.fn();

// The badge is drawn from its props, so the tests read the color it is asked for
jest.mock('@components/Badge', () => jest.fn(() => null));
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

// A status bar inset, so the test can tell whether the card keeps clear of it.
const MOCK_TOP_INSET = 24;
jest.mock('@hooks/useSafeAreaInsets', () => () => ({top: MOCK_TOP_INSET, bottom: 0, left: 0, right: 0}));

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
let mockOnFocusedIndexChange: ((index: number, shouldScrollHint: boolean) => void) | undefined;
jest.mock('@hooks/useArrowKeyFocusManager', () => (config: {onFocusedIndexChange?: (index: number, shouldScrollHint: boolean) => void}) => {
    mockOnFocusedIndexChange = config.onFocusedIndexChange;
    return [mockFocusedIndex, jest.fn()];
});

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

/** The title the translate mock gives the Accounting row, which is its translation path. */
const ACCOUNTING_TITLE = SECTIONS.find((section) => section.id === FLAT_NAV.SECTION.ACCOUNTING)?.translationPath;

/** Each pressable row shown, in the order the card draws them. */
function getRows() {
    return screen.getAllByTestId(/^MoreMenuRowButton-/);
}

function getRow(itemID: string) {
    return screen.getByTestId(`MoreMenuRowButton-${itemID}`);
}

function pressRow(itemID: string) {
    fireEvent.press(getRow(itemID), {nativeEvent: {}});
}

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
        mockOnFocusedIndexChange = undefined;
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
        // The styles are read first, since a hook render replaces the tree that screen queries
        const {result: styles} = renderHook(() => useThemeStyles());

        // Given Search focused on an Accounting search
        renderMenu(true, NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);

        // When the menu is shown
        const accountingRow = getRow(MORE_MENU.ITEM.ACCOUNTING);
        const otherRows = getRows().filter((row) => row !== accountingRow);

        // Then only Accounting has the highlight, since that is where the user is
        expect(accountingRow).toHaveStyle(styles.current.activeComponentBG);
        for (const row of otherRows) {
            expect(row).not.toHaveStyle(styles.current.activeComponentBG);
        }
        // And it carries its todo badge in green
        expect(Badge).toHaveBeenCalledTimes(1);
        expect(jest.mocked(Badge).mock.calls.at(0)?.[0]).toEqual(expect.objectContaining({text: '3', success: true}));
        // And screen readers hear the todo count, since the row's own label replaces the one Root would build from its text
        expect(accountingRow).toHaveProp('accessibilityLabel', `${ACCOUNTING_TITLE}, 3`);
        // And only Accounting has a bold title, so the highlighted row reads as the selected one as in the bar
        expect(within(accountingRow).getByText(/.+/)).toHaveStyle(styles.current.textStrong);
        for (const row of otherRows) {
            expect(within(row).getByText(/.+/)).not.toHaveStyle(styles.current.textStrong);
        }
        // And only Accounting is announced as selected, so screen readers hear what the highlight shows
        expect(accountingRow).toBeSelected();
        for (const row of otherRows) {
            expect(row).not.toBeSelected();
        }
    });

    it('shows the Workspaces dot on the Workspaces icon and announces it', () => {
        // Given workspaces that need the user's attention
        renderMenu(true, SCREENS.HOME);

        // When the icons of the rows are drawn
        // Then the dot sits on the Workspaces icon only, as on the Workspaces tab of the wide bar
        expect(screen.getAllByTestId(/^MoreMenuItemStatusIndicator-/)).toHaveLength(1);
        expect(within(getRow(MORE_MENU.ITEM.WORKSPACES)).getByTestId(`MoreMenuItemStatusIndicator-${MORE_MENU.ITEM.WORKSPACES}`)).toBeOnTheScreen();
        // And a screen reader hears why the dot is there, since it carries no text of its own
        expect(getRow(MORE_MENU.ITEM.WORKSPACES)).toHaveProp('accessibilityLabel', 'common.workspacesTabTitle. common.yourReviewIsRequired');
        expect(getRow(MORE_MENU.ITEM.INSIGHTS)).toHaveProp('accessibilityLabel', 'common.insights');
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
            pressRow(MORE_MENU.ITEM.SAVED);
            pressRow(MORE_MENU.ITEM.INSIGHTS);
            pressRow(MORE_MENU.ITEM.WORKSPACES);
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
            pressRow(MORE_MENU.ITEM.SAVED);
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
        mockFocusedIndex = getRows().indexOf(getRow(MORE_MENU.ITEM.INSIGHTS));
        rerender(getMenu(true, SCREENS.HOME));
        mockShortcutHandlers.get(CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey)?.();

        // Then Insights opens the way a press on it does, and the menu closes as after a pick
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

    it('keeps the card below the status bar and scrolls its rows where they do not fit', () => {
        // Given a device with a status bar
        // When the menu is rendered over Home
        renderMenu(true, SCREENS.HOME);

        // Then the area keeps the card the card gap below the status bar, as a short landscape window would otherwise push the card under it
        expect(StyleSheet.flatten(screen.getByTestId('MoreMenuArea').props.style)).toEqual(expect.objectContaining({paddingTop: MOCK_TOP_INSET + variables.moreMenuCardGap}));
        // And the card and the view around it can shrink below their content height, so the card stays inside the area
        expect(StyleSheet.flatten(screen.getByTestId('MoreMenuCard').props.style)).toEqual(expect.objectContaining({flexShrink: 1}));
        expect(StyleSheet.flatten(screen.getByTestId('MoreMenuCardSurface').props.style)).toEqual(expect.objectContaining({flexShrink: 1}));
        // And the rows sit in a scroll view, so the ones a shrunk card cuts off can be scrolled to
        expect(screen.UNSAFE_getAllByType(ScrollView)).toHaveLength(1);
    });

    it('scrolls the active row into view when the card is too short for the rows', () => {
        // Given the menu open over Workspaces, whose row is the last one, nearest the bar
        renderMenu(true, NAVIGATORS.WORKSPACE_NAVIGATOR);
        const scrollTo = jest.spyOn(RNScrollView.prototype, 'scrollTo');

        // When a landscape window shrinks the card below the rows and lays out the Workspaces row past its bottom
        fireEvent(screen.UNSAFE_getByType(ScrollView), 'layout', {nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 200}}});
        fireEvent(screen.getByTestId(`MoreMenuRow-${MORE_MENU.ITEM.WORKSPACES}`), 'layout', {nativeEvent: {layout: {x: 0, y: 232, width: 300, height: 56}}});

        // Then the rows scroll at once so the whole Workspaces row and the card padding under it show, since the user is on it
        expect(scrollTo).toHaveBeenLastCalledWith({y: 232 + 56 + variables.moreMenuCardPadding - 200, animated: false});
    });

    it('keeps the rows at the top when the card fits them', () => {
        // Given the menu open over Workspaces
        renderMenu(true, NAVIGATORS.WORKSPACE_NAVIGATOR);
        const scrollTo = jest.spyOn(RNScrollView.prototype, 'scrollTo');

        // When the card is tall enough for every row, as in portrait
        fireEvent(screen.getByTestId(`MoreMenuRow-${MORE_MENU.ITEM.WORKSPACES}`), 'layout', {nativeEvent: {layout: {x: 0, y: 232, width: 300, height: 56}}});
        fireEvent(screen.UNSAFE_getByType(ScrollView), 'layout', {nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 296}}});

        // Then the rows stay where they start, so a card that needs no scrolling looks the same as before
        expect(scrollTo).toHaveBeenLastCalledWith({y: 0, animated: false});
    });

    it('scrolls the row the arrow keys reach into view when the card is too short for the rows', () => {
        // Given the menu open over Home, so no row is active, in a landscape window that lays out Workspaces past the bottom of the card
        renderMenu(true, SCREENS.HOME);
        const scrollTo = jest.spyOn(RNScrollView.prototype, 'scrollTo');
        fireEvent(screen.UNSAFE_getByType(ScrollView), 'layout', {nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 200}}});
        fireEvent(screen.getByTestId(`MoreMenuRow-${MORE_MENU.ITEM.WORKSPACES}`), 'layout', {nativeEvent: {layout: {x: 0, y: 232, width: 300, height: 56}}});
        expect(scrollTo).not.toHaveBeenCalled();
        const workspacesIndex = getRows().indexOf(getRow(MORE_MENU.ITEM.WORKSPACES));

        // When a press moves the focus to Workspaces
        act(() => mockOnFocusedIndexChange?.(workspacesIndex, false));

        // Then the rows stay put, since only the arrow keys can reach a row the user cannot see
        expect(scrollTo).not.toHaveBeenCalled();

        // When the arrow keys reach Workspaces
        act(() => mockOnFocusedIndexChange?.(workspacesIndex, true));

        // Then the rows scroll so the whole row and the card padding under it show, as Enter would otherwise open a row out of view
        expect(scrollTo).toHaveBeenLastCalledWith({y: 232 + 56 + variables.moreMenuCardPadding - 200, animated: false});
    });
});
