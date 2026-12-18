import AmountFormField from '@components/AmountFormField';
import ExpenseFieldContainer from '@components/MoneyRequestConfirmationList/sections/ExpenseFieldContainer';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {convertToFrontendAmountAsString, getLocalizedCurrencySymbol} from '@libs/CurrencyUtils';
import {getBackendAmountFromInput} from '@libs/MoneyRequestUtils';
import {getAmount, getCurrency} from '@libs/TransactionUtils';

import {VIOLATION_FIX_TYPE} from '@pages/ViolationFixer/getViolationFixes';

import CONST from '@src/CONST';

import React, {useState} from 'react';
import {View} from 'react-native';

import type ViolationFixProps from './types';

import UseScannedValueButton from './UseScannedValueButton';
import useViolationMessages from './useViolationMessages';

/**
 * The amount field on a violation fixer card. Over a limit, the user can lower the amount or explain it in a reason
 * that Next posts as a comment. For an amount that differs from the scanned receipt it also offers the scanned amount
 * in one tap.
 */
function AmountFix({fix, data, draft, onDraftChange}: ViolationFixProps) {
    const {translate, preferredLocale} = useLocalize();
    const styles = useThemeStyles();
    const {getCurrencyDecimals, convertToDisplayString} = useCurrencyListActions();
    const messages = useViolationMessages(fix.violations, data);
    const currency = getCurrency(data.transaction);
    const decimals = getCurrencyDecimals(currency);
    const amount = draft.amount ?? getAmount(data.transaction);
    const isOverLimit = fix.type === VIOLATION_FIX_TYPE.AMOUNT;
    // The receipt's amount stays in `amount`, while the user's edit is in `modifiedAmount`.
    const scannedAmount = fix.type === VIOLATION_FIX_TYPE.SCANNED_AMOUNT && data.transaction ? Math.abs(data.transaction.amount) : undefined;

    // The amount field only follows its value prop while empty, so applying the scanned amount remounts it.
    const [amountFieldKey, setAmountFieldKey] = useState(0);

    const applyScannedAmount = (value: number) => {
        onDraftChange({amount: value});
        setAmountFieldKey((key) => key + 1);
    };

    const saveAmount = (value: string) => {
        const backendAmount = getBackendAmountFromInput(value);
        onDraftChange({amount: backendAmount ?? undefined});
    };

    return (
        <ExpenseFieldContainer>
            <AmountFormField
                key={amountFieldKey}
                value={convertToFrontendAmountAsString(amount, decimals)}
                decimals={decimals}
                errorText={draft.amount === undefined && !draft.reason?.trim() ? messages.join('\n') : undefined}
                onInputChange={saveAmount}
            >
                <AmountFormField.Input
                    label={translate('iou.amount')}
                    prefixCharacter={getLocalizedCurrencySymbol(preferredLocale, currency) ?? ''}
                    submitBehavior="blurAndSubmit"
                    sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.AMOUNT_FIELD}
                />
            </AmountFormField>
            {scannedAmount !== undefined && draft.amount !== scannedAmount && (
                <UseScannedValueButton
                    value={convertToDisplayString(scannedAmount, currency)}
                    onPress={() => applyScannedAmount(scannedAmount)}
                />
            )}
            {isOverLimit && (
                <>
                    <View style={styles.mt4}>
                        <TextInput
                            value={draft.reason ?? ''}
                            onChangeText={(reason) => onDraftChange({reason})}
                            label={translate('violationFixer.addReason')}
                            accessibilityLabel={translate('violationFixer.addReason')}
                            autoGrowHeight
                            sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.REASON_FIELD}
                        />
                    </View>
                    <Text style={[styles.textLabelSupporting, styles.mt2]}>{translate('violationFixer.limitHint')}</Text>
                </>
            )}
        </ExpenseFieldContainer>
    );
}

export default AmountFix;
