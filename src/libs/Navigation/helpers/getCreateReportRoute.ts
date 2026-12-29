import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import isDefaultOwnQuery from '@libs/SearchOwnQueryUtils';
import {buildCannedSearchQuery, buildSearchQueryJSON, getSearchRootParamsFromRootState, isDefaultExpenseReportsQuery} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import type {Route} from '@src/ROUTES';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type {LinkToOptions} from './linkTo/types';

import createDynamicRoute from './dynamicRoutesUtils/createDynamicRoute';
import getTopmostFullScreenRoute from './getTopmostFullScreenRoute';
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
 * Whether the Search page in focus is the Search root. Other pages of the Search navigator, like the Saved empty state, sit above a
 * Search root that may still hold an earlier query, which getSearchRootParamsFromRootState would return.
 */
function isSearchRootFocused(): boolean {
    const searchNavigatorState = getTopmostFullScreenRoute()?.state;
    const focusedRoute = searchNavigatorState?.routes.at(searchNavigatorState.index ?? -1);
    return focusedRoute?.name === SCREENS.SEARCH.ROOT;
}

/**
 * Returns the open Search page route when it is Reports or My reports, whose snapshot createNewReport adds the new report to.
 * A Search state kept from an earlier visit is skipped, so a report created outside Search always opens over Reports.
 * Other reports searches (e.g. Approve) may not list the new report, so they are skipped too.
 */
function getOpenReportsSearchRoute(accountID: number): Route | undefined {
    if (!isSearchTopmostFullScreenRoute() || !isSearchRootFocused()) {
        return undefined;
    }

    const searchParams = getSearchRootParamsFromRootState(navigationRef.getRootState(), false);
    const queryJSON = searchParams ? buildSearchQueryJSON(searchParams.q, searchParams.rawQuery) : undefined;
    if (!searchParams || !queryJSON || !(isDefaultExpenseReportsQuery(queryJSON) || isDefaultOwnQuery(queryJSON, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, accountID))) {
        return undefined;
    }

    return ROUTES.SEARCH_ROOT.getRoute({query: searchParams.q, rawQuery: searchParams.rawQuery, name: searchParams.name, searchKey: searchParams.searchKey});
}

type CreatedReportDestination = {
    /** The open Search page when it is Reports or My reports, which createNewReport already adds the new report to. */
    openReportsSearchRoute: Route | undefined;

    /** Hashes of other searches that should also get the new report, passed to createNewReport. */
    additionalSnapshotHashes: number[];
};

/**
 * Computed before the report is created so createNewReport and navigateToCreatedReportInReports agree on the search behind the report.
 * When the open Search page isn't Reports or My reports, the report opens over Reports, so its cached results get the report too.
 */
function getCreatedReportDestination(accountID: number): CreatedReportDestination {
    const openReportsSearchRoute = getOpenReportsSearchRoute(accountID);
    if (openReportsSearchRoute) {
        return {openReportsSearchRoute, additionalSnapshotHashes: []};
    }

    const reportsRootQueryHash = buildSearchQueryJSON(getReportsRootQuery())?.hash;
    return {openReportsSearchRoute, additionalSnapshotHashes: reportsRootQueryHash === undefined ? [] : [reportsRootQueryHash]};
}

/**
 * Opens a newly created report over a reports search so back navigation returns there instead of Inbox.
 */
function navigateToCreatedReportInReports(reportID: string, {openReportsSearchRoute}: CreatedReportDestination, options?: LinkToOptions) {
    // Switching to another reports search would show its cached results without the new report.
    if (openReportsSearchRoute) {
        Navigation.navigate(ROUTES.SEARCH_MONEY_REQUEST_REPORT.getRoute({reportID, backTo: openReportsSearchRoute}), options);
        return;
    }

    const reportsRootRoute = getReportsRootRoute();
    Navigation.navigate(reportsRootRoute, options);
    Navigation.setNavigationActionToMicrotaskQueue(() => {
        Navigation.navigate(ROUTES.SEARCH_MONEY_REQUEST_REPORT.getRoute({reportID, backTo: reportsRootRoute}));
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
