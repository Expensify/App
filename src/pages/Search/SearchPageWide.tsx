import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import ChartTooltipPortalHost from '@components/Charts/components/ChartTooltipPortalHost';
import useShouldUseFlatNavigationBar from '@components/Navigation/FlatNavigationBar/useShouldUseFlatNavigationBar';
import {useSearchSidebarContentOffsetStyle} from '@components/Navigation/SearchSidebarCollapseStore';
import ReceiptScanDropZone from '@components/ReceiptScanDropZone';
import ScreenWrapper from '@components/ScreenWrapper';
import {ScrollOffsetContext} from '@components/ScrollOffsetContextProvider';
import SearchBulkActionsBarWide from '@components/Search/SearchBulkActionsBarWide';
import {useSearchQueryContext, useSearchSelectionContext} from '@components/Search/SearchContext';
import SearchLoadingSkeleton from '@components/Search/SearchLoadingSkeleton';
import SearchActionsBarWide from '@components/Search/SearchPageHeader/SearchActionsBarWide';
import SearchPageHeaderWide from '@components/Search/SearchPageHeader/SearchPageHeaderWide';
import SearchResultsSwap from '@components/Search/SearchResultsSwap';
import SearchSelectionFooter from '@components/Search/SearchSelectionFooter';
import SearchWithNavigationDeferredMount from '@components/Search/SearchWithNavigationDeferredMount';
import type {SearchParams, SearchQueryJSON} from '@components/Search/types';

import useEndSubmitNavigationSpans from '@hooks/useEndSubmitNavigationSpans';
import usePrevious from '@hooks/usePrevious';
import useRecordScrollForFrameDrops from '@hooks/useRecordScrollForFrameDrops';
import useSearchLoadingState from '@hooks/useSearchLoadingState';
import useSearchShouldCalculateTotals from '@hooks/useSearchShouldCalculateTotals';
import useThemeStyles from '@hooks/useThemeStyles';

import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SearchFullscreenNavigatorParamList} from '@libs/Navigation/types';
import {buildCannedSearchQuery, getWideSearchResultsKey} from '@libs/SearchQueryUtils';

import Navigation from '@navigation/Navigation';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {SearchResults} from '@src/types/onyx';

import type {ComponentRef} from 'react';
import type {NativeScrollEvent, NativeSyntheticEvent} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

import React, {useContext, useRef} from 'react';
import {StyleSheet, View} from 'react-native';
import Animated, {FadeIn} from 'react-native-reanimated';

type SearchPageWideProps = {
    queryJSON?: SearchQueryJSON;
    searchResults: OnyxEntry<SearchResults>;

    /** The last query whose results resolved. Drives the results area so it holds the current results while a new query loads. */
    contentQueryJSON?: SearchQueryJSON;

    /** Results for `contentQueryJSON`. */
    contentSearchResults: OnyxEntry<SearchResults>;

    isMobileSelectionModeEnabled: boolean;
    handleSearchAction: (value: SearchParams | string) => void;
    onSortPressedCallback: () => void;
    route: PlatformStackRouteProp<SearchFullscreenNavigatorParamList, typeof SCREENS.SEARCH.ROOT>;
    /** Overlay rendered above Search content during expense-creation flows (SearchStaticList or null). */
    searchOverlayContent: React.ReactNode;
    /** Callback for Search to signal that real content is ready and the overlay can be dismissed. */
    onSearchContentReady: () => void;
    /** Registers a mounted Search for its query; the returned cleanup unregisters it. */
    registerSearchMount: (query: SearchQueryJSON) => () => void;
};

function SearchPageWide({
    queryJSON,
    searchResults,
    contentQueryJSON,
    contentSearchResults,
    isMobileSelectionModeEnabled,
    handleSearchAction,
    onSortPressedCallback,
    route,
    searchOverlayContent,
    onSearchContentReady,
    registerSearchMount,
}: SearchPageWideProps) {
    const shouldShowLoadingSkeleton = useSearchLoadingState(contentQueryJSON, contentSearchResults);

    // Sorting a flat expense table can reuse its mounted list. The full query hash still identifies each server snapshot.
    const resultsKey = contentQueryJSON ? getWideSearchResultsKey(contentQueryJSON) : undefined;

    // A key change swaps the content layer while the previous results are still displayed, so the incoming layer
    // must not flash a skeleton over them. The first render has no previous hash so it keeps its skeleton.
    const previousResultsKey = usePrevious(resultsKey);
    const isReplacingPreviousContent = previousResultsKey !== undefined && previousResultsKey !== resultsKey;
    const styles = useThemeStyles();
    const {currentSearchKey} = useSearchQueryContext();
    const {hasSelectedTransactions} = useSearchSelectionContext();

    // The offline-indicator offset must track the footer's real visibility. SearchSelectionFooter shows on a
    // selection even when server totals are absent (e.g. expense-report searches), so a totals-only check leaves
    // the indicator unreserved and it drops onto its own line. Reading `hasSelectedTransactions` re-renders only
    // this component on selection changes (its memoized JSX keeps the <Search> subtree from re-rendering;
    // verified via profiling), so the heavy list is unaffected.
    const shouldAllowFooterTotals = useSearchShouldCalculateTotals(currentSearchKey, true);
    const shouldReserveFooterSpace = hasSelectedTransactions || (shouldAllowFooterTotals && !!searchResults?.search?.count);
    const {saveScrollOffset} = useContext(ScrollOffsetContext);

    const endSubmitNavigationSpans = useEndSubmitNavigationSpans({requireLayout: false});
    const recordScrollForFrameDrops = useRecordScrollForFrameDrops();

    const scrollHandler = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        recordScrollForFrameDrops();
        if (!e.nativeEvent.contentOffset.y) {
            return;
        }

        saveScrollOffset(route, e.nativeEvent.contentOffset.y);
    };

    const offlineIndicatorStyle = shouldReserveFooterSpace ? [styles.mtAuto, styles.pAbsolute, styles.h10, styles.b0] : [styles.mtAuto];

    const handleOnBackButtonPress = () => Navigation.goBack(ROUTES.SEARCH_ROOT.getRoute({query: buildCannedSearchQuery(), searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES}));
    const splitContainerAnimatedStyle = useSearchSidebarContentOffsetStyle();
    const shouldUseFlatNavigationBar = useShouldUseFlatNavigationBar();
    const receiptDropTargetRef = useRef<ComponentRef<typeof View>>(null);

    return (
        <Animated.View
            ref={receiptDropTargetRef}
            // Without the Spend column there is nothing to offset the page by, since the navigation bar reserves its own width.
            style={[styles.searchSplitContainer, !shouldUseFlatNavigationBar && splitContainerAnimatedStyle]}
        >
            <ReceiptScanDropZone
                dropZoneRef={receiptDropTargetRef}
                isDisabled={!queryJSON}
            >
                <ScreenWrapper
                    testID="Search"
                    shouldEnableMaxHeight
                    shouldShowOfflineIndicatorInWideScreen={!!searchResults}
                    offlineIndicatorStyle={offlineIndicatorStyle}
                >
                    <FullPageNotFoundView
                        shouldForceFullScreen
                        shouldShow={!queryJSON}
                        onBackButtonPress={handleOnBackButtonPress}
                        shouldShowLink={false}
                    >
                        {!!queryJSON && !!contentQueryJSON && (
                            <>
                                <SearchPageHeaderWide queryJSON={queryJSON} />
                                <SearchActionsBarWide
                                    queryJSON={queryJSON}
                                    searchResults={searchResults}
                                    onSort={onSortPressedCallback}
                                />
                                <ChartTooltipPortalHost style={styles.flex1}>
                                    <SearchResultsSwap
                                        hash={contentQueryJSON.hash}
                                        resultsKey={resultsKey}
                                        shouldWaitForResults={!shouldShowLoadingSkeleton}
                                    >
                                        <Animated.View
                                            entering={FadeIn.duration(CONST.SEARCH.ANIMATION.FADE_DURATION)}
                                            style={StyleSheet.absoluteFill}
                                        >
                                            {shouldShowLoadingSkeleton ? (
                                                <SearchLoadingSkeleton />
                                            ) : (
                                                <SearchWithNavigationDeferredMount
                                                    isReplacingContent={isReplacingPreviousContent}
                                                    shownQueryJSON={contentQueryJSON}
                                                    currentSearchQueryJSON={queryJSON}
                                                    searchResults={contentSearchResults}
                                                    handleSearch={handleSearchAction}
                                                    isMobileSelectionModeEnabled={isMobileSelectionModeEnabled}
                                                    onSearchListScroll={scrollHandler}
                                                    onSortPressedCallback={onSortPressedCallback}
                                                    onDestinationVisible={endSubmitNavigationSpans}
                                                    onContentReady={onSearchContentReady}
                                                    registerSearchMount={registerSearchMount}
                                                />
                                            )}
                                        </Animated.View>
                                    </SearchResultsSwap>
                                    {!!searchOverlayContent && <View style={[StyleSheet.absoluteFill, styles.appBG]}>{searchOverlayContent}</View>}
                                    {/* Floats over the bottom of the list, which already ends above SearchSelectionFooter. */}
                                    <SearchBulkActionsBarWide queryJSON={queryJSON} />
                                </ChartTooltipPortalHost>
                                <SearchSelectionFooter searchResults={searchResults} />
                            </>
                        )}
                    </FullPageNotFoundView>
                </ScreenWrapper>
            </ReceiptScanDropZone>
        </Animated.View>
    );
}

export default SearchPageWide;
