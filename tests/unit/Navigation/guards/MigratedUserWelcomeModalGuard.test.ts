import MigratedUserWelcomeModalGuard, {onSessionOrLoadingAppChanged, resetDismissedProductTrainingState, resetSessionFlag} from '@libs/Navigation/guards/MigratedUserWelcomeModalGuard';
import type {GuardContext} from '@libs/Navigation/guards/types';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';

import clearOnyxAndSeedFullReconnect from '@userActions/clearOnyxAndSeedFullReconnect';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type {NavigationAction, NavigationState} from '@react-navigation/native';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../../utils/waitForBatchedUpdates';

const migratedUserWelcomeRoute = createDynamicRoute(DYNAMIC_ROUTES.MIGRATED_USER_WELCOME.path, ROUTES.HOME);

const mockNavigate = jest.fn();
let mockActiveRoute: Route = ROUTES.HOME;
type ScreensModule = {
    default: typeof SCREENS;
};
jest.mock('@libs/Navigation/Navigation', () => {
    const screens = jest.requireActual<ScreensModule>('@src/SCREENS').default;
    const setupScreens = new Set<string>([
        screens.TWO_FACTOR_AUTH.DYNAMIC_ROOT,
        screens.TWO_FACTOR_AUTH.DYNAMIC_VERIFY,
        screens.TWO_FACTOR_AUTH.DYNAMIC_VERIFY_ACCOUNT,
        screens.TWO_FACTOR_AUTH.DYNAMIC_SUCCESS,
        screens.TWO_FACTOR_AUTH.SUCCESS,
        screens.TWO_FACTOR_AUTH.DISABLED,
        screens.TWO_FACTOR_AUTH.DISABLE,
        screens.TWO_FACTOR_AUTH.REPLACE_VERIFY_OLD,
        screens.TWO_FACTOR_AUTH.REPLACE_VERIFY_NEW,
        screens.RIGHT_MODAL.TWO_FACTOR_AUTH,
    ]);

    function getDeepestFocusedScreen(route: {name?: string; params?: {screen?: string; params?: {screen?: string}}} | undefined): {name: string} | undefined {
        if (!route) {
            return undefined;
        }
        if (route.params?.screen) {
            return getDeepestFocusedScreen({name: route.params.screen, params: route.params.params});
        }
        if (route.name) {
            return {name: route.name};
        }
        return undefined;
    }

    return {
        navigate: (...args: unknown[]) => {
            mockNavigate(...args);
        },
        getActiveRoute: () => mockActiveRoute,
        getDeepestFocusedScreen,
        isTwoFactorSetupScreen: (screen: string | undefined) => (screen ? setupScreens.has(screen) : false),
    };
});

describe('MigratedUserWelcomeModalGuard', () => {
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

    const defaultContext: GuardContext = {
        isAuthenticated: true,
        isLoading: false,
        currentUrl: '',
        isSupportalSession: false,
        isDelegateSession: false,
    };

    beforeEach(async () => {
        // Reset module-level session/loading state first so stale values from
        // previous tests don't trigger navigation during Onyx.clear() callbacks
        onSessionOrLoadingAppChanged(undefined, true);
        resetSessionFlag();
        mockNavigate.mockClear();
        mockActiveRoute = ROUTES.HOME;
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('should allow when app is loading', () => {
        const result = MigratedUserWelcomeModalGuard.evaluate(mockState, mockAction, {...defaultContext, isLoading: true});
        expect(result.type).toBe('ALLOW');
    });

    it('should allow when user has not been added to nudge migration', async () => {
        await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
            nudgeMigration: null,
        });
        await waitForBatchedUpdates();

        const result = MigratedUserWelcomeModalGuard.evaluate(mockState, mockAction, defaultContext);
        expect(result.type).toBe('ALLOW');
    });

    it('should allow when nudge migration is set but NVP_DISMISSED_PRODUCT_TRAINING has not loaded yet (race condition)', async () => {
        // Simulate the race condition: NVP_TRY_NEW_DOT has arrived but
        // NVP_DISMISSED_PRODUCT_TRAINING has not yet been delivered by Onyx.
        // This happens on large accounts (e.g. copilot sessions) where OpenApp takes
        // 20-30 seconds and the user navigates before the full Onyx payload is processed.
        await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
            nudgeMigration: {
                timestamp: new Date().toISOString(),
                cohort: 'test',
            },
        });

        // Merge a placeholder so Onyx.clear() in the next beforeEach sees a real value
        // change and re-fires the NVP_DISMISSED_PRODUCT_TRAINING callback (Onyx skips
        // the callback when the value was already undefined on both sides of clear()).
        await Onyx.merge(ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING, {});
        await waitForBatchedUpdates();

        // Reset module-level state to replicate the window where NVP_DISMISSED_PRODUCT_TRAINING
        // has not yet been delivered — i.e. isDismissedProductTrainingLoaded is still false.
        // This is the exact moment the race condition strikes.
        resetDismissedProductTrainingState();

        // evaluate must return ALLOW while the dismissal NVP is still in-flight,
        // regardless of whether the user previously dismissed the modal. Without the
        // isDismissedProductTrainingLoaded guard this would incorrectly return REDIRECT.
        const result = MigratedUserWelcomeModalGuard.evaluate(mockState, mockAction, defaultContext);
        expect(result.type).toBe('ALLOW');
    });

    it('should redirect when user has been added to nudge migration and modal not dismissed', async () => {
        await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
            nudgeMigration: {
                timestamp: new Date().toISOString(),
                cohort: 'test',
            },
        });
        await waitForBatchedUpdates();

        const result = MigratedUserWelcomeModalGuard.evaluate(mockState, mockAction, defaultContext);
        expect(result.type).toBe('REDIRECT');
        if (result.type === 'REDIRECT') {
            expect(result.route).toBe(migratedUserWelcomeRoute);
        }
    });

    it('should allow during a supportal session even when eligible for the migrated user welcome modal', async () => {
        await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
            nudgeMigration: {
                timestamp: new Date().toISOString(),
                cohort: 'test',
            },
        });
        await waitForBatchedUpdates();

        const result = MigratedUserWelcomeModalGuard.evaluate(mockState, mockAction, {...defaultContext, isSupportalSession: true});
        expect(result.type).toBe('ALLOW');
    });

    it('should allow during a copilot session even when eligible for the migrated user welcome modal', async () => {
        // Given the delegator account is in the nudge migration and has not dismissed the modal
        await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
            nudgeMigration: {
                timestamp: new Date().toISOString(),
                cohort: 'test',
            },
        });
        await waitForBatchedUpdates();

        // When a navigation is evaluated during a copilot session
        const result = MigratedUserWelcomeModalGuard.evaluate(mockState, mockAction, {...defaultContext, isDelegateSession: true});

        // Then the guard allows it, because the modal belongs to the delegator and a copilot must not see or dismiss it
        expect(result.type).toBe('ALLOW');
    });

    it('should allow when modal has been dismissed', async () => {
        await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
            nudgeMigration: {
                timestamp: new Date().toISOString(),
                cohort: 'test',
            },
        });
        await Onyx.merge(ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING, {
            migratedUserWelcomeModal: {
                timestamp: new Date().toISOString(),
                dismissedMethod: 'click',
            },
        });
        await waitForBatchedUpdates();

        const result = MigratedUserWelcomeModalGuard.evaluate(mockState, mockAction, defaultContext);
        expect(result.type).toBe('ALLOW');
    });

    it('should not redirect multiple times in the same session', async () => {
        await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
            nudgeMigration: {
                timestamp: new Date().toISOString(),
                cohort: 'test',
            },
        });
        await waitForBatchedUpdates();

        const firstResult = MigratedUserWelcomeModalGuard.evaluate(mockState, mockAction, defaultContext);
        expect(firstResult.type).toBe('REDIRECT');

        const secondResult = MigratedUserWelcomeModalGuard.evaluate(mockState, mockAction, defaultContext);
        expect(secondResult.type).toBe('ALLOW');
    });

    it('should allow when already on the migrated user welcome modal screen', async () => {
        await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
            nudgeMigration: {
                timestamp: new Date().toISOString(),
                cohort: 'test',
            },
        });
        await waitForBatchedUpdates();

        const modalState: NavigationState = {
            key: 'root',
            index: 0,
            routeNames: [SCREENS.MIGRATED_USER_WELCOME_MODAL.DYNAMIC_ROOT],
            routes: [
                {
                    key: 'migratedUserModal',
                    name: SCREENS.MIGRATED_USER_WELCOME_MODAL.DYNAMIC_ROOT,
                },
            ],
            stale: false,
            type: 'root',
        };

        const result = MigratedUserWelcomeModalGuard.evaluate(modalState, mockAction, defaultContext);
        expect(result.type).toBe('ALLOW');
    });

    it('should allow when RESET action targets the migrated user welcome modal screen', async () => {
        await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
            nudgeMigration: {
                timestamp: new Date().toISOString(),
                cohort: 'test',
            },
        });
        await waitForBatchedUpdates();

        const resetAction: NavigationAction = {
            type: 'RESET',
            payload: {
                key: 'root',
                index: 0,
                routeNames: [SCREENS.MIGRATED_USER_WELCOME_MODAL.DYNAMIC_ROOT],
                routes: [
                    {
                        key: 'migratedUserModal',
                        name: SCREENS.MIGRATED_USER_WELCOME_MODAL.DYNAMIC_ROOT,
                    },
                ],
                stale: false,
                type: 'root',
            },
        };

        const result = MigratedUserWelcomeModalGuard.evaluate(mockState, resetAction, defaultContext);
        expect(result.type).toBe('ALLOW');
    });

    it('should reset session flag when modal is dismissed via Onyx', async () => {
        await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
            nudgeMigration: {
                timestamp: new Date().toISOString(),
                cohort: 'test',
            },
        });
        await waitForBatchedUpdates();

        // Trigger redirect to set session flag
        const firstResult = MigratedUserWelcomeModalGuard.evaluate(mockState, mockAction, defaultContext);
        expect(firstResult.type).toBe('REDIRECT');

        // Second call should ALLOW due to session flag
        const secondResult = MigratedUserWelcomeModalGuard.evaluate(mockState, mockAction, defaultContext);
        expect(secondResult.type).toBe('ALLOW');

        // Dismiss the modal via Onyx — this resets the session flag
        await Onyx.merge(ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING, {
            migratedUserWelcomeModal: {
                timestamp: new Date().toISOString(),
                dismissedMethod: 'click',
            },
        });
        await waitForBatchedUpdates();

        // Now it should ALLOW because modal is dismissed (not redirect again)
        const thirdResult = MigratedUserWelcomeModalGuard.evaluate(mockState, mockAction, defaultContext);
        expect(thirdResult.type).toBe('ALLOW');
    });

    describe('shouldBlockWhileModalActive', () => {
        const stateWithModalOnTop: NavigationState = {
            key: 'root',
            index: 1,
            routeNames: [SCREENS.HOME, NAVIGATORS.MIGRATED_USER_MODAL_NAVIGATOR],
            routes: [
                {key: 'home', name: SCREENS.HOME},
                {
                    key: 'migratedUserModal',
                    name: NAVIGATORS.MIGRATED_USER_MODAL_NAVIGATOR,
                },
            ],
            stale: false,
            type: 'stack',
        };

        const tabSwitchAction: NavigationAction = {
            type: CONST.NAVIGATION.ACTION_TYPE.PUSH,
            payload: {name: NAVIGATORS.SETTINGS_SPLIT_NAVIGATOR},
        };

        const dismissModalAction: NavigationAction = {
            type: CONST.NAVIGATION.ACTION_TYPE.DISMISS_MODAL,
        };

        const goBackAction: NavigationAction = {
            type: CONST.NAVIGATION.ACTION_TYPE.GO_BACK,
        };

        it('should block tab switches when the migrated user modal is on top', async () => {
            await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
                nudgeMigration: {
                    timestamp: new Date().toISOString(),
                    cohort: 'test',
                },
            });
            await waitForBatchedUpdates();

            // Trigger redirect first to set hasRedirectedToMigratedUserModal
            MigratedUserWelcomeModalGuard.evaluate(mockState, mockAction, defaultContext);

            const result = MigratedUserWelcomeModalGuard.evaluate(stateWithModalOnTop, tabSwitchAction, defaultContext);
            expect(result.type).toBe('BLOCK');
        });

        it('should allow DISMISS_MODAL when the migrated user modal is on top', async () => {
            await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
                nudgeMigration: {
                    timestamp: new Date().toISOString(),
                    cohort: 'test',
                },
            });
            await waitForBatchedUpdates();

            // Trigger redirect first
            MigratedUserWelcomeModalGuard.evaluate(mockState, mockAction, defaultContext);

            const result = MigratedUserWelcomeModalGuard.evaluate(stateWithModalOnTop, dismissModalAction, defaultContext);
            expect(result.type).not.toBe('BLOCK');
        });

        it('should allow GO_BACK when the migrated user modal is on top', async () => {
            await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
                nudgeMigration: {
                    timestamp: new Date().toISOString(),
                    cohort: 'test',
                },
            });
            await waitForBatchedUpdates();

            // Trigger redirect first
            MigratedUserWelcomeModalGuard.evaluate(mockState, mockAction, defaultContext);

            const result = MigratedUserWelcomeModalGuard.evaluate(stateWithModalOnTop, goBackAction, defaultContext);
            expect(result.type).not.toBe('BLOCK');
        });

        it('should not block when the modal has been dismissed', async () => {
            await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
                nudgeMigration: {
                    timestamp: new Date().toISOString(),
                    cohort: 'test',
                },
            });
            await waitForBatchedUpdates();

            // Trigger redirect first
            MigratedUserWelcomeModalGuard.evaluate(mockState, mockAction, defaultContext);

            // Dismiss the modal
            await Onyx.merge(ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING, {
                migratedUserWelcomeModal: {
                    timestamp: new Date().toISOString(),
                    dismissedMethod: 'click',
                },
            });
            await waitForBatchedUpdates();

            const result = MigratedUserWelcomeModalGuard.evaluate(stateWithModalOnTop, tabSwitchAction, defaultContext);
            expect(result.type).not.toBe('BLOCK');
        });

        it('should not block when the modal navigator is NOT the last route', async () => {
            await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
                nudgeMigration: {
                    timestamp: new Date().toISOString(),
                    cohort: 'test',
                },
            });
            await waitForBatchedUpdates();

            // Trigger redirect first
            MigratedUserWelcomeModalGuard.evaluate(mockState, mockAction, defaultContext);

            // Modal is below other routes (not on top)
            const stateWithModalBelowHome: NavigationState = {
                key: 'root',
                index: 1,
                routeNames: [NAVIGATORS.MIGRATED_USER_MODAL_NAVIGATOR, SCREENS.HOME],
                routes: [
                    {
                        key: 'migratedUserModal',
                        name: NAVIGATORS.MIGRATED_USER_MODAL_NAVIGATOR,
                    },
                    {key: 'home', name: SCREENS.HOME},
                ],
                stale: false,
                type: 'stack',
            };

            const result = MigratedUserWelcomeModalGuard.evaluate(stateWithModalBelowHome, tabSwitchAction, defaultContext);
            expect(result.type).not.toBe('BLOCK');
        });

        const twoFactorSetupAction: NavigationAction = {
            type: CONST.NAVIGATION.ACTION_TYPE.NAVIGATE,
            payload: {
                name: SCREENS.RIGHT_MODAL.TWO_FACTOR_AUTH,
                params: {
                    screen: SCREENS.TWO_FACTOR_AUTH.DYNAMIC_ROOT,
                },
            },
        };

        const required2FAAccount = {
            needsTwoFactorAuthSetup: true,
            requiresTwoFactorAuth: false,
            twoFactorAuthSetupInProgress: false,
        };

        async function redirectToWelcomeModal() {
            await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
                nudgeMigration: {
                    timestamp: new Date().toISOString(),
                    cohort: 'test',
                },
            });
            await waitForBatchedUpdates();
            MigratedUserWelcomeModalGuard.evaluate(mockState, mockAction, defaultContext);
        }

        it('should allow required 2FA setup navigation when the migrated user modal is on top', async () => {
            await redirectToWelcomeModal();
            await Onyx.merge(ONYXKEYS.ACCOUNT, required2FAAccount);
            await waitForBatchedUpdates();

            const result = MigratedUserWelcomeModalGuard.evaluate(stateWithModalOnTop, twoFactorSetupAction, defaultContext);
            expect(result.type).not.toBe('BLOCK');
        });

        it('should still block 2FA setup navigation when required 2FA is not active', async () => {
            await redirectToWelcomeModal();

            const result = MigratedUserWelcomeModalGuard.evaluate(stateWithModalOnTop, twoFactorSetupAction, defaultContext);
            expect(result.type).toBe('BLOCK');
        });

        it('should still block tab switches when required 2FA is active', async () => {
            await redirectToWelcomeModal();
            await Onyx.merge(ONYXKEYS.ACCOUNT, required2FAAccount);
            await waitForBatchedUpdates();

            const result = MigratedUserWelcomeModalGuard.evaluate(stateWithModalOnTop, tabSwitchAction, defaultContext);
            expect(result.type).toBe('BLOCK');
        });

        it('should still block navigation when required 2FA is active but the payload is not an object', async () => {
            await redirectToWelcomeModal();
            await Onyx.merge(ONYXKEYS.ACCOUNT, required2FAAccount);
            await waitForBatchedUpdates();

            const nonObjectPayloadAction: NavigationAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.NAVIGATE,
            };

            const result = MigratedUserWelcomeModalGuard.evaluate(stateWithModalOnTop, nonObjectPayloadAction, defaultContext);
            expect(result.type).toBe('BLOCK');
        });
    });

    describe('onSessionOrLoadingAppChanged (proactive navigation)', () => {
        it('should navigate when all conditions are met (session, not loading, nudge migration, training loaded, not dismissed)', async () => {
            // Set up nudge migration (session is not set yet, so no navigation here)
            await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
                nudgeMigration: {
                    timestamp: new Date().toISOString(),
                    cohort: 'test',
                },
            });
            await waitForBatchedUpdates();
            mockNavigate.mockClear();

            // Now signal that session is ready and app is done loading
            onSessionOrLoadingAppChanged({authToken: 'test-token', accountID: 123}, false);
            await waitForBatchedUpdates();

            expect(mockNavigate).toHaveBeenCalledWith(migratedUserWelcomeRoute);
        });

        it('should use a valid base when the active route cannot host the modal', async () => {
            mockActiveRoute = ROUTES.SETTINGS_TROUBLESHOOT;
            await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
                nudgeMigration: {
                    timestamp: new Date().toISOString(),
                    cohort: 'test',
                },
            });
            await waitForBatchedUpdates();
            mockNavigate.mockClear();

            onSessionOrLoadingAppChanged({authToken: 'test-token', accountID: 123}, false);
            await waitForBatchedUpdates();

            expect(mockNavigate).toHaveBeenCalledWith(migratedUserWelcomeRoute);
        });

        it('should not navigate while cleared Onyx data is reloading', async () => {
            // Given an eligible migrated user who dismissed the welcome modal before the app finished loading.
            const session = {authToken: 'test-token', accountID: 123};
            mockActiveRoute = ROUTES.SETTINGS_TROUBLESHOOT;
            await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
                nudgeMigration: {
                    timestamp: new Date().toISOString(),
                    cohort: 'test',
                },
            });
            await Onyx.merge(ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING, {
                migratedUserWelcomeModal: {
                    timestamp: new Date().toISOString(),
                    dismissedMethod: 'click',
                },
            });
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
            await waitForBatchedUpdates();
            onSessionOrLoadingAppChanged(session, false);
            mockNavigate.mockClear();

            const loadingAppConnection = Onyx.connect({
                key: ONYXKEYS.IS_LOADING_APP,
                callback: (isLoadingApp) => onSessionOrLoadingAppChanged(session, isLoadingApp ?? true),
            });

            // When a full reconnect starts and clears the dismissed state. Preserve migration eligibility
            // so this test isolates whether the helper raises the loading gate before the clear callbacks.
            try {
                await clearOnyxAndSeedFullReconnect([ONYXKEYS.IS_LOADING_APP, ONYXKEYS.NVP_TRY_NEW_DOT]);
                await waitForBatchedUpdates();
            } finally {
                loadingAppConnection.unsubscribe();
            }

            // Then the guard must not navigate using the transient post-clear state.
            expect(mockNavigate).not.toHaveBeenCalled();
        });

        it('should not navigate when app is still loading', async () => {
            await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
                nudgeMigration: {
                    timestamp: new Date().toISOString(),
                    cohort: 'test',
                },
            });
            await waitForBatchedUpdates();
            mockNavigate.mockClear();

            onSessionOrLoadingAppChanged({authToken: 'test-token', accountID: 123}, true);
            await waitForBatchedUpdates();

            expect(mockNavigate).not.toHaveBeenCalled();
        });

        it('should not navigate during a copilot session', async () => {
            // Given the delegator account is in the nudge migration and has not dismissed the modal
            await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
                nudgeMigration: {
                    timestamp: new Date().toISOString(),
                    cohort: 'test',
                },
            });
            await waitForBatchedUpdates();
            mockNavigate.mockClear();

            // When the app finishes loading in a copilot session
            onSessionOrLoadingAppChanged({authToken: 'test-token', accountID: 123, authTokenType: CONST.AUTH_TOKEN_TYPES.DELEGATE}, false);

            // Then the modal is not opened, because it belongs to the delegator and a copilot must not see or dismiss it
            expect(mockNavigate).not.toHaveBeenCalled();
        });

        it('should not navigate when there is no session', async () => {
            await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
                nudgeMigration: {
                    timestamp: new Date().toISOString(),
                    cohort: 'test',
                },
            });
            await waitForBatchedUpdates();
            mockNavigate.mockClear();

            onSessionOrLoadingAppChanged(undefined, false);
            await waitForBatchedUpdates();

            expect(mockNavigate).not.toHaveBeenCalled();
        });

        it('should not navigate when user has not been added to nudge migration', async () => {
            await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
                nudgeMigration: null,
            });
            await waitForBatchedUpdates();
            mockNavigate.mockClear();

            onSessionOrLoadingAppChanged({authToken: 'test-token', accountID: 123}, false);
            await waitForBatchedUpdates();

            expect(mockNavigate).not.toHaveBeenCalled();
        });

        it('should not navigate when modal was already dismissed', async () => {
            await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
                nudgeMigration: {
                    timestamp: new Date().toISOString(),
                    cohort: 'test',
                },
            });
            await Onyx.merge(ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING, {
                migratedUserWelcomeModal: {
                    timestamp: new Date().toISOString(),
                    dismissedMethod: 'click',
                },
            });
            await waitForBatchedUpdates();
            mockNavigate.mockClear();

            onSessionOrLoadingAppChanged({authToken: 'test-token', accountID: 123}, false);
            await waitForBatchedUpdates();

            expect(mockNavigate).not.toHaveBeenCalled();
        });

        it('should only navigate once even if called multiple times', async () => {
            await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
                nudgeMigration: {
                    timestamp: new Date().toISOString(),
                    cohort: 'test',
                },
            });
            await waitForBatchedUpdates();
            mockNavigate.mockClear();

            onSessionOrLoadingAppChanged({authToken: 'test-token', accountID: 123}, false);
            onSessionOrLoadingAppChanged({authToken: 'test-token', accountID: 123}, false);
            await waitForBatchedUpdates();

            expect(mockNavigate).toHaveBeenCalledTimes(1);
        });

        it('should navigate via Onyx NVP_DISMISSED_PRODUCT_TRAINING callback when session is already set', async () => {
            // Set session first
            onSessionOrLoadingAppChanged({authToken: 'test-token', accountID: 123}, false);
            await waitForBatchedUpdates();
            mockNavigate.mockClear();

            // Set up nudge migration and dismissed product training (modal not dismissed)
            await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {
                nudgeMigration: {
                    timestamp: new Date().toISOString(),
                    cohort: 'test',
                },
            });
            await waitForBatchedUpdates();

            // The NVP_TRY_NEW_DOT callback triggers navigateToMigratedUserWelcomeModalIfReady
            // which should navigate because all conditions are met
            expect(mockNavigate).toHaveBeenCalledWith(migratedUserWelcomeRoute);
        });
    });
});
