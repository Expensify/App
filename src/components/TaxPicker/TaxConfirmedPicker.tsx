import ConfirmedSelectionListWithSections from '@components/ConfirmedSelectionListWithSections';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';

import React from 'react';

import type {TaxPickerProps} from './useTaxPickerOptions';

import useTaxPickerOptions from './useTaxPickerOptions';

/** Tax picker where a row tap only marks the tax and Save submits it. */
function TaxConfirmedPicker(props: TaxPickerProps) {
    const {sections, shouldShowTextInput, textInputOptions, handleSelectRow, hasTaxValueChanged, getAllOptions} = useTaxPickerOptions(props);

    // The generated list keys depend on the row's position in the search results, so rows are keyed by tax code to keep the marked tax across searches.
    const allOptions = getAllOptions().map((row) => ({...row, keyForList: row.code ?? ''}));

    return (
        <ConfirmedSelectionListWithSections
            sections={sections.map((section) => ({...section, data: section.data.map((row) => ({...row, keyForList: row.code ?? ''}))}))}
            allData={allOptions}
            onSave={handleSelectRow}
            isSelectionChanged={hasTaxValueChanged ? () => true : undefined}
            shouldShowTextInput={shouldShowTextInput}
            textInputOptions={textInputOptions}
            ListItem={SingleSelectListItem}
            initiallyFocusedItemKey={allOptions.find((row) => row.isSelected)?.keyForList}
            addBottomSafeAreaPadding={props.addBottomSafeAreaPadding}
        />
    );
}

export default TaxConfirmedPicker;
