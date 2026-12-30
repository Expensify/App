import {toSuggestionHotkeyEvent} from '@pages/inbox/report/ReportActionCompose/ComposerContext';

import CONST from '@src/CONST';

import type {TextInputKeyPressEvent} from 'react-native';

import createMock from '../utils/createMock';

describe('toSuggestionHotkeyEvent', () => {
    it('reads the key, Shift and preventDefault of a web key event', () => {
        // Given the key event the web composer passes, which has `key` and `shiftKey` at the top level
        const preventDefault = jest.fn<void, []>();
        const event = Object.assign(createMock<TextInputKeyPressEvent>({nativeEvent: {key: CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey}}), {
            key: CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey,
            shiftKey: true,
            preventDefault,
        });

        // When the suggestions get their view of it
        const hotkeyEvent = toSuggestionHotkeyEvent(event);

        // Then they see the same key and Shift, and preventDefault acts on the original event, because the input checks it after the handler returns
        expect(hotkeyEvent?.key).toBe(CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey);
        expect(hotkeyEvent?.shiftKey).toBe(true);
        hotkeyEvent?.preventDefault();
        expect(preventDefault).toHaveBeenCalledTimes(1);
    });

    it('gives undefined for a native key event, whose key is only in nativeEvent', () => {
        // Given the native key press event, which has no top-level `key`
        const event = createMock<TextInputKeyPressEvent>({nativeEvent: {key: CONST.KEYBOARD_SHORTCUTS.BACKSPACE.shortcutKey}, preventDefault: jest.fn()});

        // When the suggestions get their view of it
        const hotkeyEvent = toSuggestionHotkeyEvent(event);

        // Then there is none, so the key press handler's shortcuts do nothing on native, as on main
        expect(hotkeyEvent).toBeUndefined();
    });

    it('gives shiftKey false when a key event has no shiftKey', () => {
        // Given a key event with a top-level `key` but no `shiftKey`
        const event = Object.assign(createMock<TextInputKeyPressEvent>({nativeEvent: {key: CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey}, preventDefault: jest.fn()}), {
            key: CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey,
        });

        // When the suggestions get their view of it
        const hotkeyEvent = toSuggestionHotkeyEvent(event);

        // Then Shift counts as not pressed, so Enter still sends the message
        expect(hotkeyEvent?.key).toBe(CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey);
        expect(hotkeyEvent?.shiftKey).toBe(false);
    });
});
