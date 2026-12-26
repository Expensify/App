/**
 * The merchant of a saved expense, edited in place on the expense view. The value is saved when the input loses focus,
 * through the same write the merchant page uses.
 */
import TextInput from '@components/TextInput';
import isTextInputRef from '@components/TextInput/BaseTextInput/isTextInputRef';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import useInlineEditDiscardPrompt from '@hooks/useInlineEditDiscardPrompt';
import useLocalize from '@hooks/useLocalize';
import useMirroredInputValue from '@hooks/useMirroredInputValue';
import type {MoneyRequestUpdateParams} from '@hooks/useMoneyRequestUpdateParams';
import useThemeStyles from '@hooks/useThemeStyles';
import useUpdateTransactionMerchant from '@hooks/useUpdateTransactionMerchant';

import {isMerchantRequired} from '@libs/MoneyRequestUtils';
import {getTransactionDetails} from '@libs/ReportUtils';
import {getInlineMerchantErrorMessage, isInvalidMerchantValue} from '@libs/ValidationUtils';

import CONST from '@src/CONST';
import type * as OnyxTypes from '@src/types/onyx';

import type {ReactNode} from 'react';
import type {OnyxEntry} from 'react-native-onyx';

import React, {useRef, useState} from 'react';
import {View} from 'react-native';

import getTextToSave from './getTextToSave';
import useCenterFocusedField from './useCenterFocusedField';

type MerchantInputFieldProps = {
    /** Expense whose merchant is edited */
    transaction: OnyxEntry<OnyxTypes.Transaction>;

    /** What a save needs to recompute the expense's violations, read once by the expense view */
    updateParams: MoneyRequestUpdateParams;

    /** Violation message for the merchant, shown while the typed value has no error of its own */
    errorText?: string;

    /** Rendered below the input, e.g. the Google search link for a card merchant */
    children?: ReactNode;
};

function MerchantInputField({transaction, updateParams, errorText = '', children}: MerchantInputFieldProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {updateMerchant} = useUpdateTransactionMerchant({transaction, updateParams});
    const {fieldRef, centerField, prepareCentering} = useCenterFocusedField();

    const merchant = getTransactionDetails(transaction)?.merchant;
    const savedMerchant = isInvalidMerchantValue(merchant) ? '' : (merchant ?? '');
    const [inputError, setInputError] = useState('');
    const {inputValue, setInputValue, isEdited, startEditing, finishEditing, discardEditing} = useMirroredInputValue(savedMerchant, () => setInputError(''));
    const inputRef = useRef<BaseTextInputRef>(null);

    const {shouldKeepEditOnBlur} = useInlineEditDiscardPrompt({
        hasUnsavedEdit: isEdited && getTextToSave(inputValue) !== savedMerchant,
        discardEdit: () => {
            discardEditing();
            setInputError('');
        },
        focusInput: () => {
            if (!isTextInputRef(inputRef.current)) {
                return;
            }
            inputRef.current.focus();
        },
    });

    const saveMerchant = () => {
        if (shouldKeepEditOnBlur()) {
            return;
        }
        const typedMerchant = finishEditing();
        // Leaving the input untouched is not an edit, so it neither validates nor saves.
        if (typedMerchant === undefined) {
            setInputError('');
            return;
        }
        const newMerchant = getTextToSave(typedMerchant);
        const merchantError = getInlineMerchantErrorMessage(translate, newMerchant, isMerchantRequired(updateParams.transactionThreadReport, transaction));
        if (merchantError) {
            setInputError(merchantError);
            return;
        }
        setInputError('');
        setInputValue(newMerchant);
        if (newMerchant === savedMerchant) {
            return;
        }
        updateMerchant(newMerchant);
    };

    return (
        <View
            ref={fieldRef}
            onTouchStart={prepareCentering}
            style={[styles.mh4, styles.mv2]}
        >
            <TextInput
                ref={inputRef}
                value={inputValue}
                onChangeText={setInputValue}
                onFocus={(event) => {
                    startEditing();
                    centerField(event);
                }}
                onBlur={saveMerchant}
                label={translate('common.merchant')}
                accessibilityLabel={translate('common.merchant')}
                errorText={inputError || errorText}
                sentryLabel={CONST.SENTRY_LABEL.MONEY_REQUEST_VIEW.MERCHANT_FIELD}
            />
            {!!children && <View style={styles.mt2}>{children}</View>}
        </View>
    );
}

export default MerchantInputField;
