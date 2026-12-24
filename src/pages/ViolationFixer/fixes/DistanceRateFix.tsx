import DistanceRatePickerModal from '@components/DistanceRatePicker/DistanceRatePickerModal';
import DropdownField from '@components/DropdownField';
import ExpenseFieldContainer from '@components/MoneyRequestConfirmationList/sections/ExpenseFieldContainer';
import {SELECTION_LIST_POPOVER_HEADER_HEIGHT} from '@components/SelectionListPopoverHeader';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import usePersonalPolicy from '@hooks/usePersonalPolicy';

import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import {getCurrency, getFormattedCreated, getRateID, isDistanceRateWithinLimit} from '@libs/TransactionUtils';

import {isFixResolvedByValue} from '@pages/ViolationFixer/getViolationFixes';
import useTransactionWithDraft from '@pages/ViolationFixer/useTransactionWithDraft';

import CONST from '@src/CONST';

import React, {useState} from 'react';

import type ViolationFixProps from './types';

import useViolationMessages from './useViolationMessages';

/**
 * The rate row on a violation fixer card, for a distance expense whose rate the workspace no longer allows or that
 * isn't valid on the expense's date. The picked rate waits in the draft until Next, and the card's total shows the
 * amount it comes to.
 */
function DistanceRateFix({fix, data, draft, onDraftChange}: ViolationFixProps) {
    const {translate, toLocaleDigit} = useLocalize();
    const {getCurrencySymbol} = useCurrencyListActions();
    const {isOffline} = useNetwork();
    const personalPolicy = usePersonalPolicy();
    const messages = useViolationMessages(fix.violations, data);
    const {transaction, policy} = data;
    // A rate that would take the amount past what the server accepts is kept out of the draft, so Next can't save it.
    const [overLimitError, setOverLimitError] = useState<string>();

    const expenseRateID = getRateID(transaction);
    const selectedRateID = draft.customUnitRateID ?? expenseRateID;
    const rates = DistanceRequestUtils.getMileageRates(policy, false, expenseRateID);
    // The row reads the rate as the full expense does, in the expense's unit and currency. The expense's own rate comes
    // from the workspace that has it, which can be the one the expense moved from. A picked rate is one of this workspace's.
    const transactionWithRate = useTransactionWithDraft(data, {customUnitRateID: draft.customUnitRateID});
    const selectedRate = DistanceRequestUtils.getRate({
        transaction: transactionWithRate,
        policy: draft.customUnitRateID ? policy : (data.distanceRateOriginalPolicy ?? policy),
        personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
    });
    // A rate the workspace has deleted gives the default rate instead, so the row calls it out of policy by its ID.
    const isRateOutOfPolicy = selectedRate.customUnitRateID !== selectedRateID || selectedRate.enabled === false;
    const rateName = DistanceRequestUtils.getRateForExpenseDisplay(
        selectedRate.name,
        isRateOutOfPolicy,
        selectedRate.unit,
        selectedRate.rate,
        getCurrency(transactionWithRate),
        translate,
        toLocaleDigit,
        getCurrencySymbol,
        isOffline,
    );
    const isFixed = isFixResolvedByValue(fix, draft.customUnitRateID, {mileageRates: rates, expenseDate: draft.created ?? getFormattedCreated(transaction)});
    const errorText = overLimitError ?? (isFixed ? undefined : messages.join('\n'));

    const pickRate = (customUnitRateID: string) => {
        if (!isDistanceRateWithinLimit(transaction, rates[customUnitRateID])) {
            setOverLimitError(translate('iou.error.distanceAmountTooLargeReduceRate'));
            return;
        }
        setOverLimitError(undefined);
        // Picking the expense's own rate again leaves nothing to save.
        onDraftChange({customUnitRateID: customUnitRateID === expenseRateID ? undefined : customUnitRateID});
    };

    return (
        <ExpenseFieldContainer>
            <DropdownField
                name={translate('common.rate')}
                value={rateName}
                numberOfLinesValue={2}
                errorText={errorText}
                errorSize={CONST.FORM_HELP_MESSAGE_SIZE.COMPACT}
                shouldOpenInDropdown
                listHeaderHeight={SELECTION_LIST_POPOVER_HEADER_HEIGHT}
                renderDropdown={({onClose, ...popoverProps}) => (
                    <DistanceRatePickerModal
                        {...popoverProps}
                        onClose={onClose}
                        shouldFitContentHeight
                        shouldShowHeader
                        policy={policy}
                        transaction={transaction}
                        selectedRateID={selectedRateID}
                        onSelected={pickRate}
                    />
                )}
                sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.DISTANCE_RATE_FIELD}
            />
        </ExpenseFieldContainer>
    );
}

export default DistanceRateFix;
