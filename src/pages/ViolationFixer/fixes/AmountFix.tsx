import AmountFormField from '@components/AmountFormField';
import ExpenseFieldContainer from '@components/MoneyRequestConfirmationList/sections/ExpenseFieldContainer';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {convertToFrontendAmountAsString, getLocalizedCurrencySymbol} from '@libs/CurrencyUtils';
import {getBackendAmountFromInput} from '@libs/MoneyRequestUtils';
import {isExpenseReport} from '@libs/ReportUtils';
import {getAmount, getCurrency, isDistanceRequest, isExpenseUnreported} from '@libs/TransactionUtils';

import IOURequestStepCurrencyModal from '@pages/iou/request/step/IOURequestStepCurrencyModal';
import {VIOLATION_FIX_TYPE} from '@pages/ViolationFixer/getViolationFixes';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';

import React, {useRef, useState} from 'react';
import {View} from 'react-native';

import type ViolationFixProps from './types';

import UseScannedValueButton from './UseScannedValueButton';
import useViolationMessages from './useViolationMessages';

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
    const currency = draft.currency ?? getCurrency(data.transaction);
    const decimals = getCurrencyDecimals(currency);
    // An unreported distance expense takes its currency from the rate, as on the expense view.
    const isCurrencyEditable = !(isDistanceRequest(data.transaction) && isExpenseUnreported(data.transaction));
    const [isCurrencyPickerVisible, setIsCurrencyPickerVisible] = useState(false);
    const currencyButtonRef = useRef<ComponentRef<typeof View>>(null);
    // An expense report stores amounts with the opposite sign and allows negative ones, so a refund shows and stays negative.
    const isFromExpenseReport = isExpenseReport(data.expenseReport);
    const amount = draft.amount ?? getAmount(data.transaction, isFromExpenseReport);
    const isOverLimit = fix.type === VIOLATION_FIX_TYPE.AMOUNT;
    // The receipt's amount stays in `amount`, while the user's edit is in `modifiedAmount`.
    const scannedAmount = fix.type === VIOLATION_FIX_TYPE.SCANNED_AMOUNT && data.transaction ? getAmount({amount: data.transaction.amount}, isFromExpenseReport) : undefined;

    // The amount field only follows its value prop while empty, so applying the scanned amount remounts it.
    const [amountFieldKey, setAmountFieldKey] = useState(0);
    const amountContainerRef = useRef<ComponentRef<typeof View>>(null);
    const reasonContainerRef = useRef<ComponentRef<typeof View>>(null);

    // The scanned amount is in the expense's own currency, so it also drops a currency the user picked.
    const applyScannedAmount = (value: number) => {
        onDraftChange({amount: value, currency: undefined});
        setAmountFieldKey((key) => key + 1);
    };

    // The amount goes along with the new currency, rounded to the decimals that currency has.
    const updateCurrency = (newCurrency: string) => {
        setIsCurrencyPickerVisible(false);
        if (newCurrency === currency) {
            return;
        }
        const amountInNewCurrency = getBackendAmountFromInput(convertToFrontendAmountAsString(amount, getCurrencyDecimals(newCurrency))) ?? amount;
        onDraftChange({amount: amountInNewCurrency, currency: newCurrency});
        setAmountFieldKey((key) => key + 1);
    };

    const saveAmount = (value: string) => {
        const backendAmount = getBackendAmountFromInput(value);
        onDraftChange({amount: backendAmount ?? undefined});
    };

    return (
        <ExpenseFieldContainer>
            <IOURequestStepCurrencyModal
                isPickerVisible={isCurrencyPickerVisible}
                hidePickerModal={() => setIsCurrencyPickerVisible(false)}
                headerText={translate('common.selectCurrency')}
                value={currency}
                onInputChange={updateCurrency}
                launcherRef={currencyButtonRef}
            />
            <View ref={amountContainerRef}>
                <AmountFormField
                    key={amountFieldKey}
                    value={convertToFrontendAmountAsString(amount, decimals)}
                    decimals={decimals}
                    allowNegative={isFromExpenseReport}
                    errorText={draft.amount === undefined && !draft.reason?.trim() ? messages.join('\n') : undefined}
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
                            <AmountFormField.CurrencyPickerButton
                                ref={currencyButtonRef}
                                currency={currency}
                                onPress={() => setIsCurrencyPickerVisible(true)}
                                shouldUseBorderlessStyle
                            />
                        )}
                    </AmountFormField.Input>
                </AmountFormField>
            </View>
            {scannedAmount !== undefined && draft.amount !== scannedAmount && (
                <UseScannedValueButton
                    value={convertToDisplayString(scannedAmount, currency)}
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
