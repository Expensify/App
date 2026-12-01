import {act, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScrollOffsetContextProvider from '@components/ScrollOffsetContextProvider';
import ExpenseGroupedSearchView from '@components/Search/ExpenseGroupedSearchView';
import type {SearchListItem} from '@components/Search/SearchList/ListItem/types';
import type {SearchColumnType, SearchQueryJSON} from '@components/Search/types';
import ThemeProvider from '@components/ThemeProvider';
import ThemeStylesProvider from '@components/ThemeStylesContextProvider';

import {setHasRadio} from '@libs/NetworkState';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React, {Profiler, useCallback, useMemo} from 'react';
import Onyx from 'react-native-onyx';

import * as TestHelper from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';
import wrapOnyxWithWaitForBatchedUpdates from '../../utils/wrapOnyxWithWaitForBatchedUpdates';

jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: jest.fn((key: string) => key),
        numberFormat: jest.fn(),
    })),
);

const mockIsOffline = {current: false};
jest.mock('@hooks/useNetwork', () =>
    jest.fn(() => ({
        isOffline: mockIsOffline.current,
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

// Force the non-split (native/narrow) rendering path so groups render through TransactionGroupListItem.
jest.mock('@libs/getPlatform', () => ({
    __esModule: true,
    default: jest.fn(() => 'ios'),
}));

// Group header/children only render on the split path; stub them so importing the view stays lightweight.
jest.mock('@components/Search/SearchList/ListItem/GroupHeader', () => ({__esModule: true, default: () => null}));
jest.mock('@components/Search/SearchList/ListItem/GroupChildrenContainer', () => ({__esModule: true, default: () => null}));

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

// Capture each group row's tap handler so the mobile-selection-mode toggle can be exercised without the heavy real TransactionGroupListItem.
const mockRowSelect: Record<string, () => void> = {};
const mockRowExpansion: Record<string, {isExpanded?: boolean; toggle?: () => void}> = {};
jest.mock('@components/Search/SearchList/ListItem/TransactionGroupListItem', () => {
    const ReactLocal = jest.requireActual<typeof React>('react');
    const {View: RNView} = jest.requireActual<{View: React.ComponentType<{testID?: string}>}>('react-native');
    return {
        __esModule: true,
        default: (props: {item: SearchListItem; onSelectRow: (item: SearchListItem) => void; isExpanded?: boolean; onToggleExpanded?: () => void}) => {
            mockRowSelect[props.item?.keyForList ?? ''] = () => props.onSelectRow?.(props.item);
            mockRowExpansion[props.item?.keyForList ?? ''] = {isExpanded: props.isExpanded, toggle: props.onToggleExpanded};
            return ReactLocal.createElement(RNView, {testID: `row-${props.item?.keyForList ?? 'unknown'}`});
        },
    };
});

const mockShownSnapshotHashes: {current: number[] | undefined} = {current: undefined};
jest.mock('@hooks/useShowSearchSnapshots', () => ({
    __esModule: true,
    default: (hashes: number[] | undefined) => {
        mockShownSnapshotHashes.current = hashes;
    },
}));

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
/** Stable by construction, as the registry's own are: a subscriber lists these in its effect dependencies. */
const mockShiftRangeGroups = {addGroupToRange: jest.fn(), removeGroupFromRange: jest.fn(), registryGeneration: 0};
jest.mock('@components/Search/SearchContext', () => ({
    useSearchRowSelectionActions: () => ({toggle: mockToggle, toggleAll: mockToggleAll}),
    useSearchSelectionContext: () => ({selectedTransactions: mockSelectedTransactions.current, excludedTransactions: {}, areAllMatchingItemsSelected: false}),
    useSearchShiftRangeGroups: () => mockShiftRangeGroups,
    useSearchQueryContext: () => ({currentSearchKey: undefined}),
}));

function selectKeys(...keys: string[]): Record<string, {isSelected: boolean}> {
    return Object.fromEntries(keys.map((key) => [key, {isSelected: true}]));
}

const STABLE_QUERY_JSON: SearchQueryJSON = {
    hash: 0,
    recentSearchHash: 0,
    similarSearchHash: 0,
    groupBy: CONST.SEARCH.GROUP_BY.CARD,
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

// Counts group rows whose AnimatedExitRow has a live FadeOutUp `exiting` animation. Each row's Animated.View always
// receives an `entering` prop (identifying the wrapper) and an `exiting` prop that is only non-null when armed.
function countArmedExitAnimations(root: ReturnType<typeof render>['UNSAFE_root']): number {
    return root.findAll((node) => typeof node.type !== 'string' && !!node.props && 'entering' in node.props && node.props.exiting != null).length;
}

/**
 * Builds group rows, each carrying child transactions. `deletedTransactions` marks transaction indices as
 * pending-delete; `isPendingDelete` flags the group row itself, which is what a whole-group delete does.
 */
function createMockGroupData(groups: Array<{transactionCount: number; deletedTransactions?: Set<number>; isPendingDelete?: boolean}>): SearchListItem[] {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- test fixtures are intentionally partial group rows
    return groups.map((group, i) => ({
        keyForList: `group-${i}`,
        cardID: i,
        action: CONST.SEARCH.ACTION_TYPES.VIEW,
        pendingAction: group.isPendingDelete ? CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE : undefined,
        transactions: Array.from({length: group.transactionCount}, (_, j) => ({
            keyForList: `txn-${i}-${j}`,
            transactionID: `${i}-${j}`,
            pendingAction: group.deletedTransactions?.has(j) ? CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE : undefined,
        })),
    })) as unknown as SearchListItem[];
}

/** Max render count for the view subtree on initial mount with stable props. Also guards against re-render regressions. */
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
    let data = overrides.data ?? createMockGroupData([{transactionCount: 1}, {transactionCount: 1}, {transactionCount: 1}]);

    function Wrapper() {
        const onSelectRow = useCallback((item: SearchListItem) => overrides.onSelectRow?.(item), []);
        const onEndReached = useCallback(() => {}, []);
        const onLayout = useCallback(() => {}, []);
        const queryJSON = useMemo(() => STABLE_QUERY_JSON, []);
        const columns = useMemo(() => STABLE_COLUMNS, []);
        const contentContainerStyle = useMemo(() => ({}), []);
        const containerStyle = useMemo(() => ({}), []);

        const view = (
            <ExpenseGroupedSearchView
                queryJSON={queryJSON}
                data={data}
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
                id="expense-grouped-search-view"
                onRender={overrides.onRenderCount}
            >
                {view}
            </Profiler>
        );
    }

    const buildTree = () => (
        <ComposeProviders components={[ThemeProviderWithLight, ThemeStylesProvider, OnyxListItemProvider, LocaleContextProvider, ScrollOffsetContextProvider]}>
            <Wrapper />
        </ComposeProviders>
    );
    const result = render(buildTree());
    return {
        ...result,
        setData: (nextData: SearchListItem[]) => {
            data = nextData;
            result.rerender(buildTree());
        },
    };
}

beforeAll(() => Onyx.init({keys: ONYXKEYS, evictableKeys: [ONYXKEYS.COLLECTION.REPORT]}));

beforeEach(() => {
    global.fetch = TestHelper.getGlobalFetchMock();
    wrapOnyxWithWaitForBatchedUpdates(Onyx);
    setHasRadio(true);
    mockToggle.mockClear();
    mockToggleAll.mockClear();
    mockSelectedTransactions.current = {};
    mockTopBar.current = null;
    mockIsOffline.current = false;
    for (const key of Object.keys(mockRowSelect)) {
        delete mockRowSelect[key];
    }
    for (const key of Object.keys(mockRowExpansion)) {
        delete mockRowExpansion[key];
    }
    mockShownSnapshotHashes.current = undefined;
    Onyx.merge(ONYXKEYS.COLLECTION.REPORT, {});
    Onyx.merge(ONYXKEYS.COLLECTION.POLICY, {});
});

afterEach(() => Onyx.clear());

describe('ExpenseGroupedSearchView', () => {
    it('does not exceed the max render count on initial mount with stable props', async () => {
        let renderCount = 0;
        renderView({data: createMockGroupData(Array.from({length: 100}, () => ({transactionCount: 1}))), onRenderCount: () => (renderCount += 1)});
        await waitForBatchedUpdates();
        expect(renderCount).toBeLessThanOrEqual(MAX_INITIAL_RENDER_COUNT);
    });

    it('renders one row per group item', async () => {
        renderView({data: createMockGroupData([{transactionCount: 2}, {transactionCount: 1}, {transactionCount: 3}])});
        await waitForBatchedUpdates();
        expect(screen.queryAllByTestId(/^row-group-/)).toHaveLength(3);
    });

    it('computes selection counts over child transactions, excluding deleted ones', async () => {
        // 2 groups: group-0 has txn-0-0, txn-0-1; group-1 has txn-1-0 (deleted) -> 2 selectable transactions.
        // One transaction selected -> not all-checked.
        mockSelectedTransactions.current = selectKeys('txn-0-0');
        renderView({
            data: createMockGroupData([{transactionCount: 2}, {transactionCount: 1, deletedTransactions: new Set([0])}]),
            canSelectMultiple: true,
            tableHeaderVisible: true,
            hasLoadedAllTransactions: true,
        });
        await waitForBatchedUpdates();

        expect(mockTopBar.current?.selectedItemsLength).toBe(1);
        expect(mockTopBar.current?.totalItems).toBe(2);
        expect(mockTopBar.current?.isSelectAllChecked).toBe(false);
    });

    it('marks select-all checked when every selectable transaction is selected', async () => {
        mockSelectedTransactions.current = selectKeys('txn-0-0', 'txn-0-1');
        renderView({
            data: createMockGroupData([{transactionCount: 2}, {transactionCount: 1, deletedTransactions: new Set([0])}]),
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
        renderView({data: createMockGroupData([{transactionCount: 1}, {transactionCount: 1}]), isMobileSelectionModeEnabled: true, onSelectRow});
        await waitForBatchedUpdates();

        act(() => mockRowSelect['group-0']?.());

        expect(mockToggle).toHaveBeenCalledTimes(1);
        expect(onSelectRow).not.toHaveBeenCalled();
    });

    it('navigates on row tap when not in mobile selection mode', async () => {
        const onSelectRow = jest.fn();
        renderView({data: createMockGroupData([{transactionCount: 1}, {transactionCount: 1}]), isMobileSelectionModeEnabled: false, onSelectRow});
        await waitForBatchedUpdates();

        act(() => mockRowSelect['group-0']?.());

        expect(onSelectRow).toHaveBeenCalledTimes(1);
        expect(mockToggle).not.toHaveBeenCalled();
    });

    it('does not arm the FadeOutUp exit on a stable group row, so it cannot flicker on remount', async () => {
        const {UNSAFE_root: root} = renderView({data: createMockGroupData([{transactionCount: 1}, {transactionCount: 1}])});
        await waitForBatchedUpdates();

        expect(countArmedExitAnimations(root)).toBe(0);
    });

    it('drops a group row flagged pending delete from the list', async () => {
        renderView({data: createMockGroupData([{transactionCount: 2, isPendingDelete: true}, {transactionCount: 1}])});
        await waitForBatchedUpdates();

        expect(screen.queryByTestId('row-group-0')).toBeNull();
        expect(screen.getByTestId('row-group-1')).toBeOnTheScreen();
    });

    it('keeps a group row flagged pending delete out of the list after its child transactions are cleared', async () => {
        // Deleting every expense in a group clears the children from their sub-snapshot before the next Search
        // response drops the group entry. The row must not come back across that window.
        const {setData} = renderView({data: createMockGroupData([{transactionCount: 2, isPendingDelete: true}, {transactionCount: 1}])});
        await waitForBatchedUpdates();

        act(() => setData(createMockGroupData([{transactionCount: 0, isPendingDelete: true}, {transactionCount: 1}])));
        await waitForBatchedUpdates();

        expect(screen.queryByTestId('row-group-0')).toBeNull();
    });

    it('brings a group row back when a failed delete clears its pending-delete flag', async () => {
        const {setData} = renderView({data: createMockGroupData([{transactionCount: 2, isPendingDelete: true}, {transactionCount: 1}])});
        await waitForBatchedUpdates();
        expect(screen.queryByTestId('row-group-0')).toBeNull();

        act(() => setData(createMockGroupData([{transactionCount: 2}, {transactionCount: 1}])));
        await waitForBatchedUpdates();

        expect(screen.getByTestId('row-group-0')).toBeOnTheScreen();
    });

    it('keeps a group row flagged pending delete visible while offline so its pending-delete styling shows', async () => {
        mockIsOffline.current = true;
        renderView({data: createMockGroupData([{transactionCount: 2, isPendingDelete: true}, {transactionCount: 1}])});
        await waitForBatchedUpdates();

        expect(screen.getByTestId('row-group-0')).toBeOnTheScreen();
    });

    it('keeps a group row whose child transactions are all pending delete, since only the group flag removes a row', async () => {
        // A group is deleted by flagging its own snapshot entry. Reading the state off the children instead is what
        // made the row flicker, because the children are cleared before the group entry is.
        renderView({data: createMockGroupData([{transactionCount: 2, deletedTransactions: new Set([0, 1])}, {transactionCount: 1}])});
        await waitForBatchedUpdates();

        expect(screen.getByTestId('row-group-0')).toBeOnTheScreen();
    });

    it("keeps an expanded group's snapshot shown, since the row that expanded it is recycled once scrolled away", async () => {
        // Given groups whose children load from their own snapshots
        const data = createMockGroupData([{transactionCount: 1}, {transactionCount: 1}]).map((item, i) => ({...item, transactionsQueryJSON: {...STABLE_QUERY_JSON, hash: 100 + i}}));
        renderView({data});
        await waitForBatchedUpdates();

        // When the first group is expanded
        act(() => mockRowExpansion['group-0'].toggle?.());
        await waitForBatchedUpdates();

        // Then the view keeps that group expanded and its snapshot shown, so the cache cannot evict it
        expect(mockRowExpansion['group-0'].isExpanded).toBe(true);
        expect(mockRowExpansion['group-1'].isExpanded).toBe(false);
        expect(mockShownSnapshotHashes.current).toEqual([100]);
    });

    it('collapses an expanded group once every loaded transaction in it is pending delete', async () => {
        // Given an expanded group
        const {setData} = renderView({data: createMockGroupData([{transactionCount: 2}, {transactionCount: 1}])});
        await waitForBatchedUpdates();
        act(() => mockRowExpansion['group-0'].toggle?.());
        await waitForBatchedUpdates();
        expect(mockRowExpansion['group-0'].isExpanded).toBe(true);

        // When every transaction in it is deleted while the group itself is not
        act(() => setData(createMockGroupData([{transactionCount: 2, deletedTransactions: new Set([0, 1])}, {transactionCount: 1}])));
        await waitForBatchedUpdates();

        // Then the group collapses, since nothing is left to show under it
        expect(mockRowExpansion['group-0'].isExpanded).toBe(false);
    });

    it('keeps a group row whose transactions have not loaded yet', async () => {
        // An empty transaction list also means "this group's sub-snapshot has not arrived", so an empty group that is
        // not flagged must still render.
        renderView({data: createMockGroupData([{transactionCount: 0}, {transactionCount: 1}])});
        await waitForBatchedUpdates();

        expect(screen.getByTestId('row-group-0')).toBeOnTheScreen();
    });
});
