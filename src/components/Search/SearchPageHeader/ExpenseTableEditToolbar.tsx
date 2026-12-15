/**
 * Toolbar buttons of the expense table's edit mode: Edit starts it, Discard and Save replace the toolbar while it is active.
 */
import Button from '@components/Button';
import {useSearchSelectionActions} from '@components/Search/SearchContext';

import useExpenseTableEditMode from '@hooks/useExpenseTableEditMode';
import useHasEditableExpense from '@hooks/useHasEditableExpense';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useSaveExpenseTableEdit from '@hooks/useSaveExpenseTableEdit';

import {exitExpenseTableEdit, startExpenseTableEdit} from '@libs/actions/ExpenseTableEdit';
import Growl from '@libs/Growl';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';

function EditButton() {
    const {translate} = useLocalize();
    const {isAvailable, isActive} = useExpenseTableEditMode();
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const icons = useMemoizedLazyExpensifyIcons(['Pencil']);
    const hasEditableExpense = useHasEditableExpense();

    if (!isAvailable || isActive) {
        return null;
    }

    const start = async () => {
        if (!(await hasEditableExpense())) {
            Growl.show({bodyText: translate('tableEditMode.nothingToEdit'), type: CONST.GROWL.WARNING, position: CONST.GROWL.POSITION.BOTTOM_RIGHT});
            return;
        }
        // Edit mode disables selection. It lives in both the ID store and the map store, so clear both, as bulk edit does.
        clearSelectedTransactions(true);
        clearSelectedTransactions();
        startExpenseTableEdit();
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
    // A draft changed back to its original leaves an empty entry behind, so only entries with a field count.
    const [hasChanges = false] = useOnyx(ONYXKEYS.EXPENSE_TABLE_EDIT, {
        selector: (tableEdit) => Object.values(tableEdit?.drafts ?? {}).some((changes) => Object.keys(changes).length > 0),
    });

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
                isDisabled={!hasChanges}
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
