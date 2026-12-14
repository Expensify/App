import {act, fireEvent, render, renderHook, screen} from '@testing-library/react-native';

import useThemeStyles from '@hooks/useThemeStyles';

import type * as BrowserModule from '@libs/Browser';

import FABFocusableMenuItem from '@pages/inbox/sidebar/FABPopoverContent/FABFocusableMenuItem';
import FABPopoverMenu from '@pages/inbox/sidebar/FABPopoverContent/FABPopoverMenu';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

const MENU_CONTENT_TEST_ID = 'menu-content';
const ITEM_TITLE = 'New chat';

// The popover and the focus trap only wrap the menu, so they render their children directly and the test sees the menu layout.
jest.mock(
    '@components/PopoverWithMeasuredContent',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/FocusTrap/FocusTrapForModal',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);

// The hook echoes the padding it is asked for, without a safe-area inset, so the test can read the padding the menu requests.
jest.mock('@hooks/useBottomSafeSafeAreaPaddingStyle', () => ({style, additionalPaddingBottom}: {style: StyleProp<ViewStyle>; additionalPaddingBottom: number}) => [
    style,
    {paddingBottom: additionalPaddingBottom},
]);

let mockShouldUseNarrowLayout = false;
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: mockShouldUseNarrowLayout}));

// The test runs the close callback itself, standing in for the menu finishing its hide animation
const mockClose = jest.fn<void, [(() => void | Promise<void>)?]>();
jest.mock('@libs/actions/Modal', () => ({close: (onModalCloseCallback?: () => void | Promise<void>) => mockClose(onModalCloseCallback)}));

let mockIsSafari = false;
jest.mock('@libs/Browser', () => ({...jest.requireActual<typeof BrowserModule>('@libs/Browser'), isSafari: () => mockIsSafari}));

/** Renders the menu with one FAB item and presses it, as the user does */
function pressItemInMenu(itemProps: {shouldCallAfterModalHide?: boolean; shouldPassMenuHidden?: boolean}) {
    const onClose = jest.fn();
    const onPress = jest.fn<void, [Promise<void>?]>();
    render(
        <FABPopoverMenu
            isVisible
            onClose={onClose}
            anchorRef={{current: null}}
        >
            <FABFocusableMenuItem
                itemId={CONST.FAB_MENU_ITEM_IDS.NEW_CHAT}
                title={ITEM_TITLE}
                sentryLabel={CONST.SENTRY_LABEL.FAB_MENU.START_CHAT}
                onPress={onPress}
                shouldCallAfterModalHide={itemProps.shouldCallAfterModalHide}
                shouldPassMenuHidden={itemProps.shouldPassMenuHidden}
            />
        </FABPopoverMenu>,
    );
    fireEvent.press(screen.getByText(ITEM_TITLE), {nativeEvent: {}});
    return {onClose, onPress};
}

function runCloseCallback() {
    expect(mockClose).toHaveBeenCalledTimes(1);
    return mockClose.mock.calls.at(0)?.[0]?.();
}

function renderMenu(shouldShowIconTiles: boolean) {
    const anchorRef = {current: null};
    render(
        <FABPopoverMenu
            isVisible
            onClose={jest.fn()}
            anchorRef={anchorRef}
            shouldShowIconTiles={shouldShowIconTiles}
        >
            <View testID={MENU_CONTENT_TEST_ID} />
        </FABPopoverMenu>,
    );

    // The content wrapper holds the padding, and two levels above it sits the container that sets the width of the menu
    const contentWrapper = screen.getByTestId(MENU_CONTENT_TEST_ID).parent?.parent;
    return {contentWrapper, container: contentWrapper?.parent?.parent};
}

describe('FABPopoverMenu', () => {
    const {result} = renderHook(() => useThemeStyles());

    beforeEach(() => {
        mockShouldUseNarrowLayout = false;
    });

    it.each([
        ['wide', false],
        ['narrow', true],
    ])('pads the menu by 12px above and below the rows on a %s layout when icon tiles are on', (_layout, shouldUseNarrowLayout) => {
        // Given the menu shows icon tiles on a narrow (mobile) or wide (web) layout
        mockShouldUseNarrowLayout = shouldUseNarrowLayout;

        // When the menu is rendered
        const {contentWrapper} = renderMenu(true);

        // Then the rows get the same 12px space above and below them as in the design, on every layout
        expect(contentWrapper).toHaveStyle({paddingTop: variables.flatNavigationBarCreateMenuPaddingVertical, paddingBottom: variables.flatNavigationBarCreateMenuPaddingVertical});
    });

    it.each([
        ['wide', false, 8],
        ['narrow', true, 16],
    ])('keeps the old padding on a %s layout when icon tiles are off', (_layout, shouldUseNarrowLayout, expectedPadding) => {
        // Given the menu does not show icon tiles, as for users without the flat nav beta
        mockShouldUseNarrowLayout = shouldUseNarrowLayout;

        // When the menu is rendered
        const {contentWrapper} = renderMenu(false);

        // Then the padding stays as before, so the menu without the beta does not change
        expect(contentWrapper).toHaveStyle({paddingTop: expectedPadding, paddingBottom: expectedPadding});
    });

    it('narrows the menu to the design width on a wide layout when icon tiles are on', () => {
        // Given the menu shows icon tiles on a wide layout
        // When the menu is rendered
        const {container} = renderMenu(true);

        // Then the menu is 300px wide, as in the design
        expect(container).toHaveStyle({width: variables.flatNavigationBarCreateMenuWidth});
    });

    it('keeps the old menu width on a wide layout when icon tiles are off', () => {
        // Given the menu does not show icon tiles, as for users without the flat nav beta
        // When the menu is rendered
        const {container} = renderMenu(false);

        // Then the menu keeps the width it had before
        expect(container).toHaveStyle({width: result.current.createMenuContainer.width});
    });

    describe('pressing an item', () => {
        beforeEach(() => {
            mockClose.mockClear();
            mockIsSafari = false;
        });

        it('runs an item that waits for the menu only once the menu has hidden on a narrow layout', () => {
            // Given a narrow layout outside Safari, where the menu runs an item only after it hides, so a modal the item opens isn't lost on iOS (#47341)
            mockShouldUseNarrowLayout = true;

            // When the user presses an item that asks to wait for the menu
            const {onClose, onPress} = pressItemInMenu({shouldCallAfterModalHide: true});

            // Then the menu starts closing, and the item doesn't run while the menu is still on screen
            expect(onClose).toHaveBeenCalledTimes(1);
            expect(mockClose).toHaveBeenCalledTimes(1);
            expect(onPress).not.toHaveBeenCalled();

            // When the menu has hidden
            runCloseCallback();

            // Then the item runs once, with nothing passed to it
            expect(onPress).toHaveBeenCalledTimes(1);
            expect(onPress).toHaveBeenCalledWith();
        });

        it('runs an item with shouldPassMenuHidden at the press on a narrow layout, with a menuHidden that settles once the menu has hidden', async () => {
            // Given a narrow layout outside Safari and an item that reads Onyx at the press, so it sets shouldPassMenuHidden
            mockShouldUseNarrowLayout = true;

            // When the user presses the item
            const {onClose, onPress} = pressItemInMenu({shouldCallAfterModalHide: true, shouldPassMenuHidden: true});

            // Then the menu starts closing, and the item runs at the press with a menuHidden that stays pending while the menu is on screen
            expect(onClose).toHaveBeenCalledTimes(1);
            expect(onPress).toHaveBeenCalledTimes(1);
            const menuHidden = onPress.mock.calls.at(0)?.[0];
            expect(menuHidden).toBeInstanceOf(Promise);
            const hasHidden = jest.fn();
            menuHidden?.then(hasHidden);
            await Promise.resolve();
            expect(hasHidden).not.toHaveBeenCalled();

            // When the menu has hidden
            await act(async () => {
                await runCloseCallback();
            });

            // Then menuHidden settles, so the item can go on and act
            expect(hasHidden).toHaveBeenCalledTimes(1);
        });

        it.each([
            ['Safari', true, true, false],
            ['Safari, with shouldPassMenuHidden', true, true, true],
            ['a wide layout', false, false, false],
            ['a wide layout, with shouldPassMenuHidden', false, false, true],
        ])('runs the item at the press with nothing to wait for on %s', (_case, isSafariBrowser, shouldUseNarrowLayout, shouldPassMenuHidden) => {
            // Given Safari, where an item runs during the tap so file pickers keep the user gesture (#47991), or a wide layout, where items never waited
            mockIsSafari = isSafariBrowser;
            mockShouldUseNarrowLayout = shouldUseNarrowLayout;

            // When the user presses an item that waits for the menu only on a narrow layout, as every FAB item does
            const {onPress} = pressItemInMenu({shouldCallAfterModalHide: shouldUseNarrowLayout, shouldPassMenuHidden});

            // Then it runs at the press with nothing passed to it, and the menu's close callback isn't used
            expect(onPress).toHaveBeenCalledTimes(1);
            expect(onPress).toHaveBeenCalledWith();
            expect(mockClose).not.toHaveBeenCalled();
        });
    });
});
