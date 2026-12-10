import {getTableColumnsToSave, getVisibleTableColumns} from '@libs/WorkspaceTableColumnsUtils';

type Column = 'status' | 'name' | 'rate' | 'startDate' | 'endDate' | 'tax';

const AVAILABLE_COLUMNS: Column[] = ['status', 'name', 'rate', 'startDate', 'endDate', 'tax'];
const DEFAULT_COLUMNS: Column[] = ['status', 'name', 'rate'];
const REQUIRED_COLUMNS: Column[] = ['name'];

function getVisible(savedColumns: string[] | undefined, isWideLayout = true, availableColumns = AVAILABLE_COLUMNS, requiredColumns = REQUIRED_COLUMNS) {
    return getVisibleTableColumns({availableColumns, defaultColumns: DEFAULT_COLUMNS, requiredColumns, savedColumns, isWideLayout});
}

describe('TableColumnsUtils', () => {
    describe('getVisibleTableColumns', () => {
        it('shows the default columns when nothing is saved', () => {
            // Given no saved selection
            // When the visible columns are computed
            // Then the default columns show
            expect(getVisible(undefined)).toEqual(DEFAULT_COLUMNS);
        });

        it('ignores the saved selection outside the wide layout', () => {
            // Given a saved selection
            // When the visible columns are computed in a narrow or medium layout
            // Then the default columns show
            expect(getVisible(['tax', 'name'], false)).toEqual(DEFAULT_COLUMNS);
        });

        it('shows the saved columns in saved order', () => {
            // Given a saved selection in a custom order
            // When the visible columns are computed
            // Then the columns show in the saved order
            expect(getVisible(['tax', 'name', 'status'])).toEqual(['tax', 'name', 'status']);
        });

        it('skips saved columns the workspace does not support', () => {
            // Given a workspace without the tax column and a saved selection with tax and an unknown column
            const availableColumns = AVAILABLE_COLUMNS.filter((column) => column !== 'tax');

            // When the visible columns are computed
            const visibleColumns = getVisible(['rate', 'tax', 'unknownColumn', 'name'], true, availableColumns);

            // Then only the supported columns show
            expect(visibleColumns).toEqual(['rate', 'name']);
        });

        it('puts a missing required column at its default position', () => {
            // Given a saved selection without the required name column. Name is second by default.
            // When the visible columns are computed
            // Then name is inserted second
            expect(getVisible(['rate', 'status', 'endDate'])).toEqual(['rate', 'name', 'status', 'endDate']);
        });

        it('appends a missing required column when the selection is too short for its default position', () => {
            // Given a one-column selection and a required column that is fourth by default
            // When the visible columns are computed
            // Then the required column is added at the end
            expect(getVisible(['rate'], true, AVAILABLE_COLUMNS, ['startDate'])).toEqual(['rate', 'startDate']);
        });

        it('drops repeated saved columns', () => {
            // Given a saved selection that repeats a column
            // When the visible columns are computed
            // Then the column shows once
            expect(getVisible(['name', 'rate', 'rate'])).toEqual(['name', 'rate']);
        });
    });

    describe('getTableColumnsToSave', () => {
        it('saves nothing when the pick matches what the table shows', () => {
            // Given the columns settings page shows the table's current columns
            // When the user saves without changes
            const columnsToSave = getTableColumnsToSave(['status', 'name'], ['status', 'name'], undefined, AVAILABLE_COLUMNS);

            // Then nothing is saved
            expect(columnsToSave).toBeUndefined();
        });

        it('saves the picked columns when nothing was saved', () => {
            // Given no saved selection
            // When the user saves a changed selection
            const columnsToSave = getTableColumnsToSave(['name', 'rate'], ['name'], undefined, AVAILABLE_COLUMNS);

            // Then the picked columns are saved
            expect(columnsToSave).toEqual(['name', 'rate']);
        });

        it('keeps a saved column the workspace does not offer after the column it followed', () => {
            // Given a saved selection with tax after name
            const savedColumns = ['name', 'tax', 'rate'];

            // When the user saves on a workspace without tax
            const columnsToSave = getTableColumnsToSave(['rate', 'name', 'status'], ['name', 'rate'], savedColumns, ['status', 'name', 'rate']);

            // Then tax is saved after name
            expect(columnsToSave).toEqual(['rate', 'name', 'tax', 'status']);
        });

        it('keeps an unavailable first column first', () => {
            // Given a saved selection that starts with a column this workspace lacks
            // When the user saves
            const columnsToSave = getTableColumnsToSave(['name', 'rate'], ['name'], ['tax', 'name'], ['name', 'rate']);

            // Then that column is saved first
            expect(columnsToSave).toEqual(['tax', 'name', 'rate']);
        });

        it('puts unavailable columns after the nearest earlier picked column', () => {
            // Given a saved selection with two unavailable columns after rate
            const savedColumns = ['name', 'rate', 'tax', 'endDate', 'status'];

            // When the user saves without rate
            const columnsToSave = getTableColumnsToSave(['status', 'name'], ['name', 'rate', 'status'], savedColumns, ['status', 'name', 'rate']);

            // Then both unavailable columns are saved after name in their saved order
            expect(columnsToSave).toEqual(['status', 'name', 'tax', 'endDate']);
        });
    });
});
