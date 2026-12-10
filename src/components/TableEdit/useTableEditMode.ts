import {useContext} from 'react';

import {TableEditContext} from './TableEditContext';

/** Edit mode state for rows and toolbars. Outside a TableEditProvider, edit mode is never available. */
function useTableEditMode() {
    const session = useContext(TableEditContext);
    return {isAvailable: !!session?.isAvailable, isActive: !!session?.isActive};
}

export default useTableEditMode;
