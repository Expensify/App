/**
 * The amount of a saved expense, edited in place on the expense view with the input the create expense form uses. The
 * amount is saved when the input loses focus and the currency as soon as one is picked, through the same write the
 * amount page uses.
 */
import AmountFormField from '@components/AmountFormField';
import FormHelpMessage from '@components/FormHelpMessage';
import Text from '@components/Text';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import type {DuplicateTransactionsAndViolations} from '@hooks/useDuplicateTransactionsAndViolations';
import useLocalize from '@hooks/useLocalize';
import type {MoneyRequestUpdateParams} from '@hooks/useMoneyRequestUpdateParams';
import useThemeStyles from '@hooks/useThemeStyles';
import useUpdateTransactionAmount from '@hooks/useUpdateTransactionAmount';

import {getLocalizedCurrencySymbol} from '@libs/CurrencyUtils';
import {getBackendAmountFromInput, isValidMoneyRequestAmount, stripDecimalsFromAmount, validateAmount} from '@libs/MoneyRequestUtils';

import IOURequestStepCurrencyModal from '@pages/iou/request/step/IOURequestStepCurrencyModal';

import CONST from '@src/CONST';
import type * as OnyxTypes from '@src/types/onyx';

import type {ComponentRef} from 'react';
import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import React, {useRef, useState} from 'react';
import {View} from 'react-native';

import useCenterFocusedField from './useCenterFocusedField';
import useFlipLabelFit from './useFlipLabelFit';
import useSavedAmountInput from './useSavedAmountInput';

type AmountInputFieldProps = {
    /** Expense whose amount is edited */
    transaction: OnyxEntry<OnyxTypes.Transaction>;

    /** What a save needs to recompute the expense's violations, read once by the expense view */
    updateParams: MoneyRequestUpdateParams;

    /** The expense's duplicates, whose violations a save can change, read once by the expense view */
    duplicates: DuplicateTransactionsAndViolations;

    /** Policy the tax of the new amount is worked out against */
    policy: OnyxEntry<OnyxTypes.Policy>;

    /** Categories of `policy` */
    policyCategories: OnyxEntry<OnyxTypes.PolicyCategories>;

    /** Saved amount as the expense displays it, signed and in the smallest currency unit */
    amount: number;

    /** Whether `amount` is a placeholder the user has yet to enter, as while the receipt is scanned or after the scan failed */
    isAmountPlaceholder?: boolean;

    /** Saved currency of the expense */
    currency: string;

    /** Label of the input, e.g. the amount with its expense type */
    label: string;

    iouType: ValueOf<typeof CONST.IOU.TYPE>;

    /** Whether the amount may be negative */
    allowNegative: boolean;

    /** Whether the expense is between two people, which rules out a zero amount */
    isP2P: boolean;

    /** Whether the currency can be changed. Off for an unreported distance expense, whose rate sets it */
    isCurrencyEditable: boolean;

    /** Explanatory message rendered below the input, e.g. the converted amount */
    hintText?: string;

    /** Violation message for the amount, shown while the typed value has no error of its own */
    errorText?: string;
};

function AmountInputField({
    transaction,
    updateParams,
    duplicates,
    policy,
    policyCategories,
    amount,
    isAmountPlaceholder = false,
    currency,
    label,
    iouType,
    allowNegative,
    isP2P,
    isCurrencyEditable,
    hintText = '',
    errorText = '',
}: AmountInputFieldProps) {
    const styles = useThemeStyles();
    const {translate, preferredLocale} = useLocalize();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const {updateAmount} = useUpdateTransactionAmount({transaction, updateParams, duplicates, policy, policyCategories});
    const currencyButtonRef = useRef<ComponentRef<typeof View>>(null);
    const {fieldRef, centerField, prepareCentering, stopCentering} = useCenterFocusedField();
    const {doesFlipLabelFit, measureField, measureLabel, measureButtons} = useFlipLabelFit();

    const [isCurrencyPickerVisible, setIsCurrencyPickerVisible] = useState(false);
    // A currency is saved along with the amount, and a placeholder has none to save it with, so a currency picked for
    // one is held here until an amount is typed.
    const [pickedCurrency, setPickedCurrency] = useState<string>();
    const shownCurrency = isAmountPlaceholder ? (pickedCurrency ?? currency) : currency;
    const decimals = getCurrencyDecimals(shownCurrency);

    const getAmountError = (newAmount: number) => (isValidMoneyRequestAmount(newAmount, iouType, allowNegative, isP2P) ? '' : translate('iou.error.invalidAmount'));
    const {inputValue, inputError, inputKey, startEditing, applyTypedAmount, saveTypedAmount, inputRef, blurInput} = useSavedAmountInput({
        amount,
        isAmountPlaceholder,
        currency: shownCurrency,
        decimals,
        getAmountError,
        onSave: (newAmount) => updateAmount(newAmount, shownCurrency),
    });

    const updateCurrency = (newCurrency: string) => {
        setIsCurrencyPickerVisible(false);
        if (newCurrency === shownCurrency) {
            return;
        }
        // The typed amount goes along with the currency, cut to the decimals the new currency has, the way the amount
        // page's input cuts it. A typed amount the field refused, or none at all, leaves the saved amount as it is.
        const newDecimals = getCurrencyDecimals(newCurrency);
        const typedAmountForCurrency = validateAmount(inputValue, newDecimals, undefined, allowNegative) ? inputValue : stripDecimalsFromAmount(inputValue);
        const typedAmount = inputError ? null : getBackendAmountFromInput(typedAmountForCurrency);
        const hasValidTypedAmount = typedAmount !== null && !getAmountError(typedAmount);
        if (isAmountPlaceholder && !hasValidTypedAmount) {
            setPickedCurrency(newCurrency);
            return;
        }
        updateAmount(hasValidTypedAmount ? typedAmount : amount, newCurrency);
    };

    return (
        <>
            <IOURequestStepCurrencyModal
                isPickerVisible={isCurrencyPickerVisible}
                hidePickerModal={() => setIsCurrencyPickerVisible(false)}
                headerText={translate('common.selectCurrency')}
                value={shownCurrency}
                onInputChange={updateCurrency}
                launcherRef={currencyButtonRef}
            />
            <View
                ref={fieldRef}
                onTouchStart={prepareCentering}
                style={[styles.mh4, styles.mv2]}
                onLayout={measureField}
            >
                {/* Never shown: a copy of the label that is free to take its full width, which the floating one can't report.
                    aria-hidden keeps screen readers from reading the label twice, on web as well as native. */}
                <Text
                    style={[styles.pAbsolute, styles.opacity0, styles.pointerEventsNone, styles.textInputLabel, styles.fontSizeLabel]}
                    numberOfLines={1}
                    allowFontScaling={false}
                    accessible={false}
                    aria-hidden
                    onLayout={measureLabel}
                >
                    {label}
                </Text>
                <AmountFormField
                    key={inputKey}
                    value={inputValue}
                    decimals={decimals}
                    errorText={inputError || errorText}
                    onInputChange={applyTypedAmount}
                    allowNegative={allowNegative}
                >
                    <AmountFormField.Input
                        ref={inputRef}
                        label={label}
                        prefixCharacter={getLocalizedCurrencySymbol(preferredLocale, shownCurrency) ?? ''}
                        onFocus={(event) => {
                            startEditing();
                            centerField(event);
                        }}
                        onBlur={saveTypedAmount}
                        onSubmitEditing={blurInput}
                        sentryLabel={CONST.SENTRY_LABEL.MONEY_REQUEST_VIEW.AMOUNT_FIELD}
                    >
                        <View
                            style={[styles.flexRow, styles.gap2, styles.alignItemsCenter]}
                            onLayout={measureButtons}
                        >
                            {/* The text is dropped when the field's label would run under the buttons, as it does in languages
                                with longer words. The button stays out of sight until that is known, so they never overlap. */}
                            <AmountFormField.SignFlipButton
                                shouldUseBorderlessStyle
                                shouldShowLabel={doesFlipLabelFit !== false}
                                style={doesFlipLabelFit === undefined ? styles.opacity0 : undefined}
                            />
                            {isCurrencyEditable && (
                                <AmountFormField.CurrencyPickerButton
                                    ref={currencyButtonRef}
                                    currency={shownCurrency}
                                    onPress={() => {
                                        // The touch on this button prepared the field for centering, but the keyboard that
                                        // opens next is for the picker's search, and the list must not follow it
                                        stopCentering();
                                        setIsCurrencyPickerVisible(true);
                                    }}
                                    shouldUseBorderlessStyle
                                />
                            )}
                        </View>
                    </AmountFormField.Input>
                </AmountFormField>
                {!!hintText && (
                    <FormHelpMessage
                        isError={false}
                        shouldShowRedDotIndicator={false}
                        message={hintText}
                    />
                )}
            </View>
        </>
    );
}

export default AmountInputField;
