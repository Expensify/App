import DropdownField from '@components/DropdownField';
import DropdownFieldRow from '@components/DropdownFieldRow';
import ExpenseFieldContainer from '@components/MoneyRequestConfirmationList/sections/ExpenseFieldContainer';
import {SELECTION_LIST_POPOVER_HEADER_HEIGHT} from '@components/SelectionListPopoverHeader';
import TaxPickerModal from '@components/TaxPicker/TaxPickerModal';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import {isTaxTrackingEnabled} from '@libs/PolicyUtils';
import {
    getDistanceRateTaxUpdates,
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
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';

import type ViolationFixProps from './types';

import useConfirmFieldDelete from './useConfirmFieldDelete';
import useViolationMessages from './useViolationMessages';
import ViolationMessageList from './ViolationMessageList';

/** The tax rate row on a violation fixer card. The picked rate waits in the draft until Next. */
function TaxFix({fix, data, draft, onDraftChange}: ViolationFixProps) {
    const {translate} = useLocalize();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const messages = useViolationMessages(fix.violations, data);
    const confirmFieldDelete = useConfirmFieldDelete();
    const {transaction, policy} = data;
    // The list marks the rate whose name matches its own, so it gets the name as the list builds it. Until a rate is
    // picked the row shows the expense's own rate as the full expense does: a rate the workspace has since deleted or
    // changed shows the value the expense stored.
    const isDistance = isDistanceRequest(transaction);
    const isPerDiem = isPerDiemRequest(transaction);
    const isTime = isTimeRequest(transaction);
    const isTaxEnabled = isTaxTrackingEnabled(true, policy, isDistance, isPerDiem, isTime);
    // A distance rate picked on the card brings its own tax when the card saves, unless a tax was picked or deleted
    // here, so the row shows that tax. A rate without a tax leaves the expense's tax as it is.
    const rateID = draft.customUnitRateID;
    const rateTaxCode =
        isDistance && isTaxEnabled && rateID && draft.taxCode === undefined
            ? getDistanceRateTaxUpdates(
                  policy,
                  transaction,
                  rateID,
                  rules,
                  getCurrencyDecimals,
                  DistanceRequestUtils.getDistanceUnit(transaction, DistanceRequestUtils.getRateByCustomUnitRateID({customUnitRateID: rateID, policy})),
                  draft.category,
              ).taxCode
            : undefined;
    const shownTaxCode = draft.taxCode ?? (rateTaxCode || undefined);
    let selectedTaxRateName = getTaxRateTitle(translate, policy, transaction, false);
    const expenseTaxValue = transaction?.taxValue;
    let taxRateName = hasTaxRateValueChanged(policy, transaction) ? (expenseTaxValue ?? '') : (transaction?.taxName ?? getTaxName(translate, policy, transaction) ?? expenseTaxValue ?? '');
    if (shownTaxCode !== undefined) {
        selectedTaxRateName = shownTaxCode ? (transformedTaxRates(translate, policy, transaction)[shownTaxCode]?.modifiedName ?? '') : '';
        taxRateName = selectedTaxRateName;
    }
    // A split's tax stays in step with the other parts of the split, so like a distance expense's it can only be deleted.
    const canOnlyDeleteTax = shouldShowTaxRemovalAlert({transaction, violations: fix.violations, isTaxEnabled, isDistance, isPerDiem, isTime}) || (!isDistance && !data.canPickTax);
    // Clearing a deleted rate fixes its out-of-policy violation, but not a missing tax.
    const isClearedOutOfPolicyTax = draft.taxCode === '' && fix.violations.every((violation) => violation.name === CONST.VIOLATIONS.TAX_OUT_OF_POLICY);
    const isFixed = isClearedOutOfPolicyTax || isFixResolvedByValue(fix, shownTaxCode, {policyTaxRates: policy?.taxRates?.taxes});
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
