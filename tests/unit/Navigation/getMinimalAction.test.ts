import getMinimalAction from '@libs/Navigation/helpers/linkTo/getMinimalAction';

import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import type {NavigationAction, ParamListBase, StackNavigationState} from '@react-navigation/native';

// The import chain (getMinimalAction -> hasDifferentSplitScope -> ROUTES -> Log)
// pulls in the native HybridApp module, which cannot load under jsdom: the
// node_modules copy is a real directory here, so jest/setup.ts mocking the
// local modules/ copy does not apply. Other unit tests mock the package the
// same way (e.g. CertiniaPrerequisitesStepTest).
jest.mock('@expensify/react-native-hybrid-app', () => ({__esModule: true, default: {isHybridApp: jest.fn(() => false)}}));

// Log.ts subclasses Logger from expensify-common, whose dist bundle requires
// the git-hosted 'simply-deferred' package, missing from this checkout's
// node_modules. Log is not under test here; stub only the base class.
jest.mock('expensify-common', () => ({
    Logger: class {
        constructor() {}
        add() {}
    },
}));

const POLICY_A = 'policy-a';
const POLICY_B = 'policy-b';

function buildNavigationState(key: string, index: number, routes: StackNavigationState<ParamListBase>['routes']): StackNavigationState<ParamListBase> {
    return {
        key,
        index,
        preloadedRoutes: [],
        routeNames: routes.map((route) => route.name),
        routes,
        stale: false,
        type: 'stack',
    };
}

function buildRootState(sidebarPolicyID: string) {
    const splitState = buildNavigationState('split-state', 1, [
        {key: 'sidebar-route', name: SCREENS.WORKSPACE.INITIAL, params: {policyID: sidebarPolicyID}},
        {key: 'central-route', name: SCREENS.WORKSPACE.PROFILE, params: {policyID: sidebarPolicyID}},
    ]);
    const workspaceState = buildNavigationState('workspace-state', 0, [
        {
            key: 'split-route',
            name: NAVIGATORS.WORKSPACE_SPLIT_NAVIGATOR,
            state: splitState,
        },
    ]);
    const tabState = buildNavigationState('tab-state', 0, [
        {
            key: 'workspace-route',
            name: NAVIGATORS.WORKSPACE_NAVIGATOR,
            state: workspaceState,
        },
    ]);

    return buildNavigationState('root-state', 0, [
        {
            key: 'tab-route',
            name: NAVIGATORS.TAB_NAVIGATOR,
            state: tabState,
        },
    ]);
}

function buildWorkspaceAction(policyID: string): NavigationAction {
    return {
        type: 'NAVIGATE',
        payload: {
            name: NAVIGATORS.TAB_NAVIGATOR,
            params: {
                screen: NAVIGATORS.WORKSPACE_NAVIGATOR,
                params: {
                    screen: NAVIGATORS.WORKSPACE_SPLIT_NAVIGATOR,
                    params: {
                        screen: SCREENS.WORKSPACE.MORE_FEATURES,
                        params: {policyID},
                    },
                },
            },
        },
    };
}

describe('getMinimalAction', () => {
    it('targets the existing split navigator when the workspace does not change', () => {
        const result = getMinimalAction(buildWorkspaceAction(POLICY_A), buildRootState(POLICY_A));

        expect(result.isFocusedRouteInDifferentScope).toBe(false);
        expect(result.action).toMatchObject({
            type: 'NAVIGATE',
            target: 'split-state',
            payload: {name: SCREENS.WORKSPACE.MORE_FEATURES, params: {policyID: POLICY_A}},
        });
    });

    it('stops at the focused split and reports its scope when the workspace changes', () => {
        const result = getMinimalAction(buildWorkspaceAction(POLICY_A), buildRootState(POLICY_B));

        expect(result.isFocusedRouteInDifferentScope).toBe(true);
        // The action type is left alone; the callers decide what to do with the reported boundary.
        expect(result.action).toMatchObject({
            type: 'NAVIGATE',
            target: 'workspace-state',
            payload: {
                name: NAVIGATORS.WORKSPACE_SPLIT_NAVIGATOR,
                params: {
                    screen: SCREENS.WORKSPACE.MORE_FEATURES,
                    params: {policyID: POLICY_A},
                },
            },
        });
    });

    it('preserves an explicit replace action when the workspace changes', () => {
        const action: NavigationAction = {...buildWorkspaceAction(POLICY_A), type: 'REPLACE'};
        const result = getMinimalAction(action, buildRootState(POLICY_B));

        // The boundary is reported for every action type, and `linkTo` leaves a replace alone.
        expect(result.isFocusedRouteInDifferentScope).toBe(true);
        expect(result.action).toMatchObject({
            type: 'REPLACE',
            target: 'workspace-state',
            payload: {
                name: NAVIGATORS.WORKSPACE_SPLIT_NAVIGATOR,
                params: {
                    screen: SCREENS.WORKSPACE.MORE_FEATURES,
                    params: {policyID: POLICY_A},
                },
            },
        });
    });
});

// The flag below does not exist on main yet, so it is read through a cast: on the
// unpatched code it is `undefined`, on the patched code it is a boolean. The
// `?? false` in the negative assertions keeps them version-agnostic, so exactly
// one test (the headline one) distinguishes patched from unpatched.
function missingStateFlag(result: unknown): boolean | undefined {
    return (result as {isFocusedNavigatorStateMissing?: boolean}).isFocusedNavigatorStateMissing;
}

const VERIFY_SCREEN = SCREENS.SETTINGS.WALLET.TRAVEL_CVV_VERIFY_ACCOUNT;
const CVV_SCREEN = SCREENS.SETTINGS.WALLET.TRAVEL_CVV;

function buildTravelCVVAction(): NavigationAction {
    return {
        type: 'NAVIGATE',
        payload: {
            name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR,
            params: {
                screen: SCREENS.RIGHT_MODAL.SETTINGS,
                params: {
                    screen: VERIFY_SCREEN,
                },
            },
        },
    };
}

function buildTravelCVVRootState(rhpHasState: boolean) {
    const settingsState = buildNavigationState('settings-state', 0, [{key: 'cvv-route', name: CVV_SCREEN}]);
    const tabState = buildNavigationState('tab-state', 0, [{key: 'home-route', name: SCREENS.HOME}]);
    const rhpRoute: StackNavigationState<ParamListBase>['routes'][number] = rhpHasState
        ? {
              key: 'rhp-route',
              name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR,
              state: buildNavigationState('rhp-state', 0, [{key: 'settings-route', name: SCREENS.RIGHT_MODAL.SETTINGS, state: settingsState}]),
          }
        : {key: 'rhp-route', name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR};
    return buildNavigationState('root-state', 1, [{key: 'tab-route', name: NAVIGATORS.TAB_NAVIGATOR, state: tabState}, rhpRoute]);
}

describe('getMinimalAction — unhydrated navigator (Travel CVV, #106793)', () => {
    it('reports the missing state of a just-opened RHP instead of dispatching at the root', () => {
        const result = getMinimalAction(buildTravelCVVAction(), buildTravelCVVRootState(false));

        expect(missingStateFlag(result)).toBe(true);
        expect(result.isFocusedRouteInDifferentScope).toBe(false);
        // Nothing was rewritten: the action is still addressed at the root, so linkTo
        // must defer it instead of dispatching a second RHP.
        expect(result.action).toMatchObject({
            type: 'NAVIGATE',
            payload: {name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR},
        });
        expect(result.targetState.key).toBe('root-state');
    });

    it('descends into the RHP once its state is attached', () => {
        const result = getMinimalAction(buildTravelCVVAction(), buildTravelCVVRootState(true));

        expect(missingStateFlag(result) ?? false).toBe(false);
        expect(result.isFocusedRouteInDifferentScope).toBe(false);
        // The same action now reaches the Settings stack inside the RHP, so it pushes
        // verify on top of the Travel CVV screen that is already there.
        expect(result.action).toMatchObject({
            type: 'NAVIGATE',
            target: 'settings-state',
            payload: {name: VERIFY_SCREEN},
        });
        expect(result.targetState.key).toBe('settings-state');
    });

    it('does not report a missing state for a leaf screen without a nested screen', () => {
        const action: NavigationAction = {
            type: 'NAVIGATE',
            payload: {name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR, params: {}},
        };
        const result = getMinimalAction(action, buildTravelCVVRootState(false));

        expect(missingStateFlag(result) ?? false).toBe(false);
        expect(result.action).toMatchObject({payload: {name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR}});
    });

    it('does not report a missing state when the focused route name does not match', () => {
        const action: NavigationAction = {
            type: 'NAVIGATE',
            payload: {name: NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR, params: {screen: 'Something'}},
        };
        const result = getMinimalAction(action, buildTravelCVVRootState(false));

        expect(missingStateFlag(result) ?? false).toBe(false);
    });
});
