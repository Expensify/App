import {
    areNamesAndParamsEqual,
    getActiveScreenInRoute,
    getMatchingFullScreenRouteParams,
    isNavigatingToReportActionWithinSameReport,
    isSwitchingTabsWithinTabNavigator,
    shouldChangeToMatchingFullScreen,
} from '@libs/Navigation/helpers/linkTo';
import type {NavigationPartialRoute, RootNavigatorParamList} from '@libs/Navigation/types';

import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import type {NavigationState, PartialState} from '@react-navigation/native';

import createMock from '../utils/createMock';

function makeRootState(routes: Array<{name: keyof RootNavigatorParamList; key?: string}>): NavigationState<RootNavigatorParamList> {
    return createMock<NavigationState<RootNavigatorParamList>>({
        routes: routes.map((r, i) => ({name: r.name, key: r.key ?? `k-${i}`, params: undefined})),
        index: routes.length - 1,
        key: 'root',
        routeNames: routes.map((r) => r.name),
        stale: false,
        type: 'stack',
    });
}

function makePartialState(routes: Array<{name: keyof RootNavigatorParamList}>): PartialState<NavigationState<RootNavigatorParamList>> {
    return createMock<PartialState<NavigationState<RootNavigatorParamList>>>({
        routes: routes.map((r) => ({name: r.name})),
    });
}

describe('areNamesAndParamsEqual', () => {
    it.each([
        [NAVIGATORS.REPORTS_SPLIT_NAVIGATOR, NAVIGATORS.CONCIERGE_SPLIT_NAVIGATOR],
        [NAVIGATORS.CONCIERGE_SPLIT_NAVIGATOR, NAVIGATORS.REPORTS_SPLIT_NAVIGATOR],
    ])('does not suppress a report redirect from %s to %s', (currentNavigator, targetNavigator) => {
        // Given the same report leaf under different tabs
        const reportRoute = {name: SCREENS.REPORT, params: {reportID: '123'}};
        const current = createMock<NavigationState>({
            routes: [{name: currentNavigator, state: {routes: [reportRoute]}}],
        });
        const target = createMock<PartialState<NavigationState>>({
            routes: [{name: targetNavigator, state: {routes: [reportRoute]}}],
        });

        // When linkTo checks whether navigation would be redundant
        const isSameRoute = areNamesAndParamsEqual(current, target);

        // Then the different navigator requires navigation even though the report is the same
        expect(isSameRoute).toBe(false);
    });

    it('recognizes the same report in an initialized tab and a partial target state', () => {
        // Given a focused report after another report in the same tab
        const params = {reportID: '123'};
        const current = createMock<NavigationState>({
            index: 0,
            routes: [
                {
                    name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR,
                    state: {
                        index: 1,
                        routes: [{name: SCREENS.INBOX}, {name: SCREENS.REPORT, params}],
                    },
                },
            ],
        });
        const target = createMock<PartialState<NavigationState>>({
            routes: [
                {
                    name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR,
                    state: {routes: [{name: SCREENS.REPORT, params}]},
                },
            ],
        });

        // When the partial target omits its indexes
        const isSameRoute = areNamesAndParamsEqual(current, target);

        // Then identical navigation is still suppressed
        expect(isSameRoute).toBe(true);
    });
});

describe('isSwitchingTabsWithinTabNavigator', () => {
    it('returns true when both last full-screen routes are TAB_NAVIGATOR', () => {
        const current = makeRootState([{name: NAVIGATORS.TAB_NAVIGATOR}]);
        const target = makePartialState([{name: NAVIGATORS.TAB_NAVIGATOR}]);
        expect(isSwitchingTabsWithinTabNavigator(current, target)).toBe(true);
    });

    it('returns false when only current is TAB_NAVIGATOR', () => {
        const current = makeRootState([{name: NAVIGATORS.TAB_NAVIGATOR}]);
        const target = makePartialState([{name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR}]);
        expect(isSwitchingTabsWithinTabNavigator(current, target)).toBe(false);
    });

    it('returns false when neither has TAB_NAVIGATOR', () => {
        const current = makeRootState([{name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR}]);
        const target = makePartialState([{name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR}]);
        expect(isSwitchingTabsWithinTabNavigator(current, target)).toBe(false);
    });

    it('returns true when TAB_NAVIGATOR is last full-screen among mixed routes', () => {
        const current = makeRootState([{name: NAVIGATORS.TAB_NAVIGATOR}, {name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR}]);
        const target = makePartialState([{name: NAVIGATORS.TAB_NAVIGATOR}]);
        // TAB_NAVIGATOR is the last full-screen in current (RHP is not full-screen)
        expect(isSwitchingTabsWithinTabNavigator(current, target)).toBe(true);
    });

    it('returns false when target state has no routes', () => {
        const current = makeRootState([{name: NAVIGATORS.TAB_NAVIGATOR}]);
        const target = createMock<PartialState<NavigationState<RootNavigatorParamList>>>({routes: undefined});
        expect(isSwitchingTabsWithinTabNavigator(current, target)).toBe(false);
    });
});

describe('getActiveScreenInRoute', () => {
    it('returns tab at state.index for TAB_NAVIGATOR route', () => {
        const route: NavigationPartialRoute = {
            name: NAVIGATORS.TAB_NAVIGATOR,
            state: {
                routes: [{name: SCREENS.HOME}, {name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR}],
                index: 1,
            },
        };
        expect(getActiveScreenInRoute(route)).toBe(NAVIGATORS.REPORTS_SPLIT_NAVIGATOR);
    });

    it('falls back to index 0 when state.index is undefined', () => {
        const route: NavigationPartialRoute = {
            name: NAVIGATORS.TAB_NAVIGATOR,
            state: {
                routes: [{name: SCREENS.HOME}, {name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR}],
            },
        };
        expect(getActiveScreenInRoute(route)).toBe(SCREENS.HOME);
    });

    it('returns last nested route name for non-TAB routes', () => {
        const route: NavigationPartialRoute = {
            name: NAVIGATORS.SETTINGS_SPLIT_NAVIGATOR,
            state: {
                routes: [{name: SCREENS.SETTINGS.ROOT}, {name: SCREENS.SETTINGS.PROFILE.ROOT}],
            },
        };
        expect(getActiveScreenInRoute(route)).toBe(SCREENS.SETTINGS.PROFILE.ROOT);
    });

    it('returns undefined when route has no state and is not TAB', () => {
        const route: NavigationPartialRoute = {
            name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR,
        };
        expect(getActiveScreenInRoute(route)).toBeUndefined();
    });

    it('returns undefined for non-TAB route with empty routes array', () => {
        const route: NavigationPartialRoute = {
            name: NAVIGATORS.SETTINGS_SPLIT_NAVIGATOR,
            state: {routes: []},
        };
        expect(getActiveScreenInRoute(route)).toBeUndefined();
    });

    it('returns undefined for TAB_NAVIGATOR route with empty routes array', () => {
        const route: NavigationPartialRoute = {
            name: NAVIGATORS.TAB_NAVIGATOR,
            state: {routes: [], index: 0},
        };
        expect(getActiveScreenInRoute(route)).toBeUndefined();
    });
});

describe('getMatchingFullScreenRouteParams', () => {
    it('returns the route params when there is no nested route', () => {
        const route: NavigationPartialRoute = {name: NAVIGATORS.WORKSPACE_NAVIGATOR, params: {policyID: '1'}};

        expect(getMatchingFullScreenRouteParams(route)).toEqual({policyID: '1'});
    });

    it('omits state when the last route has none', () => {
        const route: NavigationPartialRoute = {
            name: NAVIGATORS.WORKSPACE_NAVIGATOR,
            state: {index: 0, routes: [{name: SCREENS.WORKSPACE.INITIAL, params: {policyID: '1'}}]},
        };

        expect(getMatchingFullScreenRouteParams(route)).toEqual({screen: SCREENS.WORKSPACE.INITIAL, params: {policyID: '1'}});
    });

    it('preserves the nested split state when building an initialized workspace background', () => {
        const splitState = {
            routes: [
                {name: SCREENS.WORKSPACE.INITIAL, params: {policyID: '1'}},
                {name: SCREENS.WORKSPACE.DISTANCE_RATES, params: {policyID: '1'}},
            ],
            index: 1,
        };
        const route: NavigationPartialRoute = {
            name: NAVIGATORS.WORKSPACE_NAVIGATOR,
            state: {
                routes: [{name: SCREENS.WORKSPACES_LIST}, {name: NAVIGATORS.WORKSPACE_SPLIT_NAVIGATOR, state: splitState}],
                index: 1,
            },
        };

        expect(getMatchingFullScreenRouteParams(route)).toEqual({
            screen: NAVIGATORS.WORKSPACE_SPLIT_NAVIGATOR,
            params: {state: splitState},
        });
    });
});

describe('shouldChangeToMatchingFullScreen', () => {
    it('returns true when names differ', () => {
        const result = shouldChangeToMatchingFullScreen({name: 'SomeRHPScreen', key: 'k1'}, {name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR}, {name: NAVIGATORS.SETTINGS_SPLIT_NAVIGATOR});
        expect(result).toBe(true);
    });

    it('returns false when names are the same and active screens match', () => {
        const tabState = {
            routes: [{name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR}],
            index: 0,
        };
        const result = shouldChangeToMatchingFullScreen(
            {name: 'SomeRHPScreen', key: 'k1'},
            {name: NAVIGATORS.TAB_NAVIGATOR, state: tabState},
            {name: NAVIGATORS.TAB_NAVIGATOR, state: tabState},
        );
        expect(result).toBe(false);
    });

    it('returns true when both TAB_NAVIGATOR but active tabs differ', () => {
        const matchingState = {
            routes: [{name: NAVIGATORS.SETTINGS_SPLIT_NAVIGATOR}],
            index: 0,
        };
        const lastState = {
            routes: [{name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR}],
            index: 0,
        };
        const result = shouldChangeToMatchingFullScreen(
            {name: 'SomeRHPScreen', key: 'k1'},
            {name: NAVIGATORS.TAB_NAVIGATOR, state: matchingState},
            {name: NAVIGATORS.TAB_NAVIGATOR, state: lastState},
        );
        expect(result).toBe(true);
    });

    it('returns false when same name and not TAB_NAVIGATOR', () => {
        const result = shouldChangeToMatchingFullScreen({name: 'SomeOtherScreen', key: 'k1'}, {name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR}, {name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR});
        expect(result).toBe(false);
    });

    it('returns false when both TAB_NAVIGATOR without state (both active screens undefined)', () => {
        const result = shouldChangeToMatchingFullScreen({name: 'SomeRHPScreen', key: 'k1'}, {name: NAVIGATORS.TAB_NAVIGATOR}, {name: NAVIGATORS.TAB_NAVIGATOR});
        expect(result).toBe(false);
    });
});

describe('isNavigatingToReportActionWithinSameReport', () => {
    it('returns true when linking from a report to one of its report actions', () => {
        const currentRoute: NavigationPartialRoute = {
            name: SCREENS.REPORT,
            params: {
                reportID: 111,
            },
        };
        const newRoute: NavigationPartialRoute = {
            name: SCREENS.REPORT,
            params: {
                reportID: 111,
                reportActionID: 222,
            },
        };

        expect(isNavigatingToReportActionWithinSameReport(currentRoute, newRoute)).toBe(true);
    });

    it('returns true when linking between report actions in the same report', () => {
        const currentRoute: NavigationPartialRoute = {
            name: SCREENS.REPORT,
            params: {
                reportID: 111,
                reportActionID: 222,
            },
        };
        const newRoute: NavigationPartialRoute = {
            name: SCREENS.REPORT,
            params: {
                reportID: 111,
                reportActionID: 333,
            },
        };

        expect(isNavigatingToReportActionWithinSameReport(currentRoute, newRoute)).toBe(true);
    });

    it('returns false when linking to the same report action', () => {
        const currentRoute: NavigationPartialRoute = {
            name: SCREENS.REPORT,
            params: {
                reportID: 111,
                reportActionID: 333,
            },
        };
        const newRoute: NavigationPartialRoute = {
            name: SCREENS.REPORT,
            params: {
                reportID: 111,
                reportActionID: 333,
            },
        };

        expect(isNavigatingToReportActionWithinSameReport(currentRoute, newRoute)).toBe(false);
    });

    it('returns false when screens change', () => {
        const currentRoute: NavigationPartialRoute = {
            name: SCREENS.REPORT,
            params: {
                reportID: 111,
                reportActionID: 333,
            },
        };
        const newRoute: NavigationPartialRoute = {
            name: SCREENS.HOME,
            params: {
                reportID: 111,
                reportActionID: 444,
            },
        };

        expect(isNavigatingToReportActionWithinSameReport(currentRoute, newRoute)).toBe(false);
    });
});
