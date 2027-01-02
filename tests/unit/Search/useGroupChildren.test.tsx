import {renderHook} from '@testing-library/react-native';

import type {TransactionListItemType} from '@components/Search/SearchList/ListItem/types';
import useGroupChildren from '@components/Search/SearchList/ListItem/useGroupChildren';
import {useRowSelection} from '@components/Search/SearchSelectionProvider';
import {mapEmptyReportToSelectedEntry} from '@components/Search/selectionBuilders';
import type {SelectedTransactions} from '@components/Search/types';

import CONST from '@src/CONST';

import {buildReportGroup, buildTransactionRow} from '../../utils/collections/searchListItems';

const GROUP_KEY = 'Advertising';

const FIRST_CHILD_KEY = '1';

const firstRow = buildTransactionRow(1, FIRST_CHILD_KEY);

const rows = [firstRow, buildTransactionRow(2, '2')];

/** A real selection entry, so the fixtures carry the same shape the provider writes. */
const selectEntry = (key: string): SelectedTransactions => {
    const [, entry] = mapEmptyReportToSelectedEntry(buildReportGroup(9, key));
    return {[key]: {...entry, isSelected: true}};
};

const mockSelectedTransactions: {current: SelectedTransactions} = {current: {}};
const mockExcludedTransactions: {current: SelectedTransactions} = {current: {}};
const mockAreAllMatchingItemsSelected = {current: false};
jest.mock('@components/Search/SearchContext', () => ({
    ...jest.requireActual<Record<string, unknown>>('@components/Search/SearchContext'),
    useSearchSelectionContext: () => ({
        selectedTransactions: mockSelectedTransactions.current,
        excludedTransactions: mockExcludedTransactions.current,
        areAllMatchingItemsSelected: mockAreAllMatchingItemsSelected.current,
    }),
}));

type HookArgs = Parameters<typeof useGroupChildren>[0];

const baseArgs: HookArgs = {
    groupKey: GROUP_KEY,
    groupTransactions: rows,
    groupCount: undefined,
};

const renderGroupChildren = (overrides: Partial<HookArgs> = {}) => renderHook(() => useGroupChildren({...baseArgs, ...overrides}));

/** The checked state each of the group's two rows reads for itself, from the keys the hook hands it. */
const renderRowsChecked = () =>
    renderHook(() => {
        const {transactions} = useGroupChildren(baseArgs);
        const first = useRowSelection(transactions.at(0)?.keyForList, transactions.at(0)?.selectionGroupKey);
        const second = useRowSelection(transactions.at(1)?.keyForList, transactions.at(1)?.selectionGroupKey);
        return [first.isSelected, second.isSelected];
    });

describe('useGroupChildren', () => {
    beforeEach(() => {
        mockSelectedTransactions.current = {};
        mockExcludedTransactions.current = {};
        mockAreAllMatchingItemsSelected.current = false;
    });

    it('returns the rows the group carries', () => {
        const {result} = renderGroupChildren();
        expect(result.current.transactions.map((transaction) => transaction.keyForList)).toEqual([FIRST_CHILD_KEY, '2']);
    });

    it('stamps each row with the group it is rendered under, which is how a row sees its group excluded', () => {
        const {result} = renderGroupChildren();
        expect(result.current.transactions.every((transaction) => transaction.selectionGroupKey === GROUP_KEY)).toBe(true);
    });

    it('returns the same row objects after a click, so the rows the click did not change are not redrawn', () => {
        // Given a group with nothing selected
        const {result, rerender} = renderGroupChildren();
        const rowsBefore = result.current.transactions;

        // When one of its rows is checked
        mockSelectedTransactions.current = selectEntry(FIRST_CHILD_KEY);
        rerender({});

        // Then the checkbox state follows but the rows are untouched, because a new object per row redraws every row the group has loaded
        expect(result.current.isIndeterminate).toBe(true);
        expect(result.current.transactions).toBe(rowsBefore);
    });

    it('lets a row selected on its own read as checked', () => {
        // Given a selection holding only the first row
        mockSelectedTransactions.current = selectEntry(FIRST_CHILD_KEY);

        // When each row reads its own state
        const {result} = renderRowsChecked();

        // Then only that row is checked, since the group itself is not selected
        expect(result.current).toEqual([true, false]);
    });

    it('lets every row read as checked while select-all-matching covers them', () => {
        // Given every matching expense selected, with no entry for the rows themselves
        mockAreAllMatchingItemsSelected.current = true;

        // When each row reads its own state
        const {result} = renderRowsChecked();

        // Then both are checked, because the wider selection covers them
        expect(result.current).toEqual([true, true]);
    });

    it('leaves an excluded row unchecked, even though the wider selection covers it', () => {
        // Given every matching expense selected except the first row
        mockAreAllMatchingItemsSelected.current = true;
        mockExcludedTransactions.current = selectEntry(FIRST_CHILD_KEY);

        // When each row reads its own state
        const {result} = renderRowsChecked();

        // Then the exclusion wins for that row only
        expect(result.current).toEqual([false, true]);
    });

    it('leaves every row unchecked while the group itself is excluded, since that exclusion covers them all', () => {
        // Given every matching expense selected except this group
        mockAreAllMatchingItemsSelected.current = true;
        mockExcludedTransactions.current = selectEntry(GROUP_KEY);

        // When each row reads its own state
        const {result} = renderRowsChecked();

        // Then no row is checked, which each row can only know from the group key it was given
        expect(result.current).toEqual([false, false]);
    });

    it('answers for a group carrying no rows from its own key, since there is nothing else to ask', () => {
        mockSelectedTransactions.current = selectEntry(GROUP_KEY);
        const {result} = renderGroupChildren({groupTransactions: [] as TransactionListItemType[]});
        expect(result.current.isSelectAllChecked).toBe(true);
        expect(result.current.transactions).toEqual([]);
    });

    it('does not read a group as checked from its key alone once that key is excluded', () => {
        mockAreAllMatchingItemsSelected.current = true;
        mockExcludedTransactions.current = selectEntry(GROUP_KEY);
        const {result} = renderGroupChildren({groupTransactions: [] as TransactionListItemType[]});
        expect(result.current.isSelectAllChecked).toBe(false);
    });

    it('reads checked once every row it carries is, and indeterminate while only some are', () => {
        mockSelectedTransactions.current = selectEntry(FIRST_CHILD_KEY);
        const {result, rerender} = renderGroupChildren();
        expect({checked: result.current.isSelectAllChecked, indeterminate: result.current.isIndeterminate}).toEqual({checked: false, indeterminate: true});

        mockSelectedTransactions.current = {...selectEntry(FIRST_CHILD_KEY), ...selectEntry('2')};
        rerender({});
        expect({checked: result.current.isSelectAllChecked, indeterminate: result.current.isIndeterminate}).toEqual({checked: true, indeterminate: false});
    });

    it('leaves a row being deleted out of the count, so the checkbox cannot read checked and indeterminate at once', () => {
        const deletedRow = {...buildTransactionRow(3, '3'), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE};
        mockSelectedTransactions.current = selectEntry(FIRST_CHILD_KEY);
        const {result} = renderGroupChildren({groupTransactions: [firstRow, deletedRow]});
        expect({checked: result.current.isSelectAllChecked, indeterminate: result.current.isIndeterminate}).toEqual({checked: true, indeterminate: false});
    });

    it('reads unchecked while every row it carries is being deleted, rather than answering from its own key', () => {
        const deletedRow = {...buildTransactionRow(3, '3'), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE};
        // Carrying no rows is what makes a group answer from its own key. Carrying only rows it cannot select is a different thing.
        mockAreAllMatchingItemsSelected.current = true;
        const {result} = renderGroupChildren({groupTransactions: [deletedRow]});
        expect({checked: result.current.isSelectAllChecked, indeterminate: result.current.isIndeterminate}).toEqual({checked: false, indeterminate: false});
    });
});
