import {canAnonymousUserAccessRoute, isAnonymousUser, signOutAndRedirectToSignIn, waitForUserSignIn} from '@libs/actions/Session';
import {setOnboardingErrorMessage} from '@libs/actions/Welcome';
import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import {openPendingNativeShare} from '@libs/Navigation/helpers/pendingNativeShare';
import swapBackgroundTabForRHPTarget from '@libs/Navigation/helpers/swapBackgroundTabForRHPTarget';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import REPORT_LINK_ROUTE_PARAMS from '@libs/Navigation/reportLinkRouteParams';
import {runSessionCleanupCallbacks} from '@libs/SessionCleanup';
import {didUserLogInDuringSession} from '@libs/SessionUtils';
import * as Url from '@libs/Url';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import {getInternalNewExpensifyPath, openLink, openReportFromDeepLink} from '@src/libs/actions/Link';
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
        mockedNavigationRef.getRootState.mockReturnValue(buildRootState({isRHPOpen: true, rhpReportID: 'regular-report', rhpReportActionID: '123456789'}));
        mockedNavigation.getActiveRoute.mockReturnValue(
            ROUTES.SEARCH_REPORT.getRoute({
                reportID: 'regular-report',
                reportActionID: '123456789',
                backTo: activeRoute,
            }),
        );

        openLink(`${CONST.NEW_EXPENSIFY_URL}/r/regular-report/987654321`, environmentURL, false, TEST_SESSION);

        expect(Navigation.setParams).toHaveBeenCalledWith(
            {reportActionID: '987654321', reportActionAlignment: undefined},
            `${SCREENS.RIGHT_MODAL.SEARCH_REPORT}-rhp-report`,
            `${NAVIGATORS.RIGHT_MODAL_NAVIGATOR}-state`,
        );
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
});
