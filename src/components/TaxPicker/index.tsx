import ConfirmedSelectionListWithSections from '@components/ConfirmedSelectionListWithSections';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import SelectionListWithSections from '@components/SelectionList/SelectionListWithSections';
import isTextInputRef from '@components/TextInput/BaseTextInput/isTextInputRef';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import canFocusInputOnScreenFocus from '@libs/canFocusInputOnScreenFocus';
import {shouldUseTransactionDraft} from '@libs/IOUUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getHeaderMessageForNonUserList} from '@libs/OptionsListUtils';
import {resolveCurrentTaxCode} from '@libs/PolicyUtils';
import {getTaxRatesSection} from '@libs/TaxOptionsListUtils';
import type {TaxRatesOption} from '@libs/TaxOptionsListUtils';
import {getDefaultTaxCode, getEnabledTaxRateCount, transformedTaxRates} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import type {IOUAction} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {ValueOf} from 'type-fest';

import React, {useState} from 'react';

type TaxPickerProps = {
    /** The selected tax rate of an expense */
    selectedTaxRate?: string;

    policyID?: string;
    transactionID?: string;
    onSubmit: (tax: TaxRatesOption, shouldClearTax?: boolean) => void;
    action?: IOUAction;
    iouType?: ValueOf<typeof CONST.IOU.TYPE>;
    onDismiss: () => void;

    /**
     * If enabled, the content will have a bottom padding equal to account for the safe bottom area inset.
     */
    addBottomSafeAreaPadding?: boolean;

    /**
     * If enabled, allows deselecting the currently selected tax rate by tapping it again.
     * When disabled (default), tapping the selected tax rate will dismiss the picker without calling onSubmit.
     */
    allowDeselect?: boolean;

    /** Whether the search input should auto-focus when the picker mounts. Only opted into by the anchored pop-over. */
    shouldAutoFocusSearchInput?: boolean;
    shouldRequireConfirmation?: boolean;
};

function TaxPicker({
    selectedTaxRate = '',
    policyID,
    transactionID,
    onSubmit,
    action,
    iouType,
    onDismiss = Navigation.goBack,
    addBottomSafeAreaPadding,
    allowDeselect = false,
    shouldAutoFocusSearchInput = false,
    shouldRequireConfirmation = false,
}: TaxPickerProps) {
    const {translate, localeCompare} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput();
    const [searchValue, setSearchValue] = useState('');
    const [splitDraftTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`);

    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const transactionCollection = shouldUseTransactionDraft(action) ? ONYXKEYS.COLLECTION.TRANSACTION_DRAFT : ONYXKEYS.COLLECTION.TRANSACTION;
    const [transaction] = useOnyx(`${transactionCollection}${transactionID}`);

    const isEditing = action === CONST.IOU.ACTION.EDIT;
    const isEditingSplitBill = isEditing && iouType === CONST.IOU.TYPE.SPLIT;
    const currentTransaction = isEditingSplitBill && !isEmptyObject(splitDraftTransaction) ? splitDraftTransaction : transaction;

    const taxRates = policy?.taxRates;
    const taxRatesCount = getEnabledTaxRateCount(taxRates?.taxes ?? {});
    const isTaxRatesCountBelowThreshold = taxRatesCount < CONST.STANDARD_LIST_ITEM_LIMIT;

    const shouldShowTextInput = !isTaxRatesCountBelowThreshold;

    const {taxCode, taxValue} = currentTransaction ?? {};
    const defaultTaxCode = getDefaultTaxCode(policy, currentTransaction) ?? '';
    const fallbackTaxCode = transactionID ? defaultTaxCode : '';
    const effectiveTaxCode = resolveCurrentTaxCode(policy, taxCode && taxCode.length > 0 ? taxCode : fallbackTaxCode);
    const effectiveSelectedTaxRate = selectedTaxRate || (effectiveTaxCode ? (transformedTaxRates(translate, policy, currentTransaction)[effectiveTaxCode]?.modifiedName ?? '') : '');
    const hasTaxBeenDeleted = !!taxCode && taxValue !== undefined && !taxRates?.taxes?.[effectiveTaxCode];
    const hasTaxValueChanged = !!taxCode && taxValue !== undefined && taxRates?.taxes?.[effectiveTaxCode]?.value !== taxValue;

    const deletedTaxOption = !hasTaxBeenDeleted
        ? null
        : {
              code: undefined,
              text: taxValue ?? '',
              keyForList: taxCode ?? '',
              searchText: taxValue ?? '',
              tooltipText: taxValue ?? '',
              isDisabled: true,
              isSelected: true,
          };

    const selectedOptions = effectiveSelectedTaxRate
        ? [
              {
                  modifiedName: effectiveSelectedTaxRate,
                  isDisabled: false,
                  accountID: null,
              },
          ]
        : [];

    const sections = getTaxRatesSection({
        policy,
        searchValue,
        localeCompare,
        translate,
        selectedOptions,
        transaction: currentTransaction,
    });

    const flattenedOptions = sections.flatMap((section) => section.data);
    const selectedOptionKey =
        flattenedOptions.find((taxRate) => taxRate.code === effectiveTaxCode)?.keyForList ?? flattenedOptions.find((taxRate) => taxRate.searchText === effectiveSelectedTaxRate)?.keyForList;

    const handleSelectRow = (newSelectedOption: TaxRatesOption) => {
        if (hasTaxValueChanged) {
            onSubmit(newSelectedOption, !newSelectedOption.code);
            return;
        }

        const isSameTaxCode = effectiveTaxCode === newSelectedOption.code;
        const currentTaxRateValue = taxCode ? taxRates?.taxes?.[effectiveTaxCode]?.value : undefined;
        const hasMatchingTaxValue = taxValue === undefined || currentTaxRateValue === taxValue;

        // If deselection is not allowed and the same option is selected, just dismiss
        if (!allowDeselect && isSameTaxCode && hasMatchingTaxValue) {
            onDismiss();
            return;
        }

        onSubmit(newSelectedOption, hasTaxBeenDeleted);
    };

    const textInputOptions = {
        label: translate('common.search'),
        value: searchValue,
        onChangeText: setSearchValue,
        headerMessage: getHeaderMessageForNonUserList(translate, (sections.at(0)?.data?.length ?? 0) > 0, searchValue),
        // Auto-focus is opt-in (anchored pop-over only) and skipped on touch surfaces to avoid popping the keyboard.
        disableAutoFocus: !(shouldAutoFocusSearchInput && canFocusInputOnScreenFocus()),
        ref: (ref: BaseTextInputRef | null) => inputCallbackRef(isTextInputRef(ref) ? ref : null),
    };

    const updatedSections = deletedTaxOption
        ? sections.map((section) => ({
              ...section,
              data: [...section.data.filter((item) => item.code !== deletedTaxOption.code), deletedTaxOption],
          }))
        : sections;

    if (shouldRequireConfirmation) {
        const allOptions = getTaxRatesSection({policy, searchValue: '', localeCompare, translate, selectedOptions, transaction: currentTransaction})
            .flatMap((section) => section.data)
            .map((row) => ({...row, keyForList: row.code ?? ''}));
        return (
            <ConfirmedSelectionListWithSections
                sections={updatedSections.map((section) => ({...section, data: section.data.map((row) => ({...row, keyForList: row.code ?? ''}))}))}
                allData={allOptions}
                onSave={handleSelectRow}
                isSelectionChanged={hasTaxValueChanged ? () => true : undefined}
                shouldShowTextInput={shouldShowTextInput}
                textInputOptions={textInputOptions}
                ListItem={SingleSelectListItem}
                initiallyFocusedItemKey={allOptions.find((row) => row.isSelected)?.keyForList}
                addBottomSafeAreaPadding={addBottomSafeAreaPadding}
            />
        );
    }

    return (
        <SelectionListWithSections
            sections={updatedSections}
            shouldShowTextInput={shouldShowTextInput}
            textInputOptions={textInputOptions}
            onSelectRow={handleSelectRow}
            ListItem={SingleSelectListItem}
            initiallyFocusedItemKey={selectedOptionKey}
            addBottomSafeAreaPadding={addBottomSafeAreaPadding}
        />
    );
}

export default TaxPicker;
export type {TaxPickerProps};
