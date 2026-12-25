/**
 * The presses of the Expenses, Reports and More items of the flat nav native bar. Expenses and Reports open Search on
 * the query the user last left that search with, Reports on the search the user last had open in the Reports section,
 * and More opens the More menu. The router never focuses these
 * placeholders, see tabRouterOverride, so their own navigation does nothing and the press is the whole tap.
 */
import {createMoreMenuCardVisibility, startMoreMenuCardExit} from '@components/Navigation/MoreMenu/moreMenuCardMotion';
import MoreMenuPopover from '@components/Navigation/MoreMenu/MoreMenuPopover';
import {useSearchSelectionActions} from '@components/Search/SearchContext';

import useOnyx from '@hooks/useOnyx';
import useReadIsMyReportsListed from '@hooks/useReadIsMyReportsListed';

import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import Log from '@libs/Log';
import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import {getFlatNavSectionIDForSearchKey} from '@libs/Navigation/FlatNav/FlatNavUtils';
import {findSearchTabRoute, getSearchTabSearchKey} from '@libs/Navigation/FlatNav/searchTabRouteUtils';
import openSearchFromTabBar from '@libs/Navigation/FlatNavTabBar/openSearchFromTabBar';
import {getSpendTabSearch, navigateToSpendTab, showSpendTabSearchOnMountedSearchPage} from '@libs/SearchNavigationUtils';
import type {SpendTabSearch} from '@libs/SearchNavigationUtils';
import {buildMyReportsSearchQuery} from '@libs/SearchSuggestionUtils';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import {lastExpensesSearchQuerySelector, lastMyReportsSearchQuerySelector, lastReportsSearchQuerySelector} from '@src/selectors/SearchFilters';
import type {FlatNavLastSearchKeyBySection} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {accountIDSelector, authTokenTypeSelector} from '@selectors/Session';
import React, {useContext, useEffect, useRef, useState} from 'react';
import {Image} from 'react-native';

import type {MoreMenuState} from './MoreMenuStateContext';
import type {NativeTabLayoutProps} from './NativeTabLayout';

import MoreMenuStateContext from './MoreMenuStateContext';
import RememberedReportsTabPressListener from './RememberedReportsTabPressListener';
import {addCreateMenuOpenListener} from './useNativeTabBarCreateMenuState';

const reportsLastSearchKeySelector = (lastSearchKeyBySection: OnyxEntry<FlatNavLastSearchKeyBySection>) => lastSearchKeyBySection?.[FLAT_NAV.SECTION.REPORTS];

/** Items with press listeners of their own below, which close or toggle the More menu themselves, so the listener that only closes it skips them. */
const FLAT_NAV_PRESS_HANDLED_ROUTE_NAMES = new Set<string>([SCREENS.NATIVE_TAB_ITEM.EXPENSES, SCREENS.NATIVE_TAB_ITEM.REPORTS, SCREENS.NATIVE_TAB_ITEM.MORE]);

function FlatNavTabPressListeners({state, descriptors}: Pick<NativeTabLayoutProps, 'state' | 'descriptors'>) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const [lastExpensesSearchQuery] = useOnyx(ONYXKEYS.SEARCH_FILTERS, {selector: lastExpensesSearchQuerySelector});
    const [lastReportsSearchQuery] = useOnyx(ONYXKEYS.SEARCH_FILTERS, {selector: lastReportsSearchQuerySelector});
    const [lastMyReportsSearchQuery] = useOnyx(ONYXKEYS.SEARCH_FILTERS, {selector: lastMyReportsSearchQuerySelector});
    const [accountID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const [reportsLastSearchKey] = useOnyx(ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION, {selector: reportsLastSearchKeySelector});
    // All reports is listed for every user, and whether My reports is listed is read at the press. Only the other
    // searches of the Reports section need the sections built to tell whether they can still be opened.
    const isMyReportsKeyRemembered = reportsLastSearchKey === CONST.SEARCH.SEARCH_KEYS.MY_REPORTS;
    const readIsMyReportsListed = useReadIsMyReportsListed();
    const rememberedReportsSearchKey = reportsLastSearchKey !== CONST.SEARCH.SEARCH_KEYS.REPORTS && !isMyReportsKeyRemembered ? reportsLastSearchKey : undefined;
    const {clearSelectedTransactions} = useSearchSelectionActions();
    // The menu is mounted only while it is open or closing, so its data is not read the rest of the time.
    const [moreMenuState, setMoreMenuState] = useContext(MoreMenuStateContext);
    // Each opening gets values of its own, whose entry the menu runs as it mounts. A menu opened again while it animates
    // out is drawn afresh and plays its entrance again, and the end of the stopped exit, which native reports later, lands
    // on the values of the old menu.
    const [moreMenuVisibility, setMoreMenuVisibility] = useState(createMoreMenuCardVisibility);
    const [moreMenuOpeningCount, setMoreMenuOpeningCount] = useState(0);
    // The tab the menu was opened over. A bar press switches the tab while the menu animates out, and the menu keeps
    // highlighting the entry it was opened on until it is gone.
    const [moreMenuFocusedTabRouteName, setMoreMenuFocusedTabRouteName] = useState<string>();
    const getTabNavigation = (routeName: string) => descriptors[state.routes.find((tabRoute) => tabRoute.name === routeName)?.key ?? '']?.navigation;
    const searchNavigation = getTabNavigation(NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);
    const expensesNavigation = getTabNavigation(SCREENS.NATIVE_TAB_ITEM.EXPENSES);
    const reportsNavigation = getTabNavigation(SCREENS.NATIVE_TAB_ITEM.REPORTS);
    const moreNavigation = getTabNavigation(SCREENS.NATIVE_TAB_ITEM.MORE);

    // A navigation through the search route hands Search its search in the tab route params, which Search takes only in its
    // next render. A tap made before then would navigate Search directly and be overridden by those params, so it waits.
    const pendingSearchNavigation = useRef<{isPending: boolean; queuedSearch?: {search: SpendTabSearch; lastSearchQuery: string | undefined}}>({isPending: false});
    const getCurrentSearchTabRoute = () => findSearchTabRoute(searchNavigation?.getState());

    // Focus and the current search are read at the press, not from the last render, so a quick second tap sees the
    // navigation the first one made.
    const openSpendTab = (search: SpendTabSearch, lastSearchQuery: string | undefined) => {
        const isSearchFocused = !!searchNavigation?.isFocused();
        // A press made after leaving the pending Search for another tab is not queued, since the queue is replayed only
        // for a user still on Search. It navigates from that tab like any other press.
        if (pendingSearchNavigation.current.isPending && isSearchFocused) {
            pendingSearchNavigation.current.queuedSearch = {search, lastSearchQuery};
            return;
        }
        const searchTabRoute = getCurrentSearchTabRoute();
        // Search already on this search: the tap is a repeated selection, which the native bar answers by itself.
        if (isSearchFocused && getSearchTabSearchKey(searchTabRoute) === search.searchKey) {
            return;
        }
        // With the Search page on top of the Search tab the tap only changes its search, as its type tabs do. A tab not
        // mounted yet, or one with another screen on top, is opened through the search route.
        const searchNavigatorState = searchTabRoute?.state;
        const isSearchPageOnTop = searchNavigatorState?.routes.at(searchNavigatorState.index ?? -1)?.name === SCREENS.SEARCH.ROOT;
        const mountedSearchNavigatorState = isSearchPageOnTop && searchNavigatorState?.stale === false ? searchNavigatorState : undefined;
        // On Search the new search is pushed as params, so Back returns to the previous one. From another tab the search
        // replaces the one Search had, and the tab navigator jumps to Search.
        const tabNavigatorStateKeyToFocusSearchIn = isSearchFocused ? undefined : state.key;
        openSearchFromTabBar(
            () =>
                mountedSearchNavigatorState
                    ? showSpendTabSearchOnMountedSearchPage(search, lastSearchQuery, clearSelectedTransactions, mountedSearchNavigatorState, tabNavigatorStateKeyToFocusSearchIn)
                    : navigateToSpendTab(search, lastSearchQuery, clearSelectedTransactions),
            isSearchFocused,
            session,
        );
        // Only a navigation through the search route replaces the Search tab route params, so only that one leaves Search pending.
        pendingSearchNavigation.current = {isPending: getCurrentSearchTabRoute()?.params !== searchTabRoute?.params};
    };

    // The tab navigator reports its new state after Search has taken the params.
    useEffect(
        () =>
            searchNavigation?.addListener('state', () => {
                const {isPending, queuedSearch} = pendingSearchNavigation.current;
                if (!isPending) {
                    return;
                }
                pendingSearchNavigation.current = {isPending: false};
                // A user who left Search for another tab in the meantime is not pulled back to it.
                if (queuedSearch && searchNavigation.isFocused()) {
                    openSpendTab(queuedSearch.search, queuedSearch.lastSearchQuery);
                }
            }),
        [searchNavigation, openSpendTab],
    );

    const openMoreMenu = () => {
        // A menu opened again while it animates out stops the exit, so its end does not unmount the menu.
        moreMenuVisibility.exit.stopAnimation();
        setMoreMenuVisibility(createMoreMenuCardVisibility());
        setMoreMenuFocusedTabRouteName(state.routes.at(state.index)?.name);
        setMoreMenuOpeningCount((count) => count + 1);
        setMoreMenuState('open');
    };

    // The exit starts before the state changes: a bar press renders the tab it opens at the end of the press, together
    // with this state, and the native driver starts the exit on the UI thread without waiting for that render.
    const exitMoreMenu = (closingState: Extract<MoreMenuState, 'closing' | 'closingAfterPick'>, openPickedItem?: () => Promise<void> | void) => {
        if (moreMenuState !== 'open') {
            openPickedItem?.();
            return;
        }
        // This can run after the menu was opened again, so it unmounts only the menu this exit closed.
        const unmountClosedMoreMenu = () => setMoreMenuState((previousState) => (previousState === closingState ? 'closed' : previousState));
        let pickedItemOpening: Promise<void> | void;
        startMoreMenuCardExit(moreMenuVisibility, ({finished}) => {
            if (!finished) {
                return;
            }
            if (!pickedItemOpening) {
                unmountClosedMoreMenu();
                return;
            }
            // An entry that opens after a lookup can navigate after the exit has ended. The menu keeps the More item
            // selected until then, or the selection would go back to the tab under the menu and return.
            pickedItemOpening.finally(unmountClosedMoreMenu);
        });
        setMoreMenuState(closingState);
        pickedItemOpening = openPickedItem?.();
    };
    const closeMoreMenu = () => exitMoreMenu('closing');

    // The menu leaves the bar in view, so a tap on any other item closes it while the item does what it always does, and a
    // tap on More closes it as well.
    const otherTabNavigations = state.routes.filter((tabRoute) => !FLAT_NAV_PRESS_HANDLED_ROUTE_NAMES.has(tabRoute.name)).map((tabRoute) => descriptors[tabRoute.key]?.navigation);

    const getIsReportsSectionOnScreen = () =>
        !!searchNavigation?.isFocused() && getFlatNavSectionIDForSearchKey(getSearchTabSearchKey(getCurrentSearchTabRoute())) === FLAT_NAV.SECTION.REPORTS;

    // A press while Search shows a search of the Reports section opens all reports rather than the remembered search,
    // as the Reports row of the wide layout does.
    const openReportsSearch = (search: SpendTabSearch, lastSearchQuery: string | undefined) => {
        closeMoreMenu();
        if (getIsReportsSectionOnScreen()) {
            openSpendTab(getSpendTabSearch(CONST.SEARCH.SEARCH_KEYS.REPORTS), lastReportsSearchQuery);
            return;
        }
        openSpendTab(search, lastSearchQuery);
    };

    const openAllReportsSearch = () => openReportsSearch(getSpendTabSearch(CONST.SEARCH.SEARCH_KEYS.REPORTS), lastReportsSearchQuery);

    // Counts the presses of the bar. Native can hand JS several presses in one batch while JS is busy, and the read below
    // finishes only after all of them, so a Reports press that a later press followed doesn't pull the user back to Search.
    const barPressCount = useRef(0);
    const countBarPress = (onPress: () => void) => () => {
        barPressCount.current += 1;
        onPress();
    };

    // A remembered My reports the user can no longer see opens all reports
    const openListedReportsSearch = async (isLatestBarPress: () => boolean) => {
        // With the Reports section on screen the press opens all reports whatever the role, so the role isn't read
        if (!isMyReportsKeyRemembered || !accountID || getIsReportsSectionOnScreen()) {
            openAllReportsSearch();
            return;
        }
        // A failed read opens all reports, as the user would otherwise be left on the tab they pressed from
        let isMyReportsListed = false;
        try {
            isMyReportsListed = await readIsMyReportsListed();
        } catch (error) {
            Log.warn('[FlatNavTabPressListeners] Failed to read whether My reports is listed', {error});
        }
        if (!isLatestBarPress()) {
            return;
        }
        if (!isMyReportsListed) {
            openAllReportsSearch();
            return;
        }
        openReportsSearch({searchKey: CONST.SEARCH.SEARCH_KEYS.MY_REPORTS, searchQuery: buildMyReportsSearchQuery(accountID)}, lastMyReportsSearchQuery);
    };

    useEffect(() => {
        const removeListeners = [
            expensesNavigation?.addListener(
                'tabPress',
                countBarPress(() => {
                    closeMoreMenu();
                    openSpendTab(getSpendTabSearch(CONST.SEARCH.SEARCH_KEYS.EXPENSES), lastExpensesSearchQuery);
                }),
            ),
            // A remembered Reports search is resolved and opened by the listener that mounts for it below.
            rememberedReportsSearchKey
                ? undefined
                : reportsNavigation?.addListener(
                      'tabPress',
                      countBarPress(() => {
                          const pressCount = barPressCount.current;
                          const isLatestBarPress = () => barPressCount.current === pressCount;
                          // A navigation that throws after the read is only logged, as falling back would navigate a second time
                          openListedReportsSearch(isLatestBarPress).catch((error: unknown) => {
                              Log.warn('[FlatNavTabPressListeners] Failed to open the Reports search', {error});
                          });
                      }),
                  ),
            moreNavigation?.addListener(
                'tabPress',
                countBarPress(() => interceptAnonymousUser(() => (moreMenuState === 'open' ? closeMoreMenu() : openMoreMenu()), session)),
            ),
            ...otherTabNavigations.map((tabNavigation) => tabNavigation?.addListener('tabPress', countBarPress(closeMoreMenu))),
        ];
        return () => {
            for (const removeListener of removeListeners) {
                removeListener?.();
            }
        };
    }, [
        expensesNavigation,
        reportsNavigation,
        moreNavigation,
        otherTabNavigations,
        openSpendTab,
        openListedReportsSearch,
        countBarPress,
        closeMoreMenu,
        openMoreMenu,
        moreMenuState,
        session,
        lastExpensesSearchQuery,
        rememberedReportsSearchKey,
    ]);

    // A navigation to another tab that does not come from the bar, such as a deep link, also leaves the menu behind. A tab
    // settling its own nested state, as Search does when it takes its params, does not.
    useEffect(
        () =>
            moreNavigation?.addListener('state', (event) => {
                const tabState = event.data.state;
                if (tabState.routes.at(tabState.index)?.name === moreMenuFocusedTabRouteName) {
                    return;
                }
                closeMoreMenu();
            }),
        [moreNavigation, closeMoreMenu, moreMenuFocusedTabRouteName],
    );

    // A screen opened over the tabs, such as a report from a notification, leaves the menu behind too, so Android back
    // goes to that screen rather than to the hidden menu.
    useEffect(() => moreNavigation?.getParent()?.addListener('blur', closeMoreMenu), [moreNavigation, closeMoreMenu]);

    // The create button of a vertical bar sits outside the area whose press closes the menu, so the menu closes when the
    // create menu opens instead.
    useEffect(() => addCreateMenuOpenListener(closeMoreMenu), [closeMoreMenu]);

    // Both selection states of an icon are drawn at one width, so either tells how wide the bar draws the item.
    const getTabBarItemIconWidths = () =>
        state.routes.flatMap((tabRoute) => {
            const {tabBarIcon, tabBarItemHidden} = descriptors[tabRoute.key]?.options ?? {};
            const icon = typeof tabBarIcon === 'function' ? tabBarIcon({focused: false}) : tabBarIcon;
            const iconWidth = !tabBarItemHidden && icon?.type === 'image' ? Image.resolveAssetSource(icon.source)?.width : undefined;
            return iconWidth === undefined ? [] : [iconWidth];
        });

    return (
        <>
            {!!rememberedReportsSearchKey && !!reportsNavigation && (
                <RememberedReportsTabPressListener
                    reportsNavigation={reportsNavigation}
                    lastSearchKey={rememberedReportsSearchKey}
                    onPress={openReportsSearch}
                />
            )}
            {moreMenuState !== 'closed' && (
                <MoreMenuPopover
                    key={moreMenuOpeningCount}
                    isVisible={moreMenuState === 'open'}
                    onClose={closeMoreMenu}
                    onItemPicked={(openItem) => exitMoreMenu('closingAfterPick', openItem)}
                    visibility={moreMenuVisibility}
                    focusedTabRouteName={moreMenuFocusedTabRouteName}
                    tabBarItemIconWidths={getTabBarItemIconWidths()}
                />
            )}
        </>
    );
}

export default FlatNavTabPressListeners;
