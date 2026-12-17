import Log from '@libs/Log';
import getPathFromState from '@libs/Navigation/helpers/getPathFromState';

import type {NavigationState, PartialState} from '@react-navigation/routers';

import {getPathFromState as RNGetPathFromState} from '@react-navigation/native';

jest.mock('@react-navigation/native', () => ({
    getPathFromState: jest.fn(),
}));

const mockLogAlert = jest.spyOn(Log, 'alert').mockImplementation(() => {});

jest.mock('@libs/Navigation/linkingConfig/config', () => ({
    config: {},
    normalizedConfigs: {
        TestDynamicScreen: {path: 'test-dynamic'},
        StandardScreen: {path: 'standard'},
        VerifyAccountScreen: {path: 'verify-account'},
        CountryScreen: {path: 'country'},
        FlagScreen: {path: 'flag/:reportID/:reportActionID'},
        ConstantPickerScreen: {path: 'constant-picker'},
        WalletScreen: {path: 'settings/wallet'},
        ReportScreen: {path: 'r/:reportID'},
        SplitExpenseScreen: {path: 'split-expense/:reportID'},
        SplitExpenseQueryScreen: {path: 'split-expense-q/:reportID'},
        SubPageFlowScreen: {path: 'sub-flow/:subPage?/:action?'},
        TwoFactorAuthCodesScreen: {path: 'two-factor-auth'},
        TwoFactorAuthVerifyScreen: {path: 'two-factor-auth/verify'},

        AmountTab: {path: 'amount'},
        ScanTab: {path: 'scan'},
    },
    screensWithOnyxTabNavigator: new Set(['SplitExpenseScreen', 'SplitExpenseQueryScreen']),
}));

jest.mock('@src/ROUTES', () => ({
    DYNAMIC_ROUTES: {
        TEST_DYNAMIC: {path: 'test-dynamic'},
        VERIFY_ACCOUNT: {path: 'verify-account'},
        ADDRESS_COUNTRY: {path: 'country', queryParams: ['country']},
        FLAG: {path: 'flag/:reportID/:reportActionID'},
        CONSTANT_PICKER: {path: 'constant-picker', queryParams: ['formType', 'fieldName', 'fieldValue']},
        SPLIT_EXPENSE: {path: 'split-expense/:reportID'},
        SPLIT_EXPENSE_QUERY: {path: 'split-expense-q/:reportID', queryParams: ['currency']},
        SUB_FLOW: {path: 'sub-flow/:subPage?/:action?'},
        TWO_FACTOR_AUTH_ROOT: {path: 'two-factor-auth'},
        TWO_FACTOR_AUTH_VERIFY: {path: 'two-factor-auth/verify'},
    },
}));

type RNGetPathFromStateState = Parameters<typeof RNGetPathFromState>[0];
type NavigationStateTree = RNGetPathFromStateState | PartialState<NavigationState>;
type RouteEntry = NavigationStateTree['routes'][number];
type TestState = Pick<PartialState<NavigationState>, 'routes' | 'index'>;
type TestRouteEntry = TestState['routes'][number];

function buildState(routes: TestRouteEntry[], index?: number): TestState {
    return {
        routes,
        index: index ?? routes.length - 1,
    };
}

function realFindFocusedRoute(s: NavigationStateTree): RouteEntry | undefined {
    let current: NavigationStateTree | undefined = s;
    while (current?.routes?.[current.index ?? 0]?.state != null) {
        current = current.routes[current.index ?? 0].state;
    }
    return current?.routes?.[current?.index ?? 0];
}

const staticBasePaths: Record<string, (params?: RouteEntry['params']) => string> = {
    WalletScreen: () => '/settings/wallet',
    ReportScreen: (params) => `/r/${params && 'reportID' in params && typeof params.reportID === 'string' ? params.reportID : ''}`,
};

describe('getPathFromState', () => {
    const mockRNGetPathFromState = jest.mocked(RNGetPathFromState);

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('should resolve dynamic screen from pattern and params', () => {
        mockRNGetPathFromState.mockImplementation(staticBasePaths.WalletScreen);

        const state = buildState([{name: 'WalletScreen'}, {name: 'TestDynamicScreen'}]);

        const result = getPathFromState(state as PartialState<NavigationState>);

        expect(result).toBe('/settings/wallet/test-dynamic');
    });

    it('does not log an alert for a well-formed path built from a root base', () => {
        // With the root-base join restored, a base screen that resolves to '/' yields '/test-dynamic'
        // (never '//test-dynamic'), so this is a happy path that must not trip the safety-net alert.
        // Regression guard for the AI Features Promo crash (issue #97470).
        mockRNGetPathFromState.mockReturnValue('/');

        const state = buildState([{name: 'StandardScreen'}, {name: 'TestDynamicScreen'}]);

        expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/test-dynamic');
        expect(mockLogAlert).not.toHaveBeenCalled();
    });

    it('normalizes a malformed doubled slash and alerts with the screen name only', () => {
        // If an upstream base ever carries a doubled slash, the safety net collapses it to a single slash
        // (so history.pushState can't throw a SecurityError) and alerts. The alert must carry only the
        // screen name - never the path, which can hold sensitive query params.
        mockRNGetPathFromState.mockReturnValue('//settings');

        const state = buildState([{name: 'StandardScreen'}, {name: 'TestDynamicScreen'}]);

        expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/settings/test-dynamic');
        expect(mockLogAlert).toHaveBeenCalledWith(expect.stringContaining('malformed path'), {screenName: 'TestDynamicScreen'});
    });

    it('should use RN getPathFromState for standard screens', () => {
        const expectedPath = '/standard/path';
        mockRNGetPathFromState.mockReturnValue(expectedPath);

        const state = buildState([{name: 'StandardScreen'}]);
        const result = getPathFromState(state as PartialState<NavigationState>);

        expect(result).toBe(expectedPath);
        expect(mockRNGetPathFromState).toHaveBeenCalledWith(state, expect.anything());
    });

    it('should handle state where no route is focused', () => {
        mockRNGetPathFromState.mockReturnValue('/fallback');

        const state = buildState([{name: 'StandardScreen'}]);
        const result = getPathFromState(state as PartialState<NavigationState>);

        expect(result).toBe('/fallback');
        expect(mockRNGetPathFromState).toHaveBeenCalled();
    });

    describe('dynamic route resolution from pattern and params', () => {
        beforeEach(() => {
            mockRNGetPathFromState.mockImplementation((s) => {
                const route = realFindFocusedRoute(s);
                const builder = staticBasePaths[route?.name ?? ''];
                return builder ? builder(route?.params) : '/unknown';
            });
        });

        it('simple suffix (no params)', () => {
            const state = buildState([{name: 'WalletScreen'}, {name: 'VerifyAccountScreen'}]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/settings/wallet/verify-account');
        });

        it('suffix with params', () => {
            const state = buildState([
                {name: 'ReportScreen', params: {reportID: '123'}},
                {name: 'FlagScreen', params: {reportID: '456', reportActionID: 'abc'}},
            ]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/r/123/flag/456/abc');
        });

        it('suffix with query params', () => {
            const state = buildState([{name: 'WalletScreen'}, {name: 'CountryScreen', params: {country: 'PL'}}]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/settings/wallet/country?country=PL');
        });

        it('suffix with multiple query params', () => {
            const state = buildState([
                {name: 'ReportScreen', params: {reportID: '123'}},
                {name: 'ConstantPickerScreen', params: {formType: 'report', fieldName: 'status', fieldValue: 'open', reportID: '123'}},
            ]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/r/123/constant-picker?formType=report&fieldName=status&fieldValue=open');
        });

        it('suffix with query params config but params missing', () => {
            const state = buildState([{name: 'WalletScreen'}, {name: 'CountryScreen', params: {}}]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/settings/wallet/country');
        });

        it('suffix with partial query params (some present, some missing)', () => {
            const state = buildState([
                {name: 'ReportScreen', params: {reportID: '123'}},
                {name: 'ConstantPickerScreen', params: {formType: 'report', fieldName: 'status'}},
            ]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/r/123/constant-picker?formType=report&fieldName=status');
        });

        it('inner dynamic suffix has path params, outer is simple', () => {
            const state = buildState([
                {name: 'ReportScreen', params: {reportID: '123'}},
                {name: 'FlagScreen', params: {reportID: '456', reportActionID: 'abc'}},
                {name: 'VerifyAccountScreen'},
            ]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/r/123/flag/456/abc/verify-account');
        });

        it('inner dynamic suffix has query params, outer appends suffix', () => {
            const state = buildState([
                {name: 'WalletScreen'},
                {name: 'CountryScreen', params: {country: 'US'}},
                {name: 'ConstantPickerScreen', params: {formType: 'report', fieldName: 'status', fieldValue: 'open'}},
            ]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/settings/wallet/country/constant-picker?country=US&formType=report&fieldName=status&fieldValue=open');
        });

        it('two simple dynamic suffixes, no params on first', () => {
            const state = buildState([{name: 'WalletScreen'}, {name: 'VerifyAccountScreen'}, {name: 'CountryScreen', params: {country: 'US'}}]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/settings/wallet/verify-account/country?country=US');
        });

        it('params + query params stacking', () => {
            const state = buildState([
                {name: 'ReportScreen', params: {reportID: '123'}},
                {name: 'FlagScreen', params: {reportID: '456', reportActionID: 'abc'}},
                {name: 'CountryScreen', params: {country: 'US'}},
            ]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/r/123/flag/456/abc/country?country=US');
        });

        it('three stacked dynamic suffixes', () => {
            const state = buildState([
                {name: 'WalletScreen'},
                {name: 'VerifyAccountScreen'},
                {name: 'CountryScreen', params: {country: 'US'}},
                {name: 'ConstantPickerScreen', params: {formType: 'report', fieldName: 'x'}},
            ]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/settings/wallet/verify-account/country/constant-picker?country=US&formType=report&fieldName=x');
        });

        it('dynamic screen inside a nested navigator', () => {
            const state = buildState([
                {
                    name: 'RHPNavigator',
                    state: buildState([{name: 'WalletScreen'}, {name: 'VerifyAccountScreen'}]),
                },
            ]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/settings/wallet/verify-account');
        });

        it('rebuilds a complete nested state after removing its focused dynamic route', () => {
            // Given full router states at both levels, reducing the RHP must retain its full-state metadata.
            const state = {
                stale: false,
                key: 'root',
                type: 'stack',
                index: 0,
                routeNames: ['RHPNavigator'],
                routes: [
                    {
                        key: 'rhp',
                        name: 'RHPNavigator',
                        params: {source: 'wallet'},
                        state: {
                            stale: false,
                            key: 'rhp-stack',
                            type: 'stack',
                            index: 1,
                            routeNames: ['WalletScreen', 'VerifyAccountScreen'],
                            routes: [
                                {key: 'wallet', name: 'WalletScreen', path: '/settings/wallet'},
                                {key: 'verify', name: 'VerifyAccountScreen'},
                            ],
                        },
                    },
                ],
            } satisfies NavigationState;
            const snapshot = JSON.stringify(state);
            const [rhpRoute] = state.routes;
            const [walletRoute] = rhpRoute.state.routes;
            const reducedState = {
                ...state,
                routes: [
                    {
                        ...rhpRoute,
                        state: {...rhpRoute.state, index: 0, routes: [walletRoute]},
                    },
                ],
            } satisfies NavigationState;

            // When production serialization peels off the dynamic suffix, it must rebuild the nested full state.
            const result = getPathFromState(state);

            // Then RN receives exactly the reduced full tree and the caller's original tree remains intact.
            expect(result).toBe('/settings/wallet/verify-account');
            expect(mockRNGetPathFromState).toHaveBeenCalledTimes(1);
            expect(mockRNGetPathFromState).toHaveBeenCalledWith(reducedState, {});
            expect(JSON.stringify(state)).toBe(snapshot);
        });

        it('removes the focused middle sibling from a complete state and focuses the last survivor', () => {
            // Given a full stack whose dynamic route is in the middle, route order differs from focus order.
            const state = {
                stale: false,
                key: 'root',
                type: 'stack',
                index: 1,
                routeNames: ['WalletScreen', 'FlagScreen', 'ReportScreen'],
                routes: [
                    {key: 'wallet', name: 'WalletScreen', path: '/settings/wallet'},
                    {key: 'flag', name: 'FlagScreen', params: {reportID: '456', reportActionID: 'abc'}},
                    {key: 'report', name: 'ReportScreen', params: {reportID: '123'}, path: '/r/123'},
                ],
            } satisfies NavigationState;
            const snapshot = JSON.stringify(state);
            const [walletRoute, , reportRoute] = state.routes;
            const reducedState = {...state, index: 1, routes: [walletRoute, reportRoute]} satisfies NavigationState;

            // When production serialization removes the focused route, the last remaining sibling supplies the base.
            const result = getPathFromState(state);

            // Then both survivors retain their keys, params and paths and no input state is mutated.
            expect(result).toBe('/r/123/flag/456/abc');
            expect(mockRNGetPathFromState).toHaveBeenCalledTimes(1);
            expect(mockRNGetPathFromState).toHaveBeenCalledWith(reducedState, {});
            expect(JSON.stringify(state)).toBe(snapshot);
        });

        it('two dynamic suffixes inside nested navigator', () => {
            const state = buildState([
                {
                    name: 'RHPNavigator',
                    state: buildState([{name: 'WalletScreen'}, {name: 'VerifyAccountScreen'}, {name: 'CountryScreen', params: {country: 'PL'}}]),
                },
            ]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/settings/wallet/verify-account/country?country=PL');
        });

        it('builds every step of a sub-page flow on the base the flow was opened from', () => {
            // Given a multi-step flow whose second step was pushed on top of its first step
            const state = buildState([
                {name: 'ReportScreen', params: {reportID: '123'}},
                {name: 'SubPageFlowScreen', params: {subPage: 'name'}},
                {name: 'SubPageFlowScreen', params: {subPage: 'job-title'}},
            ]);

            // When the URL is built for the focused step
            const result = getPathFromState(state as PartialState<NavigationState>);

            // Then the earlier step is not added as a layer, so the URL names only the current step
            expect(result).toBe('/r/123/sub-flow/job-title');
        });

        it('still layers a dynamic screen without sub-pages on top of itself', () => {
            // Given a dynamic screen that is allowed to open on top of itself
            const state = buildState([{name: 'WalletScreen'}, {name: 'VerifyAccountScreen'}, {name: 'VerifyAccountScreen'}]);

            // When the URL is built
            const result = getPathFromState(state as PartialState<NavigationState>);

            // Then both copies stay in the URL, because each one is a real layer
            expect(result).toBe('/settings/wallet/verify-account/verify-account');
        });

        it('keeps a dynamic layer that sits between sub-page steps and the base', () => {
            // Given a sub-page flow opened on top of another dynamic screen
            const state = buildState([
                {name: 'WalletScreen'},
                {name: 'VerifyAccountScreen'},
                {name: 'SubPageFlowScreen', params: {subPage: 'name'}},
                {name: 'SubPageFlowScreen', params: {subPage: 'job-title'}},
            ]);

            // When the URL is built for the focused step
            const result = getPathFromState(state as PartialState<NavigationState>);

            // Then only the earlier step is skipped and the other dynamic screen stays in the base
            expect(result).toBe('/settings/wallet/verify-account/sub-flow/job-title');
        });

        it('builds a 2FA step pushed on top of the codes step on the page that started setup', () => {
            // Given the verify step was pushed on top of the codes step, as Download codes does on web
            const state = buildState([{name: 'WalletScreen'}, {name: 'TwoFactorAuthCodesScreen'}, {name: 'TwoFactorAuthVerifyScreen'}]);

            // When the URL is built for the verify step
            const result = getPathFromState(state);

            // Then the codes step is not added as a layer, so the verify step's back path is the page that started setup
            expect(result).toBe('/settings/wallet/two-factor-auth/verify');
        });

        it('only dynamic route, no base (state has single route)', () => {
            const state = buildState([{name: 'VerifyAccountScreen'}]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/verify-account');
        });

        it('trailing slash normalization from base path', () => {
            mockRNGetPathFromState.mockReturnValue('/settings/wallet/');

            const state = buildState([{name: 'WalletScreen'}, {name: 'VerifyAccountScreen'}]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/settings/wallet/verify-account');
        });

        it('params with special characters are encoded', () => {
            const state = buildState([
                {name: 'ReportScreen', params: {reportID: '123'}},
                {name: 'FlagScreen', params: {reportID: 'a/b', reportActionID: 'c&d'}},
            ]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/r/123/flag/a%2Fb/c%26d');
        });

        it('query param values with special characters are encoded', () => {
            const state = buildState([{name: 'WalletScreen'}, {name: 'CountryScreen', params: {country: 'a&b=c'}}]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/settings/wallet/country?country=a%26b%3Dc');
        });

        it('dynamic route with no params at all (params undefined)', () => {
            const state = buildState([{name: 'WalletScreen'}, {name: 'CountryScreen'}]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/settings/wallet/country');
        });
    });

    describe('tab navigator integration (OnyxTabNavigator)', () => {
        beforeEach(() => {
            mockRNGetPathFromState.mockImplementation((s) => {
                const route = realFindFocusedRoute(s);
                const builder = staticBasePaths[route?.name ?? ''];
                return builder ? builder(route?.params) : '/unknown';
            });
        });

        it('appends focused tab path segment when first tab is focused', () => {
            const state = buildState([
                {name: 'WalletScreen'},
                {
                    name: 'SplitExpenseScreen',
                    params: {reportID: '123'},
                    state: buildState([{name: 'AmountTab'}, {name: 'ScanTab'}], 0),
                },
            ]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/settings/wallet/split-expense/123/amount');
        });

        it('appends focused tab path segment when second tab is focused', () => {
            const state = buildState([
                {name: 'WalletScreen'},
                {
                    name: 'SplitExpenseScreen',
                    params: {reportID: '123'},
                    state: buildState([{name: 'AmountTab'}, {name: 'ScanTab'}], 1),
                },
            ]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/settings/wallet/split-expense/123/scan');
        });

        it('omits tab segment when tab-hosting screen has no nested state', () => {
            const state = buildState([{name: 'WalletScreen'}, {name: 'SplitExpenseScreen', params: {reportID: '123'}}]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/settings/wallet/split-expense/123');
        });

        it('tab-hosting screen inside a nested navigator', () => {
            const state = buildState([
                {
                    name: 'RHPNavigator',
                    state: buildState([
                        {name: 'WalletScreen'},
                        {
                            name: 'SplitExpenseScreen',
                            params: {reportID: '789'},
                            state: buildState([{name: 'AmountTab'}, {name: 'ScanTab'}], 1),
                        },
                    ]),
                },
            ]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/settings/wallet/split-expense/789/scan');
        });

        it('tab-hosting screen is the only route (no base)', () => {
            const state = buildState([
                {
                    name: 'SplitExpenseScreen',
                    params: {reportID: '42'},
                    state: buildState([{name: 'AmountTab'}, {name: 'ScanTab'}], 0),
                },
            ]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/split-expense/42/amount');
        });

        it('tab segment is placed before query params when the tab-host screen has query params', () => {
            const state = buildState([
                {name: 'WalletScreen'},
                {
                    name: 'SplitExpenseQueryScreen',
                    params: {reportID: '123', currency: 'USD'},
                    state: buildState([{name: 'AmountTab'}, {name: 'ScanTab'}], 1),
                },
            ]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/settings/wallet/split-expense-q/123/scan?currency=USD');
        });

        it('popFocusedRoute treats tab-hosting screen as a leaf (removes whole screen, not individual tab)', () => {
            const state = buildState([
                {name: 'WalletScreen'},
                {
                    name: 'SplitExpenseScreen',
                    params: {reportID: '123'},
                    state: buildState([{name: 'AmountTab'}, {name: 'ScanTab'}], 0),
                },
                {name: 'VerifyAccountScreen'},
            ]);

            expect(getPathFromState(state as PartialState<NavigationState>)).toBe('/settings/wallet/split-expense/123/amount/verify-account');
        });
    });
});
