/**
 * A search group's rows and its checkbox state. The checkbox state is read from the live selection, the same one each row reads its own
 * checked state from, so the header and the rows below it cannot disagree about what the group shows.
 */
import {useSearchSelectionContext} from '@components/Search/SearchContext';
import {getGroupCheckboxState} from '@components/Search/selectionBuilders';

import type {TransactionListItemType} from './types';

type GroupCheckboxArgs = {
    /** The group's original (un-prefixed) key, which its rows are stamped with */
    groupKey: string;

    /** The rows the group carries */
    groupTransactions: TransactionListItemType[];

    /** How many rows the group holds, loaded or not, or undefined where the group carries no count */
    groupCount: number | undefined;
};

/** What a group's checkbox shows. Every surface that draws one reads it from here, so they cannot disagree. */
function useGroupCheckboxState({groupKey, groupTransactions, groupCount}: GroupCheckboxArgs): {isSelectAllChecked: boolean; isIndeterminate: boolean} {
    const {selectedTransactions, excludedTransactions, areAllMatchingItemsSelected} = useSearchSelectionContext();

    return getGroupCheckboxState({groupKey, children: groupTransactions, selectedTransactions, excludedTransactions, areAllMatchingItemsSelected, groupCount});
}

/** The same, plus the group's rows, for the call sites that render those rows. */
function useGroupChildren(args: GroupCheckboxArgs): {
    transactions: TransactionListItemType[];
    isSelectAllChecked: boolean;
    isIndeterminate: boolean;
} {
    const {groupKey, groupTransactions} = args;
    const checkboxState = useGroupCheckboxState(args);

    // Each row gets the parent key, which is how it checks whether its group was excluded. The live selection stays out, because
    // copying it onto the rows would replace, and so redraw, all of them on every click.
    const transactions: TransactionListItemType[] = groupTransactions.map((transactionItem) => ({...transactionItem, selectionGroupKey: groupKey}));

    return {transactions, ...checkboxState};
}

export default useGroupChildren;
export {useGroupCheckboxState};
