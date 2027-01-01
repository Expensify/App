import addPushParamsRouterExtension, {resolveCursorForReset} from '@libs/Navigation/AppNavigator/routerExtensions/addPushParamsRouterExtension';
import type {CustomHistoryEntry, PushParamsRouterAction} from '@libs/Navigation/AppNavigator/routerExtensions/types';
import type {PlatformStackNavigationState, PlatformStackRouterOptions} from '@libs/Navigation/PlatformStackNavigation/types';
import {cancelPendingFocusRestore, notifyPushParamsBackward, notifyPushParamsForward} from '@libs/NavigationFocusReturn';
import {isRecord} from '@libs/ObjectUtils';

import CONST from '@src/CONST';

import type {NavigationRoute, ParamListBase, PartialState, Router, RouterConfigOptions} from '@react-navigation/native';

import {CommonActions, StackRouter} from '@react-navigation/native';

import createMock from '../../../utils/createMock';

jest.mock('@libs/NavigationFocusReturn', () => ({
    cancelPendingFocusRestore: jest.fn(),
    notifyPushParamsBackward: jest.fn(),
    notifyPushParamsForward: jest.fn(),
}));

type RouterState = PlatformStackNavigationState<ParamListBase>;
type TestState = Omit<RouterState, 'history'> & {history?: CustomHistoryEntry[]};
type TestRoute = NavigationRoute<ParamListBase, string>;

const CONFIG_OPTIONS: RouterConfigOptions = {
    routeNames: ['ScreenA', 'ScreenB'],
    routeParamList: {},
    routeGetIdList: {},
};

function makeRoute(name: string, key: string, params?: TestRoute['params']): TestRoute {
    return createMock<TestRoute>({key, name, params});
}

function makeState(routes: TestRoute[], overrides?: Partial<TestState>): TestState {
    return {
        key: 'stack-test',
        index: routes.length - 1,
        routeNames: routes.map((r) => r.name),
        routes,
        type: 'stack',
        stale: false as const,
        preloadedRoutes: [],
        ...overrides,
    };
}

function isCustomHistoryEntry(value: unknown): value is CustomHistoryEntry {
    if (typeof value === 'string') {
        return true;
    }
    if (!isRecord(value) || typeof value.key !== 'string' || typeof value.name !== 'string') {
        return false;
    }
    return value.params === undefined || (typeof value.params === 'object' && value.params !== null);
}

function isTestState(value: RouterState | PartialState<RouterState> | null): value is TestState {
    return value !== null && value.stale === false && (value.history === undefined || (Array.isArray(value.history) && value.history.every(isCustomHistoryEntry)));
}

function getTestStateForAction(router: Router<RouterState, PushParamsRouterAction>, state: TestState, action: PushParamsRouterAction): TestState {
    const nextState = router.getStateForAction(state, action, CONFIG_OPTIONS);
    expect(isTestState(nextState)).toBe(true);
    if (!isTestState(nextState)) {
        throw new Error('Expected a navigation state');
    }
    return nextState;
}

function getRouteEntry(entry: CustomHistoryEntry | undefined): TestRoute {
    expect(entry).toBeDefined();
    if (!entry || typeof entry === 'string') {
        throw new Error('Expected a navigation route entry');
    }
    return entry;
}

function getRouteKey(entry: unknown): string {
    expect(entry).toBeDefined();
    if (!isRecord(entry) || typeof entry.key !== 'string') {
        throw new Error('Expected a navigation route entry');
    }
    return entry.key;
}

function getStringParam(route: unknown, name: string): string {
    expect(route).toBeDefined();
    if (!isRecord(route)) {
        throw new Error('Expected a navigation route');
    }
    const params = route.params;
    if (!isRecord(params)) {
        throw new Error('Expected route parameters');
    }
    const value = params[name];
    expect(typeof value).toBe('string');
    if (typeof value !== 'string') {
        throw new Error(`Expected route parameter ${name} to be a string`);
    }
    return value;
}

function createMockRouterFactory(actionHandler?: (state: TestState, action: PushParamsRouterAction) => TestState | null) {
    const mockRouterFactory = jest.fn((routerOptions: PlatformStackRouterOptions) => {
        const baseRouter: Router<TestState, PushParamsRouterAction> = {
            type: 'stack',

            getInitialState(configOptions: RouterConfigOptions): TestState {
                const route = makeRoute(configOptions.routeNames.at(0) ?? routerOptions.initialRouteName ?? 'Screen', 'initial-key-0');
                return makeState([route]);
            },

            getRehydratedState(partialState: PartialState<TestState>): TestState {
                const routes = partialState.routes.map((r) =>
                    createMock<TestRoute>({
                        key: r.key ?? `${r.name}-rehydrated`,
                        name: r.name,
                        params: r.params,
                    }),
                );
                return makeState(routes, {
                    history: partialState.history,
                    // Preserve explicit index — RESET can install non-terminal focus.
                    ...(typeof partialState.index === 'number' ? {index: partialState.index} : {}),
                });
            },

            getStateForRouteNamesChange(state: TestState): TestState {
                return state;
            },

            getStateForRouteFocus(state: TestState): TestState {
                return state;
            },

            getStateForAction(state: TestState, action: PushParamsRouterAction): TestState | null {
                if (actionHandler) {
                    return actionHandler(state, action);
                }

                if (action.type === 'SET_PARAMS') {
                    const routes = [...state.routes];
                    const focused = routes.at(state.index);
                    if (!focused) {
                        return state;
                    }
                    routes[state.index] = createMock<TestRoute>({
                        ...focused,
                        params: {...focused.params, ...action.payload.params},
                    });
                    return makeState(routes, {history: state.history});
                }

                if (action.type === 'GO_BACK' || action.type === 'POP') {
                    if (state.routes.length <= 1) {
                        return null;
                    }
                    const routes = state.routes.slice(0, -1);
                    return makeState(routes);
                }

                if (action.type === 'NAVIGATE') {
                    const newRoute = makeRoute(action.payload.name, `${action.payload.name}-key-${Date.now()}`, action.payload.params);
                    return makeState([...state.routes, newRoute]);
                }

                if (action.type === 'RESET') {
                    const payload = action.payload;
                    if (!payload?.routes) {
                        return state;
                    }
                    const routes = payload.routes.map((r) => {
                        const key = 'key' in r && typeof r.key === 'string' ? r.key : `${r.name}-reset`;
                        return makeRoute(String(r.name), key, r.params);
                    });
                    return makeState(routes, {index: payload.index ?? routes.length - 1});
                }

                return state;
            },

            shouldActionChangeFocus(): boolean {
                return false;
            },
        };

        return baseRouter;
    });

    return mockRouterFactory;
}

describe('addPushParamsRouterExtension', () => {
    it('Android canGoBack checks do not skip Spend tab history before the committed Back action', () => {
        // Given repeated Reports snapshots around Expenses, as in the reported Spend tab sequence.
        const enhancedRouter = addPushParamsRouterExtension(createMockRouterFactory())(createMock<PlatformStackRouterOptions>({}));
        const initial = makeRoute('Search', 'search-1', {q: 'Reports'});
        let state = makeState([initial], {history: [{...initial}]});
        for (const q of ['Reports', 'Expenses', 'Reports']) {
            state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q}}});
        }

        for (const expectedTab of ['Expenses', 'Reports', 'Reports']) {
            // When Android checks canGoBack before dispatching goBack, the candidate state is discarded.
            const checkedState = enhancedRouter.getStateForAction(state, CommonActions.goBack(), CONFIG_OPTIONS);
            const committedState = getTestStateForAction(enhancedRouter, state, CommonActions.goBack());

            // Then both evaluations restore the same preceding snapshot, without leaving Spend early.
            expect(committedState).toEqual(checkedState);
            expect(getStringParam(committedState.routes.at(0), 'q')).toBe(expectedTab);
            state = committedState;
        }
        expect(enhancedRouter.getStateForAction(state, CommonActions.goBack(), CONFIG_OPTIONS)).toBeNull();
    });

    it('discarded Back evaluations preserve duplicate snapshots and forward history after RESET and SET_PARAMS', () => {
        // Given duplicate Reports snapshots and a browser RESET back to Expenses in the middle of history.
        const enhancedRouter = addPushParamsRouterExtension(createMockRouterFactory())(createMock<PlatformStackRouterOptions>({}));
        const initial = makeRoute('Search', 'search-1', {q: 'Reports'});
        let state = makeState([initial], {history: [{...initial}]});
        for (const q of ['Reports', 'Expenses', 'Reports']) {
            state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q}}});
        }
        state = getTestStateForAction(enhancedRouter, state, CommonActions.reset(makeState([makeRoute('Search', 'search-1', {q: 'Expenses'})])));
        state = getTestStateForAction(enhancedRouter, state, CommonActions.setParams({q: 'Expenses edited'}));
        const preservedHistory = state.history;

        for (let index = 0; index < 2; index += 1) {
            // When multiple canGoBack checks are discarded before each actual Back.
            enhancedRouter.getStateForAction(state, CommonActions.goBack(), CONFIG_OPTIONS);
            enhancedRouter.getStateForAction(state, CommonActions.goBack(), CONFIG_OPTIONS);
            state = getTestStateForAction(enhancedRouter, state, CommonActions.goBack());

            // Then each duplicate remains reachable in order, and browser-forward entries stay intact.
            expect(getStringParam(state.routes.at(0), 'q')).toBe('Reports');
            expect(state.history).toEqual(preservedHistory);
        }
        expect(enhancedRouter.getStateForAction(state, CommonActions.goBack(), CONFIG_OPTIONS)).toBeNull();
        state = getTestStateForAction(enhancedRouter, state, CommonActions.reset(makeState([makeRoute('Search', 'search-1', {q: 'Expenses'})])));
        expect(getStringParam(state.routes.at(0), 'q')).toBe('Expenses');
        expect(state.history).toEqual(preservedHistory);
        state = getTestStateForAction(enhancedRouter, state, CommonActions.goBack());
        expect(getStringParam(state.routes.at(0), 'q')).toBe('Reports');
    });

    it('a discarded Back evaluation does not truncate the next PUSH_PARAMS branch', () => {
        // Given a browser RESET to the middle of three distinct snapshots.
        const enhancedRouter = addPushParamsRouterExtension(createMockRouterFactory())(createMock<PlatformStackRouterOptions>({}));
        const initial = makeRoute('Search', 'search-1', {q: 'A'});
        let state = makeState([initial], {history: [{...initial}]});
        for (const q of ['B', 'C']) {
            state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q}}});
        }
        state = getTestStateForAction(enhancedRouter, state, CommonActions.reset(makeState([makeRoute('Search', 'search-1', {q: 'B'})])));

        // When canGoBack is checked without committing, then a new search is pushed instead.
        enhancedRouter.getStateForAction(state, CommonActions.goBack(), CONFIG_OPTIONS);
        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'D'}}});

        // Then only the forward entry C is replaced; the committed B snapshot is retained.
        expect(state.history?.map((entry) => getStringParam(entry, 'q'))).toEqual(['A', 'B', 'D']);
    });

    it.each([CONST.NAVIGATION.ACTION_TYPE.GO_BACK, CONST.NAVIGATION.ACTION_TYPE.POP])('keeps %s evaluations independent with the real StackRouter', (type) => {
        // Given the real router, which can reconstruct states without carrying custom fields through every action.
        const enhancedRouter = addPushParamsRouterExtension(StackRouter)({initialRouteName: 'ScreenA'});
        const initial = enhancedRouter.getInitialState(CONFIG_OPTIONS);
        let state = getTestStateForAction(enhancedRouter, {...initial, history: []}, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'A'}}});
        for (const q of ['B', 'C']) {
            state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q}}});
        }
        Object.freeze(state);
        Object.freeze(state.history);
        const action = type === CONST.NAVIGATION.ACTION_TYPE.POP ? {type, payload: {count: 1}} : CommonActions.goBack();

        // When the same state is evaluated repeatedly, even with an unrelated initial-state request in between.
        const firstCandidate = enhancedRouter.getStateForAction(state, action, CONFIG_OPTIONS);
        enhancedRouter.getInitialState(CONFIG_OPTIONS);
        const secondCandidate = getTestStateForAction(enhancedRouter, state, action);

        // Then the committed input remains on C, and both candidates restore B with its own cursor.
        expect(secondCandidate).toEqual(firstCandidate);
        expect(getStringParam(secondCandidate.routes.at(0), 'q')).toBe('B');
        expect(getStringParam(state.routes.at(0), 'q')).toBe('C');
        expect(state.pushParamsHistoryPosition).toBe(2);
        expect(secondCandidate.pushParamsHistoryPosition).toBe(1);
    });

    it('rehydration seeds the cursor against rebuilt history instead of retaining an obsolete position', () => {
        // Given a realized state whose cursor points at the start of history rather than the focused route.
        const enhancedRouter = addPushParamsRouterExtension(StackRouter)({initialRouteName: 'ScreenA'});
        const routeA = makeRoute('ScreenA', 'a-1', {q: 'A'});
        const routeB = makeRoute('ScreenB', 'b-1', {q: 'B'});
        const state = makeState([routeA, routeB], {history: [routeA, routeB], pushParamsHistoryPosition: 0});

        // When rehydration rebuilds history from routes, the old position must not truncate that history on the next push.
        const rehydratedState = enhancedRouter.getRehydratedState(state, CONFIG_OPTIONS);
        if (!isTestState(rehydratedState)) {
            throw new Error('Expected a rehydrated navigation state');
        }
        const nextState = getTestStateForAction(enhancedRouter, rehydratedState, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'C'}}});

        // Then both rebuilt route snapshots remain before the newly pushed one.
        expect(nextState.history?.map((entry) => getStringParam(entry, 'q'))).toEqual(['A', 'B', 'C']);
        expect(rehydratedState.pushParamsHistoryPosition).toBe(1);
    });

    it('PUSH_PARAMS action sets params on focused route AND appends a snapshot to history', () => {
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));

        const route = makeRoute('Search', 'search-1', {q: 'initial'});
        const state = makeState([route], {
            history: [{...route}] satisfies CustomHistoryEntry[],
        });

        const pushParamsAction: PushParamsRouterAction = {
            type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS,
            payload: {params: {q: 'updated'}},
        };

        const newState = enhancedRouter.getStateForAction(state, pushParamsAction, CONFIG_OPTIONS);

        expect(newState).not.toBeNull();
        expect(getStringParam(newState?.routes.at(0), 'q')).toBe('updated');
        expect(newState?.history).toHaveLength(2);
        const lastHistoryEntry = newState?.history?.at(1);
        expect(getRouteKey(lastHistoryEntry)).toBe('search-1');
        expect(getStringParam(lastHistoryEntry, 'q')).toBe('updated');
    });

    it('GO_BACK with surplus history (same key) reverts params to previous snapshot and pops history', () => {
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));

        const route = makeRoute('Search', 'search-1', {q: 'updated'});
        const state = makeState([route], {
            history: [
                {key: 'search-1', name: 'Search', params: {q: 'initial'}} satisfies NavigationRoute<ParamListBase, string>,
                {key: 'search-1', name: 'Search', params: {q: 'updated'}} satisfies NavigationRoute<ParamListBase, string>,
            ],
        });

        const goBackAction = CommonActions.goBack();

        const newState = enhancedRouter.getStateForAction(state, goBackAction, CONFIG_OPTIONS);

        expect(newState).not.toBeNull();
        expect(newState?.routes).toHaveLength(1);
        expect(getStringParam(newState?.routes.at(0), 'q')).toBe('initial');
        expect(newState?.history).toHaveLength(1);
    });

    it('GO_BACK with surplus history (different keys) falls through to normal POP, preserving history for surviving routes', () => {
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));

        const routeA = makeRoute('ScreenA', 'a-1', {p: 1});
        const routeB = makeRoute('ScreenB', 'b-1');
        const state = makeState([routeA, routeB], {
            history: [
                {key: 'a-1', name: 'ScreenA', params: {p: 1}} satisfies NavigationRoute<ParamListBase, string>,
                {key: 'a-1', name: 'ScreenA', params: {p: 2}} satisfies NavigationRoute<ParamListBase, string>,
                {key: 'b-1', name: 'ScreenB'} satisfies NavigationRoute<ParamListBase, string>,
            ],
        });

        const goBackAction = CommonActions.goBack();

        const newState = enhancedRouter.getStateForAction(state, goBackAction, CONFIG_OPTIONS);

        expect(newState).not.toBeNull();
        expect(newState?.routes).toHaveLength(1);
        expect(newState?.routes.at(0)?.key).toBe('a-1');

        const routeHistory = (newState?.history ?? []).filter((entry) => typeof entry !== 'string');
        expect(routeHistory.some((entry) => getRouteKey(entry) === 'a-1')).toBe(true);
        expect(routeHistory.every((entry) => getRouteKey(entry) !== 'b-1')).toBe(true);
    });

    it('GO_BACK without surplus history delegates to underlying router normally', () => {
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));

        const routeA = makeRoute('ScreenA', 'a-1');
        const routeB = makeRoute('ScreenB', 'b-1');
        const state = makeState([routeA, routeB], {
            history: [{key: 'a-1', name: 'ScreenA'} satisfies NavigationRoute<ParamListBase, string>, {key: 'b-1', name: 'ScreenB'} satisfies NavigationRoute<ParamListBase, string>],
        });

        const goBackAction = CommonActions.goBack();

        const newState = enhancedRouter.getStateForAction(state, goBackAction, CONFIG_OPTIONS);

        expect(newState).not.toBeNull();
        expect(newState?.routes).toHaveLength(1);
        expect(newState?.routes.at(0)?.key).toBe('a-1');
    });

    it('POP behaves the same as GO_BACK for param revert', () => {
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));

        const route = makeRoute('Search', 'search-1', {q: 'updated'});
        const state = makeState([route], {
            history: [
                {key: 'search-1', name: 'Search', params: {q: 'initial'}} satisfies NavigationRoute<ParamListBase, string>,
                {key: 'search-1', name: 'Search', params: {q: 'updated'}} satisfies NavigationRoute<ParamListBase, string>,
            ],
        });

        const popAction: PushParamsRouterAction = {type: 'POP', payload: {count: 1}};

        const newState = enhancedRouter.getStateForAction(state, popAction, CONFIG_OPTIONS);

        expect(newState).not.toBeNull();
        expect(newState?.routes).toHaveLength(1);
        expect(getStringParam(newState?.routes.at(0), 'q')).toBe('initial');
        expect(newState?.history).toHaveLength(1);
    });

    it('SET_PARAMS preserves existing history (does not rebuild)', () => {
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));

        const route = makeRoute('Search', 'search-1', {q: 'v2'});
        const originalHistory: CustomHistoryEntry[] = [
            {key: 'search-1', name: 'Search', params: {q: 'v1'}} satisfies NavigationRoute<ParamListBase, string>,
            {key: 'search-1', name: 'Search', params: {q: 'v2'}} satisfies NavigationRoute<ParamListBase, string>,
        ];
        const state = makeState([route], {history: originalHistory});

        const setParamsAction: PushParamsRouterAction = {
            type: CONST.NAVIGATION.ACTION_TYPE.SET_PARAMS,
            payload: {params: {q: 'v3'}},
        };

        const newState = enhancedRouter.getStateForAction(state, setParamsAction, CONFIG_OPTIONS);

        expect(newState).not.toBeNull();
        expect(newState?.history).toHaveLength(2);
        expect(newState?.history?.at(0)).toEqual(originalHistory.at(0));
        expect(newState?.history?.at(1)).toEqual(originalHistory.at(1));
    });

    it('RESET preserves history entries for routes that survive the reset', () => {
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));

        const routeA = makeRoute('ScreenA', 'a-1', {p: 2});
        const routeB = makeRoute('ScreenB', 'b-1');
        const originalHistory: CustomHistoryEntry[] = [
            {key: 'a-1', name: 'ScreenA', params: {p: 1}} satisfies NavigationRoute<ParamListBase, string>,
            {key: 'a-1', name: 'ScreenA', params: {p: 2}} satisfies NavigationRoute<ParamListBase, string>,
            {key: 'b-1', name: 'ScreenB'} satisfies NavigationRoute<ParamListBase, string>,
        ];
        const state = makeState([routeA, routeB], {history: originalHistory});

        // RESET to a snapshot that IS in history ({a-1, p:2}) — outcome is 'noop' (or matches), so preserveHistoryForRoutes keeps the same-key entries.
        const resetAction: PushParamsRouterAction = {
            type: 'RESET',
            payload: {
                routes: [{name: 'ScreenA', key: 'a-1', params: {p: 2}}],
                index: 0,
            },
        };

        const newState = enhancedRouter.getStateForAction(state, resetAction, CONFIG_OPTIONS);

        expect(newState).not.toBeNull();
        expect(newState?.routes).toHaveLength(1);

        const routeHistory = (newState?.history ?? []).filter((entry) => typeof entry !== 'string');
        expect(routeHistory.every((entry) => getRouteKey(entry) === 'a-1')).toBe(true);
        expect(routeHistory).toHaveLength(2);
    });

    it('Other actions rebuild history from routes via getRehydratedState', () => {
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));

        const route = makeRoute('ScreenA', 'a-1');
        const state = makeState([route], {
            history: [{key: 'a-1', name: 'ScreenA'} satisfies NavigationRoute<ParamListBase, string>],
        });

        const navigateAction: PushParamsRouterAction = {
            type: 'NAVIGATE',
            payload: {name: 'ScreenB'},
        };

        const newState = enhancedRouter.getStateForAction(state, navigateAction, CONFIG_OPTIONS);

        expect(newState).not.toBeNull();
        expect(newState?.history).toHaveLength(newState?.routes.length ?? -1);
        for (const [i, r] of (newState?.routes ?? []).entries()) {
            expect(getRouteKey(newState?.history?.at(i))).toBe(r.key);
        }
    });

    it('returns null when underlying router returns null for unhandled action', () => {
        const factory = createMockRouterFactory(() => null);
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));

        const route = makeRoute('ScreenA', 'a-1');
        const state = makeState([route], {
            history: [{key: 'a-1', name: 'ScreenA'} satisfies NavigationRoute<ParamListBase, string>],
        });

        const navigateAction: PushParamsRouterAction = {
            type: 'NAVIGATE',
            payload: {name: 'ScreenC'},
        };

        const newState = enhancedRouter.getStateForAction(state, navigateAction, CONFIG_OPTIONS);
        expect(newState).toBeNull();
    });

    it('PUSH_PARAMS returns state without appending when underlying router returns state without history', () => {
        const factory = createMockRouterFactory((state, action) => {
            if (action.type === 'SET_PARAMS') {
                const routes = [...state.routes];
                const focused = routes.at(state.index);
                if (!focused) {
                    return state;
                }
                routes[state.index] = createMock<TestRoute>({
                    ...focused,
                    params: {...focused.params, ...action.payload.params},
                });
                return {...makeState(routes), history: undefined};
            }
            return state;
        });
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));

        const route = makeRoute('Search', 'search-1', {q: 'initial'});
        const state = makeState([route], {
            history: [{...route}] satisfies CustomHistoryEntry[],
        });

        const pushParamsAction: PushParamsRouterAction = {
            type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS,
            payload: {params: {q: 'updated'}},
        };

        const newState = enhancedRouter.getStateForAction(state, pushParamsAction, CONFIG_OPTIONS);

        expect(newState).not.toBeNull();
        expect(newState?.history).toBeUndefined();
    });

    it('PUSH_PARAMS does NOT capture a trigger when the inner router returns state without history', () => {
        // Capture must follow the history-presence check — otherwise a no-commit PUSH_PARAMS leaves a stale entry in triggerMap.
        const factory = createMockRouterFactory((state, action) => {
            if (action.type === 'SET_PARAMS') {
                return {...state, history: undefined};
            }
            return state;
        });
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));
        jest.mocked(notifyPushParamsForward).mockClear();

        const route = makeRoute('Search', 'search-1', {q: 'initial'});
        const state = makeState([route], {history: [{...route}] satisfies CustomHistoryEntry[]});

        enhancedRouter.getStateForAction(state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'updated'}}}, CONFIG_OPTIONS);

        expect(notifyPushParamsForward).not.toHaveBeenCalled();
    });

    it('PUSH_PARAMS captures on the positive path (history present)', () => {
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));
        jest.mocked(notifyPushParamsForward).mockClear();

        const route = makeRoute('Search', 'search-1', {q: 'initial'});
        const state = makeState([route], {history: [{...route}] satisfies CustomHistoryEntry[]});

        enhancedRouter.getStateForAction(state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'updated'}}}, CONFIG_OPTIONS);

        expect(notifyPushParamsForward).toHaveBeenCalledTimes(1);
        expect(notifyPushParamsForward).toHaveBeenCalledWith('search-1', {q: 'initial'});
    });

    it('GO_BACK with surplus history returns null when single route and underlying router returns null', () => {
        const factory = createMockRouterFactory(() => null);
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));

        const route = makeRoute('Search', 'search-1', {q: 'v1'});
        const state = makeState([route], {
            history: [
                {key: 'search-1', name: 'Search', params: {q: 'v1'}} satisfies NavigationRoute<ParamListBase, string>,
                {key: 'other-key', name: 'Other', params: {}} satisfies NavigationRoute<ParamListBase, string>,
            ],
        });

        const goBackAction = CommonActions.goBack();
        const newState = enhancedRouter.getStateForAction(state, goBackAction, CONFIG_OPTIONS);

        expect(newState).toBeNull();
    });

    it('PUSH_PARAMS while mid-cursor truncates forward history entries (window.history.pushState semantics)', () => {
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));

        const initial = makeRoute('Search', 'search-1', {q: 'A'});
        let state: TestState = makeState([initial], {history: [{...initial}] satisfies CustomHistoryEntry[]});

        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'B'}}});
        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'C'}}});
        expect(state.history).toHaveLength(3);

        // Simulate browser-back to B via RESET — moves the internal cursor to position 1.
        const resetToB: PushParamsRouterAction = {
            type: CONST.NAVIGATION.ACTION_TYPE.RESET,
            payload: {routes: [{name: 'Search', key: 'search-1', params: {q: 'B'}}], index: 0},
        };
        state = getTestStateForAction(enhancedRouter, state, resetToB);
        expect(getStringParam(state.routes.at(0), 'q')).toBe('B');

        // PUSH D from mid-cursor — forward entry [C] must be discarded, as window.history.pushState would.
        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'D'}}});
        expect(state.history).toHaveLength(3);
        expect(getStringParam(getRouteEntry(state.history?.at(1)), 'q')).toBe('B');
        expect(getStringParam(getRouteEntry(state.history?.at(2)), 'q')).toBe('D');
    });

    it('GO_BACK while mid-cursor reverts to the cursor-relative previous snapshot and preserves forward entries', () => {
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));

        const initial = makeRoute('Search', 'search-1', {q: 'A'});
        let state: TestState = makeState([initial], {history: [{...initial}] satisfies CustomHistoryEntry[]});

        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'B'}}});
        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'C'}}});

        // Browser-back to B via RESET — cursor is now mid-history at position 1.
        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.RESET, payload: {routes: [{name: 'Search', key: 'search-1', params: {q: 'B'}}], index: 0}});

        // Programmatic GO_BACK from mid-cursor must go to A (history[cursor-1]), not stay on B, and must NOT pop history[last].
        state = getTestStateForAction(enhancedRouter, state, CommonActions.goBack());
        expect(getStringParam(state.routes.at(0), 'q')).toBe('A');
        expect(state.history).toHaveLength(3);
    });

    it('multiple PUSH_PARAMS followed by multiple GO_BACKs reverts params step-by-step', () => {
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));

        const initialRoute = makeRoute('Search', 'search-1', {q: 'v1'});
        let state: TestState = makeState([initialRoute], {
            history: [{...initialRoute}] satisfies CustomHistoryEntry[],
        });

        state = getTestStateForAction(enhancedRouter, state, {
            type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS,
            payload: {params: {q: 'v2'}},
        });
        expect(getStringParam(state.routes.at(0), 'q')).toBe('v2');
        expect(state.history).toHaveLength(2);

        state = getTestStateForAction(enhancedRouter, state, {
            type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS,
            payload: {params: {q: 'v3'}},
        });
        expect(getStringParam(state.routes.at(0), 'q')).toBe('v3');
        expect(state.history).toHaveLength(3);

        state = getTestStateForAction(enhancedRouter, state, CommonActions.goBack());
        expect(getStringParam(state.routes.at(0), 'q')).toBe('v2');
        expect(state.history).toHaveLength(2);

        state = getTestStateForAction(enhancedRouter, state, CommonActions.goBack());
        expect(getStringParam(state.routes.at(0), 'q')).toBe('v1');
        expect(state.history).toHaveLength(1);
    });

    it('non-adjacent same-key RESET cancels any stale pending focus restore', () => {
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));
        const initial = makeRoute('Search', 'search-1', {q: 'A'});
        let state: TestState = makeState([initial], {history: [{...initial}] satisfies CustomHistoryEntry[]});

        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'B'}}});
        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'C'}}});
        jest.mocked(cancelPendingFocusRestore).mockClear();

        // Jump from C (position 2) directly to a snapshot not at position ±1 — must cancel since handleStateChange classifies same-key as noop.
        const resetToUnknown: PushParamsRouterAction = {
            type: CONST.NAVIGATION.ACTION_TYPE.RESET,
            payload: {routes: [{name: 'Search', key: 'search-1', params: {q: 'Z'}}], index: 0},
        };
        enhancedRouter.getStateForAction(state, resetToUnknown, CONFIG_OPTIONS);

        expect(cancelPendingFocusRestore).toHaveBeenCalledTimes(1);
    });

    it('RESET that shrinks history below the current cursor reinitializes without crashing or misclassifying', () => {
        // Simulates a parent-navigator RESET that would truncate our history (e.g. browser back jumps across the whole PUSH_PARAMS stack).
        // The cursor is out of range relative to the new history length — the guard must snap it back, not throw or leave it out of sync.
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));
        const initial = makeRoute('Search', 'search-1', {q: 'A'});
        let state: TestState = makeState([initial], {history: [{...initial}] satisfies CustomHistoryEntry[]});

        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'B'}}});
        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'C'}}});
        expect(state.history).toHaveLength(3);

        // Hand-craft a RESET whose rehydrated state has a much shorter history than our cursor (cursor=2, new history=[A only]).
        const shrinkReset: PushParamsRouterAction = {
            type: CONST.NAVIGATION.ACTION_TYPE.RESET,
            payload: {routes: [{name: 'Search', key: 'search-1', params: {q: 'A'}}], index: 0, history: [createMock<TestRoute>({key: 'search-1', name: 'Search', params: {q: 'A'}})]},
        };
        const resetState = getTestStateForAction(enhancedRouter, state, shrinkReset);
        expect(resetState).not.toBeNull();
        expect(resetState.history).toBeDefined();

        // After the shrink, a subsequent PUSH_PARAMS must succeed and produce consistent history (no lingering out-of-range cursor).
        const afterPush = getTestStateForAction(enhancedRouter, resetState, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'D'}}});
        expect(getStringParam(afterPush.routes.at(0), 'q')).toBe('D');
        expect(afterPush.history?.length).toBeGreaterThanOrEqual(1);
    });

    it('no-op RESET to the same params at the current cursor does not cancel pending restores', () => {
        // Simulates useNavigationResetOnLayoutChange — fires navigation.reset(navigation.getState()) on breakpoint changes.
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));
        const initial = makeRoute('Search', 'search-1', {q: 'A'});
        let state: TestState = makeState([initial], {history: [{...initial}] satisfies CustomHistoryEntry[]});

        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'B'}}});
        jest.mocked(cancelPendingFocusRestore).mockClear();

        // RESET to the same snapshot currently at the cursor.
        const noopReset: PushParamsRouterAction = {
            type: CONST.NAVIGATION.ACTION_TYPE.RESET,
            payload: {routes: [{name: 'Search', key: 'search-1', params: {q: 'B'}}], index: 0},
        };
        enhancedRouter.getStateForAction(state, noopReset, CONFIG_OPTIONS);

        expect(cancelPendingFocusRestore).not.toHaveBeenCalled();
    });

    it('first reflexive RESET before any PUSH_PARAMS is classified as noop (cursor seeded from initial history)', () => {
        // Without cursor seeding, cursor=-1 at startup makes the first reflexive RESET classify as 'forward' and cancel pending Esc-triggered restores.
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));
        const initialState = enhancedRouter.getInitialState(CONFIG_OPTIONS);
        jest.mocked(cancelPendingFocusRestore).mockClear();

        const initialFocused = initialState.routes.at(initialState.index ?? -1);
        if (!initialFocused) {
            throw new Error('expected getInitialState to produce a focused route');
        }
        const reflexiveReset: PushParamsRouterAction = {
            type: CONST.NAVIGATION.ACTION_TYPE.RESET,
            payload: {routes: [{name: initialFocused.name, key: initialFocused.key, params: initialFocused.params}], index: 0},
        };
        enhancedRouter.getStateForAction(initialState, reflexiveReset, CONFIG_OPTIONS);

        expect(cancelPendingFocusRestore).not.toHaveBeenCalled();
    });

    it('RESET with route removal remaps the cursor to the same logical entry in the preserved history', () => {
        // Two-route history → RESET keeps only one → preservation filters the other → cursor must remap to the entry's new index.
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));
        const routeA = makeRoute('Search', 'search-1', {q: 'v1'});
        const routeB = makeRoute('Search', 'search-2', {q: 'v2'});
        let state: TestState = makeState([routeA, routeB], {
            history: [{...routeA}, {...routeB}] satisfies CustomHistoryEntry[],
        });

        // RESET keeps only the second route (search-2) — search-1's history entry must be filtered out by preserveHistoryForRoutes.
        const reset: PushParamsRouterAction = {
            type: CONST.NAVIGATION.ACTION_TYPE.RESET,
            payload: {routes: [{name: 'Search', key: 'search-2', params: {q: 'v2'}}], index: 0},
        };
        state = getTestStateForAction(enhancedRouter, state, reset);
        expect(state.history).toHaveLength(1);
        expect(getStringParam(getRouteEntry(state.history?.at(0)), 'q')).toBe('v2');

        // A subsequent PUSH_PARAMS must reference the (remapped) cursor correctly — previously the numeric cursor could point past the end of the filtered history.
        const afterPush = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'v3'}}});
        expect(getStringParam(afterPush.routes.at(0), 'q')).toBe('v3');
        expect(afterPush.history).toHaveLength(2);
        expect(getStringParam(getRouteEntry(afterPush.history?.at(0)), 'q')).toBe('v2');
        expect(getStringParam(getRouteEntry(afterPush.history?.at(1)), 'q')).toBe('v3');
    });

    it('non-adjacent same-key RESET moves the cursor to the matching entry so subsequent GO_BACK reverts from the right position', () => {
        // Build [A, B, C, D] with cursor=3 (at D). Browser jumps to B (position 1) via history.go(-2). A subsequent GO_BACK must revert to A (history[0]), not C (history[2]).
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));
        const initial = makeRoute('Search', 'search-1', {q: 'A'});
        let state: TestState = makeState([initial], {history: [{...initial}] satisfies CustomHistoryEntry[]});

        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'B'}}});
        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'C'}}});
        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'D'}}});
        expect(state.history).toHaveLength(4);

        const jumpToB: PushParamsRouterAction = {
            type: CONST.NAVIGATION.ACTION_TYPE.RESET,
            payload: {routes: [{name: 'Search', key: 'search-1', params: {q: 'B'}}], index: 0},
        };
        state = getTestStateForAction(enhancedRouter, state, jumpToB);

        state = getTestStateForAction(enhancedRouter, state, CommonActions.goBack());
        expect(getStringParam(state.routes.at(0), 'q')).toBe('A');
    });

    it('fall-through action (NAVIGATE/PUSH stack) after a mid-cursor RESET must sync the cursor to the new focused entry so a subsequent PUSH_PARAMS does not truncate valid history', () => {
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));

        const initial = makeRoute('Search', 'search-1', {q: 'A'});
        let state: TestState = makeState([initial], {history: [{...initial}] satisfies CustomHistoryEntry[]});
        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'B'}}});
        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'C'}}});

        const jumpToA: PushParamsRouterAction = {
            type: CONST.NAVIGATION.ACTION_TYPE.RESET,
            payload: {routes: [{name: 'Search', key: 'search-1', params: {q: 'A'}}], index: 0},
        };
        state = getTestStateForAction(enhancedRouter, state, jumpToA);

        // NAVIGATE rebuilds history 1:1 — cursor must sync to the new focused entry.
        state = getTestStateForAction(enhancedRouter, state, {type: 'NAVIGATE', payload: {name: 'Other'}});
        expect(state.routes).toHaveLength(2);
        expect(state.history).toHaveLength(2);

        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {extra: 'X'}}});

        expect(state.history).toHaveLength(3);
        const lastTwo = state.history?.slice(-2) ?? [];
        expect(getRouteEntry(lastTwo.at(0)).name).toBe('Other');
        expect(getStringParam(getRouteEntry(lastTwo.at(1)), 'extra')).toBe('X');
    });

    it('RESET that replaces every route resets the cursor so a subsequent PUSH_PARAMS starts fresh', () => {
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));
        const initial = makeRoute('Search', 'search-1', {q: 'A'});
        let state: TestState = makeState([initial], {history: [{...initial}] satisfies CustomHistoryEntry[]});
        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'B'}}});
        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'C'}}});

        // RESET with an entirely different route key so preserveHistoryForRoutes filters out everything.
        const replaceAll: PushParamsRouterAction = {
            type: CONST.NAVIGATION.ACTION_TYPE.RESET,
            payload: {routes: [{name: 'Other', key: 'other-1', params: {tab: 'foo'}}], index: 0},
        };
        state = getTestStateForAction(enhancedRouter, state, replaceAll);

        // A subsequent PUSH_PARAMS on a new route must start a fresh cursor — if the old cursor leaked (at 2), this would truncate nothing because the new history has 1 entry.
        const afterPush = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {tab: 'bar'}}});
        expect(afterPush.history?.length).toBeGreaterThanOrEqual(1);
        expect(getStringParam(afterPush.routes.at(0), 'tab')).toBe('bar');
    });

    it('PUSH_PARAMS history grows monotonically across long sessions so React Navigation web linker keeps issuing pushState (not replaceState on length stagnation)', () => {
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));
        const initial = makeRoute('Search', 'search-1', {q: '0'});
        let state: TestState = makeState([initial], {history: [{...initial}] satisfies CustomHistoryEntry[]});

        let prevLength = state.history?.length ?? 0;
        for (let i = 1; i <= 40; i += 1) {
            state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: String(i)}}});
            const length = state.history?.length ?? 0;
            expect(length).toBe(prevLength + 1);
            prevLength = length;
        }
        expect(state.history).toHaveLength(41);
        expect(getStringParam(getRouteEntry(state.history?.at(0)), 'q')).toBe('0');
        expect(getStringParam(getRouteEntry(state.history?.at(-1)), 'q')).toBe('40');
    });

    it('PUSH_PARAMS on a non-terminal-index state captures the focused route (not routes.at(-1))', () => {
        const factory = createMockRouterFactory((state, action) => {
            if (action.type === 'SET_PARAMS') {
                const routes = [...state.routes];
                const focused = routes.at(state.index);
                if (!focused) {
                    return state;
                }
                routes[state.index] = createMock<TestRoute>({
                    ...focused,
                    params: {...focused.params, ...action.payload.params},
                });
                return makeState(routes, {history: state.history, index: state.index});
            }
            return state;
        });
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));

        const focused = makeRoute('Search', 'search-focused', {q: 'original'});
        const trailing = makeRoute('Other', 'other-trailing', {kind: 'unrelated'});
        const state = makeState([focused, trailing], {
            index: 0,
            history: [{...focused}, {...trailing}] satisfies CustomHistoryEntry[],
        });
        jest.mocked(notifyPushParamsForward).mockClear();

        enhancedRouter.getStateForAction(state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'updated'}}}, CONFIG_OPTIONS);

        expect(notifyPushParamsForward).toHaveBeenCalledTimes(1);
        expect(notifyPushParamsForward).toHaveBeenCalledWith('search-focused', {q: 'original'});
    });

    it('PUSH_PARAMS on a non-terminal-index state appends the focused route to history (not routes.at(-1))', () => {
        const factory = createMockRouterFactory((state, action) => {
            if (action.type === 'SET_PARAMS') {
                const routes = [...state.routes];
                const focused = routes.at(state.index);
                if (!focused) {
                    return state;
                }
                routes[state.index] = createMock<TestRoute>({
                    ...focused,
                    params: {...focused.params, ...action.payload.params},
                });
                return makeState(routes, {history: state.history, index: state.index});
            }
            return state;
        });
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));

        const focused = makeRoute('Search', 'search-focused', {q: 'original'});
        const trailing = makeRoute('Other', 'other-trailing', {kind: 'unrelated'});
        const state = makeState([focused, trailing], {
            index: 0,
            history: [{...focused}, {...trailing}] satisfies CustomHistoryEntry[],
        });

        const newState = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'updated'}}});

        const appended = getRouteEntry(newState.history?.at(-1));
        expect(appended.key).toBe('search-focused');
        expect(getStringParam(appended, 'q')).toBe('updated');
    });

    it('GO_BACK on a non-terminal-index state reverts the focused route (not routes.at(-1))', () => {
        const factory = createMockRouterFactory((state, action) => {
            if (action.type === 'SET_PARAMS') {
                const routes = [...state.routes];
                const focused = routes.at(state.index);
                if (!focused) {
                    return state;
                }
                routes[state.index] = createMock<TestRoute>({
                    ...focused,
                    params: {...focused.params, ...action.payload.params},
                });
                return makeState(routes, {history: state.history, index: state.index});
            }
            return state;
        });
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));

        const focused = makeRoute('Search', 'search-focused', {q: 'v1'});
        const trailing = makeRoute('Other', 'other-trailing', {kind: 'unrelated'});
        let state: TestState = makeState([focused, trailing], {
            index: 0,
            history: [{...focused}, {...trailing}] satisfies CustomHistoryEntry[],
        });

        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'v2'}}});
        expect(getStringParam(state.routes.at(0), 'q')).toBe('v2');

        state = getTestStateForAction(enhancedRouter, state, CommonActions.goBack());
        // Focused route reverts; trailing route untouched.
        expect(getStringParam(state.routes.at(0), 'q')).toBe('v1');
        expect(getStringParam(state.routes.at(1), 'kind')).toBe('unrelated');
    });

    it('RESET with a non-terminal index resolves cursor direction against the focused route (not routes.at(-1))', () => {
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));
        const initial = makeRoute('Search', 'search-1', {q: 'A'});
        let state: TestState = makeState([initial], {history: [{...initial}] satisfies CustomHistoryEntry[]});

        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'B'}}});
        jest.mocked(notifyPushParamsBackward).mockClear();

        // Focused is 'A' at index 0; 'B' is last-in-array. at(-1) would misfire against 'B'.
        const resetWithNonTerminalIndex: PushParamsRouterAction = {
            type: CONST.NAVIGATION.ACTION_TYPE.RESET,
            payload: {
                routes: [
                    {name: 'Search', key: 'search-1', params: {q: 'A'}},
                    {name: 'Search', key: 'search-2', params: {q: 'B'}},
                ],
                index: 0,
            },
        };
        enhancedRouter.getStateForAction(state, resetWithNonTerminalIndex, CONFIG_OPTIONS);

        expect(notifyPushParamsBackward).toHaveBeenCalledTimes(1);
        expect(notifyPushParamsBackward).toHaveBeenCalledWith('search-1', {q: 'A'});
    });

    it('ambiguous RESET (duplicate compound at cursor±1) fires backward focus-restore and advances cursor forward', () => {
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));
        const initial = makeRoute('Search', 'search-1', {q: 'A'});
        let state: TestState = makeState([initial], {history: [{...initial}] satisfies CustomHistoryEntry[]});

        // Build [A, B, A] via two PUSH_PARAMS.
        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'B'}}});
        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'A'}}});

        // Simulate one browser-back to B (cursor 2 → 1 via adjacent-backward probe).
        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.RESET, payload: {routes: [{name: 'Search', key: 'search-1', params: {q: 'B'}}], index: 0}});

        jest.mocked(notifyPushParamsBackward).mockClear();
        jest.mocked(cancelPendingFocusRestore).mockClear();

        // RESET to A with cursor=1: duplicates at indices 0 and 2 — the ambiguous case.
        enhancedRouter.getStateForAction(
            state,
            {type: CONST.NAVIGATION.ACTION_TYPE.RESET, payload: {routes: [{name: 'Search', key: 'search-1', params: {q: 'A'}}], index: 0}},
            CONFIG_OPTIONS,
        );

        // WCAG 2.4.3: backward notification fires regardless of direction ambiguity.
        expect(notifyPushParamsBackward).toHaveBeenCalledTimes(1);
        expect(notifyPushParamsBackward).toHaveBeenCalledWith('search-1', {q: 'A'});
        expect(cancelPendingFocusRestore).not.toHaveBeenCalled();
    });

    it('unknown RESET preserves history entries for OTHER surviving routes while replacing stale entries for the focused key', () => {
        // Multi-route stack: RESET keeps both routes but installs unseen params on the focused one. The non-focused route's history must survive; only the focused-key entries are refreshed.
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));
        const routeA = makeRoute('ScreenA', 'a-1', {p: 1});
        const routeB = makeRoute('ScreenB', 'b-1', {q: 'orig'});
        const originalHistory: CustomHistoryEntry[] = [
            {key: 'a-1', name: 'ScreenA', params: {p: 1}} satisfies NavigationRoute<ParamListBase, string>,
            {key: 'b-1', name: 'ScreenB', params: {q: 'orig'}} satisfies NavigationRoute<ParamListBase, string>,
        ];
        const state = makeState([routeA, routeB], {history: originalHistory});

        const action: PushParamsRouterAction = {
            type: CONST.NAVIGATION.ACTION_TYPE.RESET,
            payload: {
                routes: [
                    {name: 'ScreenA', key: 'a-1', params: {p: 1}},
                    {name: 'ScreenB', key: 'b-1', params: {q: 'new'}},
                ],
                index: 1,
            },
        };

        const newState = getTestStateForAction(enhancedRouter, state, action);
        const history = newState.history ?? [];

        // A's entry survives (different key, still in routes); B's stale entry is replaced by the new focused entry.
        expect(history).toHaveLength(2);
        expect(getRouteEntry(history.at(0)).key).toBe('a-1');
        const lastEntry = getRouteEntry(history.at(1));
        expect(lastEntry.key).toBe('b-1');
        expect(getStringParam(lastEntry, 'q')).toBe('new');
    });

    it('RESET to unseen params on the same route key re-seeds history so subsequent PUSH_PARAMS branches from the current screen', () => {
        // Reproduces Search's setParams-driven typing + `reset(getState())` on layout change. Without the re-seed, history stays at the initial snapshot and the next PUSH_PARAMS / GO_BACK reverts past the user's current state.
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));
        const initial = makeRoute('Search', 'search-1', {q: ''});
        let state: TestState = makeState([initial], {history: [{...initial}] satisfies CustomHistoryEntry[]});

        // Simulate layout-change RESET with live params (setParams-typed) that were never pushed to history.
        state = getTestStateForAction(enhancedRouter, state, {
            type: CONST.NAVIGATION.ACTION_TYPE.RESET,
            payload: {routes: [{name: 'Search', key: 'search-1', params: {q: 'typed'}}], index: 0},
        });
        expect(state.history).toHaveLength(1);
        expect(getStringParam(getRouteEntry(state.history?.at(0)), 'q')).toBe('typed');

        // Next PUSH_PARAMS must branch from 'typed', not from the stale initial snapshot.
        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'pushed'}}});
        expect(state.history).toHaveLength(2);
        expect(getStringParam(getRouteEntry(state.history?.at(0)), 'q')).toBe('typed');
        expect(getStringParam(getRouteEntry(state.history?.at(1)), 'q')).toBe('pushed');

        // GO_BACK reverts to 'typed' (the state after the layout-change RESET), not the pre-RESET stale snapshot.
        state = getTestStateForAction(enhancedRouter, state, CommonActions.goBack());
        expect(getStringParam(state.routes.at(0), 'q')).toBe('typed');
    });

    it('unknown-RESET preserves history.length (replaces the cursor entry) so a SET_PARAMS-then-RESET on layout change does not trip useLinking into goBack(historyDelta)', () => {
        const factory = createMockRouterFactory();
        const enhancedRouter = addPushParamsRouterExtension(factory)(createMock<PlatformStackRouterOptions>({}));
        const initial = makeRoute('Search', 'search-1', {q: 'A'});
        let state: TestState = makeState([initial], {history: [{...initial}] satisfies CustomHistoryEntry[]});

        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'B'}}});
        state = getTestStateForAction(enhancedRouter, state, {type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS, payload: {params: {q: 'C'}}});
        expect(state.history).toHaveLength(3);

        // SET_PARAMS doesn't push: focused params drift from the cursor entry.
        state = getTestStateForAction(enhancedRouter, state, CommonActions.setParams({sort: 'desc'}));
        expect(state.history).toHaveLength(3);

        // Layout-change RESET — focused params don't match any captured snapshot → 'unknown'.
        const layoutReset: PushParamsRouterAction = {
            type: CONST.NAVIGATION.ACTION_TYPE.RESET,
            payload: {routes: [{name: 'Search', key: 'search-1', params: {q: 'C', sort: 'desc'}}], index: 0},
        };
        state = getTestStateForAction(enhancedRouter, state, layoutReset);

        expect(state.history).toHaveLength(3);
        expect(getStringParam(getRouteEntry(state.history?.at(0)), 'q')).toBe('A');
        expect(getStringParam(getRouteEntry(state.history?.at(1)), 'q')).toBe('B');
        const cursorEntryParams = getRouteEntry(state.history?.at(2));
        expect(getStringParam(cursorEntryParams, 'q')).toBe('C');
        expect(getStringParam(cursorEntryParams, 'sort')).toBe('desc');
    });
});

describe('resolveCursorForReset (pure function)', () => {
    const mkHistory = (...params: string[]): CustomHistoryEntry[] => params.map((q) => makeRoute('Search', 'search-1', {q})) satisfies CustomHistoryEntry[];

    it("returns 'noop' when target compound matches the cursor's entry", () => {
        const history = mkHistory('A', 'B', 'C');
        expect(resolveCursorForReset(history, 1, {key: 'search-1', params: {q: 'B'}})).toEqual({type: 'noop', cursor: 1});
    });

    it("returns 'backward' when target matches cursor-1 (adjacent back)", () => {
        const history = mkHistory('A', 'B', 'C');
        expect(resolveCursorForReset(history, 2, {key: 'search-1', params: {q: 'B'}})).toEqual({type: 'backward', cursor: 1});
    });

    it("returns 'forward' when target matches cursor+1 (adjacent forward)", () => {
        const history = mkHistory('A', 'B', 'C');
        expect(resolveCursorForReset(history, 0, {key: 'search-1', params: {q: 'B'}})).toEqual({type: 'forward', cursor: 1});
    });

    it("returns 'ambiguous' for duplicate compounds at cursor±1 (direction unknowable from state)", () => {
        // [A, B, A] cursor=1 targeting A: matches at 0 and 2. Cursor advances to 2; caller fires backward notify.
        const history = mkHistory('A', 'B', 'A');
        expect(resolveCursorForReset(history, 1, {key: 'search-1', params: {q: 'A'}})).toEqual({type: 'ambiguous', cursor: 2});
    });

    it("returns 'backward' for a non-adjacent jump to an earlier entry (history.go(-2))", () => {
        const history = mkHistory('A', 'B', 'C', 'D');
        expect(resolveCursorForReset(history, 3, {key: 'search-1', params: {q: 'A'}})).toEqual({type: 'backward', cursor: 0});
    });

    it("returns 'forward' for a non-adjacent jump to a later entry", () => {
        const history = mkHistory('A', 'B', 'C', 'D');
        expect(resolveCursorForReset(history, 0, {key: 'search-1', params: {q: 'D'}})).toEqual({type: 'forward', cursor: 3});
    });

    it('non-adjacent scan picks the nearest match, not the first — browser back from E in [A,B,C,A,D,E] lands on the later A', () => {
        // Without nearest-wins, the scan would stop at index 0 and leave the cursor stuck there, breaking subsequent in-app GO_BACK.
        const history = mkHistory('A', 'B', 'C', 'A', 'D', 'E');
        expect(resolveCursorForReset(history, 5, {key: 'search-1', params: {q: 'A'}})).toEqual({type: 'backward', cursor: 3});
    });

    it('non-adjacent scan tiebreaks forward when two matches are equidistant from cursor', () => {
        // [A, X, X, Y, X, X, A] cursor=3 — both A's at distance 3. Forward (index 6) preferred, consistent with the cursor+1 adjacent probe preference.
        const history: CustomHistoryEntry[] = [
            makeRoute('Search', 'search-1', {q: 'A'}),
            makeRoute('Search', 'search-1', {q: 'X1'}),
            makeRoute('Search', 'search-1', {q: 'X2'}),
            makeRoute('Search', 'search-1', {q: 'Y'}),
            makeRoute('Search', 'search-1', {q: 'X3'}),
            makeRoute('Search', 'search-1', {q: 'X4'}),
            makeRoute('Search', 'search-1', {q: 'A'}),
        ] satisfies CustomHistoryEntry[];
        expect(resolveCursorForReset(history, 3, {key: 'search-1', params: {q: 'A'}})).toEqual({type: 'forward', cursor: 6});
    });

    it("returns 'unknown' when the target compound isn't in history at all", () => {
        const history = mkHistory('A', 'B', 'C');
        expect(resolveCursorForReset(history, 1, {key: 'search-1', params: {q: 'Z'}})).toEqual({type: 'unknown'});
    });

    it('when cursor is out-of-range it skips adjacent probes and relies on the full scan', () => {
        // Cursor was 5 from a prior longer history; history shrunk to 2. Target matches at i=1 in the new history.
        // Without skipping adjacent probes, this would match at the snapped cursor and mis-classify as 'noop'.
        const history = mkHistory('A', 'B');
        const outcome = resolveCursorForReset(history, 5, {key: 'search-1', params: {q: 'B'}});
        expect(outcome.type === 'backward' || outcome.type === 'forward').toBe(true);
    });

    it("returns 'unknown' when different route key even if compound matches", () => {
        const history = mkHistory('A', 'B');
        expect(resolveCursorForReset(history, 1, {key: 'other-route', params: {q: 'B'}})).toEqual({type: 'unknown'});
    });
});
