import {act, render} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';

import {takeClassicSignInDestination} from '@libs/ClassicSignIn';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {PublicScreensParamList} from '@libs/Navigation/types';

import LogInWithShortLivedAuthTokenPage from '@pages/LogInWithShortLivedAuthTokenPage';

import {signInWithShortLivedAuthToken, signInWithSupportAuthToken} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
}));

jest.mock('@userActions/Session', () => ({
    signInWithShortLivedAuthToken: jest.fn(() => Promise.resolve()),
    signInWithSupportAuthToken: jest.fn(),
    setAccountError: jest.fn(),
}));

jest.mock('@libs/ClassicSignIn', () => ({
    takeClassicSignInDestination: jest.fn(() => undefined),
}));

const REMEMBERED_PATH = '/r/123';

// Expensify Classic sends `/` when the user asked for no page in particular, which no route of the app matches
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
const DEFAULT_EXIT_TO = '/' as Route;
const LINK_EMAIL = 'user@example.com';
const DELEGATOR_EMAIL = 'owner@example.com';

const RootStack = createPlatformStackNavigator<PublicScreensParamList>();

const renderPage = (initialParams: PublicScreensParamList[typeof SCREENS.TRANSITION_BETWEEN_APPS]) => {
    return render(
        <LocaleContextProvider>
            <NavigationContainer>
                <RootStack.Navigator>
                    <RootStack.Screen
                        name={SCREENS.TRANSITION_BETWEEN_APPS}
                        component={LogInWithShortLivedAuthTokenPage}
                        initialParams={initialParams}
                    />
                </RootStack.Navigator>
            </NavigationContainer>
        </LocaleContextProvider>,
    );
};

describe('LogInWithShortLivedAuthTokenPage', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(takeClassicSignInDestination).mockReturnValue(undefined);
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('sends a SAML sign-in back to the page a forced re-auth kept', async () => {
        await act(async () => {
            await Onyx.set(ONYXKEYS.LAST_VISITED_PATH, '/search?q=status:outstanding');
        });

        renderPage({shortLivedAuthToken: 'token', isSAML: true, shouldForceLogin: ''});
        await waitForBatchedUpdatesWithAct();

        expect(signInWithShortLivedAuthToken).toHaveBeenCalledWith('token', undefined, true, '/search?q=status:outstanding', undefined);
    });

    it('passes the stored login to the sign-in so it can compare against the signed-in session', async () => {
        await act(async () => {
            await Onyx.set(ONYXKEYS.CREDENTIALS, {login: 'user@saml.example.com'});
            await Onyx.set(ONYXKEYS.LAST_VISITED_PATH, '/search?q=status:outstanding');
        });

        renderPage({shortLivedAuthToken: 'token', isSAML: true, shouldForceLogin: ''});
        await waitForBatchedUpdatesWithAct();

        expect(signInWithShortLivedAuthToken).toHaveBeenCalledWith('token', undefined, true, '/search?q=status:outstanding', 'user@saml.example.com');
    });

    it('signs in with SAML without a landing page when nothing was kept', async () => {
        renderPage({shortLivedAuthToken: 'token', isSAML: true, shouldForceLogin: ''});
        await waitForBatchedUpdatesWithAct();

        expect(signInWithShortLivedAuthToken).toHaveBeenCalledWith('token', undefined, true, undefined, undefined);
    });

    it('signs in with a SAML token while the account is still marked loading by a forced re-auth', async () => {
        await act(async () => {
            await Onyx.set(ONYXKEYS.ACCOUNT, {isLoading: true});
            await Onyx.set(ONYXKEYS.LAST_VISITED_PATH, '/search?q=status:outstanding');
        });

        renderPage({shortLivedAuthToken: 'token', isSAML: true, shouldForceLogin: ''});
        await waitForBatchedUpdatesWithAct();

        expect(signInWithShortLivedAuthToken).toHaveBeenCalledWith('token', undefined, true, '/search?q=status:outstanding', undefined);
    });

    it('waits for the account while it is loading for a non-SAML sign-in', async () => {
        await act(async () => {
            await Onyx.set(ONYXKEYS.ACCOUNT, {isLoading: true});
        });

        renderPage({shortLivedAuthToken: 'token', shouldForceLogin: ''});
        await waitForBatchedUpdatesWithAct();

        expect(signInWithShortLivedAuthToken).not.toHaveBeenCalled();
    });

    it('leaves the landing page to the transition link for a non-SAML sign-in', async () => {
        await act(async () => {
            await Onyx.set(ONYXKEYS.LAST_VISITED_PATH, '/search?q=status:outstanding');
        });

        renderPage({shortLivedAuthToken: 'token', shouldForceLogin: ''});
        await waitForBatchedUpdatesWithAct();

        expect(signInWithShortLivedAuthToken).toHaveBeenCalledWith('token', undefined, false, undefined, undefined);
    });

    describe('with a page remembered before the Classic sign-in', () => {
        beforeEach(() => {
            jest.mocked(takeClassicSignInDestination).mockReturnValue(REMEMBERED_PATH);
        });

        it('opens the remembered page for the account the link names when Classic asks for no page in particular', async () => {
            // Given a transition link from Classic that asks for the default page
            // When the page handles it
            renderPage({shortLivedAuthToken: 'token', exitTo: DEFAULT_EXIT_TO, email: LINK_EMAIL, shouldForceLogin: ''});
            await waitForBatchedUpdatesWithAct();

            // Then the sign-in opens the remembered page once it's signed in as that account, and /transition is replaced right away
            expect(signInWithShortLivedAuthToken).toHaveBeenCalledWith('token', undefined, false, REMEMBERED_PATH, LINK_EMAIL);
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.HOME, {forceReplace: true});
            expect(Navigation.goBack).not.toHaveBeenCalled();
        });

        it.each([
            ['an explicit page', ROUTES.REPORT_WITH_ID.getRoute('456'), ROUTES.REPORT_WITH_ID.getRoute('456')],
            ['a page with a query', ROUTES.SEARCH_ROOT.getRoute({query: 'type:expense'}), ROUTES.SEARCH_ROOT.route],
            ['an empty exitTo', ROUTES.ROOT, ROUTES.ROOT],
            ['no exitTo', undefined, undefined],
        ])('leaves the landing page to the link when it carries %s', async (_, exitTo, loggedExitTo) => {
            const logInfoSpy = jest.spyOn(Log, 'info');

            // Given a transition link that doesn't ask for the default page
            // When the page handles it
            renderPage({shortLivedAuthToken: 'token', exitTo, email: LINK_EMAIL, shouldForceLogin: ''});
            await waitForBatchedUpdatesWithAct();

            // Then it signs in as before, and the log says why the remembered page didn't open
            expect(signInWithShortLivedAuthToken).toHaveBeenCalledWith('token', undefined, false, undefined, undefined);
            expect(Navigation.navigate).not.toHaveBeenCalled();
            expect(logInfoSpy).toHaveBeenCalledWith(expect.stringContaining('Not opening the page remembered before the Classic sign-in'), false, {
                exitTo: loggedExitTo,
                isLinkNamingDelegator: false,
            });
            logInfoSpy.mockRestore();
        });

        it('leaves the transition URL in place when the link names an account to connect to as a copilot', async () => {
            const logInfoSpy = jest.spyOn(Log, 'info');

            // Given a transition link from Classic for a copilot, which asks for the default page and names the account to connect to
            // When the page handles it
            renderPage({shortLivedAuthToken: 'token', exitTo: DEFAULT_EXIT_TO, email: LINK_EMAIL, delegatorEmail: DELEGATOR_EMAIL, shouldForceLogin: ''});
            await waitForBatchedUpdatesWithAct();

            // Then it signs in without a navigation, because the signed-in screens read the account to connect to from the /transition URL
            expect(signInWithShortLivedAuthToken).toHaveBeenCalledWith('token', undefined, false, undefined, undefined);
            expect(Navigation.navigate).not.toHaveBeenCalled();
            expect(logInfoSpy).toHaveBeenCalledWith(expect.stringContaining('Not opening the page remembered before the Classic sign-in'), false, {
                exitTo: DEFAULT_EXIT_TO,
                isLinkNamingDelegator: true,
            });
            logInfoSpy.mockRestore();
        });

        it('keeps a SAML sign-in on the page a forced re-auth kept', async () => {
            // Given a SAML transition link that asks for the default page
            await act(async () => {
                await Onyx.set(ONYXKEYS.LAST_VISITED_PATH, '/search?q=status:outstanding');
            });

            // When the page handles it
            renderPage({shortLivedAuthToken: 'token', isSAML: true, exitTo: DEFAULT_EXIT_TO, email: LINK_EMAIL, shouldForceLogin: ''});
            await waitForBatchedUpdatesWithAct();

            // Then the SAML flow is unchanged
            expect(takeClassicSignInDestination).not.toHaveBeenCalled();
            expect(signInWithShortLivedAuthToken).toHaveBeenCalledWith('token', undefined, true, '/search?q=status:outstanding', undefined);
        });

        it('leaves a support sign-in unchanged', async () => {
            // Given a supportal link that asks for the default page
            // When the page handles it
            renderPage({shortLivedAuthToken: 'token', authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT, exitTo: DEFAULT_EXIT_TO, email: LINK_EMAIL, shouldForceLogin: ''});
            await waitForBatchedUpdatesWithAct();

            // Then only the support sign-in runs
            expect(takeClassicSignInDestination).not.toHaveBeenCalled();
            expect(signInWithSupportAuthToken).toHaveBeenCalledWith('token');
            expect(signInWithShortLivedAuthToken).not.toHaveBeenCalled();
            expect(Navigation.navigate).not.toHaveBeenCalled();
        });
    });

    it('signs in as before when no page was remembered', async () => {
        // Given a transition link from Classic that asks for the default page, and no remembered page
        // When the page handles it
        renderPage({shortLivedAuthToken: 'token', exitTo: DEFAULT_EXIT_TO, email: LINK_EMAIL, shouldForceLogin: ''});
        await waitForBatchedUpdatesWithAct();

        // Then the sign-in and the navigation are the same as before
        expect(takeClassicSignInDestination).toHaveBeenCalledTimes(1);
        expect(signInWithShortLivedAuthToken).toHaveBeenCalledWith('token', undefined, false, undefined, undefined);
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('leaves the transition URL in place after a support sign-in', async () => {
        // Given a supportal link that names a report action in the customer's account
        const reportRoute = ROUTES.REPORT_WITH_ID.getRoute('123', '456');

        // When the signed-out transition page handles the support token
        renderPage({shortLivedAuthToken: 'token', authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT, exitTo: reportRoute, shouldForceLogin: ''});
        await waitForBatchedUpdatesWithAct();

        // Then the page only signs in, because the signed-in screens read exitTo from the /transition URL and a navigation here would replace it
        expect(signInWithSupportAuthToken).toHaveBeenCalledWith('token');
        expect(Navigation.goBack).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });
});
