import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import {buildCannedSearchQuery, buildSearchQueryJSON, getSearchRootParamsFromRootState, isDefaultExpenseReportsQuery, isDefaultOwnQuery} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import type {Route} from '@src/ROUTES';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';

import type {LinkToOptions} from './linkTo/types';

import createDynamicRoute from './dynamicRoutesUtils/createDynamicRoute';
import isSearchTopmostFullScreenRoute from './isSearchTopmostFullScreenRoute';

type GetCreateReportRouteParams = {
    reportID: string;
};

function getReportsRootQuery() {
    return buildCannedSearchQuery({type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT});
}

function getReportsRootRoute() {
    return ROUTES.SEARCH_ROOT.getRoute({
        query: getReportsRootQuery(),
        searchKey: CONST.SEARCH.SEARCH_KEYS.REPORTS,
    });
}

function navigateToCreateReportWorkspaceSelection(options?: LinkToOptions) {
    Navigation.navigate(getReportsRootRoute(), options);
    Navigation.setNavigationActionToMicrotaskQueue(() => {
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.NEW_REPORT_WORKSPACE_SELECTION.path));
    });
}

/**
 * Returns the latest Search page route when it is Reports or My reports, whose snapshot createNewReport adds the new report to.
 * Other reports searches (e.g. Approve) may not list the new report, so they are skipped.
 */
function getLatestReportsSearchRoute(accountID: number): Route | undefined {
    const searchParams = getSearchRootParamsFromRootState(navigationRef.getRootState(), false);
    const queryJSON = searchParams ? buildSearchQueryJSON(searchParams.q, searchParams.rawQuery) : undefined;
    if (!searchParams || !queryJSON || !(isDefaultExpenseReportsQuery(queryJSON) || isDefaultOwnQuery(queryJSON, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, accountID))) {
        return undefined;
    }

    return ROUTES.SEARCH_ROOT.getRoute({query: searchParams.q, rawQuery: searchParams.rawQuery, name: searchParams.name, searchKey: searchParams.searchKey});
}

type CreatedReportDestination = {
    /** The latest Search page when it is Reports or My reports, which createNewReport already adds the new report to. */
    latestReportsSearchRoute: Route | undefined;

    /** Hashes of other searches that should also get the new report, passed to createNewReport. */
    additionalSnapshotHashes: number[];
};

/**
 * Computed before the report is created so createNewReport and navigateToCreatedReportInReports agree on the search behind the report.
 * When the latest Search page isn't Reports or My reports, the report opens over Reports, so its cached results get the report too.
 */
function getCreatedReportDestination(accountID: number): CreatedReportDestination {
    const latestReportsSearchRoute = getLatestReportsSearchRoute(accountID);
    if (latestReportsSearchRoute) {
        return {latestReportsSearchRoute, additionalSnapshotHashes: []};
    }

    const reportsRootQueryHash = buildSearchQueryJSON(getReportsRootQuery())?.hash;
    return {latestReportsSearchRoute, additionalSnapshotHashes: reportsRootQueryHash === undefined ? [] : [reportsRootQueryHash]};
}

/**
 * Opens a newly created report over a reports search so back navigation returns there instead of Inbox.
 */
function navigateToCreatedReportInReports(reportID: string, {latestReportsSearchRoute}: CreatedReportDestination, options?: LinkToOptions) {
    // Switching to another reports search would show its cached results without the new report.
    if (latestReportsSearchRoute && isSearchTopmostFullScreenRoute()) {
        Navigation.navigate(ROUTES.SEARCH_MONEY_REQUEST_REPORT.getRoute({reportID, backTo: latestReportsSearchRoute}), options);
        return;
    }

    const reportsSearchRoute = latestReportsSearchRoute ?? getReportsRootRoute();
    Navigation.navigate(reportsSearchRoute, options);
    Navigation.setNavigationActionToMicrotaskQueue(() => {
        Navigation.navigate(ROUTES.SEARCH_MONEY_REQUEST_REPORT.getRoute({reportID, backTo: reportsSearchRoute}));
    });
}

function getCreateReportRoute({reportID}: GetCreateReportRouteParams): Route {
    const activeRoute = Navigation.getActiveRoute();

    if (isSearchTopmostFullScreenRoute()) {
        return ROUTES.SEARCH_MONEY_REQUEST_REPORT.getRoute({reportID, backTo: activeRoute});
    }

    return ROUTES.REPORT_WITH_ID.getRoute(reportID, undefined, undefined, activeRoute);
}

export default getCreateReportRoute;
export {getCreatedReportDestination, getReportsRootRoute, navigateToCreatedReportInReports, navigateToCreateReportWorkspaceSelection};
