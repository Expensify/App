import {act, cleanup, fireEvent, render, screen} from '@testing-library/react-native';

import {PressableWithoutFeedback} from '@components/Pressable';
import FilterPopupButton from '@components/Search/FilterDropdowns/FilterPopupButton';
import type {ButtonComponentProps} from '@components/Search/FilterDropdowns/FilterPopupButton';
import Text from '@components/Text';

import type * as ResponsiveLayout from '@hooks/useResponsiveLayout';
import type * as ViewportOffsetTopModule from '@hooks/useViewportOffsetTop';

import type * as Browser from '@libs/Browser';
import type * as VisualViewportModule from '@libs/VisualViewport';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type * as NavigationCore from '@react-navigation/core';
import type {ReactNode} from 'react';
import type {View, ViewStyle} from 'react-native';
import type * as KeyboardController from 'react-native-keyboard-controller';

import React from 'react';
import {Dimensions} from 'react-native';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const POPOVER_TEST_ID = 'FilterPopover';
const CONTENT_TEST_ID = 'FilterContent';
const mockWindowHeight = 384;
const mockStatusBarHeight = 24;
const mockNavigationBarHeight = 48;
let mockKeyboardHeight = 0;

// A phone in mobile Safari, where the filter opens as a bottom sheet sized to the visual viewport
jest.mock('@hooks/useResponsiveLayout', () => ({
    __esModule: true,
    default: () => ({...jest.requireActual<typeof ResponsiveLayout>('@hooks/useResponsiveLayout').default(), isSmallScreenWidth: true, isInLandscapeMode: false}),
}));
jest.mock('@libs/Browser', () => ({...jest.requireActual<typeof Browser>('@libs/Browser'), isMobile: () => true}));
jest.mock('@hooks/useWindowDimensions', () => jest.fn(() => ({windowWidth: 390, windowHeight: mockWindowHeight})));

// Jest resolves the native files, which have no visual viewport, so the web ones are loaded directly
jest.mock('@hooks/useViewportOffsetTop', () => jest.requireActual<typeof ViewportOffsetTopModule>('@hooks/useViewportOffsetTop/index.web.ts'));
jest.mock('@libs/VisualViewport', () => jest.requireActual<typeof VisualViewportModule>('@libs/VisualViewport/index.web.ts'));

jest.mock('react-native-keyboard-controller', () => ({
    ...jest.requireActual<typeof KeyboardController>('react-native-keyboard-controller/jest'),
    useReanimatedKeyboardAnimation: () => ({height: {get: () => -mockKeyboardHeight}, progress: {get: () => (mockKeyboardHeight ? 1 : 0)}}),
}));
jest.mock('@hooks/useSafeAreaPaddings', () => () => ({paddingTop: mockStatusBarHeight, paddingBottom: mockNavigationBarHeight}));

jest.mock('@react-navigation/core', () => ({...jest.requireActual<typeof NavigationCore>('@react-navigation/core'), useIsFocused: () => true}));
jest.mock('@hooks/usePopoverPosition', () => () => ({calculatePopoverPosition: () => Promise.resolve({horizontal: 0, vertical: 0})}));

// Only the sheet's outer style is under test, so the popover draws a view with it
jest.mock('@components/PopoverWithMeasuredContent', () => {
    const {View: MockView} = jest.requireActual<{View: typeof View}>('react-native');
    return ({isVisible, outerStyle, children}: {isVisible: boolean; outerStyle: ViewStyle; children: ReactNode}) => {
        if (!isVisible) {
            return null;
        }
        return (
            <MockView
                testID="FilterPopover"
                style={outerStyle}
            >
                {children}
            </MockView>
        );
    };
});

class FakeVisualViewport extends EventTarget {
    offsetTop = 0;
}

const visualViewport = new FakeVisualViewport();
Object.defineProperty(window, 'visualViewport', {configurable: true, value: visualViewport});

function moveViewport(type: 'resize' | 'scroll', offsetTop: number) {
    act(() => {
        visualViewport.offsetTop = offsetTop;
        visualViewport.dispatchEvent(new Event(type));
    });
}

async function renderAndOpenFilter() {
    render(
        <FilterPopupButton
            PopoverComponent={() => <Text testID={CONTENT_TEST_ID}>Filter content</Text>}
            renderButton={({onPress}: ButtonComponentProps) => (
                <PressableWithoutFeedback
                    role={CONST.ROLE.BUTTON}
                    accessibilityLabel="Open filter"
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    onPress={onPress}
                />
            )}
        />,
    );
    fireEvent.press(screen.getByLabelText('Open filter'));
    await waitForBatchedUpdatesWithAct();
}

/** The view around the filter content, which makes room for the keyboard. */
function getSheet() {
    let sheet = screen.getByTestId(CONTENT_TEST_ID).parent;
    while (sheet && (typeof sheet.type !== 'string' || sheet.props.testID === CONTENT_TEST_ID)) {
        sheet = sheet.parent;
    }
    return sheet;
}

describe('FilterPopupButton', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        visualViewport.offsetTop = 0;
        mockKeyboardHeight = 0;
    });

    afterEach(() => {
        cleanup();
        jest.restoreAllMocks();
    });

    it('moves the sheet down with the visual viewport when Safari pans the page after the resize', async () => {
        // Given an open filter sheet on a phone in mobile Safari
        await renderAndOpenFilter();

        // When the keyboard opens and Safari fires a resize before it pans the page, then only a scroll once it has
        moveViewport('resize', 0);
        moveViewport('scroll', 330);

        // Then the sheet is pushed down by the pan, so its input and Apply button stay above the keyboard
        expect(screen.getByTestId(POPOVER_TEST_ID)).toHaveStyle({marginTop: 330, maxHeight: mockWindowHeight});
    });

    it('moves the sheet back to the top when the keyboard closes', async () => {
        // Given an open filter sheet pushed down under an open keyboard
        await renderAndOpenFilter();
        moveViewport('scroll', 330);

        // When the keyboard closes and the page pans back
        moveViewport('resize', 0);

        // Then the sheet loses the margin, so it doesn't float in the middle of the screen
        expect(screen.getByTestId(POPOVER_TEST_ID)).toHaveStyle({marginTop: 0});
    });

    it('pads the sheet by the whole keyboard height so Apply is not left behind the keyboard', async () => {
        // Given an Android phone where React Native reports a window without the system bars, although the sheet reaches the bottom of the screen
        const windowSize = {width: 390, height: mockWindowHeight - mockStatusBarHeight - mockNavigationBarHeight, scale: 1, fontScale: 1};
        jest.spyOn(Dimensions, 'get').mockReturnValue(windowSize);
        mockKeyboardHeight = 334;

        // When a filter is open with the keyboard up
        await renderAndOpenFilter();

        // Then no navigation bar height is taken off the padding, because that would leave the sheet that much too low
        expect(getSheet()).toHaveStyle({paddingBottom: mockKeyboardHeight});
    });

    it('keeps the sheet above the navigation bar when the keyboard is closed', async () => {
        // Given an Android phone with a navigation bar and no keyboard
        mockKeyboardHeight = 0;

        // When a filter is open
        await renderAndOpenFilter();

        // Then the sheet still pads for the bar, so Apply doesn't sit under it
        expect(getSheet()).toHaveStyle({paddingBottom: mockNavigationBarHeight});
    });
});
