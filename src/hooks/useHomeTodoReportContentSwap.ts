import {homeTodoContentOpacity, homeTodoContentTranslateX, isHomeTodoContentMoving, playHomeTodoContentEnter, subscribeToHomeTodoContentMoving} from '@libs/HomeTodoReportContentSwap';

import {useEffect, useSyncExternalStore} from 'react';
import {useAnimatedStyle} from 'react-native-reanimated';

/**
 * Returns the style that moves the report content while the Home to-do arrows swap reports, and moves the next report in
 * once it renders. The style applies only during the swap, because on web a transform changes where `position: fixed`
 * children are placed.
 */
function useHomeTodoReportContentSwap(reportID: string | undefined) {
    const isMoving = useSyncExternalStore(subscribeToHomeTodoContentMoving, isHomeTodoContentMoving);
    const contentStyle = useAnimatedStyle(() => ({
        opacity: homeTodoContentOpacity.get(),
        transform: [{translateX: homeTodoContentTranslateX.get()}],
    }));

    useEffect(() => {
        playHomeTodoContentEnter();
    }, [reportID]);

    return isMoving ? contentStyle : undefined;
}

export default useHomeTodoReportContentSwap;
