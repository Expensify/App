/**
 * The tax amount of a saved expense, edited in place on the expense view with the input the create expense form uses.
 * The amount is saved when the input loses focus, through the same write the tax amount page uses.
 */
import AmountFormField from '@components/AmountFormField';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import type {MoneyRequestUpdateParams} from '@hooks/useMoneyRequestUpdateParams';
import useThemeStyles from '@hooks/useThemeStyles';
import useUpdateTransactionTaxAmount from '@hooks/useUpdateTransactionTaxAmount';

import {getLocalizedCurrencySymbol} from '@libs/CurrencyUtils';
import {getCalculatedTaxAmount} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {View} from 'react-native';

import useCenterFocusedField from './useCenterFocusedField';
import useSavedAmountInput from './useSavedAmountInput';

type TaxAmountInputFieldProps = {
    /** Expense whose tax amount is edited */
    transaction: OnyxEntry<OnyxTypes.Transaction>;

    /** What a save needs to recompute the expense's violations, read once by the expense view */
    updateParams: MoneyRequestUpdateParams;

    /** Policy the tax rate belongs to, which caps the tax amount */
    policy: OnyxEntry<OnyxTypes.Policy>;

    /** Saved tax amount, signed for display and in the smallest currency unit */
    taxAmount: number;

    /** Displayed expense amount in the smallest currency unit, including any amount edit */
    expenseAmount: number;

    /** Currency of the expense */
    currency: string;

    /** Label of the input, which can carry the converted tax amount */
    label: string;
};

function TaxAmountInputField({transaction, updateParams, policy, taxAmount, expenseAmount, currency, label}: TaxAmountInputFieldProps) {
    const styles = useThemeStyles();
    const {translate, preferredLocale} = useLocalize();
    const {getCurrencyDecimals, convertToDisplayString} = useCurrencyListActions();
    const {updateTaxAmount} = useUpdateTransactionTaxAmount({transactionID: transaction?.transactionID, transaction, updateParams, policy});
    const {fieldRef, centerField, prepareCentering} = useCenterFocusedField();

    const decimals = getCurrencyDecimals(currency);
    // The tax amount page caps the tax at what the expense's tax rate works out to, as the create form does. An empty
    // tax code counts as none there, so the workspace's default rate, which the rate row shows, sets the cap.
    const transactionForTaxRate = transaction && !transaction.taxCode ? {...transaction, taxCode: undefined} : transaction;
    const maxTaxAmount = getCalculatedTaxAmount(policy, transactionForTaxRate, currency, decimals);
    const isNegativeExpense = expenseAmount < 0;
    const signedMaxTaxAmount = isNegativeExpense && maxTaxAmount !== 0 ? -maxTaxAmount : maxTaxAmount;
    const getAmountError = (newTaxAmount: number) => {
        const hasIncorrectSign = newTaxAmount !== 0 && newTaxAmount < 0 !== isNegativeExpense;
        if (Math.abs(newTaxAmount) > maxTaxAmount || hasIncorrectSign) {
            return translate('iou.error.invalidTaxAmount', convertToDisplayString(signedMaxTaxAmount, currency));
        }
        return '';
    };
    const {inputValue, inputError, inputKey, startEditing, applyTypedAmount, saveTypedAmount, inputRef, blurInput} = useSavedAmountInput({
        amount: taxAmount,
        currency,
        decimals,
        getAmountError,
        onSave: updateTaxAmount,
    });

    return (
        <View
            ref={fieldRef}
            onTouchStart={prepareCentering}
            style={[styles.mh4, styles.mv2]}
        >
            <AmountFormField
                key={inputKey}
                value={inputValue}
                decimals={decimals}
                errorText={inputError}
                onInputChange={applyTypedAmount}
                allowNegative
            >
                <AmountFormField.Input
                    ref={inputRef}
                    label={label}
                    prefixCharacter={getLocalizedCurrencySymbol(preferredLocale, currency) ?? ''}
                    onFocus={(event) => {
                        startEditing();
                        centerField(event);
                    }}
                    onBlur={saveTypedAmount}
                    onSubmitEditing={blurInput}
                    sentryLabel={CONST.SENTRY_LABEL.MONEY_REQUEST_VIEW.TAX_AMOUNT_FIELD}
                />
            </AmountFormField>
        </View>
    );
}

export default TaxAmountInputField;
