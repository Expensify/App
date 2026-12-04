/**
 * The placeholder items of the flat nav native tab bar. Expenses, Reports and More are tabs of their own in the native
 * bar, but no screen is behind them: the Search, Insights and Workspaces routes are hidden from the bar and shown
 * under the placeholder of their slot, which the bar then shows as selected.
 */
import type {FlatNavSectionID} from '@libs/Navigation/FlatNav/types';
import type {FlatNavTabBarSlot} from '@libs/Navigation/FlatNavTabBar/FLAT_NAV_TAB_BAR_SLOT';
import FLAT_NAV_TAB_BAR_SLOT from '@libs/Navigation/FlatNavTabBar/FLAT_NAV_TAB_BAR_SLOT';
import getFlatNavTabBarSlot from '@libs/Navigation/FlatNavTabBar/getFlatNavTabBarSlot';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {isSearchRootParams} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import type {NavigationAction, NavigationState, PartialState} from '@react-navigation/native';
import type {ValueOf} from 'type-fest';

import type {NativeTabGlyphName, NativeTabName} from './NATIVE_TAB_GLYPHS';

import NATIVE_TAB_GLYPHS from './NATIVE_TAB_GLYPHS';

type NativeTabItemName = ValueOf<typeof SCREENS.NATIVE_TAB_ITEM>;

/** A route that can have an item in the native tab bar. */
type NativeTabRouteName = NativeTabName | NativeTabItemName;

const NATIVE_TAB_ITEM_SLOTS = {
    [SCREENS.NATIVE_TAB_ITEM.EXPENSES]: FLAT_NAV_TAB_BAR_SLOT.EXPENSES,
    [SCREENS.NATIVE_TAB_ITEM.REPORTS]: FLAT_NAV_TAB_BAR_SLOT.REPORTS,
    [SCREENS.NATIVE_TAB_ITEM.MORE]: FLAT_NAV_TAB_BAR_SLOT.MORE,
} as const satisfies Record<NativeTabItemName, FlatNavTabBarSlot>;

const NATIVE_TAB_ITEM_NAMES: ReadonlySet<string> = new Set(Object.values(SCREENS.NATIVE_TAB_ITEM));

function isNativeTabItemName(routeName: string): routeName is NativeTabItemName {
    return NATIVE_TAB_ITEM_NAMES.has(routeName);
}

const FLAT_NAV_TAB_BAR_SLOTS: ReadonlySet<string> = new Set(Object.values(FLAT_NAV_TAB_BAR_SLOT));

/** Whether the route can have an item in the native tab bar. A tab with no glyph, like the Concierge page, never has one. */
function isNativeTabRouteName(routeName: string): routeName is NativeTabRouteName {
    return isNativeTabItemName(routeName) || (routeName in NATIVE_TAB_GLYPHS && !FLAT_NAV_TAB_BAR_SLOTS.has(routeName));
}

/** Placeholders draw the glyph of their slot, every other tab the glyph of its route. */
function getNativeTabGlyphName(routeName: NativeTabRouteName): NativeTabGlyphName {
    return isNativeTabItemName(routeName) ? NATIVE_TAB_ITEM_SLOTS[routeName] : routeName;
}

/** A navigation to a placeholder, which the tab press handlers replace with their own navigation. */
function isNavigationToNativeTabItem(action: NavigationAction) {
    if (action.type !== CONST.NAVIGATION.ACTION_TYPE.NAVIGATE && action.type !== CONST.NAVIGATION.ACTION_TYPE.JUMP_TO) {
        return false;
    }
    const payload: unknown = action.payload;
    return !!payload && typeof payload === 'object' && 'name' in payload && typeof payload.name === 'string' && isNativeTabItemName(payload.name);
}

/** The Search tab route in the tab navigator state */
function findSearchTabRoute(tabState: NavigationState | undefined) {
    return tabState?.routes.find((tabRoute) => tabRoute.name === NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);
}

/** The `searchKey` param of the search the Search tab route shows. Reads a partial cold start state too. */
function getSearchTabSearchKey(searchTabRoute: {state?: NavigationState | PartialState<NavigationState>} | undefined): SearchKey | undefined {
    const params = searchTabRoute?.state?.routes.findLast((searchRoute) => searchRoute.name === SCREENS.SEARCH.ROOT)?.params;
    return isSearchRootParams(params) ? params.searchKey : undefined;
}

/**
 * The placeholder whose bar item shows as selected for a hidden tab route, or undefined for a route the flat nav bar
 * has no slot for, such as Account. Search takes the slot of its section, see useNativeFlatNavSearchSection, and stays
 * mounted when its section changes, see `tabBarItemHostRouteName` in patches/react-navigation/details.md.
 */
function getFlatNavTabHostRouteName(routeName: string, searchSectionID: FlatNavSectionID | undefined): NativeTabItemName | undefined {
    const slot = getFlatNavTabBarSlot({focusedTabRouteName: routeName, activeFlatNavSectionID: searchSectionID});
    return Object.values(SCREENS.NATIVE_TAB_ITEM).find((itemName) => NATIVE_TAB_ITEM_SLOTS[itemName] === slot);
}

/**
 * The hidden tab route a press on a placeholder opens: Search for Expenses and Reports. More opens a menu, so it names
 * no route. See `tabBarItemHiddenRouteName` in patches/react-navigation/details.md.
 */
function getFlatNavTabHiddenRouteName(routeName: string): typeof NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR | undefined {
    return routeName === SCREENS.NATIVE_TAB_ITEM.EXPENSES || routeName === SCREENS.NATIVE_TAB_ITEM.REPORTS ? NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR : undefined;
}

export {
    findSearchTabRoute,
    getFlatNavTabHiddenRouteName,
    getFlatNavTabHostRouteName,
    getNativeTabGlyphName,
    getSearchTabSearchKey,
    isNativeTabItemName,
    isNativeTabRouteName,
    isNavigationToNativeTabItem,
};
export type {NativeTabRouteName};
