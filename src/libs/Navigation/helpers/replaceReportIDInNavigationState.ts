import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import type {NavigationRoute} from '@libs/Navigation/types';

import {isEmptyObject} from '@src/types/utils/EmptyObject';

import replaceReportIDInPath from './replaceReportIDInPath';

function pointRoutesToReport(routes: NavigationRoute[], oldReportID: string, newReportID: string) {
    for (const route of routes) {
        const params: unknown = route.params;
        const hasParams = !!params && typeof params === 'object';
        const routeReportID = hasParams && 'reportID' in params && typeof params.reportID === 'string' ? params.reportID : undefined;
        const routeBackTo = hasParams && 'backTo' in params && typeof params.backTo === 'string' ? params.backTo : undefined;

        const updatedParams: {reportID?: string; backTo?: string} = {};
        if (routeReportID === oldReportID) {
            updatedParams.reportID = newReportID;
        }
        if (routeBackTo) {
            const updatedBackTo = replaceReportIDInPath(routeBackTo, oldReportID, newReportID);
            if (updatedBackTo !== routeBackTo) {
                updatedParams.backTo = updatedBackTo;
            }
        }

        if (!isEmptyObject(updatedParams) && route.key) {
            Navigation.setParams(updatedParams, route.key);
        }

        if (route.state?.routes) {
            pointRoutesToReport(route.state.routes, oldReportID, newReportID);
        }
    }
}

/**
 * Repoints mounted navigation routes from a report that is being removed to its replacement.
 * This preserves the user's current entry point while ensuring Back cannot reveal the removed report.
 */
function replaceReportIDInNavigationState(oldReportID: string, newReportID: string) {
    if (!navigationRef.isReady()) {
        return;
    }

    pointRoutesToReport(navigationRef.getRootState()?.routes ?? [], oldReportID, newReportID);
}

export default replaceReportIDInNavigationState;
