import {act, renderHook} from '@testing-library/react-native';

import useBlurComposerOnKeyboardHide from '@pages/ViolationFixer/useBlurComposerOnKeyboardHide/index.web';

let mockIsKeyboardVisible = false;
let mockNotifyKeyboardVisibility: ((isVisible: boolean) => void) | undefined;

jest.mock('@src/utils/keyboard', () => ({
    __esModule: true,
    default: {
        isKeyboardVisible: () => mockIsKeyboardVisible,
        subscribeKeyboardVisibilityChange: (callback: (isVisible: boolean) => void) => {
            mockNotifyKeyboardVisibility = callback;
            return () => {
                mockNotifyKeyboardVisibility = undefined;
            };
        },
    },
}));

describe('useBlurComposerOnKeyboardHide (web)', () => {
    let composer: HTMLTextAreaElement;

    beforeEach(() => {
        mockIsKeyboardVisible = false;
        mockNotifyKeyboardVisibility = undefined;
        composer = document.createElement('textarea');
        document.body.appendChild(composer);
        composer.focus();
    });

    afterEach(() => {
        composer.remove();
    });

    it.each([
        // Chrome on Android closes the keyboard on Back and leaves the composer focused, which keeps the footer hidden
        {name: 'blurs the composer once the keyboard closes', isComposerFocused: true, isKeyboardVisibleAtFocus: true, visibilityChanges: [false], shouldBlur: true},
        {
            name: 'blurs the composer once a keyboard that opened after focus closes',
            isComposerFocused: true,
            isKeyboardVisibleAtFocus: false,
            visibilityChanges: [true, false],
            shouldBlur: true,
        },
        // The viewport resizes while the keyboard opens can still report it as hidden
        {name: 'keeps focus while the keyboard is still opening', isComposerFocused: true, isKeyboardVisibleAtFocus: false, visibilityChanges: [false, true], shouldBlur: false},
        {name: 'leaves focus alone while the composer is not focused', isComposerFocused: false, isKeyboardVisibleAtFocus: true, visibilityChanges: [false], shouldBlur: false},
    ])('$name', ({isComposerFocused, isKeyboardVisibleAtFocus, visibilityChanges, shouldBlur}) => {
        // Given the composer state and the keyboard visibility when the hook starts listening
        mockIsKeyboardVisible = isKeyboardVisibleAtFocus;
        renderHook(() => useBlurComposerOnKeyboardHide(isComposerFocused));

        // When the keyboard visibility changes
        act(() => {
            for (const isVisible of visibilityChanges) {
                mockNotifyKeyboardVisibility?.(isVisible);
            }
        });

        // Then the composer loses focus only after a keyboard that was shown closes
        expect(document.activeElement === composer).toBe(!shouldBlur);
    });
});
