import type {HorizontalSafeAreaReach} from '@components/HorizontalSafeArea/useHorizontalSafeAreaReach';
import {NO_REACH} from '@components/HorizontalSafeArea/useHorizontalSafeAreaReach';

/** The web app root never pads the horizontal safe area, so nothing keeps out of it (see HorizontalSafeArea). */
function useHorizontalSafeAreaInsets(): HorizontalSafeAreaReach {
    return NO_REACH;
}

export default useHorizontalSafeAreaInsets;
