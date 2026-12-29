import type {SingleSelectItem} from '@components/Search/FilterComponents/SingleSelect';
import type {FilterUpdate} from '@components/Search/hooks/useFilterPopupSubmission';

import {useCurrencyListActions, useCurrencyListState} from '@hooks/useCurrencyList';

import {getCurrencyOptions} from '@libs/SearchUIUtils';

import type {SentryLabel} from '@src/types/utils/SentryLabel';

import React from 'react';

import SingleSelectPopup from './SingleSelectPopup';

type CurrencyPopupProps = {
    /** The label to show when in an overlay on mobile */
    label?: string;

    onBackButtonPress?: () => void;
    closeOverlay: () => void;

    /** Function to call when a currency is selected */
    onChange: FilterUpdate<SingleSelectItem<string> | undefined>;
    isActive?: boolean;

    /** The currently selected currency code */
    value?: string;

    /** The currency code to select when reset is clicked */
    defaultValue?: string;

    /** Search input placeholder */
    searchPlaceholder?: string;

    /** Whether the currency list should be visible */
    shouldShowList?: boolean;

    /** Whether the popover keeps a fixed height instead of growing with its content */
    shouldUseFixedPopoverHeight?: boolean;

    allowDeselect?: boolean;
    shouldShowResetButton?: boolean;
    applySentryLabel: SentryLabel;
    resetSentryLabel: SentryLabel;
};

/**
 * Searchable single-select currency picker popup, used by the Search footer's total-spend currency selector
 * and the Display filter's group-currency picker.
 */
function CurrencyPopup({
    label,
    onBackButtonPress,
    onChange,
    closeOverlay,
    value,
    defaultValue,
    searchPlaceholder,
    shouldShowList,
    shouldUseFixedPopoverHeight,
    allowDeselect,
    shouldShowResetButton,
    applySentryLabel,
    resetSentryLabel,
    isActive,
}: CurrencyPopupProps) {
    const {currencyList} = useCurrencyListState();
    const {getCurrencySymbol} = useCurrencyListActions();

    const currencyOptions = getCurrencyOptions(currencyList, getCurrencySymbol);
    const currencyValue = currencyOptions.find((option) => option.value === value);

    return (
        <SingleSelectPopup
            isActive={isActive}
            items={currencyOptions}
            value={currencyValue}
            label={label}
            onBackButtonPress={onBackButtonPress}
            closeOverlay={closeOverlay}
            onChange={onChange}
            isSearchable
            searchPlaceholder={searchPlaceholder}
            defaultValue={defaultValue}
            shouldShowList={shouldShowList}
            shouldUseFixedPopoverHeight={shouldUseFixedPopoverHeight}
            allowDeselect={allowDeselect}
            shouldShowResetButton={shouldShowResetButton}
            applySentryLabel={applySentryLabel}
            resetSentryLabel={resetSentryLabel}
        />
    );
}

export default CurrencyPopup;
