import DropdownField from '@components/DropdownField';
import DropdownFieldRow from '@components/DropdownFieldRow';
import ExpenseFieldContainer from '@components/MoneyRequestConfirmationList/sections/ExpenseFieldContainer';
import {SELECTION_LIST_POPOVER_HEADER_HEIGHT} from '@components/SelectionListPopoverHeader';
import TaxPickerModal from '@components/TaxPicker/TaxPickerModal';

import useLocalize from '@hooks/useLocalize';

import {isTaxTrackingEnabled} from '@libs/PolicyUtils';
import {
    getTaxName,
    getTaxRateTitle,
    getTaxRemovalConfirmCopy,
    hasTaxRateValueChanged,
    isDistanceRequest,
    isPerDiemRequest,
    isTimeRequest,
    shouldShowTaxRemovalAlert,
    transformedTaxRates,
} from '@libs/TransactionUtils';

import {isFixResolvedByValue} from '@pages/ViolationFixer/getViolationFixes';

import CONST from '@src/CONST';

import React from 'react';

import type ViolationFixProps from './types';

import useConfirmFieldDelete from './useConfirmFieldDelete';
import useViolationMessages from './useViolationMessages';
import ViolationMessageList from './ViolationMessageList';

/** The tax rate row on a violation fixer card. The picked rate waits in the draft until Next. */
function TaxFix({fix, data, draft, onDraftChange}: ViolationFixProps) {
    const {translate} = useLocalize();
    const messages = useViolationMessages(fix.violations, data);
    const confirmFieldDelete = useConfirmFieldDelete();
    const {transaction, policy} = data;
    // The list marks the rate whose name matches its own, so it gets the name as the list builds it. Until a rate is
    // picked the row shows the expense's own rate as the full expense does: a rate the workspace has since deleted or
    // changed shows the value the expense stored.
    let selectedTaxRateName = getTaxRateTitle(translate, policy, transaction, false);
    const expenseTaxValue = transaction?.taxValue;
    let taxRateName = hasTaxRateValueChanged(policy, transaction) ? (expenseTaxValue ?? '') : (transaction?.taxName ?? getTaxName(translate, policy, transaction) ?? expenseTaxValue ?? '');
    if (draft.taxCode !== undefined) {
        selectedTaxRateName = draft.taxCode ? (transformedTaxRates(translate, policy, transaction)[draft.taxCode]?.modifiedName ?? '') : '';
        taxRateName = selectedTaxRateName;
    }
    const isDistance = isDistanceRequest(transaction);
    const isPerDiem = isPerDiemRequest(transaction);
    const isTime = isTimeRequest(transaction);
    const isTaxEnabled = isTaxTrackingEnabled(true, policy, isDistance, isPerDiem, isTime);
    const canOnlyDeleteTax = shouldShowTaxRemovalAlert({transaction, violations: fix.violations, isTaxEnabled, isDistance, isPerDiem, isTime});
    // Clearing a deleted rate fixes its out-of-policy violation, but not a missing tax.
    const isClearedOutOfPolicyTax = draft.taxCode === '' && fix.violations.every((violation) => violation.name === CONST.VIOLATIONS.TAX_OUT_OF_POLICY);
    const isFixed = isClearedOutOfPolicyTax || isFixResolvedByValue(fix, draft.taxCode, {policyTaxRates: policy?.taxRates?.taxes});
    const errorText = isFixed ? undefined : messages.join('\n');

    const confirmTaxDelete = () => {
        confirmFieldDelete(getTaxRemovalConfirmCopy(translate, isTaxEnabled), () => onDraftChange({taxCode: ''}));
    };

    if (canOnlyDeleteTax) {
        // Once the tax is deleted there is nothing left to fix here.
        if (draft.taxCode === '') {
            return null;
        }
        return (
            <ExpenseFieldContainer>
                <DropdownFieldRow
                    name={translate('iou.taxRate')}
                    value={taxRateName}
                    errorText={errorText}
                    errorSize={CONST.FORM_HELP_MESSAGE_SIZE.COMPACT}
                    onPress={confirmTaxDelete}
                    sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.TAX_FIELD}
                />
            </ExpenseFieldContainer>
        );
    }

    // A distance expense's tax comes from its rate, so its out-of-policy tax can only be deleted, not replaced.
    if (isDistance) {
        return <ViolationMessageList messages={messages} />;
    }

    return (
        <ExpenseFieldContainer>
            <DropdownField
                name={translate('iou.taxRate')}
                value={taxRateName}
                errorText={errorText}
                errorSize={CONST.FORM_HELP_MESSAGE_SIZE.COMPACT}
                shouldOpenInDropdown
                listHeaderHeight={SELECTION_LIST_POPOVER_HEADER_HEIGHT}
                renderDropdown={({onClose, ...popoverProps}) => (
                    <TaxPickerModal
                        {...popoverProps}
                        onClose={onClose}
                        shouldFitContentHeight
                        shouldShowHeader
                        policyID={policy?.id}
                        transactionID={transaction?.transactionID}
                        selectedTaxRate={selectedTaxRateName}
                        action={CONST.IOU.ACTION.EDIT}
                        iouType={CONST.IOU.TYPE.SUBMIT}
                        // The list marks the workspace default as picked even when the expense's own rate is no longer valid, so tapping it has to confirm it.
                        allowDeselect
                        // The list asks to clear the tax when the user picks the expense's rate after the workspace deleted it.
                        onSelected={(tax, shouldClearTax) => {
                            onDraftChange({taxCode: shouldClearTax ? '' : tax.code});
                            onClose();
                        }}
                    />
                )}
                sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.TAX_FIELD}
            />
        </ExpenseFieldContainer>
    );
}

export default TaxFix;
