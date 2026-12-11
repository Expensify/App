import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import * as AppActions from '@libs/actions/App';
import * as Device from '@libs/actions/Device';
import {hasAuthToken} from '@libs/actions/Session';
import * as Session from '@libs/actions/Session';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import type * as ClassicSignIn from '@libs/ClassicSignIn';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import {getCurrentUserEmail, setLastShortAuthToken} from '@libs/Network/NetworkStore';

import App from '@src/App';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type {NavigationState, PartialState} from '@react-navigation/native';
import type {OnyxEntry, OnyxMultiSetInput} from 'react-native-onyx';

import {Str} from 'expensify-common';
import Onyx from 'react-native-onyx';

import type * as MockReanimatedModalModule from '../utils/mockReanimatedModal';

import {createRandomReport} from '../utils/collections/reports';
import createMock from '../utils/createMock';
import PusherHelper from '../utils/PusherHelper';
import {setInitialURL} from '../utils/ReactNativeMockUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';
import waitForNetworkPromises from '../utils/waitForNetworkPromises';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

jest.mock('@libs/BootSplash', () => ({
    hide: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@components/Modal/ReanimatedModal', () => {
    const {default: MockReanimatedModal} = jest.requireActual<typeof MockReanimatedModalModule>('../utils/mockReanimatedModal');
    return MockReanimatedModal;
});

// The page a signed-out tab remembered before leaving for the Classic sign-in page, returned once like the web implementation does
let mockClassicSignInDestination: string | undefined;
jest.mock('@libs/ClassicSignIn', () => ({
    ...jest.requireActual<typeof ClassicSignIn>('@libs/ClassicSignIn'),
    takeClassicSignInDestination: () => {
        const destination = mockClassicSignInDestination;
        mockClassicSignInDestination = undefined;
        return destination;
    },
}));

const TEST_USER_ACCOUNT_ID_1 = 123;
const TEST_USER_LOGIN_1 = 'test@test.com';
// cspell:disable-next-line
const TEST_AUTH_TOKEN_1 = 'asdfghjkl';

const TEST_USER_ACCOUNT_ID_2 = 456;
const TEST_USER_LOGIN_2 = 'test2@test.com';
// cspell:disable-next-line
const TEST_AUTH_TOKEN_2 = 'zxcvbnm';

// We need a large timeout here as we are lazy loading React Navigation screens and this test is running against the entire mounted App
jest.setTimeout(120000);

// Full-App integration tests below render <App /> and drain the entire React/Onyx work queue via act().
// With coverage enabled and other tests in the same CI shard competing for CPU, they can exceed 4 minutes.
const FULL_APP_UI_TEST_TIMEOUT_MS = 6 * 60 * 1000;
TestHelper.setupApp();
const mockFetch = TestHelper.setupGlobalFetchMock();

const report = createRandomReport(7, undefined);

function getInitialURL() {
    const params = new URLSearchParams();

    params.set('exitTo', `${ROUTES.REPORT}/${report.reportID}`);
    params.set('email', TEST_USER_LOGIN_1);
    params.set('shortLivedAuthToken', TEST_AUTH_TOKEN_1);

    const deeplinkUrl = `${CONST.DEEPLINK_BASE_URL}/transition?${params.toString()}`;
    return deeplinkUrl;
}

/** The transition link Classic opens after a sign-in that asked for no page in particular */
function getDefaultExitToURL() {
    const params = new URLSearchParams();

    params.set('exitTo', '/');
    params.set('email', TEST_USER_LOGIN_1);
    params.set('shortLivedAuthToken', TEST_AUTH_TOKEN_1);

    return `${CONST.DEEPLINK_BASE_URL}/transition?${params.toString()}`;
}

/** Whether any navigator in the state still holds a route with the given name */
function hasRouteNamed(state: NavigationState | PartialState<NavigationState> | undefined, name: string): boolean {
    return !!state?.routes.some((route) => route.name === name || hasRouteNamed(route.state, name));
}

// cspell:disable-next-line
const TEST_SUPPORT_AUTH_TOKEN = 'supporttoken123';

function getSupportAuthURL() {
    const params = new URLSearchParams();

    params.set('email', TEST_USER_LOGIN_1);
    params.set('delegatorEmail', TEST_USER_LOGIN_2);
    params.set('shortLivedAuthToken', TEST_SUPPORT_AUTH_TOKEN);
    params.set('authTokenType', CONST.AUTH_TOKEN_TYPES.SUPPORT);

    return `${CONST.DEEPLINK_BASE_URL}/transition?${params.toString()}`;
}

describe('Deep linking', () => {
    let lastVisitedPath: string | undefined;
    let lastVisitedPathConnectionID: ReturnType<typeof Onyx.connect> | undefined;
    let originalSignInWithShortLivedAuthToken: typeof Session.signInWithShortLivedAuthToken;

    beforeAll(() => {
        originalSignInWithShortLivedAuthToken = Session.signInWithShortLivedAuthToken;
    });

    beforeEach(() => {
        jest.restoreAllMocks();
        wrapOnyxWithWaitForBatchedUpdates(Onyx);

        lastVisitedPathConnectionID = Onyx.connect({
            key: ONYXKEYS.LAST_VISITED_PATH,
            callback: (val: OnyxEntry<string>) => (lastVisitedPath = val),
        });

        // Set session state directly via multiSet rather than waiting for the API.read response
        // (optimistic→network→finally Onyx cycle) to keep the test fast. Then call through to
        // the real signInWithShortLivedAuthToken so it sets NetworkStore.lastShortAuthToken —
        // the token-cache guard in LogInWithShortLivedAuthTokenPage reads that value to skip
        // re-authentication after sign-out, which is exactly what the second test asserts.
        jest.spyOn(Session, 'signInWithShortLivedAuthToken').mockImplementation((authToken, currentAuthToken, isSAML, exitTo, login) => {
            Onyx.multiSet({
                [ONYXKEYS.CREDENTIALS]: {
                    login: TEST_USER_LOGIN_1,
                    autoGeneratedLogin: Str.guid('expensify.cash-'),
                    autoGeneratedPassword: Str.guid(),
                },
                [ONYXKEYS.ACCOUNT]: {validated: true, isUsingExpensifyCard: false},
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    [TEST_USER_ACCOUNT_ID_1]: TestHelper.buildPersonalDetails(TEST_USER_LOGIN_1, TEST_USER_ACCOUNT_ID_1, 'Test'),
                },
                [ONYXKEYS.SESSION]: {
                    authToken: TEST_AUTH_TOKEN_1,
                    accountID: TEST_USER_ACCOUNT_ID_1,
                    email: TEST_USER_LOGIN_1,
                    encryptedAuthToken: TEST_AUTH_TOKEN_1,
                },
                [ONYXKEYS.NVP_PRIVATE_PUSH_NOTIFICATION_ID]: 'randomID',
            });
            return originalSignInWithShortLivedAuthToken(authToken, currentAuthToken, isSAML, exitTo, login);
        });

        // Set the keys the app needs to finish loading rather than going through
        // getPolicyParamsForOpenOrReconnect + writeWithNoDuplicatesConflictAction(OPEN_APP),
        // which adds a policy-collection read, and a full
        // request-queue round-trip with optimistic→network→finally Onyx data.
        // NVP_ONBOARDING suppresses the onboarding flow that would otherwise render
        // extra screens and inflate the React work queue drained by act().
        // Single multiSet keeps this to one batched-update cycle. The template-literal type preserves
        // the relationship between the computed report collection key and its production value type.
        const reportKey: `${typeof ONYXKEYS.COLLECTION.REPORT}${string}` = `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`;
        const reportData = createMock<Pick<OnyxMultiSetInput, typeof reportKey>>({[reportKey]: report});
        jest.spyOn(AppActions, 'openApp').mockImplementation(() =>
            Onyx.multiSet({
                ...reportData,
                [ONYXKEYS.IS_LOADING_APP]: false,
                [ONYXKEYS.IS_LOADING_REPORT_DATA]: false,
                [ONYXKEYS.HAS_LOADED_APP]: true,
                [ONYXKEYS.NVP_ONBOARDING]: {hasCompletedGuidedSetupFlow: true},
            }),
        );
    });

    afterEach(async () => {
        if (lastVisitedPathConnectionID) {
            lastVisitedPathConnectionID.unsubscribe();
            lastVisitedPathConnectionID = undefined;
        }
        cleanup();
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
        PusherHelper.teardown();
        jest.clearAllMocks();
        lastVisitedPath = undefined;
        mockClassicSignInDestination = undefined;
        setInitialURL('');
        setLastShortAuthToken(null);
    });

    // This test renders the full App and processes a deep-link sign-in flow, so it runs
    // significantly longer than the suite default on loaded CI runners (see FULL_APP_UI_TEST_TIMEOUT_MS).
    it(
        'should not remember the report path of the last deep link login after signing out and in again',
        async () => {
            expect(hasAuthToken()).toBe(false);

            const url = getInitialURL();
            // User signs in automatically when the app is rendered because of the deep link
            setInitialURL(url);
            const {unmount} = render(<App />);

            await waitForBatchedUpdatesWithAct();

            const reportPath = `/${ROUTES.REPORT}/${report.reportID}`;
            expect(decodeURIComponent(lastVisitedPath ?? '')).toContain(reportPath);

            expect(hasAuthToken()).toBe(true);

            await TestHelper.signOutTestUser();
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();

            expect(hasAuthToken()).toBe(false);

            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID_2, TEST_USER_LOGIN_2, undefined, TEST_AUTH_TOKEN_2);

            await waitForBatchedUpdatesWithAct();

            expect(lastVisitedPath).toBeDefined();
            expect(decodeURIComponent(lastVisitedPath ?? '')).not.toContain(reportPath);

            unmount();
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();
        },
        FULL_APP_UI_TEST_TIMEOUT_MS,
    );

    // Renders the full App through a sign-in, so it runs longer than the suite default (see FULL_APP_UI_TEST_TIMEOUT_MS).
    it(
        'opens the page remembered before the Classic sign-in and leaves no transition route behind',
        async () => {
            // Given a tab that remembered a report before leaving for the Classic sign-in page
            const reportPath = `/${ROUTES.REPORT}/${report.reportID}`;
            mockClassicSignInDestination = reportPath;

            // When Classic sends it back with a transition link that asks for no page in particular
            setInitialURL(getDefaultExitToURL());
            const {unmount} = render(<App />);
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();
            await waitForBatchedUpdatesWithAct();

            // Then the user lands on the report, and going back can't reach the transition page
            expect(hasAuthToken()).toBe(true);
            expect(decodeURIComponent(Navigation.getActiveRoute())).toContain(reportPath);
            expect(hasRouteNamed(navigationRef.getRootState(), SCREENS.TRANSITION_BETWEEN_APPS)).toBe(false);

            unmount();
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();
        },
        FULL_APP_UI_TEST_TIMEOUT_MS,
    );

    // This test renders the full App three times, so it runs significantly longer than
    // the suite default on loaded CI runners (see FULL_APP_UI_TEST_TIMEOUT_MS).
    it(
        'should not reuse the last deep link and log in again when signing out',
        async () => {
            expect(hasAuthToken()).toBe(false);

            const {unmount: unmount1} = render(<App />);
            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID_2, TEST_USER_LOGIN_2, undefined, TEST_AUTH_TOKEN_2);

            await waitForBatchedUpdatesWithAct();

            expect(hasAuthToken()).toBe(true);
            expect(getCurrentUserEmail()).toBe(TEST_USER_LOGIN_2);
            // Unmount so we can prepare the deep link login
            unmount1();

            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();

            const url = getInitialURL();
            // User signs in automatically when the app is remounted because of the deep link.
            // This overrides the previous sign-in.
            setInitialURL(url);
            const {unmount: unmount2} = render(<App />);

            await waitForBatchedUpdatesWithAct();

            fireEvent.press(await screen.findByRole(CONST.ROLE.BUTTON, {name: 'Switch accounts'}));
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();

            expect(getCurrentUserEmail()).toBe(TEST_USER_LOGIN_1);

            await TestHelper.signOutTestUser();
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();

            // In a failing scenario, remounting triggers the sign-in with the deep link again because it still remembers it.
            // However, we've implemented a fix so that it does not reuse the last deep link.
            unmount2();
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();

            const {unmount: unmount3} = render(<App />);

            await waitForBatchedUpdatesWithAct();

            expect(hasAuthToken()).toBe(false);

            unmount3();
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();
        },
        FULL_APP_UI_TEST_TIMEOUT_MS,
    );

    // Renders the full App twice to reach the switch-account prompt, so it runs longer than the suite default (see FULL_APP_UI_TEST_TIMEOUT_MS).
    it(
        'should show the current and new account emails in the switch account prompt',
        async () => {
            // Given a user signed in as account 2
            const {unmount: unmount1} = render(<App />);
            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID_2, TEST_USER_LOGIN_2, undefined, TEST_AUTH_TOKEN_2);

            await waitForBatchedUpdatesWithAct();

            unmount1();
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();

            // When the app remounts because of a deep link that would sign them in as account 1 instead
            const url = getInitialURL();
            setInitialURL(url);
            const {unmount: unmount2} = render(<App />);

            await waitForBatchedUpdatesWithAct();

            // Then the prompt shows both the current and the new account emails, not a blank one
            const prompt = await screen.findByText(`You're signed in as ${TEST_USER_LOGIN_2}. This action will sign you in as ${TEST_USER_LOGIN_1} instead.`);
            expect(prompt).toBeOnTheScreen();

            unmount2();
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();
        },
        FULL_APP_UI_TEST_TIMEOUT_MS,
    );

    // Renders the full App twice to reach the switch-account prompt, so it runs longer than the suite default (see FULL_APP_UI_TEST_TIMEOUT_MS).
    it(
        'should stay on the current account when the switch is canceled',
        async () => {
            // Given a user signed in as account 2
            const {unmount: unmount1} = render(<App />);
            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID_2, TEST_USER_LOGIN_2, undefined, TEST_AUTH_TOKEN_2);

            await waitForBatchedUpdatesWithAct();

            unmount1();
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();

            // When the app remounts because of a deep link that would sign them in as account 1, and they cancel the switch
            const url = getInitialURL();
            setInitialURL(url);
            const {unmount: unmount2} = render(<App />);

            await waitForBatchedUpdatesWithAct();

            fireEvent.press(await screen.findByRole(CONST.ROLE.BUTTON, {name: TestHelper.translateLocal('deeplinkWrapper.switchAccount.staySignedIn')}));
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();

            // Then they stay signed in as account 2 and nothing was signed out
            expect(hasAuthToken()).toBe(true);
            expect(getCurrentUserEmail()).toBe(TEST_USER_LOGIN_2);

            unmount2();
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();
        },
        FULL_APP_UI_TEST_TIMEOUT_MS,
    );

    // Renders the full App to reach the session mismatch modal, so it runs longer than the suite default (see FULL_APP_UI_TEST_TIMEOUT_MS).
    it(
        'should show a session mismatch modal when the shortLivedAuthToken does not match the current session',
        async () => {
            // Given a user already signed in as account 1
            jest.spyOn(Session, 'signInWithShortLivedAuthToken').mockImplementation(() =>
                Promise.resolve({type: CONST.ERROR_TYPE.ACCOUNT_MISMATCH} as Awaited<ReturnType<typeof originalSignInWithShortLivedAuthToken>>),
            );
            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID_1, TEST_USER_LOGIN_1, undefined, TEST_AUTH_TOKEN_1);
            await waitForBatchedUpdatesWithAct();

            // When they open the same transition link again
            const url = getInitialURL();
            setInitialURL(url);
            const {unmount} = render(<App />);

            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();

            // Then a modal tells them the link is not valid for their current session
            const prompt = await screen.findByText("The link you clicked isn't valid for your current session.");
            expect(prompt).toBeOnTheScreen();

            unmount();
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();
        },
        FULL_APP_UI_TEST_TIMEOUT_MS,
    );
});

describe('Support auth token login', () => {
    beforeEach(() => {
        jest.restoreAllMocks();
        wrapOnyxWithWaitForBatchedUpdates(Onyx);

        jest.spyOn(Session, 'signInWithSupportAuthToken').mockImplementation(() => {});

        // Set the keys the app needs to finish loading rather than going through a full OpenApp round-trip.
        jest.spyOn(AppActions, 'openApp').mockImplementation(() =>
            Onyx.multiSet({
                [ONYXKEYS.IS_LOADING_APP]: false,
                [ONYXKEYS.IS_LOADING_REPORT_DATA]: false,
                [ONYXKEYS.HAS_LOADED_APP]: true,
                [ONYXKEYS.NVP_ONBOARDING]: {hasCompletedGuidedSetupFlow: true},
            }),
        );
    });

    afterEach(async () => {
        cleanup();
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
        await waitForNetworkPromises();
        PusherHelper.teardown();
        jest.clearAllMocks();
        setInitialURL('');
        setLastShortAuthToken(null);
    });

    // Renders the full App and processes a supportal transition, so it runs longer than the suite default (see FULL_APP_UI_TEST_TIMEOUT_MS).
    it(
        'does not fire the support sign-in again when LogOutPreviousUserPage re-processes an already-handled token',
        async () => {
            expect(hasAuthToken()).toBe(false);

            // Sign in so the app is on AuthScreens, where LogOutPreviousUserPage owns the /transition route.
            const {unmount: unmount1} = render(<App />);
            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID_2, TEST_USER_LOGIN_2, undefined, TEST_AUTH_TOKEN_2);

            await waitForBatchedUpdatesWithAct();

            expect(hasAuthToken()).toBe(true);
            unmount1();

            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();

            // The public transition page (LogInWithShortLivedAuthTokenPage) records the support token when it
            // fires the sign-in. Simulate that, then re-process the SAME support deep link, which lands on
            // LogOutPreviousUserPage. It must skip the duplicate sign-in; before the fix it fired
            // unconditionally and tripped the support-token rate limit.
            setLastShortAuthToken(TEST_SUPPORT_AUTH_TOKEN);
            setInitialURL(getSupportAuthURL());
            const {unmount: unmount2} = render(<App />);

            await waitForBatchedUpdatesWithAct();

            expect(Session.signInWithSupportAuthToken).not.toHaveBeenCalled();

            unmount2();
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();
        },
        FULL_APP_UI_TEST_TIMEOUT_MS,
    );
});

// Runs the real short-lived-token sign-in against the fetch mock, which the Deep linking block replaces with a spy.
describe('Switching accounts with a rejected shortLivedAuthToken', () => {
    beforeEach(() => {
        jest.restoreAllMocks();
        wrapOnyxWithWaitForBatchedUpdates(Onyx);

        // Set the keys the app needs to finish loading.
        jest.spyOn(AppActions, 'openApp').mockImplementation(() =>
            Onyx.multiSet({
                [ONYXKEYS.IS_LOADING_APP]: false,
                [ONYXKEYS.IS_LOADING_REPORT_DATA]: false,
                [ONYXKEYS.HAS_LOADED_APP]: true,
                [ONYXKEYS.NVP_ONBOARDING]: {hasCompletedGuidedSetupFlow: true},
            }),
        );
    });

    afterEach(async () => {
        cleanup();
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
        await waitForNetworkPromises();
        PusherHelper.teardown();
        jest.clearAllMocks();
        setInitialURL('');
        setLastShortAuthToken(null);

        // Put back the default response so the rejection does not reach later blocks. mockFetch.mockReset() would also drop the fetch implementation.
        mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.SIGN_IN_WITH_SHORT_LIVED_AUTH_TOKEN, () => ({}));
    });

    // Renders the full App twice to reach the switch-account prompt, so it runs longer than the suite default (see FULL_APP_UI_TEST_TIMEOUT_MS).
    it(
        'signs the current account out once when the shortLivedAuthToken has expired by the time the switch is confirmed',
        async () => {
            // Given an account already signed in to NewDot
            const {unmount: unmount1} = render(<App />);
            await TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID_2, TEST_USER_LOGIN_2, undefined, TEST_AUTH_TOKEN_2);
            await waitForBatchedUpdatesWithAct();
            unmount1();
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();

            // Given the token expired while the prompt was open, which backend answers with a 407 error
            mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.SIGN_IN_WITH_SHORT_LIVED_AUTH_TOKEN, () => ({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED, message: ''}));

            // When the app is opened on a transition link for a different account, and the switch is confirmed
            setInitialURL(getInitialURL());
            const {unmount: unmount2} = render(<App />);
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(await screen.findByRole(CONST.ROLE.BUTTON, {name: TestHelper.translateLocal('deeplinkWrapper.switchAccount.confirm')}));
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();

            // Then the token is redeemed once and the current account is signed out once, so a rejected token leaves the device  on the sign-in page and signs out nobody else
            TestHelper.expectAPICommandToHaveBeenCalled(SIDE_EFFECT_REQUEST_COMMANDS.SIGN_IN_WITH_SHORT_LIVED_AUTH_TOKEN, 1);
            TestHelper.expectAPICommandToHaveBeenCalled(SIDE_EFFECT_REQUEST_COMMANDS.LOG_OUT, 1);
            const logOutBody = TestHelper.getFetchMockCalls(SIDE_EFFECT_REQUEST_COMMANDS.LOG_OUT).at(0)?.[1]?.body;
            expect(logOutBody instanceof FormData ? logOutBody.get('authToken') : undefined).toBe(TEST_AUTH_TOKEN_2);
            expect(hasAuthToken()).toBe(false);

            unmount2();
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();
        },
        FULL_APP_UI_TEST_TIMEOUT_MS,
    );
});

describe('SAML re-fire loop guard', () => {
    beforeEach(() => {
        jest.restoreAllMocks();
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
    });

    afterEach(async () => {
        cleanup();
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
        await waitForNetworkPromises();
        PusherHelper.teardown();
        jest.clearAllMocks();
        setInitialURL('');
        setLastShortAuthToken(null);
    });

    // The short-lived-token exchange (SignInWithShortLivedAuthToken, kicked off on the /transition redirect-back) sets
    // account.isLoading — the same signal that drives SignInPage's shouldInitiateSAMLLogin. Re-initiating SAML while
    // that exchange is in flight does a full-page redirect that tears the page down before the token can be redeemed,
    // so the session never sticks and the user loops back to their IdP. The RAM-only
    // IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN flag is set only while the exchange is in flight; SignInPage must not
    // re-initiate SAML while it is set.
    it(
        'does not re-initiate SAML while a short-lived-token exchange is in flight',
        async () => {
            const navigateSpy = jest.spyOn(Navigation, 'navigate');

            // SAML-required user, mid short-lived-token exchange (isLoading + the RAM-only flag both set).
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.CREDENTIALS]: {login: TEST_USER_LOGIN_1},
                    [ONYXKEYS.ACCOUNT]: {isSAMLRequired: true, isLoading: true, validated: true},
                    [ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN]: true,
                });
            });

            const {unmount} = render(<App />);
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();

            // Exchange in flight → SAML must NOT be re-initiated (this is the guard).
            expect(navigateSpy).not.toHaveBeenCalledWith(ROUTES.SAML_SIGN_IN);

            // Positive control: once the exchange is no longer in flight, SAML initiates as normal — proving the guard
            // (and not the harness failing to reach the decision) is what suppressed the navigation above.
            navigateSpy.mockClear();
            await act(async () => {
                await Onyx.set(ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN, false);
            });
            await waitForBatchedUpdatesWithAct();

            await waitFor(() => expect(navigateSpy).toHaveBeenCalledWith(ROUTES.SAML_SIGN_IN));

            unmount();
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();
        },
        FULL_APP_UI_TEST_TIMEOUT_MS,
    );
});

describe('Google sign-in on a domain that requires SAML', () => {
    const SAML_USER_LOGIN = 'employee@samlrequired.com';

    beforeEach(() => {
        jest.restoreAllMocks();
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
    });

    afterEach(async () => {
        cleanup();
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
        await waitForNetworkPromises();
        PusherHelper.teardown();
        jest.clearAllMocks();
        mockFetch.mockAPICommand(WRITE_COMMANDS.SIGN_IN_WITH_GOOGLE, () => ({}));
    });

    async function signInWithGoogle() {
        const {unmount} = render(<App />);
        await waitForBatchedUpdatesWithAct();
        await waitForNetworkPromises();

        await act(async () => {
            Session.beginGoogleSignIn('googleToken', CONST.LOCALES.EN);
        });
        await waitForBatchedUpdatesWithAct();
        await waitForNetworkPromises();
        await waitForBatchedUpdatesWithAct();
        return unmount;
    }

    it(
        'continues sign-in with the email Google was refused for',
        async () => {
            // Given a Google account on a domain that requires SAML, because the API refuses it and sends its email back
            mockFetch.mockAPICommand(WRITE_COMMANDS.SIGN_IN_WITH_GOOGLE, () => ({
                jsonCode: CONST.JSON_CODE.EXP_ERROR,
                onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.ACCOUNT, value: {loginRequiringSAML: SAML_USER_LOGIN}}],
            }));

            // When the user signs in with Google and is refused
            const unmount = await signInWithGoogle();

            // Then BeginSignIn is called once with that email, because it sends a SAML required account to SAML sign-in
            const beginSignInCalls = TestHelper.getFetchMockCalls(READ_COMMANDS.BEGIN_SIGNIN);
            expect(beginSignInCalls).toHaveLength(1);
            const beginSignInBody = beginSignInCalls.at(0)?.[1]?.body;
            expect(beginSignInBody instanceof FormData ? beginSignInBody.get('email') : undefined).toBe(SAML_USER_LOGIN);
            const account = await Onyx.get(ONYXKEYS.ACCOUNT);
            expect(account?.loginRequiringSAML).toBeUndefined();

            unmount();
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();
        },
        FULL_APP_UI_TEST_TIMEOUT_MS,
    );

    it(
        'does not start SAML sign-in when Google sign-in fails for another reason',
        async () => {
            // Given a Google sign-in that fails without an email sent back, because SAML isn't why it was refused
            const navigateSpy = jest.spyOn(Navigation, 'navigate');
            mockFetch.mockAPICommand(WRITE_COMMANDS.SIGN_IN_WITH_GOOGLE, () => ({jsonCode: CONST.JSON_CODE.EXP_ERROR}));

            // When the user signs in with Google and is refused
            const unmount = await signInWithGoogle();

            // Then nothing continues to SAML sign-in, because there is no company SSO page to send them to
            TestHelper.expectAPICommandToHaveBeenCalled(READ_COMMANDS.BEGIN_SIGNIN, 0);
            expect(navigateSpy).not.toHaveBeenCalledWith(ROUTES.SAML_SIGN_IN);

            unmount();
            await waitForBatchedUpdatesWithAct();
            await waitForNetworkPromises();
        },
        FULL_APP_UI_TEST_TIMEOUT_MS,
    );
});

describe('signInWithShortLivedAuthToken', () => {
    beforeEach(() => {
        jest.restoreAllMocks();
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdates();
        jest.clearAllMocks();
        setLastShortAuthToken(null);
    });

    // The sign-in screen on the shared product host opens the Classic sign-in page while there is neither a token nor a sign-in in flight,
    // so a successful sign-in has to store the token before it clears the in-flight guard.
    it('stores the session before it clears the in-flight guard', async () => {
        // Given a sign-in whose response carries the session, and a record of the token stored each time the guard clears
        mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.SIGN_IN_WITH_SHORT_LIVED_AUTH_TOKEN, () => ({
            jsonCode: CONST.JSON_CODE.SUCCESS,
            onyxData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.SESSION,
                    value: {authToken: TEST_AUTH_TOKEN_1, accountID: TEST_USER_ACCOUNT_ID_1, email: TEST_USER_LOGIN_1},
                },
            ],
        }));
        let authToken: string | undefined;
        const authTokensWhenGuardCleared: Array<string | undefined> = [];
        const sessionConnection = Onyx.connect({
            key: ONYXKEYS.SESSION,
            callback: (value) => {
                authToken = value?.authToken;
            },
        });
        const guardConnection = Onyx.connect({
            key: ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN,
            callback: (value) => {
                if (value !== false) {
                    return;
                }
                authTokensWhenGuardCleared.push(authToken);
            },
        });

        // When the sign-in finishes
        await Session.signInWithShortLivedAuthToken('token', undefined, false, undefined, undefined);
        await waitForBatchedUpdates();
        await waitForNetworkPromises();
        sessionConnection.unsubscribe();
        guardConnection.unsubscribe();
        mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.SIGN_IN_WITH_SHORT_LIVED_AUTH_TOKEN, () => ({}));

        // Then the token was already stored when the guard cleared
        expect(authTokensWhenGuardCleared).toEqual([TEST_AUTH_TOKEN_1]);
    });

    // The RAM-only in-flight guard that SignInPage reads must be set SYNCHRONOUSLY, not deferred behind
    // Device.getDeviceInfoWithID(). If it were only set inside that promise's .then (via the redeem's optimisticData),
    // the /transition -> HOME navigation could remount SignInPage before the flag is set while account.isLoading is
    // still true, and SAML would re-fire -> loop. Here getDeviceInfoWithID is made to hang so the redeem's
    // optimisticData never runs; the flag can therefore only be true if it was set synchronously.
    it('sets the in-flight guard synchronously, before the device-info promise resolves', async () => {
        let resolveDeviceInfo!: (value: string) => void;
        jest.spyOn(Device, 'getDeviceInfoWithID').mockReturnValue(
            new Promise<string>((resolve) => {
                resolveDeviceInfo = resolve;
            }),
        );

        Session.signInWithShortLivedAuthToken('token', undefined, true, undefined, undefined);
        await waitForBatchedUpdates();

        let isAuthenticating: boolean | undefined;
        const connectionID = Onyx.connect({
            key: ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN,
            callback: (value) => {
                isAuthenticating = value;
            },
        });
        await waitForBatchedUpdates();
        connectionID.unsubscribe();

        // Guard is already set even though getDeviceInfoWithID (and thus the redeem's optimisticData) has NOT resolved.
        expect(isAuthenticating).toBe(true);

        // Settle the pending promise so it doesn't leak, then drain the resulting redeem work.
        resolveDeviceInfo('');
        await waitForBatchedUpdates();
        await waitForNetworkPromises();
    });
});
