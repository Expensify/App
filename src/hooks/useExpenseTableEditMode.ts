import {useSearchQueryContext} from '@components/Search/SearchContext';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import startedQueryHashSelector from '@selectors/ExpenseTableEdit';

import useIsInlineEditLayout from './useIsInlineEditLayout';
import useOnyx from './useOnyx';
import usePermissions from './usePermissions';

/**
 * Edit mode of the Spend expense table, for its toolbar, rows and cells. It only applies to a flat list of expenses in
 * the wide layout and to the search it started on. In the narrow layout it is inactive, but the session and its drafts
 * stay until Save or Discard, so they come back in the wide layout. Another search or leaving the page ends the session, see
 * useDiscardExpenseTableEditOnLeave.
 */
function useExpenseTableEditMode() {
    const {isBetaEnabled} = usePermissions();
    const isInlineEditLayout = useIsInlineEditLayout();
    const {currentSearchQueryJSON} = useSearchQueryContext();
    const [startedQueryHash] = useOnyx(ONYXKEYS.EXPENSE_TABLE_EDIT, {selector: startedQueryHashSelector});

    const isFlatExpenseList = currentSearchQueryJSON?.type === CONST.SEARCH.DATA_TYPES.EXPENSE && !currentSearchQueryJSON.groupBy;
    const isAvailable = isBetaEnabled(CONST.BETAS.TABLE_EDIT_MODE) && isInlineEditLayout && isFlatExpenseList;
    // The hash check keeps drafts off other results until the discard effect runs, e.g. after a deep link on a cold start.
    const isActive = isAvailable && startedQueryHash !== undefined && startedQueryHash === currentSearchQueryJSON?.recentSearchHash;
    return {isAvailable, isActive};
}

export default useExpenseTableEditMode;
