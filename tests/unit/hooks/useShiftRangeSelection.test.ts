import {act, renderHook} from '@testing-library/react-native';

import useShiftRangeSelection from '@hooks/useShiftRangeSelection';

import {applyShiftRangeBatchToKeySet, getShiftKeyFromEvent} from '@libs/shiftRangeSelection';
import type {ShiftRangeBatch} from '@libs/shiftRangeSelection';

type Row = {keyForList: string; isHeader?: boolean; isDisabled?: boolean};

const ROWS: Row[] = [{keyForList: 'a'}, {keyForList: 'b'}, {keyForList: 'c'}, {keyForList: 'd'}, {keyForList: 'e'}];
const [ROW_A, ROW_B, ROW_C, ROW_D, ROW_E] = ROWS;

const GROUPED: Row[] = [
    {keyForList: 'h1', isHeader: true},
    {keyForList: 'a'},
    {keyForList: 'b'},
    {keyForList: 'h2', isHeader: true},
    {keyForList: 'c'},
    {keyForList: 'd'},
    {keyForList: 'e'},
];
const [GROUPED_HEADER_1, GROUPED_A, GROUPED_B, GROUPED_HEADER_2, , GROUPED_D] = GROUPED;

const MIXED: Row[] = [{keyForList: 'a'}, {keyForList: 'b', isDisabled: true}, {keyForList: 'c'}, {keyForList: 'd', isDisabled: true}, {keyForList: 'e'}];
const [MIXED_A, MIXED_B, MIXED_C, , MIXED_E] = MIXED;

function makeParams(overrides: Partial<Parameters<typeof useShiftRangeSelection<Row>>[0]> = {}): Parameters<typeof useShiftRangeSelection<Row>>[0] {
    return {
        items: ROWS,
        getItemKey: (row) => row.keyForList,
        isItemSelected: () => false,
        onApplyRange: jest.fn(),
        ...overrides,
    };
}

function makeApplyMock() {
    return jest.fn<void, [ShiftRangeBatch<Row>]>();
}

function nthBatchKeys(mockFn: ReturnType<typeof makeApplyMock>, n: number): {toSelect: string[]; toDeselect: string[]} {
    const batch = mockFn.mock.calls.at(n)?.at(0) ?? {toSelect: [], toDeselect: []};
    return {
        toSelect: batch.toSelect.map((r) => r.keyForList),
        toDeselect: batch.toDeselect.map((r) => r.keyForList),
    };
}

describe('useShiftRangeSelection', () => {
    describe('applyShiftClick — gating', () => {
        it('returns false when shiftKey is missing or false', () => {
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams()));
            act(() => result.current.notifyAnchor(ROW_A));
            let applied = true;
            act(() => {
                applied = result.current.applyShiftClick(ROW_C);
            });
            expect(applied).toBe(false);
            act(() => {
                applied = result.current.applyShiftClick(ROW_C, false);
            });
            expect(applied).toBe(false);
        });

        it.each([
            {kind: 'header', items: GROUPED, anchor: GROUPED_A, target: GROUPED_HEADER_2, excludeKey: 'isHeaderItem' as const},
            {kind: 'disabled', items: MIXED, anchor: MIXED_A, target: MIXED_B, excludeKey: 'isDisabledItem' as const},
        ])('returns false when the target row is $kind', ({items, anchor, target, excludeKey}) => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() =>
                useShiftRangeSelection<Row>(
                    makeParams({
                        items,
                        [excludeKey]: (r: Row) => !!r.isHeader || !!r.isDisabled,
                        onApplyRange,
                    }),
                ),
            );
            act(() => result.current.notifyAnchor(anchor));
            let applied = true;
            act(() => {
                applied = result.current.applyShiftClick(target, true);
            });
            expect(applied).toBe(false);
            expect(onApplyRange).not.toHaveBeenCalled();
        });

        it("returns false when the target row's key is missing", () => {
            const onApplyRange = makeApplyMock();
            const missingKeyRow: Row = {keyForList: ''};
            const itemsWithMissingKey: Row[] = [...ROWS, missingKeyRow];
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({items: itemsWithMissingKey, getItemKey: (row) => row.keyForList || null, onApplyRange})));
            act(() => result.current.notifyAnchor(ROW_A));
            let applied = true;
            act(() => {
                applied = result.current.applyShiftClick(missingKeyRow, true);
            });
            expect(applied).toBe(false);
        });

        it('returns false when the clicked row is no longer in items (removed by a data refresh mid-click)', () => {
            const onApplyRange = makeApplyMock();
            const staleRow: Row = {keyForList: 'gone'};
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({onApplyRange})));
            act(() => result.current.notifyAnchor(ROW_A));
            let applied = true;
            act(() => {
                applied = result.current.applyShiftClick(staleRow, true);
            });
            expect(applied).toBe(false);
            expect(onApplyRange).not.toHaveBeenCalled();
        });

        it('treats an empty-string key as valid — only null/undefined mean missing', () => {
            const onApplyRange = makeApplyMock();
            const emptyKeyRow: Row = {keyForList: ''};
            const itemsWithEmptyKey: Row[] = [...ROWS, emptyKeyRow];
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({items: itemsWithEmptyKey, onApplyRange})));
            act(() => result.current.notifyAnchor(ROW_E));
            let applied = false;
            act(() => {
                applied = result.current.applyShiftClick(emptyKeyRow, true);
            });
            expect(applied).toBe(true);
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['e', ''], toDeselect: []});
        });
    });

    describe('applyShiftClick — anchor resolution', () => {
        it('uses the first selected row as anchor when no plain click came first', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() =>
                useShiftRangeSelection<Row>(
                    makeParams({
                        isItemSelected: (row) => row.keyForList === 'c',
                        onApplyRange,
                    }),
                ),
            );
            act(() => {
                result.current.applyShiftClick(ROW_E, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['c', 'd', 'e'], toDeselect: []});
        });

        it('uses the first selectable row as anchor when nothing is selected', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({onApplyRange})));
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['a', 'b', 'c'], toDeselect: []});
        });

        it('skips header rows when falling back to the first selectable row', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() =>
                useShiftRangeSelection<Row>(
                    makeParams({
                        items: GROUPED,
                        isHeaderItem: (r) => !!r.isHeader,
                        onApplyRange,
                    }),
                ),
            );
            act(() => {
                result.current.applyShiftClick(GROUPED_B, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['a', 'b'], toDeselect: []});
        });

        it('rejects a header anchor at resolution and falls back to the selected row', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() =>
                useShiftRangeSelection<Row>(
                    makeParams({
                        items: GROUPED,
                        isHeaderItem: (r) => !!r.isHeader,
                        isItemSelected: (row) => row.keyForList === 'c',
                        onApplyRange,
                    }),
                ),
            );
            act(() => result.current.notifyAnchor(GROUPED_HEADER_1));
            act(() => {
                result.current.applyShiftClick(GROUPED_D, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['c', 'd'], toDeselect: []});
        });

        it('ignores a disabled row passed to notifyAnchor and falls back to the first selectable row', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() =>
                useShiftRangeSelection<Row>(
                    makeParams({
                        items: MIXED,
                        isDisabledItem: (r) => !!r.isDisabled,
                        onApplyRange,
                    }),
                ),
            );
            act(() => result.current.notifyAnchor(MIXED_B));
            act(() => {
                result.current.applyShiftClick(MIXED_E, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['a', 'c', 'e'], toDeselect: []});
        });

        it('keeps the last usable anchor when notifyAnchor is passed a row the list does not contain', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({onApplyRange})));
            // Given 'b' clicked plainly, and then a row that can never be a range endpoint, such as an expanded child in a report list
            act(() => result.current.notifyAnchor(ROW_B));
            act(() => result.current.notifyAnchor({keyForList: 'not-in-the-list'}));

            // When a shift+click lands further down
            act(() => {
                result.current.applyShiftClick(ROW_D, true);
            });

            // Then it still ranges from 'b', since a row no range can reach must not cost the user the anchor
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['b', 'c', 'd'], toDeselect: []});
        });

        it('ends the range when a plain click lands on a row no range can reach, while keeping the anchor it can still use', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({onApplyRange})));

            // Given a range painted from 'a' through 'c'
            act(() => result.current.notifyAnchor(ROW_A));
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['a', 'b', 'c'], toDeselect: []});

            // When a plain click lands on a row the list does not carry, such as one rendered inside an expanded report
            act(() => result.current.notifyAnchor({keyForList: 'not-in-the-list'}));

            // Then the next shift+click ranges from 'a' again and gives nothing back, since the click it follows painted nothing
            act(() => {
                result.current.applyShiftClick(ROW_B, true);
            });
            expect(nthBatchKeys(onApplyRange, 1)).toEqual({toSelect: ['a', 'b'], toDeselect: []});
        });

        it('matches notifyAnchor by key, so a re-rendered copy of a row still anchors', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({onApplyRange})));

            // Given the anchor notified with a copy of the row rather than the object the list holds
            act(() => result.current.notifyAnchor({...ROW_B}));

            // When a shift+click lands further down
            act(() => {
                result.current.applyShiftClick(ROW_D, true);
            });

            // Then it ranges from there, since the list builds a new object for every row on every render
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['b', 'c', 'd'], toDeselect: []});
        });

        it("looks a plain click up in the caller's index instead of scanning the rows", () => {
            const onApplyRange = makeApplyMock();
            const getItemKey = jest.fn((row: Row) => row.keyForList);
            const keyIndex = new Map(ROWS.map((row, index) => [row.keyForList, index]));
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({getItemKey, keyIndex, onApplyRange})));

            // Given a list that already indexes its rows by key and hands that index to the hook
            // When the last row is clicked without Shift
            act(() => result.current.notifyAnchor(ROW_E));

            // Then only the clicked row's own key is read, since the index answers where it sits without walking the rows above it
            expect(getItemKey).toHaveBeenCalledTimes(1);

            // When a shift+click follows further up
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });

            // Then it ranges from the clicked row, so the index the caller passed found the same row a scan would have
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['c', 'd', 'e'], toDeselect: []});
        });
    });

    describe('range computation', () => {
        it('selects from anchor down through the target when the target is below', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({onApplyRange})));
            act(() => result.current.notifyAnchor(ROW_A));
            act(() => {
                result.current.applyShiftClick(ROW_D, true);
            });
            expect(onApplyRange).toHaveBeenCalledTimes(1);
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['a', 'b', 'c', 'd'], toDeselect: []});
        });

        it('selects from the target up through anchor when the target is above', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({onApplyRange})));
            act(() => result.current.notifyAnchor(ROW_E));
            act(() => {
                result.current.applyShiftClick(ROW_B, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['b', 'c', 'd', 'e'], toDeselect: []});
        });

        it.each([
            {kind: 'headers', items: GROUPED, anchor: GROUPED_A, target: GROUPED_D, excludeKey: 'isHeaderItem' as const, expected: ['a', 'b', 'c', 'd']},
            {kind: 'disabled rows', items: MIXED, anchor: MIXED_A, target: MIXED_E, excludeKey: 'isDisabledItem' as const, expected: ['a', 'c', 'e']},
        ])('excludes $kind between anchor and target from the batch', ({items, anchor, target, excludeKey, expected}) => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() =>
                useShiftRangeSelection<Row>(
                    makeParams({
                        items,
                        [excludeKey]: (r: Row) => !!r.isHeader || !!r.isDisabled,
                        onApplyRange,
                    }),
                ),
            );
            act(() => result.current.notifyAnchor(anchor));
            act(() => {
                result.current.applyShiftClick(target, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: expected, toDeselect: []});
        });

        it('keeps rows without a key out of the range batch', () => {
            const onApplyRange = makeApplyMock();
            const keylessRow: Row = {keyForList: ''};
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({items: [ROW_A, keylessRow, ROW_B], getItemKey: (row) => row.keyForList || null, onApplyRange})));
            act(() => result.current.notifyAnchor(ROW_A));
            act(() => {
                result.current.applyShiftClick(ROW_B, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['a', 'b'], toDeselect: []});
        });

        it('emits a single-row batch when the target equals the anchor', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({onApplyRange})));
            act(() => result.current.notifyAnchor(ROW_C));
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['c'], toDeselect: []});
        });
    });

    describe('session continuity', () => {
        it('deselects the tail when a second shift+click lands inside the existing range', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({onApplyRange})));
            act(() => result.current.notifyAnchor(ROW_A));
            act(() => {
                result.current.applyShiftClick(ROW_E, true);
            });
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });
            expect(nthBatchKeys(onApplyRange, 1)).toEqual({toSelect: ['a', 'b', 'c'], toDeselect: ['d', 'e']});
        });

        it('keeps the anchor stable when a second shift+click extends past the previous end', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({onApplyRange})));
            act(() => result.current.notifyAnchor(ROW_A));
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });
            act(() => {
                result.current.applyShiftClick(ROW_E, true);
            });
            expect(nthBatchKeys(onApplyRange, 1)).toEqual({toSelect: ['a', 'b', 'c', 'd', 'e'], toDeselect: []});
        });

        it('keeps the other side painted when a shift+click reverses direction across the anchor', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({onApplyRange})));
            act(() => result.current.notifyAnchor(ROW_C));
            act(() => {
                result.current.applyShiftClick(ROW_E, true);
            });
            // Crossing the anchor paints a..c without undoing d,e (Gmail/production behavior).
            act(() => {
                result.current.applyShiftClick(ROW_A, true);
            });
            expect(nthBatchKeys(onApplyRange, 1)).toEqual({toSelect: ['a', 'b', 'c'], toDeselect: []});
        });

        it('still collapses the endpoint side after a reversal painted both sides', () => {
            const onApplyRange = makeApplyMock();
            const selected = new Set(['c']);
            const isItemSelected = (row: Row) => selected.has(row.keyForList);
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({isItemSelected, onApplyRange})));
            // The reviewer's Case 3: click c, shift+click a (paints a,b), shift+click e — both sides stay selected.
            act(() => result.current.notifyAnchor(ROW_C));
            act(() => {
                result.current.applyShiftClick(ROW_A, true);
            });
            selected.add('a');
            selected.add('b');
            act(() => {
                result.current.applyShiftClick(ROW_E, true);
            });
            expect(nthBatchKeys(onApplyRange, 1)).toEqual({toSelect: ['c', 'd', 'e'], toDeselect: []});
            selected.add('d');
            selected.add('e');
            // A same-side shrink still collapses only its own side: e goes, a and b stay.
            act(() => {
                result.current.applyShiftClick(ROW_D, true);
            });
            expect(nthBatchKeys(onApplyRange, 2)).toEqual({toSelect: ['c', 'd'], toDeselect: ['e']});
        });

        it('ends the session when notifyAnchor fires mid-session', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({onApplyRange})));
            act(() => result.current.notifyAnchor(ROW_A));
            act(() => {
                result.current.applyShiftClick(ROW_E, true);
            });
            act(() => result.current.notifyAnchor(ROW_C));
            act(() => {
                result.current.applyShiftClick(ROW_D, true);
            });
            expect(nthBatchKeys(onApplyRange, 1)).toEqual({toSelect: ['c', 'd'], toDeselect: []});
        });

        it('re-emits the full range when a shift+click lands on the same target as the previous one', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({onApplyRange})));
            act(() => result.current.notifyAnchor(ROW_A));
            act(() => {
                result.current.applyShiftClick(ROW_D, true);
            });
            onApplyRange.mockClear();
            act(() => {
                result.current.applyShiftClick(ROW_D, true);
            });
            expect(onApplyRange).toHaveBeenCalledTimes(1);
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['a', 'b', 'c', 'd'], toDeselect: []});
        });

        it('starts fresh on the next shift+click after clearAnchor mid-session', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({onApplyRange})));
            act(() => result.current.notifyAnchor(ROW_A));
            act(() => {
                result.current.applyShiftClick(ROW_E, true);
            });
            act(() => result.current.clearAnchor());
            onApplyRange.mockClear();
            act(() => {
                result.current.notifyAnchor(ROW_C);
            });
            act(() => {
                result.current.applyShiftClick(ROW_D, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['c', 'd'], toDeselect: []});
        });
    });

    describe('seedFullRange', () => {
        it('seeds a span across the whole list so a subsequent shift+click collapses the selection', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({onApplyRange})));
            act(() => result.current.seedFullRange());
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['a', 'b', 'c'], toDeselect: ['d', 'e']});
        });

        it('collapses a row that was filtered out between Select All and the click, once it is back', () => {
            const onApplyRange = makeApplyMock();
            const {result, rerender} = renderHook((props: {items: Row[]}) => useShiftRangeSelection<Row>(makeParams({onApplyRange, items: props.items})), {initialProps: {items: ROWS}});

            // Given Select All over the whole list, which paints every row present
            act(() => result.current.seedFullRange());

            // When a filter hides the tail and a shift+click narrows what is left
            rerender({items: [ROW_A, ROW_B, ROW_C]});
            act(() => {
                result.current.applyShiftClick(ROW_B, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['a', 'b'], toDeselect: ['c']});

            // Then the rows that were hidden are still painted, so clearing the filter lets the next click collapse them
            rerender({items: ROWS});
            act(() => {
                result.current.applyShiftClick(ROW_A, true);
            });
            expect(nthBatchKeys(onApplyRange, 1)).toEqual({toSelect: ['a'], toDeselect: ['b', 'd', 'e']});
        });

        it('takes in rows that arrive between Select All and the click, so they collapse with the rest', () => {
            const onApplyRange = makeApplyMock();
            const {result, rerender} = renderHook((props: {items: Row[]}) => useShiftRangeSelection<Row>(makeParams({onApplyRange, items: props.items})), {
                initialProps: {items: [ROW_A, ROW_B]},
            });

            // Given Select All while only the first rows are on screen
            act(() => result.current.seedFullRange());

            // When the rest arrive and a shift+click lands on the second row
            rerender({items: ROWS});
            act(() => {
                result.current.applyShiftClick(ROW_B, true);
            });

            // Then the rows that arrived belong to the block and collapse with it
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['a', 'b'], toDeselect: ['c', 'd', 'e']});
        });

        it('resolves the seeded anchor against the order on screen at the click, so a re-sort after Select All trims from the new top', () => {
            const onApplyRange = makeApplyMock();
            const {result, rerender} = renderHook((props: {items: Row[]}) => useShiftRangeSelection<Row>(makeParams({onApplyRange, items: props.items, isItemSelected: () => true})), {
                initialProps: {items: ROWS},
            });

            // Given Select All over a b c d e
            act(() => result.current.seedFullRange());

            // When the list is re-sorted before the next click, as a column press does in the shared table
            rerender({items: [...ROWS].reverse()});
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });

            // Then it trims from the row now at the top down to the click, rather than from wherever the old first row moved to
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['e', 'd', 'c'], toDeselect: ['a', 'b']});
        });

        it('spans only selectable rows, skipping excluded ones', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({items: MIXED, onApplyRange, isDisabledItem: (row) => !!row.isDisabled})));
            act(() => result.current.seedFullRange());
            act(() => {
                result.current.applyShiftClick(MIXED_C, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['a', 'c'], toDeselect: ['e']});
        });

        it('is a safe no-op when there are no selectable rows', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({items: [], onApplyRange})));
            let applied = true;
            act(() => {
                result.current.seedFullRange();
                applied = result.current.applyShiftClick({keyForList: 'x'}, true);
            });
            expect(applied).toBe(false);
            expect(onApplyRange).not.toHaveBeenCalled();
        });
    });

    describe('seedRangeFromSelection', () => {
        it('seeds a block span over the selected extent so a subsequent shift+click collapses within the block', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({onApplyRange})));
            act(() => result.current.seedRangeFromSelection(['b', 'c', 'd']));
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['b', 'c'], toDeselect: ['d']});
        });

        it('extends the selection when the shift+click lands past the seeded block', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({onApplyRange})));
            act(() => result.current.seedRangeFromSelection(['b', 'c']));
            act(() => {
                result.current.applyShiftClick(ROW_E, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['b', 'c', 'd', 'e'], toDeselect: []});
        });

        it('paints only the passed keys when the selection has a gap', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({onApplyRange})));
            act(() => result.current.seedRangeFromSelection(['b', 'd']));
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['b', 'c'], toDeselect: ['d']});
        });

        it('leaves the session alone when the block turns out to hold no rows, since nothing was selected', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({onApplyRange})));
            // Given 'b' clicked plainly, and then a block seeded that holds no rows at all
            act(() => result.current.notifyAnchor(ROW_B));
            act(() => result.current.seedRangeFromSelection([]));

            // When a shift+click lands further down
            act(() => {
                result.current.applyShiftClick(ROW_D, true);
            });

            // Then it ranges from 'b' as if nothing had been seeded, since a block holding nothing selected nothing to narrow
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['b', 'c', 'd'], toDeselect: []});
        });

        it('starts at the clicked row when a seeded block resolves to no rows on screen, rather than sweeping from the top', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({onApplyRange})));

            // Given a block seeded for rows that are not on screen, as a collapsed group's are not
            act(() => result.current.seedRangeFromSelection((key) => key === 'not-in-this-list'));

            // When a shift+click lands
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });

            // Then it takes the clicked row alone: the block is what it would have narrowed, and none of it is here
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['c'], toDeselect: []});
        });

        it('resolves a seeded block against the rows the list holds at shift+click, not the ones it held when seeded', () => {
            const onApplyRange = makeApplyMock();
            // Given a block seeded while only `a` is in the list, so none of its rows can be resolved yet
            const {result, rerender} = renderHook((props: {items: Row[]}) => useShiftRangeSelection<Row>(makeParams({onApplyRange, items: props.items})), {initialProps: {items: [ROW_A]}});
            act(() => result.current.seedRangeFromSelection(['b', 'c', 'd']));

            // When the rest of the block arrives, the way a group's children do once it is expanded, and a shift+click lands inside it
            rerender({items: ROWS});
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });

            // Then it narrows onto the rows now on screen, rather than onto the empty list it was seeded against
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['b', 'c'], toDeselect: ['d']});
        });

        it('accepts a membership test, so a block can be seeded before any of its rows are known', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({onApplyRange})));

            // Given a block seeded as a test of what belongs to it rather than as a list of keys
            act(() => result.current.seedRangeFromSelection((key) => key === 'b' || key === 'c' || key === 'd'));

            // When a shift+click lands inside it
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });

            // Then it narrows the same way a listed block does, which is what lets Select All seed before a row is known
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['b', 'c'], toDeselect: ['d']});
        });
    });

    describe('shift+click always selects (no deselect mode)', () => {
        /** A live selection the tests mutate to mirror the toggle each click commits. */
        function makeSelection(...keys: string[]) {
            const selected = new Set(keys);
            return {selected, isItemSelected: (row: Row) => selected.has(row.keyForList)};
        }

        it('stays responsive after uncheck-then-shift (the reported dead-Shift flow)', () => {
            const onApplyRange = makeApplyMock();
            const {selected, isItemSelected} = makeSelection('a', 'b', 'c');
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({isItemSelected, onApplyRange})));
            // a..c checked; uncheck 'b', then shift+click 'e': unchecking never flips Shift into a deselect mode — the range selects b..e.
            act(() => result.current.notifyAnchor(ROW_B));
            selected.delete('b');
            act(() => {
                result.current.applyShiftClick(ROW_E, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['b', 'c', 'd', 'e'], toDeselect: []});
            // and the following shift+click keeps responding, moving the endpoint.
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });
            expect(nthBatchKeys(onApplyRange, 1)).toEqual({toSelect: ['b', 'c'], toDeselect: ['d', 'e']});
        });

        it('narrows only the block a cold click lands in, never another block the user picked', () => {
            const onApplyRange = makeApplyMock();
            // Given two groups selected from their headers, so every row in both reads as selected and none as picked on its own
            const twoBlocks: Row[] = [
                {keyForList: 'h1', isHeader: true},
                {keyForList: 'a'},
                {keyForList: 'b'},
                {keyForList: 'c'},
                {keyForList: 'h2', isHeader: true},
                {keyForList: 'd'},
                {keyForList: 'e'},
            ];
            const {result} = renderHook(() =>
                useShiftRangeSelection<Row>(
                    makeParams({items: twoBlocks, isHeaderItem: (row) => !!row.isHeader, isItemSelected: (row) => !row.isHeader, isItemProtected: () => false, onApplyRange}),
                ),
            );

            // When the first shift+click of a session lands inside the first group
            act(() => {
                result.current.applyShiftClick({keyForList: 'b'}, true);
            });

            // Then that group narrows and the second is left alone, rather than being given back for a click that never reached it
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['a', 'b'], toDeselect: ['c']});
        });

        it('anchors a cold click at the start of the block it lands in, so a later block narrows onto its own rows', () => {
            const onApplyRange = makeApplyMock();
            // Given the same two groups selected from their headers
            const twoBlocks: Row[] = [
                {keyForList: 'h1', isHeader: true},
                {keyForList: 'a'},
                {keyForList: 'b'},
                {keyForList: 'c'},
                {keyForList: 'h2', isHeader: true},
                {keyForList: 'd'},
                {keyForList: 'e'},
            ];
            const {result} = renderHook(() =>
                useShiftRangeSelection<Row>(
                    makeParams({items: twoBlocks, isHeaderItem: (row) => !!row.isHeader, isItemSelected: (row) => !row.isHeader, isItemProtected: () => false, onApplyRange}),
                ),
            );

            // When the first shift+click of a session lands on the second group's first row
            act(() => {
                result.current.applyShiftClick({keyForList: 'd'}, true);
            });

            // Then the range stays inside that group, rather than running from the first group and sweeping it into the span
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['d'], toDeselect: ['e']});
        });

        it('adopts an unprotected block on a cold click, anchoring in it and narrowing it in one go', () => {
            const onApplyRange = makeApplyMock();
            // Given rows b..e reading as selected with none of them picked on their own, which is how a group-level selection looks
            const {result} = renderHook(() =>
                useShiftRangeSelection<Row>(
                    makeParams({
                        isItemSelected: (row) => row.keyForList !== 'a',
                        isItemProtected: () => false,
                        onApplyRange,
                    }),
                ),
            );

            // When the first shift+click of all lands inside that block
            act(() => {
                result.current.applyShiftClick(ROW_D, true);
            });

            // Then it anchors in the block and narrows it at once, rather than a cold click only ever adding
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['b', 'c', 'd'], toDeselect: ['e']});

            // And the session carries on from that anchor, so the next click narrows again
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });
            expect(nthBatchKeys(onApplyRange, 1)).toEqual({toSelect: ['b', 'c'], toDeselect: ['d']});
        });

        it('adopts the block when the remembered anchor is gone, since that session is over', () => {
            const onApplyRange = makeApplyMock();
            const {result, rerender} = renderHook(
                ({items}: {items: Row[]}) => useShiftRangeSelection<Row>(makeParams({items, onApplyRange, isItemSelected: (row) => row.keyForList !== 'a', isItemProtected: () => false})),
                {initialProps: {items: [...ROWS]}},
            );
            // Given a session anchored on 'a', which the next render drops from the list
            act(() => result.current.notifyAnchor(ROW_A));
            rerender({items: ROWS.slice(1)});

            // When a shift+click lands inside the block of selected rows
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });

            // Then the block is adopted and narrowed, since an anchor the list no longer holds is a session that is over
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['b', 'c'], toDeselect: ['d', 'e']});
        });

        it('leaves a block alone when the session already has an anchor, so an unrelated range cannot dissolve it', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() =>
                useShiftRangeSelection<Row>(
                    makeParams({
                        isItemSelected: (row) => row.keyForList === 'd' || row.keyForList === 'e',
                        isItemProtected: () => false,
                        onApplyRange,
                    }),
                ),
            );
            // Given 'd' and 'e' selected as a block, and a plain click on 'a' that starts a session the block was never part of
            act(() => result.current.notifyAnchor(ROW_A));

            // When a shift+click lands next to that anchor
            act(() => {
                result.current.applyShiftClick(ROW_B, true);
            });

            // Then only the span is written and the block is left standing, rather than an unrelated range dissolving it
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['a', 'b'], toDeselect: []});
        });

        it('selects on a cold shift+click even when every row is already selected', () => {
            const onApplyRange = makeApplyMock();
            const {isItemSelected} = makeSelection('a', 'b', 'c', 'd', 'e');
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({isItemSelected, onApplyRange})));
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['a', 'b', 'c'], toDeselect: []});
        });

        it('never deselects rows that were selected before the session started', () => {
            const onApplyRange = makeApplyMock();
            const {selected, isItemSelected} = makeSelection('c', 'd');
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({isItemSelected, onApplyRange})));
            // c,d hand-picked earlier; click 'a', paint a..e, then shrink to a..b: only 'e' (painted by this session) collapses.
            act(() => result.current.notifyAnchor(ROW_A));
            selected.add('a');
            act(() => {
                result.current.applyShiftClick(ROW_E, true);
            });
            selected.add('b');
            selected.add('e');
            act(() => {
                result.current.applyShiftClick(ROW_B, true);
            });
            expect(nthBatchKeys(onApplyRange, 1)).toEqual({toSelect: ['a', 'b'], toDeselect: ['e']});
        });

        it('stops protecting pre-session rows once they are deselected (a clear ends the shield)', () => {
            const onApplyRange = makeApplyMock();
            const {selected, isItemSelected} = makeSelection('b');
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({isItemSelected, onApplyRange})));
            // b hand-picked, then a..c painted around it.
            act(() => result.current.notifyAnchor(ROW_C));
            selected.add('c');
            act(() => {
                result.current.applyShiftClick(ROW_A, true);
            });
            // Everything is cleared (e.g. the header checkbox); b's protection must end with its selection.
            selected.clear();
            act(() => {
                result.current.applyShiftClick(ROW_A, true);
            });
            selected.add('a');
            selected.add('b');
            selected.add('c');
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });
            expect(nthBatchKeys(onApplyRange, 2)).toEqual({toSelect: ['c'], toDeselect: ['a', 'b']});
        });

        it('collapses hand-picked rows after Select All (a seeded session owns its whole span)', () => {
            const onApplyRange = makeApplyMock();
            const {isItemSelected} = makeSelection('a', 'b', 'c', 'd', 'e');
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({isItemSelected, onApplyRange})));
            act(() => result.current.seedFullRange());
            act(() => {
                result.current.applyShiftClick(ROW_B, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['a', 'b'], toDeselect: ['c', 'd', 'e']});
        });
    });

    describe('items change mid-session', () => {
        it('still collapses surviving painted rows when the previous endpoint disappears mid-session', () => {
            const onApplyRange = makeApplyMock();
            const {result, rerender} = renderHook(({items}: {items: Row[]}) => useShiftRangeSelection<Row>(makeParams({items, onApplyRange})), {
                initialProps: {items: [...ROWS]},
            });
            act(() => result.current.notifyAnchor(ROW_A));
            act(() => {
                result.current.applyShiftClick(ROW_E, true);
            });
            // d and e are gone; c was painted, left the range, and still collapses — no phantom selection.
            rerender({items: ROWS.slice(0, 3)});
            onApplyRange.mockClear();
            act(() => {
                result.current.applyShiftClick(ROW_B, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['a', 'b'], toDeselect: ['c']});
        });

        it('collapses painted rows by key after the list is re-sorted mid-session', () => {
            const onApplyRange = makeApplyMock();
            const {result, rerender} = renderHook(({items}: {items: Row[]}) => useShiftRangeSelection<Row>(makeParams({items, onApplyRange})), {
                initialProps: {items: [...ROWS]},
            });
            act(() => result.current.notifyAnchor(ROW_B));
            act(() => {
                result.current.applyShiftClick(ROW_D, true);
            });
            // Re-sort moves painted 'c' outside the anchor..target index span; collapsing to just 'b' must still deselect it.
            rerender({items: [ROW_C, ROW_A, ROW_B, ROW_E, ROW_D]});
            onApplyRange.mockClear();
            act(() => {
                result.current.applyShiftClick(ROW_B, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['b'], toDeselect: ['c', 'd']});
        });

        it('defers the collapse of painted rows hidden mid-session until they reappear', () => {
            const onApplyRange = makeApplyMock();
            const {result, rerender} = renderHook(({items}: {items: Row[]}) => useShiftRangeSelection<Row>(makeParams({items, onApplyRange})), {
                initialProps: {items: [...ROWS]},
            });
            act(() => result.current.notifyAnchor(ROW_A));
            act(() => {
                result.current.applyShiftClick(ROW_E, true);
            });
            // d,e are hidden while the range shrinks: only visible c collapses now; d,e stay painted.
            rerender({items: ROWS.slice(0, 3)});
            act(() => {
                result.current.applyShiftClick(ROW_B, true);
            });
            expect(nthBatchKeys(onApplyRange, 1)).toEqual({toSelect: ['a', 'b'], toDeselect: ['c']});
            // Once d,e reappear, the next shrink finally collapses them.
            rerender({items: [...ROWS]});
            act(() => {
                result.current.applyShiftClick(ROW_A, true);
            });
            expect(nthBatchKeys(onApplyRange, 2)).toEqual({toSelect: ['a'], toDeselect: ['b', 'd', 'e']});
        });

        it('collapses a painted row that became disabled mid-session', () => {
            const onApplyRange = makeApplyMock();
            const {result, rerender} = renderHook(({items}: {items: Row[]}) => useShiftRangeSelection<Row>(makeParams({items, isDisabledItem: (row) => !!row.isDisabled, onApplyRange})), {
                initialProps: {items: [...ROWS]},
            });
            act(() => result.current.notifyAnchor(ROW_A));
            act(() => {
                result.current.applyShiftClick(ROW_E, true);
            });
            // c locks while still visible — the shrink must still uncheck it, since its own checkbox no longer can.
            rerender({items: [ROW_A, ROW_B, {keyForList: 'c', isDisabled: true}, ROW_D, ROW_E]});
            act(() => {
                result.current.applyShiftClick(ROW_B, true);
            });
            expect(nthBatchKeys(onApplyRange, 1)).toEqual({toSelect: ['a', 'b'], toDeselect: ['c', 'd', 'e']});
        });

        it('protects a hand-picked row that reappears and is re-painted mid-session', () => {
            const onApplyRange = makeApplyMock();
            const selected = new Set(['c']);
            const isItemSelected = (row: Row) => selected.has(row.keyForList);
            const {result, rerender} = renderHook(({items}: {items: Row[]}) => useShiftRangeSelection<Row>(makeParams({items, isItemSelected, onApplyRange})), {
                initialProps: {items: [ROW_A, ROW_B, ROW_D, ROW_E]},
            });
            act(() => result.current.notifyAnchor(ROW_A));
            selected.add('a');
            act(() => {
                result.current.applyShiftClick(ROW_E, true);
            });
            for (const key of ['b', 'd', 'e']) {
                selected.add(key);
            }
            // c reappears and the next shift+click re-paints across it — it must become protected, not claimed by the session.
            rerender({items: [...ROWS]});
            act(() => {
                result.current.applyShiftClick(ROW_E, true);
            });
            act(() => {
                result.current.applyShiftClick(ROW_B, true);
            });
            expect(nthBatchKeys(onApplyRange, 2)).toEqual({toSelect: ['a', 'b'], toDeselect: ['d', 'e']});
        });

        it('never collapses a hand-picked row that was hidden at session start and reappears mid-session', () => {
            const onApplyRange = makeApplyMock();
            const selected = new Set(['c']);
            const isItemSelected = (row: Row) => selected.has(row.keyForList);
            const {result, rerender} = renderHook(({items}: {items: Row[]}) => useShiftRangeSelection<Row>(makeParams({items, isItemSelected, onApplyRange})), {
                initialProps: {items: [ROW_A, ROW_B, ROW_D, ROW_E]},
            });
            // 'c' is hand-picked but filtered out, so the session-start snapshot can't see it; it must still survive the collapse below.
            act(() => result.current.notifyAnchor(ROW_A));
            selected.add('a');
            act(() => {
                result.current.applyShiftClick(ROW_E, true);
            });
            for (const key of ['b', 'd', 'e']) {
                selected.add(key);
            }
            rerender({items: [...ROWS]});
            onApplyRange.mockClear();
            act(() => {
                result.current.applyShiftClick(ROW_B, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['a', 'b'], toDeselect: ['d', 'e']});
        });

        it('keeps the anchor active when items shrink mid-session', () => {
            const onApplyRange = makeApplyMock();
            const {result, rerender} = renderHook(({items}: {items: Row[]}) => useShiftRangeSelection<Row>(makeParams({items, onApplyRange})), {
                initialProps: {items: [...ROWS]},
            });
            act(() => result.current.notifyAnchor(ROW_A));
            rerender({items: ROWS.slice(0, 3)});
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['a', 'b', 'c'], toDeselect: []});
        });

        it('falls back to a selected row when the ranging anchor disappears between shift+clicks', () => {
            const onApplyRange = makeApplyMock();
            // Selection includes 'c' which survives the items change — that becomes the fresh anchor.
            const {result, rerender} = renderHook(
                ({items}: {items: Row[]}) => useShiftRangeSelection<Row>(makeParams({items, onApplyRange, isItemSelected: (row) => row.keyForList === 'c'})),
                {
                    initialProps: {items: [...ROWS]},
                },
            );
            act(() => result.current.notifyAnchor(ROW_A));
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });
            rerender({items: ROWS.slice(1)});
            onApplyRange.mockClear();
            act(() => {
                result.current.applyShiftClick(ROW_E, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['c', 'd', 'e'], toDeselect: []});
        });

        it('falls back to the first selectable row when the ranging anchor disappears and nothing is selected', () => {
            const onApplyRange = makeApplyMock();
            const {result, rerender} = renderHook(({items}: {items: Row[]}) => useShiftRangeSelection<Row>(makeParams({items, onApplyRange})), {
                initialProps: {items: [...ROWS]},
            });
            act(() => result.current.notifyAnchor(ROW_A));
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });
            rerender({items: ROWS.slice(1)});
            onApplyRange.mockClear();
            act(() => {
                result.current.applyShiftClick(ROW_E, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['b', 'c', 'd', 'e'], toDeselect: []});
        });
    });

    describe('defensive bails', () => {
        it('returns false when every item is excluded and no anchor can be resolved', () => {
            const onApplyRange = makeApplyMock();
            const allHeaders: Row[] = [
                {keyForList: 'h1', isHeader: true},
                {keyForList: 'h2', isHeader: true},
            ];
            const [firstHeader] = allHeaders;
            const {result} = renderHook(() =>
                useShiftRangeSelection<Row>(
                    makeParams({
                        items: allHeaders,
                        isHeaderItem: (r) => !!r.isHeader,
                        onApplyRange,
                    }),
                ),
            );
            let applied = true;
            act(() => {
                applied = result.current.applyShiftClick(firstHeader, true);
            });
            expect(applied).toBe(false);
            expect(onApplyRange).not.toHaveBeenCalled();
        });

        it('ignores notifyAnchor when getItemKey returns null', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({getItemKey: (row) => row.keyForList || null, onApplyRange})));
            act(() => result.current.notifyAnchor({keyForList: ''}));
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });
            // The null-key notifyAnchor was ignored, so the next shift+click falls back to the first selectable row (a).
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['a', 'b', 'c'], toDeselect: []});
        });

        it('honors an empty-string anchor key when the list has such a row', () => {
            const onApplyRange = makeApplyMock();
            const emptyKeyRow: Row = {keyForList: ''};
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({items: [emptyKeyRow, ...ROWS], onApplyRange})));
            act(() => result.current.notifyAnchor(emptyKeyRow));
            act(() => {
                result.current.applyShiftClick(ROW_B, true);
            });
            expect(nthBatchKeys(onApplyRange, 0)).toEqual({toSelect: ['', 'a', 'b'], toDeselect: []});
        });

        it('does not emit a batch when clearAnchor fires on an idle hook', () => {
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({items: [], onApplyRange})));
            act(() => result.current.clearAnchor());
            expect(onApplyRange).not.toHaveBeenCalled();
        });
    });

    describe('work per click', () => {
        it('asks whether a row is protected only for the rows inside the range', () => {
            // Given a list whose protection test is costly in Search, so asking it for every row on each shift+click scales with the list
            const isItemProtected = jest.fn((row: Row) => row.keyForList === 'b');
            const onApplyRange = makeApplyMock();
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({isItemProtected, onApplyRange})));
            act(() => result.current.notifyAnchor(ROW_A));

            // When a shift+click spans the first three rows
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });

            // Then only those three rows are asked, and the protected one still stays out of what a later shrink gives back
            expect(isItemProtected.mock.calls.map(([row]) => row.keyForList)).toEqual(['a', 'b', 'c']);
            act(() => {
                result.current.applyShiftClick(ROW_A, true);
            });
            expect(nthBatchKeys(onApplyRange, 1)).toEqual({toSelect: ['a'], toDeselect: ['c']});
        });

        it('does not scan the list on a plain click once a shift+click has indexed the same rows', () => {
            // Given a list that keeps its rows and key function across clicks, and a shift+click that has indexed those rows
            const getItemKey = jest.fn((row: Row) => row.keyForList);
            const items = [...ROWS];
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({items, getItemKey})));
            act(() => result.current.notifyAnchor(ROW_A));
            act(() => {
                result.current.applyShiftClick(ROW_C, true);
            });
            getItemKey.mockClear();

            // When the user plain-clicks the last row
            act(() => result.current.notifyAnchor(ROW_E));

            // Then only the clicked row's key is read, rather than every row's key up to it
            expect(getItemKey).toHaveBeenCalledTimes(1);
        });

        it('stops at the clicked row on a plain click before the rows are indexed', () => {
            // Given a list whose rows have not been indexed, as after a table rebuilds its data on the previous click
            const getItemKey = jest.fn((row: Row) => row.keyForList);
            const {result} = renderHook(() => useShiftRangeSelection<Row>(makeParams({items: [...ROWS], getItemKey})));

            // When the user plain-clicks the second row
            act(() => result.current.notifyAnchor(ROW_B));

            // Then only the clicked row and the row above it are read, since indexing every row would cost more than the click needs
            expect(getItemKey.mock.calls.map(([row]) => row.keyForList)).toEqual(['b', 'a', 'b']);
        });

        it('reads the keys again when the same rows come with another key function', () => {
            // Given rows a shift+click indexed under one key function, which then come with another that names them differently
            const onApplyRange = makeApplyMock();
            const items = [...ROWS];
            const byKey = (row: Row) => row.keyForList;
            const byPrefixedKey = (row: Row) => `x-${row.keyForList}`;
            const {result, rerender} = renderHook(({getItemKey}: {getItemKey: (row: Row) => string}) => useShiftRangeSelection<Row>(makeParams({items, getItemKey, onApplyRange})), {
                initialProps: {getItemKey: byKey},
            });
            act(() => result.current.notifyAnchor(ROW_A));
            act(() => {
                result.current.applyShiftClick(ROW_B, true);
            });
            rerender({getItemKey: byPrefixedKey});

            // When a row is anchored under the new keys and a shift+click follows
            act(() => result.current.notifyAnchor(ROW_C));
            act(() => {
                result.current.applyShiftClick(ROW_E, true);
            });

            // Then the range starts at that row, which only the new keys can find
            expect(nthBatchKeys(onApplyRange, 1)).toEqual({toSelect: ['c', 'd', 'e'], toDeselect: []});
        });
    });
});

describe('getShiftKeyFromEvent', () => {
    it('returns false for nullish input', () => {
        expect(getShiftKeyFromEvent(undefined)).toBe(false);
        expect(getShiftKeyFromEvent(null)).toBe(false);
    });

    it('reads shiftKey from the outer event when present', () => {
        expect(getShiftKeyFromEvent({shiftKey: true})).toBe(true);
        expect(getShiftKeyFromEvent({shiftKey: false})).toBe(false);
    });

    it('falls back to nativeEvent.shiftKey when outer shiftKey is absent', () => {
        expect(getShiftKeyFromEvent({nativeEvent: {shiftKey: true}})).toBe(true);
        expect(getShiftKeyFromEvent({nativeEvent: {shiftKey: false}})).toBe(false);
    });

    it('prefers an explicit outer shiftKey false over nativeEvent shiftKey true', () => {
        expect(getShiftKeyFromEvent({shiftKey: false, nativeEvent: {shiftKey: true}})).toBe(false);
    });

    it('safely ignores a nativeEvent that lacks shiftKey or is not an object', () => {
        // nativeEvent is untyped (unknown), so the runtime guard must handle real RN press events, null, and non-objects without throwing.
        expect(getShiftKeyFromEvent({nativeEvent: {locationX: 5}})).toBe(false);
        expect(getShiftKeyFromEvent({nativeEvent: {}})).toBe(false);
        expect(getShiftKeyFromEvent({nativeEvent: null})).toBe(false);
        expect(getShiftKeyFromEvent({nativeEvent: 'shift'})).toBe(false);
    });
});

describe('applyShiftRangeBatchToKeySet', () => {
    type Item = {keyForList: string; isDisabled?: boolean};
    const getKey = (i: Item) => i.keyForList;

    it('returns a fresh set for an empty batch', () => {
        // Given a controlled selection in insertion order.
        const prev = new Set(['a', 'b']);

        // When the range makes no changes.
        const out = applyShiftRangeBatchToKeySet({toSelect: [], toDeselect: []}, prev, getKey);

        // Then the caller gets a new set with the same order and can keep using the old one.
        expect(Array.from(out)).toEqual(['a', 'b']);
        expect(out).not.toBe(prev);
    });

    it('adds toSelect keys when the previous list is empty', () => {
        const out = applyShiftRangeBatchToKeySet({toSelect: [{keyForList: 'a'}, {keyForList: 'b'}], toDeselect: []}, [] as string[], getKey);
        expect(Array.from(out)).toEqual(['a', 'b']);
    });

    it('adds toSelect keys, preserving prevKeys order then new keys', () => {
        const out = applyShiftRangeBatchToKeySet({toSelect: [{keyForList: 'c'}, {keyForList: 'd'}], toDeselect: []}, ['a', 'b'], getKey);
        expect(Array.from(out)).toEqual(['a', 'b', 'c', 'd']);
    });

    it('removes toDeselect keys', () => {
        const out = applyShiftRangeBatchToKeySet({toSelect: [], toDeselect: [{keyForList: 'b'}]}, ['a', 'b', 'c'], getKey);
        expect(Array.from(out)).toEqual(['a', 'c']);
    });

    it('dedupes new keys against prevKeys', () => {
        const out = applyShiftRangeBatchToKeySet({toSelect: [{keyForList: 'a'}, {keyForList: 'b'}, {keyForList: 'c'}], toDeselect: []}, ['a'], getKey);
        expect(Array.from(out)).toEqual(['a', 'b', 'c']);
    });

    it('dedupes keys already duplicated within prevKeys', () => {
        const out = applyShiftRangeBatchToKeySet({toSelect: [{keyForList: 'b'}], toDeselect: []}, ['a', 'a'], getKey);
        expect(Array.from(out)).toEqual(['a', 'b']);
    });

    it('re-adds a key at the end when it appears in both toDeselect and toSelect', () => {
        const out = applyShiftRangeBatchToKeySet({toSelect: [{keyForList: 'b'}], toDeselect: [{keyForList: 'b'}]}, ['a', 'b', 'c'], getKey);
        expect(Array.from(out)).toEqual(['a', 'c', 'b']);
    });

    it('skips items whose key is null/undefined', () => {
        type WithNullKey = {keyForList: string | null};
        const out = applyShiftRangeBatchToKeySet<WithNullKey, string>({toSelect: [{keyForList: null}, {keyForList: 'c'}], toDeselect: []}, ['a'], (i) => i.keyForList);
        expect(Array.from(out)).toEqual(['a', 'c']);
    });
});
