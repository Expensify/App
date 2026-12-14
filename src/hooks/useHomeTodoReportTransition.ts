import {easing} from '@components/Modal/ReanimatedModal/utils';

import Accessibility from '@libs/Accessibility';
import {homeTodoPanelOpacity, homeTodoPanelTranslateX, registerHomeTodoReportTransition, resetHomeTodoReportTransition} from '@libs/HomeTodoReportTransition';

import CONST from '@src/CONST';

import {useEffect} from 'react';
import {withDelay, withTiming} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

const {PANEL_OFFSET, EXIT_DURATION} = CONST.HOME_TODO_REVIEW_ANIMATION;

/**
 * Lets a Home to-do review move the RHP panel of this screen out after the last report. With reduce motion on, the
 * panel only fades.
 */
function useHomeTodoReportTransition(routeKey: string) {
    const isReduceMotionEnabled = Accessibility.useReducedMotion();
    const offset = isReduceMotionEnabled ? 0 : PANEL_OFFSET;

    useEffect(() => {
        const unregister = registerHomeTodoReportTransition(routeKey, {
            playExit: (onFinished, delay) => {
                homeTodoPanelTranslateX.set(withDelay(delay, withTiming(-offset, {duration: EXIT_DURATION, easing})));
                // The exit callback runs even when the exit is interrupted, so the review never stalls.
                homeTodoPanelOpacity.set(
                    withDelay(
                        delay,
                        withTiming(0, {duration: EXIT_DURATION, easing}, () => scheduleOnRN(onFinished)),
                    ),
                );
            },
        });
        return () => {
            unregister();
            // The panel is shared by every RHP screen, so it must not stay hidden when this screen goes away mid-exit.
            resetHomeTodoReportTransition(routeKey);
        };
    }, [routeKey, offset]);
}

export default useHomeTodoReportTransition;
