import {exitExpenseTableEdit} from '@libs/actions/ExpenseTableEdit';

import ONYXKEYS from '@src/ONYXKEYS';

import {useNavigation} from '@react-navigation/native';
import startedQueryHashSelector from '@selectors/ExpenseTableEdit';
import {useEffect} from 'react';

import useOnyx from './useOnyx';

/**
 * Ends the expense table's edit mode and drops its drafts, as Discard would, once the user leaves the table: when the
 * Spend page shows another search, or when anything takes its focus, like another tab, an RHP or the search router.
 * Sorting keeps the session, because recentSearchHash leaves out the sort.
 */
function useDiscardExpenseTableEditOnLeave(recentSearchHash: number | undefined) {
    const navigation = useNavigation();
    const [startedQueryHash] = useOnyx(ONYXKEYS.EXPENSE_TABLE_EDIT, {selector: startedQueryHashSelector});
    const isEditing = startedQueryHash !== undefined;

    useEffect(() => {
        if (recentSearchHash === undefined || !isEditing || startedQueryHash === recentSearchHash) {
            return;
        }
        exitExpenseTableEdit();
    }, [recentSearchHash, startedQueryHash, isEditing]);

    // A listener, because the Spend tab freezes when it loses focus, so a check during render would only run once the user is back.
    useEffect(() => {
        if (!isEditing) {
            return;
        }
        // The session is persisted, so a reload that lands on another screen mounts Spend unfocused, with no blur to come.
        if (!navigation.isFocused()) {
            exitExpenseTableEdit();
            return;
        }
        return navigation.addListener('blur', exitExpenseTableEdit);
    }, [isEditing, navigation]);
}

export default useDiscardExpenseTableEditOnLeave;
