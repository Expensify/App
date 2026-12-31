import {useTableContext} from './TableContext';

/**
 * Whether rows are selected or the mobile selection mode is on. Rows read it themselves to pause inline editing, so
 * that selecting a row doesn't rebuild the data of every row.
 */
function useIsTableSelectionModeActive(): boolean {
    const {selectedKeys, isMobileSelectionEnabled} = useTableContext();

    return selectedKeys.length > 0 || isMobileSelectionEnabled;
}

export default useIsTableSelectionModeActive;
