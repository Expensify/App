import MoneyRequestAmountInput from '@components/MoneyRequestAmountInput';
import type {OnActiveFieldChange} from '@components/MoneyRequestConfirmationFields/context';
import {PressableWithFeedback} from '@components/Pressable';
import Text from '@components/Text';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {resetSplitShares, setIndividualShare} from '@libs/actions/IOU/Split';
import {convertToBackendAmount} from '@libs/CurrencyUtils';
import {calculateAmount} from '@libs/IOUUtils';
import {getIOUConfirmationOptionsFromPayeePersonalDetail} from '@libs/OptionsListUtils';

import CONST from '@src/CONST';
import type * as OnyxTypes from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';

import type {OnyxEntry} from 'react-native-onyx';

import React, {useRef} from 'react';
import {Keyboard, View} from 'react-native';

type UseSplitParticipantsParams = {
    /** Whether the current IOU type is split */
    isTypeSplit: boolean;

    /** Whether the split rows should be rendered as read-only (no editable inputs) */
    shouldShowReadOnlySplits: boolean;

    /** Whether the discard prompt covers the form, which keeps the editable split amounts read-only */
    isDiscardModalVisible: boolean;

    /** Reports the split amount the user moved to, so cancelling the discard prompt can put the cursor back in it */
    onActiveFieldChange?: OnActiveFieldChange;

    /** The payee participant (current user) for the split */
    payeePersonalDetails: OnyxEntry<OnyxTypes.PersonalDetails> | CurrentUserPersonalDetails;

    /** Other participants the IOU is split between */
    selectedParticipants: Participant[];

    /** Transaction holding the per-participant split amounts */
    transaction: OnyxEntry<OnyxTypes.Transaction>;

    /** Total IOU amount used to compute per-participant fallbacks */
    iouAmount: number;

    /** Currency the IOU is being created in */
    iouCurrencyCode: string | undefined;

    /** Account ID of the current user, used as the payer when recalculating split shares */
    currentUserAccountID: number;
};

type SplitShareAmountInputProps = {
    /** The participant's share as the draft holds it */
    amount: number | undefined;

    /** Currency the IOU is being created in */
    currency: string | undefined;

    /** Symbol shown before the share */
    currencySymbol: string | undefined;

    /** The total without its currency, whose length caps the share's length and width */
    formattedTotalAmount: string;

    /** Writes the typed share to the draft */
    onAmountChange: (value: string) => void;

    /** Whether the discard prompt covers the form, which keeps the share read-only */
    readOnly: boolean;

    /** Reports that the user moved to this share, so cancelling the discard prompt can put the cursor back in it */
    onActiveFieldChange?: OnActiveFieldChange;
};

/** A participant's editable share. It holds its own input ref, because a ref read in the rows the hook builds stops React Compiler from caching them. */
function SplitShareAmountInput({amount, currency, currencySymbol, formattedTotalAmount, onAmountChange, readOnly, onActiveFieldChange}: SplitShareAmountInputProps) {
    const styles = useThemeStyles();
    const {convertToDisplayStringWithoutCurrency} = useCurrencyListActions();
    const inputRef = useRef<BaseTextInputRef | null>(null);

    return (
        <MoneyRequestAmountInput
            ref={inputRef}
            autoGrow={false}
            amount={amount}
            currency={currency}
            prefixCharacter={currencySymbol}
            disableKeyboard={false}
            isCurrencyPressable={false}
            hideFocusedState={false}
            hideCurrencySymbol
            formatAmountOnBlur
            prefixContainerStyle={[styles.pv0, styles.h100]}
            prefixStyle={styles.lineHeightUndefined}
            inputStyle={[styles.optionRowAmountInput, styles.lineHeightUndefined]}
            containerStyle={[styles.textInputContainer, styles.pl2, styles.pr1]}
            touchableInputWrapperStyle={[styles.ml3]}
            onFormatAmount={convertToDisplayStringWithoutCurrency}
            onAmountChange={onAmountChange}
            maxLength={formattedTotalAmount.length + 1}
            contentWidth={(formattedTotalAmount.length + 1) * CONST.CHARACTER_WIDTH}
            shouldApplyPaddingToContainer
            shouldUseDefaultLineHeightForPrefix={false}
            shouldWrapInputInContainer={false}
            readOnly={readOnly}
            onFocus={() => onActiveFieldChange?.(inputRef)}
        />
    );
}

/**
 * Builds the row data for the split-participants section of the Money Request
 * confirmation flow.
 *
 * For read-only splits each row renders the per-participant amount as a Text element
 * (computed from `transaction.comment.splits` or evenly divided across participants).
 * For editable splits each row renders a {@link MoneyRequestAmountInput} that writes
 * back to `transaction.splitShares` via {@link setIndividualShare}.
 *
 * Also exposes a `getSplitSectionHeader` callback that renders the section title and a
 * Reset link (visible only when shares have been manually modified).
 */
function useSplitParticipants({
    isTypeSplit,
    shouldShowReadOnlySplits,
    isDiscardModalVisible,
    onActiveFieldChange,
    payeePersonalDetails,
    selectedParticipants,
    transaction,
    iouAmount,
    iouCurrencyCode,
    currentUserAccountID,
}: UseSplitParticipantsParams) {
    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();
    const {convertToDisplayString, convertToDisplayStringWithoutCurrency, getCurrencySymbol, getCurrencyDecimals} = useCurrencyListActions();

    const transactionID = transaction?.transactionID;
    const onSplitShareChange = (accountID: number, value: number) => {
        if (!transactionID) {
            return;
        }
        setIndividualShare(transactionID, accountID, convertToBackendAmount(value));
    };

    const buildSplitParticipants = () => {
        if (!isTypeSplit) {
            return [];
        }

        const payeeOption = getIOUConfirmationOptionsFromPayeePersonalDetail(payeePersonalDetails, translate, formatPhoneNumber);
        if (shouldShowReadOnlySplits) {
            return [payeeOption, ...selectedParticipants].map((participantOption: Participant) => {
                const isPayer = participantOption.accountID === payeeOption.accountID;
                let amount: number | undefined = 0;
                if (iouAmount > 0) {
                    amount =
                        transaction?.comment?.splits?.find((split) => split.accountID === participantOption.accountID)?.amount ??
                        calculateAmount(selectedParticipants.length, iouAmount, iouCurrencyCode ?? '', isPayer, false, getCurrencyDecimals);
                }
                return {
                    ...participantOption,
                    keyForList: `${participantOption.keyForList ?? participantOption.accountID ?? participantOption.reportID}`,
                    isSelected: false,
                    isInteractive: false,
                    rightElement: (
                        <View style={[styles.flexWrap, styles.pl2]}>
                            <Text style={[styles.textLabel]}>{amount ? convertToDisplayString(amount, iouCurrencyCode) : ''}</Text>
                        </View>
                    ),
                };
            });
        }

        const currencySymbol = getCurrencySymbol(iouCurrencyCode ?? '') ?? iouCurrencyCode;
        const formattedTotalAmount = convertToDisplayStringWithoutCurrency(iouAmount, iouCurrencyCode);

        return [payeeOption, ...selectedParticipants].map((participantOption: Participant) => {
            const keyForList = `${participantOption.keyForList ?? participantOption.accountID ?? participantOption.reportID}`;
            return {
                ...participantOption,
                tabIndex: -1,
                isSelected: false,
                isInteractive: false,
                keyForList,
                rightElement: (
                    <SplitShareAmountInput
                        // The list reuses rows, so without the key the cursor could return to another participant's amount
                        key={keyForList}
                        amount={transaction?.splitShares?.[participantOption.accountID ?? CONST.DEFAULT_NUMBER_ID]?.amount}
                        currency={iouCurrencyCode}
                        currencySymbol={currencySymbol}
                        formattedTotalAmount={formattedTotalAmount}
                        onAmountChange={(value: string) => onSplitShareChange(participantOption.accountID ?? CONST.DEFAULT_NUMBER_ID, Number(value))}
                        readOnly={isDiscardModalVisible}
                        onActiveFieldChange={onActiveFieldChange}
                    />
                ),
            };
        });
    };

    const splitParticipants = buildSplitParticipants();

    const isSplitModified = !!transaction?.splitShares && Object.keys(transaction.splitShares).some((key) => transaction.splitShares?.[Number(key) ?? -1]?.isModified);

    const getSplitSectionHeader = () => (
        <View style={[styles.mt2, styles.mb1, styles.flexRow, styles.justifyContentBetween]}>
            <Text style={[styles.ph5, styles.textLabelSupporting]}>{translate('iou.participants')}</Text>
            {!shouldShowReadOnlySplits && !!isSplitModified && (
                <PressableWithFeedback
                    onPress={() => {
                        // The amount input skips new amounts while focused, so the keyboard goes first
                        Keyboard.dismiss();
                        // On native the press doesn't take focus, so the form can't see that the user left the amount they were typing in
                        onActiveFieldChange?.();
                        resetSplitShares(transaction, undefined, undefined, currentUserAccountID, getCurrencyDecimals);
                    }}
                    accessibilityLabel={translate('common.reset')}
                    role={CONST.ROLE.BUTTON}
                    shouldUseAutoHitSlop
                    sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.RESET_SPLIT_SHARES}
                >
                    <Text style={[styles.pr5, styles.textLabelSupporting, styles.link]}>{translate('common.reset')}</Text>
                </PressableWithFeedback>
            )}
        </View>
    );

    return {splitParticipants, getSplitSectionHeader};
}

export default useSplitParticipants;
