import ConfirmedSelectionListWithSections from '@components/ConfirmedSelectionListWithSections';

import React from 'react';

import type {CurrencyConfirmedSelectionListProps} from './types';

import useCurrencySelectionListOptions from './useCurrencySelectionListOptions';

/** Currency picker where a row tap only marks the currency and Save reports it. */
function CurrencyConfirmedSelectionList({onSave, isSelectionChanged, ...optionsProps}: CurrencyConfirmedSelectionListProps) {
    const {allOptions, listProps} = useCurrencySelectionListOptions(optionsProps);

    return (
        <ConfirmedSelectionListWithSections
            {...listProps}
            allData={allOptions}
            onSave={onSave}
            isSelectionChanged={isSelectionChanged}
        />
    );
}

export default CurrencyConfirmedSelectionList;
