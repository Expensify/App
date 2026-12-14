/**
 * A search group's rows and its checkbox state, read from the live selection, so the header and the rows below it
 * cannot disagree about what the group shows.
 */
import {useSearchSelectionSelector} from '@components/Search/SearchSelectionProvider';
import {getGroupCheckboxState, isRowChecked} from '@components/Search/selectionBuilders';

import type {TransactionListItemType} from './types';

type GroupCheckboxArgs = {
    /** The group's original (un-prefixed) key, which its rows are stamped with */
    groupKey: string;

    /** The rows the group carries */
    groupTransactions: TransactionListItemType[];

    /** How many rows the group holds, loaded or not, or undefined where the group carries no count */
    groupCount: number | undefined;
};

const CHECKBOX_STATE = {
    UNCHECKED: 0,
    INDETERMINATE: 1,
    CHECKED: 2,
    CHECKED_AND_INDETERMINATE: 3,
} as const;

/** What a group's checkbox shows. Every surface that draws one reads it from here, so they cannot disagree. */
function useGroupCheckboxState({groupKey, groupTransactions, groupCount}: GroupCheckboxArgs): {isSelectAllChecked: boolean; isIndeterminate: boolean} {
    // Packed into one number, so the group re-renders only when its own checkbox changes.
    const checkboxState = useSearchSelectionSelector(({selectedTransactions, excludedTransactions, areAllMatchingItemsSelected}) => {
        const {isSelectAllChecked, isIndeterminate} = getGroupCheckboxState({
            groupKey,
            children: groupTransactions,
            selectedTransactions,
            excludedTransactions,
            areAllMatchingItemsSelected,
            groupCount,
        });
        return (isSelectAllChecked ? CHECKBOX_STATE.CHECKED : CHECKBOX_STATE.UNCHECKED) + (isIndeterminate ? CHECKBOX_STATE.INDETERMINATE : CHECKBOX_STATE.UNCHECKED);
    });

    return {isSelectAllChecked: checkboxState >= CHECKBOX_STATE.CHECKED, isIndeterminate: checkboxState % 2 === CHECKBOX_STATE.INDETERMINATE};
}

/** The same, plus the group's rows stamped with the live selection, for the call sites that render those rows. */
function useGroupChildren({groupKey, groupTransactions, groupCount}: GroupCheckboxArgs): {
    transactions: TransactionListItemType[];
    isSelectAllChecked: boolean;
    isIndeterminate: boolean;
} {
    const checkboxState = useGroupCheckboxState({groupKey, groupTransactions, groupCount});

    // One character per row, so the rows below are rebuilt only when one of them flips.
    const checkedRows = useSearchSelectionSelector(({selectedTransactions, excludedTransactions, areAllMatchingItemsSelected}) =>
        groupTransactions
            .map((transactionItem) =>
                isRowChecked({rowKey: transactionItem.keyForList, parentGroupKey: groupKey, selectedTransactions, excludedTransactions, areAllMatchingItemsSelected}) ? 'y' : 'n',
            )
            .join(''),
    );

    // Stamp the live selection and the parent key onto each row, which is how a row checks whether its group was excluded.
    const transactions: TransactionListItemType[] = groupTransactions.map((transactionItem, index) => ({
        ...transactionItem,
        isSelected: checkedRows.at(index) === 'y',
        selectionGroupKey: groupKey,
    }));

    return {transactions, ...checkboxState};
}

export default useGroupChildren;
export {useGroupCheckboxState};
