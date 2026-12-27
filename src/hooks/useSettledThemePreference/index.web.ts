import type {ThemePreferenceWithoutSystem} from '@styles/theme/types';

import {useDeferredValue} from 'react';

/** Let navigation take priority without waiting for the native appearance timer. */
function useSettledThemePreference(preference: ThemePreferenceWithoutSystem): ThemePreferenceWithoutSystem {
    return useDeferredValue(preference);
}

export default useSettledThemePreference;
