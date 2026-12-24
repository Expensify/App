import AmountFormField from '@components/AmountFormField';
import ExpenseFieldContainer from '@components/MoneyRequestConfirmationList/sections/ExpenseFieldContainer';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {convertToFrontendAmountAsString, getLocalizedCurrencySymbol} from '@libs/CurrencyUtils';
import {getAmountForNewCurrency, getBackendAmountFromInput} from '@libs/MoneyRequestUtils';
import {isExpenseReport} from '@libs/ReportUtils';
import {getAmount, getCurrency, isDistanceRequest, isExpenseUnreported} from '@libs/TransactionUtils';

import {isDraftAmountValid} from '@pages/ViolationFixer/useSaveViolationFixerDraft';
import useTransactionWithDraft from '@pages/ViolationFixer/useTransactionWithDraft';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';

import React, {useRef, useState} from 'react';
import {View} from 'react-native';

import type ViolationFixProps from './types';

import UseScannedValueButton from './UseScannedValueButton';
import useViolationMessages from './useViolationMessages';
import ViolationMessageList from './ViolationMessageList';

/**
 * The amount field on a violation fixer card, with the currency button and, on touch screens, the sign flip of the
 * create expense form. Over a limit, the user can lower the amount or explain it in a reason that Next posts as a
 * comment. For an amount that differs from the scanned receipt it also offers the scanned amount in one tap.
 */
function AmountFix({fix, data, draft, onDraftChange, onInputFocus}: ViolationFixProps) {
    const {translate, preferredLocale} = useLocalize();
    const styles = useThemeStyles();
    const {getCurrencyDecimals, convertToDisplayString} = useCurrencyListActions();
    const messages = useViolationMessages(fix.violations, data);
    // A distance rate picked on the card sets a new amount and currency, which this field starts from.
    const transactionWithRate = useTransactionWithDraft(data, {customUnitRateID: draft.customUnitRateID});
    const currency = draft.currency ?? getCurrency(transactionWithRate);
    const decimals = getCurrencyDecimals(currency);
    // An unreported distance expense takes its currency from the rate, as on the expense view.
    const isCurrencyEditable = data.canEditCurrency && !(isDistanceRequest(data.transaction) && isExpenseUnreported(data.transaction));

    // An expense report stores amounts with the opposite sign and allows negative ones, so a refund shows and stays negative.
    const isFromExpenseReport = isExpenseReport(data.expenseReport);
    const savedAmount = getAmount(transactionWithRate, isFromExpenseReport);
    const amount = draft.amount ?? savedAmount;
    // A picked currency sends the amount along without changing it, so the violation stays until the amount itself changes or a reason is given.
    const shouldShowViolation = amount === savedAmount && !draft.reason?.trim();
    // Next stays off while the amount is one the expense's amount field wouldn't save.
    const amountError = isDraftAmountValid(draft, data.expenseReport) ? undefined : translate('iou.error.invalidAmount');
    // One field serves both a limit and an amount that differs from the scan, so each part shows for its own violation.
    const isOverLimit = fix.violations.some((violation) => violation.name !== CONST.VIOLATIONS.MODIFIED_AMOUNT);
    const hasScannedAmount = fix.violations.some((violation) => violation.name === CONST.VIOLATIONS.MODIFIED_AMOUNT);
    // The receipt's amount and currency stay in `amount` and `currency`, while the user's edit is in `modifiedAmount` and `modifiedCurrency`.
    const scannedAmount = hasScannedAmount && data.transaction ? getAmount({amount: data.transaction.amount}, isFromExpenseReport) : undefined;
    const scannedCurrency = data.transaction?.currency ?? currency;

    // The amount field only follows its value prop while empty, so applying the scanned amount remounts it.
    const [amountFieldKey, setAmountFieldKey] = useState(0);
    const amountContainerRef = useRef<ComponentRef<typeof View>>(null);
    const reasonContainerRef = useRef<ComponentRef<typeof View>>(null);

    // The scanned amount goes back with the receipt's currency, replacing a currency the user picked or saved.
    const applyScannedAmount = (value: number) => {
        onDraftChange({amount: value, currency: scannedCurrency});
        setAmountFieldKey((key) => key + 1);
    };

    // The amount goes along with the new currency, cut to the decimals that currency has, as on the expense's amount field.
    const updateCurrency = (newCurrency: string) => {
        if (newCurrency === currency) {
            return;
        }
        const amountInNewCurrency = getAmountForNewCurrency(convertToFrontendAmountAsString(amount, decimals), getCurrencyDecimals(newCurrency), isFromExpenseReport) ?? amount;
        onDraftChange({amount: amountInNewCurrency, currency: newCurrency});
        setAmountFieldKey((key) => key + 1);
    };

    const saveAmount = (value: string) => {
        const backendAmount = getBackendAmountFromInput(value);
        onDraftChange({amount: backendAmount ?? undefined});
    };

    return (
        <ExpenseFieldContainer>
            {/* A managed card or distance expense keeps its amount, so over a limit only the reason is left. */}
            {!data.canEditAmount && shouldShowViolation && <ViolationMessageList messages={messages} />}
            {data.canEditAmount && (
                <View ref={amountContainerRef}>
                    <AmountFormField
                        // A picked distance rate changes the amount too, so it remounts the field as well.
                        key={draft.customUnitRateID ? `${amountFieldKey}_${draft.customUnitRateID}` : amountFieldKey}
                        value={convertToFrontendAmountAsString(amount, decimals)}
                        decimals={decimals}
                        allowNegative={isFromExpenseReport}
                        errorText={amountError ?? (shouldShowViolation ? messages.join('\n') : undefined)}
                        errorSize={CONST.FORM_HELP_MESSAGE_SIZE.COMPACT}
                        onInputChange={saveAmount}
                    >
                        <AmountFormField.Input
                            label={translate('iou.amount')}
                            prefixCharacter={getLocalizedCurrencySymbol(preferredLocale, currency) ?? ''}
                            submitBehavior="blurAndSubmit"
                            sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.AMOUNT_FIELD}
                            onFocus={() => onInputFocus(amountContainerRef.current)}
                        >
                            <AmountFormField.SignFlipButton shouldUseBorderlessStyle />
                            {isCurrencyEditable && (
                                <AmountFormField.CurrencyPicker
                                    currency={currency}
                                    onCurrencyChange={updateCurrency}
                                />
                            )}
                        </AmountFormField.Input>
                    </AmountFormField>
                </View>
            )}
            {scannedAmount !== undefined && (draft.amount !== scannedAmount || currency !== scannedCurrency) && (
                <UseScannedValueButton
                    value={convertToDisplayString(scannedAmount, scannedCurrency)}
                    onPress={() => applyScannedAmount(scannedAmount)}
                />
            )}
            {isOverLimit && (
                <>
                    <View
                        ref={reasonContainerRef}
                        style={styles.mt4}
                    >
                        <TextInput
                            value={draft.reason ?? ''}
                            onChangeText={(reason) => onDraftChange({reason})}
                            label={translate('violationFixer.addReason')}
                            accessibilityLabel={translate('violationFixer.addReason')}
                            autoGrowHeight
                            sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.REASON_FIELD}
                            onFocus={() => onInputFocus(reasonContainerRef.current)}
                        />
                    </View>
                    <Text style={[styles.textLabelSupporting, styles.mt2]}>{translate('violationFixer.limitHint')}</Text>
                </>
            )}
        </ExpenseFieldContainer>
    );
}

export default AmountFix;
