import type {HorizontalSafeAreaReach} from '@components/HorizontalSafeArea/useHorizontalSafeAreaReach';
import {NO_REACH} from '@components/HorizontalSafeArea/useHorizontalSafeAreaReach';

/** Like HorizontalSafeArea, this does nothing on web, where the app root never pads the horizontal safe area. */
function useHorizontalSafeAreaInsets(): HorizontalSafeAreaReach {
    return NO_REACH;
}

export default useHorizontalSafeAreaInsets;
