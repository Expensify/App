import HorizontalSafeAreaContext, {HORIZONTAL_SAFE_AREA_PLACEMENT} from '@components/HorizontalSafeArea/HorizontalSafeAreaContext';
import type {HorizontalSafeAreaReach} from '@components/HorizontalSafeArea/useHorizontalSafeAreaReach';
import {NO_REACH} from '@components/HorizontalSafeArea/useHorizontalSafeAreaReach';

import useSafeAreaInsets from '@hooks/useSafeAreaInsets';

import {useContext} from 'react';

/**
 * The side safe area insets, for a view that can't be wrapped in HorizontalSafeArea, like an absolutely positioned header.
 * Zero where a parent already applies them.
 */
function useHorizontalSafeAreaInsets(): HorizontalSafeAreaReach {
    const {left, right} = useSafeAreaInsets();
    const placement = useContext(HorizontalSafeAreaContext);
    if (placement !== HORIZONTAL_SAFE_AREA_PLACEMENT.OUTSIDE) {
        return NO_REACH;
    }
    return {left, right};
}

export default useHorizontalSafeAreaInsets;
