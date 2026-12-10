/**
 * Toolbar buttons of table edit mode: Edit starts it, Discard and Save replace the toolbar while it is active.
 */
import Button from '@components/Button';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';

import CONST from '@src/CONST';

import React, {useContext} from 'react';

import {TableEditActionsContext, TableEditContext} from './TableEditContext';

function EditButton() {
    const {translate} = useLocalize();
    const session = useContext(TableEditContext);
    const actions = useContext(TableEditActionsContext);
    const icons = useMemoizedLazyExpensifyIcons(['Pencil']);

    if (!session?.isAvailable || session.isActive || !actions) {
        return null;
    }

    return (
        <Button
            size={CONST.BUTTON_SIZE.SMALL}
            onPress={actions.start}
            sentryLabel={CONST.SENTRY_LABEL.TABLE.EDIT_MODE_START}
        >
            <Button.Icon src={icons.Pencil} />
            <Button.Text>{translate('common.edit')}</Button.Text>
        </Button>
    );
}

function DiscardSave() {
    const {translate} = useLocalize();
    const session = useContext(TableEditContext);
    const actions = useContext(TableEditActionsContext);
    const icons = useMemoizedLazyExpensifyIcons(['Close', 'Checkmark']);

    if (!session?.isActive || !actions) {
        return null;
    }

    return (
        <>
            <Button
                size={CONST.BUTTON_SIZE.SMALL}
                onPress={actions.discard}
                sentryLabel={CONST.SENTRY_LABEL.TABLE.EDIT_MODE_DISCARD}
            >
                <Button.Icon src={icons.Close} />
                <Button.Text>{translate('common.discard')}</Button.Text>
            </Button>
            <Button
                size={CONST.BUTTON_SIZE.SMALL}
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                onPress={actions.save}
                sentryLabel={CONST.SENTRY_LABEL.TABLE.EDIT_MODE_SAVE}
            >
                <Button.Icon src={icons.Checkmark} />
                <Button.Text>{translate('common.save')}</Button.Text>
            </Button>
        </>
    );
}

const TableEditToolbar = {EditButton, DiscardSave};

export default TableEditToolbar;
