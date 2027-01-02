import {render, screen} from '@testing-library/react-native';

import EmojiPickerButton from '@components/EmojiPicker/EmojiPickerButton';

import {IsInSidePanelContext} from '@hooks/useIsInSidePanel';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import Accessibility from '@libs/Accessibility';
import canFocusInputOnScreenFocus from '@libs/canFocusInputOnScreenFocus';
import ComposerFocusManager from '@libs/ComposerFocusManager';
import DomUtils from '@libs/DomUtils';
import navigationRef from '@libs/Navigation/navigationRef';

import ComposerEmojiPicker from '@pages/inbox/report/ReportActionCompose/ComposerEmojiPicker';

import {hideEmojiPicker, isActive} from '@userActions/EmojiPickerAction';
import {setCloseModal} from '@userActions/Modal';

import CONST from '@src/CONST';
import SCREENS from '@src/SCREENS';

import type {NavigationState} from '@react-navigation/native';
import type ReactNative from 'react-native';

import React from 'react';

import createMock from '../utils/createMock';

const MOCK_EMOJI_PICKER_BUTTON_TEST_ID = 'EmojiPickerButton';

const mockFocus = jest.fn();
jest.mock('@libs/canFocusInputOnScreenFocus', () => jest.fn(() => true));

jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
const mockedUseResponsiveLayout = jest.mocked(useResponsiveLayout);

jest.mock('@components/EmojiPicker/EmojiPickerButton', () => {
    const {View: MockView} = jest.requireActual<typeof ReactNative>('react-native');
    return jest.fn(() => <MockView testID={MOCK_EMOJI_PICKER_BUTTON_TEST_ID} />);
});

jest.mock('@pages/inbox/report/ReportActionCompose/ComposerContext', () => ({
    useComposerState: () => ({reportID: '1'}),
    useComposerMeta: () => ({composerRef: {current: {focus: mockFocus}}}),
    useComposerSendState: () => ({isBlockedFromConcierge: false}),
}));

jest.mock('@userActions/EmojiPickerAction', () => ({
    hideEmojiPicker: jest.fn(),
    isActive: jest.fn(() => false),
}));

function mockLandscapeMode(isInLandscapeMode: boolean) {
    mockedUseResponsiveLayout.mockReturnValue(createMock<ResponsiveLayoutResult>({isInLandscapeMode}));
}

describe('ComposerEmojiPicker', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('shows the emoji picker button outside of phone landscape', () => {
        // Given a portrait phone, or a tablet or desktop in any orientation, where the picker has room for its emoji
        mockLandscapeMode(false);

        // When the composer renders its emoji picker
        render(<ComposerEmojiPicker />);

        // Then the button is shown, so the picker can be opened
        expect(screen.getByTestId(MOCK_EMOJI_PICKER_BUTTON_TEST_ID)).toBeOnTheScreen();
    });

    it('hides the emoji picker button on a phone in landscape', () => {
        // Given a phone in landscape, where the picker would only fit about two rows of emoji
        mockLandscapeMode(true);

        // When the composer renders its emoji picker
        render(<ComposerEmojiPicker />);

        // Then the button is left out, and the keyboard's own emojis are used instead
        expect(screen.queryByTestId(MOCK_EMOJI_PICKER_BUTTON_TEST_ID)).not.toBeOnTheScreen();
    });

    it('closes an open emoji picker when the phone rotates to landscape', () => {
        // Given the picker is open on a phone in portrait
        mockLandscapeMode(false);
        jest.mocked(isActive).mockReturnValue(true);
        const {rerender} = render(<ComposerEmojiPicker />);

        // When the phone rotates to landscape and the button goes away
        mockLandscapeMode(true);
        rerender(<ComposerEmojiPicker />);

        // Then the picker is closed, because it would be left open with no button to anchor it
        expect(hideEmojiPicker).toHaveBeenCalledTimes(1);
        expect(screen.queryByTestId(MOCK_EMOJI_PICKER_BUTTON_TEST_ID)).not.toBeOnTheScreen();
    });

    describe('restoring composer focus', () => {
        function mockFocusedRoute(name: string, reportID: string) {
            jest.spyOn(navigationRef, 'getRootState').mockReturnValue(createMock<NavigationState>({index: 0, routes: [{name, params: {reportID}}]}));
        }

        beforeEach(() => {
            mockLandscapeMode(false);
            jest.spyOn(DomUtils, 'getActiveElement').mockReturnValue(document.body);
            jest.spyOn(navigationRef, 'isReady').mockReturnValue(true);
            mockFocusedRoute(SCREENS.REPORT, '1');
            ComposerFocusManager.resetReadyToFocus(1);
        });

        afterEach(() => {
            ComposerFocusManager.setReadyToFocus(1);
            jest.restoreAllMocks();
        });

        it('returns the cursor on dismissal without waiting for the soft keyboard on wide web', async () => {
            // Given the picker has started closing but still owns focus
            render(<ComposerEmojiPicker />);
            jest.mocked(EmojiPickerButton).mock.lastCall?.[0].onModalHide();
            await Promise.resolve();
            expect(mockFocus).not.toHaveBeenCalled();

            // When the picker finishes dismissing over the same chat
            ComposerFocusManager.setReadyToFocus(1);
            await Promise.resolve();

            // Then the composer receives the next keystroke without asking for a delayed focus
            expect(mockFocus).toHaveBeenCalledTimes(1);
            expect(mockFocus).toHaveBeenCalledWith();
        });

        it.each(['report switch', 'new modal', 'another input', 'navigation', 'emoji button', 'focused composer', 'navigation reset', 'route change'])(
            'leaves focus alone during %s',
            async (reason) => {
                // Given a picker closing in the original chat
                render(<ComposerEmojiPicker />);
                if (reason === 'emoji button' || reason === 'focused composer') {
                    const element = document.createElement(reason === 'emoji button' ? 'button' : 'textarea');
                    element.id = reason === 'emoji button' ? CONST.EMOJI_PICKER_BUTTON_NATIVE_ID : CONST.COMPOSER.NATIVE_ID;
                    jest.spyOn(DomUtils, 'getActiveElement').mockReturnValueOnce(element);
                }
                jest.mocked(EmojiPickerButton).mock.lastCall?.[0].onModalHide(reason === 'navigation');

                // When another control or report takes over before dismissal finishes
                if (reason === 'report switch') {
                    mockFocusedRoute(SCREENS.REPORT, '2');
                } else if (reason === 'navigation reset') {
                    jest.spyOn(navigationRef, 'isReady').mockReturnValue(false);
                } else if (reason === 'route change') {
                    mockFocusedRoute(SCREENS.RIGHT_MODAL.SEARCH_REPORT, '1');
                } else if (reason === 'another input') {
                    jest.spyOn(DomUtils, 'getActiveElement').mockReturnValue(document.createElement('input'));
                }
                const removeModal = reason === 'new modal' ? setCloseModal(jest.fn()) : undefined;
                ComposerFocusManager.setReadyToFocus(1);
                await Promise.resolve();
                removeModal?.();

                // Then the original composer cannot steal focus back
                expect(mockFocus).not.toHaveBeenCalled();
            },
        );

        it.each(['touch', 'narrow layout', 'side panel', 'screen reader', 'search report'])('keeps delayed focus for %s', (reason) => {
            // Given a composer that still needs the existing keyboard or transition handling
            jest.mocked(canFocusInputOnScreenFocus).mockReturnValueOnce(reason !== 'touch');
            mockedUseResponsiveLayout.mockReturnValue(createMock<ResponsiveLayoutResult>({shouldUseNarrowLayout: reason === 'narrow layout'}));
            jest.spyOn(Accessibility, 'isScreenReaderEnabledSync').mockReturnValue(reason === 'screen reader');
            if (reason === 'search report') {
                mockFocusedRoute(SCREENS.RIGHT_MODAL.SEARCH_REPORT, '1');
            }
            render(
                <IsInSidePanelContext value={reason === 'side panel'}>
                    <ComposerEmojiPicker />
                </IsInSidePanelContext>,
            );

            // When its picker closes
            jest.mocked(EmojiPickerButton).mock.lastCall?.[0].onModalHide();

            // Then the composer still schedules focus using the original delay
            expect(mockFocus).toHaveBeenCalledWith(true);
        });
    });
});
