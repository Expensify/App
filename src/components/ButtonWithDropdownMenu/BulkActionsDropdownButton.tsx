/**
 * The "X selected" button of a list page in selection mode. It opens the bulk actions for the selected rows and is
 * disabled until a row is selected.
 */
import useLocalize from '@hooks/useLocalize';
import useShouldDisplayButtonsInSeparateLine from '@hooks/useShouldDisplayButtonsInSeparateLine';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import React from 'react';

import type {DropdownOption} from './types';

import ButtonWithDropdownMenu from '.';

type BulkActionsDropdownButtonProps<TValueType> = WithRequiredSentryLabel & {
    /** The actions offered for the selected rows */
    options: Array<DropdownOption<TValueType>>;

    /** How many rows are selected. It fills the "X selected" text, and 0 disables the button */
    selectedCount: number;
};

function BulkActionsDropdownButton<TValueType>({options, selectedCount, sentryLabel}: BulkActionsDropdownButtonProps<TValueType>) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const shouldDisplayButtonsInSeparateLine = useShouldDisplayButtonsInSeparateLine();

    return (
        <ButtonWithDropdownMenu<TValueType>
            variant={CONST.BUTTON_VARIANT.SUCCESS}
            // The button only opens the menu, and each option runs its own action
            onPress={() => {}}
            options={options}
            size={CONST.BUTTON_SIZE.MEDIUM}
            customText={translate('workspace.common.selected', {count: selectedCount})}
            shouldAlwaysShowDropdownMenu
            isSplitButton={false}
            style={shouldDisplayButtonsInSeparateLine && [styles.flexGrow1, styles.mb3]}
            isDisabled={!selectedCount}
            sentryLabel={sentryLabel}
        />
    );
}

export default BulkActionsDropdownButton;
export type {BulkActionsDropdownButtonProps};
