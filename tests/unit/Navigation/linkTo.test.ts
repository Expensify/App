import linkTo from '@libs/Navigation/helpers/linkTo';

import type {RootNavigatorParamList} from '@navigation/types';

import NAVIGATORS from '@src/NAVIGATORS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type {NavigationContainerRef, NavigationState, ParamListBase, StackNavigationState} from '@react-navigation/native';

// Same environment notes as getMinimalAction.test.ts: the import chain pulls in
// ROUTES -> Log -> the native HybridApp module and expensify-common (whose dist
// bundle needs the git-hosted 'simply-deferred', missing from this checkout).
jest.mock('@expensify/react-native-hybrid-app', () => ({__esModule: true, default: {isHybridApp: jest.fn(() => false)}}));
jest.mock('expensify-common', () => ({
    Logger: class {
        constructor() {}
        add() {}
        info() {}
        warn() {}
        alert() {}
        hmmm() {}
    },
}));

// Run the deferred retry synchronously, but capture it so the test can assert
// that nothing was dispatched before the callback runs.
const mockQueuedCallbacks: Array<() => void> = [];
jest.mock('@libs/Navigation/helpers/setNavigationActionToMicrotaskQueue', () => ({
    __esModule: true,
    default: jest.fn((callback: () => void) => {
        mockQueuedCallbacks.push(callback);
    }),
}));

const VERIFY_SCREEN = SCREENS.SETTINGS.WALLET.TRAVEL_CVV_VERIFY_ACCOUNT;
const CVV_SCREEN = SCREENS.SETTINGS.WALLET.TRAVEL_CVV;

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

function buildNavigationRef(states: NavigationState[]) {
    const dispatch = jest.fn();
    let callCount = 0;
    const ref = {
        getRootState: () => states[Math.min(callCount, states.length - 1)] ?? states[0],
        dispatch,
        resetRoot: jest.fn(),
        // linkTo reads getRootState once for currentState and once for the
        // minimal action; the retry callback reads it once more.
        __advance: () => {
            callCount += 1;
        },
    };
    const countingGetRootState = () => {
        const state = ref.getRootState();
        ref.__advance();
        return state;
    };
    return {ref: {...ref, getRootState: countingGetRootState} as unknown as NavigationContainerRef<RootNavigatorParamList>, dispatch};
}

describe('linkTo — deferred retry on unhydrated navigator (Travel CVV, #106793)', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockQueuedCallbacks.length = 0;
    });

    it('defers dispatch while the RHP has no state, then retries once it attaches', () => {
        const unhydrated = buildTravelCVVRootState(false);
        const hydrated = buildTravelCVVRootState(true);
        // Calls 1-2 (currentState + minimal action) see the unhydrated RHP;
        // the retry callback sees the hydrated one.
        const {ref, dispatch} = buildNavigationRef([unhydrated, unhydrated, hydrated]);

        linkTo(ref, ROUTES.SETTINGS_WALLET_TRAVEL_CVV_VERIFY_ACCOUNT);

        expect(dispatch).not.toHaveBeenCalled();
        expect(mockQueuedCallbacks).toHaveLength(1);

        mockQueuedCallbacks[0]?.();

        expect(dispatch).toHaveBeenCalledTimes(1);
        expect(dispatch.mock.calls[0]?.[0]).toMatchObject({
            target: 'settings-state',
            payload: {name: VERIFY_SCREEN},
        });
    });

    it('dispatches immediately when the RHP state is already attached', () => {
        const hydrated = buildTravelCVVRootState(true);
        const {ref, dispatch} = buildNavigationRef([hydrated]);

        linkTo(ref, ROUTES.SETTINGS_WALLET_TRAVEL_CVV_VERIFY_ACCOUNT);

        expect(mockQueuedCallbacks).toHaveLength(0);
        expect(dispatch).toHaveBeenCalledTimes(1);
        expect(dispatch.mock.calls[0]?.[0]).toMatchObject({
            target: 'settings-state',
            payload: {name: VERIFY_SCREEN},
        });
    });

    it('dispatches exactly as today when the state is still missing on the retry', () => {
        const unhydrated = buildTravelCVVRootState(false);
        const {ref, dispatch} = buildNavigationRef([unhydrated]);

        linkTo(ref, ROUTES.SETTINGS_WALLET_TRAVEL_CVV_VERIFY_ACCOUNT);

        expect(dispatch).not.toHaveBeenCalled();
        expect(mockQueuedCallbacks).toHaveLength(1);

        mockQueuedCallbacks[0]?.();

        expect(dispatch).toHaveBeenCalledTimes(1);
        expect(dispatch.mock.calls[0]?.[0]).toMatchObject({
            payload: {name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR},
        });
    });
});
