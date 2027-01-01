import {ReportSubmitToPopoverHost, SEARCH_REPORT_SUBMIT_TO_POPOVER_ANCHOR_ALIGNMENT} from '@components/ReportSubmitToPopoverAnchor';
import {useSearchQueryContext, useSearchResultsActions, useSearchResultsContext, useSearchSelectionActions} from '@components/Search/SearchContext';
import type {SearchParams, SearchQueryJSON} from '@components/Search/types';
import {usePlaybackActionsContext} from '@components/VideoPlayerContexts/PlaybackContext';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDiscardExpenseTableEditOnLeave from '@hooks/useDiscardExpenseTableEditOnLeave';
import useDocumentTitle from '@hooks/useDocumentTitle';
import useEndSubmitNavigationSpans from '@hooks/useEndSubmitNavigationSpans';
import useHasFilterBars from '@hooks/useHasFilterBars';
import useHasTabBeenShown from '@hooks/useHasTabBeenShown';
import useIsInPreloadedTab from '@hooks/useIsInPreloadedTab';
import useLocalize from '@hooks/useLocalize';
import useMarkPreloadedTabContentReady from '@hooks/useMarkPreloadedTabContentReady';
import useMobileSelectionMode from '@hooks/useMobileSelectionMode';
import {PaymentContextProvider} from '@hooks/usePaymentContext';
import usePermissions from '@hooks/usePermissions';
import usePrevious from '@hooks/usePrevious';
import useReleaseOptionListCaches from '@hooks/useReleaseOptionListCaches';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSearchListContentContainerStyle from '@hooks/useSearchListContentContainerStyle';
import useSearchOverlay from '@hooks/useSearchOverlay';
import useSearchPageSetup from '@hooks/useSearchPageSetup';
import useSeedMyExpensesSearch from '@hooks/useSeedMyExpensesSearch';
import useThemeStyles from '@hooks/useThemeStyles';

import {searchInServer} from '@libs/actions/Report';
import {clearFooterConversion, search} from '@libs/actions/Search';
import {shouldHideBillSearch} from '@libs/BillUtils';
import getFromFilterPreview from '@libs/getFromFilterPreview';
import {isStaleWideTabPreMountRouteKey} from '@libs/Navigation/helpers/wideTabPreMountRouteKey';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SearchFullscreenNavigatorParamList} from '@libs/Navigation/types';
import {isQueryARefinement} from '@libs/SearchQueryRefinement';
import {getWideSearchResultsKey} from '@libs/SearchQueryUtils';
import {isSearchDataLoaded, isSearchPending} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import type SCREENS from '@src/SCREENS';
import type {SearchResults} from '@src/types/onyx';

import React, {useEffect, useRef, useState} from 'react';
import Animated from 'react-native-reanimated';

import SearchPageNarrow from './SearchPageNarrow';
import SearchPageWide from './SearchPageWide';

type SearchPageProps = PlatformStackScreenProps<SearchFullscreenNavigatorParamList, typeof SCREENS.SEARCH.ROOT>;

function SearchPage({route}: SearchPageProps) {
    const {accountID} = useCurrentUserPersonalDetails();
    const {translate} = useLocalize();
    useDocumentTitle(translate('common.spend'));
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const styles = useThemeStyles();
    const {lastSearchType, currentSearchResults, shouldUseLiveData} = useSearchResultsContext();
    const {currentSearchKey, currentSearchQueryJSON, pendingCardSearchQueryJSON} = useSearchQueryContext();
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const {setLastSearchType} = useSearchResultsActions();

    const isMobileSelectionModeEnabled = useMobileSelectionMode(clearSelectedTransactions);
    const hasFilterBars = useHasFilterBars();
    const searchListContentContainerStyle = useSearchListContentContainerStyle(hasFilterBars);

    const [lastNonEmptySearchResults, setLastNonEmptySearchResults] = useState<SearchResults | undefined>(undefined);

    // The result layers can overlap during a swap, so track the Search instances that actually mounted.
    const mountedSearchKeys = useRef(new Set<number>());
    const registerSearchMount = (query: SearchQueryJSON) => {
        const key = getWideSearchResultsKey(query);
        mountedSearchKeys.current.add(key);
        return () => {
            mountedSearchKeys.current.delete(key);
        };
    };
    const isSearchMountedForQuery = (query: SearchQueryJSON) => !shouldUseNarrowLayout && mountedSearchKeys.current.has(getWideSearchResultsKey(query));

    // Until Spend is first shown, it neither requests a search nor saves its default query over the latest search that the
    // Spend tab reopens.
    const hasSpendBeenShown = useHasTabBeenShown(NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);
    useSearchPageSetup(hasSpendBeenShown ? currentSearchQueryJSON : undefined, isSearchMountedForQuery);
    // Gated like the setup: a preloaded Spend tab can hold a default query, not the search the session started on.
    useDiscardExpenseTableEditOnLeave(hasSpendBeenShown ? currentSearchQueryJSON?.recentSearchHash : undefined);
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    // With flat nav the search is a fixed Expenses item instead of a saved one. Seeding waits for the betas, so a beta user
    // doesn't get a saved search that is deleted right after.
    useSeedMyExpensesSearch(isBetaEnabledOrUnknown(CONST.BETAS.FLAT_NAV) === false);
    useReleaseOptionListCaches();

    // Adjust state during rendering rather than in a useEffect: the value is consumed in the same
    // render below (`searchResults = lastNonEmptySearchResults` when sorting), so a useEffect would
    // commit one stale render before catching up. The reference equality check
    // (`currentSearchResults !== lastNonEmptySearchResults`) bounds the re-render loop to a single
    // extra pass — see https://react.dev/reference/react/useState#storing-information-from-previous-renders.
    if (currentSearchResults?.data && !shouldUseLiveData && currentSearchResults !== lastNonEmptySearchResults) {
        setLastNonEmptySearchResults(currentSearchResults);
    }

    useEffect(() => {
        if (!currentSearchResults?.search?.type) {
            return;
        }

        setLastSearchType(currentSearchResults.search.type);
    }, [lastSearchType, currentSearchQueryJSON, setLastSearchType, currentSearchResults?.search?.type]);

    const {resetVideoPlayerData} = usePlaybackActionsContext();

    const [isSorting, setIsSorting] = useState(false);

    const isCurrentSearchResolved = isSearchDataLoaded(currentSearchResults, currentSearchQueryJSON);
    let searchResults: SearchResults | undefined;
    if (isCurrentSearchResolved && currentSearchResults?.search && currentSearchResults.data === undefined) {
        searchResults = {...currentSearchResults, data: {}};
    } else if (currentSearchResults?.data != null || currentSearchResults?.errors) {
        searchResults = currentSearchResults;
    } else if (isSorting && isSearchDataLoaded(lastNonEmptySearchResults, currentSearchQueryJSON)) {
        // Only a sort-only change can reuse the previous results. Any other change (group by, view) needs a fresh snapshot,
        // and handing Search data from another query makes it render the empty state until the response lands.
        searchResults = lastNonEmptySearchResults;
    }

    // Resets the shared video player only once a preloaded tab is opened.
    const isInPreloadedTab = useIsInPreloadedTab();
    useEffect(() => {
        if (shouldUseNarrowLayout || isInPreloadedTab) {
            return;
        }
        resetVideoPlayerData();
        return () => {
            if (shouldUseNarrowLayout) {
                return;
            }
            resetVideoPlayerData();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isInPreloadedTab]);

    // Converted footer totals are ephemeral, session-scoped display data, so drop them when leaving Search.
    // A cancelled wide submit pre-mount was never shown, so its unmount must not drop the totals of the visible Search.
    useEffect(
        () => () => {
            if (isStaleWideTabPreMountRouteKey(route.key)) {
                return;
            }
            clearFooterConversion();
        },
        [route.key],
    );

    // search() writes the loading flag under `search`, so read it there or isSorting never turns off.
    const prevIsLoading = usePrevious(currentSearchResults?.search?.isLoading);

    useEffect(() => {
        if (!isSorting || !prevIsLoading || currentSearchResults?.search?.isLoading) {
            return;
        }

        setIsSorting(false);
    }, [currentSearchResults?.search?.isLoading, isSorting, prevIsLoading]);

    const [lastResolvedSearch, setLastResolvedSearch] = useState<{queryJSON: SearchQueryJSON; searchResults: SearchResults} | undefined>(undefined);

    // Changing a filter builds a query that has never been cached, so keying the results area on the requested
    // query would mount it with no data and flash a skeleton in the middle of the fade. Key it on the last query
    // that actually resolved instead: the current results stay on screen until the new ones arrive, then the area
    // swaps once.
    const isSearchResolvedForCurrentQuery = isCurrentSearchResolved && !!searchResults && !!currentSearchQueryJSON;
    if (isSearchResolvedForCurrentQuery && currentSearchQueryJSON && searchResults && lastResolvedSearch?.searchResults !== searchResults) {
        setLastResolvedSearch({queryJSON: currentSearchQueryJSON, searchResults});
    }

    // Allow showing skeleton when the query exceeds max hold time
    const [staleHoldTimedOutHash, setStaleHoldTimedOutHash] = useState<number | undefined>(undefined);
    const currentQueryHash = currentSearchQueryJSON?.hash;

    useEffect(() => {
        if (isSearchResolvedForCurrentQuery || currentQueryHash === undefined) {
            return;
        }

        const timeoutID = setTimeout(() => setStaleHoldTimedOutHash(currentQueryHash), CONST.SEARCH.ANIMATION.MAX_STALE_HOLD_DURATION);
        return () => clearTimeout(timeoutID);
    }, [isSearchResolvedForCurrentQuery, currentQueryHash]);

    const hasStaleHoldTimedOut = staleHoldTimedOutHash !== undefined && staleHoldTimedOutHash === currentQueryHash;

    const isBillPayBetaEnabled = isBetaEnabled(CONST.BETAS.NEW_DOT_BILL_PAY);
    const isBillSearchHidden = shouldHideBillSearch(currentSearchQueryJSON?.type, isBetaEnabledOrUnknown(CONST.BETAS.NEW_DOT_BILL_PAY) !== false);

    // Only a filter refinement is worth holding for. A sidebar item or saved search is a different search, so its
    // results area starts from the skeleton rather than showing rows that belong to the query the user just left.
    const isRefiningSearch =
        !isBillSearchHidden &&
        !shouldUseLiveData &&
        !isSearchResolvedForCurrentQuery &&
        !!lastResolvedSearch &&
        !!currentSearchQueryJSON &&
        isQueryARefinement(currentSearchQueryJSON?.inputQuery);
    const preview = isRefiningSearch ? getFromFilterPreview(lastResolvedSearch.queryJSON, currentSearchQueryJSON, lastResolvedSearch.searchResults, accountID) : undefined;
    // Matching rows can stay visible past the stale hold while the request is running.
    const shouldHoldLastResolvedSearch = isRefiningSearch && (!hasStaleHoldTimedOut || (!!preview && isSearchPending(currentSearchResults)));
    const pageQueryJSON = currentSearchQueryJSON ?? pendingCardSearchQueryJSON;
    const contentQueryJSON = shouldHoldLastResolvedSearch ? lastResolvedSearch.queryJSON : pageQueryJSON;
    const contentSearchResults = shouldHoldLastResolvedSearch ? (preview ?? lastResolvedSearch.searchResults) : searchResults;

    const isTravelApprovalEnabled = isBetaEnabled(CONST.BETAS.TRAVEL_APPROVAL);
    const handleSearchAction = (value: SearchParams | string) => {
        if (typeof value === 'string') {
            searchInServer(value);
        } else if (!shouldHideBillSearch(value.queryJSON.type, isBillPayBetaEnabled)) {
            search({...value, shouldReturnTripRooms: isTravelApprovalEnabled});
        }
    };

    const onSortPressedCallback = () => {
        setIsSorting(true);
    };

    const overlayContentContainerStyle = !isMobileSelectionModeEnabled ? searchListContentContainerStyle : undefined;
    const overlayEndSubmitSpans = useEndSubmitNavigationSpans();
    const {searchOverlayContent, onSearchContentReady, isOverlayActive} = useSearchOverlay({
        searchResults,
        queryJSON: currentSearchQueryJSON,
        shouldUseNarrowLayout,
        isMobileSelectionModeEnabled,
        currentSearchKey,
        contentContainerStyle: overlayContentContainerStyle,
        onDestinationVisible: overlayEndSubmitSpans,
    });
    const markPreloadedTabContentReady = useMarkPreloadedTabContentReady();
    const onContentReady = () => {
        onSearchContentReady();
        markPreloadedTabContentReady();
    };

    return (
        <ReportSubmitToPopoverHost anchorAlignment={SEARCH_REPORT_SUBMIT_TO_POPOVER_ANCHOR_ALIGNMENT}>
            <PaymentContextProvider>
                <Animated.View style={[styles.flex1]}>
                    {shouldUseNarrowLayout ? (
                        <SearchPageNarrow
                            queryJSON={pageQueryJSON}
                            searchResults={searchResults}
                            contentQueryJSON={contentQueryJSON}
                            contentSearchResults={contentSearchResults}
                            isMobileSelectionModeEnabled={isMobileSelectionModeEnabled}
                            onSortPressedCallback={onSortPressedCallback}
                            searchOverlayContent={searchOverlayContent}
                            onSearchContentReady={onContentReady}
                            hasFilterBars={hasFilterBars}
                            isOverlayActive={isOverlayActive && !pendingCardSearchQueryJSON}
                        />
                    ) : (
                        <SearchPageWide
                            queryJSON={pageQueryJSON}
                            searchResults={searchResults}
                            contentQueryJSON={contentQueryJSON}
                            contentSearchResults={contentSearchResults}
                            isMobileSelectionModeEnabled={isMobileSelectionModeEnabled}
                            handleSearchAction={handleSearchAction}
                            onSortPressedCallback={onSortPressedCallback}
                            route={route}
                            searchOverlayContent={searchOverlayContent}
                            onSearchContentReady={onContentReady}
                            registerSearchMount={registerSearchMount}
                        />
                    )}
                </Animated.View>
            </PaymentContextProvider>
        </ReportSubmitToPopoverHost>
    );
}
SearchPage.whyDidYouRender = true;

export default SearchPage;
