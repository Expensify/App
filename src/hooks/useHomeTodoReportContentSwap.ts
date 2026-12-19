import {
    getHomeTodoContentRouteKey,
    homeTodoContentOpacity,
    homeTodoContentTranslateX,
    playHomeTodoContentEnter,
    registerHomeTodoContentView,
    subscribeToHomeTodoContentMoving,
} from '@libs/HomeTodoReportContentSwap';

import {useEffect, useSyncExternalStore} from 'react';
import {useAnimatedStyle} from 'react-native-reanimated';

/**
 * Returns the style that moves the content of the report screen with `routeKey` while the Home review arrows swap
 * reports, and moves the next report in once it renders. The style applies only during the swap, because on web a
 * transform changes where `position: fixed` children are placed.
 *
 * Pass `isContentReady` as false while the next report is still loading content that changes its layout. Otherwise
 * the move ends on a half-built report and the rest of it pops in without the animation.
 */
function useHomeTodoReportContentSwap(routeKey: string, reportID: string | undefined, isContentReady = true) {
    // Every mounted report screen calls this, so the snapshot is a boolean to re-render only the screen being swapped.
    const isContentMoving = useSyncExternalStore(subscribeToHomeTodoContentMoving, () => getHomeTodoContentRouteKey() === routeKey);
    const contentStyle = useAnimatedStyle(() => ({
        opacity: homeTodoContentOpacity.get(),
        transform: [{translateX: homeTodoContentTranslateX.get()}],
    }));

    useEffect(() => registerHomeTodoContentView(routeKey), [routeKey]);

    useEffect(() => {
        if (!isContentReady) {
            return;
        }
        playHomeTodoContentEnter(routeKey, reportID);
    }, [routeKey, reportID, isContentReady]);

    return isContentMoving ? contentStyle : undefined;
}

export default useHomeTodoReportContentSwap;
