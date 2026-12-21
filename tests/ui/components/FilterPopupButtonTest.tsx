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

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const POPOVER_TEST_ID = 'FilterPopover';
const mockWindowHeight = 384;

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
    });

    afterEach(() => {
        cleanup();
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
});
