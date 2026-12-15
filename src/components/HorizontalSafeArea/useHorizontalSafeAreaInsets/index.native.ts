import HorizontalSafeAreaContext, {HORIZONTAL_SAFE_AREA_PLACEMENT} from '@components/HorizontalSafeArea/HorizontalSafeAreaContext';
import type {HorizontalSafeAreaReach} from '@components/HorizontalSafeArea/useHorizontalSafeAreaReach';
import {NO_REACH} from '@components/HorizontalSafeArea/useHorizontalSafeAreaReach';

import useSafeAreaInsets from '@hooks/useSafeAreaInsets';

import {useContext} from 'react';

/**
 * The side insets HorizontalSafeArea would keep a view out of, for a view that can't be wrapped in one, like an absolute
 * header over a navigator. None where an ancestor already keeps out of them.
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
