import {act, render} from '@testing-library/react-native';

import type {ParamListBase, TabNavigationState} from '@react-navigation/native';
import type {StyleProp, ViewStyle} from 'react-native';

import {NativeBottomTabView} from '@react-navigation/bottom-tabs/unstable';
import {DefaultTheme, ThemeProvider} from '@react-navigation/native';
import React, {useContext, useEffect} from 'react';
import {Platform, StyleSheet} from 'react-native';

type NativeBottomTabViewProps = Parameters<typeof NativeBottomTabView>[0];

type MockTabsHostProps = {
    navStateRequest: {selectedScreenKey: string; baseProvenance?: number};
    tabBarItemSelectionHidden?: boolean;
    tabBarItemOrder?: string[];
    onTabSelected: (event: {nativeEvent: {selectedScreenKey: string; provenance: number; actionOrigin: string}}) => void;
    onTabSelectionPrevented: (event: {nativeEvent: {selectedScreenKey: string; provenance: number; preventedScreenKey: string}}) => void;
    children: React.ReactNode;
};

type MockTabsScreenProps = {
    screenKey: string;
    hostedContentSourceScreenKey?: string;
    interceptsPreventedSelectionTaps?: boolean;
    title?: string;
    preventNativeSelection?: boolean;
    specialEffects?: {repeatedTabSelection?: {popToRoot?: boolean; scrollToTop?: boolean}};
    children: React.ReactNode;
};

// The published types describe the web stub, which renders nothing. Jest resolves the native view.
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
const NativeTabView = NativeBottomTabView as unknown as React.ComponentType<NativeBottomTabViewProps>;

// Each mounted native tab, and each mounted tab content as `<route key>@<native tab it is drawn inside>`, in mount order
const mockNativeTabMounts: string[] = [];
const contentMounts: string[] = [];
let mockLatestHostProps: MockTabsHostProps | undefined;
const mockLatestScreenProps = new Map<string, MockTabsScreenProps>();

jest.mock('react-native-screens', () => {
    const {useEffect: mockUseEffect, createContext, createElement} = jest.requireActual<typeof React>('react');
    const mockNativeTabContext = createContext<string | undefined>(undefined);

    function Host(props: MockTabsHostProps) {
        mockLatestHostProps = props;
        return props.children;
    }

    function Screen(props: MockTabsScreenProps) {
        const {screenKey, children} = props;
        mockLatestScreenProps.set(screenKey, props);
        mockUseEffect(() => {
            mockNativeTabMounts.push(screenKey);
        }, []);
        return createElement(mockNativeTabContext.Provider, {value: screenKey}, children);
    }

    return {Tabs: {Host, Screen}, mockNativeTabContext};
});

function TabContent({routeKey}: {routeKey: string}) {
    const nativeTab = useContext(jest.requireMock<{mockNativeTabContext: React.Context<string | undefined>}>('react-native-screens').mockNativeTabContext);
    useEffect(() => {
        contentMounts.push(`${routeKey}@${nativeTab}`);
    }, [routeKey, nativeTab]);
    return null;
}

function buildTabState(inboxKey: string): TabNavigationState<ParamListBase> {
    return {
        type: 'tab',
        key: 'tab',
        index: 0,
        stale: false,
        routeNames: ['Inbox', 'Spend'],
        routes: [
            {name: 'Inbox', key: inboxKey},
            {name: 'Spend', key: 'Spend-key'},
        ],
        history: [{type: 'route', key: inboxKey}],
        preloadedRouteKeys: [],
    };
}

// Account focused with no item in the native bar, as with the Insights beta
function buildHiddenAccountTabState(): TabNavigationState<ParamListBase> {
    return {
        type: 'tab',
        key: 'tab',
        index: 1,
        stale: false,
        routeNames: ['Inbox', 'Account'],
        routes: [
            {name: 'Inbox', key: 'Inbox-key'},
            {name: 'Account', key: 'Account-key'},
        ],
        history: [{type: 'route', key: 'Account-key'}],
        preloadedRouteKeys: [],
    };
}

// Flat nav: Spend hidden and drawn in the Expenses placeholder, Workspaces hidden and drawn in More, Account hidden with
// no host. Reports is a placeholder Spend can name as its host instead.
function buildFlatNavTabState(focusedRouteName: string): TabNavigationState<ParamListBase> {
    const routeNames = ['Inbox', 'Expenses', 'Reports', 'More', 'Spend', 'Workspaces', 'Account'];
    return {
        type: 'tab',
        key: 'tab',
        index: routeNames.indexOf(focusedRouteName),
        stale: false,
        routeNames,
        routes: routeNames.map((name) => ({name, key: `${name}-key`})),
        history: [{type: 'route', key: `${focusedRouteName}-key`}],
        preloadedRouteKeys: [],
    };
}

const FLAT_NAV_OPTIONS: Record<string, Record<string, unknown>> = {
    Expenses: {tabBarItemHiddenRouteName: 'Spend'},
    Reports: {tabBarItemHiddenRouteName: 'Spend'},
    More: {tabBarSelectionEnabled: false},
    Spend: {tabBarItemHidden: true, tabBarItemHostRouteName: 'Expenses'},
    Workspaces: {tabBarItemHidden: true, tabBarItemHostRouteName: 'More'},
    Account: {tabBarItemHidden: true},
};

function buildNavigation() {
    return {dispatch: jest.fn(), emit: jest.fn(), getState: jest.fn()};
}

function buildDescriptors(
    state: TabNavigationState<ParamListBase>,
    hiddenRouteNames: string[],
    optionsByRouteName: Record<string, Record<string, unknown>> = {},
): NativeBottomTabViewProps['descriptors'] {
    const descriptors = Object.fromEntries(
        state.routes.map((route) => [
            route.key,
            {
                route,
                options: {tabBarItemHidden: hiddenRouteNames.includes(route.name), ...optionsByRouteName[route.name]},
                navigation: {},
                render: () => <TabContent routeKey={route.key} />,
            },
        ]),
    );
    // The view reads only the fields built above.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    return descriptors as unknown as NativeBottomTabViewProps['descriptors'];
}

function renderTabView(
    state: TabNavigationState<ParamListBase>,
    navigation: ReturnType<typeof buildNavigation>,
    hiddenRouteNames: string[] = [],
    optionsByRouteName: Record<string, Record<string, unknown>> = {},
) {
    navigation.getState.mockReturnValue(state);
    return (
        <ThemeProvider value={DefaultTheme}>
            <NativeTabView
                state={state}
                // The view calls only the navigation methods the mock provides.
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                navigation={navigation as unknown as NativeBottomTabViewProps['navigation']}
                descriptors={buildDescriptors(state, hiddenRouteNames, optionsByRouteName)}
            />
        </ThemeProvider>
    );
}

function getFlatNavOptionsWithSpendHost(hostRouteName: string) {
    return {...FLAT_NAV_OPTIONS, Spend: {tabBarItemHidden: true, tabBarItemHostRouteName: hostRouteName}};
}

// The More menu open: every tab names More as the item to show as selected, since the bar reads it from the focused one
function getOptionsWithSelectedItem(options: Record<string, Record<string, unknown>>, selectedItemRouteName: string) {
    const routeNames = ['Inbox', 'Expenses', 'Reports', 'More', 'Spend', 'Workspaces', 'Account'];
    return Object.fromEntries(routeNames.map((name) => [name, {...options[name], tabBarSelectedItemRouteName: selectedItemRouteName}]));
}

// More as the app sets it for a signed-in user: native selects its item at the tap, over the content of the current tab
function getOptionsWithMoreSelectedOnPress(options: Record<string, Record<string, unknown>>) {
    return {...options, More: {...options.More, tabBarItemSelectedOverCurrentTabOnPress: true}};
}

function renderFlatNav(focusedRouteName: string, {navigation = buildNavigation(), options = FLAT_NAV_OPTIONS} = {}) {
    return render(renderTabView(buildFlatNavTabState(focusedRouteName), navigation, [], options));
}

function selectNatively(selectedScreenKey: string) {
    act(() => {
        mockLatestHostProps?.onTabSelected({nativeEvent: {selectedScreenKey, provenance: 1, actionOrigin: 'user'}});
    });
}

// A tap on a tab native does not select, which it reports instead of selecting it
function pressPreventedTab(preventedScreenKey: string) {
    act(() => {
        mockLatestHostProps?.onTabSelectionPrevented({nativeEvent: {selectedScreenKey: mockLatestHostProps.navStateRequest.selectedScreenKey, provenance: 1, preventedScreenKey}});
    });
}

// The press of a prevented placeholder is sent in a task after the bar is committed
function runPendingTabPress() {
    act(() => {
        jest.advanceTimersByTime(0);
    });
}

// Outside iOS two tabs trade their places in the bar when a hidden route names another host. iOS moves the native view.
function useTabsThatTradePlaces() {
    jest.replaceProperty(Platform, 'OS', 'android');
}

function isViewStyleProp(style: unknown): style is StyleProp<ViewStyle> {
    return typeof style === 'object';
}

// The `display` of the view a hidden route is drawn in, found from its content
function getHiddenRouteDisplay(screen: ReturnType<typeof render>, routeKey: string) {
    const content = screen.UNSAFE_getByProps({routeKey});
    let instance: typeof content | null = content;
    while (instance && instance.props.pointerEvents === undefined) {
        instance = instance.parent;
    }
    const style: unknown = instance?.props.style;
    return isViewStyleProp(style) ? StyleSheet.flatten(style)?.display : undefined;
}

describe('NativeBottomTabView', () => {
    beforeEach(() => {
        mockNativeTabMounts.length = 0;
        contentMounts.length = 0;
        mockLatestHostProps = undefined;
        mockLatestScreenProps.clear();
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    it('keeps the native tab when the focused route gets a new key, and remounts only its content', () => {
        // Given the Inbox tab focused under a native tab bar
        const navigation = buildNavigation();
        const {rerender} = render(renderTabView(buildTabState('Inbox-key-1'), navigation));

        // When the Inbox route gets a new key, as the pre-insert under the RHP does to remount it without a push flash (#90985)
        rerender(renderTabView(buildTabState('Inbox-key-2'), navigation));

        // Then no native tab is mounted again, since Android never removes the replaced one and would show Inbox twice
        expect(mockNativeTabMounts).toEqual(['Inbox', 'Spend']);
        // And the Inbox content still remounts under its new key, so the remount the new key asks for still happens
        expect(contentMounts.filter((mount) => mount.startsWith('Inbox'))).toEqual(['Inbox-key-1@Inbox', 'Inbox-key-2@Inbox']);
        // And native is asked to select the tab by its route name, which did not change
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('Inbox');
    });

    it('switches to the route whose name native reports as selected', () => {
        // Given the Inbox tab focused under a native tab bar
        const navigation = buildNavigation();
        render(renderTabView(buildTabState('Inbox-key-1'), navigation));

        // When the user selects the Spend tab natively, which reports the tab by its route name
        act(() => {
            mockLatestHostProps?.onTabSelected({nativeEvent: {selectedScreenKey: 'Spend', provenance: 1, actionOrigin: 'user'}});
        });

        // Then JS presses and navigates to that route, so JS follows native instead of dropping the selection
        expect(navigation.emit).toHaveBeenCalledWith({type: 'tabPress', target: 'Spend-key'});
        expect(navigation.dispatch).toHaveBeenCalledWith(expect.objectContaining({type: 'NAVIGATE', payload: expect.objectContaining({name: 'Spend'}), target: 'tab'}));
    });

    it('navigates back to the rendered tab when the user taps it after another tap navigated away before JS rendered', () => {
        // Given the Inbox tab rendered, and a native tap on Spend that navigated before JS rendered again
        const navigation = buildNavigation();
        const inboxState = buildTabState('Inbox-key-1');
        render(renderTabView(inboxState, navigation));
        selectNatively('Spend');
        navigation.getState.mockReturnValue({...inboxState, index: 1, history: [{type: 'route', key: 'Spend-key'}]});
        navigation.dispatch.mockClear();

        // When the user taps Inbox, which native already shows as selected again
        selectNatively('Inbox');

        // Then JS navigates back to Inbox, since the navigator is on Spend, so the bar and the screen do not end on different tabs
        expect(navigation.dispatch).toHaveBeenCalledWith(expect.objectContaining({type: 'NAVIGATE', payload: expect.objectContaining({name: 'Inbox'}), target: 'tab'}));
    });

    it('leaves a focused hidden route when the user taps the tab it is drawn in', () => {
        // Given Account focused, drawn in the natively selected Inbox tab
        const navigation = buildNavigation();
        render(renderTabView(buildHiddenAccountTabState(), navigation, ['Account']));

        // When the user taps Inbox, which native reports as a repeated selection of the selected tab
        act(() => {
            mockLatestHostProps?.onTabSelected({nativeEvent: {selectedScreenKey: 'Inbox', provenance: 1, actionOrigin: 'user'}});
        });

        // Then JS navigates to Inbox, since no item is drawn as selected and the tap is the user leaving Account
        expect(navigation.dispatch).toHaveBeenCalledWith(expect.objectContaining({type: 'NAVIGATE', payload: expect.objectContaining({name: 'Inbox'}), target: 'tab'}));
    });

    it.each([
        {focusedRouteName: 'Spend', hostRouteName: 'Expenses', repeatedTabSelection: {popToRoot: true, scrollToTop: true}},
        {focusedRouteName: 'Workspaces', hostRouteName: 'More', repeatedTabSelection: {popToRoot: false, scrollToTop: false}},
    ])('selects and draws $focusedRouteName inside its explicit host $hostRouteName', ({focusedRouteName, hostRouteName, repeatedTabSelection}) => {
        // Given a hidden route focused with a placeholder as its host, as the flat nav bar does. More has its own selection
        // disabled, because a tap on it opens a menu.
        renderFlatNav(focusedRouteName);

        // When the native host is asked which tab to select
        // Then it selects the host and keeps its selection drawn, so the bar highlights the slot the route stands in
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe(hostRouteName);
        expect(mockLatestHostProps?.tabBarItemSelectionHidden).toBe(false);
        // And the route is drawn inside that host rather than the first visible tab
        expect(contentMounts).toContain(`${focusedRouteName}-key@${hostRouteName}`);
        // And a repeated tap pops and scrolls the route as a tap on a selected tab does, unless the host leaves it to JS
        // because its selection is disabled
        expect(mockLatestScreenProps.get(hostRouteName)?.specialEffects?.repeatedTabSelection).toEqual(repeatedTabSelection);
    });

    it.each([
        {tappedRouteName: 'Expenses', expectedDispatches: []},
        {tappedRouteName: 'Inbox', expectedDispatches: [[expect.objectContaining({type: 'NAVIGATE', payload: expect.objectContaining({name: 'Inbox'}), target: 'tab'})]]},
    ])('leaves a hidden route only when the user taps a tab other than its host: $tappedRouteName', ({tappedRouteName, expectedDispatches}) => {
        // Given Spend focused inside the natively selected Expenses placeholder
        const navigation = buildNavigation();
        renderFlatNav('Spend', {navigation});

        // When the user taps its host again, which native reports as a repeated selection, or another visible tab
        selectNatively(tappedRouteName);

        // Then the press reaches the tapped tab, but JS navigates only away from the host: Expenses shows as selected, so
        // a tap on it repeats the selection of Spend instead of leaving it
        expect(navigation.emit).toHaveBeenCalledWith({type: 'tabPress', target: `${tappedRouteName}-key`});
        expect(navigation.dispatch.mock.calls).toEqual(expectedDispatches);
    });

    it('mounts a route with an explicit host ahead of its first visit, inside that host', () => {
        // Given the flat nav tabs with Inbox focused, so Spend and Workspaces have not been visited
        renderFlatNav('Inbox');

        // When the deferred tabs render after the first commit
        // Then Spend and Workspaces are mounted inside their hosts, like the visible tabs, so they are ready when first opened
        expect(contentMounts).toEqual(expect.arrayContaining(['Spend-key@Expenses', 'Workspaces-key@More']));
        // And Account, which has no explicit host, stays unmounted until it is first visited, as before
        expect(contentMounts.some((mount) => mount.startsWith('Account-key'))).toBe(false);
    });

    it('falls back to the first visible tab when the host is not a visible route', () => {
        // Given Spend focused with a host that is not registered, as when the placeholders are gone after the beta is turned off
        renderFlatNav('Spend', {options: {...FLAT_NAV_OPTIONS, Spend: {tabBarItemHidden: true, tabBarItemHostRouteName: 'Missing'}}});

        // When the native host is asked which tab to select
        // Then Spend is drawn like a route without a host, so it is never left without a tab to be drawn in
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('Inbox');
        expect(mockLatestHostProps?.tabBarItemSelectionHidden).toBe(true);
    });

    it('draws a hidden route without a host exactly as before host routes', () => {
        // Given Account focused, which has no host, next to routes that have one
        renderFlatNav('Account');

        // When the native tabs are configured
        // Then it is drawn in the first visible tab, which the host selects with no item drawn as selected and no
        // repeated selection effects, the same as patch 005 draws it
        expect(contentMounts).toContain('Account-key@Inbox');
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('Inbox');
        expect(mockLatestHostProps?.tabBarItemSelectionHidden).toBe(true);
        expect(mockLatestScreenProps.get('Inbox')?.specialEffects?.repeatedTabSelection).toEqual({popToRoot: false, scrollToTop: false});
    });
    it('keeps the route a host showed laid out while another tab is focused', () => {
        // Given Spend focused in its Expenses host and then Inbox focused
        const navigation = buildNavigation();
        const screen = render(renderTabView(buildFlatNavTabState('Spend'), navigation, [], FLAT_NAV_OPTIONS));
        screen.rerender(renderTabView(buildFlatNavTabState('Inbox'), navigation, [], FLAT_NAV_OPTIONS));

        // When the views the hidden routes are drawn in are laid out
        // Then Spend stays laid out in Expenses, so a native tap on Expenses shows it before JS focuses it again, and
        // Workspaces, the only route More hosts, is laid out there the same way
        expect(getHiddenRouteDisplay(screen, 'Spend-key')).toBeUndefined();
        expect(getHiddenRouteDisplay(screen, 'Workspaces-key')).toBeUndefined();
    });

    it('keeps a hidden route mounted when it names another host, and trades the places of the two tabs', () => {
        useTabsThatTradePlaces();
        // Given Spend focused and drawn inside the Expenses placeholder
        const navigation = buildNavigation();
        const screen = render(renderTabView(buildFlatNavTabState('Spend'), navigation, [], FLAT_NAV_OPTIONS));

        // When Spend names Reports as its host, as it does when its search moves to the Reports section
        screen.rerender(renderTabView(buildFlatNavTabState('Spend'), navigation, [], getFlatNavOptionsWithSpendHost('Reports')));

        // Then Spend is not mounted again, since moving it into the Reports tab would rebuild the whole screen
        expect(contentMounts.filter((mount) => mount.startsWith('Spend-key'))).toEqual(['Spend-key@Expenses']);
        // And its tab stays selected, takes the place of Reports in the bar and draws the Reports item, so the bar
        // highlights Reports over the same content
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('Expenses');
        expect(mockLatestHostProps?.tabBarItemOrder).toEqual(['Inbox', 'Reports', 'Expenses', 'More']);
        expect(mockLatestScreenProps.get('Expenses')?.title).toBe('Reports');
        expect(mockLatestScreenProps.get('Reports')?.title).toBe('Expenses');
    });

    it.each([
        {tappedScreenKey: 'Reports', pressedRouteName: 'Expenses', expectedDispatches: [[expect.objectContaining({type: 'NAVIGATE', payload: expect.objectContaining({name: 'Expenses'})})]]},
        {tappedScreenKey: 'Expenses', pressedRouteName: 'Reports', expectedDispatches: []},
    ])('sends a press on the traded tab $tappedScreenKey to $pressedRouteName, whose item it draws', ({tappedScreenKey, pressedRouteName, expectedDispatches}) => {
        useTabsThatTradePlaces();
        // Given Spend focused in the Expenses tab, which traded places with Reports because Spend names Reports
        const navigation = buildNavigation();
        const screen = render(renderTabView(buildFlatNavTabState('Spend'), navigation, [], FLAT_NAV_OPTIONS));
        screen.rerender(renderTabView(buildFlatNavTabState('Spend'), navigation, [], getFlatNavOptionsWithSpendHost('Reports')));

        // When the user taps one of the two tabs, which native reports by the key of the tab and not of the item it draws
        selectNatively(tappedScreenKey);

        // Then the press goes to the route of the item the user tapped, and JS navigates only when that is not the
        // selected tab, so the listeners of Expenses and Reports keep answering to their own items
        expect(navigation.emit).toHaveBeenCalledWith({type: 'tabPress', target: `${pressedRouteName}-key`});
        expect(navigation.dispatch.mock.calls).toEqual(expectedDispatches);
    });

    it('keeps a hidden route mounted on iOS when it names another host, and has that host show its view', () => {
        // Given Spend focused and drawn inside the Expenses placeholder on iOS, where the bar animates its selection
        // between tabs and every item has to stay a tab of its own
        const navigation = buildNavigation();
        const screen = render(renderTabView(buildFlatNavTabState('Spend'), navigation, [], FLAT_NAV_OPTIONS));

        // When Spend names Reports as its host
        screen.rerender(renderTabView(buildFlatNavTabState('Spend'), navigation, [], getFlatNavOptionsWithSpendHost('Reports')));

        // Then Spend is not mounted again and no tab changes its place or item
        expect(contentMounts.filter((mount) => mount.startsWith('Spend-key'))).toEqual(['Spend-key@Expenses']);
        expect(mockLatestHostProps?.tabBarItemOrder).toBeUndefined();
        expect(mockLatestScreenProps.get('Reports')?.title).toBe('Reports');
        // And native selects Reports, which shows the hosted view of Expenses while it is selected
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('Reports');
        expect(mockLatestScreenProps.get('Reports')?.hostedContentSourceScreenKey).toBe('Expenses');
        expect(mockLatestScreenProps.get('Expenses')?.hostedContentSourceScreenKey).toBeUndefined();
    });

    it('lets native select a placeholder on iOS that shows a hidden route drawn in another tab', () => {
        // Given Inbox focused and Spend drawn in Expenses on iOS, with Reports a placeholder whose press opens Spend too
        const screen = renderFlatNav('Inbox');

        // When the native tabs are configured
        // Then native may select Reports, which shows the hosted view of Expenses, so the tap shows Spend at once and
        // the bar animates its selection as for any other tab
        expect(mockLatestScreenProps.get('Reports')?.preventNativeSelection).toBe(false);
        expect(mockLatestScreenProps.get('Reports')?.hostedContentSourceScreenKey).toBe('Expenses');
        // And Spend stays laid out for it, and More, which opens no hidden route, shows no other tab's view
        expect(getHiddenRouteDisplay(screen, 'Spend-key')).toBeUndefined();
        expect(mockLatestScreenProps.get('More')?.hostedContentSourceScreenKey).toBeUndefined();
    });

    it('keeps a hidden route laid out on iOS in the tab whose item opens it while it names another host', () => {
        // Given Spend drawn in Expenses on iOS, then Workspaces focused in More while Spend names More, as a saved search does
        const navigation = buildNavigation();
        const screen = render(renderTabView(buildFlatNavTabState('Spend'), navigation, [], FLAT_NAV_OPTIONS));
        screen.rerender(renderTabView(buildFlatNavTabState('Workspaces'), navigation, [], getFlatNavOptionsWithSpendHost('More')));

        // When the views the hidden routes are drawn in are laid out
        // Then Spend stays laid out in Expenses, whose item opens it and which native selects as soon as it is tapped,
        // so the tap shows Spend at once rather than the placeholder of the tab while JS opens the search of the item
        expect(mockLatestScreenProps.get('Expenses')?.preventNativeSelection).toBe(false);
        expect(getHiddenRouteDisplay(screen, 'Spend-key')).toBeUndefined();
        // And Reports, whose item opens Spend too, shows the view of Expenses
        expect(mockLatestScreenProps.get('Reports')?.hostedContentSourceScreenKey).toBe('Expenses');
        // And More shows Workspaces, which is drawn in it, rather than the view of Expenses
        expect(mockLatestScreenProps.get('More')?.hostedContentSourceScreenKey).toBeUndefined();
    });

    it('shows a visited hidden route on iOS under a pressed placeholder while its tab shows a sibling of it', () => {
        // Given Spend first drawn in More on iOS and visited there, as after a cold start on a saved search, and then
        // Workspaces focused in More, so More draws Workspaces over Spend
        const navigation = buildNavigation();
        const screen = render(renderTabView(buildFlatNavTabState('Spend'), navigation, [], getFlatNavOptionsWithSpendHost('More')));
        expect(mockLatestScreenProps.get('Expenses')?.hostedContentSourceScreenKey).toBe('More');
        screen.rerender(renderTabView(buildFlatNavTabState('Workspaces'), navigation, [], getFlatNavOptionsWithSpendHost('More')));

        // When the native tabs are configured
        // Then Expenses does not show the view of More, which would show Workspaces under Expenses, and native does not
        // select it, so the press goes to JS through the tap interception instead
        expect(mockLatestScreenProps.get('Expenses')?.hostedContentSourceScreenKey).toBeUndefined();
        expect(mockLatestScreenProps.get('Expenses')?.preventNativeSelection).toBe(true);
        expect(mockLatestScreenProps.get('Expenses')?.interceptsPreventedSelectionTaps).toBe(true);

        // When the user taps Expenses
        pressPreventedTab('Expenses');

        // Then the bar selects Expenses at once, and More draws Spend over Workspaces and lends its view to Expenses,
        // so Expenses shows Spend rather than its placeholder while JS opens the search
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('Expenses');
        expect(mockLatestScreenProps.get('Expenses')?.hostedContentSourceScreenKey).toBe('More');
        expect(getHiddenRouteDisplay(screen, 'Spend-key')).toBeUndefined();
        expect(getHiddenRouteDisplay(screen, 'Workspaces-key')).toBe('none');
        // And the press reaches the Expenses listener in the next task
        runPendingTabPress();
        expect(navigation.emit).toHaveBeenCalledWith({type: 'tabPress', target: 'Expenses-key'});
    });

    it('shows the placeholder on iOS under a pressed placeholder whose hidden route was never visited', () => {
        // Given Workspaces focused in More on iOS, and Spend mounted in More ahead of its first visit, as after a start
        // on Workspaces with a saved search stored
        const navigation = buildNavigation();
        const screen = render(renderTabView(buildFlatNavTabState('Workspaces'), navigation, [], getFlatNavOptionsWithSpendHost('More')));

        // When the user taps Expenses, which native does not select
        expect(mockLatestScreenProps.get('Expenses')?.preventNativeSelection).toBe(true);
        pressPreventedTab('Expenses');

        // Then the bar selects Expenses at once, which shows its own placeholder, since Spend has drawn nothing yet,
        // and More keeps Workspaces on top
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('Expenses');
        expect(mockLatestScreenProps.get('Expenses')?.hostedContentSourceScreenKey).toBeUndefined();
        expect(getHiddenRouteDisplay(screen, 'Workspaces-key')).toBeUndefined();
        // And the press reaches the Expenses listener in the next task
        runPendingTabPress();
        expect(navigation.emit).toHaveBeenCalledWith({type: 'tabPress', target: 'Expenses-key'});
    });

    it.each([
        {tabs: 'flat nav tabs', renderTabs: () => renderFlatNav('Inbox'), screenKey: 'More', expected: true},
        {
            tabs: 'tabs without hosted routes',
            renderTabs: () => render(renderTabView(buildTabState('Inbox-key-1'), buildNavigation(), [], {Spend: {tabBarSelectionEnabled: false}})),
            screenKey: 'Spend',
            expected: false,
        },
    ])('asks native to take the taps of a tab it must not select only for $tabs', ({renderTabs, screenKey, expected}) => {
        // Given a tab whose native selection is disabled, in a bar with hosted routes or in one without, as the bar is
        // without the flat nav beta
        renderTabs();

        // When the native tabs are configured
        // Then native keeps the tap away from the tab bar only in the bar with hosted routes, so every other bar
        // handles the taps on such a tab as before
        expect(mockLatestScreenProps.get(screenKey)?.preventNativeSelection).toBe(true);
        expect(mockLatestScreenProps.get(screenKey)?.interceptsPreventedSelectionTaps).toBe(expected);
    });

    it('keeps native from selecting a placeholder whose hidden route is drawn in another tab', () => {
        useTabsThatTradePlaces();
        // Given Spend drawn in the Expenses placeholder, and Reports a placeholder whose press opens Spend too
        renderFlatNav('Inbox');

        // When the native tabs are configured
        // Then native may select Expenses, which shows Spend, but not Reports, which would show an empty tab until JS
        // moved Spend under it
        expect(mockLatestScreenProps.get('Expenses')?.preventNativeSelection).toBe(false);
        expect(mockLatestScreenProps.get('Reports')?.preventNativeSelection).toBe(true);
    });

    it('shows a pressed placeholder selected over its hidden route before the press starts the navigation', () => {
        useTabsThatTradePlaces();
        // Given Inbox focused, Spend drawn in Expenses, and a Reports press that navigates, as the app listener does
        const navigation = buildNavigation();
        const pressedState = {...buildFlatNavTabState('Spend')};
        navigation.emit.mockImplementation(() => navigation.getState.mockReturnValue(pressedState));
        renderFlatNav('Inbox', {navigation});

        // When the user taps Reports, which native reports as a prevented selection
        pressPreventedTab('Reports');

        // Then the tab with Spend is selected in the place of Reports with the Reports item before the press is sent,
        // since native mounts the bar only when the task ends and the render of the navigation would hold it back
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('Expenses');
        expect(mockLatestHostProps?.tabBarItemOrder).toEqual(['Inbox', 'Reports', 'Expenses', 'More']);
        expect(mockLatestScreenProps.get('Expenses')?.title).toBe('Reports');
        expect(navigation.emit).not.toHaveBeenCalled();
        // And the press then reaches Reports, whose listener starts the navigation, with the bar left as it is
        runPendingTabPress();
        expect(navigation.emit).toHaveBeenCalledWith({type: 'tabPress', target: 'Reports-key'});
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('Expenses');
    });

    it('puts the bar back when the press of a placeholder starts no navigation', () => {
        useTabsThatTradePlaces();
        // Given Inbox focused, Spend drawn in Expenses, and a Reports press no listener answers, as for an anonymous user
        const navigation = buildNavigation();
        renderFlatNav('Inbox', {navigation});

        // When the user taps Reports and the press is sent
        pressPreventedTab('Reports');
        runPendingTabPress();

        // Then the press is sent, and with the navigation state unchanged the bar selects Inbox in the first order
        // again, so it does not stay on an item whose route was never opened
        expect(navigation.emit).toHaveBeenCalledWith({type: 'tabPress', target: 'Reports-key'});
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('Inbox');
        expect(mockLatestHostProps?.tabBarItemOrder).toEqual(['Inbox', 'Expenses', 'Reports', 'More']);
    });

    it('lays a hidden route out under a pressed placeholder whose item opens it, while it still names another tab', () => {
        useTabsThatTradePlaces();
        // Given Spend drawn in Expenses, then Workspaces focused in More while Spend names More, as a saved search does
        const navigation = buildNavigation();
        const screen = render(renderTabView(buildFlatNavTabState('Spend'), navigation, [], FLAT_NAV_OPTIONS));
        screen.rerender(renderTabView(buildFlatNavTabState('Workspaces'), navigation, [], getFlatNavOptionsWithSpendHost('More')));

        // When the user taps Reports, which is selected at once over the tab of Spend, before the navigation renders
        pressPreventedTab('Reports');

        // Then Spend is laid out under Reports, so the tap shows the Search page rather than an empty placeholder until JS
        // opens the search of Reports
        expect(mockLatestScreenProps.get('Expenses')?.title).toBe('Reports');
        expect(getHiddenRouteDisplay(screen, 'Spend-key')).toBeUndefined();
    });

    it('lets a pressed placeholder expire when the navigation never names it as the host', () => {
        useTabsThatTradePlaces();
        // Given Inbox focused, Spend drawn in Expenses, and a Reports press whose listener changes the state without
        // moving Spend under Reports
        const navigation = buildNavigation();
        navigation.emit.mockImplementation(() => navigation.getState.mockReturnValue({...buildFlatNavTabState('Inbox')}));
        renderFlatNav('Inbox', {navigation});

        // When the user taps Reports and the press stays unanswered
        pressPreventedTab('Reports');
        runPendingTabPress();
        act(() => {
            jest.advanceTimersByTime(2000);
        });

        // Then the bar selects Inbox in the first order again, so it does not stay on Reports over a route that never
        // moved there
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('Inbox');
        expect(mockLatestHostProps?.tabBarItemOrder).toEqual(['Inbox', 'Expenses', 'Reports', 'More']);
    });

    it('leaves a tab in its place when the focused route needs it, and keeps the route that named it under its own item', () => {
        useTabsThatTradePlaces();
        // Given Workspaces focused in More while Spend, drawn in Expenses, names More too, as a saved search does
        const navigation = buildNavigation();
        const screen = render(renderTabView(buildFlatNavTabState('Spend'), navigation, [], FLAT_NAV_OPTIONS));

        // When Workspaces is focused and Spend names More
        screen.rerender(renderTabView(buildFlatNavTabState('Workspaces'), navigation, [], getFlatNavOptionsWithSpendHost('More')));

        // Then no tab trades places, since More has to show Workspaces under its own item
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('More');
        expect(mockLatestHostProps?.tabBarItemOrder).toEqual(['Inbox', 'Expenses', 'Reports', 'More']);
        // And Spend stays laid out in Expenses, whose item opens it, so a tap on Expenses, which native selects at once,
        // shows the Search page rather than an empty placeholder
        expect(getHiddenRouteDisplay(screen, 'Spend-key')).toBeUndefined();
    });

    it('sends no tab order when no route has an explicit host', () => {
        useTabsThatTradePlaces();
        // Given the tabs without the flat nav placeholders, on a platform where tabs can trade places
        render(renderTabView(buildTabState('Inbox-key-1'), buildNavigation()));

        // When the native host is configured
        // Then it gets no order, so the native bar keeps the order of its tabs as before
        expect(mockLatestHostProps?.tabBarItemOrder).toBeUndefined();
    });

    it('shows another item selected over a visible tab by trading the places of the two tabs', () => {
        useTabsThatTradePlaces();
        // Given Inbox focused
        const navigation = buildNavigation();
        const screen = render(renderTabView(buildFlatNavTabState('Inbox'), navigation, [], FLAT_NAV_OPTIONS));

        // When the tabs name More as the item to show as selected, as they do while the More menu is open
        screen.rerender(renderTabView(buildFlatNavTabState('Inbox'), navigation, [], getOptionsWithSelectedItem(FLAT_NAV_OPTIONS, 'More')));

        // Then Inbox stays selected and mounted, takes the place of More and draws its item, so the bar highlights More
        // over the screen the user is on
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('Inbox');
        expect(mockLatestHostProps?.tabBarItemOrder).toEqual(['More', 'Expenses', 'Reports', 'Inbox']);
        expect(mockLatestScreenProps.get('Inbox')?.title).toBe('More');
        expect(mockLatestScreenProps.get('More')?.title).toBe('Inbox');
        expect(contentMounts.filter((mount) => mount.startsWith('Inbox-key'))).toEqual(['Inbox-key@Inbox']);
        // And a tap on that item is left to its press listener, so native does not scroll Inbox to the top
        expect(mockLatestScreenProps.get('Inbox')?.specialEffects?.repeatedTabSelection).toEqual({popToRoot: false, scrollToTop: false});

        // When the tabs stop naming it, as they do once the menu closes
        screen.rerender(renderTabView(buildFlatNavTabState('Inbox'), navigation, [], FLAT_NAV_OPTIONS));

        // Then every tab is back in its place under its own item
        expect(mockLatestHostProps?.tabBarItemOrder).toEqual(['Inbox', 'Expenses', 'Reports', 'More']);
        expect(mockLatestScreenProps.get('Inbox')?.title).toBe('Inbox');
    });

    it.each([
        {route: 'a visible tab', focusedRouteName: 'Inbox'},
        {route: 'a hidden route without a host', focusedRouteName: 'Account'},
    ])('keeps the tab of the item shown as selected from being selected at a tap on the item it took in the trade, over $route', ({focusedRouteName}) => {
        useTabsThatTradePlaces();
        // Given the More menu open on Android over a route drawn in Inbox, so Inbox and More trade places: the More tab,
        // whose own content is not the screen the user is on, draws the Inbox item
        const navigation = buildNavigation();
        const options = getOptionsWithSelectedItem(getOptionsWithMoreSelectedOnPress(FLAT_NAV_OPTIONS), 'More');
        const screen = render(renderTabView(buildFlatNavTabState(focusedRouteName), navigation, [], options));
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('Inbox');
        expect(mockLatestScreenProps.get('More')?.title).toBe('Inbox');

        // When the native tabs are configured
        // Then native does not select the More tab at a tap on the Inbox item, since it would show the content of More
        // in place of the screen the user is on until JS closes the menu and puts the tabs back
        expect(mockLatestScreenProps.get('More')?.preventNativeSelection).toBe(true);

        // When the user taps the Inbox item, which native reports as a prevented selection of the More tab
        pressPreventedTab('More');

        // Then the press reaches Inbox, whose listener closes the menu, and neither JS nor native leaves the tab the
        // user is on
        expect(navigation.emit).toHaveBeenCalledWith({type: 'tabPress', target: 'Inbox-key'});
        expect(navigation.dispatch).not.toHaveBeenCalled();
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('Inbox');

        // When the tabs stop naming More, as they do once the menu closes
        screen.rerender(renderTabView(buildFlatNavTabState(focusedRouteName), navigation, [], getOptionsWithMoreSelectedOnPress(FLAT_NAV_OPTIONS)));

        // Then Inbox is still the selected tab, back under its own item, which native may select again
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('Inbox');
        expect(mockLatestScreenProps.get('Inbox')?.title).toBe('Inbox');
        expect(mockLatestScreenProps.get('Inbox')?.preventNativeSelection).toBe(false);
    });

    it('shows another item selected over a visible tab on iOS by selecting its tab with the content of the focused one', () => {
        // Given Inbox focused on iOS
        const navigation = buildNavigation();
        const screen = render(renderTabView(buildFlatNavTabState('Inbox'), navigation, [], FLAT_NAV_OPTIONS));
        expect(mockLatestScreenProps.get('More')?.hostedContentSourceScreenKey).toBeUndefined();

        // When the tabs name More as the item to show as selected
        screen.rerender(renderTabView(buildFlatNavTabState('Inbox'), navigation, [], getOptionsWithSelectedItem(FLAT_NAV_OPTIONS, 'More')));

        // Then native selects More, so the bar moves its selection there as on any tab switch, and More shows the
        // native view of Inbox, so the user keeps seeing the screen they were on instead of an empty tab
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('More');
        expect(mockLatestScreenProps.get('More')?.hostedContentSourceScreenKey).toBe('Inbox');
        expect(mockLatestHostProps?.tabBarItemOrder).toBeUndefined();
        expect(contentMounts.filter((mount) => mount.startsWith('Inbox-key'))).toEqual(['Inbox-key@Inbox']);

        // When native confirms the selection it made for JS
        act(() => {
            mockLatestHostProps?.onTabSelected({nativeEvent: {selectedScreenKey: 'More', provenance: 1, actionOrigin: 'programmatic-js'}});
        });

        // Then JS does not navigate, since Inbox is still the focused tab
        expect(navigation.dispatch).not.toHaveBeenCalled();

        // When the tabs stop naming More
        screen.rerender(renderTabView(buildFlatNavTabState('Inbox'), navigation, [], FLAT_NAV_OPTIONS));

        // Then native selects Inbox again and More shows no other tab's view
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('Inbox');
        expect(mockLatestScreenProps.get('More')?.hostedContentSourceScreenKey).toBeUndefined();
    });

    it.each([
        {platform: 'android', selectedScreenKey: 'Expenses', tabBarItemOrder: ['Inbox', 'More', 'Reports', 'Expenses'], moreSourceScreenKey: undefined},
        {platform: 'ios', selectedScreenKey: 'More', tabBarItemOrder: undefined, moreSourceScreenKey: 'Expenses'},
    ] as const)('shows another item selected over a hidden route with a host on $platform', ({platform, selectedScreenKey, tabBarItemOrder, moreSourceScreenKey}) => {
        jest.replaceProperty(Platform, 'OS', platform);
        // Given Spend focused and drawn inside the Expenses placeholder, which it names as its host
        const navigation = buildNavigation();
        const screen = render(renderTabView(buildFlatNavTabState('Spend'), navigation, [], FLAT_NAV_OPTIONS));

        // When the tabs name More as the item to show as selected
        screen.rerender(renderTabView(buildFlatNavTabState('Spend'), navigation, [], getOptionsWithSelectedItem(FLAT_NAV_OPTIONS, 'More')));

        // Then the bar highlights More over Spend the way it does when Spend names More as its host, and Spend is not
        // mounted again, since More is only the item shown and not a host Spend moved to
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe(selectedScreenKey);
        expect(mockLatestHostProps?.tabBarItemOrder).toEqual(tabBarItemOrder);
        expect(mockLatestScreenProps.get('More')?.hostedContentSourceScreenKey).toBe(moreSourceScreenKey);
        expect(contentMounts.filter((mount) => mount.startsWith('Spend-key'))).toEqual(['Spend-key@Expenses']);
        expect(getHiddenRouteDisplay(screen, 'Spend-key')).toBeUndefined();
    });

    it.each([
        {platform: 'android', selectedScreenKey: 'Inbox', tabBarItemOrder: ['More', 'Expenses', 'Reports', 'Inbox'], moreSourceScreenKey: undefined},
        {platform: 'ios', selectedScreenKey: 'More', tabBarItemOrder: undefined, moreSourceScreenKey: 'Inbox'},
    ] as const)('shows another item selected over a hidden route without a host on $platform', ({platform, selectedScreenKey, tabBarItemOrder, moreSourceScreenKey}) => {
        jest.replaceProperty(Platform, 'OS', platform);
        // Given Account focused, which has no item: it is drawn in the first tab and the bar shows no item as selected
        const navigation = buildNavigation();
        const screen = render(renderTabView(buildFlatNavTabState('Account'), navigation, [], FLAT_NAV_OPTIONS));
        expect(mockLatestHostProps?.tabBarItemSelectionHidden).toBe(true);

        // When the tabs name More as the item to show as selected
        screen.rerender(renderTabView(buildFlatNavTabState('Account'), navigation, [], getOptionsWithSelectedItem(FLAT_NAV_OPTIONS, 'More')));

        // Then the bar shows its selection again, on More, over the tab Account is drawn in
        expect(mockLatestHostProps?.tabBarItemSelectionHidden).toBe(false);
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe(selectedScreenKey);
        expect(mockLatestHostProps?.tabBarItemOrder).toEqual(tabBarItemOrder);
        expect(mockLatestScreenProps.get('More')?.hostedContentSourceScreenKey).toBe(moreSourceScreenKey);
        expect(contentMounts.filter((mount) => mount.startsWith('Account-key'))).toEqual(['Account-key@Inbox']);
    });

    it('changes nothing when the item to show as selected is the one the focused route is under', () => {
        // Given Workspaces focused under More, which the bar already shows as selected
        const navigation = buildNavigation();
        const screen = render(renderTabView(buildFlatNavTabState('Workspaces'), navigation, [], FLAT_NAV_OPTIONS));
        const selectedScreenKeyBefore = mockLatestHostProps?.navStateRequest.selectedScreenKey;

        // When the tabs name More as the item to show as selected, as when the menu is opened from one of its own entries
        screen.rerender(renderTabView(buildFlatNavTabState('Workspaces'), navigation, [], getOptionsWithSelectedItem(FLAT_NAV_OPTIONS, 'More')));

        // Then More stays selected with its own content, so closing the menu has nothing to put back
        expect(selectedScreenKeyBefore).toBe('More');
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('More');
        expect(mockLatestScreenProps.get('More')?.hostedContentSourceScreenKey).toBeUndefined();
        expect(contentMounts.filter((mount) => mount.startsWith('Workspaces-key'))).toEqual(['Workspaces-key@More']);
    });

    it.each([
        {platform: 'android', selectedScreenKey: 'Expenses', tabBarItemOrder: ['Inbox', 'More', 'Reports', 'Expenses'], tappedScreenKey: 'Expenses', closedSelectedScreenKey: 'Expenses'},
        {platform: 'ios', selectedScreenKey: 'More', tabBarItemOrder: undefined, tappedScreenKey: 'More', closedSelectedScreenKey: 'Reports'},
    ] as const)(
        'shows another item selected over a hidden route drawn in another tab than the host it names on $platform',
        ({platform, selectedScreenKey, tabBarItemOrder, tappedScreenKey, closedSelectedScreenKey}) => {
            jest.replaceProperty(Platform, 'OS', platform);
            // Given Spend focused, drawn in Expenses and naming Reports as its host, as on a search of the Reports section
            const navigation = buildNavigation();
            const options = getFlatNavOptionsWithSpendHost('Reports');
            const screen = render(renderTabView(buildFlatNavTabState('Spend'), navigation, [], FLAT_NAV_OPTIONS));
            screen.rerender(renderTabView(buildFlatNavTabState('Spend'), navigation, [], options));
            const tabBarItemOrderBefore = mockLatestHostProps?.tabBarItemOrder;

            // When the tabs name More as the item to show as selected, as they do while the More menu is open over Search
            screen.rerender(renderTabView(buildFlatNavTabState('Spend'), navigation, [], getOptionsWithSelectedItem(options, 'More')));

            // Then the bar highlights More over Spend as if Spend named More: its tab takes the More item where the tabs
            // trade places, and on iOS More is selected and shows the view of the tab Spend is drawn in
            expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe(selectedScreenKey);
            expect(mockLatestHostProps?.tabBarItemOrder).toEqual(tabBarItemOrder);
            expect(mockLatestHostProps?.tabBarItemSelectionHidden).toBe(false);
            expect(mockLatestScreenProps.get('More')?.hostedContentSourceScreenKey).toBe(platform === 'ios' ? 'Expenses' : undefined);
            // And Spend stays mounted where it was and laid out, since More is only the item shown
            expect(contentMounts.filter((mount) => mount.startsWith('Spend-key'))).toEqual(['Spend-key@Expenses']);
            expect(getHiddenRouteDisplay(screen, 'Spend-key')).toBeUndefined();

            // When the user taps the More item again, which native reports as a repeated selection of the selected tab
            selectNatively(tappedScreenKey);

            // Then the press reaches More, whose listener closes the menu, and JS does not navigate away from Spend
            expect(navigation.emit).toHaveBeenCalledWith({type: 'tabPress', target: 'More-key'});
            expect(navigation.dispatch).not.toHaveBeenCalled();

            // When the tabs stop naming More, as they do once the menu closes
            screen.rerender(renderTabView(buildFlatNavTabState('Spend'), navigation, [], options));

            // Then Spend is back under Reports, the host it names, in the tab it was first drawn in
            expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe(closedSelectedScreenKey);
            expect(mockLatestHostProps?.tabBarItemOrder).toEqual(tabBarItemOrderBefore);
            expect(contentMounts.filter((mount) => mount.startsWith('Spend-key'))).toEqual(['Spend-key@Expenses']);
        },
    );

    it('lets native select an item over the current tab on iOS at the tap, without navigating to its tab', () => {
        // Given Inbox focused on iOS, and More with its own selection disabled but selected by native at the tap, as the
        // flat nav bar sets it, since a prevented tap moves the selection of the iPad bar to More and back
        const navigation = buildNavigation();
        const options = getOptionsWithMoreSelectedOnPress(FLAT_NAV_OPTIONS);
        const screen = render(renderTabView(buildFlatNavTabState('Inbox'), navigation, [], options));

        // When the native tabs are configured
        // Then native may select More, which is lent the view of Inbox ahead of the tap, so the tap shows the same screen
        expect(mockLatestScreenProps.get('More')?.preventNativeSelection).toBe(false);
        expect(mockLatestScreenProps.get('More')?.interceptsPreventedSelectionTaps).toBe(false);
        expect(mockLatestScreenProps.get('More')?.hostedContentSourceScreenKey).toBe('Inbox');
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('Inbox');
        // And a second tap made before JS renders is left to the press listener, so native does not scroll Inbox to the top
        expect(mockLatestScreenProps.get('More')?.specialEffects?.repeatedTabSelection).toEqual({popToRoot: false, scrollToTop: false});

        // When the user taps More, which native selects and reports
        selectNatively('More');

        // Then the press reaches More, whose listener opens the menu, and JS does not navigate to the More tab
        expect(navigation.emit).toHaveBeenCalledWith({type: 'tabPress', target: 'More-key'});
        expect(navigation.dispatch).not.toHaveBeenCalled();

        // When the menu opens and the tabs name More as the item to show as selected
        screen.rerender(renderTabView(buildFlatNavTabState('Inbox'), navigation, [], getOptionsWithSelectedItem(options, 'More')));

        // Then JS asks for the selection native already has, over the same view, so nothing moves after the tap
        expect(mockLatestHostProps?.navStateRequest).toEqual({selectedScreenKey: 'More', baseProvenance: 1});
        expect(mockLatestScreenProps.get('More')?.hostedContentSourceScreenKey).toBe('Inbox');

        // When the user taps More again, which native reports as a repeated selection
        navigation.emit.mockClear();
        selectNatively('More');

        // Then the press reaches More again, whose listener closes the menu, and JS still does not navigate
        expect(navigation.emit).toHaveBeenCalledWith({type: 'tabPress', target: 'More-key'});
        expect(navigation.dispatch).not.toHaveBeenCalled();

        // When the tabs stop naming More
        screen.rerender(renderTabView(buildFlatNavTabState('Inbox'), navigation, [], options));

        // Then native selects Inbox again, and More is lent its view for the next tap
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('Inbox');
        expect(mockLatestScreenProps.get('More')?.hostedContentSourceScreenKey).toBe('Inbox');
    });

    it('asks native for the focused tab again after a tap on such an item whose press names no item to show as selected', () => {
        // Given Inbox focused on iOS, More selected by native at the tap, and a More press no listener answers
        const navigation = buildNavigation();
        renderFlatNav('Inbox', {navigation, options: getOptionsWithMoreSelectedOnPress(FLAT_NAV_OPTIONS)});

        // When the user taps More, which native selects and reports with a new provenance
        selectNatively('More');

        // Then JS does not navigate, and asks for Inbox on top of the selection native reported, so the bar does not
        // stay on More over a screen with no menu
        expect(navigation.dispatch).not.toHaveBeenCalled();
        expect(mockLatestHostProps?.navStateRequest).toEqual({selectedScreenKey: 'Inbox', baseProvenance: 1});
    });

    it.each([
        {route: 'a hidden route in the host it names', focusedRouteName: 'Spend', firstSpendHost: 'Expenses', spendHost: 'Expenses', sourceScreenKey: 'Expenses'},
        {route: 'a hidden route drawn in another tab than the host it names', focusedRouteName: 'Spend', firstSpendHost: 'Expenses', spendHost: 'Reports', sourceScreenKey: 'Expenses'},
        {route: 'a hidden route without a host', focusedRouteName: 'Account', firstSpendHost: 'Expenses', spendHost: 'Expenses', sourceScreenKey: 'Inbox'},
        {route: 'a hidden route drawn in the tab of the item', focusedRouteName: 'Spend', firstSpendHost: 'More', spendHost: 'Expenses', sourceScreenKey: undefined},
        {route: 'a hidden route under the item', focusedRouteName: 'Workspaces', firstSpendHost: 'Expenses', spendHost: 'Expenses', sourceScreenKey: undefined},
    ])('lends an item selected at the tap the content it is then shown over, with $route focused', ({focusedRouteName, firstSpendHost, spendHost, sourceScreenKey}) => {
        // Given a hidden route focused on iOS, in the tab it was first drawn in, and More selected by native at the tap
        const navigation = buildNavigation();
        const options = getOptionsWithMoreSelectedOnPress(getFlatNavOptionsWithSpendHost(spendHost));
        const screen = render(renderTabView(buildFlatNavTabState(focusedRouteName), navigation, [], getOptionsWithMoreSelectedOnPress(getFlatNavOptionsWithSpendHost(firstSpendHost))));
        screen.rerender(renderTabView(buildFlatNavTabState(focusedRouteName), navigation, [], options));

        // When the native tabs are configured
        // Then More is lent the view of the tab the focused route is drawn in, or none when that is More itself
        expect(mockLatestScreenProps.get('More')?.preventNativeSelection).toBe(false);
        expect(mockLatestScreenProps.get('More')?.hostedContentSourceScreenKey).toBe(sourceScreenKey);

        // When the user taps More and its press names More as the item to show as selected
        selectNatively('More');
        screen.rerender(renderTabView(buildFlatNavTabState(focusedRouteName), navigation, [], getOptionsWithSelectedItem(options, 'More')));

        // Then More is selected over the same view, so the content native showed at the tap is not swapped, the focused
        // route stays laid out and JS has not navigated
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('More');
        expect(mockLatestScreenProps.get('More')?.hostedContentSourceScreenKey).toBe(sourceScreenKey);
        expect(getHiddenRouteDisplay(screen, `${focusedRouteName}-key`)).toBeUndefined();
        expect(navigation.dispatch).not.toHaveBeenCalled();
    });

    it('keeps the routes of an item selected at the tap laid out for the tab that shows them', () => {
        // Given a cold start on Spend drawn in More on iOS, as on a saved search, then Inbox focused, with More selected
        // by native at the tap
        const navigation = buildNavigation();
        const options = getOptionsWithMoreSelectedOnPress(getFlatNavOptionsWithSpendHost('More'));
        const screen = render(renderTabView(buildFlatNavTabState('Spend'), navigation, [], options));
        screen.rerender(renderTabView(buildFlatNavTabState('Inbox'), navigation, [], options));

        // When the native tabs are configured
        // Then More is lent the view of Inbox, which native puts over the content of More at the tap
        expect(mockLatestScreenProps.get('More')?.hostedContentSourceScreenKey).toBe('Inbox');
        // And Expenses, which native selects at the tap, still shows the view of More with Spend laid out in it, so a
        // tap on Expenses shows the Search page at once rather than an empty tab
        expect(mockLatestScreenProps.get('Expenses')?.preventNativeSelection).toBe(false);
        expect(mockLatestScreenProps.get('Expenses')?.hostedContentSourceScreenKey).toBe('More');
        expect(getHiddenRouteDisplay(screen, 'Spend-key')).toBeUndefined();

        // When the user taps More and the menu opens, so the tabs name More as the item to show as selected
        selectNatively('More');
        screen.rerender(renderTabView(buildFlatNavTabState('Inbox'), navigation, [], getOptionsWithSelectedItem(options, 'More')));

        // Then More is selected and shows the view of Inbox over its own content
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('More');
        expect(mockLatestScreenProps.get('More')?.hostedContentSourceScreenKey).toBe('Inbox');
        // And Expenses can still be selected at the tap and shows the view of More, so Spend stays laid out under the
        // view of Inbox: a tap on Expenses made with the menu open shows the Search page rather than an empty tab
        expect(mockLatestScreenProps.get('Expenses')?.preventNativeSelection).toBe(false);
        expect(mockLatestScreenProps.get('Expenses')?.hostedContentSourceScreenKey).toBe('More');
        expect(getHiddenRouteDisplay(screen, 'Spend-key')).toBeUndefined();

        // When the user taps Expenses with the menu open, which native selects and reports
        navigation.emit.mockClear();
        selectNatively('Expenses');

        // Then the press reaches Expenses, whose listener closes the menu and opens Search
        expect(navigation.emit).toHaveBeenCalledWith({type: 'tabPress', target: 'Expenses-key'});
    });

    it('keeps the tap on an item selected at the tap prevented where the tabs trade places', () => {
        useTabsThatTradePlaces();
        // Given Inbox focused on Android, with More set to be selected by native at the tap
        const navigation = buildNavigation();
        renderFlatNav('Inbox', {navigation, options: getOptionsWithMoreSelectedOnPress(FLAT_NAV_OPTIONS)});

        // When the native tabs are configured
        // Then More is configured as without the option, since the tabs trade places there and no tab shows the view of
        // another: native does not select it and takes its taps
        expect(mockLatestScreenProps.get('More')?.preventNativeSelection).toBe(true);
        expect(mockLatestScreenProps.get('More')?.interceptsPreventedSelectionTaps).toBe(true);
        expect(mockLatestScreenProps.get('More')?.hostedContentSourceScreenKey).toBeUndefined();
        expect(mockLatestScreenProps.get('More')?.specialEffects?.repeatedTabSelection).toEqual({popToRoot: true, scrollToTop: true});
        expect(mockLatestHostProps?.tabBarItemOrder).toEqual(['Inbox', 'Expenses', 'Reports', 'More']);

        // When the user taps More, which native reports as a prevented selection
        pressPreventedTab('More');

        // Then the press reaches More and JS does not navigate, as before
        expect(navigation.emit).toHaveBeenCalledWith({type: 'tabPress', target: 'More-key'});
        expect(navigation.dispatch).not.toHaveBeenCalled();
    });

    it('keeps the tap on an item selected at the tap prevented on iOS during a pending press of a placeholder', () => {
        // Given Spend drawn in More on iOS and Workspaces focused over it, so native does not select Expenses, with More
        // selected by native at the tap
        const navigation = buildNavigation();
        const options = getOptionsWithMoreSelectedOnPress(getFlatNavOptionsWithSpendHost('More'));
        const screen = render(renderTabView(buildFlatNavTabState('Spend'), navigation, [], options));
        screen.rerender(renderTabView(buildFlatNavTabState('Workspaces'), navigation, [], options));
        expect(mockLatestScreenProps.get('More')?.preventNativeSelection).toBe(false);

        // When the user taps Expenses, whose press is pending until it is sent
        pressPreventedTab('Expenses');

        // Then the bar shows Expenses selected over Spend, and a tap on More is prevented meanwhile, since the item of
        // the pending press is the one the bar shows as selected
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('Expenses');
        expect(mockLatestScreenProps.get('Expenses')?.hostedContentSourceScreenKey).toBe('More');
        expect(mockLatestScreenProps.get('More')?.preventNativeSelection).toBe(true);
        expect(mockLatestScreenProps.get('More')?.hostedContentSourceScreenKey).toBeUndefined();

        // When the press is sent and starts no navigation
        runPendingTabPress();

        // Then native may select More at the tap again
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('More');
        expect(mockLatestScreenProps.get('More')?.preventNativeSelection).toBe(false);
    });

    it('gives a pressed placeholder precedence over the item shown as selected in place of the focused tab', () => {
        useTabsThatTradePlaces();
        // Given a cold start on Spend drawn in More, as on a saved search, then Inbox focused and the More menu opened
        // over it, so Inbox and More trade places
        const navigation = buildNavigation();
        const options = getFlatNavOptionsWithSpendHost('More');
        const screen = render(renderTabView(buildFlatNavTabState('Spend'), navigation, [], options));
        screen.rerender(renderTabView(buildFlatNavTabState('Inbox'), navigation, [], options));
        screen.rerender(renderTabView(buildFlatNavTabState('Inbox'), navigation, [], getOptionsWithSelectedItem(options, 'More')));
        expect(mockLatestHostProps?.tabBarItemOrder).toEqual(['More', 'Expenses', 'Reports', 'Inbox']);

        // When the user taps Expenses, whose press is sent in the next task, so the menu still names More in this render
        expect(mockLatestScreenProps.get('Expenses')?.preventNativeSelection).toBe(true);
        pressPreventedTab('Expenses');

        // Then the tab Spend is drawn in is selected in the place of Expenses with the Expenses item, and Inbox is back
        // under its own item, so the bar highlights the pressed item rather than Inbox
        expect(mockLatestHostProps?.navStateRequest.selectedScreenKey).toBe('More');
        expect(mockLatestHostProps?.tabBarItemOrder).toEqual(['Inbox', 'More', 'Reports', 'Expenses']);
        expect(mockLatestScreenProps.get('More')?.title).toBe('Expenses');
        expect(mockLatestScreenProps.get('Inbox')?.title).toBe('Inbox');
        // And Spend is laid out under it, so the tab does not stay empty while the navigation of the press renders
        expect(getHiddenRouteDisplay(screen, 'Spend-key')).toBeUndefined();
        // And the press then reaches the Expenses listener
        runPendingTabPress();
        expect(navigation.emit).toHaveBeenCalledWith({type: 'tabPress', target: 'Expenses-key'});
    });

    it('hides a hidden route without a host while it is not focused', () => {
        // Given Account, which has no host, visited and then left for Inbox
        const navigation = buildNavigation();
        const screen = render(renderTabView(buildFlatNavTabState('Account'), navigation, [], FLAT_NAV_OPTIONS));
        screen.rerender(renderTabView(buildFlatNavTabState('Inbox'), navigation, [], FLAT_NAV_OPTIONS));

        // When the view Account is drawn in is laid out
        // Then it is hidden, since it is drawn over the content of Inbox, the tab it shares
        expect(getHiddenRouteDisplay(screen, 'Account-key')).toBe('none');
    });
});
