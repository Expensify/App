import TabRootRevealingContext from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/TabRootRevealingContext';
import {isAtTabRootLevel} from '@libs/Navigation/helpers/isTabRouteAtRoot';

import {useContext, useEffect, useRef} from 'react';

import type UseReportTabRootRevealing from './types';

/**
 * UIKit starts the swipe-back gesture on its own and the navigation state follows only once the gesture ends, so a
 * stack whose root is a tab root reports the root starting to appear, and the tab bar comes back with the root screen
 * instead of after it. A cancelled gesture is reported by the screen that stays on top, since RNScreens tells the root
 * nothing when it slides back out.
 */
const useReportTabRootRevealing: UseReportTabRootRevealing = (state, descriptors) => {
    const setIsRevealing = useContext(TabRootRevealingContext);
    const rootRoute = state.routes.at(0);
    const topRoute = state.routes.at(-1);
    const isRootTabRoot = !!rootRoute && isAtTabRootLevel(rootRoute.name);
    const rootNavigation = isRootTabRoot ? descriptors[rootRoute.key]?.navigation : undefined;
    const topNavigation = isRootTabRoot && topRoute && topRoute.key !== rootRoute.key ? descriptors[topRoute.key]?.navigation : undefined;
    // The root also starts to appear when a screen above the whole stack goes away, like a dismissed modal, and that can
    // reach JS after the state has already pushed a screen over the root. Only a pop of this stack makes the screen on
    // top start leaving first, so the root appearing counts only then.
    const isTopLeavingRef = useRef(false);

    useEffect(() => {
        if (!rootNavigation) {
            return;
        }
        return rootNavigation.addListener('transitionStart', (event) => {
            if (event.data?.closing !== false || !isTopLeavingRef.current) {
                return;
            }
            setIsRevealing(true);
        });
    }, [rootNavigation, setIsRevealing]);

    useEffect(() => {
        if (!topNavigation) {
            return;
        }
        const stopLeaving = () => {
            isTopLeavingRef.current = false;
        };
        const unsubscribeFromTransitionStart = topNavigation.addListener('transitionStart', (event) => {
            isTopLeavingRef.current = event.data?.closing === true;
        });
        // A screen covering the stack also makes the top screen leave, so the mark ends with the transition.
        const unsubscribeFromTransitionEnd = topNavigation.addListener('transitionEnd', stopLeaving);
        const unsubscribeFromGestureCancel = topNavigation.addListener('gestureCancel', () => {
            stopLeaving();
            setIsRevealing(false);
        });
        return () => {
            stopLeaving();
            unsubscribeFromTransitionStart();
            unsubscribeFromTransitionEnd();
            unsubscribeFromGestureCancel();
        };
    }, [topNavigation, setIsRevealing]);
};

export default useReportTabRootRevealing;
