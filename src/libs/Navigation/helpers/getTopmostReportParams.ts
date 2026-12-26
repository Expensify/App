import type {RootNavigatorParamList} from '@libs/Navigation/types';

import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import type {NavigationState, PartialState} from '@react-navigation/native';

// This function is in a separate file than Navigation.ts to avoid cyclic dependency.

/**
 * Find the last visited report screen in the navigation state and get its params.
 *
 * @param state - The react-navigation state
 * @returns - It's possible that there is no report screen
 */

type State = NavigationState | NavigationState<RootNavigatorParamList> | PartialState<NavigationState>;

type FocusedReportParams = {
    reportID: string;
    reportActionID?: string;
};

function getReportParamsFromRoute(route: {params?: unknown} | undefined): FocusedReportParams | undefined {
    const params = route?.params;
    if (!params || typeof params !== 'object' || !('reportID' in params) || typeof params.reportID !== 'string') {
        return;
    }

    return {
        reportID: params.reportID,
        reportActionID: 'reportActionID' in params && typeof params.reportActionID === 'string' ? params.reportActionID : undefined,
    };
}

function getTopmostReportParams(state: State): FocusedReportParams | undefined {
    if (!state) {
        return;
    }

    let topmostReportsSplitNavigator = state.routes?.findLast((route) => route.name === NAVIGATORS.REPORTS_SPLIT_NAVIGATOR);

    if (!topmostReportsSplitNavigator) {
        const rootTab = state.routes?.findLast((route) => route.name === NAVIGATORS.TAB_NAVIGATOR);
        const activeTab = rootTab?.state?.routes?.at(rootTab.state.index ?? 0);

        // The Concierge page shows its own report while it is the open tab
        topmostReportsSplitNavigator =
            activeTab?.name === NAVIGATORS.CONCIERGE_SPLIT_NAVIGATOR ? activeTab : rootTab?.state?.routes?.findLast((route) => route.name === NAVIGATORS.REPORTS_SPLIT_NAVIGATOR);
    }

    if (!topmostReportsSplitNavigator) {
        return;
    }

    const topmostReport = topmostReportsSplitNavigator.state?.routes.findLast((route) => route.name === SCREENS.REPORT);

    if (!topmostReport) {
        return;
    }

    return getReportParamsFromRoute(topmostReport);
}

export default getTopmostReportParams;
export {getReportParamsFromRoute};
export type {FocusedReportParams};
