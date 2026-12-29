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
// The navigation of the screen that holds the tabs. Its bar is shared with the back button, which finds it by this object.
const mockNavigation = {setOptions: mockSetOptions, getParent: () => undefined, isFocused: () => true, addListener: () => () => {}};
let mockWindow = {windowWidth: 951, windowHeight: 669};
let mockIsKeyboardActive = false;
const createButtonRef = {current: null};
const BACK_BUTTON_APPEARANCE = {accessibilityLabel: 'Back', arrowImageName: 'VerticalBarBackArrowDark', tintColor: '#224F41'};

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigationNative>('@react-navigation/native'),
    useNavigation: () => mockNavigation,
    useIsFocused: () => true,
}));
jest.mock('@hooks/useWindowDimensions', () => () => mockWindow);
jest.mock('@hooks/useKeyboardState', () => () => ({isKeyboardActive: mockIsKeyboardActive}));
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
        mockWindow = {windowWidth: 951, windowHeight: 669};
        mockIsKeyboardActive = false;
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
                isOnTopAndSettled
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
                isOnTopAndSettled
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
                isOnTopAndSettled
            />,
        );
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The bar is only given options here.
        const barNavigation = mockNavigation as unknown as NavigationProp<ParamListBase>;

        // When a header of a tab screen puts its back button in the bar, and then takes it away again
        let removeBackButton = () => {};
        act(() => {
            removeBackButton = addVerticalBarBackButton(barNavigation, () => {}, BACK_BUTTON_APPEARANCE);
        });
        const buttonsBesideBackButton = getBarItemButtons();
        act(() => removeBackButton());

        // Then the back button had the bar to itself, the buttons are back once it is gone, and the bar was shown throughout
        expect(buttonsBesideBackButton).toEqual([]);
        expect(getBarItemButtons()).toEqual([mockScanButtonTestID, mockCreateButtonTestID]);
        expect(mockSetOptions).not.toHaveBeenCalledWith(expect.objectContaining({headerShown: false}));
    });

    it('leaves only the create button on a phone folded in portrait while a keyboard is open, and gives the scan button back once it closes', () => {
        // Given the create and scan buttons in the vertical bar of the iPhone Duo's cover panel in portrait
        mockWindow = {windowWidth: 466, windowHeight: 678};
        const {rerender} = render(
            <VerticalBarActionItems
                createButtonRef={createButtonRef}
                onCreateButtonPress={() => {}}
                isOnTopAndSettled
            />,
        );

        // When a keyboard opens, and then closes again
        mockIsKeyboardActive = true;
        rerender(
            <VerticalBarActionItems
                createButtonRef={createButtonRef}
                onCreateButtonPress={() => {}}
                isOnTopAndSettled
            />,
        );
        const buttonsWithKeyboard = getBarItemButtons();
        mockIsKeyboardActive = false;
        rerender(
            <VerticalBarActionItems
                createButtonRef={createButtonRef}
                onCreateButtonPress={() => {}}
                isOnTopAndSettled
            />,
        );

        // Then the bar held only the create button while the keyboard was open, because UIKit would otherwise fold both
        // into its own "more" button, which does nothing for custom views, and both buttons are back once it closed
        expect(buttonsWithKeyboard).toEqual([mockCreateButtonTestID]);
        expect(getBarItemButtons()).toEqual([mockScanButtonTestID, mockCreateButtonTestID]);
    });

    it('keeps both buttons on a phone open in landscape while a keyboard is open', () => {
        // Given the iPhone Duo open in landscape, whose taller bar has room for both buttons beside any keyboard
        mockWindow = {windowWidth: 951, windowHeight: 669};
        mockIsKeyboardActive = true;

        // When the items are set while a keyboard is open
        render(
            <VerticalBarActionItems
                createButtonRef={createButtonRef}
                onCreateButtonPress={() => {}}
                isOnTopAndSettled
            />,
        );

        // Then both buttons stay, because UIKit never folds them there
        expect(getBarItemButtons()).toEqual([mockScanButtonTestID, mockCreateButtonTestID]);
    });

    it.each([
        ['hides the glass UIKit draws behind the create button while the tabs are settled on top', true],
        ['lets UIKit draw its glass behind the create button while the tabs are covered or moving', false],
    ])('%s', (_, isOnTopAndSettled) => {
        // Given whether the screen with the tabs is on top and settled, which the tab bar's buttons keep track of

        // When the items are set
        render(
            <VerticalBarActionItems
                createButtonRef={createButtonRef}
                onCreateButtonPress={() => {}}
                isOnTopAndSettled={isOnTopAndSettled}
            />,
        );

        // Then only the create button follows it. UIKit's glass makes the items morph when a screen over the tabs opens
        // or closes, and at rest it would react to a press. The scan button, stacked over it, never has that glass.
        const items = getOptions().unstable_headerRightItems?.({canGoBack: false}) ?? [];
        expect(items.map((item) => item.type === 'custom' && item.hidesSharedBackground)).toEqual([true, isOnTopAndSettled]);
    });

    it('runs the latest press handler from the create button without setting the items again', () => {
        // Given the buttons in the vertical bar, whose create button got its handler on the first render
        const firstHandler = jest.fn();
        const latestHandler = jest.fn();
        const {rerender} = render(
            <VerticalBarActionItems
                createButtonRef={createButtonRef}
                onCreateButtonPress={firstHandler}
                isOnTopAndSettled
            />,
        );
        const optionsUpdates = mockSetOptions.mock.calls.length;

        // When the handler changes, as it does on every render of the tab bar, and the button is pressed
        rerender(
            <VerticalBarActionItems
                createButtonRef={createButtonRef}
                onCreateButtonPress={latestHandler}
                isOnTopAndSettled
            />,
        );
        fireEvent.press(renderCreateButton());

        // Then the press runs the latest handler, and the items were not set again, which would make UIKit lay them out again
        expect(latestHandler).toHaveBeenCalledTimes(1);
        expect(firstHandler).not.toHaveBeenCalled();
        expect(mockSetOptions).toHaveBeenCalledTimes(optionsUpdates);
    });
});
