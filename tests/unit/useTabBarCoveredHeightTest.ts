import {act, renderHook} from '@testing-library/react-native';

import type UseTabBarCoveredHeightModule from '@components/Navigation/TabBarBottomContent/useTabBarCoveredHeight/index.ts';

// The web variant is the one that follows the keyboard, so it's loaded past the iOS one Jest would pick
const useTabBarCoveredHeight = jest.requireActual<{default: typeof UseTabBarCoveredHeightModule}>('@components/Navigation/TabBarBottomContent/useTabBarCoveredHeight/index.ts').default;

let mockIsKeyboardVisible = false;
const mockListeners = new Set<(isVisible: boolean) => void>();

jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: true, isInLandscapeMode: false}));
jest.mock('@libs/Browser', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/Browser'),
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

describe('useTabBarCoveredHeight', () => {
    it('covers nothing while the keyboard is open on iOS browsers', () => {
        // Given a narrow iOS browser, where the keyboard opens over the page and covers the tab bar pinned to its bottom
        const {result} = renderHook(() => useTabBarCoveredHeight());
        const tabBarCoveredHeight = result.current;
        expect(tabBarCoveredHeight).toBeGreaterThan(0);

        // When the keyboard opens
        act(() => setKeyboardVisible(true));

        // Then the tab bar covers nothing, so the footer and the offline indicator stop padding past it
        expect(result.current).toBe(0);

        // When the keyboard closes again
        act(() => setKeyboardVisible(false));

        // Then they pad past the tab bar again
        expect(result.current).toBe(tabBarCoveredHeight);
    });
});
