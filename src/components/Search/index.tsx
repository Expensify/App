import FullPageErrorView from '@components/BlockingViews/FullPageErrorView';
import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import useTabRootScrollProps from '@components/Navigation/TabBarBottomContent/useTabRootScrollProps';
import SearchRowSkeleton from '@components/Skeletons/SearchRowSkeleton';
import {useWideRHPActions} from '@components/WideRHPContextProvider';

import useActionLoadingReportIDs from '@hooks/useActionLoadingReportIDs';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useIsInPreloadedTab from '@hooks/useIsInPreloadedTab';
import useLoadSearchCardData from '@hooks/useLoadSearchCardData';
import useLocalize from '@hooks/useLocalize';
import useMarkPreloadedTabContentReady from '@hooks/useMarkPreloadedTabContentReady';
import useNetwork from '@hooks/useNetwork';
import useNonPersonalAndWorkspaceCardList from '@hooks/useNonPersonalAndWorkspaceCardList';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import usePolicyForMovingExpenses from '@hooks/usePolicyForMovingExpenses';
import usePrevious from '@hooks/usePrevious';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSaveSortedReportIDs from '@hooks/useSaveSortedReportIDs';
import useSearchAutoRefetch, {getPolicyIDsFromSearchResults} from '@hooks/useSearchAutoRefetch';
import useSearchListContentContainerStyle from '@hooks/useSearchListContentContainerStyle';
import useSearchShouldCalculateTotals, {getSearchRequestOffsetForMissingAllMatchingCount} from '@hooks/useSearchShouldCalculateTotals';
import useSearchTransactions from '@hooks/useSearchTransactions';
import useShouldReturnTripRooms from '@hooks/useShouldReturnTripRooms';
import useStableArrayReference from '@hooks/useStableArrayReference';
import useThemeStyles from '@hooks/useThemeStyles';

import {turnOffMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import {saveLastSearchParams} from '@libs/actions/ReportNavigation';
import type {TransactionPreviewData} from '@libs/actions/Search';
import {consumePageRequestedSearch, setOptimisticDataForTransactionThreadPreview} from '@libs/actions/Search';
import {
    CAROUSEL_SOURCE,
    clearActiveTransactionIDsForSource,
    disownActiveTransactionIDs,
    setActiveTransactionIDs,
    shouldRefreshActiveTransactionIDs,
} from '@libs/actions/TransactionThreadNavigation';
import {shouldHideBillSearch} from '@libs/BillUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Log from '@libs/Log';
import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import openInternalRouteInNewTab, {isModifiedMousePress} from '@libs/Navigation/helpers/openInternalRouteInNewTab';
import type {ModifiedMouseEvent} from '@libs/Navigation/helpers/openInternalRouteInNewTab';
import type {PlatformStackNavigationProp} from '@libs/Navigation/PlatformStackNavigation/types';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import type {CancelHandle} from '@libs/Navigation/TransitionTracker';
import {flushPendingSearchWrite, hasPendingSearchWrite} from '@libs/pendingSearchWrite';
import {isCreatedTaskReportAction} from '@libs/ReportActionsUtils';
import {isOneTransactionReport} from '@libs/ReportUtils';
import {searchKeyToSavedSearchID} from '@libs/SearchKeyUtils';
import {getPinnedColumnOrder, getQueryWithPinnedColumns, getShownPinnedColumns, NO_PINNED_COLUMNS} from '@libs/SearchPinnedColumnsUtils';
import {buildCannedSearchQuery, buildSearchQueryString, getFilterFromQuery, canEditShownSearchTable, getValidGroupBy} from '@libs/SearchQueryUtils';
import {
    canEditSearchColumns,
    canGroupsShareExpenses,
    createAndOpenSearchTransactionThread,
    doesSearchItemMatchSort,
    getWideAmountIndicators,
    isCashBackWithdrawalGroup,
    isCreatedDateType,
    isGroupedItemArray,
    isReportActionListItemType,
    isReportSearchType,
    isSearchDataLoaded,
    isSearchPending,
    isSearchResultsEmpty as isSearchResultsEmptyUtil,
    isTaskListItemType,
    isTripListItemType,
    isTransactionGroupListItemType,
    isTransactionListItemType,
    isTransactionSearchType,
    shouldShowEmptyState,
    shouldShowYear as shouldShowYearUtil,
} from '@libs/SearchUIUtils';
import {cancelSpan, endSpanWithAttributes, getSpan, startSpan} from '@libs/telemetry/activeSpans';
import {
    cancelNavigateToReportsSpans,
    cancelNavigateToReportsSpansIfSame,
    endNavigateToReportsContentLoad,
    endNavigateToReportsFirstPaint,
    getNavigateToReportsSpans,
} from '@libs/telemetry/navigateToReportsSpans';
import {cancelSubmitFollowUpActionSpan, getPendingSubmitFollowUpAction} from '@libs/telemetry/submitFollowUpAction';
import {isDeletedTransaction, isTransactionPendingDelete, shouldShowAttendees} from '@libs/TransactionUtils';

import Navigation, {navigationRef} from '@navigation/Navigation';
import type {SearchFullscreenNavigatorParamList} from '@navigation/types';

import EmptySearchView from '@pages/Search/EmptySearchView';

import type {GetReportTableColumnStylesParams} from '@styles/utils';
import variables from '@styles/variables';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import {hasCompletedGuidedSetupFlowSelector, hasSeenTourSelector} from '@src/selectors/Onboarding';
import {createMemberCustomFieldsSelector, fullPolicySnapshotLastModifiedByPolicyIDSelector} from '@src/selectors/Policy';
import {isUnnamedSavedSearch} from '@src/selectors/SavedSearches';
import type {PersonalDetailsList, SaveSearch} from '@src/types/onyx';
import type SearchResults from '@src/types/onyx/SearchResults';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import type {NativeScrollEvent, NativeSyntheticEvent, StyleProp, ViewStyle} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {findFocusedRoute, useFocusEffect, useIsFocused, useNavigation} from '@react-navigation/native';
import * as Sentry from '@sentry/react-native';
import React, {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';
import Animated, {useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';

import type {SearchListItem, TransactionListItemType} from './SearchList/ListItem/types';
import type {CommonSearchViewProps} from './searchViewProps';
import type {SearchColumnType, SearchParams, SearchQueryJSON, SearchSortBy, SortOrder} from './types';

import ChatSearchView from './ChatSearchView';
import ExpenseFlatSearchView from './ExpenseFlatSearchView';
import ExpenseGroupedSearchView from './ExpenseGroupedSearchView';
import ExpenseReportSearchView from './ExpenseReportSearchView';
import useLiveRowLimit from './hooks/useLiveRowLimit';
import usePinSearchColumn from './hooks/usePinSearchColumn';
import useSearchColumnEditing from './hooks/useSearchColumnEditing';
import useSearchSnapshot from './hooks/useSearchSnapshot';
import useShouldShowBulkActionBar from './hooks/useShouldShowBulkActionBar';
import SearchChartView from './SearchChartView';
import SearchChartWrapper from './SearchChartWrapper';
import SearchColumnPinItems from './SearchColumnPinItems';
import {useSearchQueryActions, useSearchQueryContext, useSearchResultsActions, useSearchResultsContext, useSearchSelectionActions, useSearchSelectionContext} from './SearchContext';
import {useRegisterSearchScrollView, useSearchListScrollLockStyle} from './SearchListScrollLockContext';
import {useMarkSearchResultsReady} from './SearchResultsSwap';
import {SearchScopeProvider} from './SearchScopeProvider';
import SearchTableHeader from './SearchTableHeader';
import SearchWriteActionsProvider from './SearchWriteActionsProvider';
import SortableColumnMenu from './SortableColumnMenu';
import TaskSearchView from './TaskSearchView';
import TripSearchView from './TripSearchView';

/** The next page is loaded once this many rows or fewer are left below somebody who scrolls down, so that it is there before they get to the end */
const NEXT_PAGE_LEAD_ROWS = 30;

/** Moving by fewer rows than this is the list settling after it opened, not somebody scrolling down */
const SCROLLED_DOWN_MIN_ROWS = 5;

type SearchProps = {
    /**
     * The query whose results are on screen. While a new search loads, the page keeps showing the previous results, so until the new ones
     * arrive this is the previous query, not `currentSearchQueryJSON`.
     */
    shownQueryJSON: SearchQueryJSON;

    /** The search the user is on. Actions that start another search, like sorting, build on it, so they keep what the new search changed. */
    currentSearchQueryJSON: SearchQueryJSON;

    hasFilterBars?: boolean;
    onSearchListScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
    contentContainerStyle?: StyleProp<ViewStyle>;
    searchResults?: SearchResults;
    handleSearch: (value: SearchParams) => void;
    onSortPressedCallback?: () => void;
    isMobileSelectionModeEnabled: boolean;
    onContentReady?: () => void;

    /** Registers the mounted Search instance with the wide page until it is removed. */
    registerSearchMount?: (query: SearchQueryJSON) => () => void;

    /** Callback from the parent (SearchPageNarrow) to end submit-expense navigation spans.
     *  Consolidates span-ending logic in one place. Accepts `wasListEmpty` for telemetry attributes. */
    onDestinationVisible?: (wasListEmpty: boolean, source: 'focus' | 'layout') => void;
};

function Search({
    shownQueryJSON,
    currentSearchQueryJSON,
    hasFilterBars,
    searchResults,
    onSearchListScroll,
    contentContainerStyle,
    handleSearch,
    isMobileSelectionModeEnabled,
    onSortPressedCallback,
    onContentReady,
    registerSearchMount,
    onDestinationVisible,
}: SearchProps) {
    const {type, sortBy, sortOrder, hash, similarSearchHash, groupBy, view} = shownQueryJSON;

    useLayoutEffect(() => registerSearchMount?.(shownQueryJSON), [registerSearchMount, shownQueryJSON]);

    const {isOffline} = useNetwork();
    const prevIsOffline = usePrevious(isOffline);
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth, shouldUseNarrowLayout, isLargeScreenWidth, isInLandscapeMode} = useResponsiveLayout();
    const searchListContentContainerStyle = useSearchListContentContainerStyle(!!hasFilterBars);
    const styles = useThemeStyles();
    const chartTabRootScrollProps = useTabRootScrollProps(styles.flexGrow1, {fillsVisibleArea: true});
    const chartScrollLockStyle = useSearchListScrollLockStyle();
    const chartScrollViewRef = useRegisterSearchScrollView();
    const navigation = useNavigation<PlatformStackNavigationProp<SearchFullscreenNavigatorParamList>>();
    const isFocused = useIsFocused();

    const {markReportRHPWidth} = useWideRHPActions();
    const {currentSearchHash, currentSearchKey, shouldResetSearchQuery, suggestedSearches} = useSearchQueryContext();
    const {lastSearchType, shouldUseLiveData} = useSearchResultsContext();
    // Cached rows can stay visible during a sort, but their cursor and carousel still belong to the previous snapshot.
    const snapshotHash = searchResults?.search?.hash;
    const isShowingPreviousSnapshot = !shouldUseLiveData && snapshotHash !== undefined && snapshotHash !== hash;
    const displayedResultsHash = shouldUseLiveData ? hash : (snapshotHash ?? hash);

    const {setShouldResetSearchQuery} = useSearchQueryActions();
    const {setShouldShowFiltersBarLoading} = useSearchResultsActions();
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const {areAllMatchingItemsSelected, selectedTransactions} = useSearchSelectionContext();
    // Wide layout floats the bulk action bar over the end of the list, so the list has to leave room for it.
    const shouldReserveBulkActionBarSpace = useShouldShowBulkActionBar(shownQueryJSON);
    const [offset, setOffset] = useState(0);
    const [pagingHash, setPagingHash] = useState(hash);
    // Sorting can keep the table mounted. Start the new query at page one before its request effect runs.
    if (pagingHash !== hash) {
        setPagingHash(hash);
        setOffset(0);
    }
    // a page left running by a previous mount is still in flight, so wait for it rather than revealing or skipping its rows
    const isLivePageRunningAtMount = () => shouldUseLiveData && isSearchPending(searchResults) && (searchResults?.search?.offset ?? 0) > 0;
    // live paging owns its in-flight flag, keyed to the offset it asked for so other searches on this hash don't read as ours
    const [livePageOffset, setLivePageOffset] = useState(() => (isLivePageRunningAtMount() ? searchResults?.search?.offset : undefined));
    const [isLivePageAdopted, setIsLivePageAdopted] = useState(isLivePageRunningAtMount);

    const {transactions, previousTransactions} = useSearchTransactions();
    const [isLoadingApp] = useOnyx(ONYXKEYS.IS_LOADING_APP);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [isSelfTourViewed] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {
        selector: hasSeenTourSelector,
    });
    const [hasCompletedGuidedSetupFlow] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {
        selector: hasCompletedGuidedSetupFlowSelector,
    });
    const [fullPolicySnapshotLastModifiedByPolicyID] = useOnyx(ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT, {
        selector: fullPolicySnapshotLastModifiedByPolicyIDSelector,
    });
    const [reportActions] = useOnyx(ONYXKEYS.COLLECTION.REPORT_ACTIONS);
    const {accountID, email} = useCurrentUserPersonalDetails();
    const isActionLoadingSet = useActionLoadingReportIDs();
    const nonPersonalAndWorkspaceCards = useNonPersonalAndWorkspaceCardList();

    const isExpenseReportType = isReportSearchType(type);
    const shouldReturnTripRooms = useShouldReturnTripRooms(type);
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isBillPayBetaEnabledOrUnknown = isBetaEnabledOrUnknown(CONST.BETAS.NEW_DOT_BILL_PAY);
    // While betas are still loading (undefined), keep the error hidden so the skeleton stays visible,
    // but still block Auth requests until the newDotBillPay beta is confirmed enabled.
    const isBillSearchHidden = shouldHideBillSearch(type, isBillPayBetaEnabledOrUnknown !== false);
    const isBillSearchBlocked = shouldHideBillSearch(type, isBillPayBetaEnabledOrUnknown === true);
    const shouldShowColumnMenu = isBetaEnabled(CONST.BETAS.PINNABLE_TABLE_COLUMNS);
    const canEditColumns = canEditSearchColumns(type, shouldReturnTripRooms);

    const {policyForMovingExpenses} = usePolicyForMovingExpenses();
    // getSections only needs the boolean (it gates attendees on unreported transactions for the
    // attendees sort columns), not the policy object. Passing the object would churn the screen-level
    // getSections memo on every unrelated policy update (Pusher pushes); the boolean only flips when
    // attendee tracking on the moving policy toggles. Rows derive their own display gate independently.
    const isAttendeesEnabledForMovingPolicy = shouldShowAttendees(CONST.IOU.TYPE.SUBMIT, policyForMovingExpenses);

    const isSnapshotPending = isSearchPending(searchResults);

    // gate on state: loading so it self-clears — Onyx resolves loading on every response
    const isLivePageInFlight = shouldUseLiveData && livePageOffset !== undefined && livePageOffset === searchResults?.search?.offset && isSnapshotPending;
    // once the adopted page settles, a later page in flight is ours and must not be re-asked
    if (isLivePageAdopted && !isLivePageInFlight) {
        setIsLivePageAdopted(false);
    }

    // live results drop `errors`, so the response code is the only failure signal left
    const didLastLivePageFail = shouldUseLiveData && typeof searchResults?.search?.responseJsonCode === 'number';

    const {liveRowLimit, answeredOffset: answeredLiveOffset, revealNextPage: revealNextLivePage} = useLiveRowLimit(searchResults?.search?.offset, isSnapshotPending || didLastLivePageFail);

    const searchDataType = useMemo(() => (shouldUseLiveData ? CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT : searchResults?.search?.type), [shouldUseLiveData, searchResults?.search?.type]);
    const isExpenseAllMatchingSelection = type === CONST.SEARCH.DATA_TYPES.EXPENSE && areAllMatchingItemsSelected;
    const isAllMatchingItemsCountMissing = isExpenseAllMatchingSelection && typeof searchResults?.search?.count !== 'number';
    const shouldCalculateExpenseTotals = useSearchShouldCalculateTotals(currentSearchKey, offset === 0 || isAllMatchingItemsCountMissing, isExpenseAllMatchingSelection);
    const shouldCalculateTotals = (areAllMatchingItemsSelected && !isExpenseAllMatchingSelection) || shouldCalculateExpenseTotals;
    // Live to-do pages load without totals. A response with totals restarts the counted reports, so a later page would drop page 1's.
    const shouldCalculateNextPageTotals = shouldCalculateTotals && !shouldUseLiveData;
    const previousShouldCalculateTotals = usePrevious(shouldCalculateTotals);
    const searchRequestOffset = getSearchRequestOffsetForMissingAllMatchingCount(offset, searchResults?.search?.offset, isAllMatchingItemsCountMissing);
    // For an expense-report "select all matching", the total the bulk-actions button waits for is the server
    // report count, not the expense `count` (which is always present). Treat a missing reportCount as the missing
    // total so the totals retry below still fires. Otherwise a snapshot that has `count` but no `reportCount`
    // (e.g. persisted before the field shipped, or a colliding non-totals response) would never fetch it and the
    // button would stay loading forever.
    const isRequiredAllMatchingTotalMissing =
        isExpenseReportType && areAllMatchingItemsSelected ? typeof searchResults?.search?.reportCount !== 'number' : searchResults?.search?.count === undefined;

    useEffect(() => {
        if (searchRequestOffset === offset) {
            return;
        }
        // Defer so this effect does not synchronously chain another render from setState (eslint react-hooks/set-state-in-effect).
        const timeoutID = setTimeout(() => setOffset(searchRequestOffset), 0);
        return () => clearTimeout(timeoutID);
    }, [offset, searchRequestOffset]);

    // Retrying a failed page always resets pagination to the first page, so totals eligibility
    // must be evaluated as if we're on the first page rather than the (possibly paginated) offset.
    const shouldCalculateTotalsOnRetry = useSearchShouldCalculateTotals(currentSearchKey, true, areAllMatchingItemsSelected);

    const previousReportActions = usePrevious(reportActions);
    const searchResultPolicyIDs = useStableArrayReference(getPolicyIDsFromSearchResults(searchResults?.data));
    const memberCustomFieldsSelector = useMemo(() => createMemberCustomFieldsSelector(searchResultPolicyIDs), [searchResultPolicyIDs]);
    const [memberCustomFields] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: memberCustomFieldsSelector});
    const previousMemberCustomFields = usePrevious(memberCustomFields);
    const {translate} = useLocalize();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const delegateAccountID = useDelegateAccountID();

    const savedSearchSelector = useCallback(
        (searches: OnyxEntry<SaveSearch>) => {
            const savedSearchID = searchKeyToSavedSearchID(currentSearchKey);
            return savedSearchID ? searches?.[savedSearchID] : undefined;
        },
        [currentSearchKey],
    );
    const [savedSearch] = useOnyx(ONYXKEYS.SAVED_SEARCHES, {
        selector: savedSearchSelector,
    });

    const validGroupBy = getValidGroupBy(groupBy);
    const prevValidGroupBy = usePrevious(validGroupBy);
    const isSearchResultsEmpty = !searchResults?.data || isSearchResultsEmptyUtil(searchResults, validGroupBy);
    const isSearchResultsEmptyRef = useRef(isSearchResultsEmpty);
    isSearchResultsEmptyRef.current = isSearchResultsEmpty;

    useEffect(() => {
        if (prevValidGroupBy === validGroupBy) {
            return;
        }
        clearSelectedTransactions();
    }, [validGroupBy, prevValidGroupBy, clearSelectedTransactions]);

    const {newTransactions} = useSearchAutoRefetch({
        searchResults,
        transactions,
        previousTransactions,
        queryJSON: shownQueryJSON,
        searchKey: currentSearchKey,
        offset,
        shouldCalculateTotals,
        shouldCalculateFirstPageTotals: shouldCalculateTotalsOnRetry,
        reportActions,
        previousReportActions,
        memberCustomFields,
        previousMemberCustomFields,
    });

    const {
        data: stableSortedData,
        chartData: sortedData,
        filteredData,
        filteredDataLength,
        allDataLength,
        hasDeletedTransaction,
        columns: computedColumns,
        hasLoadedAllTransactions,
        hasCachedOptimisticItem,
        showPendingExpensePlaceholder,
        shouldDeferHeavySearchWork,
        setShouldDeferHeavySearchWork,
        hasPendingWriteOnMountRef,
        skipDeferralOnFocusRef,
        rearmTracking,
        policyCategories,
        policyTags,
    } = useSearchSnapshot({
        queryJSON: shownQueryJSON,
        searchResults,
        transactions,
        reportActions,
        visibleRowLimit: shouldUseLiveData ? liveRowLimit : undefined,
        selectedTransactions,
    });

    // Deleted expenses have no report owner, so their From column falls back to the cardholder. Search opens with only
    // some cards, so load the rest whenever a deleted expense can be on screen. Grouped searches never set
    // hasDeletedTransaction, so check the status filter too. A negated filter such as status!:drafts still admits
    // deleted expenses unless it excludes them.
    const statusFilter = getFilterFromQuery(shownQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS);
    const hasDeletedStatus = !!statusFilter.value?.includes(CONST.SEARCH.STATUS.EXPENSE.DELETED);
    const isDeletedStatusQuery = statusFilter.isNegated ? !hasDeletedStatus : hasDeletedStatus;
    useLoadSearchCardData(hasDeletedTransaction || isDeletedStatusQuery);

    // There's a race condition in Onyx which makes it return data from the previous Search, so in addition to checking that the data is loaded
    // we also need to check that the searchResults matches the type and status of the current search
    const isDataLoaded = shouldUseLiveData || isSearchDataLoaded(searchResults, shownQueryJSON);

    const hasErrors = Object.keys(searchResults?.errors ?? {}).length > 0 && !isOffline;

    const deferHeavySearchWork = useCallback(
        (useDoubleFrame = false) => {
            setShouldDeferHeavySearchWork(true);

            // Search can do a lot of synchronous grouping/sorting work. Deferring by one frame keeps
            // normal query transitions responsive, while two frames gives the submit-to-search route a
            // chance to paint the first post-navigation frame before we start the heavier transforms.
            let secondFrameID: number | undefined;
            const frameID = requestAnimationFrame(() => {
                if (!useDoubleFrame) {
                    setShouldDeferHeavySearchWork(false);
                    return;
                }

                secondFrameID = requestAnimationFrame(() => setShouldDeferHeavySearchWork(false));
            });

            return () => {
                cancelAnimationFrame(frameID);
                if (secondFrameID) {
                    cancelAnimationFrame(secondFrameID);
                }
            };
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps -- useState setters are referentially stable
        [],
    );

    // Only defer heavy work (getSections) when data isn't available yet.
    // Skipping the defer for live data (to-dos) and cached results avoids a
    // flash of the empty state or a blank page caused by a redundant defer cycle.
    useEffect(() => {
        if (isDataLoaded) {
            setShouldDeferHeavySearchWork(false);
            return;
        }
        return deferHeavySearchWork();
    }, [hash, deferHeavySearchWork, isDataLoaded, setShouldDeferHeavySearchWork]);

    useFocusEffect(
        useCallback(() => {
            const pendingSubmitFollowUpAction = getPendingSubmitFollowUpAction();
            const isPendingSearchNavigation = pendingSubmitFollowUpAction?.followUpAction === CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.NAVIGATE_TO_SEARCH;

            if (!isPendingSearchNavigation) {
                return;
            }

            if (skipDeferralOnFocusRef.current) {
                skipDeferralOnFocusRef.current = false;
                return;
            }

            // Show skeleton while the RHP dismiss animation plays. The transition
            // hasn't started yet when useFocusEffect fires (it begins after paint),
            // so waitForUpcomingTransition defers until the animation actually ends.
            setShouldDeferHeavySearchWork(true);
            const handle = TransitionTracker.runAfterTransitions({
                callback: () => setShouldDeferHeavySearchWork(false),
                waitForUpcomingTransition: true,
            });
            return () => handle.cancel();
            // eslint-disable-next-line react-hooks/exhaustive-deps -- useState setters and refs are referentially stable
        }, []),
    );

    const [skeletonWasDisplayed, setSkeletonWasDisplayed] = useState(false);
    const onSkeletonLayout = useCallback(() => setSkeletonWasDisplayed(true), []);

    // Show a skeleton whenever heavy work is deferred, even for live-data (to-do) searches,
    // so we never fall through to the empty-state check with stale zero-length data.
    const isDeferringHeavyWork = !isOffline && shouldDeferHeavySearchWork;
    const isSearchLoadingWithNoResults = isSearchPending(searchResults) && Array.isArray(searchResults?.data) && searchResults.data.length === 0;
    // The response code is persisted next to the errors it explains, so a reload keeps the classification
    // that component state would have lost. `null` means the code for these errors has not been stored yet.
    const responseStatusCode = searchResults?.search?.responseJsonCode ?? null;
    const hasUnresolvedErrors = hasErrors && responseStatusCode === null;
    const isWaitingForInitialData = !isBillSearchHidden && !shouldUseLiveData && !isOffline && (!isDataLoaded || isSearchLoadingWithNoResults || hasUnresolvedErrors);
    const shouldShowLoadingState = !isBillSearchHidden && (isDeferringHeavyWork || isWaitingForInitialData);
    const shouldShowRowSkeleton = (!skeletonWasDisplayed || shouldShowLoadingState) && showPendingExpensePlaceholder && !hasErrors;

    const isLoadingMorePage = shouldUseLiveData ? isLivePageInFlight : !!searchResults?.search?.isLoading;
    const shouldShowLoadingMoreItems = !shouldShowLoadingState && isLoadingMorePage && (searchResults?.search?.offset ?? 0) > 0;

    const prevIsSearchResultEmpty = usePrevious(isSearchResultsEmpty);

    useEffect(() => {
        if (!shouldShowLoadingState) {
            return;
        }

        Log.info('[Search] Showing skeleton', false, {
            isOffline,
            isDataLoaded,
            isSearchLoading: !!searchResults?.search?.isLoading,
            hasErrors,
            shouldUseLiveData,
        });
    }, [hasErrors, isDataLoaded, isOffline, searchResults?.search?.isLoading, shouldShowLoadingState, shouldUseLiveData]);

    useEffect(() => {
        /** We only want to display the skeleton for the status filters the first time we load them for a specific data type */
        setShouldShowFiltersBarLoading(shouldShowLoadingState && lastSearchType !== type);
    }, [lastSearchType, setShouldShowFiltersBarLoading, shouldShowLoadingState, type]);

    const shouldRetrySearchWithTotalsOrGroupedRef = useRef(false);
    const autoSearchedHashRef = useRef<number | undefined>(undefined);
    const isInPreloadedTab = useIsInPreloadedTab();
    // Pins only reorder the table, so a query that differs by its pins alone must not send the search again.
    const searchRequestQuery = buildSearchQueryString(getQueryWithPinnedColumns(shownQueryJSON, NO_PINNED_COLUMNS, false));

    useEffect(() => {
        // A preloaded tab sends no request while hidden, including from the migrated-modal and reconnect branches below.
        // Bill searches wait for the newDotBillPay beta to be confirmed enabled before requesting Auth.
        if (isLoadingApp || isInPreloadedTab || isBillSearchBlocked) {
            return;
        }

        const focusedRoute = findFocusedRoute(navigationRef.getRootState());
        const isMigratedModalDisplayed = focusedRoute?.name === NAVIGATORS.MIGRATED_USER_MODAL_NAVIGATOR || focusedRoute?.name === SCREENS.MIGRATED_USER_WELCOME_MODAL.DYNAMIC_ROOT;

        // A failed search keeps its previous results, so only the error tells us a retry is still needed.
        const comingBackOnlineWithNoResultsOrError = prevIsOffline && !isOffline && (isEmptyObject(searchResults?.data) || hasErrors);
        const comingBackOnlineWithMissingAllMatchingTotals = prevIsOffline && !isOffline && isExpenseAllMatchingSelection && isAllMatchingItemsCountMissing;
        const shouldRefreshOnReconnect = comingBackOnlineWithNoResultsOrError || comingBackOnlineWithMissingAllMatchingTotals;
        if (!shouldRefreshOnReconnect && ((!isFocused && !isMigratedModalDisplayed) || isOffline)) {
            return;
        }

        // When mounting after the pre-insert fast path, the deferred write hasn't
        // been flushed yet. Triggering a search now would race with the CREATE
        // API call and return stale results that overwrite the optimistic row.
        // Skip this call; the optimistic data from the pending Search write will populate
        // the list, and the next user-driven search will refresh from the server.
        if (hasPendingWriteOnMountRef.current.hasPendingWriteOnMount && hasPendingSearchWrite()) {
            return;
        }

        // the offset change from paging would otherwise fire a duplicate page alongside fetchMoreResults
        if (isLoadingMorePage) {
            if (validGroupBy || (shouldCalculateTotals && isRequiredAllMatchingTotalMissing)) {
                shouldRetrySearchWithTotalsOrGroupedRef.current = true;
            }
            return;
        }

        // A stale error an earlier visit left on this hash must not block this instance's first request,
        // except when the server judged the query itself malformed, because re-sending it cannot succeed.
        const isInvalidQuery = responseStatusCode === CONST.JSON_CODE.INVALID_SEARCH_QUERY;
        if (hasErrors && !shouldRefreshOnReconnect && (isInvalidQuery || autoSearchedHashRef.current === shownQueryJSON.hash)) {
            return;
        }

        // Once a totals request for an already-loaded page completes, `shouldCalculateTotals` switches
        // back to false. Do not immediately repeat that same page request without totals; the next real
        // pagination offset change will trigger the appropriate request.
        const didJustFinishAllMatchingTotalsRequest =
            isExpenseAllMatchingSelection &&
            previousShouldCalculateTotals === true &&
            !shouldCalculateTotals &&
            typeof searchResults?.search?.count === 'number' &&
            searchResults.search.offset === offset;
        if (didJustFinishAllMatchingTotalsRequest) {
            return;
        }
        const didEnableAllMatchingTotalsWithExistingCount =
            isExpenseAllMatchingSelection && previousShouldCalculateTotals === false && shouldCalculateTotals && typeof searchResults?.search?.count === 'number';
        if (didEnableAllMatchingTotalsWithExistingCount) {
            return;
        }

        // The page already fetched this first page, and that request finished before Search mounts, so search() no longer sees it.
        if (!shouldRefreshOnReconnect && searchRequestOffset === 0 && isDataLoaded && consumePageRequestedSearch(shownQueryJSON.hash, shouldCalculateTotals)) {
            // That request was made for this mount, so an error it leaves behind is this instance's own.
            autoSearchedHashRef.current = shownQueryJSON.hash;
            return;
        }

        autoSearchedHashRef.current = shownQueryJSON.hash;
        handleSearch({
            queryJSON: shownQueryJSON,
            searchKey: currentSearchKey,
            offset: searchRequestOffset,
            shouldCalculateTotals,
            isLoading: !!searchResults?.search?.isLoading,
            shouldSaveRecentSearch: searchRequestOffset === 0 && !shouldUseLiveData,
        });

        // We don't need to run the effect on change of isFocused, and searchRequestQuery stands in for shownQueryJSON.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [handleSearch, hasErrors, isBillSearchBlocked, isDataLoaded, isOffline, offset, searchRequestQuery, shouldCalculateTotals, validGroupBy, searchRequestOffset, isLoadingApp]);

    useEffect(() => {
        if (isLoadingApp || isBillSearchBlocked || !shouldRetrySearchWithTotalsOrGroupedRef.current || searchResults?.search?.isLoading || (!shouldCalculateTotals && !validGroupBy)) {
            return;
        }

        // If the required total is already present, the latest response already contains totals and we can skip the
        // re-query (for expense-report select-all that means reportCount, not the always-present expense count).
        // If we show grouped values we want to retry search either way, the data may be outdated e.g. after deleting an expense.
        if (!validGroupBy && !isRequiredAllMatchingTotalMissing) {
            shouldRetrySearchWithTotalsOrGroupedRef.current = false;
            return;
        }

        shouldRetrySearchWithTotalsOrGroupedRef.current = false;
        handleSearch({
            queryJSON: shownQueryJSON,
            searchKey: currentSearchKey,
            offset: searchRequestOffset,
            shouldCalculateTotals: true,
            isLoading: false,
        });
    }, [
        // Not read inside; kept so the totals retry still re-checks when the row count changes.
        filteredDataLength,
        handleSearch,
        shownQueryJSON,
        currentSearchKey,
        searchResults?.search?.count,
        isRequiredAllMatchingTotalMissing,
        searchResults?.search?.isLoading,
        shouldCalculateTotals,
        validGroupBy,
        searchRequestOffset,
        isLoadingApp,
        isBillSearchBlocked,
    ]);

    useEffect(() => {
        if (!isSearchResultsEmpty || prevIsSearchResultEmpty) {
            return;
        }
        // When the result set empties out, SearchWriteActionsProvider (which owns the selection-reconcile
        // effects) unmounts with the list branch, so it can't clear stale selection. Clear it here, from the
        // always-mounted Search component, so the footer/bulk actions don't keep showing items that are gone.
        turnOffMobileSelectionMode();
        clearSelectedTransactions();
    }, [isSearchResultsEmpty, prevIsSearchResultEmpty, clearSelectedTransactions]);

    const isUnmounted = useRef(false);
    const hasHadFirstLayout = useRef(false);
    const markPreloadedTabContentReady = useMarkPreloadedTabContentReady();
    const navigateToReportsSpanOnMount = useRef(getSpan(CONST.TELEMETRY.SPAN_NAVIGATE_TO_REPORTS));
    const newNavigateToReportsSpansOnMount = useRef(getNavigateToReportsSpans());

    useEffect(
        () => () => {
            isUnmounted.current = true;

            if (hasHadFirstLayout.current) {
                return;
            }

            if (getSpan(CONST.TELEMETRY.SPAN_NAVIGATE_TO_REPORTS) === navigateToReportsSpanOnMount.current) {
                cancelSpan(CONST.TELEMETRY.SPAN_NAVIGATE_TO_REPORTS);
            }

            cancelNavigateToReportsSpansIfSame(newNavigateToReportsSpansOnMount.current);
        },
        [],
    );

    useEffect(
        () => () => {
            if (!isFocused && !isUnmounted.current) {
                return;
            }
            if (isSearchTopmostFullScreenRoute() && currentSearchHash === hash) {
                return;
            }
            clearSelectedTransactions();
            turnOffMobileSelectionMode();
        },
        [isFocused, clearSelectedTransactions, hash, currentSearchHash],
    );

    const areItemsGrouped = !!validGroupBy || isExpenseReportType;
    const [personalDetails] = usePersonalDetailsByIDs([
        accountID,
        ...(filteredData as SearchListItem[]).flatMap((item) => {
            const transaction = isTransactionGroupListItemType(item) ? item.transactions.at(0) : item;
            return transaction && isTransactionListItemType(transaction) ? [transaction.reportAction?.actorAccountID, transaction.report?.ownerAccountID] : [];
        }),
    ]);
    const totalSelectableItemsCount = useMemo(() => {
        if (!areItemsGrouped) {
            return filteredData.length;
        }

        return filteredData.reduce((count, item) => {
            // Grouped results hold only groups; any other row is one selectable item, as in the ungrouped list
            if (!isTransactionGroupListItemType(item)) {
                return count + 1;
            }
            // For empty groups, count the group itself as a selectable item
            if (item.transactions.length === 0 && item.keyForList) {
                if (item.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
                    return count;
                }

                return count + 1;
            }
            // For groups with transactions, count all transactions except pending delete ones
            const selectableTransactions = item.transactions.filter((transaction) => !isTransactionPendingDelete(transaction));

            return count + selectableTransactions.length;
        }, 0);
    }, [areItemsGrouped, filteredData]);

    const carouselSiblingTransactionIDs = useMemo(
        () =>
            (filteredData as SearchListItem[])
                .filter(
                    (t): t is TransactionListItemType => !!t && isTransactionListItemType(t) && t.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && !isDeletedTransaction(t),
                )
                .map((t) => t.transactionID),
        [filteredData],
    );

    // This search results list owns the carousel it seeds. Drilling into a report hands ownership over to that
    // report's own list; the refresh effect below then leaves the carousel alone until the user comes back out.
    const carouselSource = CAROUSEL_SOURCE.search(hash);
    const hasSeededCarouselRef = useRef(false);

    // Read at press time rather than closed over, so rebuilding the rows doesn't give onSelectRow (and every row) a new identity.
    const carouselSiblingTransactionIDsRef = useRef(carouselSiblingTransactionIDs);
    useLayoutEffect(() => {
        carouselSiblingTransactionIDsRef.current = carouselSiblingTransactionIDs;
    }, [carouselSiblingTransactionIDs]);

    // Hands this list's expenses to the carousel for the expense the user is opening in *this* tab.
    //
    // It is called at each in-tab navigation rather than once at the top of `onSelectRow`, because a Cmd/Ctrl+click
    // opens a background tab without navigating here: seeding up front rewrote the carousel of whatever was already
    // open in the RHP, which then paged through unrelated Spend results. Releasing is scoped to this source for the
    // same reason - the unscoped clear used to wipe a carousel another screen owned.
    const seedCarouselForOpenedExpense = useCallback(() => {
        const siblingTransactionIDs = carouselSiblingTransactionIDsRef.current;
        if (siblingTransactionIDs.length > 1) {
            setActiveTransactionIDs(siblingTransactionIDs, {source: carouselSource, snapshotHash: displayedResultsHash});
            // Mark the seed so the release effect below knows this instance owns a carousel. Without it an instance
            // that only ever seeded from a row press skipped its own cleanup and stranded `search:<hash>` behind.
            hasSeededCarouselRef.current = true;
            return;
        }
        clearActiveTransactionIDsForSource(carouselSource);
        hasSeededCarouselRef.current = false;
    }, [carouselSource, displayedResultsHash]);

    const selectRow = useCallback(
        async (item: SearchListItem, shouldSetOptimisticPreviewData?: boolean, event?: ModifiedMouseEvent, rowPersonalDetails?: PersonalDetailsList) => {
            const readConciergeChat = async () => {
                const conciergeReportID = await Onyx.get(ONYXKEYS.CONCIERGE_REPORT_ID);
                return Onyx.get(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
            };
            const readTransactionPreviewData = async (transaction: TransactionListItemType): Promise<TransactionPreviewData> => {
                // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- Search renders the SearchScopeProvider below this handler, so useOnyx here would read live keys too, and these flags pick what setOptimisticDataForTransactionThreadPreview writes to live Onyx
                const [parentReport, transactionThreadReport, liveTransaction, parentReportActions] = await Onyx.multiGet([
                    `${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transaction.reportID)}`,
                    `${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transaction.reportAction?.childReportID)}`,
                    `${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(transaction.transactionID)}`,
                    `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(transaction.reportID)}`,
                ]);
                return {
                    hasParentReport: !!parentReport,
                    hasTransactionThreadReport: !!transactionThreadReport,
                    hasTransaction: !!liveTransaction,
                    hasParentReportAction: !!parentReportActions?.[`${transaction.reportAction?.reportActionID}`],
                };
            };
            const saveOptimisticPreviewData = (transaction: TransactionListItemType) =>
                readTransactionPreviewData(transaction)
                    .then((transactionPreviewData) =>
                        setOptimisticDataForTransactionThreadPreview(transaction, transactionPreviewData, getCurrencyDecimals, delegateAccountID, transaction.reportAction?.childReportID),
                    )
                    .catch((error: unknown) => Log.warn('[Search] Could not save the expense placeholder data', {error}));
            // A cash back row has no expenses to open, and Enter on a focused row still lands here.
            if (item.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || isCashBackWithdrawalGroup(item)) {
                return;
            }

            if (isTripListItemType(item)) {
                const tripRoute = ROUTES.SEARCH_REPORT.getRoute({reportID: item.reportID, backTo: Navigation.getActiveRoute()});
                if (openInternalRouteInNewTab(tripRoute, event)) {
                    return;
                }
                markReportRHPWidth(item.reportID, 'wide');
                requestAnimationFrame(() => Navigation.navigate(tripRoute));
                return;
            }

            const isTransactionItem = isTransactionListItemType(item);
            const backTo = Navigation.getActiveRoute();

            // If we're trying to open a transaction without a transaction thread, let's create the thread and navigate the user
            if (isTransactionItem && !item?.reportAction?.childReportID) {
                // If the report is unreported (self DM), we want to open the track expense thread instead of a report with an ID of 0
                const shouldOpenTransactionThread = !isOneTransactionReport(item.report) || item.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
                const shouldOpenTransactionThreadInNewTab = shouldOpenTransactionThread && isModifiedMousePress(event);
                // When opening an expense from the Spend page (flat transaction list), populate the carousel
                // with all sibling transactions so prev/next navigation works in the RHP transaction view.
                if (shouldOpenTransactionThread && !shouldOpenTransactionThreadInNewTab) {
                    seedCarouselForOpenedExpense();
                }
                const conciergeChat = await readConciergeChat();
                const targetReportID = createAndOpenSearchTransactionThread({
                    conciergeChat,
                    getCurrencyDecimals,
                    item,
                    introSelected,
                    backTo,
                    currentUserLogin: email ?? '',
                    currentUserAccountID: accountID,
                    personalDetails: rowPersonalDetails ?? personalDetails,
                    isSelfTourViewed,
                    hasCompletedGuidedSetupFlow,
                    delegateAccountID,
                    IOUTransactionID: item?.reportAction?.childReportID,
                    shouldNavigate: shouldOpenTransactionThread && !shouldOpenTransactionThreadInNewTab,
                    fullPolicySnapshotLastModifiedByPolicyID,
                    snapshotHash: shownQueryJSON.hash,
                });
                if (shouldOpenTransactionThreadInNewTab && targetReportID) {
                    openInternalRouteInNewTab(
                        ROUTES.SEARCH_REPORT.getRoute({
                            reportID: targetReportID,
                            backTo,
                            anchorTransactionID: item.transactionID,
                        }),
                        event,
                    );
                }
                if (shouldOpenTransactionThread) {
                    return;
                }
            }

            if (!isTransactionItem && !isReportActionListItemType(item) && !isTaskListItemType(item) && !isTransactionGroupListItemType(item)) {
                return;
            }

            let reportID = item.reportID;
            if (isTransactionItem && item.reportAction?.childReportID) {
                const isFromSelfDM = item.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
                const isFromOneTransactionReport = isOneTransactionReport(item.report);

                if (isFromSelfDM || !isFromOneTransactionReport) {
                    reportID = item.reportAction.childReportID;
                }
            }

            if (!reportID) {
                return;
            }

            startSpan(`${CONST.TELEMETRY.SPAN_OPEN_REPORT}_${reportID}`, {
                name: 'Search',
                op: CONST.TELEMETRY.SPAN_OPEN_REPORT,
            });

            if (isTransactionGroupListItemType(item)) {
                const firstTransaction = item.transactions.at(0);
                if (item.isOneTransactionReport && firstTransaction && shouldSetOptimisticPreviewData) {
                    if (!firstTransaction?.reportAction?.childReportID) {
                        // Nothing after this needs the thread ID, so read the Concierge chat without awaiting and keep the new-tab and navigation code inside the click
                        Promise.all([readConciergeChat(), readTransactionPreviewData(firstTransaction).catch(() => undefined)]).then(([conciergeChat, transactionPreviewData]) => {
                            createAndOpenSearchTransactionThread({
                                conciergeChat,
                                getCurrencyDecimals,
                                item: firstTransaction,
                                introSelected,
                                backTo,
                                currentUserLogin: email ?? '',
                                currentUserAccountID: accountID,
                                personalDetails,
                                isSelfTourViewed,
                                hasCompletedGuidedSetupFlow,
                                delegateAccountID,
                                IOUTransactionID: firstTransaction?.reportAction?.childReportID,
                                transactionPreviewData,
                                shouldNavigate: false,
                                fullPolicySnapshotLastModifiedByPolicyID,
                                snapshotHash: shownQueryJSON.hash,
                            });
                        });
                    } else {
                        saveOptimisticPreviewData(firstTransaction);
                    }
                }

                // Persist the current search context so prev/next navigation arrows
                // in the report RHP can reference the correct result set.
                saveLastSearchParams({
                    queryJSON: shownQueryJSON,
                    offset,
                    searchKey: currentSearchKey,
                    hasMoreResults: !!searchResults?.search?.hasMoreResults,
                });

                const route = ROUTES.SEARCH_MONEY_REQUEST_REPORT.getRoute({
                    reportID,
                    backTo,
                });
                // After the new-tab guard, since a new tab never mounts the screen this width is for.
                if (openInternalRouteInNewTab(route, event)) {
                    return;
                }
                if (item.transactions.length > 1) {
                    markReportRHPWidth(reportID, 'super-wide');
                }
                requestAnimationFrame(() => Navigation.navigate(route));
                return;
            }

            if (isReportActionListItemType(item)) {
                // Keep deep-linking for persisted actions, but avoid anchoring to optimistic created-task actions that may not be resolvable offline.
                const isOptimisticCreatedTaskAction = item.isOptimisticAction ?? false;
                const shouldSkipReportActionID = isCreatedTaskReportAction(item) && (isOptimisticCreatedTaskAction || item.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);

                const reportActionID = shouldSkipReportActionID ? undefined : item.reportActionID;
                const route = ROUTES.SEARCH_REPORT.getRoute({
                    reportID,
                    reportActionID,
                    backTo,
                });
                if (openInternalRouteInNewTab(route, event)) {
                    return;
                }
                Navigation.navigate(route);
                return;
            }

            if (isTaskListItemType(item)) {
                const route = ROUTES.SEARCH_REPORT.getRoute({reportID, backTo});
                if (openInternalRouteInNewTab(route, event)) {
                    return;
                }
                requestAnimationFrame(() => Navigation.navigate(route));
                return;
            }

            if (isTransactionItem && shouldSetOptimisticPreviewData) {
                saveOptimisticPreviewData(item);
            }

            const route = ROUTES.SEARCH_REPORT.getRoute({
                reportID,
                backTo,
                anchorTransactionID: isTransactionItem ? item.transactionID : undefined,
            });
            if (openInternalRouteInNewTab(route, event)) {
                return;
            }
            markReportRHPWidth(reportID, 'wide');
            if (isTransactionItem) {
                seedCarouselForOpenedExpense();
            }
            requestAnimationFrame(() => Navigation.navigate(route));
        },
        [
            markReportRHPWidth,
            introSelected,
            personalDetails,
            isSelfTourViewed,
            hasCompletedGuidedSetupFlow,
            email,
            accountID,
            shownQueryJSON,
            offset,
            searchResults?.search?.hasMoreResults,
            currentSearchKey,
            seedCarouselForOpenedExpense,
            getCurrencyDecimals,
            delegateAccountID,
            fullPolicySnapshotLastModifiedByPolicyID,
        ],
    );

    const onSelectRow = useCallback(
        (item: SearchListItem, shouldSetOptimisticPreviewData?: boolean, event?: ModifiedMouseEvent, rowPersonalDetails?: PersonalDetailsList) => {
            selectRow(item, shouldSetOptimisticPreviewData, event, rowPersonalDetails);
        },
        [selectRow],
    );

    const carouselSiblingsKey = carouselSiblingTransactionIDs.join(',');
    const [activeCarouselTransactionIDs] = useOnyx(ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS);

    // This list stays mounted behind the RHP, so it keeps the carousel in step with the results (an expense
    // deleted from the list has to leave the carousel too). The active IDs are a dependency, not just a guard, so
    // that it re-runs and stands down when another screen takes ownership - see TransactionThreadNavigation.ts.
    useEffect(() => {
        if (shouldShowLoadingState || isShowingPreviousSnapshot) {
            return;
        }
        // The release below clears the carousel on the way out, which flips the active IDs and re-runs this effect.
        // Without this guard that re-run would immediately re-seed the carousel the user just left behind.
        if (!isSearchTopmostFullScreenRoute()) {
            return;
        }
        if (!shouldRefreshActiveTransactionIDs(carouselSource, carouselSiblingTransactionIDs, hash)) {
            return;
        }
        setActiveTransactionIDs(carouselSiblingTransactionIDs, {source: carouselSource, snapshotHash: hash});
        hasSeededCarouselRef.current = true;
        // eslint-disable-next-line react-hooks/exhaustive-deps -- carouselSiblingsKey is an order-sensitive proxy for the array, which is rebuilt on every search data change
    }, [carouselSiblingsKey, activeCarouselTransactionIDs, carouselSource, hash, shouldShowLoadingState, isShowingPreviousSnapshot, isFocused]);

    // The effect above seeds the carousel with no row press, so this list has to release it when the user leaves
    // for another tab - otherwise the Spend page's expenses page on inside any one-transaction report opened later.
    //
    // Blur, not unmount: the Spend tab uses `freezeOnBlur` without `unmountOnBlur`, so leaving it for the Inbox
    // never unmounts this component. Hence `isFocused` as a dependency. Opening the RHP over Search also blurs it,
    // so the release stands down while Search is still the topmost full-screen route, which also keeps a re-sort
    // from stripping the arrows of an expense open in the RHP.
    //
    // Teardown is deliberately separate from the seeding effect: folding it in would run the cleanup on every
    // re-seed, and a run that then bailed at one of the guards would leave the carousel cleared.
    useEffect(() => {
        return () => {
            if (!hasSeededCarouselRef.current) {
                return;
            }
            if (isSearchTopmostFullScreenRoute()) {
                return;
            }
            hasSeededCarouselRef.current = false;
            clearActiveTransactionIDsForSource(carouselSource);
        };
    }, [carouselSource, isFocused]);

    // Release the previous query on unmount or when a mounted table changes sort order. Disowning lets the
    // next query seed the carousel while the expense open in the RHP keeps its arrows until the results update.
    useEffect(() => {
        return () => {
            if (!hasSeededCarouselRef.current) {
                return;
            }
            hasSeededCarouselRef.current = false;
            disownActiveTransactionIDs(carouselSource);
        };
    }, [carouselSource]);

    // getColumnsToShow allocates a fresh array on every call; preserve the previous reference
    // when contents are equal so downstream consumers don't re-render on Onyx snapshot churn
    // (e.g. opening a report bumps searchResults.data) that doesn't actually change the columns.
    const currentColumns = useStableArrayReference(computedColumns);

    const opacity = useSharedValue(1);
    const animatedStyle = useAnimatedStyle(() => ({
        opacity: opacity.get(),
    }));

    const previousColumns = usePrevious(currentColumns);
    const [columnsToShow, setColumnsToShow] = useState<SearchColumnType[]>(getEmptyArray);
    const canEditShownTable = canEditShownSearchTable(shownQueryJSON, currentSearchQueryJSON);
    // A chart that still shows the previous results can't be drilled into, because a pressed bar's range could contradict the new search,
    // like a March bar under a Last month date filter, and open an empty list. The hash covers everything but the pins and the footer
    // selections, so a search that only changed its sort or columns also counts as different results.
    const isShowingCurrentSearchResults = shownQueryJSON.hash === currentSearchQueryJSON.hash;
    const searchQueries = {shownQueryJSON, currentSearchQueryJSON};
    const columnEditing = useSearchColumnEditing(searchQueries, columnsToShow);
    const pinSearchColumn = usePinSearchColumn(searchQueries, currentSearchKey);
    // Only a table whose column menu offers pin items honors pins, so grouped tables and tables without the beta keep their own order.
    const shouldPinColumns = shouldShowColumnMenu && canEditColumns && pinSearchColumn.canPinColumns;
    // Pinning only moves columns the table already shows, so it reorders them at once instead of fading them like a column change.
    const orderedColumns = useStableArrayReference(getPinnedColumnOrder(columnsToShow, shouldPinColumns ? pinSearchColumn.pinnedColumns : NO_PINNED_COLUMNS));
    const leftPinnedColumns = useStableArrayReference(shouldPinColumns ? getShownPinnedColumns(columnsToShow, pinSearchColumn.pinnedColumns).left : NO_PINNED_COLUMNS.left);

    // If columns have changed, trigger an animation before settings columnsToShow to prevent
    // new columns appearing before the fade out animation happens
    useEffect(() => {
        if (previousColumns === currentColumns || offset === 0 || isSmallScreenWidth) {
            setColumnsToShow(currentColumns);
            return;
        }

        opacity.set(
            withTiming(0, {duration: CONST.SEARCH.ANIMATION.FADE_DURATION}, () => {
                setColumnsToShow(currentColumns);
                opacity.set(withTiming(1, {duration: CONST.SEARCH.ANIMATION.FADE_DURATION}));
            }),
        );
    }, [previousColumns, currentColumns, setColumnsToShow, opacity, offset, isSmallScreenWidth]);

    const isChat = type === CONST.SEARCH.DATA_TYPES.CHAT;
    const isTask = type === CONST.SEARCH.DATA_TYPES.TASK;
    const canSelectMultiple = !isChat && !isTask && !shouldReturnTripRooms && (!isSmallScreenWidth || isMobileSelectionModeEnabled);

    useSaveSortedReportIDs(type, sortedData);

    useEffect(() => {
        const currentRoute = Navigation.getActiveRouteWithoutParams();
        if (hasErrors && (currentRoute === '/' || (shouldResetSearchQuery && currentRoute === '/search'))) {
            // Use requestAnimationFrame to safely update navigation params without overriding the current route
            requestAnimationFrame(() => {
                // We want to explicitly clear stale rawQuery since it’s only used for manually typed-in queries.
                Navigation.setParams({
                    q: buildCannedSearchQuery(),
                    rawQuery: undefined,
                    searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES,
                });
            });
            if (shouldResetSearchQuery) {
                setShouldResetSearchQuery(false);
            }
        }
    }, [hasErrors, shownQueryJSON, searchResults, shouldResetSearchQuery, setShouldResetSearchQuery]);

    // `isLoading` has to stay out of the search effect's deps, or every completed search would start another,
    // and onEndReached only fires on the edge, so a page we cannot fetch yet is remembered here rather than
    // dropped. Stays set until that page actually shows up in the snapshot.
    const wantedOffsetRef = useRef<number | undefined>(undefined);
    useLayoutEffect(() => {
        wantedOffsetRef.current = undefined;
    }, [hash]);

    // rebuilds report ends too, only a scroll moves the visible rows; not onScroll, it's a worklet on native
    const hasScrolledSinceLastEndRef = useRef(true);
    // The last row that was in view when this search opened
    const openingRowRef = useRef<{hash: number; index: number} | undefined>(undefined);

    const fetchMoreResults = useCallback(() => {
        if (isShowingPreviousSnapshot) {
            return;
        }
        // A first-page response replaces the snapshot rather than appending to it, so deriving the next page
        // from `offset` instead of the snapshot's own cursor drifts the moment one lands mid-pagination.
        // Live rows don't come from the snapshot, so live paging follows the pages that answered instead.
        const serverOffset = shouldUseLiveData ? answeredLiveOffset : (searchResults?.search?.offset ?? 0);
        const nextOffset = serverOffset + CONST.SEARCH.RESULTS_PAGE_SIZE;

        // a failed page never writes `hasMoreResults`, and a failure doesn't mean the server is out of rows
        if (!searchResults?.search?.hasMoreResults && !didLastLivePageFail) {
            // before the first answer `hasMoreResults` is only the default, so wait for the server to say it is out of pages;
            // no `state` means no request for this tab has even gone out yet
            const hasLiveSearchStarted = searchResults?.search?.state !== undefined;
            if (shouldUseLiveData && (!hasLiveSearchStarted || (isSnapshotPending && !isOffline))) {
                wantedOffsetRef.current = nextOffset;
                return;
            }
            // the server has nothing left, but the live scan can still hold rows past the cap: page those in locally
            if (shouldUseLiveData && allDataLength > liveRowLimit) {
                revealNextLivePage();
            }
            wantedOffsetRef.current = undefined;
            return;
        }

        if (!isFocused || shouldShowLoadingState) {
            return;
        }

        const hasScrolledToEnd = hasScrolledSinceLastEndRef.current;
        hasScrolledSinceLastEndRef.current = false;
        // a failed page retries once per end the user scrolls to, not on every rebuild while they sit at the bottom
        if (didLastLivePageFail && !hasScrolledToEnd) {
            return;
        }

        // onEndReached refires mid-flight under the skeleton; recording the next offset would chase past the loading page
        if (shouldUseLiveData && isLoadingMorePage) {
            // a reload strands an adopted page in loading, so re-ask it once; search() drops it if it is still running
            if (isLivePageAdopted && !isOffline) {
                setIsLivePageAdopted(false);
                handleSearch({
                    queryJSON: shownQueryJSON,
                    searchKey: currentSearchKey,
                    offset: nextOffset,
                    shouldCalculateTotals: shouldCalculateNextPageTotals,
                    isLoading: false,
                });
            }
            return;
        }

        if (serverOffset > allDataLength - CONST.SEARCH.RESULTS_PAGE_SIZE) {
            return;
        }

        // the cap can outrun the cursor, and pulling the cursor up to it would skip server pages for good
        wantedOffsetRef.current = nextOffset;
        // Offline, the request would only fail and leave an error on the snapshot. Hold the page until reconnect.
        if (isLoadingMorePage || isOffline) {
            return;
        }

        // Dispatched here rather than left to the offset effect: after a first-page response `nextOffset` can
        // equal the offset we already hold, and that effect only runs on a change. search() dedupes the pair.
        setOffset(nextOffset);
        handleSearch({
            queryJSON: shownQueryJSON,
            searchKey: currentSearchKey,
            offset: nextOffset,
            shouldCalculateTotals: shouldCalculateNextPageTotals,
            isLoading: false,
        });
        // offline path returned above, so we never arm with no request running
        if (shouldUseLiveData) {
            setLivePageOffset(nextOffset);
        }
    }, [
        isFocused,
        isOffline,
        isShowingPreviousSnapshot,
        shouldUseLiveData,
        answeredLiveOffset,
        isSnapshotPending,
        liveRowLimit,
        revealNextLivePage,
        didLastLivePageFail,
        isLivePageAdopted,
        searchResults?.search?.hasMoreResults,
        searchResults?.search?.state,
        isLoadingMorePage,
        searchResults?.search?.offset,
        shouldShowLoadingState,
        allDataLength,
        handleSearch,
        shownQueryJSON,
        currentSearchKey,
        shouldCalculateNextPageTotals,
    ]);

    const onViewableItemsChanged: CommonSearchViewProps['onViewableItemsChanged'] = ({viewableItems}) => {
        hasScrolledSinceLastEndRef.current = true;

        const lastVisibleRow = Math.max(...viewableItems.map((item) => item.index ?? -1));
        if (lastVisibleRow < 0) {
            return;
        }
        if (openingRowRef.current?.hash !== hash) {
            openingRowRef.current = {hash, index: lastVisibleRow};
        }

        // The list itself asks for the next page less than one window before its end, which is too late for somebody who scrolls fast.
        // A page that failed is left to the end of the list, so that it isn't asked for again on every row. So are grouped lists, because
        // a group can be two rows of the list, so its rows can't be compared with the number of groups.
        const hasScrolledDown = lastVisibleRow - openingRowRef.current.index >= SCROLLED_DOWN_MIN_ROWS;
        if (hasScrolledDown && !validGroupBy && !didLastLivePageFail && stableSortedData.length - 1 - lastVisibleRow <= NEXT_PAGE_LEAD_ROWS) {
            fetchMoreResults();
        }
    };

    // Ask again for a page that never arrived, either because a search was still running when the list hit
    // its end or because a first-page response replaced it. Both leave the request with nothing to retry it.
    useEffect(() => {
        if (isShowingPreviousSnapshot) {
            return;
        }
        const serverOffset = shouldUseLiveData ? answeredLiveOffset : (searchResults?.search?.offset ?? 0);
        // A first-page response that lands after the page it displaces drags the cursor back below the page we
        // hold, after that page's arrival already cleared the intent. The list has not moved, so arm it again.
        // Live rows stay in Onyx through that, so there is nothing to fetch again.
        if (!shouldUseLiveData && wantedOffsetRef.current === undefined && searchResults?.search?.hasMoreResults && serverOffset < offset) {
            wantedOffsetRef.current = offset;
        }

        const wantedOffset = wantedOffsetRef.current;
        if (wantedOffset === undefined || isLoadingMorePage) {
            return;
        }

        // a failed live page waits for the next end rather than retrying on its own
        if (serverOffset >= wantedOffset || didLastLivePageFail) {
            wantedOffsetRef.current = undefined;
            return;
        }

        fetchMoreResults();
    }, [
        answeredLiveOffset,
        didLastLivePageFail,
        fetchMoreResults,
        isLoadingMorePage,
        isShowingPreviousSnapshot,
        offset,
        searchResults?.search?.hasMoreResults,
        searchResults?.search?.offset,
        shouldUseLiveData,
    ]);

    const onLayoutBase = useCallback(() => {
        hasHadFirstLayout.current = true;
        // Not visible yet: the submit spans and the pending write wait for the first open, which the focus effect below handles.
        if (isInPreloadedTab) {
            return;
        }
        onDestinationVisible?.(isSearchResultsEmptyRef.current, 'layout');
        endSpanWithAttributes(CONST.TELEMETRY.SPAN_NAVIGATE_TO_REPORTS, {
            [CONST.TELEMETRY.ATTRIBUTE_IS_WARM]: true,
        });
        endNavigateToReportsFirstPaint(CONST.TELEMETRY.NAVIGATE_TO_REPORTS_START_TYPE.WARM_FIRST);
        endNavigateToReportsContentLoad();
        TransitionTracker.runAfterTransitions({
            callback: () => flushPendingSearchWrite(),
        });
    }, [onDestinationVisible, isInPreloadedTab]);

    // Deferred layout only needs the base work (no scroll handling, no content-ready signal).
    const onDeferredLayout = onLayoutBase;

    const markSearchResultsReady = useMarkSearchResultsReady();

    const onLayout = useCallback(() => {
        onLayoutBase();
        onContentReady?.();
        markSearchResultsReady();
    }, [onLayoutBase, onContentReady, markSearchResultsReady]);

    // Results that still wait for their first data have nothing in common with the previous search, so the skeleton
    // replaces the previous results instead of leaving them on screen for the whole request.
    const isShowingLoadingSkeleton = (isWaitingForInitialData && shouldShowRowSkeleton) || hasUnresolvedErrors;
    useEffect(() => {
        if (!isShowingLoadingSkeleton) {
            return;
        }
        markSearchResultsReady();
    }, [isShowingLoadingSkeleton, markSearchResultsReady]);

    // Must be a ref, not state: cancelNavigationSpans is called during render
    // (inside conditional returns), so using setState would trigger infinite re-renders.
    const didBailToFallbackState = useRef(false);

    const cancelNavigationSpans = useCallback(() => {
        cancelSpan(CONST.TELEMETRY.SPAN_NAVIGATE_TO_REPORTS);
        cancelNavigateToReportsSpans();
        if (getPendingSubmitFollowUpAction()?.followUpAction === CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.NAVIGATE_TO_SEARCH) {
            cancelSubmitFollowUpActionSpan();
        }
        didBailToFallbackState.current = true;
    }, []);

    // When the render bails to an error/empty state, the SelectionList never mounts
    // so its onLayout callback (the primary flush site) never fires. This effect
    // catches that case and flushes immediately after commit. No dependency array
    // is intentional — we need to check after every render since bail-outs happen
    // in conditional returns that can't trigger state-based effects.
    useEffect(() => {
        if (!didBailToFallbackState.current) {
            return;
        }
        // Signal overlay readiness here (post-commit) rather than inside
        // cancelNavigationSpans (render phase). Calling onContentReady during
        // render updates the parent SearchPage while Search is still rendering,
        // which triggers React's "Cannot update a component while rendering a
        // different component" warning. setIsSearchReady is idempotent, so
        // firing this on every bail-out render is safe.
        onContentReady?.();
        markSearchResultsReady();
        if (!hasPendingSearchWrite()) {
            return;
        }
        didBailToFallbackState.current = false;
        flushPendingSearchWrite();
    });

    const onLayoutChart = useCallback(() => {
        hasHadFirstLayout.current = true;
        // The chart has no onContentReady (that would also dismiss the submit overlay), so it tells a preloaded tab directly.
        markPreloadedTabContentReady();
        markSearchResultsReady();
        if (isInPreloadedTab) {
            return;
        }
        endSpanWithAttributes(CONST.TELEMETRY.SPAN_NAVIGATE_TO_REPORTS, {
            [CONST.TELEMETRY.ATTRIBUTE_IS_WARM]: true,
        });
        endNavigateToReportsFirstPaint(CONST.TELEMETRY.NAVIGATE_TO_REPORTS_START_TYPE.WARM_FIRST);
        endNavigateToReportsContentLoad();
    }, [isInPreloadedTab, markPreloadedTabContentReady, markSearchResultsReady]);

    // Tracks whether the pending-expense tracking was re-armed on re-focus
    // (subsequent expense creation while Search stays mounted). Used by the
    // effect below to dismiss the overlay once the deferred write completes,
    // since onLayout won't re-fire for already-mounted content.
    const wasRearmedRef = useRef(false);

    // On re-visits, react-freeze serves the cached layout — onLayout/onLayoutSkeleton never fire.
    // useFocusEffect fires on unfreeze, which is when the screen becomes visible.
    useFocusEffect(
        useCallback(() => {
            if (!hasHadFirstLayout.current) {
                return;
            }

            let rearmAfterRevealHandle: CancelHandle | undefined;

            // Re-arm pending expense tracking for subsequent creations while Search
            // stays mounted (the original hasPendingWriteOnMountRef only covers the first).
            if (hasPendingSearchWrite() && !showPendingExpensePlaceholder) {
                wasRearmedRef.current = true;
                if (Navigation.getIsRevealingPreMountedFullscreen()) {
                    // Re-arming mid-slide re-renders the list and stalls it, and the held write lands right after, so no skeleton row
                    rearmAfterRevealHandle = TransitionTracker.runAfterTransitions({callback: () => rearmTracking(false), waitForUpcomingTransition: true});
                } else {
                    rearmTracking();
                    setSkeletonWasDisplayed(true);
                }
            }

            onDestinationVisible?.(isSearchResultsEmptyRef.current, 'focus');
            endSpanWithAttributes(CONST.TELEMETRY.SPAN_NAVIGATE_TO_REPORTS, {
                [CONST.TELEMETRY.ATTRIBUTE_IS_WARM]: !shouldShowLoadingState,
            });
            endNavigateToReportsFirstPaint(CONST.TELEMETRY.NAVIGATE_TO_REPORTS_START_TYPE.WARM_SUBSEQUENT);
            endNavigateToReportsContentLoad();
            // On re-focus (e.g. DISMISS_MODAL_ONLY) onLayout won't re-fire — flush here.
            flushPendingSearchWrite();

            return () => rearmAfterRevealHandle?.cancel();
        }, [shouldShowLoadingState, onDestinationVisible, showPendingExpensePlaceholder, rearmTracking]),
    );

    // Dismiss the overlay after a re-armed deferred write completes. On re-focus,
    // onLayout doesn't re-fire (content already mounted), so onContentReady is
    // never called via the normal path. This effect detects when the deferred
    // write channel is gone (write executed) and sortedData has updated, then
    // signals overlay readiness.
    useEffect(() => {
        if (!wasRearmedRef.current || hasPendingSearchWrite()) {
            return;
        }
        wasRearmedRef.current = false;
        onContentReady?.();
    }, [sortedData, onContentReady]);

    // Empty deps so this fires only on blur — merging with the body would cancel the span on every shouldShowLoadingState flip.
    useFocusEffect(
        useCallback(() => {
            return () => {
                cancelSpan(CONST.TELEMETRY.SPAN_NAVIGATE_TO_REPORTS);
                cancelNavigateToReportsSpans();
            };
        }, []),
    );

    // Reset before conditional returns. Only cancelNavigationSpans (error/empty paths)
    // sets it to true. Must happen during render since it coordinates with the
    // dep-free useEffect above — see comment on didBailToFallbackState.
    didBailToFallbackState.current = false;

    const isAnyVisibleActionLoading = useMemo(
        () => filteredData.some((item) => 'reportID' in item && item.reportID && isActionLoadingSet.has(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${item.reportID}`)),
        [filteredData, isActionLoadingSet],
    );

    const visibleDataLength = useMemo(() => filteredData.filter((item) => item.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || isOffline).length, [filteredData, isOffline]);

    const yearIndicators = useMemo(
        () =>
            searchResults?.data
                ? shouldShowYearUtil(searchResults.data, isExpenseReportType ?? false, undefined, type === CONST.SEARCH.DATA_TYPES.EXPENSE)
                : {
                      shouldShowYearCreated: false,
                      shouldShowYearSubmitted: false,
                      shouldShowYearApproved: false,
                      shouldShowYearPosted: false,
                      shouldShowYearExported: false,
                      shouldShowYearPaid: false,
                      shouldShowYearWithdrawn: false,
                  },
        [searchResults?.data, isExpenseReportType, type],
    );

    const amountIndicators = useMemo(
        () =>
            searchResults?.data
                ? getWideAmountIndicators(searchResults.data)
                : {
                      shouldShowAmountInWideColumn: false,
                      shouldShowTaxAmountInWideColumn: false,
                  },
        [searchResults?.data],
    );

    // The same flags the column header below is built from, so a row and its heading can't disagree about how wide a
    // column is. Read once here because they are decided across the whole search, not from the rows currently loaded.
    // Memoized above the early returns: this file doesn't compile with React Compiler, and a new object re-renders every row.
    const isActionColumnWide = isTask || hasDeletedTransaction;
    const isDateColumnCreated = isCreatedDateType(type);
    const columnSizeOptions: GetReportTableColumnStylesParams = useMemo(
        () => ({
            isActionColumnWide,
            isDateColumnCreated,
            isDateColumnWide: yearIndicators.shouldShowYearCreated,
            isSubmittedColumnWide: yearIndicators.shouldShowYearSubmitted,
            isApprovedColumnWide: yearIndicators.shouldShowYearApproved,
            isPostedColumnWide: yearIndicators.shouldShowYearPosted,
            isExportedColumnWide: yearIndicators.shouldShowYearExported,
            isPaidColumnWide: yearIndicators.shouldShowYearPaid,
            isWithdrawnColumnWide: yearIndicators.shouldShowYearWithdrawn,
            isAmountColumnWide: amountIndicators.shouldShowAmountInWideColumn,
            isTaxAmountColumnWide: amountIndicators.shouldShowTaxAmountInWideColumn,
        }),
        [
            isActionColumnWide,
            isDateColumnCreated,
            yearIndicators.shouldShowYearCreated,
            yearIndicators.shouldShowYearSubmitted,
            yearIndicators.shouldShowYearApproved,
            yearIndicators.shouldShowYearPosted,
            yearIndicators.shouldShowYearExported,
            yearIndicators.shouldShowYearPaid,
            yearIndicators.shouldShowYearWithdrawn,
            amountIndicators.shouldShowAmountInWideColumn,
            amountIndicators.shouldShowTaxAmountInWideColumn,
        ],
    );

    const onSortPress = useCallback(
        (column: SearchSortBy, order: SortOrder) => {
            clearSelectedTransactions();
            const newQuery = buildSearchQueryString({
                ...currentSearchQueryJSON,
                sortBy: column,
                sortOrder: order,
            });
            onSortPressedCallback?.();
            navigation.setParams({q: newQuery, rawQuery: undefined});
        },
        [clearSelectedTransactions, currentSearchQueryJSON, onSortPressedCallback, navigation],
    );

    // When heavy work is deferred (e.g. during the RHP dismiss animation after
    // submitting an expense), skip the expensive render below. The ancestor
    // SearchPage (via SearchPageNarrow / SearchPageWide) renders a SearchStaticList
    // overlay that covers this component, so the user sees real-looking content.
    // The minimal View fires onLayout to flush the deferred API write and set
    // hasHadFirstLayout.
    if (isDeferringHeavyWork && searchResults?.data && isTransactionSearchType(type)) {
        // Zero-sized View - onLayout still fires on RN, which is all we need here.
        return <View onLayout={onDeferredLayout} />;
    }

    const listContainerStyle = shouldUseNarrowLayout ? searchListContentContainerStyle : styles.mt3;

    // This is a performance optimization for the submit-expense->search path only.
    // The SearchPage skeleton (useSearchLoadingState) doesn't cover this case because
    // Search must mount for its onLayout to flush the deferred CreateMoneyRequest API write, which would block the JS thread causing a slowdown on post expense creation navigation
    if (shouldShowRowSkeleton) {
        return (
            <SearchRowSkeleton
                shouldAnimate
                onLayout={onSkeletonLayout}
                containerStyle={listContainerStyle}
            />
        );
    }

    // Hidden bill searches never request a snapshot, so this branch runs before the undefined snapshot guard
    // while unresolved errors still fall through to the skeleton below.
    if (isBillSearchHidden || (hasErrors && !hasUnresolvedErrors)) {
        cancelNavigationSpans();
        const retrySearch = () => {
            // A response replaces the snapshot's results rather than appending to them, so retrying at
            // the paginated offset would leave only that later page behind. Retry from the first page.
            setOffset(0);
            handleSearch({
                queryJSON: shownQueryJSON,
                searchKey: currentSearchKey,
                offset: 0,
                shouldCalculateTotals: shouldCalculateTotalsOnRetry,
                isLoading: !!searchResults?.search?.isLoading,
                // Must match the page-level request this retry triggers, or search() re-sends the query as an upgrade.
                shouldSaveRecentSearch: true,
            });
        };
        // search() stores NO_RESPONSE when the request never got a server answer, so only the results' freshness is in
        // doubt and the refresh copy fits. Any code the server did return marks a real failure and keeps the error copy,
        // and an invalid query gets no button because re-sending it cannot succeed.
        let failureKind: ValueOf<typeof CONST.SEARCH.FAILURE_KIND> = CONST.SEARCH.FAILURE_KIND.FAILED;
        if (isBillSearchHidden || responseStatusCode === CONST.JSON_CODE.INVALID_SEARCH_QUERY) {
            failureKind = CONST.SEARCH.FAILURE_KIND.INVALID_QUERY;
        } else if (responseStatusCode === CONST.JSON_CODE.NO_RESPONSE) {
            failureKind = CONST.SEARCH.FAILURE_KIND.STALE;
        }
        const errorTitle = translate('errorPage.title', {isBreakLine: shouldUseNarrowLayout});
        const errorViewByKind = {
            [CONST.SEARCH.FAILURE_KIND.STALE]: {
                title: translate('search.searchResults.staleResults.title'),
                subtitle: translate('search.searchResults.staleResults.subtitle'),
                illustration: 'FolderSync',
                illustrationWidth: variables.iconSizeUltraLarge,
                illustrationHeight: variables.iconSizeUltraLarge,
                buttonTranslationKey: 'search.searchResults.staleResults.buttonText',
                onButtonPress: retrySearch,
            },
            [CONST.SEARCH.FAILURE_KIND.INVALID_QUERY]: {
                title: errorTitle,
                subtitle: translate((isBillSearchHidden ? undefined : searchResults?.search?.errorTranslationKey) ?? 'errorPage.wrongTypeSubtitle'),
            },
            [CONST.SEARCH.FAILURE_KIND.FAILED]: {
                title: errorTitle,
                subtitle: translate('errorPage.subtitle'),
                buttonTranslationKey: 'common.tryAgain',
                onButtonPress: retrySearch,
            },
        } as const;
        return (
            <View style={[listContainerStyle, styles.flex1]}>
                <FullPageErrorView
                    shouldShow
                    containerStyle={styles.searchBlockingErrorViewContainer}
                    subtitleStyle={styles.textSupporting}
                    {...errorViewByKind[failureKind]}
                />
            </View>
        );
    }

    // A rejected query keeps its snapshot, but the error is hidden offline and there are no results, so the page
    // would fall through to the empty view and look like the search matched nothing.
    const isInvalidQueryWhileOffline = isOffline && responseStatusCode === CONST.JSON_CODE.INVALID_SEARCH_QUERY;
    if (searchResults === undefined || isInvalidQueryWhileOffline) {
        if (searchResults === undefined) {
            Log.alert('[Search] Undefined search type');
        }
        cancelNavigationSpans();
        return <FullPageOfflineBlockingView>{null}</FullPageOfflineBlockingView>;
    }

    if (hasUnresolvedErrors) {
        return (
            <SearchRowSkeleton
                shouldAnimate
                containerStyle={listContainerStyle}
            />
        );
    }
    // Guard: don't render the empty view while the data is transiently empty.
    // - shouldDeferHeavySearchWork: skeleton is still showing, data hasn't been computed yet.
    // - showPendingExpensePlaceholder: deferred write hasn't produced the optimistic item yet.
    // - cachedOptimisticItemRef: an optimistic item was seen but a stale snapshot briefly removed it;
    //   stableSortedData will re-inject it, so the list isn't truly empty.
    if (
        !shouldDeferHeavySearchWork &&
        !showPendingExpensePlaceholder &&
        !hasCachedOptimisticItem &&
        shouldShowEmptyState(isDataLoaded, visibleDataLength, searchDataType) &&
        !isAnyVisibleActionLoading
    ) {
        cancelNavigationSpans();
        return (
            <View style={[styles.flex1, isInLandscapeMode ? undefined : [listContainerStyle]]}>
                <EmptySearchView
                    similarSearchHash={similarSearchHash}
                    type={type}
                    hasResults={searchResults?.search?.hasResults}
                    queryJSON={shownQueryJSON}
                    violationSnapshotStartedAt={searchResults?.search?.violationSnapshotStartedAt}
                    onScroll={onSearchListScroll}
                    contentContainerStyle={isInLandscapeMode ? searchListContentContainerStyle : undefined}
                    isScreenFocused={isFocused}
                />
            </View>
        );
    }

    const {shouldShowYearCreated, shouldShowYearSubmitted, shouldShowYearApproved, shouldShowYearPosted, shouldShowYearExported, shouldShowYearPaid, shouldShowYearWithdrawn} =
        yearIndicators;
    const {shouldShowAmountInWideColumn, shouldShowTaxAmountInWideColumn} = amountIndicators;
    const shouldShowTableHeader = isLargeScreenWidth && !isChat;
    const tableHeaderVisible = canSelectMultiple || shouldShowTableHeader;

    const shouldShowChartView = (view === CONST.SEARCH.VIEW.BAR || view === CONST.SEARCH.VIEW.LINE || view === CONST.SEARCH.VIEW.PIE) && !!validGroupBy;

    if (shouldShowChartView && isGroupedItemArray(sortedData)) {
        if (getPendingSubmitFollowUpAction()?.followUpAction === CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.NAVIGATE_TO_SEARCH) {
            cancelSubmitFollowUpActionSpan();
        }
        let chartTitle = translate(`search.chartTitles.${validGroupBy}`);
        if (savedSearch) {
            if (!isUnnamedSavedSearch(savedSearch)) {
                chartTitle = savedSearch.name;
            }
        } else if (currentSearchKey && suggestedSearches[currentSearchKey]) {
            const suggestedSearch = suggestedSearches[currentSearchKey];
            const sortMatches = doesSearchItemMatchSort(currentSearchKey, suggestedSearch.searchQueryJSON?.sortBy, suggestedSearch.searchQueryJSON?.sortOrder, sortBy, sortOrder);
            if (sortMatches) {
                chartTitle = translate(suggestedSearch.translationPath);
            }
        }

        return (
            <SearchScopeProvider>
                <Animated.ScrollView
                    ref={chartScrollViewRef}
                    style={[styles.flex1, chartScrollLockStyle]}
                    {...chartTabRootScrollProps}
                    onScroll={onSearchListScroll}
                    onLayout={onLayoutChart}
                    scrollEventThrottle={CONST.TIMING.MIN_SMOOTH_SCROLL_EVENT_THROTTLE}
                >
                    <View style={[listContainerStyle, styles.mh4, styles.mb4, styles.flex1]}>
                        <SearchChartWrapper
                            title={chartTitle}
                            groupBy={validGroupBy}
                        >
                            <SearchChartView
                                queryJSON={shownQueryJSON}
                                view={view}
                                groupBy={validGroupBy}
                                data={sortedData}
                                isLoading={shouldShowLoadingState}
                                shouldDrillDownOnPress={isShowingCurrentSearchResults}
                            />
                        </SearchChartWrapper>
                    </View>
                </Animated.ScrollView>
            </SearchScopeProvider>
        );
    }

    // Transaction lists (expense, invoice, and trip without the TravelApproval beta) render through the flat or grouped view
    // depending on groupBy; chat, expense-report, bill, task and trip rooms each have their own dedicated view. Every view composes
    // BaseSearchList directly, and the snapshot, lifecycle and selection providers stay here so the data layer runs once.
    const isTransactionListView = type !== CONST.SEARCH.DATA_TYPES.CHAT && type !== CONST.SEARCH.DATA_TYPES.TASK && !isReportSearchType(type) && !shouldReturnTripRooms;

    let searchTablePaddingRightStyle;
    if (!isTask) {
        searchTablePaddingRightStyle = isTransactionListView && validGroupBy ? styles.pr9 : styles.pr8;
    }
    const searchTableHeader = !shouldShowTableHeader ? undefined : (
        <View style={[styles.flex1, styles.alignSelfStretch]}>
            <SearchTableHeader
                canSelectMultiple={canSelectMultiple}
                // Match the rows' trailing arrow spacing so the header columns line up with them.
                trailingArrowInsetStyle={searchTablePaddingRightStyle}
                columns={orderedColumns}
                type={type}
                onSortPress={onSortPress}
                sortOrder={sortOrder}
                sortBy={sortBy}
                shouldShowYear={shouldShowYearCreated}
                shouldShowYearSubmitted={shouldShowYearSubmitted}
                shouldShowYearApproved={shouldShowYearApproved}
                shouldShowYearPosted={shouldShowYearPosted}
                shouldShowYearExported={shouldShowYearExported}
                shouldShowYearPaid={shouldShowYearPaid}
                shouldShowYearWithdrawn={shouldShowYearWithdrawn}
                isAmountColumnWide={shouldShowAmountInWideColumn}
                isTaxAmountColumnWide={shouldShowTaxAmountInWideColumn}
                shouldShowSorting={canEditShownTable}
                groupBy={validGroupBy}
                // Trip rows share the expense report layout (Total without flex), so the header aligns the same way
                isExpenseReportView={isExpenseReportType || shouldReturnTripRooms}
                isActionColumnWide={isActionColumnWide}
            >
                {shouldShowColumnMenu && canEditShownTable && (
                    <SortableColumnMenu
                        columnEditing={canEditColumns ? columnEditing : undefined}
                        sentryLabel={CONST.SENTRY_LABEL.SEARCH.COLUMN_MENU}
                        itemSentryLabels={CONST.SENTRY_LABEL.SEARCH.COLUMN_MENU_ITEM}
                    >
                        {shouldPinColumns && (
                            <SearchColumnPinItems
                                pinnedColumns={pinSearchColumn.pinnedColumns}
                                pinColumn={pinSearchColumn.pinColumn}
                            />
                        )}
                    </SortableColumnMenu>
                )}
            </SearchTableHeader>
        </View>
    );

    // Single-row skeleton while the deferred write's optimistic data hasn't appeared in sortedData
    // yet; 5-row skeleton for paginated loading.
    const listFooterComponent =
        shouldShowLoadingMoreItems || showPendingExpensePlaceholder ? (
            <SearchRowSkeleton
                shouldAnimate
                fixedNumItems={shouldShowLoadingMoreItems ? 5 : 1}
                isLoadMore
            />
        ) : undefined;

    const commonViewProps: CommonSearchViewProps = {
        queryJSON: shownQueryJSON,
        data: stableSortedData,
        columns: orderedColumns,
        onSelectRow,
        canSelectMultiple,
        SearchTableHeader: searchTableHeader,
        tableHeaderVisible,
        contentContainerStyle: [styles.pb3, shouldReserveBulkActionBarSpace && styles.bulkActionBarListSpacing, contentContainerStyle],
        containerStyle: [styles.pv0],
        onScroll: onSearchListScroll,
        onViewableItemsChanged,
        onEndReached: fetchMoreResults,
        ListFooterComponent: listFooterComponent,
        onLayout,
        isMobileSelectionModeEnabled,
        newTransactions,
        hasLoadedAllTransactions,
        isActionColumnWide,
        columnSizeOptions,
    };

    let searchListContent: React.JSX.Element;
    if (isTransactionListView && !validGroupBy) {
        searchListContent = (
            <ExpenseFlatSearchView
                {...commonViewProps}
                resultsHash={displayedResultsHash}
                isAttendeesEnabledForMovingPolicy={isAttendeesEnabledForMovingPolicy}
                nonPersonalAndWorkspaceCards={nonPersonalAndWorkspaceCards}
                policyCategories={policyCategories}
                policyTags={policyTags}
                leftPinnedColumns={leftPinnedColumns}
            />
        );
    } else if (isTransactionListView) {
        searchListContent = (
            <ExpenseGroupedSearchView
                {...commonViewProps}
                isAttendeesEnabledForMovingPolicy={isAttendeesEnabledForMovingPolicy}
                nonPersonalAndWorkspaceCards={nonPersonalAndWorkspaceCards}
            />
        );
    } else if (isChat) {
        searchListContent = <ChatSearchView {...commonViewProps} />;
    } else if (isExpenseReportType) {
        searchListContent = <ExpenseReportSearchView {...commonViewProps} />;
    } else if (shouldReturnTripRooms) {
        searchListContent = <TripSearchView {...commonViewProps} />;
    } else {
        // TASK is the only remaining data type.
        searchListContent = <TaskSearchView {...commonViewProps} />;
    }

    return (
        <SearchScopeProvider>
            <SearchWriteActionsProvider
                filteredData={filteredData}
                renderedData={stableSortedData}
                totalSelectableItemsCount={totalSelectableItemsCount}
                searchResults={searchResults}
                searchHash={hash}
                transactions={transactions}
                isMobileSelectionModeEnabled={isMobileSelectionModeEnabled}
                type={type}
                areItemsGrouped={areItemsGrouped}
                isExpenseReportType={isExpenseReportType}
                doGroupsShareExpenses={canGroupsShareExpenses(validGroupBy)}
                isSearchResultsEmpty={isSearchResultsEmpty}
            >
                <Animated.View style={[styles.flex1, animatedStyle]}>{searchListContent}</Animated.View>
            </SearchWriteActionsProvider>
        </SearchScopeProvider>
    );
}

Search.displayName = 'Search';

const WrappedSearch = Sentry.withProfiler(Search);
WrappedSearch.displayName = 'Search';

export default WrappedSearch;
