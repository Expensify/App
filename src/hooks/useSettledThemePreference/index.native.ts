/** Ignore brief system appearance changes when switching between apps on iOS. */
import useDebouncedState from '@hooks/useDebouncedState';

import type {ThemePreferenceWithoutSystem} from '@styles/theme/types';

import {useEffect} from 'react';

function useSettledThemePreference(preference: ThemePreferenceWithoutSystem): ThemePreferenceWithoutSystem {
    const [, debouncedTheme, setDebouncedTheme] = useDebouncedState(preference);

    useEffect(() => {
        setDebouncedTheme(preference);
    }, [setDebouncedTheme, preference]);

    return debouncedTheme;
}

export default useSettledThemePreference;
