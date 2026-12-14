import {render} from '@testing-library/react-native';

import getAdaptedStateFromPath from '@libs/Navigation/helpers/getAdaptedStateFromPath';
import getPathFromState from '@libs/Navigation/helpers/getPathFromState';
import NavigationRoot from '@libs/Navigation/NavigationRoot';
import type {State} from '@libs/Navigation/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES from '@src/ROUTES';

import type * as ReactNavigation from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// The `mock` prefix lets the hoisted jest.mock factory capture the initial state NavigationRoot computes.
let mockCapturedInitialState: State | undefined;

jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof ReactNavigation>('@react-navigation/native');
    return {
        ...actualNav,
        NavigationContainer: ({initialState}: {initialState?: State}) => {
            mockCapturedInitialState = initialState;
            return null;
        },
    };
});
jest.mock('@libs/Navigation/AppNavigator', () => () => null);
jest.mock('@libs/NavigationFocusReturn', () => ({setupNavigationFocusReturn: jest.fn(), teardownNavigationFocusReturn: jest.fn()}));
jest.mock('@src/libs/telemetry/useStartSpansOnRender', () => jest.fn());
jest.mock('@hooks/useTheme', () => () => ({appBG: '#000000', colorScheme: 'dark'}));
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: true}));

const DISTANCE_EDIT_ROUTE = ROUTES.MONEY_REQUEST_STEP_DISTANCE.getRoute(CONST.IOU.ACTION.EDIT, CONST.IOU.TYPE.SUBMIT, '1', '2');

describe('NavigationRoot initial state', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockCapturedInitialState = undefined;
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('restores the last visited path on a cold start for a public domain account', async () => {
        // Given a signed-in user with a public domain email (e.g. gmail.com) who had the distance editor open
        await Onyx.set(ONYXKEYS.ACCOUNT, {isFromPublicDomain: true});
        await waitForBatchedUpdates();

        // When the native app cold starts without a deep link, so there is no initial URL
        render(
            <NavigationRoot
                authenticated
                lastVisitedPath={DISTANCE_EDIT_ROUTE as Route}
                initialUrl={null}
                onReady={() => {}}
            />,
        );

        // Then the saved page is restored, because the email domain must not change which screen the user returns to
        if (!mockCapturedInitialState) {
            throw new Error('NavigationRoot did not restore an initial state');
        }
        expect(getPathFromState(mockCapturedInitialState)).toBe(getPathFromState(getAdaptedStateFromPath(DISTANCE_EDIT_ROUTE as Route)));
    });

    it('does not restore a saved onboarding page on a cold start', async () => {
        // Given a signed-in user who closed the app while the onboarding modal was open
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
        await waitForBatchedUpdates();

        // When the app starts again without a deep link
        render(
            <NavigationRoot
                authenticated
                lastVisitedPath={ROUTES.ONBOARDING_PURPOSE.route as Route}
                initialUrl={null}
                onReady={() => {}}
            />,
        );

        // Then onboarding is not reopened from the cache, because the user may have joined a workspace since then and useOnboardingFlowRouter decides once the server data arrives
        expect(mockCapturedInitialState).toBeUndefined();
    });

    it('restores the saved Test Drive demo on a cold start', async () => {
        // Given an onboarded user who closed the app on the Test Drive demo, whose path also starts with onboarding/
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
        await waitForBatchedUpdates();

        // When the app starts again from the root URL
        render(
            <NavigationRoot
                authenticated
                lastVisitedPath={ROUTES.TEST_DRIVE_DEMO_ROOT}
                initialUrl={null}
                onReady={() => {}}
            />,
        );

        // Then the demo is restored, because it is not a guided onboarding step and useOnboardingFlowRouter would not bring it back
        if (!mockCapturedInitialState) {
            throw new Error('NavigationRoot did not restore an initial state');
        }
        expect(getPathFromState(mockCapturedInitialState)).toBe(`/${ROUTES.TEST_DRIVE_DEMO_ROOT}`);
    });

    it('restores a saved join-workspace task page on a cold start', async () => {
        // Given an onboarded user who closed the app on the private-domain step of the Concierge join-workspace task
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
        await waitForBatchedUpdates();
        const joinWorkspaceTaskPath = ROUTES.ONBOARDING_PRIVATE_DOMAIN.getRoute(undefined, true);

        // When the app starts again without a deep link
        render(
            <NavigationRoot
                authenticated
                lastVisitedPath={joinWorkspaceTaskPath as Route}
                initialUrl={null}
                onReady={() => {}}
            />,
        );

        // Then the task page is restored, because useOnboardingFlowRouter only resumes core onboarding and can't bring this step back
        if (!mockCapturedInitialState) {
            throw new Error('NavigationRoot did not restore an initial state');
        }
        expect(getPathFromState(mockCapturedInitialState)).toBe(getPathFromState(getAdaptedStateFromPath(joinWorkspaceTaskPath as Route)));
    });

    it('does not restore the last visited path when the user is signed out', async () => {
        // Given a public domain account whose session is no longer authenticated
        await Onyx.set(ONYXKEYS.ACCOUNT, {isFromPublicDomain: true});
        await waitForBatchedUpdates();

        // When the native app cold starts without a deep link
        render(
            <NavigationRoot
                authenticated={false}
                lastVisitedPath={DISTANCE_EDIT_ROUTE as Route}
                initialUrl={null}
                onReady={() => {}}
            />,
        );

        // Then React Navigation picks the initial state, so a signed-out user can't land on a protected page
        expect(mockCapturedInitialState).toBeUndefined();
    });

    it.each([
        ['a web or universal link', `https://new.expensify.com/${ROUTES.ONBOARDING_PURPOSE.route}`],
        ['a native link, whose first path segment is parsed as the host', `new-expensify://${ROUTES.ONBOARDING_PURPOSE.route}`],
    ])('starts on Home when a signed-in user who has not finished onboarding opens an onboarding page from %s', async (name, initialUrl) => {
        // Given a user who left onboarding unfinished and may have been invited to a workspace since
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
        await waitForBatchedUpdates();

        // When the app starts from the onboarding link
        render(
            <NavigationRoot
                authenticated
                lastVisitedPath={ROUTES.ONBOARDING_PURPOSE.route as Route}
                initialUrl={initialUrl}
                onReady={() => {}}
            />,
        );

        // Then Home opens first, because React Navigation would open onboarding from the URL before the server says whether the user still needs it
        if (!mockCapturedInitialState) {
            throw new Error('NavigationRoot left the initial state to React Navigation');
        }
        expect(getPathFromState(mockCapturedInitialState)).toBe(`/${ROUTES.HOME}`);
    });

    it.each([
        ['a join-workspace task page', true, ROUTES.ONBOARDING_WORK_EMAIL.getRoute(true)],
        ['the Test Drive demo', true, ROUTES.TEST_DRIVE_DEMO_ROOT],
        ['an onboarding page while signed out', false, ROUTES.ONBOARDING_PURPOSE.route],
    ])('leaves %s to React Navigation when it is opened by URL', async (name, authenticated, route) => {
        // Given a user who has not finished onboarding
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
        await waitForBatchedUpdates();

        // When the app starts from the URL
        render(
            <NavigationRoot
                authenticated={authenticated}
                lastVisitedPath={ROUTES.HOME}
                initialUrl={`https://new.expensify.com/${route}`}
                onReady={() => {}}
            />,
        );

        // Then the URL still decides the page, because useOnboardingFlowRouter can't bring these back and a signed-out user has nothing to resume
        expect(mockCapturedInitialState).toBeUndefined();
    });

    it('sends a copilot who opens an onboarding link to Home', async () => {
        // Given a copilot acting for an account that has not finished onboarding
        await Onyx.set(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: 'copilot@test.com'}});
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
        await waitForBatchedUpdates();

        // When the app starts from an onboarding link
        render(
            <NavigationRoot
                authenticated
                lastVisitedPath={ROUTES.HOME}
                initialUrl={`${CONST.NEW_EXPENSIFY_URL}${ROUTES.ONBOARDING_PURPOSE.route}`}
                onReady={() => {}}
            />,
        );

        // Then the app opens Home, because the initial state never passes through OnboardingGuard
        if (!mockCapturedInitialState) {
            throw new Error('NavigationRoot did not set an initial state');
        }
        expect(getPathFromState(mockCapturedInitialState)).toBe(getPathFromState(getAdaptedStateFromPath(ROUTES.HOME)));
    });

    it('does not restore an onboarding page on a cold start', async () => {
        // Given a user whose cached onboarding NVP says incomplete, which may predate a completion made on another device
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
        await waitForBatchedUpdates();

        // When the native app cold starts without a deep link after being closed on an onboarding page
        render(
            <NavigationRoot
                authenticated
                lastVisitedPath={ROUTES.ONBOARDING_WORK_EMAIL.getRoute()}
                initialUrl={null}
                onReady={() => {}}
            />,
        );

        // Then React Navigation picks the initial state, leaving useOnboardingFlowRouter to reopen onboarding once fresh app data confirms it
        expect(mockCapturedInitialState).toBeUndefined();
    });

    it('opens Home instead of an onboarding URL when a signed-in user reloads', async () => {
        // Given a user whose cached onboarding NVP says incomplete, which may predate a completion made on another device
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
        await waitForBatchedUpdates();

        // When the web app reloads on an onboarding URL
        render(
            <NavigationRoot
                authenticated
                lastVisitedPath={ROUTES.HOME}
                initialUrl={`${CONST.NEW_EXPENSIFY_URL}${ROUTES.ONBOARDING_WORK_EMAIL.route}`}
                onReady={() => {}}
            />,
        );

        // Then Home opens, leaving useOnboardingFlowRouter to reopen onboarding once fresh app data confirms it
        if (!mockCapturedInitialState) {
            throw new Error('NavigationRoot did not set an initial state');
        }
        expect(getPathFromState(mockCapturedInitialState)).toBe(getPathFromState(getAdaptedStateFromPath(ROUTES.HOME)));
    });

    it('restores the Test Drive demo on a cold start', async () => {
        // Given a user who closed the app on the Test Drive demo, which the onboarding router never reopens
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
        await waitForBatchedUpdates();

        // When the native app cold starts without a deep link
        render(
            <NavigationRoot
                authenticated
                lastVisitedPath={ROUTES.TEST_DRIVE_DEMO_ROOT}
                initialUrl={null}
                onReady={() => {}}
            />,
        );

        // Then the demo is restored instead of being dropped with the guided setup screens
        if (!mockCapturedInitialState) {
            throw new Error('NavigationRoot did not restore an initial state');
        }
        expect(getPathFromState(mockCapturedInitialState)).toBe(getPathFromState(getAdaptedStateFromPath(ROUTES.TEST_DRIVE_DEMO_ROOT)));
    });

    it('restores a join-workspace task page on a cold start', async () => {
        // Given a completed user who was on the join-workspace task screen, which the onboarding router never reopens
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
        await waitForBatchedUpdates();
        const joinWorkspaceTaskPath = ROUTES.ONBOARDING_WORKSPACES.getRoute(undefined, true);

        // When the native app cold starts without a deep link
        render(
            <NavigationRoot
                authenticated
                lastVisitedPath={joinWorkspaceTaskPath}
                initialUrl={null}
                onReady={() => {}}
            />,
        );

        // Then the task page is restored, because nothing else would bring the user back to it
        if (!mockCapturedInitialState) {
            throw new Error('NavigationRoot did not restore an initial state');
        }
        expect(getPathFromState(mockCapturedInitialState)).toBe(getPathFromState(getAdaptedStateFromPath(joinWorkspaceTaskPath)));
    });
});
