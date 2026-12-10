/**
 * The tax rate field in the Tax section of Add rate. Its list opens anchored to the row, the same way the euro country field does.
 */
import AnchoredSelectionListPopover from '@components/AnchoredSelectionListPopover';
import DropdownField from '@components/DropdownField';
import type {ValuePickerItem} from '@components/ValuePicker/types';
import ValueSelectionList from '@components/ValuePicker/ValueSelectionList';

import ComposerFocusManager from '@libs/ComposerFocusManager';

import CONST from '@src/CONST';

import noop from 'lodash/noop';
import React from 'react';
import {Keyboard} from 'react-native';

type DistanceRateTaxRateDropdownProps = {
    label: string;

    /** Undefined until the admin picks one when the workspace has no 20% rate */
    selectedTaxRateCode: string | undefined;

    taxRates: ValuePickerItem[];

    onSelectTaxRate: (taxRateCode: string) => void;

    errorText?: string;
};

function DistanceRateTaxRateDropdown({label, selectedTaxRateCode, taxRates, onSelectTaxRate, errorText}: DistanceRateTaxRateDropdownProps) {
    const selectedItem = taxRates.find((taxRate) => taxRate.value === selectedTaxRateCode);

    return (
        <DropdownField
            name={label}
            value={selectedItem?.label}
            errorText={errorText}
            shouldOpenInDropdown
            // The list always opens in place, so there is no full-page selector to fall back to
            onPress={noop}
            // Same as the date pickers on this form. Otherwise closing the list brings back the keyboard of the field typed in before, covering it.
            onOpen={() => {
                ComposerFocusManager.blurActiveInput();
                Keyboard.dismiss();
            }}
            renderDropdown={({onClose, ...popoverProps}) => (
                <AnchoredSelectionListPopover
                    {...popoverProps}
                    onClose={onClose}
                    shouldFitContentHeight
                    optionCount={taxRates.length}
                    isSearchable={taxRates.length >= CONST.STANDARD_LIST_ITEM_LIMIT}
                    title={label}
                    backButtonSentryLabel={CONST.SENTRY_LABEL.CREATE_DISTANCE_RATE.TAX_RATE_BACK_BUTTON}
                >
                    <ValueSelectionList
                        items={taxRates}
                        selectedItem={selectedItem}
                        isVisible={popoverProps.isVisible}
                        // The container already pads for the bottom safe area
                        addBottomSafeAreaPadding={false}
                        onItemSelected={(item) => {
                            onSelectTaxRate(item.value ?? '');
                            // The search input's keyboard would otherwise stay up until the list finishes closing
                            Keyboard.dismiss();
                            onClose();
                        }}
                    />
                </AnchoredSelectionListPopover>
            )}
            sentryLabel={CONST.SENTRY_LABEL.CREATE_DISTANCE_RATE.TAX_RATE_FIELD}
        />
    );
}

export default DistanceRateTaxRateDropdown;
