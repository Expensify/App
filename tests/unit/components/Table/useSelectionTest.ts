import {renderHook} from '@testing-library/react-native';

import useSelection from '@components/Table/middlewares/selection';
import type {UseSelectionProps} from '@components/Table/middlewares/selection';
import type {TableData} from '@components/Table/types';

type TestItem = TableData & {
    name: string;
};

function createItems(): TestItem[] {
    return [
        {keyForList: '1', name: 'One'},
        {keyForList: '2', name: 'Two'},
        {keyForList: '3', name: 'Three'},
        {keyForList: '4', name: 'Four', disabled: true},
        {keyForList: '5', name: 'Five', isSelectionDisabled: true},
    ];
}

const SELECTABLE_KEYS = new Set(['1', '2', '3']);

type RenderSelectionProps = {
    data: TestItem[];
    selectedKeys: ReadonlySet<string>;
};

function renderSelection(initialProps: RenderSelectionProps, onRowSelectionChange = jest.fn()) {
    const hook = renderHook(
        ({data, selectedKeys}: RenderSelectionProps) => {
            const props: UseSelectionProps<TestItem> = {
                data,
                selectedKeys,
                currentFilters: {},
                activeSearchString: '',
                onRowSelectionChange,
                isSelectionModeEnabled: false,
                setSelectionModeEnabled: jest.fn(),
                // Keeps the table from clearing the selection when it mounts, which would hide what these tests look at.
                shouldPreserveSelectionOnSearchAndFilter: true,
            };
            return useSelection<TestItem>(props);
        },
        {initialProps},
    );

    return {...hook, onRowSelectionChange};
}

function getSelectedKeys(rows: Array<{keyForList: string; selected?: boolean}>) {
    return rows.filter((row) => row.selected).map((row) => row.keyForList);
}

describe('useSelection middleware', () => {
    describe('selected flag on the rows', () => {
        it('marks the rows whose keys are selected', () => {
            // Given a table with two of its rows selected
            const {result} = renderSelection({data: createItems(), selectedKeys: new Set(['1', '3'])});

            // When the data goes through the selection middleware
            const rows = result.current.middleware(createItems());

            // Then only those two rows are flagged as selected
            expect(getSelectedKeys(rows)).toEqual(['1', '3']);
        });

        it('replaces only the rows whose selection changed when the data stays the same', () => {
            // Given a table whose rows were already built for a selection of one row. Cloning every row on each change made
            // selecting slow for tables with a very large number of rows.
            const data = createItems();
            const {result, rerender} = renderSelection({data, selectedKeys: new Set(['1'])});
            const firstRows = result.current.middleware(data);

            // When a second row is selected and the data array is the same one
            rerender({data, selectedKeys: new Set(['1', '2'])});
            const nextRows = result.current.middleware(data);

            // Then the newly selected row is a new object, while every other row keeps the object it already had
            expect(getSelectedKeys(nextRows)).toEqual(['1', '2']);
            expect(nextRows[1]).not.toBe(firstRows[1]);
            expect(nextRows[0]).toBe(firstRows[0]);
            expect(nextRows[2]).toBe(firstRows[2]);
            expect(nextRows[3]).toBe(firstRows[3]);
            expect(nextRows[4]).toBe(firstRows[4]);
        });

        it('clears the flag of only the row that was deselected after everything was selected', () => {
            // Given every selectable row selected
            const data = createItems();
            const {result, rerender} = renderSelection({data, selectedKeys: SELECTABLE_KEYS});
            const allSelectedRows = result.current.middleware(data);

            // When one of them is deselected
            rerender({data, selectedKeys: new Set(['1', '3'])});
            const rows = result.current.middleware(data);

            // Then that row is no longer flagged and the rows that kept their state are untouched
            expect(getSelectedKeys(rows)).toEqual(['1', '3']);
            expect(rows[1]).not.toBe(allSelectedRows[1]);
            expect(rows[0]).toBe(allSelectedRows[0]);
            expect(rows[2]).toBe(allSelectedRows[2]);
        });

        it('clears every flag when the selection is emptied', () => {
            // Given a table with a selection
            const data = createItems();
            const {result, rerender} = renderSelection({data, selectedKeys: SELECTABLE_KEYS});
            result.current.middleware(data);

            // When the selection is cleared
            rerender({data, selectedKeys: new Set()});

            // Then no row is flagged as selected
            expect(getSelectedKeys(result.current.middleware(data))).toEqual([]);
        });

        it('ignores selected keys that are not in the data', () => {
            // Given a selection that holds a key from rows that are no longer shown, as happens after the table is filtered
            const data = createItems();
            const {result, rerender} = renderSelection({data, selectedKeys: new Set()});
            result.current.middleware(data);

            // When that key is added to the selection of the same data
            rerender({data, selectedKeys: new Set(['missing', '2'])});

            // Then only the row that exists is flagged and nothing breaks for the other key
            expect(getSelectedKeys(result.current.middleware(data))).toEqual(['2']);
        });

        it('builds the rows again when the data is a new array', () => {
            // Given rows built for one data array
            const {result, rerender} = renderSelection({data: createItems(), selectedKeys: new Set(['1'])});
            const firstRows = result.current.middleware(createItems());

            // When the table gets a new array, which is how changed data reaches it
            const nextData = createItems();
            rerender({data: nextData, selectedKeys: new Set(['1'])});
            const nextRows = result.current.middleware(nextData);

            // Then the earlier row objects aren't reused, since they were built from the previous items
            expect(nextRows[0]).not.toBe(firstRows[0]);
            expect(getSelectedKeys(nextRows)).toEqual(['1']);
        });

        it('flags every row that shares a key after the selection changes', () => {
            // Given two rows that share a key, which a selection change can't tell apart by key
            const data: TestItem[] = [
                {keyForList: 'same', name: 'First'},
                {keyForList: 'same', name: 'Second'},
                {keyForList: 'other', name: 'Other'},
            ];
            const {result, rerender} = renderSelection({data, selectedKeys: new Set()});
            result.current.middleware(data);

            // When that key is selected for the same data
            rerender({data, selectedKeys: new Set(['same'])});

            // Then both rows are flagged, as they would be when every row is built from scratch
            expect(getSelectedKeys(result.current.middleware(data))).toEqual(['same', 'same']);
        });
    });

    describe('handleSelectAll', () => {
        it('selects every row that can be selected when nothing is selected', () => {
            // Given a table with no selection and rows that can't be selected
            const {result, onRowSelectionChange} = renderSelection({data: createItems(), selectedKeys: new Set()});

            // When select all is pressed
            result.current.methods.handleSelectAll();

            // Then the disabled rows and the rows with selection turned off are left out
            expect(onRowSelectionChange).toHaveBeenCalledWith(SELECTABLE_KEYS);
        });

        it('counts shared row keys once so the header can recognize a full selection', () => {
            // Given a table with two selectable rows whose shared key selects both at once.
            const data: TestItem[] = [
                {keyForList: 'same', name: 'First'},
                {keyForList: 'same', name: 'Second'},
            ];
            const {result, onRowSelectionChange} = renderSelection({data, selectedKeys: new Set()});

            // When the header selects all rows.
            result.current.methods.handleSelectAll();

            // Then the selected set and the selectable count use the same key count.
            expect(result.current.selectableCount).toBe(1);
            expect(onRowSelectionChange).toHaveBeenCalledWith(new Set(['same']));
        });

        it('clears the selection when only some rows are selected', () => {
            // Given a partial selection
            const {result, onRowSelectionChange} = renderSelection({data: createItems(), selectedKeys: new Set(['1'])});

            // When select all is pressed
            result.current.methods.handleSelectAll();

            // Then the selection is emptied rather than extended
            expect(onRowSelectionChange).toHaveBeenCalledWith(new Set());
        });

        it('clears the selection when every selectable row is selected', () => {
            // Given everything selected
            const {result, onRowSelectionChange} = renderSelection({data: createItems(), selectedKeys: SELECTABLE_KEYS});

            // When select all is pressed
            result.current.methods.handleSelectAll();

            // Then the selection is emptied
            expect(onRowSelectionChange).toHaveBeenCalledWith(new Set());
        });
    });

    describe('handleSingleRowSelection', () => {
        it('adds a row that is not selected yet', () => {
            // Given a selection of one row
            const selectedKeys = new Set(['1']);
            const onRowSelectionChange = jest.fn<void, [ReadonlySet<string>]>();
            const {result} = renderSelection({data: createItems(), selectedKeys}, onRowSelectionChange);

            // When another row is toggled
            result.current.methods.handleSingleRowSelection('2');

            // Then it is added after the existing keys, leaving the owner's current selection unchanged.
            expect(Array.from(onRowSelectionChange.mock.calls[0][0])).toEqual(['1', '2']);
            expect(selectedKeys).toEqual(new Set(['1']));
        });

        it('removes a row that is already selected and keeps the others in order', () => {
            // Given three selected rows
            const onRowSelectionChange = jest.fn<void, [ReadonlySet<string>]>();
            const {result} = renderSelection({data: createItems(), selectedKeys: SELECTABLE_KEYS}, onRowSelectionChange);

            // When the middle one is toggled
            result.current.methods.handleSingleRowSelection('2');

            // Then only that row is removed
            expect(Array.from(onRowSelectionChange.mock.calls[0][0])).toEqual(['1', '3']);
        });

        it('ignores a row that is disabled', () => {
            // Given a table that has a disabled row
            const {result, onRowSelectionChange} = renderSelection({data: createItems(), selectedKeys: new Set()});

            // When the disabled row is toggled
            result.current.methods.handleSingleRowSelection('4');

            // Then the selection doesn't change
            expect(onRowSelectionChange).not.toHaveBeenCalled();
        });

        it('answers for the first of two rows that share a key, as a scan of the data does', () => {
            // Given two rows that share a key, the first of them disabled, so the key lookup has to pick the same row a scan would
            const data: TestItem[] = [
                {keyForList: 'same', name: 'First', disabled: true},
                {keyForList: 'same', name: 'Second'},
            ];
            const {result, onRowSelectionChange} = renderSelection({data, selectedKeys: new Set()});

            // When that key is toggled
            result.current.methods.handleSingleRowSelection('same');

            // Then the disabled first row decides, and the selection doesn't change
            expect(onRowSelectionChange).not.toHaveBeenCalled();
        });
    });

    describe('when the table unmounts', () => {
        it('clears through the latest callback from the owner, and only then', () => {
            // Given a table whose owner hands it a new selection callback after it mounted
            const data = createItems();
            const callbackAtMount = jest.fn<void, [ReadonlySet<string>]>();
            const latestCallback = jest.fn<void, [ReadonlySet<string>]>();
            const {rerender, unmount} = renderHook(
                ({onRowSelectionChange}: {onRowSelectionChange: (keys: ReadonlySet<string>) => void}) =>
                    useSelection<TestItem>({
                        data,
                        selectedKeys: new Set(['1']),
                        currentFilters: {},
                        activeSearchString: '',
                        onRowSelectionChange,
                        isSelectionModeEnabled: false,
                        setSelectionModeEnabled: jest.fn(),
                        shouldPreserveSelectionOnSearchAndFilter: true,
                    }),
                {initialProps: {onRowSelectionChange: callbackAtMount}},
            );
            rerender({onRowSelectionChange: latestCallback});
            expect(latestCallback).not.toHaveBeenCalled();

            // When the table unmounts
            unmount();

            // Then the selection is cleared once, through the callback the owner passed last
            expect(latestCallback).toHaveBeenCalledTimes(1);
            expect(latestCallback).toHaveBeenCalledWith(new Set());
            expect(callbackAtMount).not.toHaveBeenCalled();
        });
    });
});
