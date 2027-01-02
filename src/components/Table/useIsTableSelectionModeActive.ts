import {useContext} from 'react';

import TableContext from './TableContext';

/**
 * Whether rows of the surrounding table are selected or its mobile selection mode is on. The inline edit cells use it
 * to pause editing, so row data doesn't depend on the selection and selecting a row doesn't rebuild every row.
 * The cells are used outside a table too, so the context is read directly: its default has no selection.
 */
function useIsTableSelectionModeActive(): boolean {
    const {selectedKeys, isMobileSelectionEnabled} = useContext(TableContext);

    return selectedKeys.length > 0 || isMobileSelectionEnabled;
}

export default useIsTableSelectionModeActive;
