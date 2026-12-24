import {act, fireEvent, render, renderHook, screen, waitFor} from '@testing-library/react-native';

import type {PopoverMenuItem, PopoverMenuProps} from '@components/PopoverMenu';
import PopoverMenu, {buildKeyPathFromIndexPath, getItemKey, resolveIndexPathByKeyPath} from '@components/PopoverMenu';
import useNoopPopoverMenuFocusManagement from '@components/PopoverMenu/usePopoverMenuFocusManagement/noop';
import ScrollView from '@components/ScrollView';
import type {ScrollViewProps} from '@components/ScrollView';

import useAccessibilityAnnouncement from '@hooks/useAccessibilityAnnouncement';
import useActiveElementRole from '@hooks/useActiveElementRole';

import getPlatform from '@libs/getPlatform';
import {getShouldSuppressBackgroundInputFocus} from '@libs/ModalFocusManager';

import CONST from '@src/CONST';

import type {ComponentRef, PropsWithChildren} from 'react';
import type ReactNative from 'react-native';
import type {GestureResponderEvent, View} from 'react-native';

import React from 'react';

import mockCreateMock from '../../utils/createMock';

type MockMeasuredPopoverProps = PropsWithChildren<{
    isVisible?: boolean;
    onClose?: () => void;
    onModalHide?: () => void;
    restoreFocusType?: string;
    shouldEnableNewFocusManagement?: boolean;
    avoidKeyboard?: boolean;
    outerStyle?: unknown;
}>;

type MockFocusableMenuItemProps = {
    title: string;
    pressableTestID?: string;
    onPress?: (event: GestureResponderEvent) => void;
    onFocus?: () => void;
    focused?: boolean;
    shouldSyncFocus?: boolean;
};

type RestoreFocusType = PopoverMenuProps['restoreFocusType'];

const mockPopoverWithMeasuredContent = jest.fn<void, [MockMeasuredPopoverProps]>();
const mockClose = jest.fn<void, [(() => void | Promise<void>) | undefined, boolean | undefined, boolean | undefined]>();
const mockGetPlatform = jest.mocked(getPlatform);
const sentryLabel = CONST.SENTRY_LABEL.TEST.LABEL;
const mockUseAccessibilityAnnouncement = jest.mocked(useAccessibilityAnnouncement);
const mockUseActiveElementRole = jest.mocked(useActiveElementRole);
const mockKeyboardShortcuts = new Map<string, {callback: () => void; isActive: boolean}>();
const mockFocusableMenuItem = jest.fn<void, [MockFocusableMenuItemProps]>();
const mockScrollTo = jest.fn();

function getRowLayoutContainer(testID: string) {
    let instance = screen.getByTestId(testID).parent;
    while (instance && typeof (instance.props as {onLayout?: unknown}).onLayout !== 'function') {
        instance = instance.parent;
    }
    if (!instance) {
        throw new Error(`Could not find the layout container for ${testID}`);
    }
    return instance;
}

jest.mock('@libs/getPlatform');
jest.mock('@hooks/useAccessibilityAnnouncement');
jest.mock('@hooks/useActiveElementRole');
jest.mock('@hooks/useKeyboardShortcut', () => (shortcut: {shortcutKey: string}, callback: () => void, config: {isActive?: boolean} = {}) => {
    mockKeyboardShortcuts.set(shortcut.shortcutKey, {callback, isActive: config.isActive ?? true});
});
jest.mock('@components/ScrollView', () => {
    const ReactLocal = jest.requireActual<typeof React>('react');
    const RN = jest.requireActual<typeof ReactNative>('react-native');

    const MockScrollView = ReactLocal.forwardRef<ComponentRef<typeof RN.ScrollView>, Omit<ScrollViewProps, 'ref'>>((props, ref) => {
        ReactLocal.useImperativeHandle(ref, () => mockCreateMock<ComponentRef<typeof RN.ScrollView>>({scrollTo: mockScrollTo}));
        return <RN.ScrollView {...props} />;
    });

    return MockScrollView;
});

describe('PopoverMenu utils', () => {
    const menuItems: PopoverMenuItem[] = [
        {text: 'Item 1', sentryLabel},
        {
            text: 'Item 2',
            sentryLabel,
            subMenuItems: [
                {text: 'Sub 1', sentryLabel},
                {text: 'Sub 2', sentryLabel, subMenuItems: [{text: 'Deep 1', sentryLabel}]},
            ],
        },
        {text: 'Item 3', sentryLabel},
    ];

    describe('getItemKey', () => {
        test('returns explicit key if defined', () => {
            const item = {text: 'Hello', sentryLabel, key: 'custom-key'};
            expect(getItemKey(item)).toBe('custom-key');
        });

        test('falls back to text if no key provided', () => {
            const item = {text: 'Fallback', sentryLabel};
            expect(getItemKey(item)).toBe('Fallback');
        });

        test('handles items with empty text and no key', () => {
            const item = {text: '', sentryLabel};
            expect(getItemKey(item)).toBe('');
        });
    });

    describe('buildKeyPathFromIndexPath', () => {
        test('builds correct path for deep nested item', () => {
            const path = buildKeyPathFromIndexPath(menuItems, [1, 1, 0]);
            expect(path).toEqual(['Item 2', 'Sub 2', 'Deep 1']);
        });

        test('returns empty array for empty index path', () => {
            const path = buildKeyPathFromIndexPath(menuItems, []);
            expect(path).toEqual([]);
        });

        test('returns partial path when out of bounds occurs mid-way', () => {
            const path = buildKeyPathFromIndexPath(menuItems, [1, 10]);
            expect(path).toEqual(['Item 2']);
        });

        test('returns full path when indexes are valid', () => {
            const path = buildKeyPathFromIndexPath(menuItems, [1, 0]);
            expect(path).toEqual(['Item 2', 'Sub 1']);
        });

        test('returns [] when first index out of bounds', () => {
            const path = buildKeyPathFromIndexPath(menuItems, [99]);
            expect(path).toEqual([]);
        });
    });

    describe('resolveIndexPathByKeyPath', () => {
        test('resolves deep nested key path correctly', () => {
            const result = resolveIndexPathByKeyPath(menuItems, ['Item 2', 'Sub 2', 'Deep 1']);
            expect(result).toEqual({
                found: true,
                indexes: [1, 1, 0],
                itemsAtLeaf: [],
            });
        });

        test('returns itemsAtLeaf containing subMenuItems at the last valid node', () => {
            const result = resolveIndexPathByKeyPath(menuItems, ['Item 2']);
            expect(result).toEqual({
                found: true,
                indexes: [1],
                itemsAtLeaf: [
                    {text: 'Sub 1', sentryLabel},
                    {text: 'Sub 2', sentryLabel, subMenuItems: [{text: 'Deep 1', sentryLabel}]},
                ],
            });
        });

        test('returns not found if path partially invalid', () => {
            const result = resolveIndexPathByKeyPath(menuItems, ['Item 2', 'Missing']);
            expect(result).toEqual({found: false});
        });

        test('returns not found if first key does not exist', () => {
            const result = resolveIndexPathByKeyPath(menuItems, ['Invalid']);
            expect(result).toEqual({found: false});
        });

        test('handles empty key path and returns empty indexes', () => {
            const result = resolveIndexPathByKeyPath(menuItems, []);
            expect(result).toEqual({
                found: true,
                indexes: [],
                itemsAtLeaf: menuItems,
            });
        });

        test('returns not found if same text keys appear in different levels but mismatch path', () => {
            const nestedMenu: PopoverMenuItem[] = [
                {text: 'A', sentryLabel, subMenuItems: [{text: 'B', sentryLabel}]},
                {text: 'B', sentryLabel}, // same text at root
            ];

            const result = resolveIndexPathByKeyPath(nestedMenu, ['B', 'C']);
            expect(result).toEqual({found: false});
        });
    });

    describe('buildKeyPathFromIndexPath + resolveIndexPathByKeyPath integration', () => {
        test('resolves to the same indexes after building and resolving', () => {
            const indexPath = [1, 1, 0];
            const keyPath = buildKeyPathFromIndexPath(menuItems, indexPath);
            const result = resolveIndexPathByKeyPath(menuItems, keyPath);
            expect(result.found).toBe(true);
            expect(result.indexes).toEqual(indexPath);
        });

        test('round-trip works for top-level items', () => {
            const indexPath = [2];
            const keyPath = buildKeyPathFromIndexPath(menuItems, indexPath);
            const result = resolveIndexPathByKeyPath(menuItems, keyPath);
            expect(result.found).toBe(true);
            expect(result.indexes).toEqual(indexPath);
        });

        test('returns consistent empty result when index path is invalid', () => {
            const keyPath = buildKeyPathFromIndexPath(menuItems, [5, 0]);
            expect(keyPath).toEqual([]);
            const result = resolveIndexPathByKeyPath(menuItems, keyPath);
            expect(result).toEqual({
                found: true,
                indexes: [],
                itemsAtLeaf: menuItems,
            });
        });
    });
});

jest.mock('@userActions/Modal', () => ({
    close: (callback?: () => void | Promise<void>, isNavigating?: boolean, shouldCloseAllModals?: boolean) => {
        mockClose(callback, isNavigating, shouldCloseAllModals);
    },
}));

jest.mock('@components/PopoverWithMeasuredContent', () => ({
    __esModule: true,
    default: (props: MockMeasuredPopoverProps) => {
        mockPopoverWithMeasuredContent(props);
        return props.children;
    },
}));

jest.mock('@components/FocusableMenuItem', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const {Pressable, Text} = require('react-native');

    return {
        __esModule: true,
        default: (props: MockFocusableMenuItemProps) => {
            mockFocusableMenuItem(props);
            return (
                <Pressable
                    testID={props.pressableTestID}
                    onPress={props.onPress}
                    accessibilityLabel="Pressable"
                    accessibilityState={{selected: props.focused}}
                >
                    <Text>{props.title}</Text>
                </Pressable>
            );
        },
    };
});

describe('PopoverMenu integration — submenu open/close behaviors', () => {
    const baseMenu: PopoverMenuItem[] = [
        {text: 'Item A', sentryLabel, key: 'A'},
        {
            text: 'Item B',
            sentryLabel,
            key: 'B',
            subMenuItems: [
                {text: 'Sub B1', sentryLabel, key: 'B1'},
                {text: 'Sub B2', sentryLabel, key: 'B2'},
            ],
        },
        {text: 'Item C', sentryLabel, key: 'C'},
    ];

    const anchorRef = React.createRef<ComponentRef<typeof View>>();
    const anchorPosition = {horizontal: 0, vertical: 0};

    const renderPopover = (menuItems: PopoverMenuItem[]) =>
        render(
            <PopoverMenu
                isVisible
                menuItems={menuItems}
                onClose={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );

    it('masks a sensitive header directly, including the measurement copy', () => {
        // Given sensitive header data that can render before the popover itself is mounted
        render(
            <PopoverMenu
                isVisible
                headerText="Synthetic card header"
                forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                menuItems={baseMenu}
                onClose={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );

        // When the same header content is used for measurement or the visible menu
        const header = screen.getByText('Synthetic card header');

        // Then the text protects itself without relying on the popover wrapper
        expect(header).toHaveProp('fsClass', CONST.FULLSTORY.CLASS.MASK);
    });

    it.each([undefined, CONST.FULLSTORY.CLASS.UNMASK])('preserves the requested privacy setting for an ordinary header: %s', (forwardedFSClass) => {
        // Given an ordinary menu that does not request masking
        render(
            <PopoverMenu
                isVisible
                headerText="Ordinary menu header"
                forwardedFSClass={forwardedFSClass}
                menuItems={baseMenu}
                onClose={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );

        // When the header is rendered without sensitive input
        const header = screen.getByText('Ordinary menu header');

        // Then the fix forwards the existing setting instead of masking every menu
        expect(header.props.fsClass).toBe(forwardedFSClass);
    });

    it.each([CONST.FULLSTORY.CLASS.MASK, CONST.FULLSTORY.CLASS.UNMASK, CONST.FULLSTORY.CLASS.EXCLUDE])(
        'updates the header privacy setting without dropping its content: %s',
        (forwardedFSClass) => {
            // Given an already rendered menu whose privacy setting can change with its caller.
            const props = {isVisible: true, headerText: 'Review header', menuItems: baseMenu, onClose: () => {}, anchorPosition, anchorRef};
            const {rerender} = render(<PopoverMenu {...props} />);

            // When the caller supplies a new privacy setting to the same mounted header.
            rerender(
                <PopoverMenu
                    {...props}
                    forwardedFSClass={forwardedFSClass}
                />,
            );

            // Then the current setting reaches the text directly and the readable UI label stays unchanged.
            expect(screen.getByText('Review header')).toHaveProp('fsClass', forwardedFSClass);
            rerender(<PopoverMenu {...props} />);
            expect(screen.getByText('Review header').props.fsClass).toBeUndefined();
        },
    );

    it('keeps submenu open when root item is added', async () => {
        const {rerender} = renderPopover(baseMenu);

        // Click on B
        fireEvent.press(screen.getByTestId('PopoverMenuItem-Item B'));

        // Expect submenu to open
        await waitFor(() => {
            expect(screen.getByTestId('PopoverMenuItem-Sub B1')).toBeTruthy();
        });

        // Add new root
        const newMenu = [...baseMenu, {text: 'Item D', sentryLabel, key: 'D'}];
        rerender(
            <PopoverMenu
                isVisible
                menuItems={newMenu}
                onClose={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );

        // Check that submenu is still open
        await waitFor(() => {
            expect(screen.getByTestId('PopoverMenuItem-Sub B1')).toBeTruthy();
        });
    });

    it('closes submenu when parent is removed', async () => {
        const {rerender} = renderPopover(baseMenu);

        fireEvent.press(screen.getByTestId('PopoverMenuItem-Item B'));
        await waitFor(() => {
            expect(screen.getByTestId('PopoverMenuItem-Sub B1')).toBeTruthy();
        });

        // Remove Item B (parent)
        const newMenu = baseMenu.filter((item) => item.key !== 'B');
        rerender(
            <PopoverMenu
                isVisible
                menuItems={newMenu}
                onClose={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );

        // Submenu should close
        await waitFor(() => {
            expect(screen.queryByTestId('PopoverMenuItem-Sub B1')).toBeNull();
        });

        // And only main menu (Item A, Item C) should be displayed
        expect(screen.getByTestId('PopoverMenuItem-Item A')).toBeTruthy();
        expect(screen.getByTestId('PopoverMenuItem-Item C')).toBeTruthy();
    });

    it('keeps submenu open when sibling root item is removed', async () => {
        const {rerender} = renderPopover(baseMenu);

        // Open submenu for Item B
        fireEvent.press(screen.getByTestId('PopoverMenuItem-Item B'));

        // Make sure submenu is open
        await waitFor(() => {
            expect(screen.getByTestId('PopoverMenuItem-Sub B1')).toBeTruthy();
        });

        // Remove Item A (sibling item)
        const newMenu = baseMenu.filter((item) => item.key !== 'A');
        rerender(
            <PopoverMenu
                isVisible
                menuItems={newMenu}
                onClose={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );

        // Check that submenu is still open
        await waitFor(() => {
            expect(screen.getByTestId('PopoverMenuItem-Sub B1')).toBeTruthy();
        });

        // Check that Item A is no longer displayed
        expect(screen.queryByTestId('PopoverMenuItem-Item A')).toBeNull();
    });

    it('keeps submenu open when submenu items are updated', async () => {
        const {rerender} = renderPopover(baseMenu);

        // Open submenu for Item B
        fireEvent.press(screen.getByTestId('PopoverMenuItem-Item B'));

        // Make sure submenu is open
        await waitFor(() => {
            expect(screen.getByTestId('PopoverMenuItem-Sub B1')).toBeTruthy();
        });

        // Add new item to submenu of Item B
        const newMenu = baseMenu.map((item) => {
            if (item.key === 'B' && item.subMenuItems) {
                return {
                    ...item,
                    subMenuItems: [...item.subMenuItems, {text: 'Sub B3', sentryLabel, key: 'B3'}],
                };
            }
            return item;
        });

        rerender(
            <PopoverMenu
                isVisible
                menuItems={newMenu}
                onClose={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );

        // Check that submenu is still open
        await waitFor(() => {
            expect(screen.getByTestId('PopoverMenuItem-Sub B1')).toBeTruthy();
        });

        // Check that the new submenu item is displayed
        await waitFor(() => {
            expect(screen.getByTestId('PopoverMenuItem-Sub B3')).toBeTruthy();
        });
    });
});

describe('PopoverMenu integration — optional search', () => {
    const anchorRef = React.createRef<ComponentRef<typeof View>>();
    const anchorPosition = {horizontal: 0, vertical: 0};

    beforeEach(() => {
        mockPopoverWithMeasuredContent.mockClear();
        mockUseAccessibilityAnnouncement.mockClear();
        mockUseActiveElementRole.mockReturnValue(null);
        mockGetPlatform.mockReturnValue(CONST.PLATFORM.IOS);
        mockKeyboardShortcuts.clear();
        mockFocusableMenuItem.mockClear();
        mockScrollTo.mockClear();
    });

    it('keeps existing popovers keyboard-neutral when search is disabled', () => {
        const renderResult = render(
            <PopoverMenu
                isVisible
                shouldUseScrollView
                menuItems={[{text: 'Item', sentryLabel}]}
                onClose={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );

        expect(mockPopoverWithMeasuredContent.mock.calls.at(-1)?.[0].avoidKeyboard).toBe(false);
        expect(renderResult.UNSAFE_getByType(ScrollView).props.keyboardShouldPersistTaps).toBeUndefined();
        expect(renderResult.UNSAFE_getByType(ScrollView).props.scrollEventThrottle).toBeUndefined();
    });

    it('enables keyboard avoidance and persistent first-tap handling only for searchable popovers', () => {
        const renderResult = render(
            <PopoverMenu
                isVisible
                shouldUseScrollView
                menuItems={[{text: 'Item', sentryLabel}]}
                searchInputOptions={{label: 'Find a member', value: '', onChangeText: () => {}}}
                onClose={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );

        expect(screen.getByLabelText('Find a member')).toBeOnTheScreen();
        expect(mockPopoverWithMeasuredContent.mock.calls.at(-1)?.[0].avoidKeyboard).toBe(true);
        expect(renderResult.UNSAFE_getByType(ScrollView).props.keyboardShouldPersistTaps).toBe('always');
        expect(renderResult.UNSAFE_getByType(ScrollView).props.scrollEventThrottle).toBe(16);
    });

    it('shows the visually focused row while keeping focus synchronized to the search input', () => {
        // Given a searchable radio-button popover whose search input has focus
        render(
            <PopoverMenu
                isVisible
                shouldUseScrollView
                shouldShowRadioButton
                menuItems={[
                    {text: 'Item 1', sentryLabel},
                    {text: 'Item 2', sentryLabel},
                ]}
                searchInputOptions={{label: 'Find a member', value: '', onChangeText: () => {}}}
                onClose={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );

        // When Arrow Down moves the logical focus to the first result
        fireEvent(screen.getByLabelText('Find a member'), 'focus');
        const arrowDownShortcut = mockKeyboardShortcuts.get(CONST.KEYBOARD_SHORTCUTS.ARROW_DOWN.shortcutKey);
        expect(arrowDownShortcut?.isActive).toBe(true);
        act(() => arrowDownShortcut?.callback());

        // Then the result is visibly focused without moving actual focus away from the input
        const focusedItemProps = mockFocusableMenuItem.mock.calls.find(([props]) => props.focused)?.[0];
        expect(focusedItemProps).toEqual(expect.objectContaining({title: 'Item 1', shouldSyncFocus: false}));
    });

    it('scrolls a filtered result with preserved variable-height row measurements into view', () => {
        const initialMenuItems = [
            {text: 'Item 1', sentryLabel},
            {text: 'Item 2', sentryLabel},
            {text: 'Item 3', sentryLabel},
            {text: 'Item 4', sentryLabel},
        ];

        // Given measured rows of different heights in a searchable popover
        const renderResult = render(
            <PopoverMenu
                isVisible
                shouldUseScrollView
                menuItems={initialMenuItems}
                searchInputOptions={{label: 'Find a member', value: '', onChangeText: () => {}}}
                onClose={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );
        fireEvent(renderResult.UNSAFE_getByType(ScrollView), 'layout', {nativeEvent: {layout: {height: 100, width: 300, x: 0, y: 0}}});
        fireEvent(getRowLayoutContainer('PopoverMenuItem-Item 1'), 'layout', {nativeEvent: {layout: {height: 40, width: 300, x: 0, y: 0}}});
        fireEvent(getRowLayoutContainer('PopoverMenuItem-Item 2'), 'layout', {nativeEvent: {layout: {height: 60, width: 300, x: 0, y: 40}}});
        fireEvent(getRowLayoutContainer('PopoverMenuItem-Item 3'), 'layout', {nativeEvent: {layout: {height: 70, width: 300, x: 0, y: 100}}});

        // When filtering keeps the measured rows and Arrow Down reaches the first off-screen result
        renderResult.rerender(
            <PopoverMenu
                isVisible
                shouldUseScrollView
                menuItems={initialMenuItems.slice(0, 3)}
                searchInputOptions={{label: 'Find a member', value: 'Item', onChangeText: () => {}}}
                onClose={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );
        mockScrollTo.mockClear();
        act(() => mockKeyboardShortcuts.get(CONST.KEYBOARD_SHORTCUTS.ARROW_DOWN.shortcutKey)?.callback());
        act(() => mockKeyboardShortcuts.get(CONST.KEYBOARD_SHORTCUTS.ARROW_DOWN.shortcutKey)?.callback());

        // Then the list scrolls far enough to reveal the complete focused row
        expect(mockScrollTo).toHaveBeenLastCalledWith({y: 70, animated: false});
    });

    it('announces an arrow-focused row while the search input retains focus', () => {
        // Given a searchable popover with the search input focused
        mockGetPlatform.mockReturnValue(CONST.PLATFORM.WEB);
        render(
            <PopoverMenu
                isVisible
                shouldUseScrollView
                menuItems={[{text: 'Account name', sentryLabel, description: 'account@example.com'}]}
                searchInputOptions={{label: 'Find a member', value: '', onChangeText: () => {}}}
                onClose={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );
        fireEvent(screen.getByLabelText('Find a member'), 'focus');

        // When Arrow Down visually focuses the first result
        const arrowDownShortcut = mockKeyboardShortcuts.get(CONST.KEYBOARD_SHORTCUTS.ARROW_DOWN.shortcutKey);
        act(() => arrowDownShortcut?.callback());

        // Then the account is announced without moving focus away from the search input
        expect(mockUseAccessibilityAnnouncement).toHaveBeenLastCalledWith('Account name, account@example.com', true, {
            shouldAnnounceOnNative: false,
            shouldAnnounceOnWeb: true,
            announcementKey: 1,
            politeness: 'polite',
        });
        const focusedItemProps = mockFocusableMenuItem.mock.calls.find(([props]) => props.focused)?.[0];
        expect(focusedItemProps).toEqual(expect.objectContaining({title: 'Account name', shouldSyncFocus: false}));
    });

    it('does not announce a logical row when the search input is not focused', () => {
        // Given a searchable popover whose search input does not have focus
        mockGetPlatform.mockReturnValue(CONST.PLATFORM.WEB);
        render(
            <PopoverMenu
                isVisible
                shouldUseScrollView
                menuItems={[{text: 'Account name', sentryLabel, description: 'account@example.com'}]}
                searchInputOptions={{label: 'Find a member', value: '', onChangeText: () => {}}}
                onClose={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );

        // When Arrow Down focuses a row through the ordinary menu navigation path
        const arrowDownShortcut = mockKeyboardShortcuts.get(CONST.KEYBOARD_SHORTCUTS.ARROW_DOWN.shortcutKey);
        act(() => arrowDownShortcut?.callback());

        // Then no live announcement is emitted because real row focus provides the accessibility feedback
        expect(mockUseAccessibilityAnnouncement).toHaveBeenLastCalledWith('', false, {shouldAnnounceOnNative: false, shouldAnnounceOnWeb: true, announcementKey: 0, politeness: 'polite'});
    });

    it.each([
        {platform: CONST.PLATFORM.WEB, shouldUpdateFocusedIndex: false, expectedSelectedIndex: 1},
        {platform: CONST.PLATFORM.IOS, shouldUpdateFocusedIndex: false, expectedSelectedIndex: 0},
        {platform: CONST.PLATFORM.ANDROID, shouldUpdateFocusedIndex: false, expectedSelectedIndex: 0},
        {platform: CONST.PLATFORM.IOS, shouldUpdateFocusedIndex: true, expectedSelectedIndex: 1},
    ])('respects the searchable row focus policy on $platform with shouldUpdateFocusedIndex=$shouldUpdateFocusedIndex', ({platform, shouldUpdateFocusedIndex, expectedSelectedIndex}) => {
        // Given a searchable radio menu with a caller-controlled native focus policy
        mockGetPlatform.mockReturnValue(platform);
        const selectFirstItem = jest.fn();
        const selectSecondItem = jest.fn();
        render(
            <PopoverMenu
                isVisible
                shouldShowRadioButton
                shouldUpdateFocusedIndex={shouldUpdateFocusedIndex}
                menuItems={[
                    {text: 'Item 1', sentryLabel, isSelected: true, onSelected: selectFirstItem},
                    {text: 'Item 2', sentryLabel, onSelected: selectSecondItem},
                ]}
                searchInputOptions={{label: 'Find a member', value: '', onChangeText: () => {}}}
                onClose={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );

        // When the second row receives focus, exercise logical selection without a focused control intercepting Enter
        const secondItemProps = mockFocusableMenuItem.mock.calls.findLast(([props]) => props.title === 'Item 2')?.[0];
        expect(secondItemProps?.onFocus).toBeDefined();
        act(() => secondItemProps?.onFocus?.());
        act(() => mockKeyboardShortcuts.get(CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey)?.callback());

        // Then web tracks the focused row, while native honors the caller's opt-out
        expect(selectFirstItem).toHaveBeenCalledTimes(expectedSelectedIndex === 0 ? 1 : 0);
        expect(selectSecondItem).toHaveBeenCalledTimes(expectedSelectedIndex === 1 ? 1 : 0);
    });

    it.each([true, false])('lets a focused interactive control handle Enter in a searchable popover with shouldUpdateFocusedIndex=%s', (shouldUpdateFocusedIndex) => {
        // Given a searchable popover whose Clear button or account row has actual focus
        mockUseActiveElementRole.mockReturnValue(CONST.ROLE.BUTTON);

        // When the popover registers its Enter shortcut
        render(
            <PopoverMenu
                isVisible
                shouldUseScrollView
                shouldUpdateFocusedIndex={shouldUpdateFocusedIndex}
                menuItems={[{text: 'Item', sentryLabel}]}
                searchInputOptions={{label: 'Find a member', value: 'query', onChangeText: () => {}}}
                onClose={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );

        // Then the popover shortcut is inactive so Enter reaches the focused control
        expect(mockKeyboardShortcuts.get(CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey)?.isActive).toBe(false);
    });

    it('preserves the existing Enter shortcut behavior for non-searchable popovers', () => {
        // Given a non-searchable popover with a focused interactive element
        mockUseActiveElementRole.mockReturnValue(CONST.ROLE.BUTTON);

        // When the popover registers its Enter shortcut
        render(
            <PopoverMenu
                isVisible
                shouldUseScrollView
                menuItems={[{text: 'Item', sentryLabel}]}
                onClose={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );

        // Then the existing non-search popover behavior remains unchanged
        expect(mockKeyboardShortcuts.get(CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey)?.isActive).toBe(true);
    });

    it.each([
        {change: 'moves to a new index', keepsFocusedAction: true},
        {change: 'is removed', keepsFocusedAction: false},
    ])('handles Enter when the focused action $change in an open popover', ({keepsFocusedAction}) => {
        // Given an open chart menu with View on Spend focused by the keyboard while the chart loads
        mockGetPlatform.mockReturnValue(CONST.PLATFORM.WEB);
        const viewOnSpend = {text: 'View on Spend', key: CONST.SENTRY_LABEL.INSIGHTS.CHART_MENU_VIEW_ON_SPEND, sentryLabel, onSelected: jest.fn()};
        const exclude = {text: 'Exclude', key: CONST.SENTRY_LABEL.INSIGHTS.CHART_MENU_EXCLUDE, sentryLabel, onSelected: jest.fn()};
        const props = {isVisible: true, onClose: () => {}, anchorPosition, anchorRef};
        const {rerender} = render(
            <PopoverMenu
                {...props}
                menuItems={[viewOnSpend]}
            />,
        );
        act(() => mockKeyboardShortcuts.get(CONST.KEYBOARD_SHORTCUTS.ARROW_DOWN.shortcutKey)?.callback());
        expect(screen.getByTestId(`PopoverMenuItem-${viewOnSpend.text}`)).toHaveProp('accessibilityState', {selected: true});

        // When Exclude appears first and the user presses Enter
        rerender(
            <PopoverMenu
                {...props}
                menuItems={keepsFocusedAction ? [exclude, viewOnSpend] : [exclude]}
            />,
        );
        act(() => mockKeyboardShortcuts.get(CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey)?.callback());

        // Then Enter activates View on Spend only if that action is still present
        expect(viewOnSpend.onSelected).toHaveBeenCalledTimes(keepsFocusedAction ? 1 : 0);
        expect(exclude.onSelected).not.toHaveBeenCalled();
    });

    it('keeps positional focus for menu items that share a key', () => {
        // Given a menu whose bank account rows share a payment method key
        mockGetPlatform.mockReturnValue(CONST.PLATFORM.WEB);
        const bankAccountProps = {key: CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT, sentryLabel, shouldIgnoreKeyForRendering: true};
        const firstAccount = {...bankAccountProps, text: 'Bank account 1', onSelected: jest.fn()};
        const secondAccount = {...bankAccountProps, text: 'Bank account 2', onSelected: jest.fn()};
        const props = {isVisible: true, onClose: () => {}, anchorPosition, anchorRef};
        const {rerender} = render(
            <PopoverMenu
                {...props}
                menuItems={[firstAccount, secondAccount]}
            />,
        );
        const arrowDown = mockKeyboardShortcuts.get(CONST.KEYBOARD_SHORTCUTS.ARROW_DOWN.shortcutKey);
        act(() => {
            arrowDown?.callback();
            arrowDown?.callback();
        });

        // When another option appears after the focused account and the user presses Enter
        rerender(
            <PopoverMenu
                {...props}
                menuItems={[firstAccount, secondAccount, {text: 'Pay elsewhere', sentryLabel}]}
            />,
        );
        act(() => mockKeyboardShortcuts.get(CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey)?.callback());

        // Then the second account stays focused despite having the same key as the first
        expect(secondAccount.onSelected).toHaveBeenCalledTimes(1);
        expect(firstAccount.onSelected).not.toHaveBeenCalled();
    });

    it('lets the activated row handle Enter when its non-searchable popover does not synchronize the focused index', () => {
        const selectFirstItem = jest.fn();
        const selectSecondItem = jest.fn();

        // Given an account-switcher-style popover where actual row focus does not update the logical focused index
        mockUseActiveElementRole.mockReturnValue(CONST.ROLE.BUTTON);

        // When a different row receives the activation while the global Enter shortcut is disabled
        render(
            <PopoverMenu
                isVisible
                shouldUseScrollView
                shouldUpdateFocusedIndex={false}
                menuItems={[
                    {text: 'Item 1', sentryLabel, isSelected: true, onSelected: selectFirstItem},
                    {text: 'Item 2', sentryLabel, onSelected: selectSecondItem},
                ]}
                onClose={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );
        expect(mockKeyboardShortcuts.get(CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey)?.isActive).toBe(false);
        fireEvent.press(screen.getByTestId('PopoverMenuItem-Item 2'));

        // Then the activated row selects itself instead of the stale logically focused row
        expect(selectFirstItem).not.toHaveBeenCalled();
        expect(selectSecondItem).toHaveBeenCalledTimes(1);
    });

    it('ignores Enter on a disabled row, as a press on it does', () => {
        const selectEnabledItem = jest.fn();
        const selectDisabledItem = jest.fn();

        // Given a popover whose second row is disabled, such as an action that needs a connection
        render(
            <PopoverMenu
                isVisible
                shouldUseScrollView
                menuItems={[
                    {text: 'Item 1', sentryLabel, onSelected: selectEnabledItem},
                    {text: 'Item 2', sentryLabel, onSelected: selectDisabledItem, disabled: true},
                ]}
                onClose={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );

        // When the keyboard moves focus onto the disabled row and presses Enter
        act(() => mockKeyboardShortcuts.get(CONST.KEYBOARD_SHORTCUTS.ARROW_DOWN.shortcutKey)?.callback());
        act(() => mockKeyboardShortcuts.get(CONST.KEYBOARD_SHORTCUTS.ARROW_DOWN.shortcutKey)?.callback());
        act(() => mockKeyboardShortcuts.get(CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey)?.callback());

        // Then neither row's action runs
        expect(selectDisabledItem).not.toHaveBeenCalled();
        expect(selectEnabledItem).not.toHaveBeenCalled();
    });
});

describe('PopoverMenu integration — focus policy and close lifecycle', () => {
    const anchorRef = React.createRef<ComponentRef<typeof View>>();
    const anchorPosition = {horizontal: 0, vertical: 0};

    beforeEach(() => {
        mockPopoverWithMeasuredContent.mockReset();
        mockPopoverWithMeasuredContent.mockImplementation(() => {});
        mockClose.mockReset();
        mockGetPlatform.mockReturnValue(CONST.PLATFORM.IOS);
    });

    function getLatestMeasuredPopoverProps(): MockMeasuredPopoverProps {
        const props = mockPopoverWithMeasuredContent.mock.calls.at(-1)?.[0];
        if (!props) {
            throw new Error('PopoverWithMeasuredContent was not rendered');
        }
        return props;
    }

    function renderLifecycleMenu(menuItems: PopoverMenuItem[], onClose = jest.fn(), restoreFocusType?: RestoreFocusType, onItemSelected?: PopoverMenuProps['onItemSelected']) {
        render(
            <PopoverMenu
                isVisible
                restoreFocusType={restoreFocusType}
                menuItems={menuItems}
                onClose={onClose}
                onItemSelected={onItemSelected}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );
        return onClose;
    }

    it('runs an item that asks for the hide promise at the press, with a promise that settles once the menu has hidden', async () => {
        // Given an item that reads Onyx and so asks for the hide promise, which wins over the shouldCallAfterModalHide the dropdown wrappers set on every item, and a plain item
        const onAtPressSelected = jest.fn<void, [Promise<void> | undefined]>();
        const onPlainSelected = jest.fn<void, [Promise<void> | undefined]>();
        renderLifecycleMenu([
            {text: 'At Press', sentryLabel, shouldCallAfterModalHide: true, shouldPassMenuHidden: true, onSelected: onAtPressSelected},
            {text: 'Plain', sentryLabel, onSelected: onPlainSelected},
        ]);

        // When the user picks the item that asks for the hide promise
        fireEvent.press(screen.getByTestId('PopoverMenuItem-At Press'));

        // Then it runs at the press, and its promise closes the menu but stays pending while the menu is on screen
        expect(onAtPressSelected).toHaveBeenCalledTimes(1);
        const menuHidden = onAtPressSelected.mock.calls.at(0)?.[0];
        expect(menuHidden).toBeInstanceOf(Promise);
        expect(mockClose).toHaveBeenCalledTimes(1);
        const hasHidden = jest.fn();
        menuHidden?.then(hasHidden);
        await Promise.resolve();
        expect(hasHidden).not.toHaveBeenCalled();

        // When the menu has hidden
        await act(async () => {
            await mockClose.mock.calls.at(0)?.[0]?.();
        });

        // Then the promise settles
        expect(hasHidden).toHaveBeenCalledTimes(1);

        // When the user picks the plain item
        fireEvent.press(screen.getByTestId('PopoverMenuItem-Plain'));

        // Then it gets no promise, since it doesn't wait for the menu
        expect(onPlainSelected).toHaveBeenCalledWith();
    });

    it('leaves closing the menu to an item that runs at the press without asking for the hide promise', () => {
        // Given an item that keeps the menu open with a spinner (Delete while the bill is calculated), and one that closes the menu itself before opening a modal (Pay someone for a restricted copilot)
        const onKeepOpenSelected = jest.fn<void, [Promise<void> | undefined]>();
        const showNoAccessModal = jest.fn();
        const onSelfClosingSelected = jest.fn<void, [Promise<void> | undefined]>(() => mockClose(showNoAccessModal, undefined, undefined));
        renderLifecycleMenu([
            {text: 'Keep Open', sentryLabel, shouldCallAfterModalHide: false, shouldKeepModalOpen: true, onSelected: onKeepOpenSelected},
            {text: 'Self Closing', sentryLabel, shouldCallAfterModalHide: false, onSelected: onSelfClosingSelected},
        ]);

        // When the user picks the item that keeps the menu open
        fireEvent.press(screen.getByTestId('PopoverMenuItem-Keep Open'));

        // Then it runs at the press, and the menu isn't closed under its spinner
        expect(onKeepOpenSelected).toHaveBeenCalledWith();
        expect(mockClose).not.toHaveBeenCalled();

        // When the user picks the item that closes the menu itself
        fireEvent.press(screen.getByTestId('PopoverMenuItem-Self Closing'));

        // Then only its own close runs, so its modal still waits for the menu to hide
        expect(onSelfClosingSelected).toHaveBeenCalledWith();
        expect(mockClose).toHaveBeenCalledTimes(1);
        expect(mockClose).toHaveBeenCalledWith(showNoAccessModal, undefined, undefined);
    });

    it('commits DELETE focus policy before close and invokes marked action after hide', () => {
        const order: string[] = [];
        const onSelected = jest.fn(() => {
            order.push('selected');
        });
        const onItemSelected = jest.fn(() => order.push('visibility-change'));
        mockPopoverWithMeasuredContent.mockImplementation((props) => {
            if (props.restoreFocusType !== CONST.MODAL.RESTORE_FOCUS_TYPE.DELETE) {
                return;
            }
            order.push('delete-policy');
        });
        mockClose.mockImplementation((callback, isNavigating, shouldCloseAllModals) => {
            order.push('close');
            expect(callback).toEqual(expect.any(Function));
            expect(isNavigating).toBeUndefined();
            expect(shouldCloseAllModals).toBe(true);
        });

        renderLifecycleMenu(
            [
                {
                    text: 'Delete',
                    sentryLabel,
                    shouldCallAfterModalHide: true,
                    shouldCloseAllModals: true,
                    shouldSkipFocusRestore: true,
                    onSelected,
                },
            ],
            jest.fn(),
            undefined,
            onItemSelected,
        );

        fireEvent.press(screen.getByTestId('PopoverMenuItem-Delete'));

        const deletePolicyIndex = order.indexOf('delete-policy');
        const visibilityChangeIndex = order.indexOf('visibility-change');
        const closeIndex = order.indexOf('close');
        expect(visibilityChangeIndex).toBeGreaterThanOrEqual(0);
        expect(deletePolicyIndex).toBeGreaterThanOrEqual(0);
        expect(closeIndex).toBeGreaterThan(deletePolicyIndex);
        expect(getLatestMeasuredPopoverProps().shouldEnableNewFocusManagement).toBe(true);
        expect(onSelected).not.toHaveBeenCalled();

        const onModalClose = mockClose.mock.calls.at(0)?.[0];
        act(() => {
            onModalClose?.();
        });
        expect(onSelected).toHaveBeenCalledTimes(1);
        expect(order.indexOf('close')).toBeLessThan(order.indexOf('selected'));
    });

    it('preserves default focus policy for ordinary selection and dismissal', () => {
        const onSelected = jest.fn();
        const onClose = renderLifecycleMenu([
            {
                text: 'Delete marked',
                sentryLabel,
                shouldCallAfterModalHide: true,
                shouldSkipFocusRestore: true,
                onSelected: jest.fn(),
            },
            {
                text: 'Ordinary',
                sentryLabel,
                shouldCallAfterModalHide: true,
                onSelected,
            },
        ]);

        fireEvent.press(screen.getByTestId('PopoverMenuItem-Ordinary'));

        expect(getLatestMeasuredPopoverProps().restoreFocusType).toBeUndefined();
        expect(getLatestMeasuredPopoverProps().shouldEnableNewFocusManagement).toBe(true);
        expect(mockClose).toHaveBeenCalledTimes(1);
        expect(onSelected).not.toHaveBeenCalled();

        const onModalClose = mockClose.mock.calls.at(0)?.[0];
        act(() => {
            onModalClose?.();
        });
        expect(onSelected).toHaveBeenCalledTimes(1);

        const dismissProps = getLatestMeasuredPopoverProps();
        act(() => dismissProps.onClose?.());
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(dismissProps.restoreFocusType).toBeUndefined();
    });

    it.each([CONST.MODAL.RESTORE_FOCUS_TYPE.PRESERVE, CONST.MODAL.RESTORE_FOCUS_TYPE.DELETE])(
        'keeps caller-driven restoreFocusType updates visible to the close lifecycle: %s',
        (nextRestoreFocusType) => {
            const onSelected = jest.fn();
            const menuItems: PopoverMenuItem[] = [{text: 'Caller option', sentryLabel, onSelected}];

            const {rerender} = render(
                <PopoverMenu
                    isVisible
                    menuItems={menuItems}
                    onItemSelected={() => {}}
                    onClose={() => {}}
                    anchorPosition={anchorPosition}
                    anchorRef={anchorRef}
                />,
            );
            fireEvent.press(screen.getByTestId('PopoverMenuItem-Caller option'));

            rerender(
                <PopoverMenu
                    isVisible={false}
                    restoreFocusType={nextRestoreFocusType}
                    menuItems={menuItems}
                    onItemSelected={() => {}}
                    onClose={() => {}}
                    anchorPosition={anchorPosition}
                    anchorRef={anchorRef}
                />,
            );

            expect(getLatestMeasuredPopoverProps().restoreFocusType).toBe(nextRestoreFocusType);
            expect(onSelected).toHaveBeenCalledTimes(1);
        },
    );

    it('clears a stale marked override on modal hide and restores the caller policy', () => {
        const menuItems: PopoverMenuItem[] = [
            {
                text: 'Delete',
                sentryLabel,
                shouldCallAfterModalHide: true,
                shouldSkipFocusRestore: true,
                onSelected: jest.fn(),
            },
        ];
        const {rerender} = render(
            <PopoverMenu
                isVisible
                restoreFocusType={CONST.MODAL.RESTORE_FOCUS_TYPE.PRESERVE}
                menuItems={menuItems}
                onClose={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );

        fireEvent.press(screen.getByTestId('PopoverMenuItem-Delete'));
        expect(getLatestMeasuredPopoverProps().restoreFocusType).toBe(CONST.MODAL.RESTORE_FOCUS_TYPE.DELETE);

        rerender(
            <PopoverMenu
                isVisible={false}
                restoreFocusType={CONST.MODAL.RESTORE_FOCUS_TYPE.PRESERVE}
                menuItems={menuItems}
                onClose={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );
        act(() => getLatestMeasuredPopoverProps().onModalHide?.());
        expect(getLatestMeasuredPopoverProps().restoreFocusType).toBe(CONST.MODAL.RESTORE_FOCUS_TYPE.PRESERVE);
    });

    it('does not close or override focus for a keep-open selection', () => {
        const onSelected = jest.fn();

        renderLifecycleMenu([
            {
                text: 'Keep open',
                sentryLabel,
                shouldCloseModalOnSelect: false,
                shouldSkipFocusRestore: true,
                onSelected,
            },
        ]);

        fireEvent.press(screen.getByTestId('PopoverMenuItem-Keep open'));

        expect(mockClose).not.toHaveBeenCalled();
        expect(onSelected).toHaveBeenCalledTimes(1);
        expect(getLatestMeasuredPopoverProps().restoreFocusType).toBeUndefined();
    });

    it('releases only its acquired suppression after the marked modal really hides', () => {
        const menuItems: PopoverMenuItem[] = [
            {
                text: 'Delete',
                sentryLabel,
                shouldCallAfterModalHide: true,
                shouldSkipFocusRestore: true,
                onSelected: jest.fn(),
            },
        ];
        const {rerender} = render(
            <PopoverMenu
                isVisible
                menuItems={menuItems}
                onClose={() => {}}
                onItemSelected={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );

        fireEvent.press(screen.getByTestId('PopoverMenuItem-Delete'));
        expect(getShouldSuppressBackgroundInputFocus()).toBe(true);

        rerender(
            <PopoverMenu
                isVisible={false}
                menuItems={menuItems}
                onClose={() => {}}
                onItemSelected={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );
        act(() => getLatestMeasuredPopoverProps().onModalHide?.());

        expect(getShouldSuppressBackgroundInputFocus()).toBe(false);
    });

    it('keeps suppression through a stale hide after reopen and releases it after the real hide', () => {
        const menuItems: PopoverMenuItem[] = [
            {
                text: 'Delete',
                sentryLabel,
                shouldCallAfterModalHide: true,
                shouldSkipFocusRestore: true,
                onSelected: jest.fn(),
            },
        ];
        const renderMenu = (isVisible: boolean) => (
            <PopoverMenu
                isVisible={isVisible}
                menuItems={menuItems}
                onClose={() => {}}
                onItemSelected={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />
        );
        const {rerender} = render(renderMenu(true));

        fireEvent.press(screen.getByTestId('PopoverMenuItem-Delete'));
        expect(getShouldSuppressBackgroundInputFocus()).toBe(true);

        rerender(renderMenu(false));
        rerender(renderMenu(true));
        act(() => getLatestMeasuredPopoverProps().onModalHide?.());
        expect(getShouldSuppressBackgroundInputFocus()).toBe(true);

        rerender(renderMenu(false));
        act(() => getLatestMeasuredPopoverProps().onModalHide?.());
        expect(getShouldSuppressBackgroundInputFocus()).toBe(false);
    });

    it('releases acquired suppression when the popover unmounts before modal hide', () => {
        const {unmount} = render(
            <PopoverMenu
                isVisible
                menuItems={[
                    {
                        text: 'Delete',
                        sentryLabel,
                        shouldCallAfterModalHide: true,
                        shouldSkipFocusRestore: true,
                        onSelected: jest.fn(),
                    },
                ]}
                onClose={() => {}}
                onItemSelected={() => {}}
                anchorPosition={anchorPosition}
                anchorRef={anchorRef}
            />,
        );

        fireEvent.press(screen.getByTestId('PopoverMenuItem-Delete'));
        expect(getShouldSuppressBackgroundInputFocus()).toBe(true);

        unmount();
        expect(getShouldSuppressBackgroundInputFocus()).toBe(false);
    });

    it('keeps legacy focus management for a marked option in the non-iOS hook', () => {
        const menuItem = {
            text: 'Delete',
            sentryLabel,
            shouldCallAfterModalHide: true,
            shouldSkipFocusRestore: true,
            onSelected: jest.fn(),
        };
        const {result} = renderHook(() =>
            useNoopPopoverMenuFocusManagement({
                isVisible: true,
                menuItems: [menuItem],
            }),
        );

        expect(result.current.effectiveRestoreFocusType).toBeUndefined();
        expect(result.current.shouldUseNewFocusManagement).toBe(false);
        expect(result.current.prepareForSelection(menuItem)).toBe(false);
    });

    it('applies DELETE focus policy to a marked nested submenu item', () => {
        mockClose.mockImplementation(() => {});

        renderLifecycleMenu([
            {
                text: 'Actions',
                sentryLabel,
                subMenuItems: [
                    {
                        text: 'Delete nested',
                        sentryLabel,
                        shouldCallAfterModalHide: true,
                        shouldSkipFocusRestore: true,
                        onSelected: jest.fn(),
                    },
                ],
            },
        ]);

        fireEvent.press(screen.getByTestId('PopoverMenuItem-Actions'));
        fireEvent.press(screen.getByTestId('PopoverMenuItem-Delete nested'));

        expect(getLatestMeasuredPopoverProps().restoreFocusType).toBe(CONST.MODAL.RESTORE_FOCUS_TYPE.DELETE);
        expect(mockClose).toHaveBeenCalledTimes(1);
    });
});
