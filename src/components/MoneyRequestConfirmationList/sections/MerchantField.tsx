import DropdownFieldRow from '@components/DropdownFieldRow';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import {useConfirmationFields} from '@components/MoneyRequestConfirmationFields/context';
import {recordFocusedConfirmationField, useRestoreConfirmationFieldFocus} from '@components/MoneyRequestConfirmationList/focusManager';
import TextInput from '@components/TextInput';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearMoneyRequestMerchant, setMoneyRequestMerchant} from '@libs/actions/IOU/MoneyRequest';
import {hasAnyManuallyEnteredScanField} from '@libs/TransactionUtils';
import {isUntypedPlaceholderMerchant, isValidInputLength} from '@libs/ValidationUtils';

import {setDraftSplitTransaction} from '@userActions/IOU/Split';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';

import React, {useRef, useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import AutomaticFieldHint from './AutomaticFieldHint';
import ExpenseFieldContainer from './ExpenseFieldContainer';
import {useExpenseFormLayout} from './ExpenseFormLayoutContext';
import {merchantStateSelector} from './selectors';
import {getSplitDraftBaseTransaction} from './useSplitDraftBaseTransaction';
import useTransactionSelector from './useTransactionSelector';

type MerchantFieldProps = {
    isMerchantRequired: boolean | undefined;
    shouldDisplayFieldError: boolean;

    /** The merchant entry of the errors a blocked confirm revealed, from `getConfirmationFieldErrors` */
    fieldError: TranslationPaths | undefined;
};

function MerchantField({isMerchantRequired, shouldDisplayFieldError, fieldError}: MerchantFieldProps) {
    const {transactionID, isReadOnly, didConfirm, isDiscardModalVisible, isEditingSplitBill, canEnterScanFieldsManually, fieldViewRefs, onActiveFieldChange} = useConfirmationFields();
    const {shouldUseDropdownRows} = useExpenseFormLayout();
    const merchantInputRef = useRef<BaseTextInputRef | null>(null);
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();

    const merchantState = useTransactionSelector(transactionID, merchantStateSelector);

    const merchantValue = merchantState?.merchant ?? '';
    const displayMerchantValue = isUntypedPlaceholderMerchant(merchantState?.isMerchantSet, merchantValue) ? '' : merchantValue;
    const transactionHasReceipt = merchantState?.hasReceipt ?? false;

    // Mirror the persisted merchant in local state so the controlled input updates synchronously as the user types;
    // feeding the async Onyx value straight to `value` snaps the caret to the end on every keystroke (see #98647).
    const [isMerchantInputFocused, setIsMerchantInputFocused] = useState(false);
    const shouldRestoreMerchantFocus = useRestoreConfirmationFieldFocus(transactionID, 'merchant', merchantInputRef);
    const [merchantInput, setMerchantInput] = useState(displayMerchantValue);
    const [prevDisplayValue, setPrevDisplayValue] = useState(displayMerchantValue);
    const [prevTransactionID, setPrevTransactionID] = useState(transactionID);

    // The hint says SmartScan will fill this in. It goes once the user takes the field over, by focusing it or by
    // entering any of the three fields.
    const shouldShowAutomaticHint = canEnterScanFieldsManually && !isMerchantInputFocused && !hasAnyManuallyEnteredScanField(merchantState);

    // Sync the mirror during render (not in an effect) to avoid an extra render pass. Reset on transaction change
    // even while focused; otherwise sync external updates (SmartScan, drafts) only when the field isn't being edited.
    if (transactionID !== prevTransactionID) {
        setPrevTransactionID(transactionID);
        setPrevDisplayValue(displayMerchantValue);
        setMerchantInput(displayMerchantValue);
    } else if (displayMerchantValue !== prevDisplayValue) {
        setPrevDisplayValue(displayMerchantValue);
        if (!isMerchantInputFocused) {
            setMerchantInput(displayMerchantValue);
        }
    }

    // Determine if the merchant error should be displayed
    const merchantErrorText = (() => {
        const {isValid, byteLength} = isValidInputLength(merchantValue, CONST.MERCHANT_NAME_MAX_BYTES);

        if (!isValid) {
            return translate('common.error.characterLimitExceedCounter', byteLength, CONST.MERCHANT_NAME_MAX_BYTES);
        }

        if (fieldError) {
            return translate(fieldError);
        }

        if (shouldDisplayFieldError && isMerchantRequired && !displayMerchantValue) {
            return translate('common.error.fieldRequired');
        }

        return '';
    })();

    const shouldDisplayMerchantError = !!merchantErrorText;

    const saveMerchant = async (newMerchant: string) => {
        setMerchantInput(newMerchant);

        if (!transactionID) {
            return;
        }

        // When editing a split expense, persist directly to the split draft so that
        // SplitBillDetailsPage and completeSplitBill read the latest value.
        if (isEditingSplitBill) {
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces a useOnyx read that never used the Search snapshot, since the confirmation fields mount outside SearchScopeProvider
            const [splitDraftTransaction, savedTransaction] = await Onyx.multiGet([
                `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`,
                `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            ]);
            const baseTransaction = getSplitDraftBaseTransaction(splitDraftTransaction, savedTransaction);
            if (newMerchant.trim() === '') {
                setDraftSplitTransaction(translate, transactionID, baseTransaction, {merchant: '', isMerchantSet: false}, getCurrencyDecimals, getCurrencySymbol);
                return;
            }
            setDraftSplitTransaction(translate, transactionID, baseTransaction, {merchant: newMerchant, isMerchantSet: true}, getCurrencyDecimals, getCurrencySymbol);
            return;
        }

        if (newMerchant.trim() === '') {
            clearMoneyRequestMerchant(transactionID);
            return;
        }

        setMoneyRequestMerchant(transactionID, newMerchant, true, transactionHasReceipt);
    };

    if (!isReadOnly) {
        return (
            <View
                ref={fieldViewRefs?.merchant}
                style={[styles.mh4, styles.mv2]}
            >
                <TextInput
                    ref={merchantInputRef}
                    value={merchantInput}
                    readOnly={didConfirm || isDiscardModalVisible}
                    onChangeText={saveMerchant}
                    onFocus={() => {
                        recordFocusedConfirmationField(transactionID, 'merchant');
                        setIsMerchantInputFocused(true);
                        onActiveFieldChange?.(merchantInputRef);
                    }}
                    onBlur={() => {
                        setIsMerchantInputFocused(false);
                    }}
                    label={translate('common.merchant')}
                    accessibilityLabel={translate('common.merchant')}
                    errorText={merchantErrorText}
                    rightHandSideComponent={shouldShowAutomaticHint ? <AutomaticFieldHint /> : undefined}
                    sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.MERCHANT_FIELD}
                    shouldAllowFocusInLandscapeMode={shouldRestoreMerchantFocus}
                />
            </View>
        );
    }

    // The row hides the label once it has a value, and an error replaces it
    const shouldShowRequiredLabel = !displayMerchantValue && !!isMerchantRequired && !shouldDisplayMerchantError;

    // On the bordered form the editable merchant is a text input, so a locked one has to read as a disabled input
    // too rather than as a push row, or the same screen answers "this field can't be changed" two different ways.
    if (shouldUseDropdownRows) {
        return (
            <ExpenseFieldContainer>
                <DropdownFieldRow
                    name={translate('common.merchant')}
                    value={displayMerchantValue}
                    numberOfLinesValue={2}
                    rightLabel={isMerchantRequired ? translate('common.required') : ''}
                    errorText={merchantErrorText}
                    isDisabled={didConfirm}
                    isInteractive={false}
                    sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.MERCHANT_FIELD}
                />
            </ExpenseFieldContainer>
        );
    }

    // Only read-only confirmations reach this row, so it never navigates
    return (
        <MenuItem.Root
            isDisabled={didConfirm}
            sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.MERCHANT_FIELD}
        >
            <MenuItemField.Row
                name={translate('common.merchant')}
                value={displayMerchantValue}
                numberOfLinesValue={2}
            >
                {shouldDisplayMerchantError && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                {shouldShowRequiredLabel && <MenuItem.RightLabel>{translate('common.required')}</MenuItem.RightLabel>}
            </MenuItemField.Row>
            {shouldDisplayMerchantError && (
                <MenuItem.HelpText
                    isError
                    message={translate('common.error.fieldRequired')}
                />
            )}
        </MenuItem.Root>
    );
}

export default MerchantField;
