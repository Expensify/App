import Log from '@libs/Log';
import type {RootNavigatorParamList} from '@libs/Navigation/types';

import NAVIGATORS from '@src/NAVIGATORS';

import type {NavigationContainerRef} from '@react-navigation/native';

import {StackActions} from '@react-navigation/native';

/**
 * Closes the given number of RHP screens, if there are no more than that, closes the entire RHP.
 */
export default function closeRHPFlow(navigationRef: NavigationContainerRef<RootNavigatorParamList>, screenCount = 1) {
    if (!navigationRef.isReady()) {
        return;
    }
    const state = navigationRef.getState();
    const lastRoute = state.routes.at(-1);
    const isLastRouteRHP = lastRoute?.name === NAVIGATORS.RIGHT_MODAL_NAVIGATOR;

    if (!isLastRouteRHP) {
        Log.warn('RHP Navigator has not been found when calling closeRHPFlow function');
        return;
    }

    let target = state.key;
    let popCount = 1;

    const hasMoreRoutesThanScreenCount = lastRoute?.state?.routes?.length && lastRoute.state.routes.length > screenCount;
    if (lastRoute?.state?.key && hasMoreRoutesThanScreenCount) {
        target = lastRoute.state.key;
        popCount = screenCount;
    }
    navigationRef.dispatch({...StackActions.pop(popCount), target});
}
