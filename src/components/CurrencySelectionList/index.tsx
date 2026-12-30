import SelectionListWithSections from '@components/SelectionList/SelectionListWithSections';

import React from 'react';

import type {CurrencySelectionListProps} from './types';

import useCurrencySelectionListOptions from './useCurrencySelectionListOptions';

/** Currency picker that reports the currency as soon as a row is tapped. */
function CurrencySelectionList({onSelect, ...optionsProps}: CurrencySelectionListProps) {
    const {listProps} = useCurrencySelectionListOptions(optionsProps);

    return (
        <SelectionListWithSections
            {...listProps}
            onSelectRow={(item) => {
                onSelect(item);
            }}
            shouldSingleExecuteRowSelect
        />
    );
}

export default CurrencySelectionList;
