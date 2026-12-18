import Navigation from '@libs/Navigation/Navigation';
import {buildCannedSearchQuery, buildQueryStringFromFilterFormValues, buildSearchQueryJSON, getSearchRootParamsFromRootState} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import createDynamicRoute from '@src/libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import getCreateReportRoute, {
    getCreatedReportDestination,
    getReportsRootRoute,
    navigateToCreatedReportInReports,
    navigateToCreateReportWorkspaceSelection,
} from '@src/libs/Navigation/helpers/getCreateReportRoute';
import getTopmostFullScreenRoute from '@src/libs/Navigation/helpers/getTopmostFullScreenRoute';
import isSearchTopmostFullScreenRoute from '@src/libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import NAVIGATORS from '@src/NAVIGATORS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    getActiveRoute: jest.fn(),
    setNavigationActionToMicrotaskQueue: jest.fn((callback: () => void) => callback()),
}));

jest.mock('@libs/Navigation/navigationRef', () => ({
    isReady: jest.fn(() => false),
    getRootState: jest.fn(),
}));

jest.mock('@libs/SearchQueryUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/SearchQueryUtils'),
    getSearchRootParamsFromRootState: jest.fn(),
}));

jest.mock('@src/libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => jest.fn());

jest.mock('@src/libs/Navigation/helpers/getTopmostFullScreenRoute', () => jest.fn());

describe('getCreateReportRoute', () => {
    const mockNavigate = jest.mocked(Navigation.navigate);
    const mockGetActiveRoute = jest.mocked(Navigation.getActiveRoute);
    const mockSetNavigationActionToMicrotaskQueue = jest.mocked(Navigation.setNavigationActionToMicrotaskQueue);
    const mockIsSearchTopmostFullScreenRoute = jest.mocked(isSearchTopmostFullScreenRoute);
    const mockGetSearchRootParamsFromRootState = jest.mocked(getSearchRootParamsFromRootState);
    const mockGetTopmostFullScreenRoute = jest.mocked(getTopmostFullScreenRoute);
    const mockFocusedSearchScreen = (focusedScreen: string) =>
        mockGetTopmostFullScreenRoute.mockReturnValue({
            key: 'search-navigator',
            name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR,
            state: {
                routes: [
                    {key: 'root', name: SCREENS.SEARCH.ROOT},
                    {key: 'focused', name: focusedScreen},
                ],
                index: 1,
            },
        });
    const reportsRootQueryHash = buildSearchQueryJSON(buildCannedSearchQuery({type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT}))?.hash;

    beforeEach(() => {
        jest.clearAllMocks();
        mockGetActiveRoute.mockReturnValue('workspace/123');
        mockIsSearchTopmostFullScreenRoute.mockReturnValue(false);
        mockGetSearchRootParamsFromRootState.mockReturnValue(undefined);
        mockFocusedSearchScreen(SCREENS.SEARCH.ROOT);
    });

    it('returns the Reports search root route', () => {
        expect(getReportsRootRoute()).toBe(
            ROUTES.SEARCH_ROOT.getRoute({
                query: buildCannedSearchQuery({type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT}),
                searchKey: CONST.SEARCH.SEARCH_KEYS.REPORTS,
            }),
        );
    });

    it('returns the search money request report route when Search is the topmost fullscreen route', () => {
        mockGetActiveRoute.mockReturnValue('search?q=type:expense');
        mockIsSearchTopmostFullScreenRoute.mockReturnValue(true);

        expect(getCreateReportRoute({reportID: '42'})).toBe(
            ROUTES.SEARCH_MONEY_REQUEST_REPORT.getRoute({
                reportID: '42',
                backTo: 'search?q=type:expense',
            }),
        );
    });

    it('returns the default report route when Search is not the topmost fullscreen route', () => {
        expect(getCreateReportRoute({reportID: '42'})).toBe(ROUTES.REPORT_WITH_ID.getRoute('42', undefined, undefined, 'workspace/123'));
    });

    it('navigates to the Reports search root and then opens workspace selection in the microtask queue', () => {
        navigateToCreateReportWorkspaceSelection({forceReplace: true});

        expect(mockNavigate).toHaveBeenCalledTimes(2);
        expect(mockNavigate).toHaveBeenNthCalledWith(1, getReportsRootRoute(), {forceReplace: true});
        expect(mockSetNavigationActionToMicrotaskQueue).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenNthCalledWith(2, createDynamicRoute(DYNAMIC_ROUTES.NEW_REPORT_WORKSPACE_SELECTION.path));
    });

    it('opens the created report over the open reports search instead of switching to Reports', () => {
        // Given the user is on My reports, whose snapshot is the one createNewReport adds the new report to
        const myReportsQuery = buildQueryStringFromFilterFormValues({type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, from: ['1']});
        mockIsSearchTopmostFullScreenRoute.mockReturnValue(true);
        mockGetSearchRootParamsFromRootState.mockReturnValue({q: myReportsQuery, searchKey: CONST.SEARCH.SEARCH_KEYS.MY_REPORTS});

        // When the created report is opened after the upgrade
        navigateToCreatedReportInReports('42', getCreatedReportDestination(1));

        // Then it opens over My reports, so the list behind it shows the new report without a refresh
        const myReportsRoute = ROUTES.SEARCH_ROOT.getRoute({query: myReportsQuery, searchKey: CONST.SEARCH.SEARCH_KEYS.MY_REPORTS});
        expect(mockNavigate).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.SEARCH_MONEY_REQUEST_REPORT.getRoute({reportID: '42', backTo: myReportsRoute}), undefined);
    });

    it('navigates to Reports before opening the created report when the open search does not list reports', () => {
        // Given the user is on Expenses, whose snapshot never gets the new report
        mockIsSearchTopmostFullScreenRoute.mockReturnValue(true);
        mockGetSearchRootParamsFromRootState.mockReturnValue({q: buildCannedSearchQuery({type: CONST.SEARCH.DATA_TYPES.EXPENSE})});

        // When the created report is opened after the upgrade
        navigateToCreatedReportInReports('42', getCreatedReportDestination(1));

        // Then Reports opens first so going back from the report returns to Reports
        expect(mockNavigate).toHaveBeenCalledTimes(2);
        expect(mockNavigate).toHaveBeenNthCalledWith(1, getReportsRootRoute(), undefined);
        expect(mockNavigate).toHaveBeenNthCalledWith(2, ROUTES.SEARCH_MONEY_REQUEST_REPORT.getRoute({reportID: '42', backTo: getReportsRootRoute()}));
    });

    it('navigates to Reports before opening the created report when Search is not the topmost fullscreen route and no reports search was opened', () => {
        // Given the user started the upgrade outside Search and has not opened a reports search, so no snapshot got the new report
        mockIsSearchTopmostFullScreenRoute.mockReturnValue(false);

        // When the created report is opened after the upgrade
        navigateToCreatedReportInReports('42', getCreatedReportDestination(1));

        // Then Reports opens first so going back from the report returns to Reports instead of Inbox
        expect(mockNavigate).toHaveBeenCalledTimes(2);
        expect(mockNavigate).toHaveBeenNthCalledWith(1, getReportsRootRoute(), undefined);
        expect(mockNavigate).toHaveBeenNthCalledWith(2, ROUTES.SEARCH_MONEY_REQUEST_REPORT.getRoute({reportID: '42', backTo: getReportsRootRoute()}));
    });

    it('navigates to Reports before opening the created report when Search is not the topmost fullscreen route, even after My reports was opened', () => {
        // Given the user started the upgrade from Home after last opening My reports, whose Search state is still kept
        const myReportsQuery = buildQueryStringFromFilterFormValues({type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, from: ['1']});
        mockIsSearchTopmostFullScreenRoute.mockReturnValue(false);
        mockGetSearchRootParamsFromRootState.mockReturnValue({q: myReportsQuery, searchKey: CONST.SEARCH.SEARCH_KEYS.MY_REPORTS});

        // When the created report is opened after the upgrade
        navigateToCreatedReportInReports('42', getCreatedReportDestination(1));

        // Then Reports opens first, since only a search the user is on decides the list behind the report
        expect(mockNavigate).toHaveBeenCalledTimes(2);
        expect(mockNavigate).toHaveBeenNthCalledWith(1, getReportsRootRoute(), undefined);
        expect(mockNavigate).toHaveBeenNthCalledWith(2, ROUTES.SEARCH_MONEY_REQUEST_REPORT.getRoute({reportID: '42', backTo: getReportsRootRoute()}));
    });

    it('adds the created report to Reports when My reports was opened earlier but Search is not the topmost fullscreen route', () => {
        // Given the user is outside Search and last opened My reports, so the report opens over Reports
        const myReportsQuery = buildQueryStringFromFilterFormValues({type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, from: ['1']});
        mockIsSearchTopmostFullScreenRoute.mockReturnValue(false);
        mockGetSearchRootParamsFromRootState.mockReturnValue({q: myReportsQuery, searchKey: CONST.SEARCH.SEARCH_KEYS.MY_REPORTS});

        // When the searches that should also get the created report are computed
        const hashes = getCreatedReportDestination(1).additionalSnapshotHashes;

        // Then it is Reports, whose cached results would not show the report until the next request
        expect(hashes).toEqual([reportsRootQueryHash]);
    });

    it('adds the created report to no other search when the open Search page lists reports', () => {
        // Given the user is on My reports, whose snapshot createNewReport adds the new report to
        const myReportsQuery = buildQueryStringFromFilterFormValues({type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, from: ['1']});
        mockIsSearchTopmostFullScreenRoute.mockReturnValue(true);
        mockGetSearchRootParamsFromRootState.mockReturnValue({q: myReportsQuery, searchKey: CONST.SEARCH.SEARCH_KEYS.MY_REPORTS});

        // When the searches that should also get the created report are computed
        const hashes = getCreatedReportDestination(1).additionalSnapshotHashes;

        // Then there are none, since the created report is opened over My reports
        expect(hashes).toEqual([]);
    });

    it.each([
        ['is Expenses, whose results never get the new report', {q: buildCannedSearchQuery({type: CONST.SEARCH.DATA_TYPES.EXPENSE})}],
        ['lists chats, whose results get the new report but which the report is not opened over', {q: buildCannedSearchQuery({type: CONST.SEARCH.DATA_TYPES.CHAT})}],
        [
            "is Approve, a reports search that doesn't list a new report of the user's own",
            {
                q: buildQueryStringFromFilterFormValues({type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, action: CONST.SEARCH.ACTION_FILTERS.APPROVE}),
                searchKey: CONST.SEARCH.SEARCH_KEYS.APPROVE,
            },
        ],
        ["lists another user's reports, which never include the new report", {q: buildQueryStringFromFilterFormValues({type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, from: ['2']})}],
        ['was never opened, so no results get the new report', undefined],
    ])('adds the created report to Reports when the open Search page %s', (_name, searchRootParams) => {
        // Given the user is on a Search page that is neither Reports nor My reports of the current user
        mockIsSearchTopmostFullScreenRoute.mockReturnValue(true);
        mockGetSearchRootParamsFromRootState.mockReturnValue(searchRootParams);

        // When the searches that should also get the created report are computed
        const hashes = getCreatedReportDestination(1).additionalSnapshotHashes;

        // Then it is Reports, which the created report is opened over and whose cached results would not show it until the next request
        expect(hashes).toEqual([reportsRootQueryHash]);
    });

    it('navigates to Reports before opening the created report when the open reports search has other filters', () => {
        // Given the user is on a reports search with a status filter, which may not list the new empty report
        const filteredReportsQuery = `${buildCannedSearchQuery({type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT})} status:${CONST.SEARCH.STATUS.EXPENSE_REPORT.APPROVED}`;
        mockIsSearchTopmostFullScreenRoute.mockReturnValue(true);
        mockGetSearchRootParamsFromRootState.mockReturnValue({q: filteredReportsQuery});

        // When the created report is opened after the upgrade
        navigateToCreatedReportInReports('42', getCreatedReportDestination(1));

        // Then Reports opens first, so the list behind the report shows it and going back returns to Reports
        expect(mockNavigate).toHaveBeenCalledTimes(2);
        expect(mockNavigate).toHaveBeenNthCalledWith(1, getReportsRootRoute(), undefined);
        expect(mockNavigate).toHaveBeenNthCalledWith(2, ROUTES.SEARCH_MONEY_REQUEST_REPORT.getRoute({reportID: '42', backTo: getReportsRootRoute()}));
    });

    it('navigates to Reports before opening the created report when the Saved empty page is in focus above a Reports search root', () => {
        // Given the user visited Reports, then opened the Saved empty page, so the last Search root still holds the Reports query
        mockIsSearchTopmostFullScreenRoute.mockReturnValue(true);
        mockFocusedSearchScreen(SCREENS.SEARCH.SAVED_EMPTY);
        mockGetSearchRootParamsFromRootState.mockReturnValue({q: buildCannedSearchQuery({type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT}), searchKey: CONST.SEARCH.SEARCH_KEYS.REPORTS});

        // When the created report is opened after the upgrade
        const destination = getCreatedReportDestination(1);
        navigateToCreatedReportInReports('42', destination);

        // Then Reports opens first and its cached results get the report, since the page the user sees is not a reports search
        expect(destination.additionalSnapshotHashes).toEqual([reportsRootQueryHash]);
        expect(mockNavigate).toHaveBeenCalledTimes(2);
        expect(mockNavigate).toHaveBeenNthCalledWith(1, getReportsRootRoute(), undefined);
        expect(mockNavigate).toHaveBeenNthCalledWith(2, ROUTES.SEARCH_MONEY_REQUEST_REPORT.getRoute({reportID: '42', backTo: getReportsRootRoute()}));
    });

    it('navigates to Reports before opening the created report when a partial Search state without an index ends with the Saved empty page', () => {
        // Given a partial Search state, which has no index, whose last page is the Saved empty page above a Reports search root
        mockIsSearchTopmostFullScreenRoute.mockReturnValue(true);
        mockGetTopmostFullScreenRoute.mockReturnValue({
            key: 'search-navigator',
            name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR,
            state: {
                routes: [
                    {key: 'root', name: SCREENS.SEARCH.ROOT},
                    {key: 'saved-empty', name: SCREENS.SEARCH.SAVED_EMPTY},
                ],
            },
        });
        mockGetSearchRootParamsFromRootState.mockReturnValue({q: buildCannedSearchQuery({type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT}), searchKey: CONST.SEARCH.SEARCH_KEYS.REPORTS});

        // When the destination of the created report is computed
        const destination = getCreatedReportDestination(1);

        // Then the last page counts as the focused one, so the Reports query under it is not reused
        expect(destination.openReportsSearchRoute).toBeUndefined();
        expect(destination.additionalSnapshotHashes).toEqual([reportsRootQueryHash]);
    });
});
