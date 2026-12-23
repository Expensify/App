import type {AmountEditingRef} from '@components/AmountEditingController';
import Button from '@components/Button';
import KeypadAmountEditor from '@components/KeypadAmountEditor';
import SettlementButton from '@components/SettlementButton';
import type {PaymentActionParams} from '@components/SettlementButton/types';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import {convertToFrontendAmountAsString, getLocalizedCurrencySymbol} from '@libs/CurrencyUtils';
import {isTaxAmountInvalid} from '@libs/MoneyRequestUtils';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {SelectedTabRequest} from '@src/types/onyx';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';

import type {ForwardedRef} from 'react';
import type {ValueOf} from 'type-fest';

import React, {useEffect, useEffectEvent, useRef, useState} from 'react';
import {View} from 'react-native';

type CurrentMoney = {amount: string; currency: string; paymentMethod?: PaymentMethodType};

type MoneyRequestAmountFormProps = {
    /** IOU amount saved in Onyx, as a signed backend integer */
    amount?: number;

    /** Currency chosen by user or saved in Onyx */
    currency?: string;

    /** Whether the currency button is shown and pressable */
    isCurrencyPressable?: boolean;

    /** Fired when the currency button is pressed, navigates to currency selection page */
    onCurrencyButtonPress?: () => void;

    /** Fired with the canonical signed amount whenever the user changes it */
    onAmountChange?: (amount: string) => void;

    /** Forwarded to the amount text input, so pages can focus it */
    ref?: ForwardedRef<BaseTextInputRef>;

    /** Calculated tax amount based on selected tax rate */
    taxAmount?: number;

    /** Whether the amount is being edited or not */
    isEditing?: boolean;

    skipConfirmation?: boolean;
    iouType?: ValueOf<typeof CONST.IOU.TYPE>;
    policyID?: string;

    /** Fired when submit button pressed, saves the given amount and navigates to the next page */
    onSubmitButtonPress: (currentMoney: CurrentMoney) => void | Promise<void>;

    /** Fired when the visible amount sign differs from its initial value */
    onSignDirtyChange?: (isSignDirty: boolean) => void;

    /** The current tab we have navigated to in the expense modal. String that corresponds to the expense type. */
    selectedTab?: SelectedTabRequest;

    /** Whether the user input should be kept or not */
    shouldKeepUserInput?: boolean;

    allowFlippingAmount?: boolean;
    chatReportID?: string;

    /** Whether this is a P2P (1:1) request */
    isP2P?: boolean;
};

const nonZeroExpenses = new Set<ValueOf<typeof CONST.IOU.TYPE>>([CONST.IOU.TYPE.PAY, CONST.IOU.TYPE.INVOICE, CONST.IOU.TYPE.SPLIT]);
const isAmountInvalid = (amount: string, iouType: ValueOf<typeof CONST.IOU.TYPE>, isP2P: boolean) => {
    if (!amount.length || parseFloat(amount) < 0) {
        return true;
    }

    if ((iouType === CONST.IOU.TYPE.REQUEST || iouType === CONST.IOU.TYPE.SUBMIT) && parseFloat(amount) < 0.01 && isP2P) {
        return true;
    }

    if (parseFloat(amount) < 0.01 && nonZeroExpenses.has(iouType)) {
        return true;
    }

    return false;
};

/** Flipping the sign on an empty input leaves a bare '-' in the editor, which is not an amount. */
const normalizeSignedAmount = (amount: string) => (amount === '-' ? '' : amount);

/**
 * Full-screen amount step of the money request flows, built on KeypadAmountEditor.
 */
function MoneyRequestAmountForm({
    amount = 0,
    taxAmount = 0,
    currency = CONST.CURRENCY.USD,
    isCurrencyPressable = true,
    isEditing = false,
    skipConfirmation = false,
    iouType = CONST.IOU.TYPE.SUBMIT,
    policyID = '',
    onCurrencyButtonPress,
    onSubmitButtonPress,
    onAmountChange,
    onSignDirtyChange,
    selectedTab = CONST.TAB_REQUEST.MANUAL,
    shouldKeepUserInput = false,
    chatReportID,
    allowFlippingAmount = false,
    isP2P = false,
    ref,
}: MoneyRequestAmountFormProps) {
    const styles = useThemeStyles();
    const {isExtraSmallScreenHeight} = useResponsiveLayout();
    const {translate, preferredLocale} = useLocalize();
    const {convertToDisplayString, getCurrencyDecimals} = useCurrencyListActions();

    const amountEditorRef = useRef<AmountEditingRef | null>(null);

    const isUserSignOverrideRef = useRef(false);
    // The editor is seeded from `amount`, so the sign refs start from it even when the sync effect skips.
    const initialIsNegativeRef = useRef(amount < 0);
    // The sign the user currently sees. It differs from `amount` once the user flips it.
    const displayedIsNegativeRef = useRef(amount < 0);

    const [formError, setFormError] = useState<string>('');
    const [previousSelectedTab, setPreviousSelectedTab] = useState(selectedTab);
    if (previousSelectedTab !== selectedTab) {
        setPreviousSelectedTab(selectedTab);
        setFormError('');
    }

    const formattedTaxAmount = convertToDisplayString(Math.abs(taxAmount), currency);

    const decimals = getCurrencyDecimals(currency);
    const currencySymbol = getLocalizedCurrencySymbol(preferredLocale, currency) ?? '';
    const committedAmount = amount ? convertToFrontendAmountAsString(amount, decimals) : '';
    // The editor clears the typed text when `value` becomes empty, even if `shouldKeepUserInput` is set. It gets only the
    // initial amount, and the sync effect below pushes later ones when they may replace the text.
    const [initialAmount] = useState(committedAmount);

    const reportTypedAmount = (newAmount: string) => {
        const isNegative = newAmount.startsWith('-');
        if (isNegative !== displayedIsNegativeRef.current) {
            // Both the flip button and removing the sign with backspace arrive here as a signed value
            isUserSignOverrideRef.current = true;
            displayedIsNegativeRef.current = isNegative;
            onSignDirtyChange?.(isNegative !== initialIsNegativeRef.current);
        }
        onAmountChange?.(normalizeSignedAmount(newAmount));
        if (!formError) {
            return;
        }
        setFormError('');
    };

    // A currency change alone must not re-sync the editor, or the typed amount would be replaced by the committed one
    const syncEditorWithAmount = useEffectEvent((isTabSwitch: boolean) => {
        // `shouldKeepUserInput` protects the typed text from `amount` updates, but a tab switch always starts over
        if (!currency || (shouldKeepUserInput && !isTabSwitch)) {
            return;
        }

        // Sign refs follow `amount` only while the editor shows it. Otherwise the next keystroke would look like a sign change.
        if (!isUserSignOverrideRef.current) {
            initialIsNegativeRef.current = amount < 0;
            displayedIsNegativeRef.current = amount < 0;
        }

        const magnitude = committedAmount.replace(/^-/, '');
        const signedAmount = magnitude && displayedIsNegativeRef.current ? `-${magnitude}` : magnitude;
        // Skip when the editor already shows this value, otherwise the caret jumps to the end
        if (amountEditorRef.current?.getNumber() === signedAmount) {
            return;
        }
        amountEditorRef.current?.updateNumber(signedAmount);
    });

    // Sign refs are reset here, not in the render-time tab check above, because refs must not change during render
    const syncedTabRef = useRef(selectedTab);
    useEffect(() => {
        // A tab switch is the only place where a manual sign flip is discarded. Any other `amount` update (e.g. an
        // asynchronous transaction load) keeps the sign the user picked.
        const isTabSwitch = syncedTabRef.current !== selectedTab;
        syncedTabRef.current = selectedTab;
        if (isTabSwitch) {
            isUserSignOverrideRef.current = false;
        }
        syncEditorWithAmount(isTabSwitch);
    }, [amount, selectedTab, shouldKeepUserInput]);

    /**
     * Submit amount and navigate to a proper page
     */
    const submitAndNavigateToNextPage = ({paymentType: iouPaymentType}: PaymentActionParams = {}) => {
        const isTaxAmountForm = Navigation.getActiveRouteWithoutParams().includes('taxAmount');

        // Skip the check for tax amount form as 0 is a valid input
        const typedAmount = normalizeSignedAmount(amountEditorRef.current?.getNumber() ?? '');
        // The business rules apply to the magnitude, the signed value is what gets submitted
        const magnitude = typedAmount.replace(/^-/, '');
        if (!magnitude.length || (!isTaxAmountForm && isAmountInvalid(magnitude, iouType, isP2P))) {
            setFormError(translate('iou.error.invalidAmount'));
            return;
        }

        if (isTaxAmountForm && isTaxAmountInvalid(magnitude, taxAmount, getCurrencyDecimals(currency))) {
            setFormError(translate('iou.error.invalidTaxAmount', formattedTaxAmount));
            return;
        }

        onSubmitButtonPress({amount: typedAmount, currency, paymentMethod: iouPaymentType});
    };

    let buttonText: string;
    if (skipConfirmation) {
        if (iouType === CONST.IOU.TYPE.SPLIT) {
            buttonText = translate('iou.splitExpense');
        } else {
            buttonText = translate('iou.createExpense');
        }
    } else {
        buttonText = isEditing ? translate('common.save') : translate('common.next');
    }

    const footer = (
        <View style={styles.w100}>
            {iouType === CONST.IOU.TYPE.PAY && skipConfirmation ? (
                <SettlementButton
                    pressOnEnter
                    onPress={submitAndNavigateToNextPage}
                    enablePaymentsRoute={ROUTES.ENABLE_PAYMENTS}
                    addDebitCardRoute={ROUTES.IOU_SEND_ADD_DEBIT_CARD}
                    currency={currency ?? CONST.CURRENCY.USD}
                    policyID={policyID}
                    style={styles.w100}
                    size={CONST.BUTTON_SIZE.LARGE}
                    kycWallAnchorAlignment={{
                        horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT,
                        vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.BOTTOM,
                    }}
                    paymentMethodDropdownAnchorAlignment={{
                        horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT,
                        vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.BOTTOM,
                    }}
                    shouldShowPersonalBankAccountOption
                    enterKeyEventListenerPriority={1}
                    chatReportID={chatReportID}
                    sentryLabel={CONST.SENTRY_LABEL.MONEY_REQUEST.AMOUNT_PAY_BUTTON}
                />
            ) : (
                <Button
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    size={isExtraSmallScreenHeight ? CONST.BUTTON_SIZE.MEDIUM : CONST.BUTTON_SIZE.LARGE}
                    style={styles.w100}
                    onPress={() => submitAndNavigateToNextPage()}
                    testID="next-button"
                    sentryLabel={CONST.SENTRY_LABEL.MONEY_REQUEST.AMOUNT_NEXT_BUTTON}
                >
                    {/* Prevent bubbling on edit amount Page to prevent double page submission when two CTA are stacked. */}
                    <Button.KeyboardShortcut allowBubble={!isEditing} />
                    <Button.Text>{buttonText}</Button.Text>
                </Button>
            )}
        </View>
    );

    return (
        <KeypadAmountEditor
            ref={amountEditorRef}
            // The screens rendering this form (StepScreenWrapper, IOURequestStartPage) already apply the bottom safe area
            addBottomSafeAreaPadding={false}
            value={initialAmount}
            onInputChange={reportTypedAmount}
            decimals={decimals}
            // A negative amount must keep its detached minus sign even when the user cannot flip it
            allowNegative={allowFlippingAmount || amount < 0}
            errorText={formError}
            footer={footer}
            shouldUseDynamicFontSize
            actions={
                <>
                    {isCurrencyPressable && !!currency && (
                        <KeypadAmountEditor.CurrencyPickerButton
                            currency={currency}
                            onPress={onCurrencyButtonPress}
                            style={styles.minWidth18}
                        />
                    )}
                    {allowFlippingAmount && <KeypadAmountEditor.SignFlipButton style={styles.minWidth18} />}
                </>
            }
        >
            {!!currencySymbol && <KeypadAmountEditor.Symbol>{currencySymbol}</KeypadAmountEditor.Symbol>}
            <KeypadAmountEditor.Input
                ref={ref}
                testID="moneyRequestAmountInput"
                accessibilityLabel={`${translate('iou.amount')} (${currency})`}
            />
        </KeypadAmountEditor>
    );
}

export default MoneyRequestAmountForm;
export type {CurrentMoney};
