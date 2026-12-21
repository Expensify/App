/**
 * A Merchant or Description cell in table edit mode. Its editor stays open and writes to the expense's draft, which the table's Save sends.
 * Unlike EditableCell, it never claims the app-wide editing state, because many drafting cells mount and unmount together and would race it.
 */
import useEditableMerchantOrDescription from '@hooks/useEditableMerchantOrDescription';
import useExpenseTableEditCellDraft from '@hooks/useExpenseTableEditCellDraft';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {EXPENSE_DRAFT_FIELD} from '@libs/actions/ExpenseTableEdit';
import {getMerchantOrDescriptionDraftError, isSameMerchantOrDescription, normalizeMerchantOrDescription} from '@libs/ExpenseTableEditDraftUtils';
import showInlineEditError from '@libs/showInlineEditError';

import React, {useState} from 'react';
import {View} from 'react-native';

import MerchantOrDescriptionInput from './MerchantOrDescriptionInput';

type DraftMerchantOrDescriptionCellProps = {
    merchantOrDescription: string;
    isDescription?: boolean;

    /** The expense the draft is kept under */
    transactionID: string;
};

function DraftMerchantOrDescriptionCell({merchantOrDescription, isDescription, transactionID}: DraftMerchantOrDescriptionCellProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {editableValue} = useEditableMerchantOrDescription(merchantOrDescription, isDescription);
    const draft = useExpenseTableEditCellDraft(transactionID, isDescription ? EXPENSE_DRAFT_FIELD.COMMENT : EXPENSE_DRAFT_FIELD.MERCHANT, editableValue, (value, originalValue) =>
        isSameMerchantOrDescription(value, originalValue, isDescription),
    );
    const [isFocused, setIsFocused] = useState(false);

    // Blur writes nothing to the expense. It only cleans the draft up, or reverts it to the original when it isn't valid.
    const normalizeDraft = () => {
        setIsFocused(false);
        // An untouched cell skips cleanup, so its blur never validates or reports an unchanged value.
        if (draft.value === editableValue) {
            return;
        }
        const value = normalizeMerchantOrDescription(draft.value, isDescription);
        // Edit mode never clears a merchant, even on unreported expenses that can have none.
        if (!isDescription && !value) {
            draft.setValue(editableValue);
            return;
        }
        const error = getMerchantOrDescriptionDraftError(translate, value, isDescription);
        if (error) {
            showInlineEditError(error);
            return;
        }
        draft.setValue(value);
    };

    return (
        <View style={[styles.editableCell, isFocused ? styles.editableCellFocus : styles.editableCellOpen, isDescription && styles.mv2]}>
            <MerchantOrDescriptionInput
                isDescription={isDescription}
                value={draft.value}
                onChangeText={draft.setValue}
                // Submitting also blurs, and blur already cleans up the draft, so a submit handler would repeat its error toast.
                onBlur={normalizeDraft}
                onFocus={() => setIsFocused(true)}
            />
        </View>
    );
}

export default DraftMerchantOrDescriptionCell;
export type {DraftMerchantOrDescriptionCellProps};
