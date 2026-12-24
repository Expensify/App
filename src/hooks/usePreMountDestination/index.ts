import Log from '@libs/Log';
import dismissModalOverPreInsertedRoute from '@libs/Navigation/helpers/dismissModalOverPreInsertedRoute';
import Navigation from '@libs/Navigation/Navigation';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {Scheduler} from '@libs/Scheduler';
import type {IdleTask} from '@libs/Scheduler';

import CONST from '@src/CONST';
import type {Route} from '@src/ROUTES';

import {useEffect, useRef} from 'react';

import type {AfterTransition, UsePreMountDestinationOptions, UsePreMountDestinationResult} from './types';

const PRE_INSERT_OPEN_TRANSITION_START_WAIT_MS = 500;

type TransitionCancelHandle = {
    cancel: () => void;
};

/**
 * Pre-mounts a fullscreen destination behind an open RHP so modal dismissal reveals an already-rendered screen.
 *
 * Use this for RHP-to-fullscreen flows where the destination route is known at mount time. The pre-insert is scheduled
 * after the RHP open transition. Narrow layout inserts the route under the RHP, wide layout pre-mounts the destination
 * screen hidden inside the current tab navigator (see Navigation.preInsertFullscreenUnderRHP).
 * Without pre-mounting, dismiss creates a visible gap (narrow) or flashes the previous page (wide) while React mounts
 * the destination tree.
 */
function usePreMountDestination(route: Route | undefined, options?: UsePreMountDestinationOptions): UsePreMountDestinationResult {
    const {destinationStrategy = CONST.DESTINATION_STRATEGY.PRE_INSERT, shouldPreservePreInsertedRouteOnUnmount} = options ?? {};

    const preInsertTaskRef = useRef<IdleTask | undefined>(undefined);
    const transitionCancelHandleRef = useRef<TransitionCancelHandle | undefined>(undefined);
    const hasRevealBeenCalledRef = useRef(false);
    const preInsertedRouteRef = useRef<Route | undefined>(undefined);
    const shouldPreservePreInsertedRouteOnUnmountRef = useRef(shouldPreservePreInsertedRouteOnUnmount);

    function cancelPreInsert() {
        transitionCancelHandleRef.current?.cancel();
        transitionCancelHandleRef.current = undefined;
        preInsertTaskRef.current?.cancel();
        preInsertTaskRef.current = undefined;
    }

    function removePreInsertedRouteIfNeeded() {
        if (!preInsertedRouteRef.current) {
            return;
        }

        if (Navigation.getIsFullscreenPreInsertedUnderRHP()) {
            Navigation.removePreInsertedFullscreenIfNeeded();
        }

        preInsertedRouteRef.current = undefined;
    }

    function runPreInsert(routeToPreInsert: Route) {
        preInsertTaskRef.current = undefined;

        if (Navigation.getIsFullscreenPreInsertedUnderRHP()) {
            return;
        }

        Navigation.preInsertFullscreenUnderRHP(routeToPreInsert);

        if (Navigation.getIsFullscreenPreInsertedUnderRHP()) {
            preInsertedRouteRef.current = routeToPreInsert;
        }
    }

    function revealDestination(afterTransition?: AfterTransition) {
        hasRevealBeenCalledRef.current = true;
        cancelPreInsert();

        if (route && preInsertedRouteRef.current === route && Navigation.getIsFullscreenPreInsertedUnderRHP()) {
            preInsertedRouteRef.current = undefined;

            // Only wide layout records a pre-mounted route key (see Navigation.preInsertFullscreenUnderRHP). There the destination
            // is already mounted hidden inside the tab navigator, so reveal shows that screen instead of building a new one.
            if (Navigation.getPreMountedFullscreenRouteKey(route)) {
                Navigation.revealRouteBeforeDismissingModal(route, {afterTransition});
                return;
            }
            dismissModalOverPreInsertedRoute(afterTransition);
            return;
        }

        // Reaching here means we're not consuming this hook's own pre-inserted route. If the global pre-inserted flag is still
        // set it is stale (e.g. preserved across a route change) and would mis-drive getSubmitHandler on the next submit. This
        // should not happen under the single-pre-inserter invariant, so surface it loudly rather than leaving it silent.
        if (Navigation.getIsFullscreenPreInsertedUnderRHP()) {
            Log.alert('[usePreMountDestination] reveal() reached the non-owned path while a pre-inserted fullscreen flag is still set');
        }

        if (!route) {
            Navigation.dismissModal({afterTransition});
            return;
        }

        if (afterTransition) {
            Navigation.revealRouteBeforeDismissingModal(route, {afterTransition});
            return;
        }

        Navigation.revealRouteBeforeDismissingModal(route);
    }

    function cleanupPreMount() {
        cancelPreInsert();
        removePreInsertedRouteIfNeeded();
    }

    // Keep this passive so route-change cleanup reads the preserve callback from the route being cleaned up.
    useEffect(() => {
        shouldPreservePreInsertedRouteOnUnmountRef.current = shouldPreservePreInsertedRouteOnUnmount;
    }, [shouldPreservePreInsertedRouteOnUnmount]);

    useEffect(() => {
        hasRevealBeenCalledRef.current = false;

        return () => {
            cancelPreInsert();

            // A wide pre-mount is only shown by a reveal, which takes its key. A plain dismiss would leave it hidden in the stack.
            if (hasRevealBeenCalledRef.current || (shouldPreservePreInsertedRouteOnUnmountRef.current?.() && !Navigation.getPreMountedFullscreenRouteKey())) {
                return;
            }

            removePreInsertedRouteIfNeeded();
        };
    }, [route]);

    useEffect(() => {
        if (route && destinationStrategy === CONST.DESTINATION_STRATEGY.PRE_INSERT && preInsertedRouteRef.current !== route) {
            transitionCancelHandleRef.current = TransitionTracker.runAfterTransitions({
                callback: () => {
                    preInsertTaskRef.current = Scheduler.scheduleWhenIdle(() => {
                        // The wait above can resolve before the RHP open starts, so also wait for a running transition
                        transitionCancelHandleRef.current = TransitionTracker.runAfterTransitions({callback: () => runPreInsert(route)});
                    });
                },
                maxWaitForUpcomingTransitionMs: PRE_INSERT_OPEN_TRANSITION_START_WAIT_MS,
                waitForUpcomingTransition: true,
            });
        }

        return () => {
            cancelPreInsert();
        };
    }, [route, destinationStrategy]);

    return {
        reveal: revealDestination,
        cleanupPreMount,
    };
}

export default usePreMountDestination;
export type {AfterTransition} from './types';
