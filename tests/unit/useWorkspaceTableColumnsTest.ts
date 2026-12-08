import {renderHook} from '@testing-library/react-native';

import useOnyx from '@hooks/useOnyx';
import useWorkspaceTableColumns from '@hooks/useWorkspaceTableColumns';

import {setTableColumns} from '@libs/actions/TableColumns';

import CONST from '@src/CONST';

jest.mock('@hooks/useOnyx', () => jest.fn());
jest.mock('@libs/actions/TableColumns', () => ({setTableColumns: jest.fn()}));

const TABLE_ID = CONST.TABLES.WORKSPACE_CUSTOM_COLUMNS_TABLE_IDS.MEMBERS;
const AVAILABLE_COLUMNS = ['member', 'approver', 'customField1', 'role'];

function renderColumns(savedColumns: string[] | undefined) {
    jest.mocked(useOnyx).mockReturnValue([savedColumns, {status: 'loaded'}]);
    const {result} = renderHook(() => useWorkspaceTableColumns(TABLE_ID));
    return result.current;
}

describe('useWorkspaceTableColumns', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('stores nothing when the user saves the columns the table shows', () => {
        // Given no saved selection, so the table shows its defaults
        const columns = renderColumns(undefined);

        // When the user saves the columns the table already shows
        columns.saveColumns(['member', 'customField1', 'role'], ['member', 'customField1', 'role'], AVAILABLE_COLUMNS);

        // Then nothing is stored, so data-driven defaults aren't pinned
        expect(setTableColumns).not.toHaveBeenCalled();
    });

    it('saves a changed selection and keeps saved columns this workspace lacks', () => {
        // Given a selection saved on another workspace with a column this one doesn't offer
        const savedColumns = ['member', 'officeLocation', 'role'];
        const columns = renderColumns(savedColumns);

        // When the user adds the approver column and saves
        columns.saveColumns(['member', 'role', 'approver'], ['member', 'role'], AVAILABLE_COLUMNS);

        // Then the new order is saved with the unavailable column kept after the column it followed
        expect(setTableColumns).toHaveBeenCalledWith(TABLE_ID, ['member', 'officeLocation', 'role', 'approver'], savedColumns);
    });

    it('clears the saved selection on reset', () => {
        // Given a saved selection
        const savedColumns = ['role', 'member'];
        const columns = renderColumns(savedColumns);

        // When the user resets the columns
        columns.resetColumns();

        // Then an empty list is saved, which the server treats as no selection
        expect(setTableColumns).toHaveBeenCalledWith(TABLE_ID, [], savedColumns);
    });
});
