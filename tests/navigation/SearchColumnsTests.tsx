/** Changes the visible columns of the real Spend page through real navigation. The server never answers, so every test sees what the user sees while the search runs. */
import {act, fireEvent, render, screen} from '@testing-library/react-native';

import type ColumnsSettingsList from '@components/ColumnsSettingsList';
import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import FullScreenBlockingViewContextProvider from '@components/FullScreenBlockingViewContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {SearchContextProvider} from '@components/Search/SearchContextProvider';
import type BaseSearchListProps from '@components/Search/SearchList/BaseSearchList/types';
import type * as UseSearchListFocusModule from '@components/Search/SearchList/BaseSearchList/useSearchListFocus.web';
import type {SearchCustomColumnIds} from '@components/Search/types';
import MockText from '@components/Text';
import {PlaybackContextProvider} from '@components/VideoPlayerContexts/PlaybackContext';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import {READ_COMMANDS} from '@libs/API/types';
import createRootStackNavigator from '@libs/Navigation/AppNavigator/createRootStackNavigator';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {AuthScreensParamList, RightModalNavigatorParamList, SearchFullscreenNavigatorParamList, TabNavigatorParamList} from '@libs/Navigation/types';
import {setHasRadio} from '@libs/NetworkState';
import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import {markQueryAsRefinement} from '@libs/SearchQueryRefinement';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import SearchColumnsPage from '@pages/Search/SearchColumnsPage';
import SearchPage from '@pages/Search/SearchPage';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Policy, SearchResults} from '@src/types/onyx';
import type {SearchReport, SearchTransaction} from '@src/types/onyx/SearchResults';

import type React from 'react';
import type {LayoutChangeEvent} from 'react-native';

import {PortalProvider} from '@gorhom/portal';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {NavigationContainer, StackActions} from '@react-navigation/native';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import {getViewPrototype} from '../utils/ReactNativeMockUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useResponsiveLayout', () => jest.fn());

// FlashList never lays out in tests, so this list says what it shows and reports its layout itself.
const mockSentryLabel = CONST.SENTRY_LABEL.TEST.LABEL;
const mockMountList = jest.fn();
const mockScrollToOffset = jest.fn();
const mockListMethods = createMock<NonNullable<BaseSearchListProps['ref']['current']>>({scrollToIndex: jest.fn(), scrollToOffset: mockScrollToOffset, getAbsoluteLastScrollOffset: () => 0});
const mockLayoutEvent = createMock<LayoutChangeEvent>({});
jest.mock('@components/Search/SearchList/BaseSearchList', () => {
    const {useEffect} = jest.requireActual<typeof React>('react');
    const {default: useSearchListFocus} = jest.requireActual<typeof UseSearchListFocusModule>('@components/Search/SearchList/BaseSearchList/useSearchListFocus.web');
    function MockBaseSearchList(props: BaseSearchListProps) {
        const {data, columns, ref, renderItem, onLayout, selectionTopBar, onEndReached} = props;
        const {getOnFocus} = useSearchListFocus(props);
        useEffect(() => {
            mockMountList();
            // eslint-disable-next-line no-param-reassign -- FlashList fills this ref too
            ref.current = mockListMethods;
            onLayout?.(mockLayoutEvent);
            // eslint-disable-next-line react-hooks/exhaustive-deps -- only for the first layout
        }, []);
        return (
            <>
                {selectionTopBar}
                <MockText
                    onPress={() => onEndReached?.()}
                    sentryLabel={mockSentryLabel}
                >
                    Scroll to the end
                </MockText>
                <MockText>{`${data.length} rows: ${columns.join(', ')}`}</MockText>
                {data.slice(0, 1).map((item) => renderItem(item, 0, getOnFocus(0)))}
            </>
        );
    }
    return {__esModule: true, default: MockBaseSearchList};
});

const mockColumnsToSave: {current: SearchCustomColumnIds[]} = {current: []};
jest.mock('@components/ColumnsSettingsList', () => ({onSave, currentColumns}: Pick<React.ComponentProps<typeof ColumnsSettingsList>, 'onSave' | 'currentColumns'>) => (
    <>
        <MockText>{`Ticked: ${currentColumns.join(', ')}`}</MockText>
        <MockText
            onPress={() => onSave(mockColumnsToSave.current)}
            sentryLabel={mockSentryLabel}
        >
            Save columns
        </MockText>
    </>
));

const {TABLE_COLUMNS, SEARCH_KEYS} = CONST.SEARCH;
const ACCOUNT_ID = 1;
const EMAIL = 'submitter@expensify.com';
const POLICY_ID = 'A1';
const SAVED_VIEW_ID = '1';

const RootStack = createRootStackNavigator<AuthScreensParamList>();
const Tab = createBottomTabNavigator<TabNavigatorParamList>();
const SearchStack = createPlatformStackNavigator<SearchFullscreenNavigatorParamList>();
const RightModalStack = createPlatformStackNavigator<RightModalNavigatorParamList>();

function TestSearchNavigator() {
    return (
        <SearchStack.Navigator defaultCentralScreen={SCREENS.SEARCH.ROOT}>
            <SearchStack.Screen
                name={SCREENS.SEARCH.ROOT}
                component={SearchPage}
            />
        </SearchStack.Navigator>
    );
}

function TestTabNavigator() {
    return (
        <Tab.Navigator>
            <Tab.Screen
                name={NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR}
                component={TestSearchNavigator}
            />
        </Tab.Navigator>
    );
}

function TestRightModalNavigator() {
    return (
        <RightModalStack.Navigator>
            <RightModalStack.Screen
                name={SCREENS.RIGHT_MODAL.SEARCH_COLUMNS}
                component={SearchColumnsPage}
            />
        </RightModalStack.Navigator>
    );
}

/** Stores results under their search, as an answer of the server does. */
async function storeSearchResults(searchResults: SearchResults) {
    await act(() => Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${searchResults.search.hash}`, searchResults));
}

/** Stores live reports that the Submit list shows, which doesn't show the results that the server sent. */
async function storeSubmitList(reports: SearchResults['data']) {
    await Onyx.multiSet({
        ...reports,
        [`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`]: createMock<Policy>({id: POLICY_ID, type: CONST.POLICY.TYPE.CORPORATE, role: CONST.POLICY.ROLE.USER}),
        [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[ACCOUNT_ID]: {accountID: ACCOUNT_ID, login: EMAIL}},
    });
}

/** Opens Spend on a search whose results are already stored. */
async function openSpend(searchResults: SearchResults, params: SearchFullscreenNavigatorParamList[typeof SCREENS.SEARCH.ROOT]) {
    await storeSearchResults(searchResults);
    render(
        <NavigationContainer
            ref={navigationRef}
            initialState={{
                routes: [
                    {
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {routes: [{name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, state: {routes: [{name: SCREENS.SEARCH.ROOT, params}]}}]},
                    },
                ],
            }}
        >
            <ComposeProviders
                components={[
                    OnyxListItemProvider,
                    CurrentUserPersonalDetailsProvider,
                    LocaleContextProvider,
                    PlaybackContextProvider,
                    FullScreenBlockingViewContextProvider,
                    PortalProvider,
                    ModalProvider,
                    SearchContextProvider,
                ]}
            >
                <RootStack.Navigator>
                    <RootStack.Screen
                        name={NAVIGATORS.TAB_NAVIGATOR}
                        component={TestTabNavigator}
                    />
                    <RootStack.Screen
                        name={NAVIGATORS.RIGHT_MODAL_NAVIGATOR}
                        component={TestRightModalNavigator}
                    />
                </RootStack.Navigator>
            </ComposeProviders>
        </NavigationContainer>,
    );
    await waitForBatchedUpdatesWithAct();
    await waitForBatchedUpdatesWithAct();
}

/** Opens the Columns page over Spend and saves these columns. */
async function saveColumns(columns: SearchCustomColumnIds[]) {
    act(() => navigationRef.dispatch(StackActions.push(NAVIGATORS.RIGHT_MODAL_NAVIGATOR, {screen: SCREENS.RIGHT_MODAL.SEARCH_COLUMNS})));
    await waitForBatchedUpdatesWithAct();
    mockMountList.mockClear();
    mockScrollToOffset.mockClear();
    mockColumnsToSave.current = columns;
    fireEvent.press(screen.getByText('Save columns'));
    await waitForBatchedUpdatesWithAct();
}

async function pressColumnMenuItem(columnLabel: string, item: string) {
    fireEvent.press(screen.getByLabelText(`${columnLabel} column options`));
    await waitForBatchedUpdatesWithAct();
    fireEvent.press(screen.UNSAFE_getByProps({role: CONST.ROLE.MENUITEM, title: item}));
    await waitForBatchedUpdatesWithAct();
}

const hideStatusFromItsMenu = () => pressColumnMenuItem('Status', 'Hide column');

function getQueryJSON(query: string) {
    const queryJSON = buildSearchQueryJSON(query);
    if (!queryJSON) {
        throw new Error(`Unparseable query: ${query}`);
    }
    return queryJSON;
}

/** The results the server sent for a query, one expense per report. It only sends `declined` when the Rejected column is asked for. */
function getSearchResults(query: string, rowCount = 3, declined?: boolean): SearchResults {
    const {type, hash, sortBy, sortOrder} = getQueryJSON(query);
    const data = createMock<SearchResults['data']>({});
    for (let index = 1; index <= rowCount; index++) {
        const id = String(index);
        data[`${ONYXKEYS.COLLECTION.REPORT}${id}`] = createMock<SearchReport>({
            reportID: id,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: ACCOUNT_ID,
            reportName: 'Expense Report',
            policyID: POLICY_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            total: -5000,
            currency: CONST.CURRENCY.USD,
            declined,
        });
        data[`${ONYXKEYS.COLLECTION.TRANSACTION}${id}`] = createMock<SearchTransaction>({
            transactionID: id,
            reportID: id,
            merchant: 'Coffee',
            amount: -5000,
            currency: CONST.CURRENCY.USD,
            created: '2026-12-21',
            declined,
        });
    }
    return {
        data,
        search: {type, hash, sortBy, sortOrder, offset: 0, hasMoreResults: false, hasResults: true, isLoading: false, state: CONST.SEARCH.SNAPSHOT_STATE.LOADED},
    };
}

/** The Spend screens on the stack, the one on screen last. Back leaves Spend when there is only one. */
function getSpendRoutes() {
    const tabState = navigationRef.getRootState().routes.findLast((route) => route.name === NAVIGATORS.TAB_NAVIGATOR)?.state;
    return tabState?.routes.find((route) => route.name === NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR)?.state?.routes ?? [];
}

function getShownQueryJSON() {
    const params = getSpendRoutes().at(-1)?.params;
    return getQueryJSON(params && 'q' in params ? String(params.q) : '');
}

/** The search keys the server was asked for, oldest first. */
function getRequestedHashes() {
    return TestHelper.getFetchMockCalls(READ_COMMANDS.SEARCH).map(([, options]) => Number(options?.body instanceof FormData && options.body.get('hash')));
}

/** The rows that the arrow keys are on, which is one at most. */
async function getFocusedRows() {
    const rowFocus = await Onyx.get(ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_ROW_FOCUS);
    return Object.values(rowFocus ?? {}).filter(Boolean);
}

const mockFetch = TestHelper.setupGlobalFetchMock();

describe('Changing the columns in Spend', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        // A column's menu measures its heading and orders its items by their position, which jest's View doesn't support
        getViewPrototype().getBoundingClientRect = () => createMock<DOMRect>({x: 0, y: 0, width: 0, height: 0});
        getViewPrototype().compareDocumentPosition = () => 0;
    });

    afterAll(() => {
        Reflect.deleteProperty(getViewPrototype(), 'getBoundingClientRect');
        Reflect.deleteProperty(getViewPrototype(), 'compareDocumentPosition');
    });

    beforeEach(async () => {
        jest.mocked(useResponsiveLayout).mockReturnValue({
            ...CONST.NAVIGATION_TESTS.DEFAULT_USE_RESPONSIVE_LAYOUT_VALUE,
            shouldUseNarrowLayout: false,
            isSmallScreenWidth: false,
            isLargeScreenWidth: true,
        });
        await Onyx.clear();
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: {accountID: ACCOUNT_ID, email: EMAIL, authToken: 'token'},
            [ONYXKEYS.NVP_PREFERRED_LOCALE]: CONST.LOCALES.EN,
            [ONYXKEYS.IS_LOADING_APP]: false,
            [ONYXKEYS.BETAS]: [CONST.BETAS.PINNABLE_TABLE_COLUMNS],
        });
        mockFetch.mockClear();
        mockFetch.pause();
    });

    afterEach(async () => {
        screen.unmount();
        setHasRadio(true);
        await act(() => mockFetch.resume());
    });

    it.each([
        {table: 'Expenses'},
        {table: 'a saved view', query: 'type:expense merchant:Coffee', searchKey: savedSearchIDToSearchKey(SAVED_VIEW_ID)},
        {
            table: 'Reports',
            query: 'type:expense-report',
            searchKey: SEARCH_KEYS.REPORTS,
            columns: [TABLE_COLUMNS.DATE, TABLE_COLUMNS.TITLE, TABLE_COLUMNS.TOTAL],
            shownColumns: 'date, title, total',
        },
        // The server doesn't support this sort, so it answered in date order
        {table: 'Expenses sorted by Submitter user ID', query: `type:expense sort-by:${TABLE_COLUMNS.SUBMITTER_USER_ID}`, storedSearch: {sortBy: TABLE_COLUMNS.DATE}},
        // Page two was asked for with the old columns, so its answer never ends the loading of the new ones
        {table: 'Expenses while page two loads', storedSearch: {offset: CONST.SEARCH.RESULTS_PAGE_SIZE, isLoading: true, state: CONST.SEARCH.SNAPSHOT_STATE.LOADING}},
        // The refresh that failed when the connection dropped left its error on the results
        {table: 'Expenses after the connection dropped', isOffline: true, errors: {error: 'Something went wrong'}},
    ])(
        'keeps the table on screen when the Columns page saves: $table',
        async ({
            query = 'type:expense',
            searchKey = SEARCH_KEYS.EXPENSES,
            isOffline,
            errors,
            storedSearch,
            columns = [TABLE_COLUMNS.MERCHANT, TABLE_COLUMNS.TOTAL_AMOUNT],
            shownColumns = 'type, merchant, amount',
        }) => {
            // Given a table on screen
            const searchResults = getSearchResults(query);
            setHasRadio(!isOffline);
            await Onyx.set(ONYXKEYS.SAVED_SEARCHES, {[SAVED_VIEW_ID]: {name: 'My view', query}});
            await openSpend({...searchResults, errors, search: {...searchResults.search, ...storedSearch}}, {q: query, searchKey, name: 'My view'});
            const [openRoute] = getSpendRoutes();

            // When other columns are saved, and the server hasn't answered yet
            await saveColumns(columns);

            // Then the rows stay on screen with the new columns, because they are the same results
            expect(screen.getByText(`3 rows: ${shownColumns}`)).toBeOnTheScreen();

            // Then it's still the same Spend screen, so Back leaves Spend as it does after a sort, and a saved view stays selected
            const {hash, inputQuery} = getShownQueryJSON();
            expect(getSpendRoutes()).toEqual([{...openRoute, params: {...openRoute.params, q: inputQuery, rawQuery: undefined}}]);
            expect(navigationRef.getRootState().routes.map((route) => route.name)).toEqual([NAVIGATORS.TAB_NAVIGATOR]);

            // Then the search still goes out once there is a connection, because the server only sends some values when their column is asked for
            act(() => setHasRadio(true));
            await waitForBatchedUpdatesWithAct();
            expect(getRequestedHashes().filter((requestedHash) => requestedHash === hash)).toHaveLength(1);
        },
    );

    it('asks for the values of a new column when the connection comes back while another page covers Spend', async () => {
        // Given Rejected was added offline, so its values still have to come from the server
        const query = 'type:expense';
        setHasRadio(false);
        await openSpend(getSearchResults(query, 1), {q: query, searchKey: SEARCH_KEYS.EXPENSES});
        await saveColumns([TABLE_COLUMNS.MERCHANT, TABLE_COLUMNS.DECLINED, TABLE_COLUMNS.TOTAL_AMOUNT]);
        const {hash} = getShownQueryJSON();

        // When the connection comes back while the Columns page is open over Spend
        act(() => navigationRef.dispatch(StackActions.push(NAVIGATORS.RIGHT_MODAL_NAVIGATOR, {screen: SCREENS.RIGHT_MODAL.SEARCH_COLUMNS})));
        await waitForBatchedUpdatesWithAct();
        act(() => setHasRadio(true));
        await waitForBatchedUpdatesWithAct();

        // Then the search goes out, because closing that page doesn't send it and the cells would stay empty
        expect(getRequestedHashes().filter((requestedHash) => requestedHash === hash)).toHaveLength(1);
    });

    it('does not replace the table with an old error when the connection comes back', async () => {
        // Given an offline table whose last refresh failed because the connection dropped, and other columns saved since
        const query = 'type:expense';
        const searchResults = getSearchResults(query);
        setHasRadio(false);
        await openSpend(
            {...searchResults, errors: {error: 'Something went wrong'}, search: {...searchResults.search, responseJsonCode: CONST.JSON_CODE.NO_RESPONSE}},
            {q: query, searchKey: SEARCH_KEYS.EXPENSES},
        );
        await saveColumns([TABLE_COLUMNS.MERCHANT, TABLE_COLUMNS.TOTAL_AMOUNT]);

        // When the connection comes back
        mockMountList.mockClear();
        act(() => setHasRadio(true));
        await waitForBatchedUpdatesWithAct();

        // Then the same table stays, because no search with these columns has failed
        expect(screen.getByText('3 rows: type, merchant, amount')).toBeOnTheScreen();
        expect(mockMountList).not.toHaveBeenCalled();
    });

    it.each([
        {table: 'Expenses', query: 'type:expense', searchKey: SEARCH_KEYS.EXPENSES, columns: [TABLE_COLUMNS.MERCHANT, TABLE_COLUMNS.DECLINED, TABLE_COLUMNS.TOTAL_AMOUNT], rowText: 'Coffee'},
        {
            table: 'Reports',
            query: 'type:expense-report',
            searchKey: SEARCH_KEYS.REPORTS,
            columns: [TABLE_COLUMNS.TITLE, TABLE_COLUMNS.DECLINED, TABLE_COLUMNS.TOTAL],
            rowText: 'Expense Report',
        },
    ])('leaves the Rejected cell empty until the server sends its value: $table', async ({query, searchKey, columns, rowText}) => {
        // Given a table without the Rejected column, so the server hasn't sent whether the row was rejected
        await openSpend(getSearchResults(query, 1), {q: query, searchKey});

        // When Rejected is added
        await saveColumns(columns);

        // Then the row doesn't say that it wasn't rejected, because that isn't known yet
        expect(screen.getByText(rowText)).toBeOnTheScreen();
        expect(screen.queryByText('No')).not.toBeOnTheScreen();

        // When the server answers that it was rejected
        mockMountList.mockClear();
        await storeSearchResults(getSearchResults(getShownQueryJSON().inputQuery, 1, true));

        // Then the same table fills the cell in
        expect(screen.getByText('Yes')).toBeOnTheScreen();
        expect(mockMountList).not.toHaveBeenCalled();
    });

    it('shows the results that are already stored for the new columns', async () => {
        // Given an earlier visit with the Rejected column, which stored that the expense was rejected, and a table without that column now
        const query = 'type:expense';
        await storeSearchResults(getSearchResults(`${query} columns:merchant,declined,amount`, 1, true));
        await openSpend(getSearchResults(query, 1), {q: query, searchKey: SEARCH_KEYS.EXPENSES});

        // When Rejected is shown again, and the server hasn't answered yet
        await saveColumns([TABLE_COLUMNS.MERCHANT, TABLE_COLUMNS.DECLINED, TABLE_COLUMNS.TOTAL_AMOUNT]);

        // Then the stored value shows at once, instead of being replaced by the results that don't have it
        expect(screen.getByText('Yes')).toBeOnTheScreen();
    });

    it('shows the rows on screen when the new columns only have older rows that the server never sent for them', async () => {
        // Given an offline table whose rows were kept for other columns before going back to the first ones
        const query = 'type:expense columns:date,merchant,amount';
        const columnsWithoutDate = [TABLE_COLUMNS.MERCHANT, TABLE_COLUMNS.TOTAL_AMOUNT];
        setHasRadio(false);
        await openSpend(getSearchResults(query, 1), {q: query, searchKey: SEARCH_KEYS.EXPENSES});
        await saveColumns(columnsWithoutDate);
        await saveColumns([TABLE_COLUMNS.DATE, ...columnsWithoutDate]);

        // Given the server sends a second expense for the first columns before the connection drops again
        await storeSearchResults(getSearchResults(query, 2));

        // When the other columns are shown again
        await saveColumns(columnsWithoutDate);

        // Then both expenses stay, because the older rows were only kept until the server answers for these columns
        expect(screen.getByText('2 rows: type, merchant, amount')).toBeOnTheScreen();
    });

    it('keeps the rows when only a new expense is stored for the new columns', async () => {
        // Given a new expense, which is stored right away for the default columns, although the server never answered a search for them
        const query = 'type:expense columns:merchant,amount';
        const {data, search} = getSearchResults('type:expense', 1);
        await storeSearchResults({data, search: {...search, state: undefined}});
        await openSpend(getSearchResults(query), {q: query, searchKey: SEARCH_KEYS.EXPENSES});

        // When the columns are reset to the default ones
        await saveColumns([]);

        // Then the rows on screen stay, instead of shrinking to the new expense
        expect(screen.getByText(/^3 rows: /)).toBeOnTheScreen();
    });

    it('does not show the rows of a filter that the Columns page lost', async () => {
        // Given a search for a category whose data hasn't loaded, so the filters form that the Columns page saves doesn't hold the filter
        const query = 'type:expense category:Travel';
        await openSpend(getSearchResults(query), {q: query, searchKey: SEARCH_KEYS.EXPENSES});

        // When other columns are saved
        await saveColumns([TABLE_COLUMNS.MERCHANT, TABLE_COLUMNS.TOTAL_AMOUNT]);

        // Then the search without the filter waits for its own answer, because the rows on screen would be the wrong ones
        expect(getShownQueryJSON().flatFilters).toHaveLength(0);
        expect(screen.queryByText(/rows: /)).not.toBeOnTheScreen();
    });

    it.each([
        {
            way: 'saved on the Columns page',
            changeColumns: () => saveColumns([TABLE_COLUMNS.DATE, TABLE_COLUMNS.TITLE, TABLE_COLUMNS.TOTAL]),
            shownRows: '1 rows: date, title, total',
        },
        {way: 'hidden from its menu', changeColumns: hideStatusFromItsMenu, shownRows: /^1 rows: (?!.*status)/},
    ])('does not store the live reports of a to-do list as search results when a column is $way', async ({changeColumns, shownRows}) => {
        // Given the Submit list, which shows the live reports instead of the results that the server sent
        const query = `type:expense-report action:submit from:${ACCOUNT_ID}`;
        const {data, search} = getSearchResults(query, 1);
        await storeSubmitList(data);
        await openSpend({data: createMock<SearchResults['data']>({}), search}, {q: query, searchKey: SEARCH_KEYS.SUBMIT});

        // When its columns change, and the server hasn't answered yet
        await changeColumns();

        // Then the list still shows the live report, and nothing is stored as if the server had sent it
        expect(screen.getByText(shownRows)).toBeOnTheScreen();
        const storedResults = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${getShownQueryJSON().hash}`);
        expect(storedResults?.data).toBeUndefined();
    });

    it('says No for an expense that the answer of the server has no Rejected value for', async () => {
        // Given the server answered for a table with Rejected, and an expense without that value, as one that was created since
        const query = 'type:expense columns:merchant,declined,amount';

        // When the table is opened
        await openSpend(getSearchResults(query, 1), {q: query, searchKey: SEARCH_KEYS.EXPENSES});

        // Then the cell isn't left empty, because no answer is on its way that would fill it in
        expect(screen.getByText('No')).toBeOnTheScreen();
    });

    it('keeps the rows when the server once had none for the new columns', async () => {
        // Given an old answer without any rows for other columns, and a table that has rows since, offline
        const query = 'type:expense';
        await storeSearchResults(getSearchResults(`${query} columns:merchant,amount`, 0));
        setHasRadio(false);
        await openSpend(getSearchResults(query), {q: query, searchKey: SEARCH_KEYS.EXPENSES});

        // When those columns are saved
        await saveColumns([TABLE_COLUMNS.MERCHANT, TABLE_COLUMNS.TOTAL_AMOUNT]);

        // Then the rows stay, instead of making room for the offline message
        expect(screen.getByText('3 rows: type, merchant, amount')).toBeOnTheScreen();
    });

    it.each([
        {declined: true, cell: 'Yes'},
        // An expense report that was never rejected can come back without the value
        {declined: undefined, cell: 'No'},
    ])('leaves the Rejected cell of a to-do list empty until the server answers, then says $cell', async ({declined, cell}) => {
        // Given the Submit list, whose live report doesn't say yet whether it was rejected
        const query = `type:expense-report action:submit from:${ACCOUNT_ID}`;
        const {data, search} = getSearchResults(query, 1);
        await storeSubmitList(data);
        await openSpend({data: createMock<SearchResults['data']>({}), search}, {q: query, searchKey: SEARCH_KEYS.SUBMIT});

        // When Rejected is added
        await saveColumns([TABLE_COLUMNS.TITLE, TABLE_COLUMNS.DECLINED, TABLE_COLUMNS.TOTAL]);

        // Then the row doesn't say that it wasn't rejected, because that isn't known yet
        expect(screen.getByText(/^1 rows: .*declined/)).toBeOnTheScreen();
        expect(screen.queryByText('No')).not.toBeOnTheScreen();

        // When the server answers, which also updates the live report
        const {inputQuery} = getShownQueryJSON();
        await act(() => storeSubmitList(getSearchResults(inputQuery, 1, declined).data));
        await storeSearchResults({data: createMock<SearchResults['data']>({}), search: getSearchResults(inputQuery).search});

        // Then the cell has its value
        expect(screen.getByText(cell)).toBeOnTheScreen();
    });

    it('keeps the scroll position of a to-do list with more than one page', async () => {
        // Given the Submit list with more live reports than one page of a search holds
        const query = `type:expense-report action:submit from:${ACCOUNT_ID}`;
        const rowCount = CONST.SEARCH.RESULTS_PAGE_SIZE + 1;
        const {data, search} = getSearchResults(query, rowCount);
        await storeSubmitList(data);
        await openSpend({data: createMock<SearchResults['data']>({}), search: {...search, offset: CONST.SEARCH.RESULTS_PAGE_SIZE}}, {q: query, searchKey: SEARCH_KEYS.SUBMIT});

        // When other columns are saved
        await saveColumns([TABLE_COLUMNS.DATE, TABLE_COLUMNS.TITLE, TABLE_COLUMNS.TOTAL]);

        // Then the list doesn't move, because the server's first page doesn't replace its live rows
        expect(screen.getByText(/ rows: date, title, total$/)).toBeOnTheScreen();
        expect(mockScrollToOffset).not.toHaveBeenCalled();
    });

    it('keeps the table on screen when a column is hidden from the menu of its heading', async () => {
        // Given the Expenses table on screen
        const query = 'type:expense';
        await openSpend(getSearchResults(query), {q: query, searchKey: SEARCH_KEYS.EXPENSES});
        const [openRoute] = getSpendRoutes();
        mockMountList.mockClear();

        // When Status is hidden from its menu, and the server doesn't answer yet
        await hideStatusFromItsMenu();

        // Then the same table on the same Spend screen shows its rows without the column
        expect(screen.getByText('3 rows: receipt, type, date, merchant, amount')).toBeOnTheScreen();
        expect(mockMountList).not.toHaveBeenCalled();
        expect(getSpendRoutes().map((route) => route.key)).toEqual([openRoute.key]);
    });

    it.each([
        {way: 'saved on the Columns page', isOffline: true, changeColumns: () => saveColumns([TABLE_COLUMNS.MERCHANT, TABLE_COLUMNS.TOTAL_AMOUNT])},
        {way: 'hidden from its menu', isOffline: true, changeColumns: hideStatusFromItsMenu},
        {way: 'hidden from its menu', isOffline: false, changeColumns: hideStatusFromItsMenu},
    ])('keeps the rows when a column is $way before a sort has its own results, offline: $isOffline', async ({isOffline, changeColumns}) => {
        // Given the Expenses table sorted by Merchant, which still shows the rows of the previous sort because the server hasn't answered
        const query = 'type:expense';
        setHasRadio(!isOffline);
        await openSpend(getSearchResults(query), {q: query, searchKey: SEARCH_KEYS.EXPENSES});
        // The refresh that opening Spend sends has its answer
        await storeSearchResults(getSearchResults(query));
        await pressColumnMenuItem('Merchant', 'Sort ascending');
        expect(getShownQueryJSON().sortBy).toBe(TABLE_COLUMNS.MERCHANT);
        expect(screen.getByText(/^3 rows: .*status/)).toBeOnTheScreen();

        // When the columns change
        await changeColumns();

        // Then the rows stay with the new columns and the new sort, because they are what the table was showing
        expect(screen.getByText(/^3 rows: (?!.*status)/)).toBeOnTheScreen();
        expect(getShownQueryJSON().sortBy).toBe(TABLE_COLUMNS.MERCHANT);
    });

    it.each([
        {table: 'Expenses', query: 'type:expense', searchKey: SEARCH_KEYS.EXPENSES, dateLabel: 'Date'},
        {table: 'Reports', query: 'type:expense-report', searchKey: SEARCH_KEYS.REPORTS, dateLabel: 'Created'},
    ])('keeps the selected rows when a column is hidden, but not when the table is sorted: $table', async ({query, searchKey, dateLabel}) => {
        // Given a table with its row selected
        await openSpend(getSearchResults(query, 1), {q: query, searchKey});
        const getCheckedBoxes = () => screen.queryAllByRole(CONST.ROLE.CHECKBOX, {checked: true});
        fireEvent.press(screen.getAllByRole(CONST.ROLE.CHECKBOX).at(-1) ?? screen.root);
        await waitForBatchedUpdatesWithAct();
        const checkedCount = getCheckedBoxes().length;
        expect(checkedCount).toBeGreaterThan(0);

        // When Status is hidden from its menu
        await hideStatusFromItsMenu();

        // Then the row stays selected, because it is still on screen
        expect(getCheckedBoxes()).toHaveLength(checkedCount);

        // When the server answers with the same row
        await storeSearchResults(getSearchResults(getShownQueryJSON().inputQuery, 1));

        // Then it is still selected
        expect(getCheckedBoxes()).toHaveLength(checkedCount);

        // When the table is sorted
        await pressColumnMenuItem(dateLabel, 'Sort ascending');

        // Then nothing is selected, because another sort can bring other rows
        expect(getCheckedBoxes()).toHaveLength(0);
    });

    it('ticks the columns on screen when the Columns page opens before a sort has its own results', async () => {
        // Given an offline table whose Description column is only there because an expense has one, sorted by Merchant
        const query = 'type:expense';
        const {data, search} = getSearchResults(query, 1);
        const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}1` as const;
        setHasRadio(false);
        await openSpend(
            {search, data: {...data, [transactionKey]: createMock<SearchTransaction>({...data[transactionKey], comment: {comment: 'Team lunch'}})}},
            {q: query, searchKey: SEARCH_KEYS.EXPENSES},
        );
        await pressColumnMenuItem('Merchant', 'Sort ascending');
        expect(screen.getByText(/^1 rows: .*description/)).toBeOnTheScreen();

        // When the Columns page opens
        act(() => navigationRef.dispatch(StackActions.push(NAVIGATORS.RIGHT_MODAL_NAVIGATOR, {screen: SCREENS.RIGHT_MODAL.SEARCH_COLUMNS})));
        await waitForBatchedUpdatesWithAct();

        // Then Description is ticked, so saving another change doesn't take it off the table
        expect(screen.getByText(/^Ticked: .*description/)).toBeOnTheScreen();
    });

    it('keeps newer rows when the server answered for the new columns before they existed', async () => {
        // Given an offline table with three expenses, and an old answer for other columns that has only one of them
        const query = 'type:expense';
        setHasRadio(false);
        await storeSearchResults(getSearchResults(`${query} columns:merchant,amount`, 1));
        await openSpend(getSearchResults(query), {q: query, searchKey: SEARCH_KEYS.EXPENSES});

        // When those columns are saved
        await saveColumns([TABLE_COLUMNS.MERCHANT, TABLE_COLUMNS.TOTAL_AMOUNT]);

        // Then the newer expenses stay, because changing the columns doesn't change which rows match
        expect(screen.getByText('3 rows: type, merchant, amount')).toBeOnTheScreen();
    });

    it('asks for the Rejected values of a to-do list when the connection comes back while another page covers it', async () => {
        // Given Rejected was added offline to the Submit list
        const query = `type:expense-report action:submit from:${ACCOUNT_ID}`;
        const {data, search} = getSearchResults(query, 1);
        setHasRadio(false);
        await storeSubmitList(data);
        await openSpend({data: createMock<SearchResults['data']>({}), search}, {q: query, searchKey: SEARCH_KEYS.SUBMIT});
        await saveColumns([TABLE_COLUMNS.TITLE, TABLE_COLUMNS.DECLINED, TABLE_COLUMNS.TOTAL]);
        const {hash} = getShownQueryJSON();

        // When the connection comes back while the Columns page is open over Spend
        act(() => navigationRef.dispatch(StackActions.push(NAVIGATORS.RIGHT_MODAL_NAVIGATOR, {screen: SCREENS.RIGHT_MODAL.SEARCH_COLUMNS})));
        await waitForBatchedUpdatesWithAct();
        act(() => setHasRadio(true));
        await waitForBatchedUpdatesWithAct();

        // Then the search goes out, because closing that page doesn't send it and the cells would stay empty
        expect(getRequestedHashes().filter((requestedHash) => requestedHash === hash)).toHaveLength(1);
    });

    describe.each([
        {
            table: 'Expenses',
            query: 'type:expense',
            searchKey: SEARCH_KEYS.EXPENSES,
            columnsWithoutStatus: [TABLE_COLUMNS.RECEIPT, TABLE_COLUMNS.DATE, TABLE_COLUMNS.MERCHANT, TABLE_COLUMNS.TOTAL_AMOUNT],
            shownColumns: 'receipt, type, date, merchant, amount',
            rowText: 'Coffee',
        },
        {
            table: 'Reports',
            query: 'type:expense-report',
            searchKey: SEARCH_KEYS.REPORTS,
            columnsWithoutStatus: [TABLE_COLUMNS.AVATAR, TABLE_COLUMNS.DATE, TABLE_COLUMNS.TITLE, TABLE_COLUMNS.FROM, TABLE_COLUMNS.TO, TABLE_COLUMNS.TOTAL, TABLE_COLUMNS.ACTION],
            shownColumns: 'avatar, date, title, from, to, total, action',
            rowText: 'Expense Report',
        },
    ])('the scroll position of $table', ({query, searchKey, columnsWithoutStatus, shownColumns, rowText}) => {
        it('forgets the row that the arrow keys were on, because the stored results for the new columns can hold other rows', async () => {
            // Given a table with its first row focused
            await openSpend(getSearchResults(query, 1), {q: query, searchKey});
            fireEvent(screen.getByText(rowText), 'focus', {nativeEvent: {}});
            await waitForBatchedUpdatesWithAct();
            expect(await getFocusedRows()).toHaveLength(1);

            // When Status is hidden on the Columns page
            await saveColumns(columnsWithoutStatus);

            // Then no row is focused, so Enter can't open a report or expense that took its place
            expect(await getFocusedRows()).toHaveLength(0);
        });

        it.each([
            {rowCount: CONST.SEARCH.RESULTS_PAGE_SIZE, result: 'stays', isOffline: false, scrollCalls: []},
            // The answer only holds the first page, so the rows further down would disappear under the user
            {rowCount: CONST.SEARCH.RESULTS_PAGE_SIZE + 1, result: 'goes back to the top', isOffline: false, scrollCalls: [[{offset: 0, animated: false}]]},
            // No answer comes, so every row stays
            {rowCount: CONST.SEARCH.RESULTS_PAGE_SIZE + 1, result: 'stays', isOffline: true, scrollCalls: []},
        ])('$result when a column is hidden with $rowCount rows loaded, offline: $isOffline', async ({rowCount, isOffline, scrollCalls}) => {
            setHasRadio(!isOffline);

            // Given a table with its loaded rows
            await openSpend(getSearchResults(query, rowCount), {q: query, searchKey});

            // When Status is hidden on the Columns page
            await saveColumns(columnsWithoutStatus);

            // Then the same list shows the rows, and it only moves when the answer is going to be shorter than the list
            expect(screen.getByText(`${rowCount} rows: ${shownColumns}`)).toBeOnTheScreen();
            expect(mockMountList).not.toHaveBeenCalled();
            expect(mockScrollToOffset.mock.calls).toEqual(scrollCalls);
        });
    });
    describe('before and after the server answers for the new columns', () => {
        it.each([
            {
                change: 'the table is sorted',
                isOffline: true,
                changeSearch: async () => {
                    await pressColumnMenuItem('Merchant', 'Sort ascending');
                    expect(getShownQueryJSON().sortBy).toBe(TABLE_COLUMNS.MERCHANT);
                },
            },
            ...[true, false].map((isOffline) => ({
                change: 'a filter is added',
                isOffline,
                changeSearch: async () => {
                    // The filter bar marks its query and sets it on the same screen, see useUpdateFilterQuery
                    const filteredQuery = `${getShownQueryJSON().inputQuery} merchant:Coffee`;
                    markQueryAsRefinement(filteredQuery);
                    act(() => Navigation.setParams({q: filteredQuery, rawQuery: undefined}));
                    await waitForBatchedUpdatesWithAct();
                    expect(getShownQueryJSON().flatFilters).toHaveLength(1);
                },
            })),
        ])('leaves the Rejected cell empty when $change while its value is still on its way, offline: $isOffline', async ({isOffline, changeSearch}) => {
            // Given a table that Rejected was added to, whose values the server hasn't sent yet
            const query = 'type:expense';
            setHasRadio(!isOffline);
            await openSpend(getSearchResults(query, 1), {q: query, searchKey: SEARCH_KEYS.EXPENSES});
            await saveColumns([TABLE_COLUMNS.MERCHANT, TABLE_COLUMNS.DECLINED, TABLE_COLUMNS.TOTAL_AMOUNT]);
            expect(screen.getByText('Coffee')).toBeOnTheScreen();
            expect(screen.queryByText('No')).not.toBeOnTheScreen();

            // When the search changes, and the table keeps drawing the same rows because the new search has no answer yet
            await changeSearch();

            // Then the row still doesn't say that it wasn't rejected, because that still isn't known
            expect(screen.getByText('Coffee')).toBeOnTheScreen();
            expect(screen.queryByText('No')).not.toBeOnTheScreen();
        });

        it('keeps the Rejected value of a to-do list while its next page loads', async () => {
            // Given the Submit list with a full page of live reports and the Rejected column, which the server has answered for
            const query = `type:expense-report action:submit from:${ACCOUNT_ID} columns:title,declined,total`;
            const {data, search} = getSearchResults(query, CONST.SEARCH.RESULTS_PAGE_SIZE);
            await storeSubmitList(data);
            await openSpend({data: createMock<SearchResults['data']>({}), search}, {q: query, searchKey: SEARCH_KEYS.SUBMIT});
            await storeSearchResults({data: createMock<SearchResults['data']>({}), search: {...search, hasMoreResults: true}});
            expect(screen.getByText('No')).toBeOnTheScreen();

            // When the user scrolls to the end, which asks the server for the next page
            mockFetch.mockClear();
            fireEvent.press(screen.getByText('Scroll to the end'));
            await waitForBatchedUpdatesWithAct();
            expect(getRequestedHashes()).toHaveLength(1);

            // Then the cell keeps its value, because the answer for this report already arrived
            expect(screen.getByText('No')).toBeOnTheScreen();
        });

        it.each([{isOffline: true}, {isOffline: false}])('keeps a Rejected value that the server already sent when another column is hidden, offline: $isOffline', async ({isOffline}) => {
            // Given a table with Rejected that the server answered for, so the row is known not to be rejected
            const query = 'type:expense columns:merchant,declined,amount,status';
            setHasRadio(!isOffline);
            await openSpend(getSearchResults(query, 1), {q: query, searchKey: SEARCH_KEYS.EXPENSES});
            expect(screen.getByText('No')).toBeOnTheScreen();

            // When Status is hidden from its menu
            await hideStatusFromItsMenu();

            // Then the Rejected cell keeps its value, because it was already on screen
            expect(screen.getByText(/^1 rows: (?!.*status)/)).toBeOnTheScreen();
            expect(screen.getByText('No')).toBeOnTheScreen();
        });

        it('clears the selection when a saved search with the same filters and other columns is opened', async () => {
            // Given Expenses with its row selected, and a saved search that only differs by its columns and has its own stored results
            const query = 'type:expense';
            const savedQuery = 'type:expense columns:merchant,amount';
            await Onyx.set(ONYXKEYS.SAVED_SEARCHES, {[SAVED_VIEW_ID]: {name: 'My view', query: savedQuery}});
            await storeSearchResults(getSearchResults(savedQuery, 1));
            await openSpend(getSearchResults(query, 1), {q: query, searchKey: SEARCH_KEYS.EXPENSES});
            const getCheckedBoxes = () => screen.queryAllByRole(CONST.ROLE.CHECKBOX, {checked: true});
            fireEvent.press(screen.getAllByRole(CONST.ROLE.CHECKBOX).at(-1) ?? screen.root);
            await waitForBatchedUpdatesWithAct();
            expect(getCheckedBoxes().length).toBeGreaterThan(0);

            // When the saved search is opened the way SavedSearchList opens it
            act(() => Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query: savedQuery, name: 'My view', searchKey: savedSearchIDToSearchKey(SAVED_VIEW_ID)})));
            await waitForBatchedUpdatesWithAct();
            expect(getShownQueryJSON().columns).toEqual([TABLE_COLUMNS.MERCHANT, TABLE_COLUMNS.TOTAL_AMOUNT]);
            expect(screen.getByText('1 rows: type, merchant, amount')).toBeOnTheScreen();

            // Then nothing is selected, because it is another search
            expect(getCheckedBoxes()).toHaveLength(0);
        });

        it('keeps the rows when a column is hidden while a new filter still waits for its answer', async () => {
            // Given a table with a filter added from the filter bar, which keeps the rows until the server answers
            const query = 'type:expense';
            await openSpend(getSearchResults(query), {q: query, searchKey: SEARCH_KEYS.EXPENSES});
            const filteredQuery = `${query} merchant:Coffee`;
            markQueryAsRefinement(filteredQuery);
            act(() => Navigation.setParams({q: filteredQuery, rawQuery: undefined}));
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByText(/^3 rows: /)).toBeOnTheScreen();

            // When Status is hidden from its menu
            await hideStatusFromItsMenu();

            // Then the rows still stay until the server answers, because only the columns changed
            expect(getShownQueryJSON().columns).not.toContain(TABLE_COLUMNS.STATUS);
            expect(screen.getByText(/^3 rows: /)).toBeOnTheScreen();
        });

        it('keeps the rows when the table is sorted while the answer for new columns is still on its way', async () => {
            // Given a table whose columns just changed, so its rows are on screen while the search for the new columns runs
            const query = 'type:expense';
            await openSpend(getSearchResults(query, 1), {q: query, searchKey: SEARCH_KEYS.EXPENSES});
            await saveColumns([TABLE_COLUMNS.MERCHANT, TABLE_COLUMNS.TOTAL_AMOUNT]);
            expect(screen.getByText('1 rows: type, merchant, amount')).toBeOnTheScreen();

            // When the table is sorted before that answer arrives
            await pressColumnMenuItem('Merchant', 'Sort ascending');
            expect(getShownQueryJSON().sortBy).toBe(TABLE_COLUMNS.MERCHANT);

            // Then the rows stay, as they do after any other sort
            expect(screen.getByText('1 rows: type, merchant, amount')).toBeOnTheScreen();
        });
    });
});
