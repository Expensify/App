/** Covers how tall a draft can grow in the web composer when a phone is in landscape. */
import {act, render} from '@testing-library/react-native';

import type * as ImplementationModule from '@components/Composer/implementation/index';
import type {ComposerProps} from '@components/Composer/types';

import useIsInLandscapeMode from '@hooks/useIsInLandscapeMode';

import CONST from '@src/CONST';
import variables from '@src/styles/variables';

import type * as ReactNavigationModule from '@react-navigation/native';
import type {StyleProp, TextStyle} from 'react-native';

import React from 'react';
import {StyleSheet} from 'react-native';

const WebComposer = jest.requireActual<typeof ImplementationModule>('@components/Composer/implementation/index.web.tsx').default;

const mockMarkdownInput = jest.fn<null, [{style?: StyleProp<TextStyle>}]>(() => null);
const mockKeyboardListeners = new Set<() => void>();
let mockIsKeyboardVisible = false;

jest.mock('@components/RNMarkdownTextInput', () => (props: {style?: StyleProp<TextStyle>}) => mockMarkdownInput(props));
jest.mock('@components/OnyxListItemProvider', () => ({useSession: () => undefined}));
jest.mock('@hooks/useHtmlPaste', () => () => {});
jest.mock('@hooks/useIsInLandscapeMode', () => jest.fn(() => true));
jest.mock('@hooks/useIsScrollBarVisible', () => () => false);
jest.mock('@hooks/useMarkdownStyle', () => () => ({}));
jest.mock('@react-navigation/native', () => ({...jest.requireActual<typeof ReactNavigationModule>('@react-navigation/native'), useIsFocused: () => true}));
jest.mock('@src/utils/keyboard', () => ({
    __esModule: true,
    default: {
        isKeyboardVisible: () => mockIsKeyboardVisible,
        subscribeKeyboardVisibilityChange: (listener: () => void) => {
            mockKeyboardListeners.add(listener);
            return () => mockKeyboardListeners.delete(listener);
        },
    },
}));

const VERTICAL_PADDING = CONST.COMPOSER.TEXT_AREA_VERTICAL_PADDING * 2;

function setKeyboardVisible(isVisible: boolean) {
    act(() => {
        mockIsKeyboardVisible = isVisible;
        for (const listener of mockKeyboardListeners) {
            listener();
        }
    });
}

function renderComposer(props?: Partial<ComposerProps>) {
    render(
        <WebComposer
            maxLines={CONST.COMPOSER.MAX_LINES_SMALL_SCREEN}
            {...props}
        />,
    );
}

function getMaxHeight() {
    return StyleSheet.flatten(mockMarkdownInput.mock.lastCall?.[0].style)?.maxHeight;
}

describe('Web composer maximum height in phone landscape', () => {
    beforeEach(() => {
        mockMarkdownInput.mockClear();
        mockKeyboardListeners.clear();
        mockIsKeyboardVisible = false;
        jest.mocked(useIsInLandscapeMode).mockReturnValue(true);
    });

    it('fits two full lines while the keyboard is open', () => {
        // Given a phone in landscape, where the keyboard leaves room for little more than the composer
        renderComposer();

        // When the keyboard opens
        setKeyboardVisible(true);

        // Then two lines fit on top of the input's own padding, because a height without it cuts the first line off
        expect(getMaxHeight()).toBe(2 * variables.lineHeightXLarge + VERTICAL_PADDING);
    });

    it('leaves room for the expand button while the keyboard is closed', () => {
        // Given a phone in landscape with the keyboard open
        renderComposer();
        setKeyboardVisible(true);

        // When the keyboard closes
        setKeyboardVisible(false);

        // Then the draft can grow to the height of the create and expand buttons on top of each other, because the expand button is covered by the text in a shorter composer
        const stackedButtonsHeight = 86;
        expect(getMaxHeight()).toBeGreaterThanOrEqual(stackedButtonsHeight);
        expect(getMaxHeight()).toBe(4 * variables.lineHeightXLarge + VERTICAL_PADDING);
    });

    it('does not limit an expanded composer', () => {
        // Given a composer the user expanded, which takes all the space of the screen
        renderComposer({isComposerFullSize: true});

        // When the keyboard opens
        setKeyboardVisible(true);

        // Then no limit applies, because it would collapse the composer
        expect(getMaxHeight()).toBe('none');
    });

    it('keeps the limit of the caller in portrait', () => {
        // Given a phone in portrait, where the keyboard leaves enough room for a longer draft
        jest.mocked(useIsInLandscapeMode).mockReturnValue(false);
        renderComposer();

        // When the keyboard opens
        setKeyboardVisible(true);

        // Then the draft grows to the number of lines the caller asked for
        expect(getMaxHeight()).toBe(CONST.COMPOSER.MAX_LINES_SMALL_SCREEN * variables.lineHeightXLarge);
    });
});
