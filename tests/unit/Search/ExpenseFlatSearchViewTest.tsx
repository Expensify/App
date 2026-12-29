import {act, fireEvent, render, screen} from '@testing-library/react-native';

import {ActiveElementRoleContext} from '@components/ActiveElementRoleProvider';
import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScrollOffsetContextProvider from '@components/ScrollOffsetContextProvider';
import ExpenseFlatSearchView from '@components/Search/ExpenseFlatSearchView';
import type * as SearchContextDefinitionsModule from '@components/Search/SearchContextDefinitions';
import type BaseSearchList from '@components/Search/SearchList/BaseSearchList';
import type {SearchListItem} from '@components/Search/SearchList/ListItem/types';
import type {SearchColumnType, SearchQueryJSON} from '@components/Search/types';
import ThemeProvider from '@components/ThemeProvider';
import ThemeStylesProvider from '@components/ThemeStylesContextProvider';

import useKeyboardShortcut from '@hooks/useKeyboardShortcut';

import {setHasRadio} from '@libs/NetworkState';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {View, ViewProps} from 'react-native';

import React, {Profiler, useCallback, useMemo} from 'react';
import Onyx from 'react-native-onyx';

import * as TestHelper from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';
import wrapOnyxWithWaitForBatchedUpdates from '../../utils/wrapOnyxWithWaitForBatchedUpdates';

jest.mock('@hooks/useKeyboardShortcut');

// Exercise the web list's keyboard handling rather than the native list chosen by Jest's resolver.
jest.mock('@components/Search/SearchList/BaseSearchList', () => jest.requireActual<{default: typeof BaseSearchList}>('@components/Search/SearchList/BaseSearchList/index.web.tsx'));

jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: jest.fn((key: string) => key),
        numberFormat: jest.fn(),
    })),
);

jest.mock('@hooks/useNetwork', () =>
    jest.fn(() => ({
        isOffline: false,
    })),
);

jest.mock('@hooks/useKeyboardState', () => ({
    __esModule: true,
    default: jest.fn(() => ({isKeyboardShown: false, keyboardHeight: 0})),
}));

jest.mock('@hooks/useResponsiveLayout', () => ({
    __esModule: true,
    default: jest.fn(() => ({isSmallScreenWidth: false, isLargeScreenWidth: true, shouldUseNarrowLayout: false})),
}));

jest.mock('@hooks/useSafeAreaPaddings', () => ({
    __esModule: true,
    default: jest.fn(() => ({safeAreaPaddingBottomStyle: {}})),
}));

jest.mock('@hooks/useWindowDimensions', () => ({
    __esModule: true,
    default: jest.fn(() => ({windowWidth: 1200, windowHeight: 800})),
}));

jest.mock('@react-navigation/native', () => ({
    useFocusEffect: jest.fn((callback: () => void) => {
        queueMicrotask(() => callback());
        return () => {};
    }),
    useRoute: jest.fn(() => ({key: 'search-test-route'})),
    useIsFocused: () => true,
    createNavigationContainerRef: jest.fn(() => ({
        getCurrentRoute: jest.fn(),
        addListener: jest.fn(() => jest.fn()),
        removeListener: jest.fn(),
        isReady: jest.fn(() => true),
        getState: jest.fn(),
    })),
}));

jest.mock('@src/components/ConfirmedRoute.tsx');

// Capture each row's tap handler so the mobile-selection-mode toggle can be exercised without the heavy
// real TransactionListItem.
const mockRowSelect: Record<string, () => void> = {};
jest.mock('@components/Search/SearchList/ListItem/TransactionListItem', () => {
    const ReactLocal = jest.requireActual<typeof React>('react');
    const {View: RNView} = jest.requireActual<{View: typeof View}>('react-native');
    return {
        __esModule: true,
        default: (props: {item: SearchListItem; onSelectRow: (item: SearchListItem) => void; onFocus?: ViewProps['onFocus']}) => {
            mockRowSelect[props.item?.keyForList ?? ''] = () => props.onSelectRow?.(props.item);
            return ReactLocal.createElement(RNView, {testID: `row-${props.item?.keyForList ?? 'unknown'}`, onFocus: props.onFocus});
        },
    };
});

// Capture SelectionTopBar props so the selection-count math can be asserted directly.
type CapturedTopBarProps = {selectedItemsLength: number; totalItems: number; isSelectAllChecked: boolean | undefined};
const mockTopBar: {current: CapturedTopBarProps | null} = {current: null};
jest.mock('@components/Search/primitives/SelectionTopBar', () => ({
    __esModule: true,
    default: (props: CapturedTopBarProps) => {
        mockTopBar.current = {selectedItemsLength: props.selectedItemsLength, totalItems: props.totalItems, isSelectAllChecked: props.isSelectAllChecked};
        return null;
    },
}));

const mockToggle = jest.fn();
const mockToggleAll = jest.fn();
const mockSelectedTransactions: {current: Record<string, {isSelected: boolean}>} = {current: {}};
const mockCurrentSearchHash = {current: 0};
jest.mock('@components/Search/SearchContext', () => ({
    SearchShouldUseLiveDataContext: jest.requireActual<typeof SearchContextDefinitionsModule>('@components/Search/SearchContextDefinitions').SearchShouldUseLiveDataContext,
    useSearchRowSelectionActions: () => ({toggle: mockToggle, toggleAll: mockToggleAll}),
    useSearchSelectionContext: () => ({selectedTransactions: mockSelectedTransactions.current}),
    useSearchQueryContext: () => ({currentSearchKey: undefined, currentSearchHash: mockCurrentSearchHash.current}),
}));

function selectKeys(...keys: string[]): Record<string, {isSelected: boolean}> {
    return Object.fromEntries(keys.map((key) => [key, {isSelected: true}]));
}

// Counts rows whose AnimatedExitRow has a live FadeOutUp `exiting` animation. Each row's Animated.View always
// receives an `entering` prop (identifying the wrapper) and an `exiting` prop that is only non-null when armed.
function countArmedExitAnimations(root: ReturnType<typeof render>['UNSAFE_root']): number {
    return root.findAll((node) => typeof node.type !== 'string' && !!node.props && 'entering' in node.props && node.props.exiting != null).length;
}

const STABLE_QUERY_JSON: SearchQueryJSON = {
    hash: 0,
    recentSearchHash: 0,
    similarSearchHash: 0,
    groupBy: undefined,
    type: CONST.SEARCH.DATA_TYPES.EXPENSE,
    sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
    sortOrder: 'desc',
    view: CONST.SEARCH.VIEW.TABLE,
    flatFilters: [],
    inputQuery: '',
    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS, right: ''},
    columns: undefined,
    limit: undefined,
    rawFilterList: undefined,
};

const STABLE_COLUMNS: SearchColumnType[] = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.MERCHANT, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT, CONST.SEARCH.TABLE_COLUMNS.ACTION];

function createMockData(length: number, deletedKeys = new Set<string>()): SearchListItem[] {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- test fixtures are intentionally partial SearchListItem rows
    return Array.from({length}, (_, i) => {
        const keyForList = `transaction-${i}`;
        return {
            keyForList,
            transactionID: `${i}`,
            reportID: '1',
            policyID: 'policy-1',
            amount: 100,
            currency: 'USD',
            created: '2025-01-01',
            merchant: `Merchant ${i}`,
            formattedMerchant: `Merchant ${i}`,
            formattedTotal: 100,
            date: '2025-01-01',
            action: CONST.SEARCH.ACTION_TYPES.VIEW,
            pendingAction: deletedKeys.has(keyForList) ? CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE : undefined,
        };
    }) as unknown as SearchListItem[];
}

/** Max render count for the view subtree on initial mount with stable props. Also guards against re-render regressions from the memoization cleanup. */
const MAX_INITIAL_RENDER_COUNT = 15;

function ThemeProviderWithLight({children}: {children: React.ReactNode}) {
    return <ThemeProvider theme="light">{children}</ThemeProvider>;
}
ThemeProviderWithLight.displayName = 'ThemeProviderWithLight';

type RenderOverrides = {
    data?: SearchListItem[];
    canSelectMultiple?: boolean;
    tableHeaderVisible?: boolean;
    isMobileSelectionModeEnabled?: boolean;
    hasLoadedAllTransactions?: boolean;
    onSelectRow?: (item: SearchListItem) => void;
    onRenderCount?: () => void;
};

function renderView(overrides: RenderOverrides = {}) {
    let data = overrides.data ?? createMockData(3);
    let queryJSON = STABLE_QUERY_JSON;
    let resultsHash = queryJSON.hash;
    let activeRole: string | null = null;

    function Wrapper({rows, query, snapshotHash}: {rows: SearchListItem[]; query: SearchQueryJSON; snapshotHash: number}) {
        const onSelectRow = useCallback((item: SearchListItem) => overrides.onSelectRow?.(item), []);
        const onEndReached = useCallback(() => {}, []);
        const onLayout = useCallback(() => {}, []);
        const columns = useMemo(() => STABLE_COLUMNS, []);
        const contentContainerStyle = useMemo(() => ({}), []);
        const containerStyle = useMemo(() => ({}), []);

        const view = (
            <ExpenseFlatSearchView
                queryJSON={query}
                resultsHash={snapshotHash}
                data={rows}
                columns={columns}
                canSelectMultiple={overrides.canSelectMultiple ?? false}
                isActionColumnWide={false}
                columnSizeOptions={{}}
                isMobileSelectionModeEnabled={overrides.isMobileSelectionModeEnabled ?? false}
                tableHeaderVisible={overrides.tableHeaderVisible ?? false}
                hasLoadedAllTransactions={overrides.hasLoadedAllTransactions ?? true}
                newTransactions={[]}
                onSelectRow={onSelectRow}
                onEndReached={onEndReached}
                onLayout={onLayout}
                contentContainerStyle={contentContainerStyle}
                containerStyle={containerStyle}
            />
        );

        if (!overrides.onRenderCount) {
            return view;
        }
        return (
            <Profiler
                id="expense-flat-search-view"
                onRender={overrides.onRenderCount}
            >
                {view}
            </Profiler>
        );
    }

    const renderWithCurrentSearch = () => (
        <ActiveElementRoleContext.Provider value={{role: activeRole}}>
            <ComposeProviders components={[ThemeProviderWithLight, ThemeStylesProvider, OnyxListItemProvider, LocaleContextProvider, ScrollOffsetContextProvider]}>
                <Wrapper
                    rows={data}
                    query={queryJSON}
                    snapshotHash={resultsHash}
                />
            </ComposeProviders>
        </ActiveElementRoleContext.Provider>
    );
    const result = render(renderWithCurrentSearch());
    return {
        ...result,
        setActiveRole: (role: string | null) => {
            activeRole = role;
            result.rerender(renderWithCurrentSearch());
        },
        setSearch: (query: SearchQueryJSON, rows: SearchListItem[], snapshotHash = query.hash) => {
            queryJSON = query;
            resultsHash = snapshotHash;
            data = rows;
            result.rerender(renderWithCurrentSearch());
        },
    };
}

function getEnterShortcut() {
    return jest.mocked(useKeyboardShortcut).mock.calls.findLast(([key]) => key === CONST.KEYBOARD_SHORTCUTS.ENTER);
}

function pressEnter() {
    const shortcut = getEnterShortcut();
    if (!shortcut?.[2]?.isActive) {
        return;
    }
    act(() => shortcut[1](new KeyboardEvent('keydown', {key: 'Enter', code: 'Enter'})));
}

beforeAll(() => Onyx.init({keys: ONYXKEYS, evictableKeys: [ONYXKEYS.COLLECTION.REPORT]}));

beforeEach(() => {
    global.fetch = TestHelper.getGlobalFetchMock();
    wrapOnyxWithWaitForBatchedUpdates(Onyx);
    setHasRadio(true);
    mockToggle.mockClear();
    mockToggleAll.mockClear();
    mockSelectedTransactions.current = {};
    mockCurrentSearchHash.current = STABLE_QUERY_JSON.hash;
    mockTopBar.current = null;
    jest.mocked(useKeyboardShortcut).mockClear();
    for (const key of Object.keys(mockRowSelect)) {
        delete mockRowSelect[key];
    }
    Onyx.merge(ONYXKEYS.COLLECTION.REPORT, {});
    Onyx.merge(ONYXKEYS.COLLECTION.POLICY, {});
});

afterEach(() => Onyx.clear());

describe('ExpenseFlatSearchView', () => {
    it.each([
        {rowIndex: 0, control: 'checkbox', role: CONST.ROLE.CHECKBOX},
        {rowIndex: 1, control: 'checkbox', role: CONST.ROLE.CHECKBOX},
        {rowIndex: 0, control: "column's resize handle", role: CONST.ROLE.SLIDER},
    ])('does not open remembered row $rowIndex while a $control is focused, and restores Enter after leaving it', async ({rowIndex, role}) => {
        // Given a previously focused expense, Enter must not activate that retained row from a control that handles Enter itself.
        const data = createMockData(2);
        const onSelectRow = jest.fn();
        const {setActiveRole} = renderView({data, onSelectRow});
        await waitForBatchedUpdates();
        fireEvent(screen.getByTestId(`row-transaction-${rowIndex}`), 'focus', {nativeEvent: {}});

        // When focus moves to such a control, the list must leave Enter to it.
        setActiveRole(role);
        pressEnter();

        // Then no expense opens, but moving focus back to a row restores normal Enter navigation.
        expect(onSelectRow).not.toHaveBeenCalled();
        setActiveRole(null);
        pressEnter();
        expect(onSelectRow).toHaveBeenCalledTimes(1);
        expect(onSelectRow).toHaveBeenCalledWith(data.at(rowIndex));
    });

    it('leaves Enter in a text field to that field while a row is focused', async () => {
        // Given an expense that was focused before the user moved on to type a new search
        renderView({data: createMockData(2)});
        await waitForBatchedUpdates();

        // When the row gets focus, which turns on the list's Enter shortcut
        fireEvent(screen.getByTestId('row-transaction-0'), 'focus', {nativeEvent: {}});

        // Then Enter in a text field stays with that field
        expect(getEnterShortcut()?.[2]).toEqual(expect.objectContaining({isActive: true, captureOnInputs: false}));
    });

    it('opens the focused row on Enter while the row itself has DOM focus', async () => {
        // Given a focused expense row, which is itself a button
        const data = createMockData(2);
        const onSelectRow = jest.fn();
        const {setActiveRole} = renderView({data, onSelectRow});
        await waitForBatchedUpdates();
        fireEvent(screen.getByTestId('row-transaction-1'), 'focus', {nativeEvent: {}});
        setActiveRole(CONST.ROLE.BUTTON);

        // When Enter is pressed
        pressEnter();

        // Then the list opens that row itself, as it does for a row reached with the arrow keys
        expect(onSelectRow).toHaveBeenCalledTimes(1);
        expect(onSelectRow).toHaveBeenCalledWith(data.at(1));
    });

    it('clears the remembered row focus when a sort reuses the expense list', async () => {
        // Given a focused row whose position will change when the expenses are sorted
        const data = createMockData(2);
        const onSelectRow = jest.fn();
        const {setSearch, setActiveRole} = renderView({data, onSelectRow});
        await waitForBatchedUpdates();
        fireEvent(screen.getByTestId('row-transaction-0'), 'focus', {nativeEvent: {}});
        await waitForBatchedUpdates();
        expect(await Onyx.get(`${ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_ROW_FOCUS}transaction-0`)).toBe(true);

        // When the sort header requests a new order while the previous results are still displayed
        const sortedQuery = {...STABLE_QUERY_JSON, hash: 1, sortBy: CONST.SEARCH.TABLE_COLUMNS.TAX_RATE};
        mockCurrentSearchHash.current = sortedQuery.hash;
        setActiveRole(CONST.ROLE.BUTTON);
        setSearch(sortedQuery, data, STABLE_QUERY_JSON.hash);
        pressEnter();

        // Then Enter is available to the header instead of opening the remembered expense
        expect(onSelectRow).not.toHaveBeenCalled();
        await waitForBatchedUpdates();
        expect(await Onyx.get(`${ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_ROW_FOCUS}transaction-0`)).toBeFalsy();

        // When the user focuses a row again before the new order arrives, and then the same list displays it
        fireEvent(screen.getByTestId('row-transaction-0'), 'focus', {nativeEvent: {}});
        setSearch(sortedQuery, data.toReversed());
        pressEnter();

        // Then neither the old row nor the expense now at its index steals focus, and row navigation still works afterwards
        expect(onSelectRow).not.toHaveBeenCalled();
        await waitForBatchedUpdates();
        expect(await Onyx.get(`${ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_ROW_FOCUS}transaction-0`)).toBeFalsy();
        expect(await Onyx.get(`${ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_ROW_FOCUS}transaction-1`)).toBeFalsy();
        fireEvent(screen.getByTestId('row-transaction-1'), 'focus', {nativeEvent: {}});
        pressEnter();
        expect(onSelectRow).toHaveBeenCalledWith(data.at(1));
    });

    it('does not exceed the max render count on initial mount with stable props', async () => {
        let renderCount = 0;
        renderView({data: createMockData(100), onRenderCount: () => (renderCount += 1)});
        await waitForBatchedUpdates();
        expect(renderCount).toBeLessThanOrEqual(MAX_INITIAL_RENDER_COUNT);
    });

    it('renders one row per data item', async () => {
        renderView({data: createMockData(3)});
        await waitForBatchedUpdates();
        expect(screen.queryAllByTestId(/^row-transaction-/)).toHaveLength(3);
    });

    it('computes selection counts excluding deleted rows and reflects select-all state', async () => {
        // 3 rows, one pending-delete -> 2 selectable. One selected -> not all-checked.
        mockSelectedTransactions.current = selectKeys('transaction-0');
        renderView({
            data: createMockData(3, new Set(['transaction-2'])),
            canSelectMultiple: true,
            tableHeaderVisible: true,
            hasLoadedAllTransactions: true,
        });
        await waitForBatchedUpdates();

        expect(mockTopBar.current?.selectedItemsLength).toBe(1);
        expect(mockTopBar.current?.totalItems).toBe(2);
        expect(mockTopBar.current?.isSelectAllChecked).toBe(false);
    });

    it('marks select-all checked when every selectable row is selected', async () => {
        mockSelectedTransactions.current = selectKeys('transaction-0', 'transaction-1');
        renderView({
            data: createMockData(3, new Set(['transaction-2'])),
            canSelectMultiple: true,
            tableHeaderVisible: true,
            hasLoadedAllTransactions: true,
        });
        await waitForBatchedUpdates();

        expect(mockTopBar.current?.selectedItemsLength).toBe(2);
        expect(mockTopBar.current?.totalItems).toBe(2);
        expect(mockTopBar.current?.isSelectAllChecked).toBe(true);
    });

    it('toggles selection on row tap while in mobile selection mode, instead of navigating', async () => {
        const onSelectRow = jest.fn();
        renderView({data: createMockData(2), isMobileSelectionModeEnabled: true, onSelectRow});
        await waitForBatchedUpdates();

        act(() => mockRowSelect['transaction-0']?.());

        expect(mockToggle).toHaveBeenCalledTimes(1);
        expect(onSelectRow).not.toHaveBeenCalled();
    });

    it('navigates on row tap when not in mobile selection mode', async () => {
        const onSelectRow = jest.fn();
        renderView({data: createMockData(2), isMobileSelectionModeEnabled: false, onSelectRow});
        await waitForBatchedUpdates();

        act(() => mockRowSelect['transaction-0']?.());

        expect(onSelectRow).toHaveBeenCalledTimes(1);
        expect(mockToggle).not.toHaveBeenCalled();
    });

    it('does not arm the FadeOutUp exit on a stable row, so it cannot flicker on remount', async () => {
        // Two expenses, none deleted: the first row must carry no armed exit animation, otherwise a remount
        // (e.g. switching Inbox -> Spend) replays FadeOutUp and the row flickers.
        const {UNSAFE_root: root} = renderView({data: createMockData(2)});
        await waitForBatchedUpdates();

        expect(countArmedExitAnimations(root)).toBe(0);
    });

    it('keeps the FadeOutUp exit armed only for a pending-delete row', async () => {
        // First row pending delete: its exit stays armed so the delete animation still plays; the stable last row does not.
        const {UNSAFE_root: root} = renderView({data: createMockData(2, new Set(['transaction-0']))});
        await waitForBatchedUpdates();

        expect(countArmedExitAnimations(root)).toBe(1);
    });
});
