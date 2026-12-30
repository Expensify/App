import {render, screen} from '@testing-library/react-native';

import useResponsiveLayout from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import ComposerEmojiPicker from '@pages/inbox/report/ReportActionCompose/ComposerEmojiPicker';

import {hideEmojiPicker, isActive} from '@userActions/EmojiPickerAction';

import type ReactNative from 'react-native';

import React from 'react';

import createMock from '../utils/createMock';

const MOCK_EMOJI_PICKER_BUTTON_TEST_ID = 'EmojiPickerButton';

jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
const mockedUseResponsiveLayout = jest.mocked(useResponsiveLayout);

jest.mock('@components/EmojiPicker/EmojiPickerButton', () => {
    const {View: MockView} = jest.requireActual<typeof ReactNative>('react-native');
    return () => <MockView testID={MOCK_EMOJI_PICKER_BUTTON_TEST_ID} />;
});

jest.mock('@pages/inbox/report/ReportActionCompose/ComposerContext', () => ({
    useComposerState: () => ({reportID: '1'}),
    useComposerMeta: () => ({composerRef: {current: null}}),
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
});
