import {canAnonymousUserAccessRoute, isAnonymousUser, signOutAndRedirectToSignIn, waitForUserSignIn} from '@libs/actions/Session';
import {setOnboardingErrorMessage} from '@libs/actions/Welcome';
import * as API from '@libs/API';
import asyncOpenURL from '@libs/asyncOpenURL';
import {getOldDotEnvironmentURL} from '@libs/Environment/Environment';
import {isSharedProductHost, readExperienceCookie} from '@libs/ExperienceCookie';
import type * as WebGetCurrentOrigin from '@libs/getCurrentOrigin';
import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import Growl from '@libs/Growl';
import {openPendingNativeShare} from '@libs/Navigation/helpers/pendingNativeShare';
import swapBackgroundTabForRHPTarget from '@libs/Navigation/helpers/swapBackgroundTabForRHPTarget';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import REPORT_LINK_ROUTE_PARAMS from '@libs/Navigation/reportLinkRouteParams';
import type * as NetworkStateModule from '@libs/NetworkState';
import {runSessionCleanupCallbacks} from '@libs/SessionCleanup';
import {didUserLogInDuringSession} from '@libs/SessionUtils';
import * as Url from '@libs/Url';
import addTrailingForwardSlash from '@libs/UrlUtils';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import {getInternalNewExpensifyPath, openLink, openOldDotLink, openReportFromDeepLink} from '@src/libs/actions/Link';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type Session from '@src/types/onyx/Session';

import type {NavigationState} from '@react-navigation/native';
import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const TEST_SESSION: OnyxEntry<Session> = {accountID: 1, email: 'test@test.com'};

const mockReports: Record<string, {isMoneyRequest?: boolean}> = {};
type ReportUtilsMock = Record<string, unknown> & {
    getReportOrDraftReport: (params: {reportID: string}) => {isMoneyRequest?: boolean} | undefined;
    isMoneyRequestReport: (report: {isMoneyRequest?: boolean} | undefined) => boolean;
};

jest.mock('@libs/getIsNarrowLayout', () => jest.fn());
jest.mock('@libs/ExperienceCookie', () => ({
    isSharedProductHost: jest.fn(() => false),
    readExperienceCookie: jest.fn(() => undefined),
}));
// Only a web page has an origin, and links to it are what the shared product host tests compare.
jest.mock('@libs/getCurrentOrigin', () => jest.requireActual<typeof WebGetCurrentOrigin>('@libs/getCurrentOrigin/index.web'));
jest.mock('@libs/Growl', () => ({__esModule: true, default: {error: jest.fn()}}));
let mockIsOffline = false;
jest.mock('@libs/NetworkState', () => ({
    ...jest.requireActual<typeof NetworkStateModule>('@libs/NetworkState'),
    getIsOffline: () => mockIsOffline,
}));
jest.mock('@libs/asyncOpenURL', () => jest.fn());
jest.mock('@libs/API', () => ({
    read: jest.fn(),
    write: jest.fn(),
    paginate: jest.fn(),
    makeRequestWithSideEffects: jest.fn(() => Promise.resolve({shortLivedAuthToken: 'short-lived-token'})),
}));
jest.mock('@libs/Navigation/helpers/swapBackgroundTabForRHPTarget', () => jest.fn());
jest.mock('@libs/Navigation/navigationRef', () => ({
    __esModule: true,
    default: {
        getRootState: jest.fn(),
        isReady: jest.fn(() => false),
    },
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        closeRHPFlow: jest.fn(),
        getActiveRoute: jest.fn(),
        navigate: jest.fn(),
        setParams: jest.fn(),
        waitForProtectedRoutes: jest.fn(),
    },
}));
jest.mock('@libs/actions/Session', () => ({
    canAnonymousUserAccessRoute: jest.fn(() => true),
    isAnonymousUser: jest.fn(() => false),
    signOutAndRedirectToSignIn: jest.fn(),
    waitForUserSignIn: jest.fn(),
}));
jest.mock('@libs/SessionUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/SessionUtils'),
    didUserLogInDuringSession: jest.fn(() => true),
}));
jest.mock('@libs/actions/Welcome', () => ({
    setOnboardingErrorMessage: jest.fn(),
}));
jest.mock('@libs/ReportUtils', () => {
    const actual = jest.requireActual<ReportUtilsMock>('@libs/ReportUtils');

    return {
        ...actual,
        getReportOrDraftReport: jest.fn(({reportID}: {reportID: string}) => mockReports[reportID]),
        isMoneyRequestReport: jest.fn((report: {isMoneyRequest?: boolean} | undefined) => !!report?.isMoneyRequest),
    };
});

const mockedGetIsNarrowLayout = jest.mocked(getIsNarrowLayout);
const mockedNavigation = jest.mocked(Navigation);
const mockedNavigationRef = jest.mocked(navigationRef);
const mockedSwapBackgroundTabForRHPTarget = jest.mocked(swapBackgroundTabForRHPTarget);
const mockedCanAnonymousUserAccessRoute = jest.mocked(canAnonymousUserAccessRoute);
const mockedIsAnonymousUser = jest.mocked(isAnonymousUser);
const mockedWaitForUserSignIn = jest.mocked(waitForUserSignIn);
const mockedSetOnboardingErrorMessage = jest.mocked(setOnboardingErrorMessage);
const mockedIsSharedProductHost = jest.mocked(isSharedProductHost);
const mockedAsyncOpenURL = jest.mocked(asyncOpenURL);
const mockedReadExperienceCookie = jest.mocked(readExperienceCookie);
const mockedMakeRequestWithSideEffects = jest.mocked(API.makeRequestWithSideEffects);

const SHARED_PRODUCT_HOST_ORIGIN = 'https://expensify.com.dev';
const realURL = window.location.href;

/** Resolves the URL that the last Expensify Classic link was opened at */
async function getOpenedClassicURL(): Promise<string | undefined> {
    const [promise, getURL] = mockedAsyncOpenURL.mock.calls.at(-1) ?? [];
    if (!promise || !getURL) {
        return undefined;
    }
    const params = await promise;
    return typeof getURL === 'function' ? getURL(params) : getURL;
}

/** Serves the page from the given origin, as the shared product host when isShared is true, without triggering a real navigation */
function arrangePageOrigin(origin: string, isShared: boolean) {
    setDocumentURL(`${origin}/`);
    mockedIsSharedProductHost.mockReturnValue(isShared);
}

afterEach(() => {
    setDocumentURL(realURL);
    mockedIsSharedProductHost.mockReturnValue(false);
    mockedReadExperienceCookie.mockReturnValue(undefined);
    mockIsOffline = false;
});
const mockedDidUserLogInDuringSession = jest.mocked(didUserLogInDuringSession);

function buildNavigationState(key: string, routes: NavigationState['routes'], index = routes.length - 1): NavigationState {
    return {
        stale: false,
        type: 'stack',
        key,
        index,
        routeNames: routes.map((route) => route.name),
        routes,
    };
}

function buildRootState({
    centralReportID = 'current-report',
    activeTab = NAVIGATORS.REPORTS_SPLIT_NAVIGATOR,
    isRHPOpen = false,
    focusedRootNavigator,
    rhpReportID = 'rhp-report',
    rhpReportActionID,
}: {centralReportID?: string; activeTab?: string; isRHPOpen?: boolean; focusedRootNavigator?: string; rhpReportID?: string; rhpReportActionID?: string} = {}) {
    const tabRoutes: NavigationState['routes'] = [
        {
            key: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR,
            name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR,
            state: buildNavigationState(`${NAVIGATORS.REPORTS_SPLIT_NAVIGATOR}-state`, [
                {
                    key: `${SCREENS.REPORT}-${centralReportID}`,
                    name: SCREENS.REPORT,
                    params: {reportID: centralReportID},
                },
            ]),
        },
    ];
    if (activeTab !== NAVIGATORS.REPORTS_SPLIT_NAVIGATOR) {
        tabRoutes.push({
            key: activeTab,
            name: activeTab,
            state: buildNavigationState(`${activeTab}-state`, [
                {
                    key: activeTab,
                    name: activeTab,
                },
            ]),
        });
    }

    const routes: NavigationState['routes'] = [
        {
            key: NAVIGATORS.TAB_NAVIGATOR,
            name: NAVIGATORS.TAB_NAVIGATOR,
            state: buildNavigationState(`${NAVIGATORS.TAB_NAVIGATOR}-state`, tabRoutes, activeTab === NAVIGATORS.REPORTS_SPLIT_NAVIGATOR ? 0 : 1),
        },
    ];

    if (isRHPOpen) {
        routes.push({
            key: NAVIGATORS.RIGHT_MODAL_NAVIGATOR,
            name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR,
            state: buildNavigationState(`${NAVIGATORS.RIGHT_MODAL_NAVIGATOR}-state`, [
                {
                    key: `${SCREENS.RIGHT_MODAL.SEARCH_REPORT}-rhp-report`,
                    name: SCREENS.RIGHT_MODAL.SEARCH_REPORT,
                    params: {reportID: rhpReportID, ...(rhpReportActionID ? {reportActionID: rhpReportActionID} : {})},
                },
            ]),
        });
    }

    if (focusedRootNavigator) {
        routes.push({
            key: focusedRootNavigator,
            name: focusedRootNavigator,
            state: buildNavigationState(`${focusedRootNavigator}-state`, [
                {
                    key: focusedRootNavigator,
                    name: focusedRootNavigator,
                },
            ]),
        });
    }

    return buildNavigationState('root', routes);
}

describe('Link.openLink', () => {
    const environmentURL = CONST.NEW_EXPENSIFY_URL;
    const activeRoute = ROUTES.REPORT_WITH_ID.getRoute('current-report');

    beforeEach(() => {
        jest.clearAllMocks();
        for (const reportID of Object.keys(mockReports)) {
            delete mockReports[reportID];
        }
        mockedGetIsNarrowLayout.mockReturnValue(false);
        mockedCanAnonymousUserAccessRoute.mockReturnValue(true);
        mockedIsAnonymousUser.mockReturnValue(false);
        mockedNavigation.getActiveRoute.mockReturnValue(activeRoute);
        mockedNavigationRef.getRootState.mockReturnValue(buildRootState());
    });

    it('opens a regular report link in the RHP on wide layout and preserves the report action', () => {
        openLink(`${CONST.NEW_EXPENSIFY_URL}/r/regular-report/123456789`, environmentURL, false, TEST_SESSION);

        expect(Navigation.navigate).toHaveBeenCalledWith(
            ROUTES.SEARCH_REPORT.getRoute({
                reportID: 'regular-report',
                reportActionID: '123456789',
                backTo: activeRoute,
            }),
        );
        expect(Navigation.closeRHPFlow).not.toHaveBeenCalled();
    });

    it('marks uncached plain report links so loaded expenses can move to the expense RHP', () => {
        openLink(`${CONST.NEW_EXPENSIFY_URL}/r/uncached-report`, environmentURL, false, TEST_SESSION);

        expect(Navigation.navigate).toHaveBeenCalledWith(
            Url.appendParam(
                ROUTES.SEARCH_REPORT.getRoute({
                    reportID: 'uncached-report',
                    backTo: activeRoute,
                }),
                REPORT_LINK_ROUTE_PARAMS.SHOULD_REPLACE_WITH_EXPENSE_REPORT_RHP,
                'true',
            ),
        );
    });

    it('opens an expense report link in the expense RHP on wide layout', () => {
        mockReports['expense-report-rhp'] = {isMoneyRequest: true};

        openLink(`${CONST.NEW_EXPENSIFY_URL}/r/expense-report-rhp`, environmentURL, false, TEST_SESSION);

        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID: 'expense-report-rhp', backTo: activeRoute}));
    });

    it('opens expense report action links in the report RHP so the linked action is preserved', () => {
        mockReports['expense-report-rhp'] = {isMoneyRequest: true};

        openLink(`${CONST.NEW_EXPENSIFY_URL}/r/expense-report-rhp/123456789`, environmentURL, false, TEST_SESSION);

        expect(Navigation.navigate).toHaveBeenCalledWith(
            ROUTES.SEARCH_REPORT.getRoute({
                reportID: 'expense-report-rhp',
                reportActionID: '123456789',
                backTo: activeRoute,
            }),
        );
    });

    it('opens legacy Concierge report links in the RHP on wide layout', () => {
        openLink(`${CONFIG.EXPENSIFY.EXPENSIFY_URL}/newdotreport?reportID=legacy-report`, environmentURL, false, TEST_SESSION);

        expect(Navigation.navigate).toHaveBeenCalledWith(
            Url.appendParam(
                ROUTES.SEARCH_REPORT.getRoute({
                    reportID: 'legacy-report',
                    backTo: activeRoute,
                }),
                REPORT_LINK_ROUTE_PARAMS.SHOULD_REPLACE_WITH_EXPENSE_REPORT_RHP,
                'true',
            ),
        );
    });

    it('keeps report links on the standard full-screen navigation on narrow layout', () => {
        mockedGetIsNarrowLayout.mockReturnValue(true);

        openLink(`${CONST.NEW_EXPENSIFY_URL}/r/regular-report/123456789`, environmentURL, false, TEST_SESSION);

        // On narrow layouts the report-link RHP handling does not apply; the link falls through to the standard
        // internal-link handling and navigates exactly as it did before this feature.
        expect(Navigation.navigate).toHaveBeenCalledWith('/r/regular-report/123456789');
    });

    it('keeps legacy Concierge report links navigating internally on narrow layout', () => {
        mockedGetIsNarrowLayout.mockReturnValue(true);

        openLink(`${CONFIG.EXPENSIFY.EXPENSIFY_URL}/newdotreport?reportID=legacy-report`, environmentURL, false, TEST_SESSION);

        // Legacy `newdotreport` links have no internal path that can be parsed, so on narrow layouts they must keep
        // the explicit report navigation instead of falling back to OldDot link handling.
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute('legacy-report'));
    });

    it('does not update the focused RHP report action on narrow layout and keeps the standard navigation', () => {
        mockedGetIsNarrowLayout.mockReturnValue(true);
        mockedNavigationRef.getRootState.mockReturnValue(buildRootState({isRHPOpen: true, rhpReportID: 'regular-report', rhpReportActionID: '123456789'}));

        openLink(`${CONST.NEW_EXPENSIFY_URL}/r/regular-report/987654321`, environmentURL, false, TEST_SESSION);

        expect(Navigation.setParams).not.toHaveBeenCalled();
        expect(Navigation.closeRHPFlow).not.toHaveBeenCalled();
        expect(Navigation.navigate).toHaveBeenCalledWith('/r/regular-report/987654321');
    });

    it('keeps report links as full-screen report routes for anonymous users on wide layout', () => {
        mockedIsAnonymousUser.mockReturnValue(true);

        openLink(`${CONST.NEW_EXPENSIFY_URL}/r/regular-report/123456789`, environmentURL, false, TEST_SESSION);

        expect(mockedCanAnonymousUserAccessRoute).toHaveBeenCalledWith('/r/regular-report/123456789');
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute('regular-report', '123456789'));
    });

    it('keeps legacy Concierge report links as full-screen report routes for anonymous users on wide layout', () => {
        mockedIsAnonymousUser.mockReturnValue(true);

        openLink(`${CONFIG.EXPENSIFY.EXPENSIFY_URL}/newdotreport?reportID=legacy-report`, environmentURL, false, TEST_SESSION);

        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute('legacy-report'));
    });

    it('closes an open RHP and navigates the central report when the linked report is already focused behind the RHP', () => {
        mockedNavigationRef.getRootState.mockReturnValue(buildRootState({centralReportID: 'regular-report', isRHPOpen: true}));

        openLink(`${CONST.NEW_EXPENSIFY_URL}/r/regular-report/123456789`, environmentURL, false, TEST_SESSION);

        expect(Navigation.closeRHPFlow).toHaveBeenCalled();
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute('regular-report', '123456789'));
    });

    it('updates the focused RHP report action instead of stacking another RHP for the same report', () => {
        // Given the RHP shows a report with one of its comments linked
        mockedNavigationRef.getRootState.mockReturnValue(buildRootState({isRHPOpen: true, rhpReportID: 'regular-report', rhpReportActionID: '123456789'}));
        mockedNavigation.getActiveRoute.mockReturnValue(
            ROUTES.SEARCH_REPORT.getRoute({
                reportID: 'regular-report',
                reportActionID: '123456789',
                backTo: activeRoute,
            }),
        );

        // When a link to another comment of the same report is opened
        openLink(`${CONST.NEW_EXPENSIFY_URL}/r/regular-report/987654321`, environmentURL, false, TEST_SESSION);

        // Then the open report links that comment instead of another RHP being stacked
        expect(Navigation.setParams).toHaveBeenCalledWith({reportActionID: '987654321'}, `${SCREENS.RIGHT_MODAL.SEARCH_REPORT}-rhp-report`, `${NAVIGATORS.RIGHT_MODAL_NAVIGATOR}-state`);
        // The linked comment is the report's own, so an expense thread named by an earlier link is cleared
        expect(jest.mocked(Navigation.setParams).mock.calls.at(0)?.at(0)).toStrictEqual({reportActionID: '987654321', transactionThreadReportID: undefined});
        expect(Navigation.closeRHPFlow).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('opens an RHP when the target report exists in a stale inactive Reports tab', () => {
        mockedNavigationRef.getRootState.mockReturnValue(buildRootState({centralReportID: 'regular-report', activeTab: SCREENS.HOME}));

        openLink(`${CONST.NEW_EXPENSIFY_URL}/r/regular-report/123456789`, environmentURL, false, TEST_SESSION);

        expect(Navigation.navigate).toHaveBeenCalledWith(
            ROUTES.SEARCH_REPORT.getRoute({
                reportID: 'regular-report',
                reportActionID: '123456789',
                backTo: activeRoute,
            }),
        );
    });

    it('opens an RHP when a non-RHP root route is focused over the target report', () => {
        mockedNavigationRef.getRootState.mockReturnValue(buildRootState({centralReportID: 'regular-report', focusedRootNavigator: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR}));

        openLink(`${CONST.NEW_EXPENSIFY_URL}/r/regular-report/123456789`, environmentURL, false, TEST_SESSION);

        expect(Navigation.navigate).toHaveBeenCalledWith(
            ROUTES.SEARCH_REPORT.getRoute({
                reportID: 'regular-report',
                reportActionID: '123456789',
                backTo: activeRoute,
            }),
        );
        expect(Navigation.closeRHPFlow).not.toHaveBeenCalled();
    });

    it('does not rewrite report subroutes', () => {
        openLink(`${CONST.NEW_EXPENSIFY_URL}/r/regular-report/details`, environmentURL, false, TEST_SESSION);

        expect(Navigation.navigate).toHaveBeenCalledWith('/r/regular-report/details');
    });

    it('uses the resolved RHP route before deciding whether to close an existing RHP', () => {
        mockedNavigationRef.getRootState.mockReturnValue(buildRootState({isRHPOpen: true}));

        openLink(`${CONST.NEW_EXPENSIFY_URL}/r/regular-report`, environmentURL, false, TEST_SESSION);

        expect(Navigation.closeRHPFlow).not.toHaveBeenCalled();
        expect(Navigation.navigate).toHaveBeenCalledWith(
            Url.appendParam(
                ROUTES.SEARCH_REPORT.getRoute({
                    reportID: 'regular-report',
                    backTo: activeRoute,
                }),
                REPORT_LINK_ROUTE_PARAMS.SHOULD_REPLACE_WITH_EXPENSE_REPORT_RHP,
                'true',
            ),
        );
    });

    it('keeps the task RHP open when a join-workspace validation link is opened', () => {
        mockedNavigationRef.getRootState.mockReturnValue(buildRootState({isRHPOpen: true}));

        openLink(`${CONST.NEW_EXPENSIFY_URL}/home/verify-account?isJoinWorkspaceTask=true`, environmentURL, false, undefined);

        expect(Navigation.closeRHPFlow).not.toHaveBeenCalled();
        expect(mockedSwapBackgroundTabForRHPTarget).not.toHaveBeenCalled();
        expect(Navigation.navigate).toHaveBeenCalledWith('/home/verify-account?isJoinWorkspaceTask=true');
    });

    it('does not treat an unrelated query value as a join-workspace task marker', () => {
        mockedNavigationRef.getRootState.mockReturnValue(buildRootState({isRHPOpen: true}));

        openLink(`${CONST.NEW_EXPENSIFY_URL}/onboarding/work-email?foo=isJoinWorkspaceTask=true`, environmentURL, false, undefined);

        expect(Navigation.closeRHPFlow).toHaveBeenCalled();
    });

    it('closes the RHP for ordinary onboarding links', () => {
        mockedNavigationRef.getRootState.mockReturnValue(buildRootState({isRHPOpen: true}));

        openLink(`${CONST.NEW_EXPENSIFY_URL}/onboarding/work-email`, environmentURL, false, undefined);

        expect(Navigation.closeRHPFlow).toHaveBeenCalled();
    });

    it('checks the passed session to decide whether the user is anonymous', () => {
        // Given an anonymous session passed in and a route the anonymous user cannot access
        const session = {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS};
        mockedIsAnonymousUser.mockImplementation((sessionParam) => sessionParam?.authTokenType === CONST.AUTH_TOKEN_TYPES.ANONYMOUS);
        mockedCanAnonymousUserAccessRoute.mockReturnValue(false);

        // When opening an internal New Expensify link
        openLink(`${CONST.NEW_EXPENSIFY_URL}/settings/profile`, environmentURL, false, session);

        // Then the passed session is used for the anonymous check, and the user is sent to sign in instead of navigating
        expect(mockedIsAnonymousUser).toHaveBeenCalledWith(session);
        expect(signOutAndRedirectToSignIn).toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('opens a link to the shared product host internally when the page is served from it', () => {
        // Given the page served from the shared product host
        arrangePageOrigin(SHARED_PRODUCT_HOST_ORIGIN, true);

        // When opening a report link on that host
        openLink(`${SHARED_PRODUCT_HOST_ORIGIN}/r/regular-report/123456789`, environmentURL, false, TEST_SESSION);

        // Then the report opens in the app, the same way as a New Expensify link, and Expensify Classic isn't opened
        expect(Navigation.navigate).toHaveBeenCalledWith(
            ROUTES.SEARCH_REPORT.getRoute({
                reportID: 'regular-report',
                reportActionID: '123456789',
                backTo: activeRoute,
            }),
        );
        expect(API.makeRequestWithSideEffects).not.toHaveBeenCalled();
        expect(mockedAsyncOpenURL).not.toHaveBeenCalled();
    });

    it.each(['inbox', 'home', 'settings?param=%7B%7D', 'travel', 'statements/202501', 'v/1/abc'])(
        'opens %s on the shared product host in the app when the experience cookie is new',
        (path) => {
            // Given the page served from the shared product host to a browser whose cookie makes the host serve New Expensify on pages both products have
            arrangePageOrigin(SHARED_PRODUCT_HOST_ORIGIN, true);
            mockedReadExperienceCookie.mockReturnValue(CONST.EXPERIENCE_COOKIE.VALUES.NEW);

            // When opening a link to one of those pages
            openLink(`${SHARED_PRODUCT_HOST_ORIGIN}/${path}`, environmentURL, false, TEST_SESSION);

            // Then it opens in the app, as the host would serve it
            expect(Navigation.navigate).toHaveBeenCalledWith(path);
            expect(mockedAsyncOpenURL).not.toHaveBeenCalled();
        },
    );

    it.each([
        ['inbox', CONST.EXPERIENCE_COOKIE.VALUES.CLASSIC],
        ['inbox', undefined],
        ['home', CONST.EXPERIENCE_COOKIE.VALUES.CLASSIC],
        ['settings', undefined],
        ['settings/', CONST.EXPERIENCE_COOKIE.VALUES.CLASSIC],
        ['settings?param=%7B%7D', CONST.EXPERIENCE_COOKIE.VALUES.CLASSIC],
        ['travel', undefined],
        ['statements/202501', CONST.EXPERIENCE_COOKIE.VALUES.CLASSIC],
        ['v/1/abc', undefined],
    ])('opens %s in Expensify Classic with cookie %s', async (path, experience) => {
        // Given the page served from the shared product host to a browser whose cookie makes the host serve Classic on pages both products have
        arrangePageOrigin(SHARED_PRODUCT_HOST_ORIGIN, true);
        mockedReadExperienceCookie.mockReturnValue(experience);

        // When opening a link to one of those pages
        openLink(`${SHARED_PRODUCT_HOST_ORIGIN}/${path}`, environmentURL, false, TEST_SESSION);

        // Then it opens on the Expensify Classic host with a token
        expect(Navigation.navigate).not.toHaveBeenCalled();
        const oldDotEnvironmentURL = await getOldDotEnvironmentURL();
        await expect(getOpenedClassicURL()).resolves.toBe(`${oldDotEnvironmentURL}/${path}${path.includes('?') ? '&' : '?'}authToken=short-lived-token&email=`);
    });

    it.each([CONST.EXPERIENCE_COOKIE.VALUES.CLASSIC, undefined])('opens a deeper page on the shared product host in the app when the experience cookie is %s', (experience) => {
        // Given the page served from the shared product host, which serves New Expensify on deeper pages whatever the cookie says
        arrangePageOrigin(SHARED_PRODUCT_HOST_ORIGIN, true);
        mockedReadExperienceCookie.mockReturnValue(experience);

        // When opening a link to a page below one that both products have
        openLink(`${SHARED_PRODUCT_HOST_ORIGIN}/settings/profile`, environmentURL, false, TEST_SESSION);

        // Then it opens in the app
        expect(Navigation.navigate).toHaveBeenCalledWith('settings/profile');
        expect(mockedAsyncOpenURL).not.toHaveBeenCalled();
    });

    it('opens the sign-in page on the shared product host in Expensify Classic when the experience cookie is new', async () => {
        // Given the page served from the shared product host, which serves Classic on this path whatever the cookie says
        arrangePageOrigin(SHARED_PRODUCT_HOST_ORIGIN, true);
        mockedReadExperienceCookie.mockReturnValue(CONST.EXPERIENCE_COOKIE.VALUES.NEW);

        // When opening a link to that path
        openLink(`${SHARED_PRODUCT_HOST_ORIGIN}/signin`, environmentURL, false, TEST_SESSION);

        // Then it opens on the Expensify Classic host
        expect(Navigation.navigate).not.toHaveBeenCalled();
        const oldDotEnvironmentURL = await getOldDotEnvironmentURL();
        await expect(getOpenedClassicURL()).resolves.toBe(`${oldDotEnvironmentURL}/signin?authToken=short-lived-token&email=`);
    });

    it('ignores the experience cookie for New Expensify links on other hosts', () => {
        // Given New Expensify served from its own host, where the cookie doesn't pick the product
        mockedReadExperienceCookie.mockReturnValue(CONST.EXPERIENCE_COOKIE.VALUES.CLASSIC);

        // When opening a link to a page both products have on the shared product host
        openLink(`${CONST.NEW_EXPENSIFY_URL}inbox`, environmentURL, false, TEST_SESSION);

        // Then it opens in the app
        expect(Navigation.navigate).toHaveBeenCalledWith('inbox');
        expect(mockedAsyncOpenURL).not.toHaveBeenCalled();
    });

    it.each([
        ['an Expensify Classic page on the shared product host', `${SHARED_PRODUCT_HOST_ORIGIN}/reports?param=%7B%7D`],
        ['an Expensify Classic link on its own host', 'https://www.expensify.com.dev/reports?param=%7B%7D'],
    ])('opens %s on the Expensify Classic host from the shared product host', async (_description, href) => {
        // Given the page served from the shared product host
        arrangePageOrigin(SHARED_PRODUCT_HOST_ORIGIN, true);

        // When opening a link to a path that has no App route
        openLink(href, environmentURL, false, TEST_SESSION);

        // Then it opens in Expensify Classic, signed in, on the Expensify Classic host
        expect(Navigation.navigate).not.toHaveBeenCalled();
        const oldDotEnvironmentURL = await getOldDotEnvironmentURL();
        await expect(getOpenedClassicURL()).resolves.toBe(`${oldDotEnvironmentURL}/reports?param=%7B%7D&authToken=short-lived-token&email=`);
    });

    it.each([
        'api/DeleteReport?reportID=1',
        'api?command=DeleteReport&reportID=1',
        'api.php?command=DeleteReport&reportID=1',
        '%61pi/DeleteReport?reportID=1',
        '/api/DeleteReport?reportID=1',
        'inbox%2F..%2F%61pi/DeleteReport?reportID=1',
        'api/ConnectPolicyToXero/../DeleteReport?reportID=1',
        '%23%2F..%2F%61pi/DeleteReport?reportID=1',
        'api/ConnectPolicyToXero?%63%6F%6D%6D%61%6E%64=DeleteReport&reportID=1',
        'api/ConnectPolicyToXero?%20command=DeleteReport&reportID=1',
        'api/ConnectPolicyToXero/&command=DeleteReport?reportID=1',
        '_support/awardCredits.php',
    ])('opens the Expensify Classic endpoint %s without signing the user in', async (path) => {
        // Given a link to a Classic endpoint that runs a command, which anyone can post in a chat
        const href = `${CONFIG.EXPENSIFY.EXPENSIFY_URL}${path}`;

        // When the user opens it
        openLink(href, environmentURL, false, TEST_SESSION);

        // Then it opens as a plain link without a token, so it can't run the command as the user
        expect(mockedMakeRequestWithSideEffects).not.toHaveBeenCalled();
        await expect(getOpenedClassicURL()).resolves.toBe(href);
    });

    it.each(['ConnectPolicyToXero', 'ConnectPolicyToCount'])('opens the %s integration setup link in Expensify Classic signed in', async (command) => {
        // Given the link App opens to connect a workspace to an integration, which needs the user signed in to Classic
        const href = `${CONFIG.EXPENSIFY.EXPENSIFY_URL}api/${command}?policyID=1`;

        // When the user opens it
        openLink(href, environmentURL, false, TEST_SESSION);

        // Then it opens in Expensify Classic with a token
        expect(mockedMakeRequestWithSideEffects).toHaveBeenCalled();
        await expect(getOpenedClassicURL()).resolves.toContain(`api/${command}?policyID=1&authToken=short-lived-token`);
    });

    it('navigates for a signed-in session passed in', () => {
        // Given a signed-in session passed in, so the anonymous restriction must not apply
        const session = {accountID: 1, authToken: 'token'};
        mockedIsAnonymousUser.mockImplementation((sessionParam) => sessionParam?.authTokenType === CONST.AUTH_TOKEN_TYPES.ANONYMOUS);
        mockedCanAnonymousUserAccessRoute.mockReturnValue(false);

        // When opening an internal New Expensify link
        openLink(`${CONST.NEW_EXPENSIFY_URL}/settings/profile`, environmentURL, false, session);

        // Then the user navigates to the link instead of being signed out
        expect(mockedIsAnonymousUser).toHaveBeenCalledWith(session);
        expect(signOutAndRedirectToSignIn).not.toHaveBeenCalled();
        expect(Navigation.navigate).toHaveBeenCalledWith('/settings/profile');
    });
});

describe('Link.openOldDotLink', () => {
    const openedURLs: string[] = [];

    beforeEach(() => {
        jest.clearAllMocks();
        openedURLs.length = 0;

        // Records each URL once its promise settles, and handles a rejection the way asyncOpenURL does
        mockedAsyncOpenURL.mockImplementation((promise, url) => {
            promise.then((params) => openedURLs.push(typeof url === 'function' ? url(params) : url)).catch(() => undefined);
        });
    });

    afterEach(() => {
        mockedAsyncOpenURL.mockReset();
    });

    it.each([
        ['offline', () => (mockIsOffline = true)],
        ['the token response is empty', () => mockedMakeRequestWithSideEffects.mockImplementationOnce(() => Promise.resolve())],
        ['the token response has no token', () => mockedMakeRequestWithSideEffects.mockImplementationOnce(() => Promise.resolve({}))],
        ['the token request fails', () => mockedMakeRequestWithSideEffects.mockImplementationOnce(() => Promise.reject(new Error('Network error')))],
    ])('shows an error on a shared product host that is also the Expensify Classic host when %s', async (_description, arrangeFailure) => {
        // Given the page served from a host that serves both products, to a browser whose cookie makes the host serve New Expensify on the inbox without a token
        arrangePageOrigin(await getOldDotEnvironmentURL(), true);
        mockedReadExperienceCookie.mockReturnValue(CONST.EXPERIENCE_COOKIE.VALUES.NEW);
        arrangeFailure();

        // When opening the Expensify Classic inbox
        openOldDotLink(CONST.OLDDOT_URLS.INBOX, true);
        await waitForBatchedUpdates();

        // Then no URL is opened and the user is told it failed, so the app doesn't silently reload itself
        expect(openedURLs).toEqual([]);
        expect(Growl.error).toHaveBeenCalledTimes(1);
    });

    it.each([
        ['the classic cookie', CONST.OLDDOT_URLS.INBOX, CONST.EXPERIENCE_COOKIE.VALUES.CLASSIC, 'inbox?email='],
        ['no cookie', CONST.OLDDOT_URLS.INBOX, undefined, 'inbox?email='],
        ['a Classic-only page', 'policy?param=%7B%7D', CONST.EXPERIENCE_COOKIE.VALUES.NEW, 'policy?param=%7B%7D&email='],
    ])('opens Expensify Classic without a token on a shared product host that is also the Expensify Classic host for %s', async (_description, url, experience, expectedPath) => {
        // Given the page served from a host that serves both products, which serves Classic without a token for this cookie and page
        const oldDotEnvironmentURL = await getOldDotEnvironmentURL();
        arrangePageOrigin(oldDotEnvironmentURL, true);
        mockedReadExperienceCookie.mockReturnValue(experience);
        mockedMakeRequestWithSideEffects.mockImplementationOnce(() => Promise.reject(new Error('Network error')));

        // When opening Expensify Classic and the token request fails
        openOldDotLink(url, true);
        await waitForBatchedUpdates();

        // Then Classic still opens, without a token, so the user can sign in there
        expect(openedURLs).toEqual([`${addTrailingForwardSlash(oldDotEnvironmentURL)}${expectedPath}`]);
        expect(Growl.error).not.toHaveBeenCalled();
    });

    it('keeps Expensify Classic on a shared product host that is also the Expensify Classic host', async () => {
        // Given the page served from a host that serves both products, to a browser whose cookie makes the host serve New Expensify on the inbox without a token
        const oldDotEnvironmentURL = await getOldDotEnvironmentURL();
        arrangePageOrigin(oldDotEnvironmentURL, true);
        mockedReadExperienceCookie.mockReturnValue(CONST.EXPERIENCE_COOKIE.VALUES.NEW);

        // When opening the Expensify Classic inbox
        openOldDotLink(CONST.OLDDOT_URLS.INBOX, true);
        await waitForBatchedUpdates();

        // Then it opens on the page's own host with a token, which makes the host serve Classic
        expect(openedURLs).toEqual([`${addTrailingForwardSlash(oldDotEnvironmentURL)}${CONST.OLDDOT_URLS.INBOX}?authToken=short-lived-token&email=`]);
        expect(Growl.error).not.toHaveBeenCalled();
    });

    it('opens Expensify Classic on its own host from a shared product host that only serves New Expensify', async () => {
        // Given the page served from a shared product host on another origin than Expensify Classic
        arrangePageOrigin(SHARED_PRODUCT_HOST_ORIGIN, true);
        mockedReadExperienceCookie.mockReturnValue(CONST.EXPERIENCE_COOKIE.VALUES.NEW);

        // When opening the Expensify Classic inbox
        openOldDotLink(CONST.OLDDOT_URLS.INBOX, true);
        await waitForBatchedUpdates();

        // Then it opens on the Expensify Classic host, not on the page's own origin
        const oldDotEnvironmentURL = await getOldDotEnvironmentURL();
        expect(openedURLs).toEqual([`${addTrailingForwardSlash(oldDotEnvironmentURL)}${CONST.OLDDOT_URLS.INBOX}?authToken=short-lived-token&email=`]);
    });

    it.each([
        ['offline', () => (mockIsOffline = true)],
        ['the token response is empty', () => mockedMakeRequestWithSideEffects.mockImplementationOnce(() => Promise.resolve())],
        ['the token request fails', () => mockedMakeRequestWithSideEffects.mockImplementationOnce(() => Promise.reject(new Error('Network error')))],
    ])('opens Expensify Classic without a token from a shared product host that only serves New Expensify when %s', async (_description, arrangeFailure) => {
        // Given the page served from a shared product host on another origin than Expensify Classic, whose host always serves Classic
        arrangePageOrigin(SHARED_PRODUCT_HOST_ORIGIN, true);
        mockedReadExperienceCookie.mockReturnValue(CONST.EXPERIENCE_COOKIE.VALUES.NEW);
        arrangeFailure();

        // When opening the Expensify Classic inbox
        openOldDotLink(CONST.OLDDOT_URLS.INBOX, true);
        await waitForBatchedUpdates();

        // Then Classic still opens, without a token, so the user can sign in there
        const oldDotEnvironmentURL = await getOldDotEnvironmentURL();
        expect(openedURLs).toEqual([`${addTrailingForwardSlash(oldDotEnvironmentURL)}${CONST.OLDDOT_URLS.INBOX}?email=`]);
        expect(Growl.error).not.toHaveBeenCalled();
    });

    it.each([
        ['offline', () => (mockIsOffline = true)],
        ['the token response is empty', () => mockedMakeRequestWithSideEffects.mockImplementationOnce(() => Promise.resolve())],
        ['the token request fails', () => mockedMakeRequestWithSideEffects.mockImplementationOnce(() => Promise.reject(new Error('Network error')))],
    ])('opens Expensify Classic without a token on other hosts when %s', async (_description, arrangeFailure) => {
        // Given New Expensify served from its own host, where Classic's host always serves Classic
        mockedReadExperienceCookie.mockReturnValue(CONST.EXPERIENCE_COOKIE.VALUES.NEW);
        arrangeFailure();

        // When opening Expensify Classic
        openOldDotLink(CONST.OLDDOT_URLS.INBOX, true);
        await waitForBatchedUpdates();

        // Then Classic still opens, without a token, so the user can sign in there
        const oldDotEnvironmentURL = await getOldDotEnvironmentURL();
        expect(openedURLs).toEqual([`${addTrailingForwardSlash(oldDotEnvironmentURL)}${CONST.OLDDOT_URLS.INBOX}?email=`]);
        expect(Growl.error).not.toHaveBeenCalled();
    });
});

describe('Link.openReportFromDeepLink', () => {
    const onboardingTaskState = buildNavigationState('root', [
        {
            key: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR,
            name: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR,
            state: buildNavigationState('onboarding-state', [
                {
                    key: SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION,
                    name: SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION,
                },
            ]),
        },
    ]);

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        // Resets the parked native share and the "onboarding settled" mark, like a sign-out does.
        runSessionCleanupCallbacks();
        mockedDidUserLogInDuringSession.mockReturnValue(true);
        await Onyx.clear();
        mockedIsAnonymousUser.mockReturnValue(false);
        mockedWaitForUserSignIn.mockResolvedValue(true);
        mockedNavigation.waitForProtectedRoutes.mockResolvedValue(undefined);
        mockedNavigationRef.getRootState.mockReturnValue(onboardingTaskState);
    });

    it('parks a native share received while signed out instead of replaying it after sign-in', async () => {
        // Given the share extension opened the app with the share deep link while nobody was signed in, and the account
        // that then signs up still needs onboarding (the case where the generic replay would drop the link or stamp the
        // "finish the setup questions" error)
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});

        // When the deep link is processed
        openReportFromDeepLink(`new-expensify://${ROUTES.SHARE_ROOT}`, {}, false, undefined, undefined, false, false, 1, {}, {});
        await waitForBatchedUpdates();

        // Then the generic replay is skipped entirely: nothing is navigated, no onboarding error is set
        expect(mockedWaitForUserSignIn).not.toHaveBeenCalled();
        expect(mockedNavigation.navigate).not.toHaveBeenCalled();
        expect(mockedSetOnboardingErrorMessage).not.toHaveBeenCalled();

        // And the share is parked for the signed-in app to open once it knows onboarding is not in the way
        expect(openPendingNativeShare()).toBe(true);
        expect(mockedNavigation.navigate).toHaveBeenCalledWith(ROUTES.SHARE_ROOT, {waitForTransition: true});
    });

    it('parks a native share that arrives right after sign-in, before onboarding is settled', async () => {
        // Given the share link reaches JS only once the user is signed in, while the account is still loading. This is
        // how HybridApp delivers it: react-navigation would route it straight away and onboarding would then remove it
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});

        // When the deep link is processed for the signed-in user
        openReportFromDeepLink(`new-expensify://${ROUTES.SHARE_ROOT}`, {}, true, undefined, undefined, false, false, 1, {}, {});
        await waitForBatchedUpdates();

        // Then it is parked like a signed-out share: no replay, no onboarding error
        expect(mockedWaitForUserSignIn).not.toHaveBeenCalled();
        expect(mockedNavigation.navigate).not.toHaveBeenCalled();
        expect(mockedSetOnboardingErrorMessage).not.toHaveBeenCalled();
        expect(openPendingNativeShare()).toBe(true);
    });

    it('does not park a native share for an anonymous session', async () => {
        // Given an anonymous public-room session, which cannot access the share flow
        mockedIsAnonymousUser.mockReturnValue(true);

        // When the share link is processed while onboarding is not settled
        openReportFromDeepLink(`new-expensify://${ROUTES.SHARE_ROOT}`, {}, true, undefined, undefined, false, false, 1, {}, {});
        await waitForBatchedUpdates();

        // Then it is not parked, so the existing replay sends the user to sign in instead of opening the share flow
        expect(mockedWaitForUserSignIn).toHaveBeenCalled();
        expect(openPendingNativeShare()).toBe(false);
        mockedIsAnonymousUser.mockReturnValue(false);
    });

    it('leaves a native share to react-navigation once onboarding is settled', async () => {
        // Given a user who signed in during this session and for whom onboarding has already been ruled out
        openPendingNativeShare();

        // When they share a photo to the app later on
        openReportFromDeepLink(`new-expensify://${ROUTES.SHARE_ROOT}`, {}, true, undefined, undefined, false, true, 1, {}, {});
        await waitForBatchedUpdates();

        // Then nothing is parked, because react-navigation's linking already routes it
        expect(mockedWaitForUserSignIn).toHaveBeenCalled();
        expect(openPendingNativeShare()).toBe(false);
        expect(mockedNavigation.navigate).not.toHaveBeenCalled();
    });

    it('leaves a native share to react-navigation for a session that was already signed in at startup', async () => {
        // Given a returning user whose session was on disk when the app started, so their onboarding status is known
        mockedDidUserLogInDuringSession.mockReturnValue(false);

        // When they share a photo to the app
        openReportFromDeepLink(`new-expensify://${ROUTES.SHARE_ROOT}`, {}, true, undefined, undefined, false, true, 1, {}, {});
        await waitForBatchedUpdates();

        // Then nothing is parked, so the share is not opened a second time later on
        expect(mockedWaitForUserSignIn).toHaveBeenCalled();
        expect(openPendingNativeShare()).toBe(false);
    });

    it('does not show an unfinished-setup error for a completed user on an onboarding task screen', async () => {
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});

        openReportFromDeepLink(`${CONST.NEW_EXPENSIFY_URL}/onboarding/work-email-validation?isJoinWorkspaceTask=true`, {}, true, undefined, undefined, false, true, 1, {}, {});
        await waitForBatchedUpdates();

        expect(mockedNavigation.waitForProtectedRoutes).toHaveBeenCalled();
        expect(mockedSetOnboardingErrorMessage).not.toHaveBeenCalled();
    });
});

describe('Link.getInternalNewExpensifyPath', () => {
    // NEW_EXPENSIFY_URL carries a trailing slash and the other two do not, so let URL join them.
    it.each([
        ['production', CONST.NEW_EXPENSIFY_URL],
        ['staging', CONST.STAGING_NEW_EXPENSIFY_URL],
        ['QA', CONST.QA_NEW_EXPENSIFY_URL],
    ])('treats a %s link as internal and returns its path', (_environment, origin) => {
        expect(getInternalNewExpensifyPath(new URL('/r/1234', origin).href)).toBe('r/1234');
    });

    it('matches the dev server by prefix, so any port counts as internal', () => {
        expect(getInternalNewExpensifyPath(`${CONST.DEV_NEW_EXPENSIFY_URL}8082/r/1234`)).toBe('r/1234');
    });

    it('treats an unrelated origin as external', () => {
        expect(getInternalNewExpensifyPath('https://example.com/r/1234')).toBe('');
    });

    it.each(CONST.PATHS_TO_TREAT_AS_EXTERNAL)('treats %s as external even on an internal origin', (externalPath) => {
        expect(getInternalNewExpensifyPath(new URL(`/${externalPath}`, CONST.QA_NEW_EXPENSIFY_URL).href)).toBe('');
    });

    it('returns an empty path for an empty href', () => {
        expect(getInternalNewExpensifyPath('')).toBe('');
    });

    it('treats a link to the shared product host as internal when the page is served from it', () => {
        // Given the page served from the shared product host
        arrangePageOrigin(SHARED_PRODUCT_HOST_ORIGIN, true);

        // When reading the path of a link to an App route on that host
        const path = getInternalNewExpensifyPath(`${SHARED_PRODUCT_HOST_ORIGIN}/r/1234`);

        // Then the link is internal, because the host serves the app on that route
        expect(path).toBe('r/1234');
    });

    it('keeps an Expensify Classic link external on the shared product host', () => {
        // Given the page served from the shared product host
        arrangePageOrigin(SHARED_PRODUCT_HOST_ORIGIN, true);

        // When reading the path of a link to Classic's own host
        const path = getInternalNewExpensifyPath('https://www.expensify.com.dev/policy');

        // Then the link is external, because only the page's own origin can serve the app
        expect(path).toBe('');
    });

    it('keeps a path without an App route external on the shared product host', () => {
        // Given the page served from the shared product host
        arrangePageOrigin(SHARED_PRODUCT_HOST_ORIGIN, true);

        // When reading the path of a link to a Classic page on that host
        const path = getInternalNewExpensifyPath(`${SHARED_PRODUCT_HOST_ORIGIN}/reports?param=%7B%7D`);

        // Then the link is external, because the host serves Classic on paths the app doesn't have
        expect(path).toBe('');
    });

    it('treats a link to the shared product host as external on other hosts', () => {
        // Given the page served from a host other than the shared product host
        arrangePageOrigin(SHARED_PRODUCT_HOST_ORIGIN, false);

        // When reading the path of a link to the shared product host
        const path = getInternalNewExpensifyPath(`${SHARED_PRODUCT_HOST_ORIGIN}/r/1234`);

        // Then the link is external, because the app on other hosts can't open pages of the shared product host in place
        expect(path).toBe('');
    });
});
