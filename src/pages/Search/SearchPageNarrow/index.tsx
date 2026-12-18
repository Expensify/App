import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import ChartTooltipPortalHost from '@components/Charts/components/ChartTooltipPortalHost';
import CollapsibleHeaderOnKeyboardGroup from '@components/CollapsibleHeaderOnKeyboard/Group';
import CollapsibleHeaderOnKeyboardGroupMember from '@components/CollapsibleHeaderOnKeyboard/GroupMember';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import {useHorizontalSafeAreaClipBleed} from '@components/HorizontalSafeArea/useHorizontalSafeAreaReach';
import NAVIGATION_TABS from '@components/Navigation/NavigationTabBar/NAVIGATION_TABS';
import useTabBarCoveredHeight from '@components/Navigation/TabBarBottomContent/useTabBarCoveredHeight';
import useTabRootScreenWrapperProps from '@components/Navigation/TabBarBottomContent/useTabRootScreenWrapperProps';
import PulsingView from '@components/PulsingView';
import ReceiptScanDropZone from '@components/ReceiptScanDropZone';
import ScreenWrapper from '@components/ScreenWrapper';
import {ScrollOffsetContext} from '@components/ScrollOffsetContextProvider';
import Search from '@components/Search';
import {useSearchResultsContext, useSearchSelectionActions} from '@components/Search/SearchContext';
import SearchLoadingSkeleton from '@components/Search/SearchLoadingSkeleton';
import SearchPageHeaderNarrow from '@components/Search/SearchPageHeader/SearchPageHeaderNarrow';
import SearchResultsSwap from '@components/Search/SearchResultsSwap';
import SearchSelectionFooter from '@components/Search/SearchSelectionFooter';
import SearchWithNavigationDeferredMount from '@components/Search/SearchWithNavigationDeferredMount';
import type {SearchParams, SearchQueryJSON} from '@components/Search/types';
import SearchRowSkeleton from '@components/Skeletons/SearchRowSkeleton';
import useTabSwipeProgress from '@components/TabSwipeArea/useTabSwipeProgress';

import useAndroidBackButtonHandler from '@hooks/useAndroidBackButtonHandler';
import useEndSubmitNavigationSpans from '@hooks/useEndSubmitNavigationSpans';
import {useLoadingBarVisibility} from '@hooks/useInFlightRequests';
import useIsInPreloadedTab from '@hooks/useIsInPreloadedTab';
import useIsMobileWebLandscape from '@hooks/useIsMobileWebLandscape';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useLocalize from '@hooks/useLocalize';
import useMarkPreloadedTabContentReady from '@hooks/useMarkPreloadedTabContentReady';
import useNetwork from '@hooks/useNetwork';
import usePermissions from '@hooks/usePermissions';
import usePrevious from '@hooks/usePrevious';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';
import useScrollEventEmitter from '@hooks/useScrollEventEmitter';
import useSearchListContentContainerStyle from '@hooks/useSearchListContentContainerStyle';
import useSearchLoadingState from '@hooks/useSearchLoadingState';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import {turnOffMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SearchFullscreenNavigatorParamList} from '@libs/Navigation/types';
import {buildCannedSearchQuery, buildSearchQueryJSON, getQueryWithoutGroupBy} from '@libs/SearchQueryUtils';
import {isSearchDataLoaded, isSearchPending} from '@libs/SearchUIUtils';
import {getPendingSubmitFollowUpAction} from '@libs/telemetry/submitFollowUpAction';

import variables from '@styles/variables';

import {searchInServer} from '@userActions/Report';
import {search} from '@userActions/Search';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {SearchResults} from '@src/types/onyx';

import type {ComponentRef} from 'react';

import {useFocusEffect, useNavigation, useRoute} from '@react-navigation/native';
import React, {useCallback, useContext, useEffect, useRef, useState, useTransition} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {clamp, FadeIn, useAnimatedScrollHandler, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import type {ScrollAwayHeaderContainerHandle} from './ScrollAwayHeaderContainer/types';

import FloatingFiltersBar from './FloatingFiltersBar';
import ScrollAwayHeaderContainer from './ScrollAwayHeaderContainer';
import SearchTabSwipeArea from './SearchTabSwipeArea';
import {SearchActionsBarSwitch, SearchFiltersBarSwitch, SearchPageInputSwitch, SearchTypeMenuSwitch} from './Switches';

const TOO_CLOSE_TO_BOTTOM_DISTANCE = 10;
const ANIMATION_DURATION_IN_MS = 300;

type SearchPageNarrowProps = {
    queryJSON?: SearchQueryJSON;
    searchResults?: SearchResults;

    /** The last query whose results resolved. Drives the results area so it holds the current results while a new query loads. */
    contentQueryJSON?: SearchQueryJSON;

    /** Results for `contentQueryJSON`. */
    contentSearchResults?: SearchResults;

    isMobileSelectionModeEnabled: boolean;
    onSortPressedCallback: () => void;
    /** Overlay rendered above Search content during expense-creation flows (SearchStaticList or null). */
    searchOverlayContent: React.ReactNode;
    /** Callback for Search to signal that real content is ready and the overlay can be dismissed. */
    onSearchContentReady: () => void;
    /** Whether any search filter bars are active (affects content container padding). */
    hasFilterBars: boolean;
    /** Whether the overlay lifecycle is active (used to trigger onSearchLayout independently of overlay content). */
    isOverlayActive: boolean;
};

function SearchPageNarrow({
    queryJSON,
    searchResults,
    contentQueryJSON,
    contentSearchResults,
    isMobileSelectionModeEnabled,
    onSortPressedCallback,
    searchOverlayContent,
    onSearchContentReady,
    hasFilterBars,
    isOverlayActive,
}: SearchPageNarrowProps) {
    const shouldShowLoadingSkeleton = useSearchLoadingState(contentQueryJSON, contentSearchResults);

    // A hash change swaps the content layer while the previous results are still displayed, so the incoming layer
    // must not flash a skeleton over them. The first render has no previous hash so it keeps its skeleton.
    const previousContentHash = usePrevious(contentQueryJSON?.hash);
    const isReplacingPreviousContent = previousContentHash !== undefined && previousContentHash !== contentQueryJSON?.hash;
    const {translate} = useLocalize();
    const {windowHeight} = useWindowDimensions();
    const styles = useThemeStyles();
    const {pageGutterMargin} = useLayoutSpacing();
    const tabRootScreenWrapperProps = useTabRootScreenWrapperProps(NAVIGATION_TABS.SEARCH);
    const tabBarCoveredHeight = useTabBarCoveredHeight();
    const {paddingBottom: safeAreaPaddingBottom} = useSafeAreaPaddings(true);
    // The footer is shown and hidden by its own selection state, so its height is read from layout.
    const [footerHeight, setFooterHeight] = useState(0);
    const StyleUtils = useStyleUtils();
    const horizontalSafeAreaClipBleedStyle = useHorizontalSafeAreaClipBleed();
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const {shouldUseLiveData} = useSearchResultsContext();
    const {isOffline} = useNetwork();
    const shouldScrollMainHeader = useIsMobileWebLandscape();
    const scrollAwayHeaderRef = useRef<ScrollAwayHeaderContainerHandle>(null);
    const searchListContentContainerStyle = useSearchListContentContainerStyle(hasFilterBars);

    const shouldShowLoadingBarForReports = useLoadingBarVisibility();
    // Controls the visibility of the educational tooltip based on user scrolling.
    // Hides the tooltip when the user is scrolling and displays it once scrolling stops.
    const triggerScrollEvent = useScrollEventEmitter();
    const route = useRoute<PlatformStackRouteProp<SearchFullscreenNavigatorParamList, typeof SCREENS.SEARCH.ROOT>>();
    const {saveScrollOffset} = useContext(ScrollOffsetContext);
    const receiptDropTargetRef = useRef<ComponentRef<typeof View>>(null);

    const scrollOffset = useSharedValue(0);
    const swipeProgress = useTabSwipeProgress();
    const topBarOffset = useSharedValue<number>(StyleUtils.searchHeaderDefaultOffset);

    // Distance the header may travel before it is fully off screen. Only used while the header floats above the list;
    // where it scrolls away with the list area there is nothing to animate.
    const minTopBarOffset = -StyleUtils.getSearchNarrowHeaderHeight(hasFilterBars);

    // The filter chips scroll sideways, so a drag on them must not change the tab. The strip is free again once the chips have scrolled away.
    const filtersBarInset = useDerivedValue(() => (hasFilterBars && topBarOffset.get() > minTopBarOffset ? -minTopBarOffset : 0));

    const handleBackButtonPress = () => {
        if (!isMobileSelectionModeEnabled) {
            return false;
        }
        topBarOffset.set(StyleUtils.searchHeaderDefaultOffset);
        clearSelectedTransactions();
        turnOffMobileSelectionMode();
        return true;
    };

    useAndroidBackButtonHandler(handleBackButtonPress);

    const topBarAnimatedStyle = useAnimatedStyle(() => ({
        top: topBarOffset.get(),
    }));

    // Lets the scroll-away header come back when the list reaches its top (see ScrollAwayHeaderContainer).
    const onListScrollForScrollAwayHeader = (offset: number) => scrollAwayHeaderRef.current?.onListScroll(offset);

    const scrollHandler = useAnimatedScrollHandler(
        {
            onScroll: (event) => {
                scheduleOnRN(triggerScrollEvent);
                const {contentOffset, layoutMeasurement, contentSize} = event;
                const currentOffset = contentOffset.y;
                if (shouldScrollMainHeader) {
                    scheduleOnRN(onListScrollForScrollAwayHeader, currentOffset);
                }
                if (windowHeight > contentSize.height) {
                    topBarOffset.set(StyleUtils.searchHeaderDefaultOffset);
                    return;
                }
                const isScrollingDown = currentOffset > scrollOffset.get();
                const distanceScrolled = currentOffset - scrollOffset.get();

                scheduleOnRN(saveScrollOffset, route, currentOffset);

                if (isScrollingDown && contentOffset.y > 0) {
                    topBarOffset.set(clamp(topBarOffset.get() - distanceScrolled, minTopBarOffset, StyleUtils.searchHeaderDefaultOffset));
                } else if (!isScrollingDown && distanceScrolled < 0 && contentOffset.y + layoutMeasurement.height < contentSize.height - TOO_CLOSE_TO_BOTTOM_DISTANCE) {
                    topBarOffset.set(withTiming(StyleUtils.searchHeaderDefaultOffset, {duration: ANIMATION_DURATION_IN_MS}));
                }
                scrollOffset.set(currentOffset);
            },
        },
        [hasFilterBars, windowHeight, shouldScrollMainHeader],
    );

    const handleOnBackButtonPress = () => Navigation.goBack(ROUTES.SEARCH_ROOT.getRoute({query: buildCannedSearchQuery(), searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES}));

    const {isBetaEnabled} = usePermissions();
    const isTravelApprovalEnabled = isBetaEnabled(CONST.BETAS.TRAVEL_APPROVAL);
    const handleSearchAction = (value: SearchParams | string) => {
        if (typeof value === 'string') {
            searchInServer(value);
        } else {
            search({...value, shouldReturnTripRooms: isTravelApprovalEnabled});
        }
    };

    const navigation = useNavigation();
    // When pre-inserted behind the RHP (not focused), always start in static rendering
    // mode so we stay at the lightweight static list until focus arrives. This avoids
    // mounting the heavy Search component while hidden and ensures the deferred write
    // mechanism works correctly: createTransaction registers the write in the next rAF,
    // and the full Search component flushes it when it mounts after focus-driven phase transition.
    const [useStaticRendering] = useState(() => {
        if (!navigation.isFocused()) {
            return true;
        }
        return getPendingSubmitFollowUpAction()?.followUpAction === CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.NAVIGATE_TO_SEARCH;
    });
    const [isInteractive, setIsInteractive] = useState(!useStaticRendering);
    const [isHeaderInteractive, setIsHeaderInteractive] = useState(!useStaticRendering);
    // A page mounted in the background, as native tabs mount Spend, keeps its skeleton still until it is first shown.
    const [hasBeenFocused, setHasBeenFocused] = useState(!useStaticRendering);
    const isHeaderInteractiveRef = useRef(isHeaderInteractive);
    const [, startTransition] = useTransition();
    useEffect(() => {
        isHeaderInteractiveRef.current = isHeaderInteractive;
    }, [isHeaderInteractive]);
    const onSearchLayout = () => {
        if (isHeaderInteractiveRef.current) {
            return;
        }
        startTransition(() => {
            setIsHeaderInteractive(true);
        });
    };

    const endSubmitNavigationSpans = useEndSubmitNavigationSpans({requireLayout: true});

    // Wait for focus before transitioning to the full interactive Search component.
    // When pre-inserted behind the RHP, this keeps the page at the lightweight static
    // list phase until it is actually visible, avoiding wasted work and premature span endings.
    // useFocusEffect avoids the extra re-renders that useIsFocused causes on every focus change.
    useFocusEffect(
        useCallback(() => {
            setHasBeenFocused(true);
            if (isInteractive) {
                return;
            }
            if (!isHeaderInteractive) {
                startTransition(() => {
                    setIsHeaderInteractive(true);
                });
                return;
            }
            startTransition(() => {
                setIsInteractive(true);
            });
        }, [isHeaderInteractive, isInteractive, startTransition]),
    );

    // A preloaded Spend tab builds its list from cached results while hidden; without them the placeholder counts as the
    // tab's first content. The search contexts get the saved query a render after the route, so it waits for them to match.
    // SearchQueryProvider drops the group-by from a trip query, so a trip query with a group-by is compared without it.
    // Only trip queries: an expense query without its group-by can equal the default query the contexts start with.
    const isInPreloadedTab = useIsInPreloadedTab();
    const markPreloadedTabContentReady = useMarkPreloadedTabContentReady();
    const isRouteQueryInContext = queryJSON?.inputQuery === route.params.q;
    const routeQueryJSON = isInPreloadedTab && !isInteractive && !isRouteQueryInContext ? buildSearchQueryJSON(route.params.q, route.params.rawQuery) : undefined;
    const hasRouteQuery =
        isRouteQueryInContext || (routeQueryJSON?.type === CONST.SEARCH.DATA_TYPES.TRIP && !!routeQueryJSON.groupBy && queryJSON?.inputQuery === getQueryWithoutGroupBy(routeQueryJSON));
    useEffect(() => {
        if (!isInPreloadedTab || isInteractive || !hasRouteQuery) {
            return;
        }
        if (shouldShowLoadingSkeleton) {
            markPreloadedTabContentReady();
            return;
        }
        startTransition(() => {
            setIsHeaderInteractive(true);
            setIsInteractive(true);
        });
    }, [isInPreloadedTab, isInteractive, hasRouteQuery, shouldShowLoadingSkeleton, markPreloadedTabContentReady, startTransition]);

    // contentQueryJSON falls back to queryJSON upstream, so the two are always absent together.
    if (!queryJSON || !contentQueryJSON) {
        return (
            <ScreenWrapper
                testID="SearchPageNarrow"
                style={styles.pv0}
                offlineIndicatorStyle={styles.mtAuto}
                shouldShowOfflineIndicator={!!searchResults}
            >
                <FullPageNotFoundView
                    shouldShow={!queryJSON}
                    onBackButtonPress={handleOnBackButtonPress}
                    shouldShowLink={false}
                />
            </ScreenWrapper>
        );
    }

    const isDataLoaded = shouldUseLiveData || isSearchDataLoaded(searchResults, queryJSON);
    // Use the request state because `isLoading` also covers temporary UI loading that should not keep this bar visible.
    const shouldShowLoadingState = !isOffline && (!isDataLoaded || isSearchPending(searchResults));
    const contentContainerStyle = !isMobileSelectionModeEnabled ? searchListContentContainerStyle : undefined;

    const shouldRenderLayoutProbe = (isOverlayActive || !isHeaderInteractive) && !searchOverlayContent;
    // Static rendering also covers Spend mounted in the background by native tabs, which may be first shown before
    // any results exist, so it needs the loading skeleton too. The submit overlay is the exception: Search has to
    // mount under it even without results, to flush the deferred write and dismiss the overlay.
    const shouldShowStaticLoadingSkeleton = shouldShowLoadingSkeleton && !isOverlayActive;

    const searchPageHeader = (
        <SearchPageHeaderNarrow
            queryJSON={queryJSON}
            shouldShowLoadingBar={shouldShowLoadingState || shouldShowLoadingBarForReports}
            isMobileSelectionModeEnabled={false}
        />
    );

    const searchFiltersBar = (
        <SearchFiltersBarSwitch
            showStatic={!isHeaderInteractive}
            queryJSON={queryJSON}
        />
    );

    const searchHeaderContent = (
        <PulsingView
            shouldPulse={!isHeaderInteractive}
            style={styles.flex1}
            wrapperStyle={[styles.flex1, styles.appBG]}
        >
            <CollapsibleHeaderOnKeyboardGroupMember>
                <SearchTypeMenuSwitch
                    showStatic={!isHeaderInteractive}
                    queryJSON={queryJSON}
                    swipeProgress={swipeProgress}
                />
            </CollapsibleHeaderOnKeyboardGroupMember>
            <View style={[styles.flex1, styles.flexRow, styles.pt2, pageGutterMargin, styles.mb3, styles.gap3]}>
                <SearchPageInputSwitch
                    showStatic={!isHeaderInteractive}
                    queryJSON={queryJSON}
                    onFocus={() => topBarOffset.set(StyleUtils.searchHeaderDefaultOffset)}
                />
                <SearchActionsBarSwitch
                    showStatic={!isHeaderInteractive}
                    queryJSON={queryJSON}
                    searchResults={searchResults}
                    onSort={onSortPressedCallback}
                />
            </View>
            {shouldScrollMainHeader && searchFiltersBar}
        </PulsingView>
    );

    const selectionModeHeader = (
        <>
            <HeaderWithBackButtonAndTitle
                title={translate('common.selectMultiple')}
                onBackButtonPress={() => {
                    topBarOffset.set(StyleUtils.searchHeaderDefaultOffset);
                    clearSelectedTransactions();
                    turnOffMobileSelectionMode();
                }}
            />
            <SearchPageHeaderNarrow
                queryJSON={queryJSON}
                shouldShowLoadingBar={false}
                isMobileSelectionModeEnabled
            />
        </>
    );

    return (
        <View
            ref={receiptDropTargetRef}
            style={styles.flex1}
        >
            <ReceiptScanDropZone
                dropZoneRef={receiptDropTargetRef}
                isDisabled={useStaticRendering && !isHeaderInteractive}
                dropWrapperStyle={{marginBottom: variables.bottomTabHeight}}
            >
                <ScreenWrapper
                    testID="SearchPageNarrow"
                    shouldEnableMaxHeight
                    shouldShowOfflineIndicator={!!searchResults}
                    {...tabRootScreenWrapperProps}
                    offlineIndicatorStyle={[styles.mtAuto, footerHeight > 0 ? styles.offlineIndicatorAboveFooter(footerHeight) : tabRootScreenWrapperProps.offlineIndicatorStyle]}
                    // The keyboard covers the tab bar the footer pads past, so the lift drops that band and adds back the safe area the KeyboardAvoidingView takes off.
                    keyboardVerticalOffset={footerHeight > 0 && tabBarCoveredHeight > 0 ? safeAreaPaddingBottom - tabBarCoveredHeight : undefined}
                >
                    <View style={[styles.flex1, styles.overflowHidden, horizontalSafeAreaClipBleedStyle]}>
                        {!shouldScrollMainHeader && !isMobileSelectionModeEnabled && (
                            <View style={[StyleUtils.getSearchPageNarrowHeaderStyles(), styles.mh100]}>
                                <CollapsibleHeaderOnKeyboardGroup>
                                    <View style={[styles.zIndex10, styles.appBG]}>{searchPageHeader}</View>
                                    <View style={styles.flex1}>
                                        <Animated.View style={[topBarAnimatedStyle, styles.narrowSearchRouterInactiveStyle, styles.flex1, styles.appBG, styles.searchTopBarZIndexStyle]}>
                                            {searchHeaderContent}
                                        </Animated.View>
                                    </View>
                                </CollapsibleHeaderOnKeyboardGroup>
                            </View>
                        )}
                        {!shouldScrollMainHeader && isMobileSelectionModeEnabled && selectionModeHeader}
                        <ChartTooltipPortalHost
                            // Scope tooltips to the clipping host only when the header is fixed. While the header scrolls
                            // away (mobile web landscape), keep the root portal fallback so tooltips aren't clipped by it.
                            enabled={!shouldScrollMainHeader}
                            style={styles.flex1}
                        >
                            <SearchTabSwipeArea
                                swipeProgress={swipeProgress}
                                topInset={filtersBarInset}
                                topBarOffset={topBarOffset}
                                isEnabled={isHeaderInteractive && isInteractive && !isMobileSelectionModeEnabled}
                                resultsHash={contentQueryJSON.hash}
                                isShowingSkeleton={shouldShowLoadingSkeleton}
                                // The tab row may be scrolled away, and the user has to see which tab the swipe opens.
                                onSwipeStart={() => topBarOffset.set(withTiming(StyleUtils.searchHeaderDefaultOffset, {duration: ANIMATION_DURATION_IN_MS}))}
                                renderResults={({isCovered, onResultsReady}) => (
                                    <>
                                        <ScrollAwayHeaderContainer
                                            ref={scrollAwayHeaderRef}
                                            isEnabled={shouldScrollMainHeader}
                                            header={
                                                isMobileSelectionModeEnabled ? (
                                                    selectionModeHeader
                                                ) : (
                                                    <>
                                                        {searchPageHeader}
                                                        {searchHeaderContent}
                                                    </>
                                                )
                                            }
                                        >
                                            {useStaticRendering && (
                                                <>
                                                    <SearchResultsSwap
                                                        hash={contentQueryJSON.hash}
                                                        isCovered={isCovered}
                                                        onResultsReady={onResultsReady}
                                                        shouldWaitForResults={isInteractive && !shouldShowStaticLoadingSkeleton}
                                                    >
                                                        {isInteractive &&
                                                            (shouldShowStaticLoadingSkeleton ? (
                                                                <SearchLoadingSkeleton containerStyle={searchListContentContainerStyle} />
                                                            ) : (
                                                                <Search
                                                                    searchResults={contentSearchResults}
                                                                    shownQueryJSON={contentQueryJSON}
                                                                    currentSearchQueryJSON={queryJSON}
                                                                    key={contentQueryJSON.hash}
                                                                    contentContainerStyle={contentContainerStyle}
                                                                    handleSearch={handleSearchAction}
                                                                    isMobileSelectionModeEnabled={isMobileSelectionModeEnabled}
                                                                    onSearchListScroll={scrollHandler}
                                                                    onDestinationVisible={endSubmitNavigationSpans}
                                                                    onContentReady={onSearchContentReady}
                                                                    hasFilterBars={hasFilterBars}
                                                                />
                                                            ))}
                                                    </SearchResultsSwap>
                                                    {!isInteractive && !searchOverlayContent && (
                                                        <SearchRowSkeleton
                                                            shouldAnimate={hasBeenFocused}
                                                            containerStyle={searchListContentContainerStyle}
                                                        />
                                                    )}
                                                    {shouldRenderLayoutProbe && <View onLayout={onSearchLayout} />}
                                                    {!!searchOverlayContent && (
                                                        <View
                                                            style={[StyleSheet.absoluteFill, styles.appBG]}
                                                            onLayout={onSearchLayout}
                                                        >
                                                            {searchOverlayContent}
                                                        </View>
                                                    )}
                                                </>
                                            )}
                                            {!useStaticRendering && (
                                                <>
                                                    <SearchResultsSwap
                                                        hash={contentQueryJSON.hash}
                                                        isCovered={isCovered}
                                                        onResultsReady={onResultsReady}
                                                        shouldWaitForResults={!shouldShowLoadingSkeleton}
                                                    >
                                                        <Animated.View
                                                            key={contentQueryJSON.hash}
                                                            entering={isCovered ? undefined : FadeIn.duration(CONST.SEARCH.ANIMATION.FADE_DURATION)}
                                                            style={StyleSheet.absoluteFill}
                                                        >
                                                            {shouldShowLoadingSkeleton ? (
                                                                <SearchLoadingSkeleton containerStyle={searchListContentContainerStyle} />
                                                            ) : (
                                                                <SearchWithNavigationDeferredMount
                                                                    isReplacingContent={isReplacingPreviousContent}
                                                                    searchResults={contentSearchResults}
                                                                    shownQueryJSON={contentQueryJSON}
                                                                    currentSearchQueryJSON={queryJSON}
                                                                    onSearchListScroll={scrollHandler}
                                                                    contentContainerStyle={contentContainerStyle}
                                                                    handleSearch={handleSearchAction}
                                                                    isMobileSelectionModeEnabled={isMobileSelectionModeEnabled}
                                                                    onDestinationVisible={endSubmitNavigationSpans}
                                                                    onContentReady={onSearchContentReady}
                                                                    hasFilterBars={hasFilterBars}
                                                                />
                                                            )}
                                                        </Animated.View>
                                                    </SearchResultsSwap>
                                                    {shouldRenderLayoutProbe && <View onLayout={onSearchLayout} />}
                                                    {!!searchOverlayContent && (
                                                        <View
                                                            style={[StyleSheet.absoluteFill, styles.appBG]}
                                                            onLayout={onSearchLayout}
                                                        >
                                                            {searchOverlayContent}
                                                        </View>
                                                    )}
                                                </>
                                            )}
                                        </ScrollAwayHeaderContainer>
                                        {!shouldScrollMainHeader && !isMobileSelectionModeEnabled && <FloatingFiltersBar topBarOffset={topBarOffset}>{searchFiltersBar}</FloatingFiltersBar>}
                                    </>
                                )}
                            />
                        </ChartTooltipPortalHost>
                        <View
                            style={styles.searchFooterZIndexStyle}
                            onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)}
                        >
                            <SearchSelectionFooter
                                searchResults={searchResults}
                                style={styles.tabRootFooter(tabBarCoveredHeight)}
                            />
                        </View>
                    </View>
                </ScreenWrapper>
            </ReceiptScanDropZone>
        </View>
    );
}

export default SearchPageNarrow;
