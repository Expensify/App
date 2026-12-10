import {useSearchQueryContext} from '@components/Search/SearchContext';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import useIsInlineEditLayout from './useIsInlineEditLayout';
import useOnyx from './useOnyx';
import usePermissions from './usePermissions';

/**
 * Edit mode of the Spend expense table, for its toolbar, rows and cells. It only applies to a flat list of expenses in
 * the wide layout. Elsewhere it is inactive, but a started session and its drafts stay until Save or Discard, so they
 * come back with the flat list.
 */
function useExpenseTableEditMode() {
    const {isBetaEnabled} = usePermissions();
    const isInlineEditLayout = useIsInlineEditLayout();
    const {currentSearchQueryJSON} = useSearchQueryContext();
    const [isStarted = false] = useOnyx(ONYXKEYS.RAM_ONLY_EXPENSE_TABLE_EDIT, {selector: (tableEdit) => !!tableEdit?.isActive});

    const isFlatExpenseList = currentSearchQueryJSON?.type === CONST.SEARCH.DATA_TYPES.EXPENSE && !currentSearchQueryJSON.groupBy;
    const isAvailable = isBetaEnabled(CONST.BETAS.TABLE_EDIT_MODE) && isInlineEditLayout && isFlatExpenseList;
    return {isAvailable, isActive: isAvailable && isStarted};
}

export default useExpenseTableEditMode;
