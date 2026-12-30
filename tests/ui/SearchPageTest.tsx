import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import FullScreenBlockingViewContextProvider from '@components/FullScreenBlockingViewContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type * as ExpenseReportSearchViewModule from '@components/Search/ExpenseReportSearchView';
import SearchChartView from '@components/Search/SearchChartView';
import type * as SearchContext from '@components/Search/SearchContext';
import {SearchContextProvider} from '@components/Search/SearchContextProvider';
import type BaseSearchListProps from '@components/Search/SearchList/BaseSearchList/types';
import type {SearchListItem, TransactionListItemType, TransactionReportGroupListItemType, TripListItemType} from '@components/Search/SearchList/ListItem/types';
import SearchLoadingSkeleton from '@components/Search/SearchLoadingSkeleton';
import SearchPageHeaderNarrow from '@components/Search/SearchPageHeader/SearchPageHeaderNarrow';
import SearchPageHeaderWide from '@components/Search/SearchPageHeader/SearchPageHeaderWide';
import type {CommonSearchViewProps} from '@components/Search/searchViewProps';
import type * as SearchWriteActionsProviderModule from '@components/Search/SearchWriteActionsProvider';
import type {SearchData, SearchSelectionActionsValue, SearchSortBy, SelectedTransactionInfo, SortOrder} from '@components/Search/types';
import {PlaybackContextProvider} from '@components/VideoPlayerContexts/PlaybackContext';
import type * as PlaybackContextModule from '@components/VideoPlayerContexts/PlaybackContext';
import type * as WideRHPContextProviderModule from '@components/WideRHPContextProvider';

import {IsInPreloadedTabContext} from '@hooks/useIsInPreloadedTab';
import {PreloadedTabContentReadyContext} from '@hooks/useMarkPreloadedTabContentReady';
import useNetwork from '@hooks/useNetwork';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import {getBillSearchOnyxUpdate} from '@libs/actions/IOU/SearchUpdate';
import {clearPageRequestedSearch, consumePageRequestedSearch, markPageRequestedSearch, search} from '@libs/actions/Search';
import type * as SearchActions from '@libs/actions/Search';
import {trackSearchSnapshotAccess} from '@libs/actions/SearchSnapshotCache';
import {CAROUSEL_SOURCE, clearActiveTransactionIDs, getActiveTransactionIDs} from '@libs/actions/TransactionThreadNavigation';
import registerMiddlewares from '@libs/Middleware/register';
import createRootStackNavigator from '@libs/Navigation/AppNavigator/createRootStackNavigator';
import * as isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import type {ModifiedMouseEvent} from '@libs/Navigation/helpers/openInternalRouteInNewTab';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import Animations from '@libs/Navigation/PlatformStackNavigation/navigationOptions/animation';
import type {SearchFullscreenNavigatorParamList} from '@libs/Navigation/types';
import {isSearchWriteHeld, markPendingSearchWrite, resetForTesting as resetPendingSearchWrite} from '@libs/pendingSearchWrite';
import {markQueryAsRefinement} from '@libs/SearchQueryRefinement';
import * as SearchQueryUtils from '@libs/SearchQueryUtils';
import {getSuggestedSearches} from '@libs/SearchUIUtils';

import EmptySearchView from '@pages/Search/EmptySearchView';
import SearchPage from '@pages/Search/SearchPage';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import styles from '@src/styles';
import {defaultTheme} from '@src/styles/theme';
import createStyleUtils from '@src/styles/utils';
import variables from '@src/styles/variables';
import type {Policy, Report, Transaction} from '@src/types/onyx';
import type SearchResults from '@src/types/onyx/SearchResults';

import type * as CoreNavigation from '@react-navigation/core';
import type * as reactNavigationNativeImport from '@react-navigation/native';
import type React from 'react';

import {PortalProvider} from '@gorhom/portal';
import {CommonActions, NavigationContainer} from '@react-navigation/native';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

registerMiddlewares();

jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
jest.mock('@hooks/useNetwork', () => jest.fn());
const mockSearchQueryParam = jest.fn(() => 'type:chat category:abcd');
const mockCardSearchParams = jest.fn<Pick<SearchFullscreenNavigatorParamList[typeof SCREENS.SEARCH.ROOT], 'searchKey' | 'resolveCardFeed'>, []>(() => ({}));
// SearchFullscreenNavigator is nested inside TabNavigator in the real tree, and the Search root route is
// resolved by walking down from the root through that tab navigator, so the mocked state has to keep that level.
jest.mock('@hooks/useRootNavigationState', () => ({
    __esModule: true,
    default: (selector: (state: unknown) => unknown) =>
        selector({
            index: 0,
            routes: [
                {
                    name: 'TabNavigator',
                    state: {
                        index: 0,
                        routes: [
                            {
                                name: 'SearchFullscreenNavigator',
                                state: {
                                    index: 0,
                                    routes: [
                                        {
                                            name: 'Search_Root',
                                            params: {q: mockSearchQueryParam(), ...mockCardSearchParams()},
                                        },
                                    ],
                                },
                            },
                        ],
                    },
                },
            ],
        }),
}));
const mockClearFooterConversion = jest.fn<void, []>();
jest.mock('@libs/actions/Search', () => ({
    ...jest.requireActual<typeof SearchActions>('@libs/actions/Search'),
    search: jest.fn(() => Promise.resolve(200)),
    clearFooterConversion: () => mockClearFooterConversion(),
}));

const mockIsStaleWideTabPreMountRouteKey = jest.fn<boolean, [string | undefined]>(() => false);
jest.mock('@libs/Navigation/helpers/wideTabPreMountRouteKey', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/Navigation/helpers/wideTabPreMountRouteKey'),
    isStaleWideTabPreMountRouteKey: (key: string | undefined) => mockIsStaleWideTabPreMountRouteKey(key),
}));

const mockIsNavigationFocused = jest.fn(() => true);
const mockNavigationSetParams = jest.fn<void, [{q?: string}]>();
jest.mock('@react-navigation/core', () => ({
    ...jest.requireActual<typeof CoreNavigation>('@react-navigation/core'),
    useNavigation: jest.fn(() => ({getState: jest.fn(() => undefined), isFocused: mockIsNavigationFocused, setParams: mockNavigationSetParams})),
}));

type ListProps = {
    ref?: BaseSearchListProps['ref'];
    onEndReached?: () => void;
    onViewableItemsChanged?: () => void;
    onSelectRow?: (item: SearchListItem, shouldSetOptimisticPreviewData?: boolean, event?: ModifiedMouseEvent) => void;
    ListFooterComponent?: unknown;
};

const mockOpenInternalRouteInNewTab = jest.fn((_route: string, event?: ModifiedMouseEvent) => !!event?.ctrlKey);
jest.mock('@libs/Navigation/helpers/openInternalRouteInNewTab', () => ({
    __esModule: true,
    default: (route: string, event?: ModifiedMouseEvent) => mockOpenInternalRouteInNewTab(route, event),
    isModifiedMousePress: (event?: ModifiedMouseEvent) => !!event?.ctrlKey,
}));

const mockMarkReportRHPWidth = jest.fn();
jest.mock('@components/WideRHPContextProvider', () => {
    const actual = jest.requireActual<typeof WideRHPContextProviderModule>('@components/WideRHPContextProvider');
    return {
        ...actual,
        __esModule: true,
        useWideRHPActions: () => ({...actual.useWideRHPActions(), markReportRHPWidth: mockMarkReportRHPWidth}),
    };
});

// Captures the list's handlers, since FlashList never lays out in tests.
const listProps: ListProps = {};
jest.mock('@components/Search/SearchList/BaseSearchList', () => ({
    __esModule: true,
    default: (props: ListProps) => {
        listProps.ref = props.ref;
        listProps.onEndReached = props.onEndReached;
        listProps.onViewableItemsChanged = props.onViewableItemsChanged;
        listProps.onSelectRow = props.onSelectRow;
        listProps.ListFooterComponent = props.ListFooterComponent;
        return null;
    },
}));

type WriteActionsRender = {
    filteredData: SearchData;
    applySelection: SearchSelectionActionsValue['applySelection'];
    selectAllMatchingItems: SearchSelectionActionsValue['selectAllMatchingItems'];
};
type WriteActionsProviderProps = Parameters<typeof SearchWriteActionsProviderModule.default>[0];

// The rows <Search> hands this provider are the rows selection can reach.
const mockRenderWriteActions = jest.fn<void, [WriteActionsRender]>();
jest.mock('@components/Search/SearchWriteActionsProvider', () => {
    const {createElement} = jest.requireActual<typeof React>('react');
    const {useSearchSelectionActions} = jest.requireActual<typeof SearchContext>('@components/Search/SearchContext');
    const {default: SearchWriteActionsProvider} = jest.requireActual<typeof SearchWriteActionsProviderModule>('@components/Search/SearchWriteActionsProvider');
    function MockSearchWriteActionsProvider(props: WriteActionsProviderProps) {
        const {applySelection, selectAllMatchingItems} = useSearchSelectionActions();
        mockRenderWriteActions({filteredData: props.filteredData, applySelection, selectAllMatchingItems});
        return createElement(SearchWriteActionsProvider, props);
    }
    return {__esModule: true, default: MockSearchWriteActionsProvider};
});

// The props <Search> hands the Reports view, which carry the column size options its rows and column width budget share.
const mockRenderExpenseReportSearchView = jest.fn<void, [CommonSearchViewProps]>();
jest.mock('@components/Search/ExpenseReportSearchView', () => {
    const {createElement} = jest.requireActual<typeof React>('react');
    const {default: ExpenseReportSearchView} = jest.requireActual<typeof ExpenseReportSearchViewModule>('@components/Search/ExpenseReportSearchView');
    function MockExpenseReportSearchView(props: CommonSearchViewProps) {
        mockRenderExpenseReportSearchView(props);
        return createElement(ExpenseReportSearchView, props);
    }
    return {__esModule: true, default: MockExpenseReportSearchView};
});

// The props <Search> hands the flat Expenses view, which carry the column order the table header and rows draw.
const mockRenderExpenseFlatSearchView = jest.fn<void, [CommonSearchViewProps]>();
jest.mock('@components/Search/ExpenseFlatSearchView', () => {
    const {createElement} = jest.requireActual<typeof React>('react');
    const {default: ExpenseFlatSearchView} = jest.requireActual<{default: (props: CommonSearchViewProps) => React.ReactNode}>('@components/Search/ExpenseFlatSearchView');
    function MockExpenseFlatSearchView(props: CommonSearchViewProps) {
        mockRenderExpenseFlatSearchView(props);
        return createElement(ExpenseFlatSearchView, props);
    }
    return {__esModule: true, default: MockExpenseFlatSearchView};
});

// The chart only needs to report the props <Search> gives it, since the charting library doesn't draw under Jest.
jest.mock('@components/Search/SearchChartView', () => jest.fn(() => null));

// Spies on the shared video player reset, keeping the rest of the playback context real.
const mockResetVideoPlayerData = jest.fn();
jest.mock('@components/VideoPlayerContexts/PlaybackContext', () => {
    const actualPlaybackContext = jest.requireActual<typeof PlaybackContextModule>('@components/VideoPlayerContexts/PlaybackContext');
    return {
        ...actualPlaybackContext,
        usePlaybackActionsContext: () => ({...actualPlaybackContext.usePlaybackActionsContext(), resetVideoPlayerData: mockResetVideoPlayerData}),
    };
});

function lastWriteActionsRender() {
    return mockRenderWriteActions.mock.lastCall?.[0];
}

function renderedRowKeys() {
    return lastWriteActionsRender()?.filteredData.map((row) => row.keyForList) ?? [];
}

const mockIsFocused = jest.fn(() => true);
// The test navigator always focuses its screen, so tests of a hidden page turn focus effects off here.
const mockShouldRunFocusEffects = jest.fn(() => true);
jest.mock('@react-navigation/native', () => {
    const actualNavigation = jest.requireActual<typeof reactNavigationNativeImport>('@react-navigation/native');
    return {
        ...actualNavigation,
        useNavigationState: () => {},
        useIsFocused: () => mockIsFocused(),
        useFocusEffect: (effect: Parameters<typeof actualNavigation.useFocusEffect>[0]) => actualNavigation.useFocusEffect(mockShouldRunFocusEffects() ? effect : () => {}),
    };
});

type TestNavigationContainerProps = {initialState: reactNavigationNativeImport.InitialState};

type SearchTestRootParamList = {
    [NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR]: reactNavigationNativeImport.NavigatorScreenParams<SearchFullscreenNavigatorParamList>;
};

const RootStack = createRootStackNavigator<SearchTestRootParamList>();
const SearchStack = createPlatformStackNavigator<SearchFullscreenNavigatorParamList>();
const mockUseNetwork = jest.mocked(useNetwork);
const mockUseResponsiveLayout = jest.mocked(useResponsiveLayout);
const mockSearch = jest.mocked(search);

const FAILED_QUERY = 'type:chat category:abcd';
const failedQueryJSON = SearchQueryUtils.buildSearchQueryJSON(FAILED_QUERY);

const EXPENSE_QUERY = 'type:expense';
const expenseQueryJSON = SearchQueryUtils.buildSearchQueryJSON(EXPENSE_QUERY);

const SUBMITTER_ACCOUNT_ID = 1;

// A full page of results: pagination only starts once the loaded results fill one page.
function buildExpenseSnapshotData(firstIndex = 1): SearchResults['data'] {
    const data: Record<string, unknown> = {
        personalDetailsList: {[SUBMITTER_ACCOUNT_ID]: {accountID: SUBMITTER_ACCOUNT_ID, avatar: '', displayName: 'Submitter', login: 'submitter@expensify.com'}},
    };

    for (let index = firstIndex; index < firstIndex + CONST.SEARCH.RESULTS_PAGE_SIZE; index++) {
        const id = String(index);
        data[`report_${id}`] = {
            accountID: SUBMITTER_ACCOUNT_ID,
            chatReportID: '9999',
            currency: 'USD',
            ownerAccountID: SUBMITTER_ACCOUNT_ID,
            policyID: 'A1B2C3',
            reportID: id,
            reportName: 'Expense Report',
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: -5000,
            type: CONST.REPORT.TYPE.EXPENSE,
        };
        data[`transactions_${id}`] = {
            amount: -5000,
            category: '',
            comment: {comment: ''},
            created: '2024-12-21',
            currency: 'USD',
            merchant: 'Coffee',
            modifiedCreated: '',
            modifiedCurrency: '',
            modifiedMerchant: '',
            reportID: id,
            tag: '',
            transactionID: id,
        };
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- test-only: the rows only carry the fields the list reads, not the full Transaction/Report shapes
    return data as SearchResults['data'];
}

const expenseSnapshotData = buildExpenseSnapshotData();
const expenseSecondPageData = buildExpenseSnapshotData(CONST.SEARCH.RESULTS_PAGE_SIZE + 1);

function getExpenseSnapshot(isLoading: boolean) {
    return {
        data: expenseSnapshotData,
        search: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            offset: 0,
            hash: expenseQueryJSON?.hash,
            sortBy: expenseQueryJSON?.sortBy,
            sortOrder: expenseQueryJSON?.sortOrder,
            state: CONST.SEARCH.SNAPSHOT_STATE.LOADED,
            isLoading,
            hasMoreResults: true,
        },
    };
}

function TestSearchFullscreenNavigator() {
    return (
        <SearchStack.Navigator defaultCentralScreen={SCREENS.SEARCH.ROOT}>
            <SearchStack.Screen
                name={SCREENS.SEARCH.ROOT}
                component={SearchPage}
                initialParams={{q: SearchQueryUtils.buildSearchQueryString(failedQueryJSON)}}
                options={{animation: Animations.NONE}}
            />
        </SearchStack.Navigator>
    );
}

function TestNavigationContainer({initialState}: TestNavigationContainerProps) {
    return (
        <NavigationContainer
            ref={navigationRef}
            initialState={initialState}
        >
            <RootStack.Navigator>
                <RootStack.Screen
                    name={NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR}
                    component={TestSearchFullscreenNavigator}
                />
            </RootStack.Navigator>
        </NavigationContainer>
    );
}

function getSearchPage(query = SearchQueryUtils.buildSearchQueryString(failedQueryJSON), isInPreloadedTab = false, markPreloadedContentReady = () => {}) {
    return (
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, PlaybackContextProvider, FullScreenBlockingViewContextProvider]}>
            <PortalProvider>
                <SearchContextProvider>
                    <IsInPreloadedTabContext.Provider value={isInPreloadedTab}>
                        <PreloadedTabContentReadyContext.Provider value={markPreloadedContentReady}>
                            <TestNavigationContainer
                                initialState={{
                                    index: 0,
                                    routes: [
                                        {
                                            name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR,
                                            state: {
                                                index: 0,
                                                routes: [
                                                    {
                                                        name: SCREENS.SEARCH.ROOT,
                                                        params: {q: query},
                                                    },
                                                ],
                                            },
                                        },
                                    ],
                                }}
                            />
                        </PreloadedTabContentReadyContext.Provider>
                    </IsInPreloadedTabContext.Provider>
                </SearchContextProvider>
            </PortalProvider>
        </ComposeProviders>
    );
}

const renderPage = (query = SearchQueryUtils.buildSearchQueryString(failedQueryJSON), isInPreloadedTab = false, markPreloadedContentReady = () => {}) =>
    render(getSearchPage(query, isInPreloadedTab, markPreloadedContentReady));

const PINNED_EXPENSE_QUERY = `${EXPENSE_QUERY} ${CONST.SEARCH.SYNTAX_ROOT_KEYS.LEFT_PINNED_COLUMNS}:${CONST.SEARCH.TABLE_COLUMNS.MERCHANT}`;

/** Renders the wide Expenses table with cached results and the pinnable columns beta, then pins Merchant, which only swaps the route's query. */
async function renderPinnedExpenseTable() {
    mockUseResponsiveLayout.mockReturnValue(createMock<ReturnType<typeof useResponsiveLayout>>({shouldUseNarrowLayout: false, isSmallScreenWidth: false, isLargeScreenWidth: true}));
    mockSearchQueryParam.mockReturnValue(EXPENSE_QUERY);
    await act(async () => {
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.PINNABLE_TABLE_COLUMNS]);
        await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, getExpenseSnapshot(false));
    });
    const renderResult = renderPage(EXPENSE_QUERY);
    await act(async () => {
        jest.runAllTimers();
    });

    mockSearchQueryParam.mockReturnValue(PINNED_EXPENSE_QUERY);
    await act(async () => {
        navigationRef.dispatch({...CommonActions.setParams({q: PINNED_EXPENSE_QUERY}), source: navigationRef.getCurrentRoute()?.key});
    });
    renderResult.rerender(getSearchPage(PINNED_EXPENSE_QUERY));
    await act(async () => {
        jest.runAllTimers();
    });
    return renderResult;
}

/** Applies a refinement through the filters path, without letting its results arrive, so the page holds the previous ones. */
async function applyRefinementThatKeepsLoading(rerender: ReturnType<typeof render>['rerender'], refinement: string, baseQuery = PINNED_EXPENSE_QUERY) {
    const refinedQuery = SearchQueryUtils.buildSearchQueryString(SearchQueryUtils.buildSearchQueryJSON(`${baseQuery} ${refinement}`));
    mockRenderExpenseFlatSearchView.mockClear();
    markQueryAsRefinement(refinedQuery);
    mockSearchQueryParam.mockReturnValue(refinedQuery);
    await act(async () => {
        navigationRef.dispatch({...CommonActions.setParams({q: refinedQuery}), source: navigationRef.getCurrentRoute()?.key});
    });
    rerender(getSearchPage(refinedQuery));
    await act(async () => {
        jest.advanceTimersByTime(0);
    });
    return refinedQuery;
}

const CATEGORY_CHART_QUERY = `${EXPENSE_QUERY} group-by:${CONST.SEARCH.GROUP_BY.CATEGORY} view:${CONST.SEARCH.VIEW.BAR}`;

/** A loaded category chart's results for a query, with one category bar. */
function getCategoryChartSnapshot(query: string): SearchResults {
    const queryJSON = SearchQueryUtils.buildSearchQueryJSON(query);
    if (!queryJSON) {
        throw new Error(`Unparseable query: ${query}`);
    }
    return {
        data: {[`${CONST.SEARCH.GROUP_PREFIX}advertising` as const]: {category: 'Advertising', count: 2, total: -10000, currency: 'USD'}},
        search: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            offset: 0,
            hash: queryJSON.hash,
            sortBy: queryJSON.sortBy,
            sortOrder: queryJSON.sortOrder,
            state: CONST.SEARCH.SNAPSHOT_STATE.LOADED,
            isLoading: false,
            hasMoreResults: false,
            hasResults: true,
        },
    };
}

type TableHeaderProps = {
    onSortPress: (column: SearchSortBy, order: SortOrder) => void;
    shouldShowSorting: boolean;

    /** The column menu, which <Search> passes as the header's children */
    children?: React.ReactNode;
};

/** The props <Search> gives its table header, read off the element it hands the view, since the mocked list never renders the header. */
function getTableHeaderProps(viewProps: CommonSearchViewProps | undefined): TableHeaderProps | undefined {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- test-only: <Search> wraps its SearchTableHeader in a single View
    const header = viewProps?.SearchTableHeader as React.ReactElement<{children: React.ReactElement<TableHeaderProps>}> | undefined;
    return header?.props.children.props;
}

describe('SearchPageNarrow', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [
                ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                ONYXKEYS.COLLECTION.SNAPSHOT,
                ONYXKEYS.COLLECTION.REPORT_ACTIONS_DRAFTS,
                ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES,
                ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS,
            ],
        });
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
        // The refinement mark is module state, so one test's mark would leak into the next
        markQueryAsRefinement('');
    });

    beforeEach(() => {
        mockUseResponsiveLayout.mockReturnValue(createMock<ReturnType<typeof useResponsiveLayout>>({shouldUseNarrowLayout: true, isSmallScreenWidth: true}));
        mockUseNetwork.mockReturnValue({isOffline: false} as ReturnType<typeof useNetwork>);
        mockSearchQueryParam.mockReturnValue(FAILED_QUERY);
        mockCardSearchParams.mockReturnValue({});
        mockIsFocused.mockReturnValue(true);
        mockIsNavigationFocused.mockReturnValue(true);
        mockShouldRunFocusEffects.mockReturnValue(true);
        listProps.onEndReached = undefined;
        listProps.onViewableItemsChanged = undefined;
        listProps.onSelectRow = undefined;
        listProps.ListFooterComponent = undefined;
        mockRenderWriteActions.mockReset();
    });

    it('SearchPageNarrow renders correctly', async () => {
        renderPage();

        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        expect(screen.getByTestId('SearchPageNarrow')).toBeTruthy();

        const searchInput = screen.getByPlaceholderText('Search for something...', {includeHiddenElements: true});
        expect(searchInput).toBeTruthy();
    });

    it('retries an already failed search snapshot once on a fresh mount', async () => {
        // Given a snapshot left errored by a request that failed in an earlier session
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${failedQueryJSON?.hash}`, {
                errors: {error: 'Something went wrong'},
                search: {
                    type: CONST.SEARCH.DATA_TYPES.CHAT,
                    offset: 0,
                    hash: failedQueryJSON?.hash,
                    sortBy: failedQueryJSON?.sortBy,
                    sortOrder: failedQueryJSON?.sortOrder,
                    isLoading: false,
                    hasMoreResults: false,
                },
            });
        });

        // When the page mounts
        renderPage();

        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        // Then the query is requested again, because without that attempt the page renders its error view on every
        // mount with nothing in flight. The page and Search are the only two callers expected to ask for it, and
        // search() collapses their asks into one request, so every call must be that same first page and the count
        // must stay within those two. That upper bound is what fails here if the guard ever regresses into a loop.
        expect(mockSearch).toHaveBeenCalled();
        expect(mockSearch.mock.calls.length).toBeLessThanOrEqual(2);
        expect(mockSearch.mock.calls.every(([params]) => params?.queryJSON?.hash === failedQueryJSON?.hash && params?.offset === 0)).toBe(true);
    });

    // Reproduces the reload case: the errored snapshot survives but the in-memory response code does not,
    // so the persisted code is the only thing left that can tell the two failure kinds apart.
    const setFailedSnapshot = (responseJsonCode: number | undefined, errorTranslationKey?: SearchResults['search']['errorTranslationKey']) =>
        act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${failedQueryJSON?.hash}`, {
                errors: {error: 'Something went wrong'},
                search: {
                    type: CONST.SEARCH.DATA_TYPES.CHAT,
                    offset: 0,
                    hash: failedQueryJSON?.hash,
                    isLoading: false,
                    hasMoreResults: false,
                    state: CONST.SEARCH.SNAPSHOT_STATE.LOADED,
                    responseJsonCode,
                    errorTranslationKey,
                },
            });
        });

    it.each([
        [undefined, "That search isn't valid. Try adjusting your search criteria."],
        ['search.searchResults.tooManyKeywords', 'Your search has too many keywords. Use 50 or fewer keywords and try again.'],
    ] as const)('hides the retry button on a fresh mount when the persisted response marks the query invalid (%s)', async (errorTranslationKey, expectedMessage) => {
        await setFailedSnapshot(CONST.JSON_CODE.INVALID_SEARCH_QUERY, errorTranslationKey);

        renderPage();

        await act(async () => {
            jest.runAllTimers();
        });

        expect(screen.getByText(expectedMessage)).toBeTruthy();
        expect(screen.queryByText('Try again')).toBeNull();
    });

    it('drops a persisted retryable failure on a fresh mount instead of showing the error view', async () => {
        // Given a snapshot errored with a retryable response code
        await setFailedSnapshot(CONST.JSON_CODE.EXP_ERROR);

        // When the page mounts
        renderPage();

        await act(async () => {
            jest.runAllTimers();
        });

        // Then no error view is shown, because leaving the stored failure in place is what turned one failed
        // request into a dead end only the Try again button could escape
        expect(screen.queryByText('Try again')).toBeNull();
    });

    it('shows the error page with a retry button when the server rejected the query with a code other than invalid query', async () => {
        // Given the page already requested the query, so an error that lands afterwards is its own and is kept
        renderPage();

        await act(async () => {
            jest.runAllTimers();
        });

        // When the server answers with a failure code that is not INVALID_SEARCH_QUERY
        await setFailedSnapshot(CONST.JSON_CODE.EXP_ERROR);

        // Then the request really failed, so the error copy shows rather than the stale-results copy
        expect(screen.getByText('Oops... Something went wrong')).toBeTruthy();
        expect(screen.getByText('Try again')).toBeTruthy();
        expect(screen.queryByText('Refresh needed')).toBeNull();
    });

    it('sends the retry with the same recent search flag as the page-level request', async () => {
        // Given a search that failed after the page requested it
        renderPage();

        await act(async () => {
            jest.runAllTimers();
        });
        await setFailedSnapshot(CONST.JSON_CODE.EXP_ERROR);
        mockSearch.mockClear();

        // When the user presses Try again
        fireEvent.press(screen.getByText('Try again'));

        // Then the flag matches the page-level request, so search() dedupes it instead of re-sending the query
        expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({shouldSaveRecentSearch: true}));
    });

    it('holds the loading frame instead of an error copy until the failure has a response code', async () => {
        // Given the page already requested the query
        renderPage();

        await act(async () => {
            jest.runAllTimers();
        });

        // When failureData lands with the errors but search() has not stored the response code yet
        await setFailedSnapshot(undefined);

        // Then neither error copy renders, because the copy depends on a classification that is one write away and
        // rendering a guess flashed "Refresh needed" over the real error page (#101615)
        expect(screen.queryByText('Refresh needed')).toBeNull();
        expect(screen.queryByText('Oops... Something went wrong')).toBeNull();

        // When the response code lands
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${failedQueryJSON?.hash}`, {search: {responseJsonCode: CONST.JSON_CODE.EXP_ERROR}});
        });

        // Then the view goes straight to the copy for that code
        expect(screen.getByText('Oops... Something went wrong')).toBeTruthy();
        expect(screen.getByText('Try again')).toBeTruthy();
        expect(screen.queryByText('Refresh needed')).toBeNull();
    });

    it('shows the refresh copy when the request failed without a server response code', async () => {
        renderPage();

        await act(async () => {
            jest.runAllTimers();
        });

        // When the request failed before the server could answer, which search() records as NO_RESPONSE
        await setFailedSnapshot(CONST.JSON_CODE.NO_RESPONSE);

        // Then the results are only out of date, so the refresh copy shows
        expect(screen.getByText('Refresh needed')).toBeTruthy();
        expect(screen.getByText('Refresh')).toBeTruthy();
        expect(screen.queryByText('Oops... Something went wrong')).toBeNull();
    });

    it('requests a query again when its tab is shown after an earlier visit left it failed', async () => {
        // Given the page requested the query and that request failed before the server could answer
        const {rerender} = renderPage();
        // A narrow tab switch only sets the route's params, and the search context reads the query from the root state
        const switchToQuery = async (query: string) => {
            mockSearchQueryParam.mockReturnValue(query);
            await act(async () => {
                navigationRef.dispatch({...CommonActions.setParams({q: query}), source: navigationRef.getCurrentRoute()?.key});
            });
            rerender(getSearchPage(query));
            await act(async () => {
                jest.runAllTimers();
            });
        };

        await act(async () => {
            jest.runAllTimers();
        });
        await setFailedSnapshot(CONST.JSON_CODE.NO_RESPONSE);
        expect(screen.getByText('Refresh needed')).toBeTruthy();

        // When the user switches to another tab and back, which keeps the page mounted and only remounts Search
        await switchToQuery(EXPENSE_QUERY);
        mockSearch.mockClear();
        await switchToQuery(FAILED_QUERY);

        // Then the failed query is requested again instead of staying on the refresh view until tapped
        expect(mockSearch.mock.calls.some(([params]) => params?.queryJSON?.hash === failedQueryJSON?.hash)).toBe(true);
    });

    it('sends no search between a submit and showing the results it lands on, after the user browsed many other searches', async () => {
        // Given cached Expenses results a submit lands on, then more other searches than the cache keeps
        let now = 0;
        const dateNowSpy = jest.spyOn(Date, 'now').mockImplementation(() => ++now);
        try {
            const destinationQuery = SearchQueryUtils.buildCannedSearchQuery({type: CONST.SEARCH.DATA_TYPES.EXPENSE});
            const destinationHash = SearchQueryUtils.buildSearchQueryJSON(destinationQuery)?.hash ?? CONST.DEFAULT_NUMBER_ID;
            await act(async () => {
                const snapshot = getExpenseSnapshot(false);
                await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${destinationHash}`, {...snapshot, search: {...snapshot.search, hash: destinationHash}});
                await trackSearchSnapshotAccess([destinationHash]);

                // A transaction the cached results include, for the pending write below to touch
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, createMock<Transaction>({transactionID: '1', amount: -5000, reportID: '1'}));
                const otherHashes = Array.from({length: CONST.SEARCH.MAX_CACHED_SNAPSHOTS + 5}, (_, index) => 7000 + index);
                await Promise.all(otherHashes.map((hash) => Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`, {search: {hash}})));
                await trackSearchSnapshotAccess(otherHashes);
            });

            // When a submit holds its write and Search opens on those results while an earlier write arrives
            markPendingSearchWrite();
            mockSearchQueryParam.mockReturnValue(destinationQuery);
            renderPage(destinationQuery);
            await act(async () => {
                await Onyx.merge(ONYXKEYS.RAM_ONLY_SEARCH_TRANSACTION_WRITES, {writeID: 1, oldestWriteID: 1, transactionIDs: Object.fromEntries([['1', 1]]), reportIDs: {}});
                jest.advanceTimersByTime(0);
            });

            // Then no Search request goes out while the submit is still held, so its results come from the cache
            expect(isSearchWriteHeld()).toBe(true);
            expect(mockSearch).not.toHaveBeenCalled();
        } finally {
            resetPendingSearchWrite();
            dateNowSpy.mockRestore();
        }
    });

    it('does not send the search again when only the column pins change', async () => {
        // Given a cached expense search on screen, after its mount requests went out
        mockSearchQueryParam.mockReturnValue(EXPENSE_QUERY);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, getExpenseSnapshot(false));
        });
        const {rerender} = renderPage(EXPENSE_QUERY);
        await act(async () => {
            jest.runAllTimers();
        });
        mockSearch.mockClear();

        // When a column is pinned, which swaps the route's query for one that differs by its pins alone
        const pinnedQuery = `${EXPENSE_QUERY} ${CONST.SEARCH.SYNTAX_ROOT_KEYS.LEFT_PINNED_COLUMNS}:${CONST.SEARCH.TABLE_COLUMNS.MERCHANT}`;
        mockSearchQueryParam.mockReturnValue(pinnedQuery);
        await act(async () => {
            navigationRef.dispatch({...CommonActions.setParams({q: pinnedQuery}), source: navigationRef.getCurrentRoute()?.key});
        });
        rerender(getSearchPage(pinnedQuery));
        await act(async () => {
            jest.runAllTimers();
        });

        // Then no search goes out, because pins only reorder the columns already loaded
        expect(mockSearch).not.toHaveBeenCalled();
    });

    it('restarts wide expense pagination when sorting a table with multiple loaded pages', async () => {
        // Given a wide table with a loaded second page
        const {rerender} = await renderPinnedExpenseTable();
        await act(async () => {
            listProps.onEndReached?.();
        });
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, {
                data: expenseSecondPageData,
                search: {offset: CONST.SEARCH.RESULTS_PAGE_SIZE},
            });
            jest.runAllTimers();
        });
        const scrollToOffset = jest.fn();
        if (!listProps.ref) {
            throw new Error('Expected the mounted expense list and its scroll ref');
        }
        listProps.ref.current = createMock<NonNullable<BaseSearchListProps['ref']['current']>>({scrollToOffset, getAbsoluteLastScrollOffset: () => 500});

        // When the user changes the sort and scrolls to the end of the previous results before the response
        await act(async () => {
            getTableHeaderProps(mockRenderExpenseFlatSearchView.mock.lastCall?.[0])?.onSortPress(CONST.SEARCH.TABLE_COLUMNS.MERCHANT, CONST.SEARCH.SORT_ORDER.ASC);
        });
        const sortedQuery = mockNavigationSetParams.mock.lastCall?.[0].q ?? '';
        const sortedQueryJSON = SearchQueryUtils.buildSearchQueryJSON(sortedQuery);
        expect(sortedQueryJSON?.hash).not.toBe(expenseQueryJSON?.hash);
        mockSearch.mockClear();
        mockSearchQueryParam.mockReturnValue(sortedQuery);
        await act(async () => {
            navigationRef.dispatch({...CommonActions.setParams({q: sortedQuery}), source: navigationRef.getCurrentRoute()?.key});
        });
        rerender(getSearchPage(sortedQuery));
        await act(async () => {
            jest.runAllTimers();
        });
        await act(async () => {
            listProps.onEndReached?.();
        });

        // Then only page one of the new sort is requested while the old rows are still displayed
        const sortedCalls = () => mockSearch.mock.calls.filter(([params]) => params?.queryJSON?.hash === sortedQueryJSON?.hash);
        expect(sortedCalls().length).toBeGreaterThan(0);
        expect(sortedCalls().every(([params]) => params?.offset === 0)).toBe(true);

        scrollToOffset.mockClear();

        // When page one of the new sort arrives, scrolling can request its next page
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${sortedQueryJSON?.hash}`, {
                ...getExpenseSnapshot(false),
                search: {
                    ...getExpenseSnapshot(false).search,
                    hash: sortedQueryJSON?.hash,
                    sortBy: sortedQueryJSON?.sortBy,
                    sortOrder: sortedQueryJSON?.sortOrder,
                },
            });
            jest.runAllTimers();
        });
        expect(scrollToOffset).toHaveBeenCalledWith({offset: 0, animated: false});
        expect(sortedCalls().every(([params]) => params?.offset === 0)).toBe(true);
        await act(async () => {
            listProps.onEndReached?.();
        });

        // Then the next request uses the new query and its page-one cursor
        expect(sortedCalls().some(([params]) => params?.offset === CONST.SEARCH.RESULTS_PAGE_SIZE)).toBe(true);
    });

    it.each(['revisit', 'reconnect'] as const)('refreshes the reused wide expense table on %s after sorting', async (refresh) => {
        // Given a mounted table that visits two previously uncached tax-rate sorts
        const {rerender} = await renderPinnedExpenseTable();
        const sortByTax = async (order: SortOrder, loadResults = false) => {
            await act(async () => {
                getTableHeaderProps(mockRenderExpenseFlatSearchView.mock.lastCall?.[0])?.onSortPress(CONST.SEARCH.TABLE_COLUMNS.TAX_RATE, order);
            });
            const query = mockNavigationSetParams.mock.lastCall?.[0].q ?? '';
            const queryJSON = SearchQueryUtils.buildSearchQueryJSON(query);
            if (!queryJSON) {
                throw new Error('Expected a tax-rate sort query');
            }
            mockSearchQueryParam.mockReturnValue(query);
            await act(async () => {
                navigationRef.dispatch({...CommonActions.setParams({q: query}), source: navigationRef.getCurrentRoute()?.key});
            });
            rerender(getSearchPage(query));
            await act(async () => {
                jest.runAllTimers();
            });
            if (loadResults) {
                const snapshot = getExpenseSnapshot(false);
                await act(async () => {
                    await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}`, {
                        ...snapshot,
                        search: {...snapshot.search, hash: queryJSON.hash, sortBy: queryJSON.sortBy, sortOrder: queryJSON.sortOrder},
                    });
                    jest.runAllTimers();
                });
            }
            return {query, queryJSON};
        };
        await sortByTax(CONST.SEARCH.SORT_ORDER.DESC, true);
        const {query, queryJSON} = await sortByTax(CONST.SEARCH.SORT_ORDER.ASC, true);

        // When the user returns to the cached sort or reconnects while viewing it
        if (refresh === 'revisit') {
            await sortByTax(CONST.SEARCH.SORT_ORDER.DESC);
            mockSearch.mockClear();
            await sortByTax(CONST.SEARCH.SORT_ORDER.ASC);
        } else {
            mockUseNetwork.mockReturnValue({isOffline: true});
            rerender(getSearchPage(query));
            mockSearch.mockClear();
            mockUseNetwork.mockReturnValue({isOffline: false});
            rerender(getSearchPage(query));
            await act(async () => {
                jest.runAllTimers();
            });
        }

        // Then a stale page-mount claim cannot swallow the first-page refresh
        expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({queryJSON: expect.objectContaining({hash: queryJSON.hash}), offset: 0}));
    });

    it('keeps the open expense carousel available and transfers it to the sorted results', async () => {
        const topmostRoute = jest.spyOn(isSearchTopmostFullScreenRoute, 'default').mockReturnValue(true);
        try {
            // Given a wide expense table with its carousel active while an expense detail pane is open
            await act(async () => clearActiveTransactionIDs());
            const {rerender} = await renderPinnedExpenseTable();
            const original = getActiveTransactionIDs();
            expect(original.ids).toHaveLength(CONST.SEARCH.RESULTS_PAGE_SIZE);
            mockIsFocused.mockReturnValue(false);
            rerender(getSearchPage(PINNED_EXPENSE_QUERY));

            // When the sort changes and the currently displayed results still belong to the old query
            await act(async () => {
                getTableHeaderProps(mockRenderExpenseFlatSearchView.mock.lastCall?.[0])?.onSortPress(CONST.SEARCH.TABLE_COLUMNS.TAX_RATE, CONST.SEARCH.SORT_ORDER.ASC);
            });
            const query = mockNavigationSetParams.mock.lastCall?.[0].q ?? '';
            const queryJSON = SearchQueryUtils.buildSearchQueryJSON(query);
            if (!queryJSON) {
                throw new Error('Expected a sorted expense query');
            }
            mockSearchQueryParam.mockReturnValue(query);
            await act(async () => {
                navigationRef.dispatch({...CommonActions.setParams({q: query}), source: navigationRef.getCurrentRoute()?.key});
            });
            rerender(getSearchPage(query));
            await act(async () => {
                jest.runAllTimers();
            });

            // Then the previous expense's carousel remains available until the new page arrives
            expect(getActiveTransactionIDs().ids).toEqual(original.ids);

            const snapshot = getExpenseSnapshot(false);
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}`, {
                    ...snapshot,
                    data: buildExpenseSnapshotData(26),
                    search: {...snapshot.search, hash: queryJSON.hash, sortBy: queryJSON.sortBy, sortOrder: queryJSON.sortOrder},
                });
                jest.runAllTimers();
            });

            // Then the new query owns the carousel and its IDs match the sorted table
            const sortedIDs = mockRenderExpenseFlatSearchView.mock.lastCall?.[0].data.map((row) => row.keyForList);
            expect(getActiveTransactionIDs()).toEqual(expect.objectContaining({ids: sortedIDs, source: CAROUSEL_SOURCE.search(queryJSON.hash), snapshotHash: queryJSON.hash}));
            expect(sortedIDs).not.toEqual(original.ids);
        } finally {
            topmostRoute.mockRestore();
            await act(async () => clearActiveTransactionIDs());
        }
    });

    it('keeps a pinned column pinned while a filter refinement loads', async () => {
        // Given the wide Expenses table with Merchant pinned
        const {rerender} = await renderPinnedExpenseTable();

        // Then Merchant leads the table, because the pin reorders the loaded columns without a new search
        expect(mockRenderExpenseFlatSearchView.mock.lastCall?.[0].columns.at(0)).toBe(CONST.SEARCH.TABLE_COLUMNS.MERCHANT);

        // When a Status filter is applied through the filters UI, whose results have not arrived yet
        await applyRefinementThatKeepsLoading(rerender, `status:${CONST.SEARCH.STATUS.EXPENSE.DRAFTS}`);

        // Then the unfiltered results stay with Merchant pinned, since the pins come from the current search
        const heldRender = mockRenderExpenseFlatSearchView.mock.lastCall?.[0];
        expect(heldRender?.queryJSON.hash).toBe(expenseQueryJSON?.hash);
        expect(heldRender?.columns.at(0)).toBe(CONST.SEARCH.TABLE_COLUMNS.MERCHANT);
    });

    it('keeps a filter whose results are still loading when the table is sorted', async () => {
        // Given the pinned Expenses table still shows the unfiltered results while a Draft filter loads
        const {rerender} = await renderPinnedExpenseTable();
        await applyRefinementThatKeepsLoading(rerender, `status:${CONST.SEARCH.STATUS.EXPENSE.DRAFTS}`);

        // When the table is sorted by Merchant before the filtered results arrive
        await act(async () => {
            getTableHeaderProps(mockRenderExpenseFlatSearchView.mock.lastCall?.[0])?.onSortPress(CONST.SEARCH.TABLE_COLUMNS.MERCHANT, CONST.SEARCH.SORT_ORDER.ASC);
        });

        // Then the sorted search keeps the Draft filter and the pin, so sorting doesn't undo the filter
        const sortedQueryJSON = SearchQueryUtils.buildSearchQueryJSON(mockNavigationSetParams.mock.lastCall?.[0].q ?? '');
        expect(sortedQueryJSON?.sortBy).toBe(CONST.SEARCH.TABLE_COLUMNS.MERCHANT);
        expect(SearchQueryUtils.getFilterFromQuery(sortedQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS).value).toEqual([CONST.SEARCH.STATUS.EXPENSE.DRAFTS]);
        expect([sortedQueryJSON?.leftPinnedColumns ?? []].flat()).toEqual([CONST.SEARCH.TABLE_COLUMNS.MERCHANT]);
    });

    it('offers no column actions on the table on screen while a refinement that regroups it loads', async () => {
        // Given the wide Expenses table with Merchant pinned, whose header offers the column menu and sorting
        const {rerender} = await renderPinnedExpenseTable();
        const loadedHeaderProps = getTableHeaderProps(mockRenderExpenseFlatSearchView.mock.lastCall?.[0]);
        expect(loadedHeaderProps?.shouldShowSorting).toBe(true);
        expect(loadedHeaderProps?.children).toBeTruthy();

        // When it is grouped by category, whose results have not arrived yet
        await applyRefinementThatKeepsLoading(rerender, `group-by:${CONST.SEARCH.GROUP_BY.CATEGORY}`);

        // Then the expense table on screen offers no sorting or menu, since they don't fit the grouped search
        const heldHeaderProps = getTableHeaderProps(mockRenderExpenseFlatSearchView.mock.lastCall?.[0]);
        expect(heldHeaderProps?.shouldShowSorting).toBe(false);
        expect(heldHeaderProps?.children).toBeFalsy();
    });

    it('does not drill into a chart that still shows the results from before a refinement', async () => {
        // Given the wide category bar chart with its results loaded
        mockUseResponsiveLayout.mockReturnValue(createMock<ReturnType<typeof useResponsiveLayout>>({shouldUseNarrowLayout: false, isSmallScreenWidth: false, isLargeScreenWidth: true}));
        mockSearchQueryParam.mockReturnValue(CATEGORY_CHART_QUERY);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${SearchQueryUtils.buildSearchQueryJSON(CATEGORY_CHART_QUERY)?.hash}`, getCategoryChartSnapshot(CATEGORY_CHART_QUERY));
        });
        const {rerender} = renderPage(CATEGORY_CHART_QUERY);
        await act(async () => {
            jest.runAllTimers();
        });
        expect(jest.mocked(SearchChartView).mock.lastCall?.[0].shouldDrillDownOnPress).toBe(true);

        // When a Draft filter is applied, whose results have not arrived yet
        const refinedQuery = await applyRefinementThatKeepsLoading(rerender, `status:${CONST.SEARCH.STATUS.EXPENSE.DRAFTS}`, CATEGORY_CHART_QUERY);

        // Then the unfiltered bars can't be pressed, since they could open a list the Draft filter leaves empty
        expect(jest.mocked(SearchChartView).mock.lastCall?.[0].queryJSON?.hash).toBe(SearchQueryUtils.buildSearchQueryJSON(CATEGORY_CHART_QUERY)?.hash);
        expect(jest.mocked(SearchChartView).mock.lastCall?.[0].shouldDrillDownOnPress).toBe(false);

        // When the filtered results arrive
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${SearchQueryUtils.buildSearchQueryJSON(refinedQuery)?.hash}`, getCategoryChartSnapshot(refinedQuery));
            jest.runAllTimers();
        });

        // Then the chart can be drilled into again, since it shows the search the user is on
        expect(jest.mocked(SearchChartView).mock.lastCall?.[0].queryJSON?.hash).toBe(SearchQueryUtils.buildSearchQueryJSON(refinedQuery)?.hash);
        expect(jest.mocked(SearchChartView).mock.lastCall?.[0].shouldDrillDownOnPress).toBe(true);
    });

    it('does not request a query again when the persisted response marks it invalid', async () => {
        // Given a snapshot the server rejected as a malformed query, which no retry can fix
        await setFailedSnapshot(CONST.JSON_CODE.INVALID_SEARCH_QUERY);
        mockSearch.mockClear();

        // When the page mounts on that query
        renderPage();
        await act(async () => {
            jest.runAllTimers();
        });

        // Then the query is not sent again, so the error view stays put instead of flashing a request that cannot succeed
        expect(mockSearch.mock.calls.some(([params]) => params?.queryJSON?.hash === failedQueryJSON?.hash)).toBe(false);
    });

    it('shows the offline page instead of the empty state for a query rejected as invalid while it was online', async () => {
        // Given the query was rejected as invalid while online, so its snapshot holds the error but no results
        await setFailedSnapshot(CONST.JSON_CODE.INVALID_SEARCH_QUERY);

        // When the same query is opened while offline, where the error is hidden because it can't be checked again
        mockUseNetwork.mockReturnValue({isOffline: true});
        renderPage();
        await act(async () => {
            jest.runAllTimers();
        });

        // Then the offline page shows, because the empty state would tell the user the search matched nothing
        expect(screen.getByText('This feature requires an active internet connection.')).toBeTruthy();
        expect(screen.queryByText('Nothing to show')).toBeNull();
    });

    describe('the first load of a Bills list', () => {
        const BILL_QUERY = 'type:bill';
        const billQueryJSON = SearchQueryUtils.buildSearchQueryJSON(BILL_QUERY);
        const billSnapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${billQueryJSON?.hash}` as const;
        const newBill = createMock<Report>({
            reportID: '9001',
            type: CONST.REPORT.TYPE.BILL,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });
        const personalDetails = {[SUBMITTER_ACCOUNT_ID]: {accountID: SUBMITTER_ACCOUNT_ID, login: 'vendor@expensify.com'}};

        /** What the server stores for a user without bills. Only a response sets the sort fields. */
        const getEmptyResponse = (state: SearchResults['search']['state']) => ({
            search: {
                type: CONST.SEARCH.DATA_TYPES.BILL,
                hash: billQueryJSON?.hash,
                sortBy: billQueryJSON?.sortBy,
                sortOrder: billQueryJSON?.sortOrder,
                offset: 0,
                isLoading: false,
                hasMoreResults: false,
                hasResults: false,
                state,
            },
            data: {[ONYXKEYS.PERSONAL_DETAILS_LIST]: {}},
        });

        const openBillsList = async (updates: Parameters<typeof Onyx.update>[0], query = BILL_QUERY) => {
            mockSearchQueryParam.mockReturnValue(query);
            await act(async () => {
                await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.NEW_DOT_BILL_PAY]);
                await Onyx.update(updates);
            });
            const renderedPage = renderPage(query);
            await act(async () => {
                jest.runAllTimers();
            });
            return renderedPage;
        };

        it('shows a new bill before the first response', async () => {
            // Given a bill that was created offline before the list ever loaded
            const {optimisticData} = getBillSearchOnyxUpdate({bill: newBill, personalDetails});
            mockUseNetwork.mockReturnValue({isOffline: true});

            // When the list is opened
            await openBillsList(optimisticData);

            // Then it shows the bill, so the user knows that it was queued and doesn't submit it again
            expect(renderedRowKeys()).toEqual([newBill.reportID]);
        });

        it('keeps loading when its only new bill was refused before the first response', async () => {
            // Given a list that never loaded and lost its only new bill, because the server refused it
            const {optimisticData, failureData} = getBillSearchOnyxUpdate({bill: newBill, personalDetails});

            // When the list is opened
            const renderedPage = await openBillsList([...optimisticData, ...failureData]);

            // Then it keeps loading, because the empty state would tell the user that they have no other bills
            expect(renderedPage.UNSAFE_getByType(SearchLoadingSkeleton)).toBeTruthy();
            expect(renderedPage.UNSAFE_queryByType(EmptySearchView)).toBeNull();
        });

        it('shows the offline page when its only new bill was refused before the first response', async () => {
            // Given a list that never loaded and lost its only new bill, because the server refused it
            const {optimisticData, failureData} = getBillSearchOnyxUpdate({bill: newBill, personalDetails});

            // When the list is opened while offline, where it can't be requested
            mockUseNetwork.mockReturnValue({isOffline: true});
            const renderedPage = await openBillsList([...optimisticData, ...failureData]);

            // Then the offline page shows, because the empty state would tell the user that they have no other bills
            expect(screen.getByText('This feature requires an active internet connection.')).toBeTruthy();
            expect(renderedPage.UNSAFE_queryByType(EmptySearchView)).toBeNull();
        });

        it('keeps the previous rows on screen when the user sorts into it after its only new bill was refused', async () => {
            // Given a bill list sorted by total that has loaded, while the list sorted by date never loaded and lost its only new bill
            const {optimisticData, failureData} = getBillSearchOnyxUpdate({bill: newBill, personalDetails});
            const totalQuery = `${BILL_QUERY} sort-by:${CONST.SEARCH.TABLE_COLUMNS.TOTAL}`;
            const totalQueryJSON = SearchQueryUtils.buildSearchQueryJSON(totalQuery);
            const emptyResponse = getEmptyResponse(CONST.SEARCH.SNAPSHOT_STATE.LOADED);
            const loadedList = {
                search: {...emptyResponse.search, hash: totalQueryJSON?.hash, sortBy: totalQueryJSON?.sortBy, sortOrder: totalQueryJSON?.sortOrder, hasResults: true},
                data: {...emptyResponse.data, [`${ONYXKEYS.COLLECTION.REPORT}9002`]: {...newBill, reportID: '9002'}},
            };
            mockUseResponsiveLayout.mockReturnValue(createMock<ReturnType<typeof useResponsiveLayout>>({shouldUseNarrowLayout: false, isSmallScreenWidth: false, isLargeScreenWidth: true}));
            const renderedPage = await openBillsList(
                [...optimisticData, ...failureData, {onyxMethod: Onyx.METHOD.SET, key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${totalQueryJSON?.hash}`, value: loadedList}],
                totalQuery,
            );
            expect(renderedRowKeys()).toEqual(['9002']);

            // When the user sorts by date
            await act(async () => {
                getTableHeaderProps(mockRenderExpenseReportSearchView.mock.lastCall?.[0])?.onSortPress(CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.SORT_ORDER.DESC);
            });
            const dateQuery = mockNavigationSetParams.mock.lastCall?.[0].q ?? '';
            expect(SearchQueryUtils.buildSearchQueryJSON(dateQuery)?.hash).toBe(billQueryJSON?.hash);
            mockSearchQueryParam.mockReturnValue(dateQuery);
            await act(async () => {
                navigationRef.dispatch({...CommonActions.setParams({q: dateQuery}), source: navigationRef.getCurrentRoute()?.key});
            });
            renderedPage.rerender(getSearchPage(dateQuery));
            await act(async () => {
                jest.runAllTimers();
            });

            // Then the rows stay until the server answers, because the empty state would tell the user that they have no bills
            expect(renderedPage.UNSAFE_queryByType(EmptySearchView)).toBeNull();
            expect(renderedRowKeys()).toEqual(['9002']);
        });

        it('is requested only once after its only new bill was refused', async () => {
            // Given a list that lost its only new bill and that the page has requested
            const {optimisticData, failureData} = getBillSearchOnyxUpdate({bill: newBill, personalDetails});
            await openBillsList([...optimisticData, ...failureData]);
            const getRequestCount = () => mockSearch.mock.calls.filter(([params]) => params?.queryJSON?.hash === billQueryJSON?.hash).length;
            expect(getRequestCount()).toBe(1);

            // When the server answers and the list takes the place of the loading skeleton
            await act(async () => {
                await Onyx.set(billSnapshotKey, getEmptyResponse(CONST.SEARCH.SNAPSHOT_STATE.LOADED));
            });
            await act(async () => {
                jest.runAllTimers();
            });

            // Then the list doesn't send the same request again
            expect(screen.UNSAFE_getByType(EmptySearchView)).toBeTruthy();
            expect(getRequestCount()).toBe(1);
        });

        it('shows the empty state when its first request finished without a list', async () => {
            // Given a list that lost its only new bill, and whose first request finished without sending a list back
            const {optimisticData, failureData} = getBillSearchOnyxUpdate({bill: newBill, personalDetails});
            const requestEnd = {onyxMethod: Onyx.METHOD.MERGE, key: billSnapshotKey, value: {search: {state: CONST.SEARCH.SNAPSHOT_STATE.LOADED}}};

            // When the list is opened
            const renderedPage = await openBillsList([...optimisticData, ...failureData, requestEnd]);

            // Then the empty state shows, because no other response would end the loading state
            expect(renderedPage.UNSAFE_getByType(EmptySearchView)).toBeTruthy();
            expect(renderedPage.UNSAFE_queryByType(SearchLoadingSkeleton)).toBeNull();
        });

        it('keeps the empty state while a list that loaded empty is refreshed', async () => {
            // Given a list that the server already answered without any bill
            const refreshedList = getEmptyResponse(CONST.SEARCH.SNAPSHOT_STATE.LOADING);

            // When the list is opened while a new request for it runs
            const renderedPage = await openBillsList([{onyxMethod: Onyx.METHOD.SET, key: billSnapshotKey, value: refreshedList}]);

            // Then the empty state stays, so that a refresh doesn't make an empty list flicker
            expect(renderedPage.UNSAFE_getByType(EmptySearchView)).toBeTruthy();
            expect(renderedPage.UNSAFE_queryByType(SearchLoadingSkeleton)).toBeNull();
        });
    });

    it('renders the empty state when a response without data reached the terminal loaded state', async () => {
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${failedQueryJSON?.hash}`, {
                search: {
                    type: CONST.SEARCH.DATA_TYPES.CHAT,
                    offset: 0,
                    hash: failedQueryJSON?.hash,
                    isLoading: false,
                    hasMoreResults: false,
                    hasResults: false,
                    state: CONST.SEARCH.SNAPSHOT_STATE.LOADED,
                },
            });
        });

        const renderedPage = renderPage();

        await act(async () => {
            jest.runAllTimers();
        });

        expect(renderedPage.UNSAFE_queryByType(SearchLoadingSkeleton)).toBeNull();
        expect(renderedPage.UNSAFE_getByType(EmptySearchView)).toBeTruthy();
    });

    it('renders the loading skeleton while the snapshot request state is loading', async () => {
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${failedQueryJSON?.hash}`, {
                search: {
                    type: CONST.SEARCH.DATA_TYPES.CHAT,
                    offset: 0,
                    hash: failedQueryJSON?.hash,
                    isLoading: true,
                    hasMoreResults: false,
                    hasResults: false,
                    state: CONST.SEARCH.SNAPSHOT_STATE.LOADING,
                },
            });
        });

        const renderedPage = renderPage();

        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        expect(renderedPage.UNSAFE_getByType(SearchLoadingSkeleton)).toBeTruthy();
    });

    it.each([true, false])('keeps the header visible while the default card feed loads (narrow: %s)', async (shouldUseNarrowLayout) => {
        // Given Card statements opens before the card feeds are available
        const query = getSuggestedSearches(1, undefined, false)[CONST.SEARCH.SEARCH_KEYS.STATEMENTS].searchQuery;
        mockUseResponsiveLayout.mockReturnValue(createMock<ReturnType<typeof useResponsiveLayout>>({shouldUseNarrowLayout, isSmallScreenWidth: shouldUseNarrowLayout}));
        mockSearchQueryParam.mockReturnValue(query);
        mockCardSearchParams.mockReturnValue({resolveCardFeed: 'true', searchKey: CONST.SEARCH.SEARCH_KEYS.STATEMENTS});
        mockShouldRunFocusEffects.mockReturnValue(false);
        await act(() => Onyx.set(ONYXKEYS.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA, null));

        // When the page renders before it has selected a feed
        const renderedPage = renderPage(query);

        // Then the header and list skeleton are visible without requesting the unfiltered search
        expect(renderedPage.UNSAFE_getByType(shouldUseNarrowLayout ? SearchPageHeaderNarrow : SearchPageHeaderWide)).toBeTruthy();
        expect(renderedPage.UNSAFE_getByType(SearchLoadingSkeleton)).toBeTruthy();
        expect(mockSearch).not.toHaveBeenCalled();

        // When the user refines the pending search with a keyword
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        const input = screen.getByPlaceholderText('Search for something...');
        fireEvent.changeText(input, 'lunch');
        fireEvent(input, 'submitEditing');
        await waitFor(() => expect(navigate).toHaveBeenCalled());

        // Then the new route keeps waiting for the default feed
        const route = navigate.mock.lastCall?.[0];
        navigate.mockRestore();
        expect(route).toContain('resolveCardFeed=true');
        expect(route).toContain('lunch');
    });

    it('renders the loading skeleton once a page mounted in the background is shown without results', async () => {
        // Given a snapshot whose first response has not arrived yet
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${failedQueryJSON?.hash}`, {
                search: {
                    type: CONST.SEARCH.DATA_TYPES.CHAT,
                    offset: 0,
                    hash: failedQueryJSON?.hash,
                    isLoading: true,
                    hasMoreResults: false,
                    hasResults: false,
                    state: CONST.SEARCH.SNAPSHOT_STATE.LOADING,
                },
            });
        });

        // When the page mounts unfocused, as native tab bars mount Spend at startup, and is then shown
        mockIsNavigationFocused.mockReturnValue(false);
        const renderedPage = renderPage();

        await act(async () => {
            jest.runAllTimers();
        });

        // Then the page keeps its loading skeleton instead of mounting Search with no results to show
        expect(renderedPage.UNSAFE_getByType(SearchLoadingSkeleton)).toBeTruthy();
    });

    it.each([
        ['builds the list while hidden when the idle preload marked its tab', true, true, true],
        ['keeps the placeholder list while hidden when its tab was not preloaded', false, true, false],
        ['keeps the still placeholder while hidden when a preloaded tab has no cached results', true, false, false],
    ])('%s', async (_description, isInPreloadedTab, hasCachedResults, shouldMountList) => {
        // Given a page mounted unfocused, as the native tab bar mounts Spend at startup, with or without cached Spend results
        mockSearchQueryParam.mockReturnValue(EXPENSE_QUERY);
        mockIsFocused.mockReturnValue(false);
        mockIsNavigationFocused.mockReturnValue(false);
        mockShouldRunFocusEffects.mockReturnValue(false);
        if (hasCachedResults) {
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, getExpenseSnapshot(false));
            });
        }

        // When the page renders while its tab stays hidden
        const renderedPage = renderPage(EXPENSE_QUERY, isInPreloadedTab);
        const renderedPageHasLoadingSkeleton = () => renderedPage.UNSAFE_queryAllByType(SearchLoadingSkeleton).length > 0;
        await act(async () => {
            jest.runAllTimers();
        });

        // Then only a preloaded tab with cached rows mounts the full list, so its first tap reveals rows instead of building them
        expect(!!listProps.onEndReached).toBe(shouldMountList);

        // And a hidden page never swaps its still placeholder for the animated loading skeleton
        expect(renderedPageHasLoadingSkeleton()).toBe(false);

        // And the hidden page sends no request, as the preloaded tab requests fresh results when it is first opened
        expect(mockSearch).not.toHaveBeenCalled();
    });

    it.each([
        ['an expense query', EXPENSE_QUERY, false],
        // The search contexts drop the group-by from a trip query when trip rooms are on, so it never equals the route's query
        ['a trip query with a group-by', 'type:trip groupBy:from', true],
    ])('counts the still placeholder as the first content of a preloaded tab with no cached results for %s', async (_description, query, isTravelApprovalEnabled) => {
        // Given a page mounted unfocused in a tab the idle preload marked, with no cached Spend results to build a list from
        mockSearchQueryParam.mockReturnValue(query);
        mockIsFocused.mockReturnValue(false);
        mockIsNavigationFocused.mockReturnValue(false);
        mockShouldRunFocusEffects.mockReturnValue(false);
        if (isTravelApprovalEnabled) {
            await act(async () => {
                await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.TRAVEL_APPROVAL]);
            });
        }
        const markPreloadedContentReady = jest.fn();

        // When the page renders while its tab stays hidden
        renderPage(query, true, markPreloadedContentReady);
        await act(async () => {
            jest.runAllTimers();
        });

        // Then the tab is told its first content is on screen, so it can start holding the hidden page
        expect(markPreloadedContentReady).toHaveBeenCalled();
    });

    it.each([
        ['does not build the list of the previous query while the saved query is on its way', true],
        ['does not count the placeholder of the previous query as first content while the saved query is on its way', false],
    ])('%s', async (_description, hasCachedPreviousResults) => {
        // Given the saved Spend query on the hidden page's route, while the search contexts still have the previous one
        mockSearchQueryParam.mockReturnValue(EXPENSE_QUERY);
        mockIsFocused.mockReturnValue(false);
        mockIsNavigationFocused.mockReturnValue(false);
        mockShouldRunFocusEffects.mockReturnValue(false);
        if (hasCachedPreviousResults) {
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, getExpenseSnapshot(false));
            });
        }
        const markPreloadedContentReady = jest.fn();

        // When the page renders before the search contexts catch up
        renderPage('type:expense status:drafts', true, markPreloadedContentReady);
        await act(async () => {
            jest.runAllTimers();
        });

        // Then it waits for the saved query instead of building or reporting content for the previous one
        expect(!!listProps.onEndReached).toBe(false);
        expect(markPreloadedContentReady).not.toHaveBeenCalled();
    });

    it('does not repeat the first page the page-level setup already requested', async () => {
        // Given a query with no snapshot yet, so the page-level setup owns the first request
        mockSearchQueryParam.mockReturnValue(EXPENSE_QUERY);

        // When the page renders and only the loading skeleton is up
        renderPage(EXPENSE_QUERY);
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        // Then exactly one request went out, for the first page
        const firstPageCallCount = () => mockSearch.mock.calls.filter(([params]) => params?.offset === 0).length;
        expect(firstPageCallCount()).toBe(1);

        // When that request lands and Search mounts behind the skeleton
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, getExpenseSnapshot(false));
        });
        await act(async () => {
            jest.runAllTimers();
        });

        // Then the mount does not ask for the same first page again
        expect(firstPageCallCount()).toBe(1);
    });

    it('waits for app loading to finish before requesting an uncached search', async () => {
        // Given cleared account data while the app is still loading
        mockSearchQueryParam.mockReturnValue(EXPENSE_QUERY);
        await act(async () => {
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, true);
        });

        // When a retained search page renders with no snapshot
        renderPage(EXPENSE_QUERY);
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        // Then it cannot issue a request using the retained query during the account switch
        expect(mockSearch).not.toHaveBeenCalled();

        // When only the app-loading flag changes
        await act(async () => {
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
        });

        // Then setup resumes without requiring a query or snapshot change
        expect(mockSearch).toHaveBeenCalledTimes(1);
        expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({queryJSON: expenseQueryJSON, offset: 0}));
    });

    it('refreshes the first page on every return to a cached query', async () => {
        // Given a query whose results are already cached, so Search mounts right away with no skeleton
        mockSearchQueryParam.mockReturnValue(EXPENSE_QUERY);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, getExpenseSnapshot(false));
        });
        const firstPageCallCount = () => mockSearch.mock.calls.filter(([params]) => params?.offset === 0).length;

        // When the user visits it and the mount refresh goes out, which makes the page send its own flagged request too
        const firstVisit = renderPage(EXPENSE_QUERY);
        await act(async () => {
            jest.advanceTimersByTime(0);
        });
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, {search: {state: CONST.SEARCH.SNAPSHOT_STATE.LOADING}});
        });
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, {search: {state: CONST.SEARCH.SNAPSHOT_STATE.LOADED}});
        });
        const callsAfterFirstVisit = firstPageCallCount();
        expect(callsAfterFirstVisit).toBeGreaterThan(0);

        // When the user leaves and comes back to the same query
        firstVisit.unmount();
        renderPage(EXPENSE_QUERY);
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        // Then the return refreshes it again, because the page's request on the first visit must not leave a claim that silences this mount
        expect(firstPageCallCount()).toBeGreaterThan(callsAfterFirstVisit);
    });
    it('still refreshes on reconnect even though the page claimed the first request', async () => {
        // Given a claim on the first page that no mount has read yet
        mockSearchQueryParam.mockReturnValue(EXPENSE_QUERY);
        markPageRequestedSearch(expenseQueryJSON?.hash ?? 0, false);
        mockUseNetwork.mockReturnValue({isOffline: true} as ReturnType<typeof useNetwork>);
        renderPage(EXPENSE_QUERY);
        await act(async () => {
            jest.advanceTimersByTime(0);
        });
        const firstPageCallCount = () => mockSearch.mock.calls.filter(([params]) => params?.offset === 0).length;
        const callsWhileOffline = firstPageCallCount();

        // When the app comes back online with nothing to show
        mockUseNetwork.mockReturnValue({isOffline: false} as ReturnType<typeof useNetwork>);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, {
                search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE, hash: expenseQueryJSON?.hash, offset: 0, isLoading: false, state: CONST.SEARCH.SNAPSHOT_STATE.LOADED},
            });
        });
        await act(async () => {
            jest.runAllTimers();
        });

        // Then the refresh goes out anyway: the claim stops a duplicate mount request, not the one that recovers an empty page
        expect(firstPageCallCount()).toBeGreaterThan(callsWhileOffline);
    });

    it('sends nothing from a hidden preloaded tab, even on the reconnect path that skips the focus check', async () => {
        // Given the idle preload built the tab in the background from cached results, while the device was offline
        mockSearchQueryParam.mockReturnValue(EXPENSE_QUERY);
        mockIsFocused.mockReturnValue(false);
        mockUseNetwork.mockReturnValue({isOffline: true});
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, getExpenseSnapshot(false));
        });
        renderPage(EXPENSE_QUERY, true);
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        // When the app comes back online with an error on the snapshot, which normally forces a refresh
        mockUseNetwork.mockReturnValue({isOffline: false});
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, {errors: {error: 'error'}});
        });
        await act(async () => {
            jest.runAllTimers();
        });

        // Then no request goes out, so the request and its recent search entry wait until the user opens the tab
        expect(mockSearch).not.toHaveBeenCalled();
    });

    it('does not let a later page consume the first-page claim', async () => {
        // Given a query on screen and a claim on its first page that no mount has read
        mockSearchQueryParam.mockReturnValue(EXPENSE_QUERY);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, getExpenseSnapshot(false));
        });
        renderPage(EXPENSE_QUERY);
        await act(async () => {
            jest.advanceTimersByTime(0);
        });
        markPageRequestedSearch(expenseQueryJSON?.hash ?? 0, false);

        // When the list reaches its end and the next page is requested
        await act(async () => {
            listProps.onEndReached?.();
        });
        await act(async () => {
            jest.runAllTimers();
        });

        // Then the later page went out and the claim survives, since it only covers the first page
        expect(mockSearch.mock.calls.some(([params]) => params?.offset === CONST.SEARCH.RESULTS_PAGE_SIZE)).toBe(true);
        expect(consumePageRequestedSearch(expenseQueryJSON?.hash ?? 0, false)).toBe(true);
    });

    it('does not re-request the first page when a query with no claim finishes loading', async () => {
        // Given a query loading on screen with no claim for this mount to read
        mockSearchQueryParam.mockReturnValue(EXPENSE_QUERY);
        clearPageRequestedSearch();
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, getExpenseSnapshot(true));
        });
        renderPage(EXPENSE_QUERY);
        await act(async () => {
            jest.advanceTimersByTime(0);
        });
        const firstPageCallCount = () => mockSearch.mock.calls.filter(([params]) => params?.offset === 0).length;
        const callsWhileLoading = firstPageCallCount();

        // When that in-flight request finishes, which flips the loaded flag the effect now depends on
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, {search: {isLoading: false, state: CONST.SEARCH.SNAPSHOT_STATE.LOADED}});
        });
        await act(async () => {
            jest.runAllTimers();
        });

        // Then it is not asked for again, which the in-flight dedupe could not catch: the response already landed
        expect(firstPageCallCount()).toBe(callsWhileLoading);
    });

    it('loads the next page after a request that was in flight when the list hit its end resolves', async () => {
        mockSearchQueryParam.mockReturnValue(EXPENSE_QUERY);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, getExpenseSnapshot(false));
        });

        renderPage(EXPENSE_QUERY);
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        expect(listProps.onEndReached).toBeDefined();

        // Mount refresh still in flight when the end of the list is reached.
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, {search: {isLoading: true}});
        });
        await act(async () => {
            listProps.onEndReached?.();
        });
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        const wasSearchedAtNextPage = () => mockSearch.mock.calls.some(([params]) => params?.offset === CONST.SEARCH.RESULTS_PAGE_SIZE);
        expect(wasSearchedAtNextPage()).toBe(false);

        // Refresh lands.
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, {search: {isLoading: false}});
        });
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        expect(wasSearchedAtNextPage()).toBe(true);
    });
    it('does not fire a pending page once the screen is no longer focused', async () => {
        mockSearchQueryParam.mockReturnValue(EXPENSE_QUERY);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, getExpenseSnapshot(false));
        });

        renderPage(EXPENSE_QUERY);
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, {search: {isLoading: true}});
        });
        await act(async () => {
            listProps.onEndReached?.();
        });
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        // User navigates away while the refresh is still on the wire.
        mockIsFocused.mockReturnValue(false);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, {search: {isLoading: false}});
        });
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        expect(mockSearch.mock.calls.some(([params]) => params?.offset === CONST.SEARCH.RESULTS_PAGE_SIZE)).toBe(false);
    });
    it('does not request a queued page the refreshed snapshot no longer has', async () => {
        mockSearchQueryParam.mockReturnValue(EXPENSE_QUERY);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, getExpenseSnapshot(false));
        });
        renderPage(EXPENSE_QUERY);
        await act(async () => {
            jest.advanceTimersByTime(0);
        });
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, {search: {isLoading: true}});
        });
        await act(async () => {
            listProps.onEndReached?.();
        });
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        // Refresh lands and the result set no longer has a further page.
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, {search: {isLoading: false, hasMoreResults: false}});
        });
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        expect(mockSearch.mock.calls.some(([params]) => params?.offset === CONST.SEARCH.RESULTS_PAGE_SIZE)).toBe(false);
    });
    it('re-requests the paginated page after a first-page response replaces the loaded results', async () => {
        mockSearchQueryParam.mockReturnValue(EXPENSE_QUERY);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, getExpenseSnapshot(false));
        });

        renderPage(EXPENSE_QUERY);
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        await act(async () => {
            listProps.onEndReached?.();
        });
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        // The second page lands.
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, {
                data: expenseSecondPageData,
                search: {offset: CONST.SEARCH.RESULTS_PAGE_SIZE, isLoading: false},
            });
        });
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        mockSearch.mockClear();

        // Switching Spend sub-tabs remounts against this snapshot and refreshes it from the first page.
        // That response replaces the results rather than appending, so the second page is gone again.
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, getExpenseSnapshot(false));
        });
        await act(async () => {
            jest.advanceTimersByTime(0);
        });
        await act(async () => {
            listProps.onEndReached?.();
        });
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        expect(mockSearch.mock.calls.some(([params]) => params?.offset === CONST.SEARCH.RESULTS_PAGE_SIZE)).toBe(true);
    });
    it('re-requests the paginated page when a first-page response lands after the page it displaces', async () => {
        mockSearchQueryParam.mockReturnValue(EXPENSE_QUERY);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, getExpenseSnapshot(false));
        });

        renderPage(EXPENSE_QUERY);
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        await act(async () => {
            listProps.onEndReached?.();
        });
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        // The second page lands first, so the cursor reaches the page that was asked for.
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, {
                data: expenseSecondPageData,
                search: {offset: CONST.SEARCH.RESULTS_PAGE_SIZE, isLoading: false},
            });
        });
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        mockSearch.mockClear();

        // An older first-page refresh responds last and replaces the results again. The list has not moved,
        // so onEndReached does not fire. The page has to be asked for on its own.
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, getExpenseSnapshot(false));
        });
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        expect(mockSearch.mock.calls.some(([params]) => params?.offset === CONST.SEARCH.RESULTS_PAGE_SIZE)).toBe(true);
    });
    it('holds a page reached while offline and requests it once back online', async () => {
        mockUseNetwork.mockReturnValue({isOffline: true} as ReturnType<typeof useNetwork>);
        mockSearchQueryParam.mockReturnValue(EXPENSE_QUERY);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, getExpenseSnapshot(false));
        });

        renderPage(EXPENSE_QUERY);
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        await act(async () => {
            listProps.onEndReached?.();
        });
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        // Nothing goes on the wire offline: the request would only fail and leave an error on the snapshot.
        const wasSearchedAtNextPage = () => mockSearch.mock.calls.some(([params]) => params?.offset === CONST.SEARCH.RESULTS_PAGE_SIZE);
        expect(wasSearchedAtNextPage()).toBe(false);

        // Back online, the reconnect refresh runs and settles.
        mockUseNetwork.mockReturnValue({isOffline: false} as ReturnType<typeof useNetwork>);
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, {search: {isLoading: true}});
        });
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, {search: {isLoading: false}});
        });
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        expect(wasSearchedAtNextPage()).toBe(true);
    });

    describe('a to-do search, which reads live Onyx rows instead of the snapshot', () => {
        const TODO_EMAIL = 'submitter@expensify.com';
        const TODO_POLICY_ID = 'todoPolicy';
        // Without a CurrentUserPersonalDetailsProvider, the screen builds its suggested searches for this ID.
        const TODO_ACCOUNT_ID = CONST.DEFAULT_NUMBER_ID;
        // From the screen's own builder, since a hand-written query hashes differently and isn't a to-do search.
        const TODO_QUERY = getSuggestedSearches(TODO_ACCOUNT_ID, undefined, false)[CONST.SEARCH.SEARCH_KEYS.SUBMIT].searchQuery;
        const todoQueryJSON = SearchQueryUtils.buildSearchQueryJSON(TODO_QUERY);

        // An open expense report with no expenses is a Submit to-do.
        const buildTodoReport = (index: number) =>
            createMock<Report>({
                reportID: `todo_${index}`,
                chatReportID: `chat_todo_${index}`,
                policyID: TODO_POLICY_ID,
                ownerAccountID: TODO_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                type: CONST.REPORT.TYPE.EXPENSE,
                reportName: 'Draft report',
                currency: 'USD',
                total: 0,
            });

        const seedTodoReports = async (count: number) => {
            await act(async () => {
                await Onyx.set(ONYXKEYS.SESSION, {accountID: TODO_ACCOUNT_ID, email: TODO_EMAIL});
                await Onyx.set(
                    `${ONYXKEYS.COLLECTION.POLICY}${TODO_POLICY_ID}`,
                    createMock<Policy>({id: TODO_POLICY_ID, name: 'Todo policy', type: CONST.POLICY.TYPE.TEAM, role: CONST.POLICY.ROLE.USER, owner: TODO_EMAIL, outputCurrency: 'USD'}),
                );
                // An empty draft only counts once transactions have loaded, and an untouched collection never loads.
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}unrelated`, createMock<Transaction>({transactionID: 'unrelated', reportID: 'not_a_todo', amount: -1, currency: 'USD'}));
                await Promise.all(Array.from({length: count}, (_value, index) => Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}todo_${index + 1}`, buildTodoReport(index + 1))));
            });
            mockSearchQueryParam.mockReturnValue(TODO_QUERY);
        };

        const seedTodoSnapshot = (hasMoreResults: boolean, overrides: Record<string, unknown> = {}) =>
            act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${todoQueryJSON?.hash}`, {
                    search: {
                        type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                        offset: 0,
                        hash: todoQueryJSON?.hash,
                        isLoading: false,
                        state: CONST.SEARCH.SNAPSHOT_STATE.LOADED,
                        hasMoreResults,
                        ...overrides,
                    },
                });
            });

        // The real search() optimistically writes the page's offset and parks the snapshot in its loading state; the
        // live row cap holds there until the answer lands, so the mock has to write it too.
        const searchWritesLoadingState = () =>
            mockSearch.mockImplementation((params?: Parameters<typeof search>[0]) => {
                if ((params?.offset ?? 0) <= 0) {
                    return Promise.resolve(200);
                }
                return Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${todoQueryJSON?.hash}`, {
                    search: {offset: params?.offset, state: CONST.SEARCH.SNAPSHOT_STATE.LOADING, isLoading: true},
                }).then(() => 200);
            });

        const answerTodoPage = (pageOffset: number, hasMoreResults = false) =>
            act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${todoQueryJSON?.hash}`, {
                    search: {offset: pageOffset, isLoading: false, state: CONST.SEARCH.SNAPSHOT_STATE.LOADED, hasMoreResults},
                });
            });

        beforeEach(() => {
            // clearAllMocks keeps mockImplementation overrides, so pin the default back down per test.
            mockSearch.mockImplementation(() => Promise.resolve(200));
        });

        it('asks for its first page exactly once', async () => {
            await seedTodoReports(3);

            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });

            expect(mockSearch).toHaveBeenCalledTimes(1);
            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({offset: 0, searchKey: CONST.SEARCH.SEARCH_KEYS.SUBMIT}));
        });

        it('shows the empty state without waiting for its first response when there is nothing to do', async () => {
            // Given a to-do list without rows whose first request is still pending
            await seedTodoReports(0);
            await seedTodoSnapshot(false, {state: CONST.SEARCH.SNAPSHOT_STATE.LOADING});

            // When the list is opened
            const renderedPage = renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });

            // Then the empty state shows right away, because the live rows already tell that there is nothing to do
            expect(renderedPage.UNSAFE_getByType(EmptySearchView)).toBeTruthy();
        });

        it('holds the mounted live search request until app loading finishes', async () => {
            // Given live rows that let Search mount even while the app is loading
            await seedTodoReports(3);
            await act(async () => {
                await Onyx.set(ONYXKEYS.IS_LOADING_APP, true);
            });

            // When the Drafts page opens during the account transition
            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });

            // Then the independent Search effect must also wait
            expect(mockSearch).not.toHaveBeenCalled();

            // When loading finishes without changing the query
            await act(async () => {
                await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
            });

            // Then its first request was not consumed by the blocked effect
            expect(mockSearch).toHaveBeenCalledTimes(1);
            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({offset: 0, searchKey: CONST.SEARCH.SEARCH_KEYS.SUBMIT}));
        });

        it('preserves a pending totals retry while the app loads', async () => {
            // Given a live request in flight when the user selects every matching report
            await seedTodoReports(3);
            await seedTodoSnapshot(false, {isLoading: true, state: CONST.SEARCH.SNAPSHOT_STATE.LOADING});
            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });
            expect(lastWriteActionsRender()).toBeDefined();
            await act(async () => {
                lastWriteActionsRender()?.selectAllMatchingItems(true);
            });
            mockSearch.mockClear();

            // When that request settles during app loading, making the totals retry eligible
            await act(async () => {
                await Onyx.set(ONYXKEYS.IS_LOADING_APP, true);
            });
            await answerTodoPage(0);

            // Then neither automatic request path may issue the retry or consume it
            expect(mockSearch).not.toHaveBeenCalled();

            // When the loading guard is released
            await act(async () => {
                await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
            });

            // Then the deferred request still obtains the missing report total
            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({shouldCalculateTotals: true, searchKey: CONST.SEARCH.SEARCH_KEYS.SUBMIT}));
        });

        it('asks for its first page exactly once when its preloaded tab is opened', async () => {
            // Given the idle preload built the to-do search in a hidden tab, which holds its request
            await seedTodoReports(3);
            mockIsFocused.mockReturnValue(false);
            const {rerender} = renderPage(TODO_QUERY, true);
            await act(async () => {
                jest.runAllTimers();
            });
            expect(mockSearch).not.toHaveBeenCalled();

            // When the user opens the tab
            mockIsFocused.mockReturnValue(true);
            rerender(getSearchPage(TODO_QUERY, false));
            await act(async () => {
                jest.runAllTimers();
            });

            // Then the first page goes out once, as on a normal visit, since the page-level setup leaves live searches to Search
            expect(mockSearch).toHaveBeenCalledTimes(1);
            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({offset: 0, searchKey: CONST.SEARCH.SEARCH_KEYS.SUBMIT}));
        });

        it('asks the server for the next page when the list reaches its end', async () => {
            // The cursor only pages once the device already holds a full page of live rows.
            await seedTodoReports(CONST.SEARCH.RESULTS_PAGE_SIZE + 10);
            await seedTodoSnapshot(true);

            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });
            mockSearch.mockClear();

            await act(async () => {
                listProps.onEndReached?.();
            });
            await act(async () => {
                jest.runAllTimers();
            });

            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({offset: CONST.SEARCH.RESULTS_PAGE_SIZE}));
        });

        it('asks for its next page without totals', async () => {
            // Given Drafts showing its first page, whose response carried the report count
            await seedTodoReports(CONST.SEARCH.RESULTS_PAGE_SIZE + 10);
            await seedTodoSnapshot(true, {reportCount: CONST.SEARCH.RESULTS_PAGE_SIZE + 10});
            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });
            mockSearch.mockClear();

            // When the list reaches its end
            await act(async () => {
                listProps.onEndReached?.();
            });
            await act(async () => {
                jest.runAllTimers();
            });

            // Then the next page is asked for without totals, since a later page with totals would start the counted reports over without page 1's
            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({offset: CONST.SEARCH.RESULTS_PAGE_SIZE}));
            expect(mockSearch.mock.calls.some(([params]) => !!params?.shouldCalculateTotals)).toBe(false);
        });

        it('asks for a fresh count when every match is selected past the first page', async () => {
            // Given Drafts paged past its first page, whose response carried the report count
            await seedTodoReports(CONST.SEARCH.RESULTS_PAGE_SIZE + 10);
            await seedTodoSnapshot(true, {reportCount: CONST.SEARCH.RESULTS_PAGE_SIZE + 10});
            searchWritesLoadingState();
            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });
            await act(async () => {
                listProps.onEndReached?.();
            });
            await answerTodoPage(CONST.SEARCH.RESULTS_PAGE_SIZE, true);
            mockSearch.mockClear();

            // When every matching report is selected
            await act(async () => {
                lastWriteActionsRender()?.selectAllMatchingItems(true);
            });
            await act(async () => {
                jest.runAllTimers();
            });

            // Then the page on screen is asked for again with totals, so the count includes reports that left or joined since the first page
            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({offset: CONST.SEARCH.RESULTS_PAGE_SIZE, shouldCalculateTotals: true}));
        });

        it('shows the next rows only once the server answers their page, and ignores ends meanwhile', async () => {
            const rowCount = CONST.SEARCH.RESULTS_PAGE_SIZE + 20;
            await seedTodoReports(rowCount);
            await seedTodoSnapshot(true);
            searchWritesLoadingState();

            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });
            mockSearch.mockClear();

            await act(async () => {
                listProps.onEndReached?.();
            });
            await act(async () => {
                jest.runAllTimers();
            });

            // The page is on the wire: the cap holds at the rows already answered.
            expect(renderedRowKeys()).toHaveLength(CONST.SEARCH.RESULTS_PAGE_SIZE);

            // onEndReached refires under the loading footer; the second page must not chase past the one in flight.
            await act(async () => {
                listProps.onEndReached?.();
            });
            await act(async () => {
                jest.runAllTimers();
            });
            expect(mockSearch).toHaveBeenCalledTimes(1);

            await answerTodoPage(CONST.SEARCH.RESULTS_PAGE_SIZE);
            await act(async () => {
                jest.runAllTimers();
            });

            expect(renderedRowKeys()).toHaveLength(rowCount);
            expect(mockSearch).toHaveBeenCalledTimes(1);
        });

        it('pages in live rows past the cap locally once the server reports no more pages', async () => {
            const rowCount = CONST.SEARCH.RESULTS_PAGE_SIZE + 20;
            await seedTodoReports(rowCount);
            await seedTodoSnapshot(false);

            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });

            expect(renderedRowKeys()).toHaveLength(CONST.SEARCH.RESULTS_PAGE_SIZE);
            mockSearch.mockClear();

            await act(async () => {
                listProps.onEndReached?.();
            });
            await act(async () => {
                jest.runAllTimers();
            });

            // The Onyx scan still holds rows past the cap: reveal another page without the server.
            expect(renderedRowKeys()).toHaveLength(rowCount);
            expect(mockSearch).not.toHaveBeenCalled();

            // Nothing left to reveal, so a further end changes nothing.
            await act(async () => {
                listProps.onEndReached?.();
            });
            await act(async () => {
                jest.runAllTimers();
            });
            expect(renderedRowKeys()).toHaveLength(rowCount);
            expect(mockSearch).not.toHaveBeenCalled();
        });

        it('retries the failed page offset instead of skipping ahead past it', async () => {
            await seedTodoReports(CONST.SEARCH.RESULTS_PAGE_SIZE * 2 + 20);
            // The live response drops errors, so a failed page only leaves its response code behind.
            await seedTodoSnapshot(true, {offset: CONST.SEARCH.RESULTS_PAGE_SIZE, responseJsonCode: 500});

            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });
            mockSearch.mockClear();

            await act(async () => {
                listProps.onEndReached?.();
            });
            await act(async () => {
                jest.runAllTimers();
            });

            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({offset: CONST.SEARCH.RESULTS_PAGE_SIZE}));
            expect(mockSearch.mock.calls.some(([params]) => params?.offset === CONST.SEARCH.RESULTS_PAGE_SIZE * 2)).toBe(false);
        });

        it('retries a failed page only on an end the user scrolled to, not on every rebuild of the rows', async () => {
            // Given a to-do tab whose second page failed and keeps failing
            await seedTodoReports(CONST.SEARCH.RESULTS_PAGE_SIZE * 2);
            await seedTodoSnapshot(true, {offset: CONST.SEARCH.RESULTS_PAGE_SIZE, responseJsonCode: 500});
            searchWritesLoadingState();
            const failTodoPage = () =>
                act(async () => {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${todoQueryJSON?.hash}`, {
                        search: {isLoading: false, state: CONST.SEARCH.SNAPSHOT_STATE.LOADED, responseJsonCode: 500},
                    });
                });
            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });
            mockSearch.mockClear();

            // When the list reaches its end and the retry fails too, then the list reports more ends without a scroll, as it does when a report in it changes
            await act(async () => {
                listProps.onEndReached?.();
            });
            await failTodoPage();
            for (let i = 0; i < 2; i++) {
                await act(async () => {
                    listProps.onEndReached?.();
                });
                await act(async () => {
                    jest.runAllTimers();
                });
            }

            // Then only the first end retries the page
            expect(mockSearch).toHaveBeenCalledTimes(1);

            // When the user scrolls back to the end
            await act(async () => {
                listProps.onViewableItemsChanged?.();
                listProps.onEndReached?.();
            });
            await act(async () => {
                jest.runAllTimers();
            });

            // Then that end retries the page again
            expect(mockSearch).toHaveBeenCalledTimes(2);
            expect(mockSearch).toHaveBeenLastCalledWith(expect.objectContaining({offset: CONST.SEARCH.RESULTS_PAGE_SIZE}));
        });

        it('saves the page it has for report navigation to page on from', async () => {
            await seedTodoReports(CONST.SEARCH.RESULTS_PAGE_SIZE + 10);
            await seedTodoSnapshot(true);

            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });
            await act(async () => {
                listProps.onEndReached?.();
            });
            await act(async () => {
                jest.runAllTimers();
            });

            const report = lastWriteActionsRender()?.filteredData.at(0);
            await act(async () => {
                if (!report) {
                    return;
                }
                listProps.onSelectRow?.(report);
            });

            expect(await getOnyxValue(ONYXKEYS.REPORT_NAVIGATION_LAST_SEARCH_QUERY)).toEqual(expect.objectContaining({offset: CONST.SEARCH.RESULTS_PAGE_SIZE}));
        });

        describe('the panel width a row press marks for the screen it opens', () => {
            // A report with several expenses opens in a super-wide panel, and an expense opens its thread in a wide one.
            const reportRow = createMock<TransactionReportGroupListItemType>({
                keyForList: 'todo_1',
                reportID: 'todo_1',
                groupedBy: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                transactions: [{transactionID: 'expense_1'}, {transactionID: 'expense_2'}],
            });
            const expenseRow = createMock<TransactionListItemType>({keyForList: 'expense_1', transactionID: 'expense_1', reportID: 'todo_1', reportAction: {childReportID: 'thread_1'}});
            // A trip opens its trip room in a wide panel.
            const tripRow = createMock<TripListItemType>({keyForList: 'trip_1', reportID: 'trip_1', chatType: CONST.REPORT.CHAT_TYPE.TRIP_ROOM, travelerAccountID: TODO_ACCOUNT_ID});
            const rows = [
                {rowName: 'a report with several expenses', row: reportRow, openedReportID: 'todo_1', width: 'super-wide'},
                {rowName: 'an expense', row: expenseRow, openedReportID: 'thread_1', width: 'wide'},
                {rowName: 'a trip', row: tripRow, openedReportID: 'trip_1', width: 'wide'},
            ];
            const ctrlClick: ModifiedMouseEvent = {ctrlKey: true, button: 0};
            let navigateSpy: jest.SpyInstance;

            beforeEach(() => {
                navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
            });

            afterEach(() => {
                navigateSpy.mockRestore();
            });

            async function renderToDoList() {
                await seedTodoReports(1);
                await seedTodoSnapshot(false);
                renderPage(TODO_QUERY);
                await act(async () => {
                    jest.runAllTimers();
                });
            }

            /** The press navigates in an animation frame, and this suite runs on real timers, so the frame runs at once. */
            async function pressRow(row: TransactionReportGroupListItemType | TransactionListItemType | TripListItemType, event?: ModifiedMouseEvent) {
                const requestAnimationFrameSpy = jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback: FrameRequestCallback) => {
                    callback(0);
                    return 0;
                });
                try {
                    await act(async () => {
                        listProps.onSelectRow?.(row, undefined, event);
                    });
                } finally {
                    requestAnimationFrameSpy.mockRestore();
                }
            }

            it.each(rows)('marks the panel width when $rowName opens in place', async ({row, openedReportID, width}) => {
                // Given the Search list
                await renderToDoList();

                // When the row is pressed and opens in this tab
                await pressRow(row);

                // Then the width is marked for the screen that opens
                expect(mockMarkReportRHPWidth).toHaveBeenCalledWith(openedReportID, width);
                expect(navigateSpy).toHaveBeenCalledWith(expect.stringContaining(openedReportID));
            });

            it.each(rows)('does not mark a panel width when $rowName opens in a new tab', async ({row}) => {
                // Given the Search list
                await renderToDoList();

                // When the row is ctrl-clicked, which opens it in a new browser tab
                await pressRow(row, ctrlClick);

                // Then no width is marked and this tab stays put, since this tab never mounts the screen the width is for
                expect(mockOpenInternalRouteInNewTab).toHaveBeenCalledWith(expect.any(String), ctrlClick);
                expect(mockMarkReportRHPWidth).not.toHaveBeenCalled();
                expect(navigateSpy).not.toHaveBeenCalled();
            });
        });

        describe('the placeholder data an expense row press saves before the expense opens', () => {
            const expenseRow = createMock<TransactionListItemType>({
                keyForList: 'expense_1',
                transactionID: 'expense_1',
                reportID: 'todo_1',
                merchant: 'From Search',
                reportAction: {childReportID: 'thread_1'},
            });
            let navigateSpy: jest.SpyInstance;

            beforeEach(() => {
                navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
            });

            afterEach(() => {
                navigateSpy.mockRestore();
            });

            async function pressExpenseRow() {
                await seedTodoReports(1);
                await seedTodoSnapshot(false);
                renderPage(TODO_QUERY);
                await act(async () => {
                    jest.runAllTimers();
                });
                await act(async () => {
                    listProps.onSelectRow?.(expenseRow, true);
                });
                await waitForBatchedUpdatesWithAct();
            }

            it('should save the expense from the row when live Onyx does not have it', async () => {
                // Given an expense that only the Search results know about
                // When its row is pressed
                await pressExpenseRow();

                // Then the row's expense is saved, so the expense can show before the server answers
                expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}expense_1`)).toEqual(expect.objectContaining({merchant: 'From Search'}));
            });

            it('should keep an expense already stored in live Onyx', async () => {
                // Given the expense is already stored, with data newer than the Search results
                await act(async () => {
                    await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}expense_1`, createMock<Transaction>({transactionID: 'expense_1', reportID: 'todo_1', merchant: 'Stored'}));
                });

                // When its row is pressed
                await pressExpenseRow();

                // Then the stored expense is not overwritten with the row's older data
                expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}expense_1`)).toEqual(expect.objectContaining({merchant: 'Stored'}));
            });

            describe('a report with one expense', () => {
                const EXPENSE_ACTION_ID = '4815162342';
                const oneExpenseReportRow = createMock<TransactionReportGroupListItemType>({
                    keyForList: 'todo_1',
                    reportID: 'todo_1',
                    groupedBy: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    isOneTransactionReport: true,
                    transactions: [
                        createMock<TransactionListItemType>({
                            transactionID: 'expense_1',
                            reportID: 'todo_1',
                            amount: 100,
                            currency: 'USD',
                            reportAction: {reportActionID: EXPENSE_ACTION_ID, childReportID: 'thread_1'},
                        }),
                    ],
                });

                async function pressOneExpenseReportRow(shouldSetOptimisticPreviewData?: boolean) {
                    await seedTodoReports(1);
                    await seedTodoSnapshot(false);
                    renderPage(TODO_QUERY);
                    await act(async () => {
                        jest.runAllTimers();
                    });
                    await act(async () => {
                        listProps.onSelectRow?.(oneExpenseReportRow, shouldSetOptimisticPreviewData);
                    });
                    await waitForBatchedUpdatesWithAct();
                }

                it('should save the expense action from a group row before the report opens', async () => {
                    // Given a report with one expense whose action live Onyx does not have
                    // When a group row that asks for placeholder data is pressed
                    await pressOneExpenseReportRow(true);

                    // Then the expense action is saved, so the report can show the expense before the server answers
                    expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}todo_1`))?.[EXPENSE_ACTION_ID]).toBeDefined();
                });

                it('should only open the report when the row does not ask for placeholder data', async () => {
                    // Given the same report, pressed from a row that never saved placeholder data, like the Reports list or the Enter key
                    // When the row is pressed
                    await pressOneExpenseReportRow();

                    // Then nothing is saved for the expense, as before
                    expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}todo_1`))?.[EXPENSE_ACTION_ID]).toBeUndefined();
                });
            });
        });

        it('holds a page reached offline and requests it once back online', async () => {
            await seedTodoReports(CONST.SEARCH.RESULTS_PAGE_SIZE + 10);
            await seedTodoSnapshot(true);

            // Offline before the list mounts, so the paging closure sees it.
            mockUseNetwork.mockReturnValue({isOffline: true} as ReturnType<typeof useNetwork>);
            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });
            mockSearch.mockClear();

            await act(async () => {
                listProps.onEndReached?.();
            });
            await act(async () => {
                jest.runAllTimers();
            });

            // Nothing goes on the wire offline: the request would only fail and leave an error on the snapshot.
            expect(mockSearch).not.toHaveBeenCalled();

            mockUseNetwork.mockReturnValue({isOffline: false} as ReturnType<typeof useNetwork>);
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${todoQueryJSON?.hash}`, {search: {isLoading: true}});
            });
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${todoQueryJSON?.hash}`, {search: {isLoading: false}});
            });
            await act(async () => {
                jest.runAllTimers();
            });

            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({offset: CONST.SEARCH.RESULTS_PAGE_SIZE}));
        });

        it('renders a selected report the cap would cut off, so selection only holds rows the user can see', async () => {
            // Given a to-do tab holding more reports than one page, so the cap cuts the rest off
            const rowCount = CONST.SEARCH.RESULTS_PAGE_SIZE + 10;
            await seedTodoReports(rowCount);
            await seedTodoSnapshot(true);

            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });

            const renderedKeys = new Set(renderedRowKeys());
            expect(renderedKeys.size).toBe(CONST.SEARCH.RESULTS_PAGE_SIZE);
            const cutOffKey = Array.from({length: rowCount}, (_value, index) => `todo_${index + 1}`).find((key) => !renderedKeys.has(key)) ?? '';

            // When a report below the cap is ticked, which a bulk action or a restored selection can do
            await act(async () => {
                lastWriteActionsRender()?.applySelection(() => ({[cutOffKey]: createMock<SelectedTransactionInfo>({isSelected: true})}));
            });

            // Then the list renders down to that report, because the selection sync drops any ticked row it cannot see
            expect(renderedRowKeys()).toContain(cutOffKey);
        });

        it('waits for a page already running at mount instead of revealing its rows or skipping past it', async () => {
            // Given a to-do tab remounting while its second page is still on the wire
            const rowCount = CONST.SEARCH.RESULTS_PAGE_SIZE + 20;
            await seedTodoReports(rowCount);
            await seedTodoSnapshot(true, {offset: CONST.SEARCH.RESULTS_PAGE_SIZE, isLoading: true, state: CONST.SEARCH.SNAPSHOT_STATE.LOADING});

            // When the screen mounts
            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });

            // Then the rows stay at one page, because the page covering the rest hasn't answered yet
            expect(renderedRowKeys()).toHaveLength(CONST.SEARCH.RESULTS_PAGE_SIZE);

            // When the list reaches its end while that page is still running
            mockSearch.mockClear();
            await act(async () => {
                listProps.onEndReached?.();
            });
            await act(async () => {
                jest.runAllTimers();
            });

            // Then it re-asks the running page, in case a reload stranded it, and never the page after, which would leave it unaccounted for
            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({offset: CONST.SEARCH.RESULTS_PAGE_SIZE}));
            expect(mockSearch.mock.calls.some(([params]) => (params?.offset ?? 0) > CONST.SEARCH.RESULTS_PAGE_SIZE)).toBe(false);

            // When the running page answers
            await answerTodoPage(CONST.SEARCH.RESULTS_PAGE_SIZE);
            await act(async () => {
                jest.runAllTimers();
            });

            // Then the rows it covers appear
            expect(renderedRowKeys()).toHaveLength(rowCount);
        });

        it('does not re-ask a later page once the page adopted at mount has settled', async () => {
            // Given a to-do tab remounting while its second page is still on the wire
            await seedTodoReports(CONST.SEARCH.RESULTS_PAGE_SIZE * 3);
            await seedTodoSnapshot(true, {offset: CONST.SEARCH.RESULTS_PAGE_SIZE, isLoading: true, state: CONST.SEARCH.SNAPSHOT_STATE.LOADING});
            searchWritesLoadingState();
            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });

            // When that page answers before the list ever reaches its end, and the next end asks for the page after it
            await answerTodoPage(CONST.SEARCH.RESULTS_PAGE_SIZE, true);
            mockSearch.mockClear();
            await act(async () => {
                listProps.onEndReached?.();
            });
            await act(async () => {
                jest.runAllTimers();
            });
            expect(mockSearch).toHaveBeenCalledTimes(1);

            // When the list reaches its end again while that page is running
            await act(async () => {
                listProps.onEndReached?.();
            });
            await act(async () => {
                jest.runAllTimers();
            });

            // Then it is not asked for again, because only the adopted page could have been stranded by a reload
            expect(mockSearch).toHaveBeenCalledTimes(1);
        });

        it('hides the loading footer once the page it waits for fails', async () => {
            // Given a to-do tab whose next page is on its way
            await seedTodoReports(CONST.SEARCH.RESULTS_PAGE_SIZE + 20);
            await seedTodoSnapshot(true);
            searchWritesLoadingState();

            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });
            await act(async () => {
                listProps.onEndReached?.();
            });
            await act(async () => {
                jest.runAllTimers();
            });
            expect(listProps.ListFooterComponent).toBeTruthy();

            // When that page fails, which settles the snapshot with only a response code behind
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${todoQueryJSON?.hash}`, {
                    search: {isLoading: false, state: CONST.SEARCH.SNAPSHOT_STATE.LOADED, responseJsonCode: 500},
                });
            });

            // Then the footer goes away and the rows stay at the page they had, since nothing is loading any more
            expect(listProps.ListFooterComponent).toBeFalsy();
            expect(renderedRowKeys()).toHaveLength(CONST.SEARCH.RESULTS_PAGE_SIZE);
        });

        it('keeps the loading footer hidden when the list ends offline', async () => {
            // Given a to-do tab with more rows to page, opened offline
            await seedTodoReports(CONST.SEARCH.RESULTS_PAGE_SIZE + 20);
            await seedTodoSnapshot(true);
            mockUseNetwork.mockReturnValue({isOffline: true} as ReturnType<typeof useNetwork>);

            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });

            // When the list reaches its end
            await act(async () => {
                listProps.onEndReached?.();
            });
            await act(async () => {
                jest.runAllTimers();
            });

            // Then no footer shows, because the page is only held for reconnect, not on its way
            expect(listProps.ListFooterComponent).toBeFalsy();
        });

        it('asks again at the next end for a page search() never sent', async () => {
            // Given a to-do tab where search() drops the next page without writing anything, as it does for a request it skips
            await seedTodoReports(CONST.SEARCH.RESULTS_PAGE_SIZE * 2 + 20);
            await seedTodoSnapshot(true);

            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });
            await act(async () => {
                listProps.onEndReached?.();
            });
            await act(async () => {
                jest.runAllTimers();
            });
            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({offset: CONST.SEARCH.RESULTS_PAGE_SIZE}));
            mockSearch.mockClear();

            // When the list reaches its end again
            await act(async () => {
                listProps.onEndReached?.();
            });
            await act(async () => {
                jest.runAllTimers();
            });

            // Then the same page is asked for again rather than the one after, which would leave a hole in the list
            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({offset: CONST.SEARCH.RESULTS_PAGE_SIZE}));
            expect(mockSearch.mock.calls.some(([params]) => (params?.offset ?? 0) > CONST.SEARCH.RESULTS_PAGE_SIZE)).toBe(false);
        });

        it('does not fetch pages already on screen again after a first-page refresh rewinds the snapshot', async () => {
            // Given a to-do tab whose second page already answered
            await seedTodoReports(CONST.SEARCH.RESULTS_PAGE_SIZE * 3 + 10);
            await seedTodoSnapshot(true);
            searchWritesLoadingState();

            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });
            await act(async () => {
                listProps.onEndReached?.();
            });
            await answerTodoPage(CONST.SEARCH.RESULTS_PAGE_SIZE, true);
            await act(async () => {
                jest.runAllTimers();
            });
            expect(renderedRowKeys()).toHaveLength(CONST.SEARCH.RESULTS_PAGE_SIZE * 2);
            mockSearch.mockClear();

            // When a bulk action refreshes the first page, which rewinds the snapshot offset to 0
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${todoQueryJSON?.hash}`, {search: {offset: 0, state: CONST.SEARCH.SNAPSHOT_STATE.LOADING, isLoading: true}});
            });
            await answerTodoPage(0, true);
            await act(async () => {
                jest.runAllTimers();
            });

            // Then nothing is fetched again and the rows stay, because live rows are still in Onyx
            expect(mockSearch).not.toHaveBeenCalled();
            expect(renderedRowKeys()).toHaveLength(CONST.SEARCH.RESULTS_PAGE_SIZE * 2);

            // When the list reaches its end
            await act(async () => {
                listProps.onEndReached?.();
            });
            await act(async () => {
                jest.runAllTimers();
            });

            // Then it asks for the page after the rows on screen, not the ones the refresh rewound past
            expect(mockSearch).toHaveBeenCalledTimes(1);
            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({offset: CONST.SEARCH.RESULTS_PAGE_SIZE * 2}));
        });

        it('counts a page that lands after a remount rewound the snapshot to the first page', async () => {
            // Given a to-do tab whose second page is on the wire
            await seedTodoReports(CONST.SEARCH.RESULTS_PAGE_SIZE * 3);
            await seedTodoSnapshot(true);
            searchWritesLoadingState();
            const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${todoQueryJSON?.hash}` as const;
            const firstRender = renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });
            await act(async () => {
                listProps.onEndReached?.();
            });

            // When the tab remounts and a first-page request rewinds the snapshot before that page answers
            firstRender.unmount();
            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });
            await act(async () => {
                await Onyx.merge(snapshotKey, {search: {offset: 0, state: CONST.SEARCH.SNAPSHOT_STATE.LOADING, isLoading: true}});
            });

            // And the second page answers, then the first page, as the response and finallyData of each request write them
            for (const pageOffset of [CONST.SEARCH.RESULTS_PAGE_SIZE, 0]) {
                await act(async () => {
                    await Onyx.merge(snapshotKey, {search: {offset: pageOffset, hasMoreResults: true}});
                    await Onyx.merge(snapshotKey, {search: {isLoading: false, state: CONST.SEARCH.SNAPSHOT_STATE.LOADED}});
                });
            }
            await act(async () => {
                jest.runAllTimers();
            });

            // Then the second page's rows are on screen, because its response brings its own offset back before the first page rewinds it
            expect(renderedRowKeys()).toHaveLength(CONST.SEARCH.RESULTS_PAGE_SIZE * 2);
        });

        it('keeps paging while another search on the same tab is running', async () => {
            // Given a to-do tab whose second page already answered
            await seedTodoReports(CONST.SEARCH.RESULTS_PAGE_SIZE * 2 + 20);
            await seedTodoSnapshot(true);
            searchWritesLoadingState();

            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });
            await act(async () => {
                listProps.onEndReached?.();
            });
            await answerTodoPage(CONST.SEARCH.RESULTS_PAGE_SIZE, true);
            await act(async () => {
                jest.runAllTimers();
            });
            mockSearch.mockClear();

            // When a first-page refresh is on the wire, which parks the shared snapshot in its loading state
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${todoQueryJSON?.hash}`, {search: {offset: 0, state: CONST.SEARCH.SNAPSHOT_STATE.LOADING, isLoading: true}});
            });
            await act(async () => {
                listProps.onEndReached?.();
            });
            await act(async () => {
                jest.runAllTimers();
            });

            // Then the next page is still asked for, because the running request is not the page the list is waiting on
            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({offset: CONST.SEARCH.RESULTS_PAGE_SIZE * 2}));
        });

        it('waits for the first page to answer before paging in cached rows locally', async () => {
            // Given a first visit to a to-do tab, where the first page is still on the wire and the server hasn't said whether it has more
            const rowCount = CONST.SEARCH.RESULTS_PAGE_SIZE + 20;
            await seedTodoReports(rowCount);
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${todoQueryJSON?.hash}`, {
                    search: {type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, offset: 0, hash: todoQueryJSON?.hash, isLoading: true, state: CONST.SEARCH.SNAPSHOT_STATE.LOADING},
                });
            });

            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });
            mockSearch.mockClear();

            // When the list reaches its end
            await act(async () => {
                listProps.onEndReached?.();
            });
            await act(async () => {
                jest.runAllTimers();
            });

            // Then the rows stay at one page, because `hasMoreResults` is only a default until the server answers
            expect(renderedRowKeys()).toHaveLength(CONST.SEARCH.RESULTS_PAGE_SIZE);
            expect(mockSearch).not.toHaveBeenCalled();

            // When the first page answers that the server has nothing more
            await answerTodoPage(0, false);
            await act(async () => {
                jest.runAllTimers();
            });

            // Then the end the list already reached pages the cached rows in, without waiting for another end
            expect(renderedRowKeys()).toHaveLength(rowCount);
            expect(mockSearch).not.toHaveBeenCalled();
        });

        it('does not page in cached rows locally on a tab no request has gone out for yet', async () => {
            // Given a to-do tab this device has never opened, viewed offline, so there is no snapshot and no request on the wire
            const rowCount = CONST.SEARCH.RESULTS_PAGE_SIZE * 2 + 7;
            await seedTodoReports(rowCount);
            mockUseNetwork.mockReturnValue({isOffline: true} as ReturnType<typeof useNetwork>);
            renderPage(TODO_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });

            // When the list reaches its end twice
            for (let i = 0; i < 2; i++) {
                await act(async () => {
                    listProps.onEndReached?.();
                });
                await act(async () => {
                    jest.runAllTimers();
                });
            }

            // Then the rows stay at one page, because the missing snapshot's `hasMoreResults: false` is a default, not the server's answer
            expect(renderedRowKeys()).toHaveLength(CONST.SEARCH.RESULTS_PAGE_SIZE);
        });
    });

    it('clears the converted footer totals when the user leaves Search', async () => {
        // Given a Search page the user has open
        const page = renderPage();
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        // When it unmounts because the user leaves Search
        page.unmount();

        // Then the converted footer totals are dropped, since they only apply to this visit
        expect(mockClearFooterConversion).toHaveBeenCalled();
    });

    it('keeps the converted footer totals when a cancelled wide pre-mount of Search unmounts', async () => {
        // Given a Search screen that was pre-mounted for a wide submit and then cancelled, so it was never shown
        mockIsStaleWideTabPreMountRouteKey.mockReturnValue(true);
        const page = renderPage();
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        // When that hidden screen unmounts
        page.unmount();
        mockIsStaleWideTabPreMountRouteKey.mockReturnValue(false);

        // Then the totals stay, because they belong to the Search the user can still see
        expect(mockClearFooterConversion).not.toHaveBeenCalled();
    });
    it('budgets the Reports date column at the width its rows draw', async () => {
        // Given cached Reports results, whose rows draw the date column at the wider "Created" width
        const reportQuery = 'type:expense-report';
        const reportQueryJSON = SearchQueryUtils.buildSearchQueryJSON(reportQuery);
        const reportSnapshot = getExpenseSnapshot(false);
        mockSearchQueryParam.mockReturnValue(reportQuery);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${reportQueryJSON?.hash}`, {
                ...reportSnapshot,
                search: {
                    ...reportSnapshot.search,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    hash: reportQueryJSON?.hash,
                    sortBy: reportQueryJSON?.sortBy,
                    sortOrder: reportQueryJSON?.sortOrder,
                },
            });
        });

        // When the page renders them
        renderPage(reportQuery);
        await act(async () => {
            jest.runAllTimers();
        });

        // Then the column width budget reads the same date width the rows draw, since with resizable columns any
        // difference overflows the row and pushes the Action button into the trailing caret
        const columnSizeOptions = mockRenderExpenseReportSearchView.mock.lastCall?.[0].columnSizeOptions;
        const StyleUtils = createStyleUtils(defaultTheme, styles(defaultTheme));
        expect(columnSizeOptions).toBeDefined();
        expect(StyleUtils.getReportTableColumnStyles(CONST.SEARCH.TABLE_COLUMNS.DATE, columnSizeOptions).width).toBe(variables.w80);
    });

    it('resets the shared video player only once a wide preloaded tab is opened', async () => {
        // Given a wide layout, where Search resets the shared video player on mount, and the idle preload building the tab hidden
        mockUseResponsiveLayout.mockReturnValue(createMock<ReturnType<typeof useResponsiveLayout>>({shouldUseNarrowLayout: false, isSmallScreenWidth: false}));
        const page = renderPage(undefined, true);
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        // Then a video the user is watching in the visible report keeps playing
        expect(mockResetVideoPlayerData).not.toHaveBeenCalled();

        // When the user opens the tab
        page.rerender(getSearchPage(undefined, false));
        await act(async () => {
            jest.advanceTimersByTime(0);
        });

        // Then the player is reset once, as on any other wide visit to Search
        expect(mockResetVideoPlayerData).toHaveBeenCalledTimes(1);
    });

    describe('bill search beta gating', () => {
        const BILL_QUERY = 'type:bill';

        it('shows the invalid search error and skips fetching when newDotBillPay is off', async () => {
            // Given a user without the newDotBillPay beta opening /search?q=type:bill
            mockSearchQueryParam.mockReturnValue(BILL_QUERY);
            await act(async () => {
                await Onyx.set(ONYXKEYS.BETAS, []);
            });

            // When the Search page renders
            renderPage(BILL_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });

            // Then Search does not request bill results from Auth and shows the invalid search error instead
            expect(mockSearch).not.toHaveBeenCalled();
            expect(screen.getByText("That search isn't valid. Try adjusting your search criteria.")).toBeOnTheScreen();
        });

        it('hides cached bill rows and shows the invalid search error when newDotBillPay is turned off', async () => {
            // Given a cached type:bill snapshot left in Onyx after the user loses the newDotBillPay beta
            const billQueryJSON = SearchQueryUtils.buildSearchQueryJSON(BILL_QUERY);
            expect(billQueryJSON).toBeDefined();
            if (!billQueryJSON) {
                return;
            }
            const reportSnapshot = getExpenseSnapshot(false);
            const billSnapshot: SearchResults = {
                ...reportSnapshot,
                search: {
                    ...reportSnapshot.search,
                    type: CONST.SEARCH.DATA_TYPES.BILL,
                    hash: billQueryJSON.hash,
                    sortBy: billQueryJSON.sortBy,
                    sortOrder: billQueryJSON.sortOrder,
                    hasResults: true,
                },
                data: {
                    ...reportSnapshot.data,
                    [`${ONYXKEYS.COLLECTION.REPORT}9001`]: createMock<Report>({
                        reportID: '9001',
                        type: CONST.REPORT.TYPE.BILL,
                        stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                        statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                    }),
                },
            };
            mockSearchQueryParam.mockReturnValue(BILL_QUERY);
            await act(async () => {
                await Onyx.set(ONYXKEYS.BETAS, []);
                await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${billQueryJSON?.hash}`, billSnapshot);
            });

            // When the Search page renders
            renderPage(BILL_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });

            // Then the cached bill rows are not rendered and the invalid search error is shown instead
            expect(mockRenderExpenseReportSearchView).not.toHaveBeenCalled();
            expect(screen.getByText("That search isn't valid. Try adjusting your search criteria.")).toBeOnTheScreen();
        });

        it('fetches type:bill results once newDotBillPay is enabled', async () => {
            // Given a user with the newDotBillPay beta opening /search?q=type:bill
            mockSearchQueryParam.mockReturnValue(BILL_QUERY);
            await act(async () => {
                await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.NEW_DOT_BILL_PAY]);
            });

            // When the Search page renders
            renderPage(BILL_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });

            // Then Search requests bill results normally and does not show the invalid search error
            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({queryJSON: expect.objectContaining({type: CONST.SEARCH.DATA_TYPES.BILL})}));
            expect(screen.queryByText("That search isn't valid. Try adjusting your search criteria.")).not.toBeOnTheScreen();
        });

        it('waits for betas to load before requesting a type:bill search', async () => {
            // Given betas have not loaded yet when /search?q=type:bill opens
            mockSearchQueryParam.mockReturnValue(BILL_QUERY);
            await act(async () => {
                await Onyx.set(ONYXKEYS.BETAS, null);
            });

            // When the Search page renders before betas arrive
            renderPage(BILL_QUERY);
            await act(async () => {
                jest.runAllTimers();
            });

            // Then Search neither queries Auth nor flashes the invalid search error yet
            expect(mockSearch).not.toHaveBeenCalled();
            expect(screen.queryByText("That search isn't valid. Try adjusting your search criteria.")).not.toBeOnTheScreen();

            // When betas finish loading with newDotBillPay enabled
            await act(async () => {
                await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.NEW_DOT_BILL_PAY]);
            });
            await act(async () => {
                jest.runAllTimers();
            });

            // Then Search requests the bill results
            expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({queryJSON: expect.objectContaining({type: CONST.SEARCH.DATA_TYPES.BILL})}));
        });

        it('renders without crashing when the query includes more than one type', async () => {
            // Given a wide Search page opened with a query that has more than one type, where the parser returns an array
            const multiTypeQuery = 'type:expense,invoice';
            mockUseResponsiveLayout.mockReturnValue(createMock<ReturnType<typeof useResponsiveLayout>>({shouldUseNarrowLayout: false, isSmallScreenWidth: false}));
            mockSearchQueryParam.mockReturnValue(multiTypeQuery);
            await act(async () => {
                await Onyx.set(ONYXKEYS.BETAS, []);
            });

            // When the Search page renders
            renderPage(multiTypeQuery);
            await act(async () => {
                jest.runAllTimers();
            });

            // Then Search stays mounted and sends the query to Auth so Auth can return the invalid search error
            expect(mockSearch).toHaveBeenCalledWith(
                expect.objectContaining({
                    queryJSON: expect.objectContaining({type: [CONST.SEARCH.DATA_TYPES.EXPENSE, CONST.SEARCH.DATA_TYPES.INVOICE]}),
                }),
            );
        });
    });
});
