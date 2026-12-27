import {act, renderHook} from '@testing-library/react-native';

import useNativeThemePreference from '@hooks/useSettledThemePreference/index.native';
import useWebThemePreference from '@hooks/useSettledThemePreference/index.web';

import type {ThemePreferenceWithoutSystem} from '@styles/theme/types';

import CONST from '@src/CONST';

describe('useSettledThemePreference', () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();
    });

    it('applies saved web colors and contrast without waiting for the native timer', () => {
        // Given the device appearance is dark and the clock is frozen
        const {result, rerender} = renderHook<ThemePreferenceWithoutSystem, ThemePreferenceWithoutSystem>(useWebThemePreference, {initialProps: CONST.THEME.DARK});
        expect(result.current).toBe(CONST.THEME.DARK);

        // When the user saves Light and then enables high contrast
        rerender(CONST.THEME.LIGHT);
        expect(result.current).toBe(CONST.THEME.LIGHT);
        rerender(CONST.THEME.LIGHT_CONTRAST);

        // Then React can apply both changes without advancing the clock
        expect(result.current).toBe(CONST.THEME.LIGHT_CONTRAST);
    });

    it('ignores a brief native appearance change but applies a stable choice', () => {
        // Given the app is dark before switching to another app
        const {result, rerender} = renderHook<ThemePreferenceWithoutSystem, ThemePreferenceWithoutSystem>(useNativeThemePreference, {initialProps: CONST.THEME.DARK});

        // When the system briefly reports light and returns to dark before the timer expires
        rerender(CONST.THEME.LIGHT);
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.USE_DEBOUNCED_STATE_DELAY - 1);
        });
        expect(result.current).toBe(CONST.THEME.DARK);
        rerender(CONST.THEME.DARK);
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.USE_DEBOUNCED_STATE_DELAY);
        });

        // Then the app stays dark until a later change lasts for the full delay
        expect(result.current).toBe(CONST.THEME.DARK);
        rerender(CONST.THEME.LIGHT);
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.USE_DEBOUNCED_STATE_DELAY);
        });
        expect(result.current).toBe(CONST.THEME.LIGHT);
    });
});
