import AmountFormField from '@components/AmountFormField';
import type {AmountFormFieldRef} from '@components/AmountFormField/types';
import DropdownFieldRow from '@components/DropdownFieldRow';
import MenuItem from '@components/MenuItem';
import {useConfirmationFields} from '@components/MoneyRequestConfirmationFields/context';
import {hasPendingConfirmationFocusRestore, recordFocusedConfirmationField, useRestoreConfirmationFieldFocus} from '@components/MoneyRequestConfirmationList/focusManager';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {
    clearMoneyRequestAmount,
    setDraftHasUserEdits,
    setMoneyRequestAmount,
    setMoneyRequestCurrency,
    setMoneyRequestTaxAmount,
    setMoneyRequestTaxRate,
} from '@libs/actions/IOU/MoneyRequest';
import {convertToBackendAmount, convertToFrontendAmountAsString, getLocalizedCurrencySymbol} from '@libs/CurrencyUtils';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import {calculateAmount, isMovingTransactionFromTrackExpense, isP2PRecipient} from '@libs/IOUUtils';
import {getBackendAmountFromInput} from '@libs/MoneyRequestUtils';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import {shouldEnableNegative} from '@libs/ReportUtils';
import {calculateTaxAmount, getTaxCode, getTaxValue, hasAnyManuallyEnteredScanField} from '@libs/TransactionUtils';

import IOURequestStepCurrencyModal from '@pages/iou/request/step/IOURequestStepCurrencyModal';

import {resetSplitShares, setDraftSplitTransaction, setSplitShares} from '@userActions/IOU/Split';
import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type * as OnyxTypes from '@src/types/onyx';

import type {ComponentRef} from 'react';
import type {OnyxEntry} from 'react-native-onyx';

import {useIsFocused, useNavigation} from '@react-navigation/native';
import {authTokenTypeSelector} from '@selectors/Session';
import React, {useEffect, useEffectEvent, useRef, useState} from 'react';
import {View} from 'react-native';

import AutomaticFieldHint from './AutomaticFieldHint';
import ExpenseFieldContainer from './ExpenseFieldContainer';
import {useExpenseFormLayout} from './ExpenseFormLayoutContext';
import {amountSliceSelector} from './selectors';
import useSplitDraftBaseTransaction from './useSplitDraftBaseTransaction';
import useTransactionSelector from './useTransactionSelector';

type AmountFieldProps = {
    amount: number;
    formattedAmount: string;
    distanceRateCurrency?: string;
    iouCurrencyCode: string | undefined;
    isDistanceRequest: boolean;
    shouldShowTimeRequestFields: boolean;
    shouldDisplayFieldError: boolean;

    /** The amount entry of the errors a blocked confirm revealed, from `getConfirmationFieldErrors`. Distance and time leave it out, since their amount is computed. */
    fieldError?: TranslationPaths;

    policy: OnyxEntry<OnyxTypes.Policy>;
};

function AmountField({
    amount,
    formattedAmount,
    distanceRateCurrency = CONST.CURRENCY.USD,
    iouCurrencyCode,
    isDistanceRequest,
    shouldShowTimeRequestFields,
    shouldDisplayFieldError,
    fieldError,
    policy,
}: AmountFieldProps) {
    const isScreenFocused = useIsFocused();
    const navigation = useNavigation();
    const {
        isEditingSplitBill,
        canEnterScanFieldsManually,
        isReadOnly,
        didConfirm,
        isDiscardModalVisible,
        transactionID,
        action,
        iouType,
        reportID,
        reportActionID,
        fieldViewRefs,
        onUnsavedAmountInputChange,
        onActiveFieldChange,
    } = useConfirmationFields();
    // Filled by the forms that offer a receipt from beside the amount field rather than from a full-width empty
    // state, with their compact add-receipt button.
    const {amountTrailingAction, shouldUseDropdownRows} = useExpenseFormLayout();
    // The Scan confirmation keeps the amount unfocused: its fields sit behind "Show more", which the user also opens
    // to reach the rest of the expense, so focusing the amount would push them towards entering it manually.
    const shouldAutoFocusOnMount = !canUseTouchScreen() && !canEnterScanFieldsManually;
    const styles = useThemeStyles();
    const {translate, preferredLocale} = useLocalize();
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {splitDraftTransaction, baseTransaction} = useSplitDraftBaseTransaction(transactionID);
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const amountInputRef = useRef<BaseTextInputRef | null>(null);
    const amountFormRef = useRef<AmountFormFieldRef | null>(null);
    const currencyButtonRef = useRef<ComponentRef<typeof View>>(null);
    const focusTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    useRestoreConfirmationFieldFocus(transactionID, 'amount', amountInputRef);

    const transactionSlice = useTransactionSelector(transactionID, amountSliceSelector);

    const transactionForHandlers = transactionSlice as OnyxEntry<OnyxTypes.Transaction>;
    const amountIsMissing = transactionSlice?.isAmountMissing ?? false;

    const [isCurrencyPickerVisible, setIsCurrencyPickerVisible] = useState(false);
    const [isAmountInputFocused, setIsAmountInputFocused] = useState(false);

    // A receipt that is still scanning and whose fields the user can't enter inline (for example, a tracked scan moved
    // to someone) shows the read-only row, so it reads "Scanning…" instead of the receipt's placeholder zero amount.
    const isScanningReceipt = !!transactionSlice?.isScanning && !canEnterScanFieldsManually;
    const isAmountFieldDisabled = didConfirm || isReadOnly || shouldShowTimeRequestFields || isDistanceRequest || isScanningReceipt;
    // The read-only row only opens the amount page for a form whose amount the user could have typed in the first
    // place. A distance or time amount is computed from the fields below it, so its row has nothing to open and is
    // not offered as a control at all: no caret, no hover, no press. A scanning receipt's amount comes from SmartScan,
    // so its row is locked the same way until the scan finishes.
    const canOpenAmountPage = !isReadOnly && !isDistanceRequest && !shouldShowTimeRequestFields && !isScanningReceipt;
    const shouldShowAmountMissingError = shouldDisplayFieldError && amountIsMissing;

    let amountFieldErrorText = '';
    if (fieldError) {
        amountFieldErrorText = translate(fieldError);
    } else if (shouldShowAmountMissingError) {
        amountFieldErrorText = translate('common.error.enterAmount');
    }

    const effectiveCurrency = isDistanceRequest ? distanceRateCurrency : (iouCurrencyCode ?? CONST.CURRENCY.USD);
    const decimals = getCurrencyDecimals(effectiveCurrency);
    // In the manual expense flow the amount field starts empty (transaction.amount defaults to 0 before the user
    // touches it). Once the user explicitly sets an amount – including 0 – isAmountSet becomes true and we show the
    // real value. This avoids showing "$0.00" as a pre-filled default. The Scan flow behaves the same way: its amount
    // belongs to the receipt, so the field is empty until the user chooses to enter one instead of waiting for
    // SmartScan. Per diem, distance and time flows populate the amount programmatically and never set isAmountSet.
    // A failed-scan placeholder amount is blanked here too, matching every other amount display, so this inline
    // input doesn't retain the original "$0.00 with no error" bug.
    const shouldShowEmptyAmount =
        (!transactionSlice?.isAmountSet && (transactionSlice?.iouRequestType === CONST.IOU.REQUEST_TYPE.MANUAL || canEnterScanFieldsManually)) ||
        !!transactionSlice?.isFailedScanAmountPlaceholder;
    const transactionAmount = shouldShowEmptyAmount ? '' : convertToFrontendAmountAsString(amount, decimals);

    // The field keeps its own value while mounted, so an amount saved from another page, like bulk edit, has to be pushed into it.
    // The amount the user typed comes back formatted ("43" as "43.00"), so equal numbers are left as typed.
    const syncAmountFromDraft = useEffectEvent(() => {
        const fieldAmount = amountFormRef.current?.getNumber() ?? '';
        const isSameAmount = transactionAmount === '' || fieldAmount === '' ? transactionAmount === fieldAmount : Number(transactionAmount) === Number(fieldAmount);
        if (isAmountInputFocused || isSameAmount) {
            return;
        }
        amountFormRef.current?.updateNumber(transactionAmount);
    });
    useEffect(() => {
        syncAmountFromDraft();
    }, [transactionAmount]);
    // The hint says SmartScan will fill this in. It goes once the user takes the field over, by focusing it or by
    // entering any of the three fields.
    const shouldShowAutomaticHint = canEnterScanFieldsManually && !isAmountInputFocused && !hasAnyManuallyEnteredScanField(transactionSlice);
    // The hint and the buttons share the right-hand side, so the field shows one or the other.
    const shouldShowAmountButtons = !shouldShowAutomaticHint;
    // The route report doesn't reflect a recipient picked from the confirmation page's "To" field, so a 1:1 recipient is
    // read from the transaction participants: P2P chats don't support negative amounts.
    const allowNegative =
        shouldEnableNegative(report, policy, iouType, transactionSlice?.participants) && !isP2PRecipient(transactionSlice?.participants?.at(0), currentUserPersonalDetails.accountID);

    // Focus the amount on mount and after picking a participant. Other pages leave focus on the row the user edited.
    const shouldFocusOnScreenFocusRef = useRef(true);
    useEffect(
        () =>
            navigation.addListener('blur', () => {
                shouldFocusOnScreenFocusRef.current = navigationRef.getCurrentRoute()?.name === SCREENS.MONEY_REQUEST.DYNAMIC_STEP_PARTICIPANTS;
            }),
        [navigation],
    );

    // `autoFocus` only runs on mount and the RHP often keeps this instance mounted, so focus again when the screen
    // regains focus. The timeout waits out the RHP animation.
    useEffect(() => {
        if (
            !shouldAutoFocusOnMount ||
            isAmountFieldDisabled ||
            !isScreenFocused ||
            !shouldFocusOnScreenFocusRef.current ||
            (hasPendingConfirmationFocusRestore(transactionID) && !hasPendingConfirmationFocusRestore(transactionID, 'amount'))
        ) {
            return;
        }

        focusTimeoutRef.current = setTimeout(() => amountInputRef.current?.focus(), CONST.ANIMATED_TRANSITION);

        return () => {
            if (!focusTimeoutRef.current) {
                return;
            }
            clearTimeout(focusTimeoutRef.current);
        };
    }, [shouldAutoFocusOnMount, isAmountFieldDisabled, isScreenFocused, transactionID]);

    // The draft drops a sign typed without digits and can't tell the user's currency pick from the workspace default, so the field tracks both itself.
    const isSignOnlyInputRef = useRef(false);
    const currencyBeforeUserPickRef = useRef<string | undefined>(undefined);

    const reportUnsavedInput = (currency: string) => {
        const hasPickedOtherCurrency = currencyBeforeUserPickRef.current !== undefined && currency !== currencyBeforeUserPickRef.current;
        onUnsavedAmountInputChange?.(isSignOnlyInputRef.current || hasPickedOtherCurrency);
    };

    const showCurrencyPicker = () => {
        onActiveFieldChange?.();
        setIsCurrencyPickerVisible(true);
    };

    const hideCurrencyPicker = () => {
        setIsCurrencyPickerVisible(false);
    };

    /**
     * When the bill total or currency changes:
     * - Editing an existing split bill: recompute shares on the split draft (`SPLIT_TRANSACTION_DRAFT`).
     * - Creating a split (`iouType` split): `setSplitShares` on the transaction draft (or seed from `participants` if shares are missing).
     * - Any other draft that already has `splitShares`: `resetSplitShares` so shares stay proportional to the new total.
     */
    const buildAndSaveSplitShares = (updatedAmount: number, updatedCurrency: string) => {
        if (isEditingSplitBill) {
            if (!transactionID) {
                return;
            }
            const splitShares = splitDraftTransaction?.splitShares ?? transactionSlice?.splitShares;
            const accountID = currentUserPersonalDetails.accountID ?? CONST.DEFAULT_NUMBER_ID;
            const newAccountIDs = Object.keys(splitShares ?? {}).map((key) => Number(key));
            const oldAccountIDs = Object.keys(transactionSlice?.splitShares ?? {}).map((key) => Number(key));
            const accountIDs = [...new Set<number>([accountID, ...newAccountIDs, ...oldAccountIDs])];

            const participantsLength = newAccountIDs.includes(accountID) ? newAccountIDs.length - 1 : newAccountIDs.length;

            const updatedSplitShares = accountIDs.reduce<NonNullable<OnyxTypes.Transaction['splitShares']>>((acc, splitShareAccountID) => {
                if (!newAccountIDs.includes(splitShareAccountID) && splitShareAccountID !== accountID) {
                    acc[splitShareAccountID] = null;
                    return acc;
                }

                const isPayer = splitShareAccountID === accountID;
                acc[splitShareAccountID] = {
                    amount: calculateAmount(participantsLength, updatedAmount, updatedCurrency, isPayer, false, getCurrencyDecimals),
                    isModified: false,
                };
                return acc;
            }, {});

            setDraftSplitTransaction(
                translate,
                transactionID,
                baseTransaction,
                {
                    amount: updatedAmount,
                    currency: updatedCurrency,
                    ...(accountIDs.length > 0 ? {splitShares: updatedSplitShares} : {}),
                },
                getCurrencyDecimals,
                getCurrencySymbol,
            );
            return;
        }

        if (iouType === CONST.IOU.TYPE.SPLIT && transactionSlice) {
            const shareAccountIDs = Object.keys(transactionSlice.splitShares ?? {}).map(Number);
            const participantAccountIDs =
                shareAccountIDs.length > 0 ? shareAccountIDs : (transactionSlice.participants ?? []).map((p) => p.accountID).filter((id): id is number => id !== undefined);
            if (participantAccountIDs.length > 0) {
                setSplitShares(transactionForHandlers, updatedAmount, updatedCurrency, participantAccountIDs, currentUserPersonalDetails.accountID, getCurrencyDecimals);
            }
            return;
        }

        if (transactionSlice?.splitShares) {
            resetSplitShares(transactionForHandlers, updatedAmount, updatedCurrency, currentUserPersonalDetails.accountID, getCurrencyDecimals);
        }
    };

    /** Writes `amount` / `currency` to the main transaction draft unless we only touched the split-bill draft above. */
    const persistMainDraftTotal = (backendAmount: number, currency: string) => {
        if (isEditingSplitBill || !transactionID) {
            return;
        }
        setMoneyRequestAmount(transactionID, backendAmount, currency);
    };

    const updateCurrency = (value: string) => {
        hideCurrencyPicker();

        if (!transactionID) {
            return;
        }

        if (currencyBeforeUserPickRef.current === undefined) {
            currencyBeforeUserPickRef.current = effectiveCurrency;
        }
        reportUnsavedInput(value);

        const parsedAmount = getBackendAmountFromInput(transactionAmount);
        const updatedAmount = parsedAmount ?? amount;

        buildAndSaveSplitShares(updatedAmount, value);

        // Preserve the explicit currency choice even if the user later clears the amount.
        if (!isEditingSplitBill) {
            setMoneyRequestCurrency(transactionID, value, false, true);
        }

        // An empty amount must stay unset so currency selection does not block Scan submission.
        if (parsedAmount !== null || !shouldShowEmptyAmount) {
            persistMainDraftTotal(updatedAmount, value);
        }

        // Currency-only edits must also prevent reinitializing the main draft.
        if (!isEditingSplitBill) {
            setDraftHasUserEdits(transactionID);
        }

        if (isMovingTransactionFromTrackExpense(action)) {
            const taxCode = value !== policy?.outputCurrency ? policy?.taxRates?.foreignTaxDefault : policy?.taxRates?.defaultExternalID;
            if (taxCode) {
                setMoneyRequestTaxRate(transactionID, taxCode);
                const taxPercentage = getTaxValue(policy, transactionForHandlers, taxCode) ?? '';
                const taxAmount = convertToBackendAmount(calculateTaxAmount(taxPercentage, updatedAmount, getCurrencyDecimals(value)));
                setMoneyRequestTaxAmount(transactionID, taxAmount);
            }
        }
    };

    const handleAmountChange = (newAmount: string) => {
        if (!transactionID) {
            return;
        }

        // Clearing the draft wipes the input only when it showed an amount, so only a sign typed into an already empty field stays on screen.
        isSignOnlyInputRef.current = newAmount.trim() === '-' && transactionAmount === '';
        reportUnsavedInput(effectiveCurrency);

        const parsedAmount = getBackendAmountFromInput(newAmount);
        if (parsedAmount === null) {
            // User cleared the field — mark amount as unset so the field stays empty
            // and submission is blocked until a value is re-entered.
            clearMoneyRequestAmount(transactionID);
            // Recalculate split shares to 0 so each participant's individual amount reflects the cleared total.
            buildAndSaveSplitShares(0, effectiveCurrency);
            return;
        }

        buildAndSaveSplitShares(parsedAmount, effectiveCurrency);
        persistMainDraftTotal(parsedAmount, effectiveCurrency);

        if (isMovingTransactionFromTrackExpense(action)) {
            const amountInSmallestCurrencyUnits = convertToBackendAmount(Number.parseFloat(newAmount));
            const defaultTaxCode = effectiveCurrency !== policy?.outputCurrency ? policy?.taxRates?.foreignTaxDefault : policy?.taxRates?.defaultExternalID;
            const taxCode = getTaxCode(transactionForHandlers) || defaultTaxCode;
            if (taxCode) {
                setMoneyRequestTaxRate(transactionID, taxCode);
                const taxPercentage = getTaxValue(policy, transactionForHandlers, taxCode) ?? '';
                const taxAmount = convertToBackendAmount(calculateTaxAmount(taxPercentage, amountInSmallestCurrencyUnits, decimals));
                setMoneyRequestTaxAmount(transactionID, taxAmount);
            }
        }
    };

    const openAmountPage = () => {
        if (!canOpenAmountPage || !transactionID) {
            return;
        }

        Navigation.navigate(ROUTES.MONEY_REQUEST_STEP_AMOUNT.getRoute(action, iouType, transactionID, reportID, reportActionID, CONST.IOU.PAGE_INDEX.CONFIRM, Navigation.getActiveRoute()));
    };

    return (
        <>
            <IOURequestStepCurrencyModal
                isPickerVisible={isCurrencyPickerVisible}
                hidePickerModal={hideCurrencyPicker}
                headerText={translate('common.selectCurrency')}
                value={effectiveCurrency}
                onInputChange={updateCurrency}
                launcherRef={currencyButtonRef}
            />
            {!isAmountFieldDisabled ? (
                <View
                    ref={fieldViewRefs?.amount}
                    style={[styles.mh4, styles.mv2, styles.flexRow, styles.gap2]}
                >
                    <View style={styles.flex1}>
                        <AmountFormField
                            key={transactionID}
                            ref={amountFormRef}
                            value={transactionAmount}
                            onInputChange={handleAmountChange}
                            decimals={decimals}
                            allowNegative={allowNegative}
                            errorText={amountFieldErrorText}
                        >
                            <AmountFormField.Input
                                ref={amountInputRef}
                                label={translate('iou.amount')}
                                accessibilityLabel={translate('iou.amount')}
                                prefixCharacter={getLocalizedCurrencySymbol(preferredLocale, effectiveCurrency) ?? ''}
                                submitBehavior="blurAndSubmit"
                                readOnly={isDiscardModalVisible}
                                onFocus={() => {
                                    recordFocusedConfirmationField(transactionID, 'amount');

                                    setIsAmountInputFocused(true);
                                    onActiveFieldChange?.(amountInputRef);
                                }}
                                onBlur={() => {
                                    setIsAmountInputFocused(false);
                                }}
                            >
                                {shouldShowAmountButtons ? (
                                    <>
                                        <AmountFormField.SignFlipButton shouldUseBorderlessStyle />
                                        <AmountFormField.CurrencyPickerButton
                                            ref={currencyButtonRef}
                                            currency={effectiveCurrency}
                                            onPress={showCurrencyPicker}
                                            shouldUseBorderlessStyle
                                        />
                                    </>
                                ) : (
                                    <AutomaticFieldHint />
                                )}
                            </AmountFormField.Input>
                        </AmountFormField>
                    </View>
                    {amountTrailingAction}
                </View>
            ) : (
                // The distance and time forms compute their amount rather than take it, so the field is a read-only
                // row on them. The trailing slot travels with it, or those forms would have nowhere to offer the
                // compact add-receipt button from.
                // A split edited while its receipt is still scanning can be blocked on this row, so it shows the field error and holds the ref a blocked confirm scrolls to.
                <View
                    ref={fieldViewRefs?.amount}
                    style={[styles.flexRow, styles.alignItemsCenter, shouldUseDropdownRows ? undefined : styles.mt2]}
                >
                    <View style={styles.flex1}>
                        {shouldUseDropdownRows ? (
                            // On the bordered form the editable amount is a text input, so a locked one reads as a
                            // disabled input too rather than as a push row, or a form whose amount is computed
                            // answers "this field can't be changed" differently from the fields under it.
                            <ExpenseFieldContainer>
                                <DropdownFieldRow
                                    name={translate('iou.amount')}
                                    value={formattedAmount}
                                    onPress={openAmountPage}
                                    isDisabled={didConfirm}
                                    isInteractive={canOpenAmountPage}
                                    errorText={amountFieldErrorText}
                                    sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.AMOUNT_FIELD}
                                />
                            </ExpenseFieldContainer>
                        ) : (
                            <MenuItem.Root
                                onPress={canOpenAmountPage ? callIfAuthenticated(openAmountPage, session) : undefined}
                                style={[styles.moneyRequestMenuItem]}
                                isDisabled={didConfirm}
                                sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.AMOUNT_FIELD}
                            >
                                <MenuItem.Row>
                                    <MenuItem.Content>
                                        <MenuItem.FieldName>{translate('iou.amount')}</MenuItem.FieldName>
                                        <MenuItem.FieldValue style={styles.moneyRequestConfirmationAmount}>{formattedAmount}</MenuItem.FieldValue>
                                    </MenuItem.Content>
                                    {(canOpenAmountPage || !!amountFieldErrorText) && (
                                        <MenuItem.Trailing>
                                            {!!amountFieldErrorText && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                                            {canOpenAmountPage && <MenuItem.Chevron />}
                                        </MenuItem.Trailing>
                                    )}
                                </MenuItem.Row>
                                {!!amountFieldErrorText && (
                                    <MenuItem.HelpText
                                        message={amountFieldErrorText}
                                        isError
                                    />
                                )}
                            </MenuItem.Root>
                        )}
                    </View>
                    {/* The push row carries its own 20px of horizontal padding, so the button is inset to the 16px
                        the bordered fields below it sit at. The bordered row is already at 16px and takes its own
                        vertical margin with it, which is why only the push row needs the top margin above. */}
                    {!!amountTrailingAction && <View style={styles.mr4}>{amountTrailingAction}</View>}
                </View>
            )}
        </>
    );
}

export default AmountField;
