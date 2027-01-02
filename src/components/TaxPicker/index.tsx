import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import SelectionListWithSections from '@components/SelectionList/SelectionListWithSections';

import React from 'react';

import type {TaxPickerProps} from './useTaxPickerOptions';

import useTaxPickerOptions from './useTaxPickerOptions';

/** Tax picker that submits the tax as soon as a row is tapped. */
function TaxPicker(props: TaxPickerProps) {
    const {sections, shouldShowTextInput, textInputOptions, selectedOptionKey, handleSelectRow} = useTaxPickerOptions(props);

    return (
        <SelectionListWithSections
            sections={sections}
            shouldShowTextInput={shouldShowTextInput}
            textInputOptions={textInputOptions}
            onSelectRow={handleSelectRow}
            ListItem={SingleSelectListItem}
            initiallyFocusedItemKey={selectedOptionKey}
            addBottomSafeAreaPadding={props.addBottomSafeAreaPadding}
        />
    );
}

export default TaxPicker;
export type {TaxPickerProps};
