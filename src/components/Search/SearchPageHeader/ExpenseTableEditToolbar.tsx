/**
 * Toolbar buttons of the expense table's edit mode: Edit starts it, Discard and Save replace the toolbar while it is active.
 */
import Button from '@components/Button';
import {useSearchQueryContext, useSearchResultsContext, useSearchSelectionActions} from '@components/Search/SearchContext';

import useExpenseTableEditMode from '@hooks/useExpenseTableEditMode';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useSaveExpenseTableEdit from '@hooks/useSaveExpenseTableEdit';

import {exitExpenseTableEdit, startExpenseTableEdit} from '@libs/actions/ExpenseTableEdit';
import {isSearchResultsEmpty} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';

import React from 'react';

function EditButton() {
    const {translate} = useLocalize();
    const {isAvailable, isActive} = useExpenseTableEditMode();
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const {currentSearchQueryJSON} = useSearchQueryContext();
    const {currentSearchResults} = useSearchResultsContext();
    const icons = useMemoizedLazyExpensifyIcons(['Pencil']);

    const queryHash = currentSearchQueryJSON?.recentSearchHash;
    if (!isAvailable || isActive || queryHash === undefined) {
        return null;
    }

    // search.hasResults only says the user has expenses, so look for rows that match this search.
    if (!currentSearchResults?.data || isSearchResultsEmpty(currentSearchResults)) {
        return null;
    }

    const start = () => {
        // Edit mode disables selection. It lives in both the ID store and the map store, so clear both, as bulk edit does.
        clearSelectedTransactions(true);
        clearSelectedTransactions();
        startExpenseTableEdit(queryHash);
    };

    return (
        <Button
            size={CONST.BUTTON_SIZE.SMALL}
            onPress={start}
            sentryLabel={CONST.SENTRY_LABEL.TABLE.EDIT_MODE_START}
        >
            <Button.Icon src={icons.Pencil} />
            <Button.Text>{translate('common.edit')}</Button.Text>
        </Button>
    );
}

function EditModeActions() {
    const {translate} = useLocalize();
    const save = useSaveExpenseTableEdit();
    const icons = useMemoizedLazyExpensifyIcons(['Close', 'Checkmark']);

    return (
        <>
            <Button
                size={CONST.BUTTON_SIZE.SMALL}
                onPress={exitExpenseTableEdit}
                sentryLabel={CONST.SENTRY_LABEL.TABLE.EDIT_MODE_DISCARD}
            >
                <Button.Icon src={icons.Close} />
                <Button.Text>{translate('common.discard')}</Button.Text>
            </Button>
            <Button
                size={CONST.BUTTON_SIZE.SMALL}
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                onPress={save}
                sentryLabel={CONST.SENTRY_LABEL.TABLE.EDIT_MODE_SAVE}
            >
                <Button.Icon src={icons.Checkmark} />
                <Button.Text>{translate('common.save')}</Button.Text>
            </Button>
        </>
    );
}

const ExpenseTableEditToolbar = {EditButton, EditModeActions};

export default ExpenseTableEditToolbar;
