import {act, renderHook} from '@testing-library/react-native';

import useIsTabBarUnderKeyboard from '@components/Navigation/TabBarBottomContent/useIsTabBarUnderKeyboard/index.web';

let mockIsKeyboardVisible = false;
const mockListeners = new Set<(isVisible: boolean) => void>();

jest.mock('@libs/Browser', () => ({
    isMobileWebKit: jest.fn(() => true),
}));
jest.mock('@src/utils/keyboard', () => ({
    __esModule: true,
    default: {
        isKeyboardVisible: () => mockIsKeyboardVisible,
        subscribeKeyboardVisibilityChange: (cb: (isVisible: boolean) => void) => {
            mockListeners.add(cb);
            return () => mockListeners.delete(cb);
        },
    },
}));

function setKeyboardVisible(isVisible: boolean) {
    mockIsKeyboardVisible = isVisible;
    for (const listener of mockListeners) {
        listener(isVisible);
    }
}

describe('useIsTabBarUnderKeyboard', () => {
    it('follows the keyboard on iOS browsers', () => {
        // Given an iOS browser, where the keyboard opens over the page and covers the tab bar pinned to its bottom
        const {result} = renderHook(() => useIsTabBarUnderKeyboard());
        expect(result.current).toBe(false);

        // When the keyboard opens
        act(() => setKeyboardVisible(true));

        // Then the tab bar is reported under it, so the footer stops padding past it
        expect(result.current).toBe(true);

        // When the keyboard closes again
        act(() => setKeyboardVisible(false));

        // Then the footer pads past the tab bar again
        expect(result.current).toBe(false);
    });
});
