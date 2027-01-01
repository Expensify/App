import {renderHook} from '@testing-library/react-native';

import useNetwork from '@hooks/useNetwork';
import usePermissions from '@hooks/usePermissions';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import {getFlatNavTabHostRouteName} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/nativeTabItemUtils';
import useNativeFlatNavSearchSection from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useNativeFlatNavSearchSection';
import useNativeTabNavigator from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useNativeTabNavigator';
import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import {getSearchTabEmptyStateSectionID, getSearchTabSearchKey} from '@libs/Navigation/FlatNav/searchTabRouteUtils';
import type {FlatNavSectionID} from '@libs/Navigation/FlatNav/types';
import type {TabNavigatorParamList} from '@libs/Navigation/types';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {buildCannedSearchQuery, buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import type {NavigationAction, Router, TabNavigationState} from '@react-navigation/native';

import {CommonActions, TabActions, TabRouter} from '@react-navigation/native';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const mockInboxDotColor = '#00ff00';
const mockWorkspacesDotColor = '#ff0000';
const SAVED_SEARCH_ID = '123';
const SAVED_SEARCH_KEY: SearchKey = `${CONST.SEARCH.SAVED_SEARCH_PREFIX}${SAVED_SEARCH_ID}`;

jest.mock('@react-navigation/native', () => {
    const actual = jest.requireActual<Record<string, unknown>>('@react-navigation/native');
    return {
        ...actual,
        useNavigation: () => ({getParent: () => undefined}),
        useRoute: () => ({key: 'tab-navigator-route'}),
        useNavigationState: (selector: (state: unknown) => unknown) => selector({index: 0, routes: [{key: 'tab-navigator-route', name: 'TabNavigator'}]}),
    };
});
jest.mock('@hooks/useNetwork', () => jest.fn());
jest.mock('@hooks/usePermissions', () => jest.fn());
jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
jest.mock('@hooks/useLocalize', () => () => ({translate: (path: string) => path}));
jest.mock('@hooks/useInboxTabIndicatorStatus', () => () => ({indicatorColor: mockInboxDotColor}));
jest.mock('@hooks/useWorkspacesTabIndicatorStatus', () => () => ({indicatorColor: mockWorkspacesDotColor, status: 'hasPolicyErrors'}));
jest.mock('@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useIsWorkspacesTabRestored', () => () => false);

const DEFAULT_ROUTE_NAMES = [
    SCREENS.HOME,
    NAVIGATORS.REPORTS_SPLIT_NAVIGATOR,
    NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR,
    SCREENS.INSIGHTS,
    NAVIGATORS.WORKSPACE_NAVIGATOR,
    NAVIGATORS.SETTINGS_SPLIT_NAVIGATOR,
];

const FLAT_NAV_ROUTE_NAMES = [
    SCREENS.HOME,
    NAVIGATORS.REPORTS_SPLIT_NAVIGATOR,
    SCREENS.NATIVE_TAB_ITEM.EXPENSES,
    SCREENS.NATIVE_TAB_ITEM.REPORTS,
    SCREENS.NATIVE_TAB_ITEM.MORE,
    NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR,
    SCREENS.INSIGHTS,
    NAVIGATORS.WORKSPACE_NAVIGATOR,
    NAVIGATORS.SETTINGS_SPLIT_NAVIGATOR,
];

function mockFlatNav({isBetaEnabled, shouldUseNarrowLayout}: {isBetaEnabled: boolean; shouldUseNarrowLayout: boolean}) {
    jest.mocked(usePermissions).mockReturnValue(createMock<ReturnType<typeof usePermissions>>({isBetaEnabled: (beta) => isBetaEnabled && beta === CONST.BETAS.FLAT_NAV}));
    jest.mocked(useResponsiveLayout).mockReturnValue(createMock<ReturnType<typeof useResponsiveLayout>>({shouldUseNarrowLayout}));
}

function buildRouterOptions(routeNames: string[]) {
    return {routeNames, routeParamList: {}, routeGetIdList: {}};
}

beforeAll(() => {
    Onyx.init({keys: ONYXKEYS});
});

beforeEach(async () => {
    mockFlatNav({isBetaEnabled: true, shouldUseNarrowLayout: true});
    jest.mocked(useNetwork).mockReturnValue({isOffline: false});
    await Onyx.clear();
});

describe('useNativeTabNavigator', () => {
    it.each([
        {
            isFlatNavTabBarEnabled: false,
            expectedTabLabels: {
                [SCREENS.HOME]: 'common.home',
                [NAVIGATORS.REPORTS_SPLIT_NAVIGATOR]: 'common.inbox',
                [NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR]: 'common.spend',
                [SCREENS.INSIGHTS]: 'common.insights',
                [NAVIGATORS.WORKSPACE_NAVIGATOR]: 'common.workspacesTabTitle',
            },
            expectedDotColors: {[NAVIGATORS.REPORTS_SPLIT_NAVIGATOR]: mockInboxDotColor, [NAVIGATORS.WORKSPACE_NAVIGATOR]: mockWorkspacesDotColor},
        },
        {
            isFlatNavTabBarEnabled: true,
            expectedTabLabels: {
                [SCREENS.HOME]: 'common.home',
                [NAVIGATORS.REPORTS_SPLIT_NAVIGATOR]: 'common.inbox',
                [SCREENS.NATIVE_TAB_ITEM.EXPENSES]: 'common.expenses',
                [SCREENS.NATIVE_TAB_ITEM.REPORTS]: 'common.reports',
                [SCREENS.NATIVE_TAB_ITEM.MORE]: 'common.more',
            },
            expectedDotColors: {[NAVIGATORS.REPORTS_SPLIT_NAVIGATOR]: mockInboxDotColor, [SCREENS.NATIVE_TAB_ITEM.MORE]: mockWorkspacesDotColor},
        },
    ])('labels exactly the five items of the bar with the flat nav bar $isFlatNavTabBarEnabled', ({isFlatNavTabBarEnabled, expectedTabLabels, expectedDotColors}) => {
        // Given the bar with or without the flat nav items

        // When the native tab navigator is configured
        const {result} = renderHook(() => useNativeTabNavigator({isFlatNavTabBarEnabled}));

        // Then only the five items in the bar get a label, since iOS sizes each label by the number of labels and a tab
        // without a label has no item
        expect(result.current.tabLabels).toEqual(expectedTabLabels);
        // And the Workspaces dot sits on the item Workspaces is reached from
        expect(result.current.dotColors).toEqual(expectedDotColors);
    });

    it('never focuses a placeholder, whatever navigates to it', () => {
        // Given the tab router with the flat nav routes, focused on Home
        const {result} = renderHook(() => useNativeTabNavigator({isFlatNavTabBarEnabled: true}));
        // The router reads route names only, so the param list it is typed with does not matter here.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        const originalRouter = TabRouter({backBehavior: 'fullHistory'}) as unknown as Router<TabNavigationState<TabNavigatorParamList>, NavigationAction>;
        const router = {...originalRouter, ...result.current.tabRouterOverride(originalRouter)};
        const options = buildRouterOptions(FLAT_NAV_ROUTE_NAMES);
        const state = originalRouter.getInitialState(options);

        // When the native bar navigates to the Expenses placeholder and something jumps to More
        const afterNavigate = router.getStateForAction(state, CommonActions.navigate(SCREENS.NATIVE_TAB_ITEM.EXPENSES), options);
        const afterJump = router.getStateForAction(state, TabActions.jumpTo(SCREENS.NATIVE_TAB_ITEM.MORE), options);
        // And something navigates to Inbox
        const afterInbox = router.getStateForAction(state, CommonActions.navigate(NAVIGATORS.REPORTS_SPLIT_NAVIGATOR), options);

        // Then the placeholders are swallowed with the state left as it is, so they are never focused nor in the history,
        // while every other navigation still works
        expect(afterNavigate).toBe(state);
        expect(afterJump).toBe(state);
        expect(afterInbox?.routes.at(afterInbox.index ?? 0)?.name).toBe(NAVIGATORS.REPORTS_SPLIT_NAVIGATOR);
    });
});

describe('useNativeFlatNavSearchSection', () => {
    type SearchSectionCase = {
        description: string;
        searchKey: SearchKey | undefined;
        isSearchFocused: boolean;
        storedSearchKey?: typeof CONST.SEARCH.SEARCH_KEYS.REPORTS;
        expectedSection: FlatNavSectionID | undefined;
    };

    const searchSectionCases: SearchSectionCase[] = [
        {description: 'takes the section of the shown search', searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES, isSearchFocused: true, expectedSection: FLAT_NAV.SECTION.EXPENSES},
        {description: 'takes the section of a to-do search', searchKey: CONST.SEARCH.SEARCH_KEYS.APPROVE, isSearchFocused: true, expectedSection: FLAT_NAV.SECTION.REPORTS},
        {
            description: 'takes Saved for a saved search',
            searchKey: SAVED_SEARCH_KEY,
            isSearchFocused: true,
            expectedSection: FLAT_NAV.SECTION.SAVED,
        },
        {
            description: 'takes the section of the stored search before Search is shown',
            searchKey: undefined,
            isSearchFocused: false,
            storedSearchKey: CONST.SEARCH.SEARCH_KEYS.REPORTS,
            expectedSection: FLAT_NAV.SECTION.REPORTS,
        },
        {
            description: 'takes the section of the search Search moves to before it shows as shown',
            searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES,
            isSearchFocused: false,
            storedSearchKey: CONST.SEARCH.SEARCH_KEYS.REPORTS,
            expectedSection: FLAT_NAV.SECTION.EXPENSES,
        },
        {
            description: 'ignores the stored search once Search is shown',
            searchKey: undefined,
            isSearchFocused: true,
            storedSearchKey: CONST.SEARCH.SEARCH_KEYS.REPORTS,
            expectedSection: undefined,
        },
    ];

    it.each(searchSectionCases)('$description', async ({searchKey, isSearchFocused, storedSearchKey, expectedSection}) => {
        // Given the stored search Search opens on first
        if (storedSearchKey) {
            await Onyx.set(ONYXKEYS.REPORT_NAVIGATION_LAST_SEARCH_QUERY, {
                queryJSON: buildSearchQueryJSON(buildCannedSearchQuery({type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT})),
                searchKey: storedSearchKey,
            });
        }

        // When the section of the search the Search tab route has is resolved
        const {result} = renderHook(() => useNativeFlatNavSearchSection({isSearchFocused}));
        await waitForBatchedUpdates();

        // Then it is the section the bar highlights: the stored search only while Search has no search key and was not
        // shown, so Search does not move to another item when it mounts, a search key the route already has even before
        // Search shows as shown, so the bar does not select the previous item, and Saved for any saved search, since
        // the Saved section is always listed
        expect(result.current(searchKey)).toBe(expectedSection);
    });

    it('resolves Bills search keys to the Bills section only when the user has the newDotBillPay beta and a bill', async () => {
        // Given a user without the newDotBillPay beta and with no bill reports
        const {result, rerender} = renderHook(() => useNativeFlatNavSearchSection({isSearchFocused: true}));
        await waitForBatchedUpdates();

        // When Bills search keys are resolved
        // Then they return undefined so More is not highlighted while Bills is hidden
        expect(result.current(CONST.SEARCH.SEARCH_KEYS.BILLS)).toBeUndefined();
        expect(result.current(CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE)).toBeUndefined();
        expect(result.current(CONST.SEARCH.SEARCH_KEYS.BILLS_PAY)).toBeUndefined();

        // When the newDotBillPay beta is enabled and a bill report exists
        jest.mocked(usePermissions).mockReturnValue(
            createMock<ReturnType<typeof usePermissions>>({
                isBetaEnabled: (beta) => beta === CONST.BETAS.FLAT_NAV || beta === CONST.BETAS.NEW_DOT_BILL_PAY,
            }),
        );
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}bill1`, {
            reportID: 'bill1',
            type: CONST.REPORT.TYPE.BILL,
        });
        rerender({});
        await waitForBatchedUpdates();

        // Then all three Bills search keys resolve to the Bills section
        expect(result.current(CONST.SEARCH.SEARCH_KEYS.BILLS)).toBe(FLAT_NAV.SECTION.BILLS);
        expect(result.current(CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE)).toBe(FLAT_NAV.SECTION.BILLS);
        expect(result.current(CONST.SEARCH.SEARCH_KEYS.BILLS_PAY)).toBe(FLAT_NAV.SECTION.BILLS);
    });

    it('stays idle on background report writes off Search when the stored search key is not Bills', async () => {
        // Given a newDotBillPay beta user mounted off Search with a non-Bills stored search key
        jest.mocked(usePermissions).mockReturnValue(
            createMock<ReturnType<typeof usePermissions>>({
                isBetaEnabled: (beta) => beta === CONST.BETAS.FLAT_NAV || beta === CONST.BETAS.NEW_DOT_BILL_PAY,
            }),
        );
        let renderCount = 0;
        const {result} = renderHook(() => {
            renderCount++;
            return useNativeFlatNavSearchSection({isSearchFocused: false});
        });
        await waitForBatchedUpdates();
        const renderCountAfterMount = renderCount;

        // When a bill report write arrives while Search stays unfocused
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}bill1`, {
            reportID: 'bill1',
            type: CONST.REPORT.TYPE.BILL,
        });
        await waitForBatchedUpdates();

        // Then the hook neither re-renders nor resolves Bills, proving the Bills watcher stays idle until Search focuses or restores a Bills key
        expect(renderCount).toBe(renderCountAfterMount);
        expect(result.current(CONST.SEARCH.SEARCH_KEYS.BILLS)).toBeUndefined();
    });

    it('resolves a stored Bills search key off Search before Search has been shown', async () => {
        // Given a newDotBillPay beta user with a bill report and a Bills search stored as the last Search tab query
        jest.mocked(usePermissions).mockReturnValue(
            createMock<ReturnType<typeof usePermissions>>({
                isBetaEnabled: (beta) => beta === CONST.BETAS.FLAT_NAV || beta === CONST.BETAS.NEW_DOT_BILL_PAY,
            }),
        );
        await Onyx.set(ONYXKEYS.REPORT_NAVIGATION_LAST_SEARCH_QUERY, {
            queryJSON: buildSearchQueryJSON(buildCannedSearchQuery({type: CONST.SEARCH.DATA_TYPES.BILL})),
            searchKey: CONST.SEARCH.SEARCH_KEYS.BILLS,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}bill1`, {
            reportID: 'bill1',
            type: CONST.REPORT.TYPE.BILL,
        });
        await waitForBatchedUpdates();

        // When the hook mounts off Search before Search has been shown
        const {result} = renderHook(() => useNativeFlatNavSearchSection({isSearchFocused: false}));
        await waitForBatchedUpdates();

        // Then it activates the Bills watcher to resolve the stored Bills placeholder
        expect(result.current(undefined)).toBe(FLAT_NAV.SECTION.BILLS);
    });
});

describe('Search tab route with the Saved empty state', () => {
    const searchRootRoute = {key: 'root', name: SCREENS.SEARCH.ROOT, params: {q: 'type:expense', searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES}};
    const savedEmptyRoute = {key: 'saved-empty', name: SCREENS.SEARCH.SAVED_EMPTY};

    it('reports no search key while the empty state covers a search', () => {
        // Given the Saved empty state opened over the Expenses search
        const searchTabRoute = {state: {index: 1, routes: [searchRootRoute, savedEmptyRoute]}};

        // When the search key and the page on top are read
        // Then the Expenses search under it is not reported, so a press on Expenses still opens Expenses
        expect(getSearchTabEmptyStateSectionID(searchTabRoute)).toBe(FLAT_NAV.SECTION.SAVED);
        expect(getSearchTabSearchKey(searchTabRoute)).toBeUndefined();
    });

    it('reports the search key once the user goes back to the search', () => {
        // Given the Expenses search on top of the stack
        const searchTabRoute = {state: {index: 0, routes: [searchRootRoute, savedEmptyRoute]}};

        // When the search key and the page on top are read
        // Then the Expenses search is reported again
        expect(getSearchTabEmptyStateSectionID(searchTabRoute)).toBeUndefined();
        expect(getSearchTabSearchKey(searchTabRoute)).toBe(CONST.SEARCH.SEARCH_KEYS.EXPENSES);
    });

    it('reads a cold start state without an index', () => {
        // Given a deep link to the Saved empty state, whose partial state has no index
        const searchTabRoute = {state: {routes: [savedEmptyRoute]}};

        // When the page on top is read
        // Then it is the Saved empty state, the last route of the partial state
        expect(getSearchTabEmptyStateSectionID(searchTabRoute)).toBe(FLAT_NAV.SECTION.SAVED);
    });
});

describe('getFlatNavTabHostRouteName', () => {
    it.each([
        [NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, FLAT_NAV.SECTION.EXPENSES, SCREENS.NATIVE_TAB_ITEM.EXPENSES],
        [NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, FLAT_NAV.SECTION.REPORTS, SCREENS.NATIVE_TAB_ITEM.REPORTS],
        [NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, FLAT_NAV.SECTION.ACCOUNTING, SCREENS.NATIVE_TAB_ITEM.MORE],
        [NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, undefined, SCREENS.NATIVE_TAB_ITEM.EXPENSES],
        [NAVIGATORS.SETTINGS_SPLIT_NAVIGATOR, undefined, undefined],
    ])('draws %s with the section %s inside %s', (routeName, sectionID, expectedHostRouteName) => {
        // Given a hidden tab route and the section of the search Search shows

        // When its host is resolved
        const hostRouteName = getFlatNavTabHostRouteName(routeName, sectionID);

        // Then Search is drawn inside the placeholder of its section, Expenses with no section, and Account, which has no
        // slot, inside no placeholder
        expect(hostRouteName).toBe(expectedHostRouteName);
    });
});

describe('TabRouter with placeholders registered by the beta', () => {
    it('rehydrates a deep link state built for the six tabs with the placeholders added', () => {
        // Given a partial state with the six tabs of TAB_SCREENS focused on Workspaces, as getAdaptedStateFromPath builds it
        const router = TabRouter({backBehavior: 'fullHistory'});
        const partialState = {index: 4, routes: DEFAULT_ROUTE_NAMES.map((name) => ({name}))};

        // When it is rehydrated with the beta on
        const state = router.getRehydratedState(partialState, buildRouterOptions(FLAT_NAV_ROUTE_NAMES));

        // Then Workspaces is still the focused tab, so the placeholders inserted before it do not shift the focus
        expect(state.routes.at(state.index)?.name).toBe(NAVIGATORS.WORKSPACE_NAVIGATOR);
        expect(state.routes.map((route) => route.name)).toEqual(FLAT_NAV_ROUTE_NAMES);
    });
});
