import {act, cleanup, fireEvent, render, screen} from '@testing-library/react-native';

import {PressableWithoutFeedback} from '@components/Pressable';
import FilterPopupButton from '@components/Search/FilterDropdowns/FilterPopupButton';
import type {ButtonComponentProps} from '@components/Search/FilterDropdowns/FilterPopupButton';
import Text from '@components/Text';

import type * as ResponsiveLayout from '@hooks/useResponsiveLayout';
import type * as ViewportOffsetTopModule from '@hooks/useViewportOffsetTop';

import type * as Browser from '@libs/Browser';
import isTablet from '@libs/isTablet';
import type * as VisualViewportModule from '@libs/VisualViewport';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type * as NavigationCore from '@react-navigation/core';
import type {ReactElement} from 'react';
import type {StyleProp, View, ViewProps, ViewStyle} from 'react-native';

import React from 'react';
// Exercise the same native Animated graph used by the sheet surface.
// eslint-disable-next-line no-restricted-imports
import {Animated, Dimensions} from 'react-native';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const POPOVER_TEST_ID = 'FilterPopover';
const mockWindowHeight = 384;
const mockKeyboardOffset = new Animated.Value(0);

jest.mock('@libs/isTablet', () => jest.fn(() => false));
jest.mock('@hooks/useSafeAreaPaddings', () => () => ({paddingTop: 24, paddingBottom: 34, safeAreaPaddingBottomStyle: {paddingBottom: 34}}));
jest.mock('react-native-keyboard-controller', () => ({
    ...jest.requireActual<Record<string, unknown>>('react-native-keyboard-controller/jest'),
    useKeyboardAnimation: () => ({height: mockKeyboardOffset}),
}));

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

jest.mock('@react-navigation/core', () => ({...jest.requireActual<typeof NavigationCore>('@react-navigation/core'), useIsFocused: () => true}));
jest.mock('@hooks/usePopoverPosition', () => () => ({calculatePopoverPosition: () => Promise.resolve({horizontal: 0, vertical: 0})}));

// Keep the sheet surface separate from its content, as BaseModal does.
jest.mock('@components/PopoverWithMeasuredContent', () => {
    const {cloneElement} = jest.requireActual<typeof React>('react');
    const {View: MockView, Animated: MockAnimated} = jest.requireActual<{View: typeof View; Animated: typeof Animated}>('react-native');
    return ({
        isVisible,
        outerStyle,
        containerAnimatedStyle,
        children,
    }: {
        isVisible: boolean;
        outerStyle: ViewStyle;
        containerAnimatedStyle?: Animated.WithAnimatedValue<StyleProp<ViewStyle>>;
        children: ReactElement<ViewProps>;
    }) => {
        if (!isVisible) {
            return null;
        }
        return (
            <MockView
                testID="FilterPopover"
                style={outerStyle}
            >
                <MockAnimated.View
                    testID="FilterSurface"
                    style={containerAnimatedStyle}
                >
                    {cloneElement(children, {testID: 'FilterContent'})}
                </MockAnimated.View>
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
            PopoverComponent={() => <Text>Filter content</Text>}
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

describe('FilterPopupButton', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        visualViewport.offsetTop = 0;
        mockKeyboardOffset.setValue(0);
        jest.mocked(isTablet).mockReturnValue(false);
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

    it('lifts the sheet surface with the keyboard and returns it without changing content padding', async () => {
        // Given a phone sheet with fixed room for the bottom safe area
        await renderAndOpenFilter();
        const content = screen.getByTestId('FilterContent');
        expect(content).toHaveStyle({paddingBottom: 34});

        // When the native keyboard offset advances, reverses, and returns to zero
        for (const [offset, translation] of [
            [-20, 0],
            [-100, -66],
            [-336, -302],
            [-100, -66],
            [0, 0],
        ]) {
            act(() => mockKeyboardOffset.setValue(offset));

            // Then only the sheet surface moves, and its safe-area padding remains constant
            expect(screen.getByTestId('FilterSurface')).toHaveStyle({transform: [{translateY: translation}]});
            expect(content).toHaveStyle({paddingBottom: 34});
        }
    });

    it('leaves tablet keyboard avoidance to the modal', async () => {
        // Given a tablet, where the existing modal keyboard avoidance must remain in charge
        jest.mocked(isTablet).mockReturnValue(true);
        await renderAndOpenFilter();

        // When the keyboard opens
        act(() => mockKeyboardOffset.setValue(-336));

        // Then no additional keyboard transform is applied to the surface
        expect(screen.getByTestId('FilterSurface')).not.toHaveStyle({transform: [{translateY: -302}]});
    });

    it('subtracts the existing modal bottom inset when lifting a HybridApp sheet', async () => {
        // Given a modal window inset by both the status bar and the bottom navigation bar
        const getDimensions = Dimensions.get.bind(Dimensions);
        jest.spyOn(Dimensions, 'get').mockImplementation((dimension) => ({...getDimensions(dimension), height: mockWindowHeight - 24 - 34}));
        await renderAndOpenFilter();

        // When the keyboard height includes that bottom navigation bar
        act(() => mockKeyboardOffset.setValue(-336));

        // Then the inset and the fixed content padding are not counted a second time
        expect(screen.getByTestId('FilterSurface')).toHaveStyle({transform: [{translateY: -268}]});
        expect(screen.getByTestId('FilterContent')).toHaveStyle({paddingBottom: 34});
    });
});
