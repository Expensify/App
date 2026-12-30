import OnboardingGuard from '@libs/Navigation/guards/OnboardingGuard';
import type {GuardContext} from '@libs/Navigation/guards/types';
import {keepNativeShareForOnboardingExit} from '@libs/Navigation/helpers/pendingNativeShare';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type {NavigationAction, NavigationState} from '@react-navigation/native';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../../utils/waitForBatchedUpdates';

let mockSkipOnboarding = false;
let mockIsHybridApp = false;
let mockCanDecideOnboarding = true;

jest.mock('@libs/actions/Welcome/AppDataSync', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/Welcome/AppDataSync'),
    canDecideOnboarding: () => mockCanDecideOnboarding,
}));

jest.mock('@libs/Navigation/helpers/pendingNativeShare', () => ({
    keepNativeShareForOnboardingExit: jest.fn(),
}));

jest.mock('@src/CONFIG', () => {
    const actualConfig = jest.requireActual<{default: Record<string, unknown>}>('@src/CONFIG').default;
    return {
        __esModule: true,
        default: {
            ...actualConfig,
            get SKIP_ONBOARDING() {
                return mockSkipOnboarding;
            },
            get IS_HYBRID_APP() {
                return mockIsHybridApp;
            },
        },
    };
});

describe('OnboardingGuard', () => {
    const mockState: NavigationState = {
        key: 'root',
        index: 0,
        routeNames: [SCREENS.HOME],
        routes: [{key: 'home', name: SCREENS.HOME}],
        stale: false,
        type: 'root',
    };

    const mockAction: NavigationAction = {
        type: 'NAVIGATE',
        payload: {name: SCREENS.HOME},
    };

    // A realistic navigation state that matches what the guard's REDIRECT reset produces:
    // HOME at the bottom, OnboardingModalNavigator on top (focused).
    const stateWithOnboardingNavigator: NavigationState = {
        key: 'root',
        index: 1,
        routeNames: [SCREENS.HOME, NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR],
        routes: [
            {key: 'home', name: SCREENS.HOME},
            {
                key: 'onboarding-modal',
                name: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR,
                state: {
                    key: 'onboarding-stack',
                    index: 0,
                    routeNames: [SCREENS.ONBOARDING.WORK_EMAIL],
                    routes: [{key: 'work-email', name: SCREENS.ONBOARDING.WORK_EMAIL}],
                    stale: false,
                    type: 'stack',
                },
            },
        ],
        stale: false,
        type: 'stack',
    };

    // Advancing between onboarding steps reaches the root router as a NAVIGATE that targets the
    // OnboardingModalNavigator itself. The guard admits these, so this is the action that exercises
    // the loop-prevention branch now that navigation out of the flow is blocked.
    const navigateWithinOnboardingAction: NavigationAction = {
        type: CONST.NAVIGATION.ACTION_TYPE.NAVIGATE,
        payload: {name: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR},
    };

    const authenticatedContext: GuardContext = {
        isAuthenticated: true,
        isLoading: false,
        currentUrl: '',
        isSupportalSession: false,
        isDelegateSession: false,
    };

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockSkipOnboarding = false;
        mockIsHybridApp = false;
        mockCanDecideOnboarding = true;
        jest.mocked(keepNativeShareForOnboardingExit).mockClear();
        await Onyx.clear();
        // Most cases model a session whose OpenApp or ReconnectApp has already landed, so the cached onboarding NVP is fresh
        await Onyx.merge(ONYXKEYS.RAM_ONLY_HAS_FRESH_APP_DATA, true);
        await waitForBatchedUpdates();
    });

    describe('early return when onboarding completed', () => {
        it('should return ALLOW when user has completed onboarding', async () => {
            // Given a user who has already completed the guided setup flow, meaning they've finished all onboarding steps
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
            });
            await waitForBatchedUpdates();

            // When the guard evaluates a standard navigation action
            const result = OnboardingGuard.evaluate(mockState, mockAction, authenticatedContext);

            // Then navigation should be allowed because completed users should not be forced back into onboarding
            expect(result.type).toBe('ALLOW');
        });

        it('should return ALLOW when onboarding data is undefined (old/migrated accounts)', async () => {
            // Given a user with null onboarding data, which indicates an old or migrated account that predates the guided setup flow
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, null);
            await waitForBatchedUpdates();

            // When the guard evaluates a navigation action
            const result = OnboardingGuard.evaluate(mockState, mockAction, authenticatedContext);

            // Then navigation should be allowed because null onboarding data is treated as "completed" to avoid forcing legacy users through onboarding
            expect(result.type).toBe('ALLOW');
        });

        it('should allow resetting into onboarding before onboarding data loads', () => {
            const resetToOnboardingAction: NavigationAction = {
                type: CONST.NAVIGATION_ACTIONS.RESET,
                payload: {
                    key: 'root',
                    index: 1,
                    routeNames: [SCREENS.HOME, NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR],
                    routes: [
                        {key: 'home', name: SCREENS.HOME},
                        {key: 'onboarding', name: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR},
                    ],
                    stale: false,
                    type: 'root',
                },
            };

            expect(OnboardingGuard.evaluate(mockState, resetToOnboardingAction, authenticatedContext).type).toBe('ALLOW');
        });
    });

    describe('early exit conditions', () => {
        it('should allow during app transition', () => {
            // Given an authenticated user whose current URL contains a transition path, indicating the app is mid-transition between states
            const transitionContext: GuardContext = {
                isAuthenticated: true,
                isLoading: false,
                currentUrl: 'https://new.expensify.com/transition',
                isSupportalSession: false,
                isDelegateSession: false,
            };

            // When the guard evaluates during the transition
            const result = OnboardingGuard.evaluate(mockState, mockAction, transitionContext);

            // Then navigation should be allowed because the guard should not interfere with app transitions to avoid breaking the transition flow
            expect(result.type).toBe('ALLOW');
        });

        it('should BLOCK RESET action when user is on onboarding and tries to reset to non-onboarding screen', async () => {
            // Given a user who is currently on the onboarding purpose screen and has not yet completed onboarding
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            await waitForBatchedUpdates();

            const onboardingState: NavigationState = {
                key: 'root',
                index: 0,
                routeNames: [SCREENS.ONBOARDING.PURPOSE],
                routes: [{key: 'purpose', name: SCREENS.ONBOARDING.PURPOSE}],
                stale: false,
                type: 'root',
            };

            // When a RESET action attempts to navigate them away from onboarding to the HOME screen
            const resetAction: NavigationAction = {
                type: CONST.NAVIGATION_ACTIONS.RESET,
                payload: {
                    key: 'root',
                    index: 0,
                    routeNames: [SCREENS.HOME],
                    routes: [{key: 'home', name: SCREENS.HOME}],
                    stale: false,
                    type: 'root',
                },
            };

            const result = OnboardingGuard.evaluate(onboardingState, resetAction, authenticatedContext);

            // Then the action should be blocked because users who haven't completed onboarding should not be able to skip it via a RESET action
            expect(result.type).toBe('BLOCK');
            if (result.type === 'BLOCK') {
                expect(result.reason).toBe('Cannot reset to non-onboarding screen while on onboarding');
            }
        });

        it('should allow a completed user to reset away from a post-onboarding task screen', async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
            });
            await waitForBatchedUpdates();

            const onboardingState: NavigationState = {
                key: 'root',
                index: 0,
                routeNames: [SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION],
                routes: [{key: 'work-email-validation', name: SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION}],
                stale: false,
                type: 'root',
            };
            const resetAction: NavigationAction = {
                type: CONST.NAVIGATION_ACTIONS.RESET,
                payload: {
                    key: 'root',
                    index: 0,
                    routeNames: [SCREENS.HOME],
                    routes: [{key: 'home', name: SCREENS.HOME}],
                    stale: false,
                    type: 'root',
                },
            };

            expect(OnboardingGuard.evaluate(onboardingState, resetAction, authenticatedContext).type).toBe('ALLOW');
        });

        it('should BLOCK GO_BACK action when user is on onboarding', async () => {
            // Given a user who is currently on the onboarding purpose screen and has not yet completed onboarding
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            await waitForBatchedUpdates();

            const onboardingState: NavigationState = {
                key: 'root',
                index: 0,
                routeNames: [SCREENS.ONBOARDING.PURPOSE],
                routes: [{key: 'purpose', name: SCREENS.ONBOARDING.PURPOSE}],
                stale: false,
                type: 'root',
            };

            // When the browser back button pops the last history entry, which React Navigation dispatches as GO_BACK
            const result = OnboardingGuard.evaluate(onboardingState, {type: CONST.NAVIGATION.ACTION_TYPE.GO_BACK}, authenticatedContext);

            // Then the action should be blocked because going back from onboarding would close the modal without finishing it
            expect(result.type).toBe('BLOCK');
        });
    });

    describe('skip onboarding conditions', () => {
        it('should allow when onboarding is completed', async () => {
            // Given a user who has already completed the guided setup flow
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
            });
            await waitForBatchedUpdates();

            // When the guard evaluates a navigation action
            const result = OnboardingGuard.evaluate(mockState, mockAction, authenticatedContext);

            // Then navigation should be allowed because completed users should bypass all onboarding checks
            expect(result.type).toBe('ALLOW');
        });

        it('should allow migrated users', async () => {
            // Given a user who was migrated from the classic app via the nudge migration flow, which means they already have an established account
            await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
                classicRedirect: {
                    dismissed: false,
                },
                nudgeMigration: {
                    timestamp: new Date().toISOString(),
                    cohort: 'test',
                },
            });
            await waitForBatchedUpdates();

            // When the guard evaluates a navigation action
            const result = OnboardingGuard.evaluate(mockState, mockAction, authenticatedContext);

            // Then navigation should be allowed because migrated users should skip onboarding since they are already familiar with the product
            expect(result.type).toBe('ALLOW');
        });

        it('should allow users with single entry from HybridApp', async () => {
            // Given a user who entered NewDot as a single-entry from HybridApp, meaning they are temporarily viewing NewDot from the classic app
            await Onyx.merge(ONYXKEYS.HYBRID_APP, {
                isSingleNewDotEntry: true,
            });
            await waitForBatchedUpdates();

            // When the guard evaluates a navigation action
            const result = OnboardingGuard.evaluate(mockState, mockAction, authenticatedContext);

            // Then navigation should be allowed because single-entry HybridApp users should not be forced into onboarding for a temporary visit
            expect(result.type).toBe('ALLOW');
        });

        it('should allow users with non-personal policies', async () => {
            // Given a user who belongs to a non-personal (e.g. corporate) policy, indicating they were added to a workspace
            await Onyx.merge(ONYXKEYS.HAS_NON_PERSONAL_POLICY, true);
            await waitForBatchedUpdates();

            // When the guard evaluates a navigation action
            const result = OnboardingGuard.evaluate(mockState, mockAction, authenticatedContext);

            // Then navigation should be allowed because users with workspace policies should skip the individual onboarding flow
            expect(result.type).toBe('ALLOW');
        });

        it('should allow invited users', async () => {
            // Given a user who was invited and has already selected their intro choice (SUBMIT), indicating they came through an invitation link
            await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {
                choice: CONST.INTRO_CHOICES.SUBMIT,
            });
            await waitForBatchedUpdates();

            // When the guard evaluates a navigation action
            const result = OnboardingGuard.evaluate(mockState, mockAction, authenticatedContext);

            // Then navigation should be allowed because invited users have a predefined purpose and should skip the onboarding purpose selection
            expect(result.type).toBe('ALLOW');
        });
    });

    describe('redirect completed users away from onboarding routes', () => {
        it('should redirect to HOME when completed user navigates to onboarding via NAVIGATE action', async () => {
            // Given a user who has already completed the guided setup flow
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
            });
            await waitForBatchedUpdates();

            // When a NAVIGATE action targets the OnboardingModalNavigator (e.g. via a deep link like /onboarding/purpose)
            const navigateToOnboardingAction: NavigationAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.NAVIGATE,
                payload: {name: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR},
            };

            const result = OnboardingGuard.evaluate(mockState, navigateToOnboardingAction, authenticatedContext);

            // Then the user should be redirected to HOME because the OnboardingModalNavigator is not mounted for completed users, and navigating there would silently fail
            expect(result.type).toBe('REDIRECT');
            if (result.type === 'REDIRECT') {
                expect(result.route).toBe('home');
            }
        });

        it('should redirect to HOME when completed user navigates to onboarding via PUSH action', async () => {
            // Given a user who has already completed the guided setup flow
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
            });
            await waitForBatchedUpdates();

            // When a PUSH action targets the OnboardingModalNavigator
            const pushToOnboardingAction: NavigationAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.PUSH,
                payload: {name: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR},
            };

            const result = OnboardingGuard.evaluate(mockState, pushToOnboardingAction, authenticatedContext);

            // Then the user should be redirected to HOME because the OnboardingModalNavigator is not mounted for completed users
            expect(result.type).toBe('REDIRECT');
            if (result.type === 'REDIRECT') {
                expect(result.route).toBe('home');
            }
        });

        it('should allow a completed join-workspace user to navigate to a task screen', async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
            });
            await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {
                choice: CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE,
            });
            await waitForBatchedUpdates();

            const navigateToWorkEmailTaskAction: NavigationAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.NAVIGATE,
                payload: {
                    name: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR,
                    params: {screen: SCREENS.ONBOARDING.WORK_EMAIL, params: {isJoinWorkspaceTask: 'true'}},
                },
            };

            const result = OnboardingGuard.evaluate(mockState, navigateToWorkEmailTaskAction, authenticatedContext);

            expect(result.type).toBe('ALLOW');
        });

        it('should redirect a completed join-workspace user away from non-task onboarding screens', async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
            });
            await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {
                choice: CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE,
            });
            await waitForBatchedUpdates();

            const navigateToPurposeAction: NavigationAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.NAVIGATE,
                payload: {
                    name: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR,
                    params: {screen: SCREENS.ONBOARDING.PURPOSE},
                },
            };

            const result = OnboardingGuard.evaluate(mockState, navigateToPurposeAction, authenticatedContext);

            expect(result.type).toBe('REDIRECT');
        });

        it('should ALLOW when completed user navigates to a non-onboarding route', async () => {
            // Given a user who has completed the guided setup flow
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
            });
            await waitForBatchedUpdates();

            // When a RESET action navigates to a non-onboarding screen (HOME)
            const resetToHomeAction: NavigationAction = {
                type: CONST.NAVIGATION_ACTIONS.RESET,
                payload: {
                    key: 'root',
                    index: 0,
                    routeNames: [SCREENS.HOME],
                    routes: [{key: 'home', name: SCREENS.HOME}],
                    stale: false,
                    type: 'root',
                },
            };

            const result = OnboardingGuard.evaluate(mockState, resetToHomeAction, authenticatedContext);

            // Then navigation should be allowed because the redirect-to-HOME logic should only trigger when the RESET target includes an onboarding route
            expect(result.type).toBe('ALLOW');
        });

        it('should ALLOW NAVIGATE actions for completed users when target is not onboarding', async () => {
            // Given a user who has completed the guided setup flow
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
            });
            await waitForBatchedUpdates();

            // When a NAVIGATE action targets a non-onboarding screen (HOME)
            const navigateAction: NavigationAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.NAVIGATE,
                payload: {name: SCREENS.HOME},
            };

            const result = OnboardingGuard.evaluate(mockState, navigateAction, authenticatedContext);

            // Then navigation should be allowed because the redirect only triggers when the target is the OnboardingModalNavigator
            expect(result.type).toBe('ALLOW');
        });

        it('should redirect completed users for RESET actions containing unmarked onboarding routes', async () => {
            // Given a user who has completed the guided setup flow
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
            });
            await waitForBatchedUpdates();

            // When a RESET action contains onboarding routes in its payload (not NAVIGATE/PUSH)
            const resetWithOnboardingAction: NavigationAction = {
                type: CONST.NAVIGATION_ACTIONS.RESET,
                payload: {
                    key: 'root',
                    index: 1,
                    routeNames: [SCREENS.HOME, NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR],
                    routes: [
                        {key: 'home', name: SCREENS.HOME},
                        {key: 'onboarding', name: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR},
                    ],
                    stale: false,
                    type: 'root',
                },
            };

            const result = OnboardingGuard.evaluate(mockState, resetWithOnboardingAction, authenticatedContext);

            // Then navigation should be redirected because a RESET must not bypass the completed-onboarding guard.
            expect(result.type).toBe('REDIRECT');
        });

        it('should redirect completed user for REPLACE actions targeting onboarding', async () => {
            // Given a user whose completion landed while an onboarding step was still open
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
            });
            await waitForBatchedUpdates();

            // When that step advances with forceReplace, which dispatches a REPLACE targeting the OnboardingModalNavigator
            const replaceAction: NavigationAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.REPLACE,
                payload: {name: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR},
            };

            const result = OnboardingGuard.evaluate(mockState, replaceAction, authenticatedContext);

            // Then the user goes Home because a completed flow must not keep moving forward
            expect(result.type).toBe('REDIRECT');
            if (result.type === 'REDIRECT') {
                expect(result.route).toBe(ROUTES.HOME);
            }
        });

        it('should allow a completed join-workspace user to REPLACE into a task screen', async () => {
            // Given a completed user working through the Concierge join-workspace task
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
            });
            await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {
                choice: CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE,
            });
            await waitForBatchedUpdates();

            // When the task moves between its screens with forceReplace
            const replaceToWorkspacesTaskAction: NavigationAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.REPLACE,
                payload: {
                    name: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR,
                    params: {screen: SCREENS.ONBOARDING.WORKSPACES, params: {isJoinWorkspaceTask: 'true'}},
                },
            };

            const result = OnboardingGuard.evaluate(mockState, replaceToWorkspacesTaskAction, authenticatedContext);

            // Then the task keeps working because its screens are exempt from the completed-user redirect
            expect(result.type).toBe('ALLOW');
        });

        it('should allow a completed user to REPLACE into the private domain step of the add work email task', async () => {
            // Given a completed user who added a work email from the Concierge task
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
            });
            await waitForBatchedUpdates();

            // When the work email step moves on to verify the address with forceReplace
            const replaceToPrivateDomainAction: NavigationAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.REPLACE,
                payload: {
                    name: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR,
                    params: {screen: SCREENS.ONBOARDING.PRIVATE_DOMAIN, params: {isJoinWorkspaceTask: 'true'}},
                },
            };

            const result = OnboardingGuard.evaluate(mockState, replaceToPrivateDomainAction, authenticatedContext);

            // Then the user reaches the verification step instead of being sent Home
            expect(result.type).toBe('ALLOW');
        });
    });

    describe('SKIP_ONBOARDING test builds', () => {
        it('should redirect NAVIGATE into onboarding to home when SKIP_ONBOARDING is set', () => {
            // Given a test build with SKIP_ONBOARDING enabled and a user who has NOT completed onboarding
            mockSkipOnboarding = true;

            // When a NAVIGATE action targets the OnboardingModalNavigator
            const navigateAction: NavigationAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.NAVIGATE,
                payload: {name: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR},
            };

            const result = OnboardingGuard.evaluate(mockState, navigateAction, authenticatedContext);

            // Then the user should be redirected to home because test builds never show the onboarding UI
            expect(result).toEqual({type: 'REDIRECT', route: ROUTES.HOME});
        });

        it('should redirect REPLACE into onboarding to home when SKIP_ONBOARDING is set', () => {
            // Given a test build with SKIP_ONBOARDING enabled and a user who has NOT completed onboarding
            mockSkipOnboarding = true;

            // When a REPLACE action targets the OnboardingModalNavigator (e.g. forceReplace navigation)
            const replaceAction: NavigationAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.REPLACE,
                payload: {name: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR},
            };

            const result = OnboardingGuard.evaluate(mockState, replaceAction, authenticatedContext);

            // Then the user should be redirected to home; with SKIP_ONBOARDING there is no legitimate
            // way to be mid-onboarding, so the usual REPLACE allowance does not apply
            expect(result).toEqual({type: 'REDIRECT', route: ROUTES.HOME});
        });

        it('should NOT redirect an incomplete user REPLACE into onboarding when SKIP_ONBOARDING is off', () => {
            // Given a regular build (flag off) and a user who has NOT completed onboarding

            // When a REPLACE action targets the OnboardingModalNavigator (advancing between onboarding steps)
            const replaceAction: NavigationAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.REPLACE,
                payload: {name: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR},
            };

            const result = OnboardingGuard.evaluate(mockState, replaceAction, authenticatedContext);

            // Then navigation should be allowed so real users can move through onboarding steps
            expect(result.type).toBe('ALLOW');
        });
    });

    describe('copilot and supportal sessions', () => {
        const navigateToOnboardingAction: NavigationAction = {
            type: CONST.NAVIGATION.ACTION_TYPE.NAVIGATE,
            payload: {name: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR},
        };

        const replaceToOnboardingAction: NavigationAction = {
            type: CONST.NAVIGATION.ACTION_TYPE.REPLACE,
            payload: {name: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR},
        };

        it('should redirect a copilot who has not completed onboarding away from onboarding routes', async () => {
            // Given a copilot accessing an account that has not completed onboarding
            await Onyx.merge(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: 'copilot@example.com'}});
            await waitForBatchedUpdates();

            // When a NAVIGATE or REPLACE action targets the OnboardingModalNavigator
            const navigateResult = OnboardingGuard.evaluate(mockState, navigateToOnboardingAction, authenticatedContext);
            const replaceResult = OnboardingGuard.evaluate(mockState, replaceToOnboardingAction, authenticatedContext);

            // Then both are redirected to home, because the navigator is registered for copilots only to keep the root screens stable
            expect(navigateResult).toEqual({type: 'REDIRECT', route: ROUTES.HOME});
            expect(replaceResult).toEqual({type: 'REDIRECT', route: ROUTES.HOME});
        });

        it('should redirect a supportal session away from onboarding routes', () => {
            // Given a supportal session on an account that has not completed onboarding
            const supportalContext: GuardContext = {...authenticatedContext, isSupportalSession: true};

            // When a NAVIGATE action targets the OnboardingModalNavigator
            const result = OnboardingGuard.evaluate(mockState, navigateToOnboardingAction, supportalContext);

            // Then it is redirected to home
            expect(result).toEqual({type: 'REDIRECT', route: ROUTES.HOME});
        });

        it('should allow a copilot to navigate to non-onboarding routes', async () => {
            // Given a copilot accessing an account that has not completed onboarding
            await Onyx.merge(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: 'copilot@example.com'}});
            await waitForBatchedUpdates();

            // When the guard evaluates a regular navigation action
            const result = OnboardingGuard.evaluate(mockState, mockAction, authenticatedContext);

            // Then navigation is allowed, since copilots are never pushed through onboarding
            expect(result.type).toBe('ALLOW');
        });
    });

    describe('redirect to onboarding', () => {
        it('should not redirect into onboarding before this page load has received app data', async () => {
            // Given a returning session whose cached onboarding NVP still says incomplete, and whose ReconnectApp has not landed yet
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: true,
            });
            await Onyx.merge(ONYXKEYS.RAM_ONLY_HAS_FRESH_APP_DATA, false);
            await waitForBatchedUpdates();

            // When a navigation happens at startup, with IS_LOADING_APP already false from the previous session
            const result = OnboardingGuard.evaluate(mockState, mockAction, authenticatedContext);

            // Then it is allowed because the cached value may predate a completion made on another device
            expect(result.type).toBe('ALLOW');
        });

        it('should redirect when authenticated user needs onboarding and is not on onboarding', async () => {
            // Given a new user from a public email domain who has not completed the guided setup flow
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: true,
            });
            await waitForBatchedUpdates();

            // When the guard evaluates a navigation action while the user is on a non-onboarding screen
            const result = OnboardingGuard.evaluate(mockState, mockAction, authenticatedContext);

            // Then the user should be redirected to onboarding because new users must complete the setup flow before accessing the app
            expect(result.type).toBe('REDIRECT');
            if (result.type === 'REDIRECT') {
                expect(result.route).toContain('onboarding');
            }
        });

        it.each([
            ['allows', 'has not switched from OldDot before', false, 'ALLOW'],
            ['redirects', 'has switched from OldDot before', true, 'REDIRECT'],
        ])('%s a HybridApp user who %s once fresh app data arrived', async (expected, name, hasSwitchedBefore, resultType) => {
            // Given a HybridApp user who needs onboarding, after this session's fresh app data arrived
            mockIsHybridApp = true;
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            await Onyx.merge(ONYXKEYS.ACCOUNT, {isFromPublicDomain: true});
            await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {classicRedirect: {completedHybridAppOnboarding: hasSwitchedBefore}});
            await waitForBatchedUpdates();

            // When the guard evaluates a navigation action
            const result = OnboardingGuard.evaluate(mockState, mockAction, authenticatedContext);

            // Then the first switch from OldDot is let through, because HybridApp onboarding has to be marked done before NewDot onboarding starts
            expect(result.type).toBe(resultType);
        });

        it('should redirect to correct step for users with accessible policies', async () => {
            // Given a user from a private domain with accessible domain policies who has not completed onboarding
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: false,
                hasAccessibleDomainPolicies: true,
            });
            await waitForBatchedUpdates();

            // When the guard evaluates a navigation action while the user is on a non-onboarding screen
            const result = OnboardingGuard.evaluate(mockState, mockAction, authenticatedContext);

            // Then the user should be redirected to onboarding because their domain/policy context determines which onboarding step they should land on
            expect(result.type).toBe('REDIRECT');
            if (result.type === 'REDIRECT') {
                expect(result.route).toContain('onboarding');
            }
        });

        it('should not redirect on a reopened app until the first sync of this session finishes', async () => {
            // Given a reopened app whose cache says the user still needs onboarding, before OpenApp or ReconnectApp has returned
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: true,
            });
            await waitForBatchedUpdates();
            mockCanDecideOnboarding = false;

            // When the guard evaluates a navigation action with IS_LOADING_APP still cached as false
            const result = OnboardingGuard.evaluate(mockState, mockAction, authenticatedContext);

            // Then navigation is allowed, because the cache may be from before the user was invited to a workspace
            expect(result.type).toBe('ALLOW');
        });

        it('should skip onboarding for invited or group members even when they have not completed onboarding', async () => {
            // Given an invited user who has not completed the NewDot guided setup
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {
                choice: CONST.INTRO_CHOICES.SUBMIT,
            });
            await Onyx.merge(ONYXKEYS.HAS_NON_PERSONAL_POLICY, true);
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: true,
            });
            await waitForBatchedUpdates();

            // When the guard evaluates on a non-onboarding screen
            const result = OnboardingGuard.evaluate(mockState, mockAction, authenticatedContext);

            // Then allow navigation (skip onboarding) because the user is an invited workspace member
            expect(result.type).toBe('ALLOW');
        });
    });

    describe('infinite loop prevention (APP-7FR)', () => {
        it('should ALLOW when user is already on onboarding to prevent redirect loop', async () => {
            // Given a HybridApp user who needs onboarding (all shouldSkipOnboarding conditions are false)
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: true,
            });
            await waitForBatchedUpdates();

            // When the guard evaluates an in-flow action while the user is already on the OnboardingModalNavigator
            const result = OnboardingGuard.evaluate(stateWithOnboardingNavigator, navigateWithinOnboardingAction, authenticatedContext);

            // Then navigation should be ALLOWED because the user is already on onboarding;
            // redirecting again would produce a redundant state reset that causes an infinite loop
            expect(result.type).toBe('ALLOW');
        });

        it('should not REDIRECT again for an action that leaves onboarding, so no loop can form', async () => {
            // Given a user who needs onboarding and is already on the OnboardingModalNavigator
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: true,
            });
            await waitForBatchedUpdates();

            // When the action navigates out of the flow (a warm-start deep link reaches the root router this way)
            const result = OnboardingGuard.evaluate(stateWithOnboardingNavigator, mockAction, authenticatedContext);

            // Then the guard blocks rather than redirects. BLOCK leaves the state unchanged and issues no
            // follow-up action, so the guard is not re-entered and the APP-7FR loop still cannot form
            expect(result.type).not.toBe('REDIRECT');
            expect(result.type).toBe('BLOCK');
        });

        it('should prove the guard reaches a stable state (no infinite loop)', async () => {
            // Given a user who needs onboarding
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: true,
            });
            await waitForBatchedUpdates();

            // When the guard first evaluates on a non-onboarding state, it redirects
            const firstResult = OnboardingGuard.evaluate(mockState, mockAction, authenticatedContext);
            expect(firstResult.type).toBe('REDIRECT');

            // And then subsequent evaluations on the post-redirect state (OnboardingModalNavigator mounted)
            // reach a stable ALLOW state, breaking any potential loop
            const secondResult = OnboardingGuard.evaluate(stateWithOnboardingNavigator, navigateWithinOnboardingAction, authenticatedContext);
            expect(secondResult.type).toBe('ALLOW');

            const thirdResult = OnboardingGuard.evaluate(stateWithOnboardingNavigator, navigateWithinOnboardingAction, authenticatedContext);
            expect(thirdResult.type).toBe('ALLOW');
        });

        it('should still redirect when user is NOT on onboarding and needs it', async () => {
            // Given a user who needs onboarding and is on the HOME screen (not on onboarding)
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: true,
            });
            await waitForBatchedUpdates();

            // When the guard evaluates on a state without OnboardingModalNavigator
            const result = OnboardingGuard.evaluate(mockState, mockAction, authenticatedContext);

            // Then the guard should redirect because the user needs onboarding and isn't on it yet
            expect(result.type).toBe('REDIRECT');
            if (result.type === 'REDIRECT') {
                expect(result.route).toContain('onboarding');
            }
        });

        it('should still redirect when onboarding is in routes but not focused', async () => {
            // Given a user who needs onboarding, and a state where OnboardingModalNavigator
            // exists in routes but HOME is focused (index: 0)
            const stateWithOnboardingUnfocused: NavigationState = {
                key: 'root',
                index: 0,
                routeNames: [SCREENS.HOME, NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR],
                routes: [
                    {key: 'home', name: SCREENS.HOME},
                    {key: 'onboarding-modal', name: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR},
                ],
                stale: false,
                type: 'stack',
            };

            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: true,
            });
            await waitForBatchedUpdates();

            // When the guard evaluates while onboarding is NOT focused
            const result = OnboardingGuard.evaluate(stateWithOnboardingUnfocused, mockAction, authenticatedContext);

            // Then the guard should still redirect because the user isn't actively on onboarding
            expect(result.type).toBe('REDIRECT');
            if (result.type === 'REDIRECT') {
                expect(result.route).toContain('onboarding');
            }
        });

        it('should still BLOCK RESET to non-onboarding even when on onboarding', async () => {
            // Given a user on onboarding who has not completed it
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            await waitForBatchedUpdates();

            // Note: shouldPreventReset uses findFocusedRoute which checks the deepest focused route name.
            // In a state with onboarding screens at the root level (as used by shouldPreventReset tests),
            // the focused route IS an onboarding screen name.
            const onboardingRootState: NavigationState = {
                key: 'root',
                index: 0,
                routeNames: [SCREENS.ONBOARDING.PURPOSE],
                routes: [{key: 'purpose', name: SCREENS.ONBOARDING.PURPOSE}],
                stale: false,
                type: 'root',
            };

            const resetToHome: NavigationAction = {
                type: CONST.NAVIGATION_ACTIONS.RESET,
                payload: {
                    key: 'root',
                    index: 0,
                    routeNames: [SCREENS.HOME],
                    routes: [{key: 'home', name: SCREENS.HOME}],
                    stale: false,
                    type: 'root',
                },
            };

            const result = OnboardingGuard.evaluate(onboardingRootState, resetToHome, authenticatedContext);

            // Then the RESET should still be blocked by shouldPreventReset (runs before the new check)
            expect(result.type).toBe('BLOCK');
            if (result.type === 'BLOCK') {
                expect(result.reason).toBe('Cannot reset to non-onboarding screen while on onboarding');
            }
        });
    });

    describe('deep link opened while the onboarding modal is focused (#96863)', () => {
        beforeEach(async () => {
            // Given a user who needs onboarding, sitting on the OnboardingModalNavigator
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: true,
            });
            await waitForBatchedUpdates();
        });

        it('should BLOCK a NAVIGATE whose target is outside the onboarding flow', () => {
            // When a universal link opened on a warm app reaches the root router as NAVIGATE with a
            // root-level target of its own, which is the shape shouldPreventReset never sees
            const navigateToReportAction: NavigationAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.NAVIGATE,
                payload: {name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR},
            };

            const result = OnboardingGuard.evaluate(stateWithOnboardingNavigator, navigateToReportAction, authenticatedContext);

            // Then it is blocked, so the plain StackRouter never pops the onboarding modal off the stack
            expect(result.type).toBe('BLOCK');
            if (result.type === 'BLOCK') {
                expect(result.reason).toBe('Cannot navigate away from onboarding before it is completed');
            }
        });

        it('should BLOCK a PUSH whose target is outside the onboarding flow', () => {
            // When the same link arrives as a PUSH
            const pushToReportAction: NavigationAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.PUSH,
                payload: {name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR},
            };

            const result = OnboardingGuard.evaluate(stateWithOnboardingNavigator, pushToReportAction, authenticatedContext);

            // Then it is blocked for the same reason
            expect(result.type).toBe('BLOCK');
            if (result.type === 'BLOCK') {
                expect(result.reason).toBe('Cannot navigate away from onboarding before it is completed');
            }
        });

        it('should ALLOW a NAVIGATE that targets the onboarding navigator itself', () => {
            // When the user advances between onboarding steps
            const result = OnboardingGuard.evaluate(stateWithOnboardingNavigator, navigateWithinOnboardingAction, authenticatedContext);

            // Then the guard admits it, because narrowing the allowance must not break the flow it protects
            expect(result.type).toBe('ALLOW');
        });

        it('should ALLOW a PUSH that targets the onboarding navigator itself', () => {
            const pushWithinOnboardingAction: NavigationAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.PUSH,
                payload: {name: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR},
            };

            const result = OnboardingGuard.evaluate(stateWithOnboardingNavigator, pushWithinOnboardingAction, authenticatedContext);

            expect(result.type).toBe('ALLOW');
        });

        it('should ALLOW a NAVIGATE whose target is an onboarding screen rather than the navigator', () => {
            // When an in-flow Navigation.navigate() reaches the root router already narrowed to the step screen
            const navigateToStepAction: NavigationAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.NAVIGATE,
                payload: {name: SCREENS.ONBOARDING.PERSONAL_DETAILS},
            };

            const result = OnboardingGuard.evaluate(stateWithOnboardingNavigator, navigateToStepAction, authenticatedContext);

            // Then the guard admits it, because the step belongs to the flow it protects
            expect(result.type).toBe('ALLOW');
        });

        it('should ALLOW DISMISS_MODAL, which is how the completed flow exits', () => {
            const dismissModalAction: NavigationAction = {type: CONST.NAVIGATION.ACTION_TYPE.DISMISS_MODAL};

            const result = OnboardingGuard.evaluate(stateWithOnboardingNavigator, dismissModalAction, authenticatedContext);

            expect(result.type).toBe('ALLOW');
        });
    });

    describe('OldDot transition finishing while the onboarding modal is focused (#101768)', () => {
        beforeEach(async () => {
            // Given a user who needs onboarding, sitting on the OnboardingModalNavigator
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: true,
            });
            await waitForBatchedUpdates();
        });

        it('should BLOCK a POP_TO whose target is outside the onboarding flow', () => {
            // When LogOutPreviousUserPage calls goBack(ROUTES.HOME) and goUp turns it into POP_TO, which would
            // remove the OnboardingModalNavigator from the root stack
            const popToHomeAction: NavigationAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.POP_TO,
                payload: {name: SCREENS.HOME},
            };

            const result = OnboardingGuard.evaluate(stateWithOnboardingNavigator, popToHomeAction, authenticatedContext);

            expect(result.type).toBe('BLOCK');
            if (result.type === 'BLOCK') {
                expect(result.reason).toBe('Cannot navigate away from onboarding before it is completed');
            }
        });

        it('should BLOCK a REPLACE whose target is outside the onboarding flow', () => {
            // When goUp has to replace the focused route instead, because the target is more than one route down
            const replaceWithReportsAction: NavigationAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.REPLACE,
                payload: {name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR},
            };

            const result = OnboardingGuard.evaluate(stateWithOnboardingNavigator, replaceWithReportsAction, authenticatedContext);

            expect(result.type).toBe('BLOCK');
            if (result.type === 'BLOCK') {
                expect(result.reason).toBe('Cannot navigate away from onboarding before it is completed');
            }
        });

        it('should ALLOW a REPLACE that targets the onboarding navigator itself', () => {
            // When the user advances between onboarding steps with forceReplace
            const replaceWithinOnboardingAction: NavigationAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.REPLACE,
                payload: {name: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR},
            };

            const result = OnboardingGuard.evaluate(stateWithOnboardingNavigator, replaceWithinOnboardingAction, authenticatedContext);

            expect(result.type).toBe('ALLOW');
        });

        it('should ALLOW POP_TO and REPLACE away once onboarding is completed', async () => {
            // Given the completion flag has reached the guard's Onyx subscription
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
            });
            await waitForBatchedUpdates();

            const popToHomeAction: NavigationAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.POP_TO,
                payload: {name: SCREENS.HOME},
            };
            const replaceWithReportsAction: NavigationAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.REPLACE,
                payload: {name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR},
            };

            // Then neither exit is blocked, because shouldSkipOnboarding returns before the focused-modal check
            expect(OnboardingGuard.evaluate(stateWithOnboardingNavigator, popToHomeAction, authenticatedContext).type).toBe('ALLOW');
            expect(OnboardingGuard.evaluate(stateWithOnboardingNavigator, replaceWithReportsAction, authenticatedContext).type).toBe('ALLOW');
        });

        it('should ALLOW a NAVIGATE away once onboarding is completed', async () => {
            // Given the same state but a user who has finished onboarding
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
            });
            await waitForBatchedUpdates();

            const navigateToReportAction: NavigationAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.NAVIGATE,
                payload: {name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR},
            };

            const result = OnboardingGuard.evaluate(stateWithOnboardingNavigator, navigateToReportAction, authenticatedContext);

            // Then the block does not apply, because shouldSkipOnboarding returns before it
            expect(result.type).toBe('ALLOW');
        });
    });

    describe('required 2FA setup exception', () => {
        // Pre-verify required-2FA state: overlay is active and setup wizard is open.
        const required2FAAccount = {
            twoFactorAuthSetupInProgress: true,
            requiresTwoFactorAuth: false,
            needsTwoFactorAuthSetup: true,
        };

        const onboardingRootState: NavigationState = {
            key: 'root',
            index: 0,
            routeNames: [SCREENS.ONBOARDING.PURPOSE],
            routes: [{key: 'purpose', name: SCREENS.ONBOARDING.PURPOSE}],
            stale: false,
            type: 'root',
        };

        const twoFactorSetupState: NavigationState = {
            key: 'root',
            index: 0,
            routeNames: [SCREENS.TWO_FACTOR_AUTH.DYNAMIC_ROOT],
            routes: [{key: '2fa-root', name: SCREENS.TWO_FACTOR_AUTH.DYNAMIC_ROOT}],
            stale: false,
            type: 'root',
        };

        beforeEach(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, required2FAAccount);
            await waitForBatchedUpdates();
        });

        it('should ALLOW RESET to 2FA setup when required-2FA overlay is active', () => {
            const resetTo2FA: NavigationAction = {
                type: CONST.NAVIGATION_ACTIONS.RESET,
                payload: {
                    key: 'root',
                    index: 0,
                    routeNames: [SCREENS.TWO_FACTOR_AUTH.DYNAMIC_ROOT],
                    routes: [{key: '2fa-root', name: SCREENS.TWO_FACTOR_AUTH.DYNAMIC_ROOT}],
                    stale: false,
                    type: 'root',
                },
            };

            const result = OnboardingGuard.evaluate(onboardingRootState, resetTo2FA, authenticatedContext);

            expect(result.type).toBe('ALLOW');
        });

        it('should ALLOW navigation while user is on a 2FA setup screen', () => {
            const result = OnboardingGuard.evaluate(twoFactorSetupState, mockAction, authenticatedContext);

            expect(result.type).toBe('ALLOW');
        });

        it('should still REDIRECT unrelated navigation when required-2FA overlay is active', () => {
            const result = OnboardingGuard.evaluate(mockState, mockAction, authenticatedContext);

            expect(result.type).toBe('REDIRECT');
            if (result.type === 'REDIRECT') {
                expect(result.route).toContain('onboarding');
            }
        });
    });

    describe('supportal session', () => {
        it('should return ALLOW and skip onboarding during a supportal session', async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            await waitForBatchedUpdates();

            const result = OnboardingGuard.evaluate(mockState, mockAction, {...authenticatedContext, isSupportalSession: true});

            expect(result.type).toBe('ALLOW');
        });
    });

    describe('copilot session', () => {
        it('should return ALLOW and skip onboarding when acting as a copilot', async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            await Onyx.merge(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: 'copilot@expensify.com'}});
            await waitForBatchedUpdates();

            const result = OnboardingGuard.evaluate(mockState, mockAction, authenticatedContext);

            expect(result.type).toBe('ALLOW');
        });
    });

    describe('native share dropped by the onboarding redirect', () => {
        const stateWithShareFlow: NavigationState = {
            ...mockState,
            index: 1,
            routeNames: [SCREENS.HOME, NAVIGATORS.SHARE_MODAL_NAVIGATOR],
            routes: [
                {key: 'home', name: SCREENS.HOME},
                {key: 'share', name: NAVIGATORS.SHARE_MODAL_NAVIGATOR},
            ],
        };

        beforeEach(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            await waitForBatchedUpdates();
        });

        it('keeps the share when the redirect drops an open share flow', () => {
            // Given a user who needs onboarding while the share flow is open
            // When the guard redirects to onboarding
            const result = OnboardingGuard.evaluate(stateWithShareFlow, mockAction, authenticatedContext);

            // Then the share is kept for the onboarding exit
            expect(result.type).toBe('REDIRECT');
            expect(keepNativeShareForOnboardingExit).toHaveBeenCalledTimes(1);
        });

        it('keeps the share when the share push itself is redirected', () => {
            // Given a user who needs onboarding
            // When the action that opens the share flow is redirected to onboarding
            const openShareAction: NavigationAction = {type: CONST.NAVIGATION.ACTION_TYPE.NAVIGATE, payload: {name: NAVIGATORS.SHARE_MODAL_NAVIGATOR}};
            const result = OnboardingGuard.evaluate(mockState, openShareAction, authenticatedContext);

            // Then the share is kept for the onboarding exit
            expect(result.type).toBe('REDIRECT');
            expect(keepNativeShareForOnboardingExit).toHaveBeenCalledTimes(1);
        });

        it('does not keep anything when no share flow is involved', () => {
            // Given a user who needs onboarding and no share flow
            // When the guard redirects to onboarding
            const result = OnboardingGuard.evaluate(mockState, mockAction, authenticatedContext);

            // Then nothing is kept
            expect(result.type).toBe('REDIRECT');
            expect(keepNativeShareForOnboardingExit).not.toHaveBeenCalled();
        });

        it('does not keep the share when onboarding is not needed', async () => {
            // Given a user who has completed onboarding while the share flow is open
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
            await waitForBatchedUpdates();

            // When the guard evaluates a navigation
            const result = OnboardingGuard.evaluate(stateWithShareFlow, mockAction, authenticatedContext);

            // Then the share flow is left alone
            expect(result.type).toBe('ALLOW');
            expect(keepNativeShareForOnboardingExit).not.toHaveBeenCalled();
        });
    });
});
