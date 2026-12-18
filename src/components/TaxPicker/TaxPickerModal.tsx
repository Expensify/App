import AnchoredSelectionListPopover from '@components/AnchoredSelectionListPopover';
import type {AnchoredSelectionListPopoverProps} from '@components/AnchoredSelectionListPopover';

import useLocalize from '@hooks/useLocalize';
import useOnyxState from '@hooks/useOnyxState';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {shouldUseTransactionDraft} from '@libs/IOUUtils';
import {formatTaxRateName, resolveCurrentTaxCode} from '@libs/PolicyUtils';
import type {TaxRatesOption} from '@libs/TaxOptionsListUtils';

import CONST from '@src/CONST';
import type {IOUAction, IOUType} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import React from 'react';

import TaxPicker from '.';

/** The names of the rates the list offers, as the list names them */
function getEnabledRateNames(policy: Policy | undefined): string[] {
    return Object.values(policy?.taxRates?.taxes ?? {})
        .filter((taxRate) => !taxRate.isDisabled)
        .map((taxRate) => formatTaxRateName(taxRate.name, taxRate.value));
}

/**
 * Whether the row's rate is one of the enabled rates. The row names the rate as the list does, which marks the default
 * rate with a suffix after the dot separator.
 */
function isEnabledRateName(selectedTaxRate: string, enabledRateNames: string[]): boolean {
    return enabledRateNames.some((name) => selectedTaxRate === name || selectedTaxRate.startsWith(`${name} ${CONST.DOT_SEPARATOR}`));
}

type TaxPickerModalProps = {
    /** The policy whose tax rates should be shown */
    policyID: string | undefined;

    /** The expense the rate is picked for, which the list reads the current rate and default off */
    transactionID?: string;

    /** The expense's current tax rate, as its row shows it, so the list can mark it */
    selectedTaxRate?: string;

    /** What is being done to the expense, which decides whether the list reads its draft or the saved expense */
    action?: IOUAction;

    /** Type of the expense, which together with `action` decides whether a split being edited is read */
    iouType?: IOUType;

    /** Called when the user confirms a tax rate. `shouldClearTax` asks to clear the tax instead, for a rate the workspace no longer has */
    onSelected?: (tax: TaxRatesOption, shouldClearTax?: boolean) => void | Promise<void>;

    /** Whether tapping the rate already picked hands it to `onSelected` again, for a caller that clears it that way, rather than only closing the list */
    allowDeselect?: boolean;
} & Omit<AnchoredSelectionListPopoverProps, 'optionCount' | 'isSearchable' | 'title' | 'backButtonSentryLabel' | 'headerActions' | 'children'>;

/**
 * The tax rate list in a container anchored to a row: a pop-over on a wide layout, a bottom sheet on a narrow one.
 * Picking a rate hands it to `onSelected` and closes the container, as the category and tag lists do.
 */
function TaxPickerModal({policyID, transactionID, selectedTaxRate, action, iouType, onSelected, allowDeselect = false, onClose, ...popoverProps}: TaxPickerModalProps) {
    const {translate} = useLocalize();

    // Read from the same expense as the list: the draft one while it is being created.
    const transactionCollection = shouldUseTransactionDraft(action) ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION;
    const transactionKey = `${transactionCollection}${getNonEmptyStringOnyxID(transactionID)}` as const;
    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
    // All the pop-over needs from the policy and the expense to size and title itself.
    const taxRatesSummary = useOnyxState((state) => {
        const policy = state[policyKey];
        const transaction = state[transactionKey];
        const expenseTaxCode = transaction?.taxCode;
        return {
            name: policy?.taxRates?.name,
            enabledRateNames: getEnabledRateNames(policy),
            hasDeletedExpenseRate: !!expenseTaxCode && transaction?.taxValue !== undefined && !policy?.taxRates?.taxes?.[resolveCurrentTaxCode(policy, expenseTaxCode)],
        };
    });
    const enabledRateNames = taxRatesSummary?.enabledRateNames ?? [];
    const hasDeletedExpenseRate = !!taxRatesSummary?.hasDeletedExpenseRate;
    const enabledTaxRatesCount = enabledRateNames.length;
    // The list shows one row per enabled rate, plus a row for the expense's rate when the workspace has since disabled
    // or deleted it.
    const hasExtraRow = (!!selectedTaxRate && !isEnabledRateName(selectedTaxRate, enabledRateNames)) || hasDeletedExpenseRate;
    const rowCount = hasExtraRow ? enabledTaxRatesCount + 1 : enabledTaxRatesCount;

    const handleTaxRateSelected = (tax: TaxRatesOption, shouldClearTax?: boolean) => {
        onSelected?.(tax, shouldClearTax);
        onClose();
    };

    return (
        <AnchoredSelectionListPopover
            {...popoverProps}
            onClose={onClose}
            optionCount={rowCount}
            // The list shows its search input from the standard limit, and sizes itself the same way.
            isSearchable={enabledTaxRatesCount >= CONST.STANDARD_LIST_ITEM_LIMIT}
            title={taxRatesSummary?.name ?? translate('iou.taxRate')}
            backButtonSentryLabel={CONST.SENTRY_LABEL.TAX_PICKER_MODAL.BACK_BUTTON}
        >
            <TaxPicker
                policyID={policyID}
                transactionID={transactionID}
                selectedTaxRate={selectedTaxRate}
                action={action}
                iouType={iouType}
                onSubmit={handleTaxRateSelected}
                // Unless the caller asks otherwise, tapping the rate the expense already has leaves it alone, as the full-page selector does, and only closes the list.
                onDismiss={onClose}
                allowDeselect={allowDeselect}
                shouldAutoFocusSearchInput
            />
        </AnchoredSelectionListPopover>
    );
}

export default TaxPickerModal;
export type {TaxPickerModalProps};
