import type {TableData} from './types';

function isRowSelectable<DataType extends TableData>(row: DataType | undefined): row is DataType {
    return !!row && !row.disabled && !row.isSelectionDisabled;
}

export default isRowSelectable;
