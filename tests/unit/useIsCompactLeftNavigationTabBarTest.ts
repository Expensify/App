import {renderHook} from '@testing-library/react-native';

import useIsCompactLeftNavigationTabBar from '@hooks/useIsCompactLeftNavigationTabBar';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useWindowDimensions from '@hooks/useWindowDimensions';

import CONST from '@src/CONST';

jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
jest.mock('@hooks/useWindowDimensions', () => jest.fn());

describe('useIsCompactLeftNavigationTabBar', () => {
    it('switches at the viewport breakpoint and never enables compact mode on narrow layouts', () => {
        // Given a wide window at the full-height boundary
        jest.mocked(useResponsiveLayout).mockReturnValue({...CONST.NAVIGATION_TESTS.DEFAULT_USE_RESPONSIVE_LAYOUT_VALUE, shouldUseNarrowLayout: false});
        jest.mocked(useWindowDimensions).mockReturnValue({windowWidth: 1200, windowHeight: 640});
        const {result, rerender} = renderHook(() => useIsCompactLeftNavigationTabBar());
        expect(result.current).toBe(false);

        // When only the viewport height shrinks
        jest.mocked(useWindowDimensions).mockReturnValue({windowWidth: 1200, windowHeight: 639});
        rerender({});

        // Then the desktop uses one primary FAB
        expect(result.current).toBe(true);

        // When the same short window switches to the narrow navigation layout
        jest.mocked(useResponsiveLayout).mockReturnValue({...CONST.NAVIGATION_TESTS.DEFAULT_USE_RESPONSIVE_LAYOUT_VALUE, shouldUseNarrowLayout: true});
        rerender({});

        // Then its existing floating FAB appearance is preserved
        expect(result.current).toBe(false);
    });
});
