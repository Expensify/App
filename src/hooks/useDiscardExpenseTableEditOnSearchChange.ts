import {exitExpenseTableEdit} from '@libs/actions/ExpenseTableEdit';

import ONYXKEYS from '@src/ONYXKEYS';

import startedQueryHashSelector from '@selectors/ExpenseTableEdit';
import {useEffect} from 'react';

import useOnyx from './useOnyx';

/**
 * Ends the expense table's edit mode and drops its drafts once the Spend page shows another search, as Discard would.
 * Sorting keeps the session, because recentSearchHash leaves out the sort.
 */
function useDiscardExpenseTableEditOnSearchChange(recentSearchHash: number | undefined) {
    const [startedQueryHash] = useOnyx(ONYXKEYS.EXPENSE_TABLE_EDIT, {selector: startedQueryHashSelector});

    // Not an unmount cleanup: ScreenActivityWrapper also runs cleanups when an RHP covers the page, which must keep the drafts.
    useEffect(() => {
        if (recentSearchHash === undefined || startedQueryHash === undefined || startedQueryHash === recentSearchHash) {
            return;
        }
        exitExpenseTableEdit();
    }, [recentSearchHash, startedQueryHash]);
}

export default useDiscardExpenseTableEditOnSearchChange;
