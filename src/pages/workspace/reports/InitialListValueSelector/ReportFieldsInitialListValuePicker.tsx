import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import type {ConfirmButtonOptions, ListItem} from '@components/SelectionList/types';

import useInitialSelection from '@hooks/useInitialSelection';
import useLocalize from '@hooks/useLocalize';

import moveInitialSelectionToTop from '@libs/SelectionListOrderUtils';

import React from 'react';

type ReportFieldsInitialListValuePickerProps = {
    /** Options to select from if field is of type list */
    listValues: string[];

    disabledOptions: boolean[];
    value: string;
    onValueChange: (value: string) => void;
    confirmButtonOptions?: ConfirmButtonOptions<ListItem>;
};

function ReportFieldsInitialListValuePicker({listValues, disabledOptions, value, onValueChange, confirmButtonOptions}: ReportFieldsInitialListValuePickerProps) {
    const {localeCompare} = useLocalize();
    // Freeze the value that was selected when this picker opened so the pre-selected option stays pinned to the top for the whole open/focus cycle, even as the live selection changes.
    const initialValue = useInitialSelection(value, {resetOnFocus: true});
    const listValueOptions = Object.values(listValues ?? {})
        .filter((listValue, index) => !disabledOptions?.at(index))
        .sort(localeCompare)
        .map((listValue) => ({
            keyForList: listValue,
            value: listValue,
            isSelected: value === listValue,
            text: listValue,
        }));
    const orderedListValueOptions = moveInitialSelectionToTop(listValueOptions, initialValue ? [initialValue] : []);

    return (
        <SelectionList
            data={orderedListValueOptions}
            ListItem={SingleSelectListItem}
            onSelectRow={(item) => onValueChange(item.value)}
            initiallyFocusedItemKey={initialValue}
            shouldSingleExecuteRowSelect={!confirmButtonOptions}
            confirmButtonOptions={confirmButtonOptions}
            shouldScrollToFocusedIndexOnMount={false}
            shouldUpdateFocusedIndex
            addBottomSafeAreaPadding
        />
    );
}

export default ReportFieldsInitialListValuePicker;
