import {act, fireEvent, render, screen} from '@testing-library/react-native';

import VerticalBarActionItems from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/VerticalBarActionItems/index.ios';
import {addVerticalBarBackButton} from '@libs/Navigation/verticalBarHost';

import type * as ReactNavigationNative from '@react-navigation/native';
import type {NavigationProp, ParamListBase} from '@react-navigation/native';
import type {NativeStackNavigationOptions} from '@react-navigation/native-stack';
import type ReactNative from 'react-native';

import React from 'react';

type BarOptions = Pick<NativeStackNavigationOptions, 'headerShown' | 'unstable_headerRightItems'>;

const mockScanButtonTestID = 'scan-button';
const mockCreateButtonTestID = 'create-button';

const mockSetOptions = jest.fn<void, [BarOptions]>();
const mockStartQuickScan = jest.fn();
// The navigation of the screen that holds the tabs. Its bar is shared with the back button, which finds it by this object.
const mockNavigation = {setOptions: mockSetOptions, getParent: () => undefined, isFocused: () => true, addListener: () => () => {}};
let mockWindow = {windowWidth: 951, windowHeight: 669};
let mockDoesCreateItemFitAboveKeyboard = true;
const createButtonRef = {current: null};

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigationNative>('@react-navigation/native'),
    useNavigation: () => mockNavigation,
    useIsFocused: () => true,
}));
jest.mock('@hooks/useWindowDimensions', () => () => mockWindow);
jest.mock('@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/VerticalBarActionItems/useVerticalBarItemFitsAboveKeyboard', () => () => mockDoesCreateItemFitAboveKeyboard);
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@pages/inbox/sidebar/FABPopoverContent/useScanActions', () => () => ({startQuickScan: mockStartQuickScan}));
jest.mock('@components/VerticalBarBackButton', () => () => null);
// The buttons stand in for the floating ones, which need Onyx and a navigator. The items only have to hold them.
jest.mock('@components/FloatingCameraButton', () => {
    const MockReact = jest.requireActual<typeof React>('react');
    const {View} = jest.requireActual<typeof ReactNative>('react-native');
    return () => MockReact.createElement(View, {testID: mockScanButtonTestID});
});
jest.mock('@pages/inbox/sidebar/FABPopoverContent/FABButtons', () => {
    const MockReact = jest.requireActual<typeof React>('react');
    const {Pressable} = jest.requireActual<typeof ReactNative>('react-native');
    return ({onPress, isActive}: {onPress: () => void; isActive: boolean}) =>
        MockReact.createElement(Pressable, {testID: mockCreateButtonTestID, onPress, accessibilityState: {expanded: isActive}});
});

/** The options the screen has after every call so far, merged as React Navigation merges them. */
function getOptions(): BarOptions {
    const options: BarOptions = {};
    for (const [update] of mockSetOptions.mock.calls) {
        Object.assign(options, update);
    }
    return options;
}

/** The button each bar item of the screen holds, in the order UIKit would stack the items. */
function getBarItemButtons() {
    const items = getOptions().unstable_headerRightItems?.({canGoBack: false}) ?? [];
    return items.map((item) => {
        if (item.type !== 'custom') {
            return item.type;
        }
        const {unmount} = render(item.element);
        const button = [mockScanButtonTestID, mockCreateButtonTestID].find((testID) => !!screen.queryByTestId(testID));
        unmount();
        return button;
    });
}

/** The create button of the bar, rendered as UIKit would hold it. */
function renderCreateButton() {
    const createItem = getOptions().unstable_headerRightItems?.({canGoBack: false}).at(-1);
    if (createItem?.type !== 'custom') {
        throw new Error('The bar has no create button');
    }
    render(createItem.element);
    return screen.getByTestId(mockCreateButtonTestID);
}

describe('VerticalBarActionItems', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockDoesCreateItemFitAboveKeyboard = true;
        mockWindow = {windowWidth: 951, windowHeight: 669};
    });

    it.each([
        ['open in landscape, whose bar is as tall as its 669pt window', {windowWidth: 951, windowHeight: 669}],
        ['folded in portrait, whose bar is as tall as its 678pt window', {windowWidth: 466, windowHeight: 678}],
    ])('gives the screen the scan button over the create button on a phone %s, and takes both away with the header once it is gone', (_, window) => {
        // Given a vertical bar tall enough for both buttons above the tab column
        mockWindow = window;

        // When the items are set, and then the tab bar leaves the vertical bar
        const {unmount} = render(
            <VerticalBarActionItems
                createButtonRef={createButtonRef}
                onCreateButtonPress={() => {}}
            />,
        );
        const buttons = getBarItemButtons();
        const wasHeaderShown = getOptions().headerShown;
        unmount();

        // Then the items held the floating buttons themselves, scan over create as they float, in a bar UIKit shows, and
        // the screen is left with a hidden header that has no items
        expect(buttons).toEqual([mockScanButtonTestID, mockCreateButtonTestID]);
        expect(wasHeaderShown).toBe(true);
        expect(getOptions().headerShown).toBe(false);
        expect(getOptions().unstable_headerRightItems).toBeUndefined();
    });

    it('gives the screen only the create button on a phone folded in landscape', () => {
        // Given the cover panel of the iPhone Duo in landscape, whose 466pt bar has room for one item above the tab column
        mockWindow = {windowWidth: 678, windowHeight: 466};

        // When the items are set
        render(
            <VerticalBarActionItems
                createButtonRef={createButtonRef}
                onCreateButtonPress={() => {}}
            />,
        );

        // Then the create button is the only item, because UIKit would draw a second one over the tab column
        expect(getBarItemButtons()).toEqual([mockCreateButtonTestID]);
    });

    it('takes the buttons out while a tab screen has a back button in the bar, which stays shown for either', () => {
        // Given the create and scan buttons in the vertical bar of a phone that is open
        render(
            <VerticalBarActionItems
                createButtonRef={createButtonRef}
                onCreateButtonPress={() => {}}
            />,
        );
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The bar is only given options here.
        const barNavigation = mockNavigation as unknown as NavigationProp<ParamListBase>;

        // When a header of a tab screen puts its back button in the bar, and then takes it away again
        let removeBackButton = () => {};
        act(() => {
            removeBackButton = addVerticalBarBackButton(barNavigation, () => {});
        });
        const buttonsBesideBackButton = getBarItemButtons();
        act(() => removeBackButton());

        // Then the back button had the bar to itself, the buttons are back once it is gone, and the bar was shown throughout
        expect(buttonsBesideBackButton).toEqual([]);
        expect(getBarItemButtons()).toEqual([mockScanButtonTestID, mockCreateButtonTestID]);
        expect(mockSetOptions).not.toHaveBeenCalledWith(expect.objectContaining({headerShown: false}));
    });
    it('puts one menu of both actions in place of the buttons while they do not fit above a keyboard, and gives the buttons back once they do', () => {
        // Given the create and scan buttons in the vertical bar of a phone that is open
        const onCreateButtonPress = jest.fn();
        const {rerender} = render(
            <VerticalBarActionItems
                createButtonRef={createButtonRef}
                onCreateButtonPress={onCreateButtonPress}
            />,
        );

        // When a keyboard opens that reaches the create button, both actions of the menu are picked, and the keyboard leaves
        mockDoesCreateItemFitAboveKeyboard = false;
        rerender(
            <VerticalBarActionItems
                createButtonRef={createButtonRef}
                onCreateButtonPress={onCreateButtonPress}
            />,
        );
        const itemsBesideKeyboard = getOptions().unstable_headerRightItems?.({canGoBack: false}) ?? [];
        const menuItem = itemsBesideKeyboard.at(0);
        const actions = menuItem?.type === 'menu' ? menuItem.menu.items : [];
        for (const action of actions) {
            if (action.type === 'action') {
                action.onPress();
            }
        }
        mockDoesCreateItemFitAboveKeyboard = true;
        rerender(
            <VerticalBarActionItems
                createButtonRef={createButtonRef}
                onCreateButtonPress={onCreateButtonPress}
            />,
        );

        // Then the bar held a single menu beside the keyboard, because UIKit would fold the buttons into a "more" button
        // that does nothing for custom views. Its actions did what the buttons do, create first as it is the one under
        // the finger, and the buttons are back once the keyboard is gone
        expect(itemsBesideKeyboard.map((item) => item.type)).toEqual(['menu']);
        expect(actions.map((action) => action.label)).toEqual(['common.create', 'sidebarScreen.fabScanReceiptExplained']);
        expect(onCreateButtonPress).toHaveBeenCalledTimes(1);
        expect(mockStartQuickScan).toHaveBeenCalledTimes(1);
        expect(getBarItemButtons()).toEqual([mockScanButtonTestID, mockCreateButtonTestID]);
    });

    it('runs the latest press handler from the create button without setting the items again', () => {
        // Given the buttons in the vertical bar, whose create button got its handler on the first render
        const firstHandler = jest.fn();
        const latestHandler = jest.fn();
        const {rerender} = render(
            <VerticalBarActionItems
                createButtonRef={createButtonRef}
                onCreateButtonPress={firstHandler}
            />,
        );
        const optionsUpdates = mockSetOptions.mock.calls.length;

        // When the handler changes, as it does on every render of the tab bar, and the button is pressed
        rerender(
            <VerticalBarActionItems
                createButtonRef={createButtonRef}
                onCreateButtonPress={latestHandler}
            />,
        );
        fireEvent.press(renderCreateButton());

        // Then the press runs the latest handler, and the items were not set again, which would make UIKit lay them out again
        expect(latestHandler).toHaveBeenCalledTimes(1);
        expect(firstHandler).not.toHaveBeenCalled();
        expect(mockSetOptions).toHaveBeenCalledTimes(optionsUpdates);
    });
});
