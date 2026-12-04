import doesTabBarJoinStackTransitions from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/doesTabBarJoinStackTransitions';
import TabRootRevealingContext from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/TabRootRevealingContext';
import {isAtTabRootLevel} from '@libs/Navigation/helpers/isTabRouteAtRoot';

import {useContext, useEffect, useRef} from 'react';

import type UseReportTabRootRevealing from './types';

/**
 * UIKit starts the swipe-back gesture on its own and the navigation state follows only once the gesture ends, so a
 * stack whose root is a tab root reports the root starting to appear, and the tab bar comes back with the root screen
 * instead of after it. The root counts as appearing only after the screen on top started leaving. A cancelled gesture is
 * reported by the screen that stays on top, since RNScreens tells the root nothing when it slides back out, and either
 * screen ending a transition that puts the top one back over the root ends the reveal as well.
 */
const useReportTabRootRevealing: UseReportTabRootRevealing = (state, descriptors) => {
    const setIsRevealing = useContext(TabRootRevealingContext);
    const rootRoute = state.routes.at(0);
    const topRoute = state.routes.at(-1);
    // A bar that stays out of the stack transitions would be drawn above the leaving screen, so nothing reveals it early.
    const isRootTabRoot = doesTabBarJoinStackTransitions && !!rootRoute && isAtTabRootLevel(rootRoute.name);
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
        const unsubscribeFromTransitionStart = rootNavigation.addListener('transitionStart', (event) => {
            if (event.data?.closing !== false || !isTopLeavingRef.current) {
                return;
            }
            setIsRevealing(true);
        });
        // A root that finished leaving is not coming back into view, whatever reported it as revealing.
        const unsubscribeFromTransitionEnd = rootNavigation.addListener('transitionEnd', (event) => {
            if (event.data?.closing !== true) {
                return;
            }
            setIsRevealing(false);
        });
        return () => {
            unsubscribeFromTransitionStart();
            unsubscribeFromTransitionEnd();
        };
    }, [rootNavigation, setIsRevealing]);

    useEffect(() => {
        if (!topNavigation) {
            return;
        }
        const clearTopLeaving = () => {
            isTopLeavingRef.current = false;
        };
        const unsubscribeFromTransitionStart = topNavigation.addListener('transitionStart', (event) => {
            isTopLeavingRef.current = event.data?.closing === true;
        });
        // A screen covering the stack also makes the top screen leave, so the mark ends with the transition. A top screen
        // that finished appearing covers the root again, so the root is not revealing then either.
        const unsubscribeFromTransitionEnd = topNavigation.addListener('transitionEnd', (event) => {
            clearTopLeaving();
            if (event.data?.closing !== false) {
                return;
            }
            setIsRevealing(false);
        });
        const unsubscribeFromGestureCancel = topNavigation.addListener('gestureCancel', () => {
            clearTopLeaving();
            setIsRevealing(false);
        });
        return () => {
            clearTopLeaving();
            unsubscribeFromTransitionStart();
            unsubscribeFromTransitionEnd();
            unsubscribeFromGestureCancel();
        };
    }, [topNavigation, setIsRevealing]);
};

export default useReportTabRootRevealing;
