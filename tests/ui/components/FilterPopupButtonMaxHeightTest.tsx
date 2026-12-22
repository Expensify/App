import {cleanup, fireEvent, render, screen} from '@testing-library/react-native';

import {PressableWithoutFeedback} from '@components/Pressable';
import FilterPopupButton from '@components/Search/FilterDropdowns/FilterPopupButton';
import type {ButtonComponentProps} from '@components/Search/FilterDropdowns/FilterPopupButton';
import Text from '@components/Text';

import type * as ResponsiveLayout from '@hooks/useResponsiveLayout';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type AnchorAlignment from '@src/types/utils/AnchorAlignment';

import type * as NavigationCore from '@react-navigation/core';
import type {ReactNode} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const TRIGGER_BOTTOM = 120;
let mockWindowHeight = 1000;

// A wide layout, where the filter opens as a dropdown below its trigger
jest.mock('@hooks/useResponsiveLayout', () => ({
    __esModule: true,
    default: () => ({...jest.requireActual<typeof ResponsiveLayout>('@hooks/useResponsiveLayout').default(), isSmallScreenWidth: false, isInLandscapeMode: false}),
}));
jest.mock('@hooks/useWindowDimensions', () => jest.fn(() => ({windowWidth: 1600, windowHeight: mockWindowHeight})));
jest.mock('@react-navigation/core', () => ({...jest.requireActual<typeof NavigationCore>('@react-navigation/core'), useIsFocused: () => true}));
jest.mock('@hooks/usePopoverPosition', () => () => ({calculatePopoverPosition: () => Promise.resolve({horizontal: 0, vertical: TRIGGER_BOTTOM})}));
jest.mock(
    '@components/PopoverWithMeasuredContent',
    () =>
        ({isVisible, children}: {isVisible: boolean; children: ReactNode}) =>
            isVisible ? children : null,
);

async function renderAndOpenFilter(vertical: AnchorAlignment['vertical'] = CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP) {
    render(
        <FilterPopupButton
            popoverAnchorAlignment={{horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT, vertical}}
            PopoverComponent={({maxHeight}) => <Text>{`max height ${maxHeight}`}</Text>}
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

describe('FilterPopupButton max height', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(() => {
        cleanup();
    });

    it('lets the dropdown grow to the bottom of a tall window, minus the clearance', async () => {
        // Given a tall window, where a fixed cap would leave unused space below the dropdown
        mockWindowHeight = 1000;

        // When the filter opens below its trigger
        await renderAndOpenFilter();

        // Then the content may use all the space between the trigger and the bottom clearance
        expect(screen.getByText(`max height ${1000 - TRIGGER_BOTTOM - CONST.FILTER_POPOVER_BOTTOM_CLEARANCE}`)).toBeTruthy();
    });

    it('keeps a usable height when the window is too short for the dropdown', async () => {
        // Given a window barely taller than the space above the dropdown
        mockWindowHeight = 250;

        // When the filter opens below its trigger
        await renderAndOpenFilter();

        // Then the content keeps the smallest usable height instead of collapsing
        expect(screen.getByText(`max height ${CONST.POPOVER_DROPDOWN_MIN_USABLE_HEIGHT}`)).toBeTruthy();
    });

    it('keeps the fixed cap when the dropdown opens above its trigger', async () => {
        // Given a tall window
        mockWindowHeight = 1000;

        // When a filter opens upwards, like the one in the Spend footer
        await renderAndOpenFilter(CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.BOTTOM);

        // Then the space below the trigger doesn't limit it, because the dropdown isn't placed there
        expect(screen.getByText(`max height ${CONST.POPOVER_DROPDOWN_MAX_HEIGHT}`)).toBeTruthy();
    });
});
