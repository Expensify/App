import Accessibility from '@libs/Accessibility';
import {playHomeTodoContentSwap} from '@libs/HomeTodoReportContentSwap';

import {useNavigation, useRoute} from '@react-navigation/native';

/**
 * Returns a function that plays the Home review content swap on the current report screen. `showNextReport` gets the
 * screen and navigator to update, because another screen may be focused by the time the exit ends.
 */
function usePlayHomeTodoContentSwap() {
    const route = useRoute();
    const navigation = useNavigation();
    const isReduceMotionEnabled = Accessibility.useReducedMotion();

    return (direction: 1 | -1, nextReportID: string, showNextReport: (routeKey: string, navigatorKey: string | undefined) => void) => {
        const navigatorKey = navigation.getState()?.key;
        playHomeTodoContentSwap(route.key, direction, nextReportID, () => showNextReport(route.key, navigatorKey), isReduceMotionEnabled);
    };
}

export default usePlayHomeTodoContentSwap;
