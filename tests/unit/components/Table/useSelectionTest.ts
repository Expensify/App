import {renderHook} from '@testing-library/react-native';

import useSelection from '@components/Table/middlewares/selection';
import type {UseSelectionProps} from '@components/Table/middlewares/selection';
import type {TableData} from '@components/Table/types';

type TestItem = TableData & {
    name: string;
};

jest.mock('@react-navigation/native', () => ({
    useIsFocused: jest.fn(() => true),
}));

jest.mock('@hooks/useResponsiveLayout', () => ({
    __esModule: true,
    default: jest.fn(() => ({shouldUseNarrowLayout: false, isSmallScreenWidth: false})),
}));

function createItems(): TestItem[] {
    return [
        {keyForList: '1', name: 'One'},
        {keyForList: '2', name: 'Two'},
        {keyForList: '3', name: 'Three'},
        {keyForList: '4', name: 'Four', disabled: true},
        {keyForList: '5', name: 'Five', isSelectionDisabled: true},
    ];
}

const SELECTABLE_KEYS = ['1', '2', '3'];

type RenderSelectionProps = {
    data: TestItem[];
    selectedKeys: string[];
};

function renderSelection(initialProps: RenderSelectionProps, onRowSelectionChange = jest.fn()) {
    const hook = renderHook(
        ({data, selectedKeys}: RenderSelectionProps) => {
            const props: UseSelectionProps<TestItem> = {
                data,
                originalSelectableCount: data.length,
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
            const {result} = renderSelection({data: createItems(), selectedKeys: ['1', '3']});

            // When the data goes through the selection middleware
            const rows = result.current.middleware(createItems());

            // Then only those two rows are flagged as selected
            expect(getSelectedKeys(rows)).toEqual(['1', '3']);
        });

        it('replaces only the rows whose selection changed when the data stays the same', () => {
            // Given a table whose rows were already built for a selection of one row. Cloning every row on each change made
            // selecting slow for tables with a very large number of rows.
            const data = createItems();
            const {result, rerender} = renderSelection({data, selectedKeys: ['1']});
            const firstRows = result.current.middleware(data);

            // When a second row is selected and the data array is the same one
            rerender({data, selectedKeys: ['1', '2']});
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
            rerender({data, selectedKeys: ['1', '3']});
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
            rerender({data, selectedKeys: []});

            // Then no row is flagged as selected
            expect(getSelectedKeys(result.current.middleware(data))).toEqual([]);
        });

        it('ignores selected keys that are not in the data', () => {
            // Given a selection that holds a key from rows that are no longer shown, as happens after the table is filtered
            const data = createItems();
            const {result, rerender} = renderSelection({data, selectedKeys: []});
            result.current.middleware(data);

            // When that key is added to the selection of the same data
            rerender({data, selectedKeys: ['missing', '2']});

            // Then only the row that exists is flagged and nothing breaks for the other key
            expect(getSelectedKeys(result.current.middleware(data))).toEqual(['2']);
        });

        it('builds the rows again when the data is a new array', () => {
            // Given rows built for one data array
            const {result, rerender} = renderSelection({data: createItems(), selectedKeys: ['1']});
            const firstRows = result.current.middleware(createItems());

            // When the table gets a new array, which is how changed data reaches it
            const nextData = createItems();
            rerender({data: nextData, selectedKeys: ['1']});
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
            const {result, rerender} = renderSelection({data, selectedKeys: []});
            result.current.middleware(data);

            // When that key is selected for the same data
            rerender({data, selectedKeys: ['same']});

            // Then both rows are flagged, as they would be when every row is built from scratch
            expect(getSelectedKeys(result.current.middleware(data))).toEqual(['same', 'same']);
        });
    });

    describe('handleSelectAll', () => {
        it('selects every row that can be selected when nothing is selected', () => {
            // Given a table with no selection and rows that can't be selected
            const {result, onRowSelectionChange} = renderSelection({data: createItems(), selectedKeys: []});

            // When select all is pressed
            result.current.methods.handleSelectAll();

            // Then the disabled rows and the rows with selection turned off are left out
            expect(onRowSelectionChange).toHaveBeenCalledWith(SELECTABLE_KEYS);
        });

        it('clears the selection when only some rows are selected', () => {
            // Given a partial selection
            const {result, onRowSelectionChange} = renderSelection({data: createItems(), selectedKeys: ['1']});

            // When select all is pressed
            result.current.methods.handleSelectAll();

            // Then the selection is emptied rather than extended
            expect(onRowSelectionChange).toHaveBeenCalledWith([]);
        });

        it('clears the selection when every selectable row is selected', () => {
            // Given everything selected
            const {result, onRowSelectionChange} = renderSelection({data: createItems(), selectedKeys: SELECTABLE_KEYS});

            // When select all is pressed
            result.current.methods.handleSelectAll();

            // Then the selection is emptied
            expect(onRowSelectionChange).toHaveBeenCalledWith([]);
        });
    });

    describe('selectAllRows', () => {
        it('adds the rows that are missing and keeps the ones already selected', () => {
            // Given a partial selection that also holds a key from a row the current filter hides
            const {result, onRowSelectionChange} = renderSelection({data: createItems(), selectedKeys: ['hidden', '2']});

            // When every row is selected from the keyboard
            result.current.methods.selectAllRows();

            // Then nothing is cleared, unlike the header checkbox, and the rows that can't be selected are left out
            expect(onRowSelectionChange).toHaveBeenCalledTimes(1);
            expect(onRowSelectionChange).toHaveBeenCalledWith(['hidden', '2', '1', '3']);
        });

        it('reports no change when every row is already selected', () => {
            // Given everything selected
            const {result, onRowSelectionChange} = renderSelection({data: createItems(), selectedKeys: SELECTABLE_KEYS});

            // When every row is selected again
            result.current.methods.selectAllRows();

            // Then the page isn't handed a new array, which would render the whole table for nothing
            expect(onRowSelectionChange).not.toHaveBeenCalled();
        });

        it('lets the next shift+click narrow the selection', () => {
            // Given every row selected from the keyboard
            const data = createItems();
            const {result, rerender, onRowSelectionChange} = renderSelection({data, selectedKeys: []});
            result.current.methods.selectAllRows();
            rerender({data, selectedKeys: SELECTABLE_KEYS});

            // When the second row is shift+clicked
            result.current.methods.handleMultipleRowSelection('2');

            // Then the range starts at the first row and gives back what is below, as it does after the header checkbox
            expect(onRowSelectionChange).toHaveBeenLastCalledWith(['1', '2']);
        });
    });

    describe('setSelectionAnchor', () => {
        it('starts the next range at that row without selecting anything by itself', () => {
            // Given a table with no selection, where a range would start at the first row by default
            const {result, onRowSelectionChange} = renderSelection({data: createItems(), selectedKeys: []});

            // When the anchor is set on the second row
            result.current.methods.setSelectionAnchor('2');

            // Then the selection stays as it was
            expect(onRowSelectionChange).not.toHaveBeenCalled();

            // When the range is extended to the third row
            result.current.methods.handleMultipleRowSelection('3');

            // Then it covers the anchor and the target, and not the rows above
            expect(onRowSelectionChange).toHaveBeenCalledWith(['2', '3']);
        });
    });

    describe('handleSingleRowSelection', () => {
        it('adds a row that is not selected yet', () => {
            // Given a selection of one row
            const {result, onRowSelectionChange} = renderSelection({data: createItems(), selectedKeys: ['1']});

            // When another row is toggled
            result.current.methods.handleSingleRowSelection('2');

            // Then it is added after the existing ones
            expect(onRowSelectionChange).toHaveBeenCalledWith(['1', '2']);
        });

        it('removes a row that is already selected and keeps the others in order', () => {
            // Given three selected rows
            const {result, onRowSelectionChange} = renderSelection({data: createItems(), selectedKeys: SELECTABLE_KEYS});

            // When the middle one is toggled
            result.current.methods.handleSingleRowSelection('2');

            // Then only that row is removed
            expect(onRowSelectionChange).toHaveBeenCalledWith(['1', '3']);
        });

        it('ignores a row that is disabled', () => {
            // Given a table that has a disabled row
            const {result, onRowSelectionChange} = renderSelection({data: createItems(), selectedKeys: []});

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
            const {result, onRowSelectionChange} = renderSelection({data, selectedKeys: []});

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
            const callbackAtMount = jest.fn<void, [string[]]>();
            const latestCallback = jest.fn<void, [string[]]>();
            const {rerender, unmount} = renderHook(
                ({onRowSelectionChange}: {onRowSelectionChange: (keys: string[]) => void}) =>
                    useSelection<TestItem>({
                        data,
                        originalSelectableCount: data.length,
                        selectedKeys: ['1'],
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
            expect(latestCallback).toHaveBeenCalledWith([]);
            expect(callbackAtMount).not.toHaveBeenCalled();
        });
    });
});
