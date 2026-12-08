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
            // When the visible columns are computed in the wide layout
            // Then the table shows exactly its defaults, which is what a user who never opened the columns settings page expects
            expect(getVisible(undefined)).toEqual(DEFAULT_COLUMNS);
        });

        it('ignores the saved selection outside the wide layout', () => {
            // Given a saved selection
            // When the visible columns are computed in a narrow or medium layout
            // Then the defaults show, because custom columns are a large-screen feature and smaller layouts must not change
            expect(getVisible(['tax', 'name'], false)).toEqual(DEFAULT_COLUMNS);
        });

        it('shows the saved columns in saved order', () => {
            // Given a saved selection that reorders columns and turns one on
            // When the visible columns are computed
            // Then the table follows the user's order
            expect(getVisible(['tax', 'name', 'status'])).toEqual(['tax', 'name', 'status']);
        });

        it('skips saved columns the workspace does not support and names it does not know', () => {
            // Given a workspace without the tax column and a saved name from another app version
            const availableColumns = AVAILABLE_COLUMNS.filter((column) => column !== 'tax');

            // When the visible columns are computed
            const visibleColumns = getVisible(['rate', 'tax', 'unknownColumn', 'name'], true, availableColumns);

            // Then only the supported columns show, so one bad name never hides the rest of the selection
            expect(visibleColumns).toEqual(['rate', 'name']);
        });

        it('adds a missing required column at its default position', () => {
            // Given a saved selection that lacks the required name column, which is second by default
            // When the visible columns are computed
            // Then the required column goes back to its default index rather than the start
            expect(getVisible(['rate', 'status', 'endDate'])).toEqual(['rate', 'name', 'status', 'endDate']);
        });

        it('appends a missing required column when the selection is shorter than its default index', () => {
            // Given a required column that is fourth by default and a one-column selection
            // When the visible columns are computed
            // Then it is appended, since there is no fourth position to put it at
            expect(getVisible(['rate'], true, AVAILABLE_COLUMNS, ['startDate'])).toEqual(['rate', 'startDate']);
        });

        it('shows each saved column once', () => {
            // Given a saved selection that repeats a column
            // When the visible columns are computed
            // Then the duplicate is dropped, because two cells for one column would break the header alignment
            expect(getVisible(['name', 'rate', 'rate'])).toEqual(['name', 'rate']);
        });
    });

    describe('getTableColumnsToSave', () => {
        it('saves nothing when the pick matches what the table shows', () => {
            // Given the columns settings page opened on the table's data-driven defaults
            // When the user saves without changes
            const columnsToSave = getTableColumnsToSave(['status', 'name'], ['status', 'name'], undefined, AVAILABLE_COLUMNS);

            // Then nothing is saved, so those defaults keep following the data instead of being pinned
            expect(columnsToSave).toBeUndefined();
        });

        it('saves the picked columns when nothing was saved', () => {
            // Given no saved selection
            // When the user saves a changed selection
            const columnsToSave = getTableColumnsToSave(['name', 'rate'], ['name'], undefined, AVAILABLE_COLUMNS);

            // Then the picked columns are saved as they are
            expect(columnsToSave).toEqual(['name', 'rate']);
        });

        it('keeps a saved column this workspace does not offer right after the column it followed', () => {
            // Given a saved selection made on a workspace that offers the tax column
            const savedColumns = ['name', 'tax', 'rate'];

            // When the user saves on a workspace without it
            const columnsToSave = getTableColumnsToSave(['rate', 'name', 'status'], ['name', 'rate'], savedColumns, ['status', 'name', 'rate']);

            // Then the tax column stays saved for the other workspaces, still after the name column
            expect(columnsToSave).toEqual(['rate', 'name', 'tax', 'status']);
        });

        it('keeps a leading unavailable column at the start', () => {
            // Given a saved selection that starts with a column this workspace lacks
            // When the user saves
            const columnsToSave = getTableColumnsToSave(['name', 'rate'], ['name'], ['tax', 'name'], ['name', 'rate']);

            // Then it keeps its leading position
            expect(columnsToSave).toEqual(['tax', 'name', 'rate']);
        });

        it('anchors an unavailable column to the nearest earlier column that is still picked', () => {
            // Given two unavailable columns after a column the user now turns off
            const savedColumns = ['name', 'rate', 'tax', 'endDate', 'status'];

            // When the user saves without the rate column
            const columnsToSave = getTableColumnsToSave(['status', 'name'], ['name', 'rate', 'status'], savedColumns, ['status', 'name', 'rate']);

            // Then both unavailable columns follow the name column, in their saved order
            expect(columnsToSave).toEqual(['status', 'name', 'tax', 'endDate']);
        });
    });
});
