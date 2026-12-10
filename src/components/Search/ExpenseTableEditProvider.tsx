/**
 * Table edit mode for the Spend expense table, shared by its toolbar and the list below it.
 */
import {TableEditProvider} from '@components/TableEdit';

import useExpenseDraftCommitter from '@hooks/useExpenseDraftCommitter';
import useLocalize from '@hooks/useLocalize';

import type {ReactNode} from 'react';

import React from 'react';

import {useSearchSelectionActions} from './SearchContext';

type ExpenseTableEditProviderProps = {
    /** Hash of the Search query whose results are shown, so a save updates their snapshot too */
    hash: number;

    /** The results are a flat list of expenses, the only rows edit mode supports for now */
    isSupported: boolean;

    children: ReactNode;
};

function ExpenseTableEditProvider({hash, isSupported, children}: ExpenseTableEditProviderProps) {
    const {translate} = useLocalize();
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const commitRows = useExpenseDraftCommitter(hash);

    // Selection lives in both the ID store and the map store, so clear both, as bulk edit does.
    const clearSelection = () => {
        clearSelectedTransactions(true);
        clearSelectedTransactions();
    };

    return (
        <TableEditProvider
            getSavedMessage={(count) => translate('tableEditMode.expensesUpdated', {count})}
            commitRows={commitRows}
            isSupported={isSupported}
            onStart={clearSelection}
        >
            {children}
        </TableEditProvider>
    );
}

export default ExpenseTableEditProvider;
