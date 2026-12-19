/** Shares search and results between standalone and popover tag pickers. */
import SelectionListWithSections from '@components/SelectionList/SelectionListWithSections';

import React, {useState} from 'react';

import type {TagPickerProps} from '.';
import type {TagPickerModel, TagPickerSections} from './TagPickerResults';

import TagPickerResults from './TagPickerResults';
import TagPickerSearchField from './TagPickerSearchField';

type TagPickerSearchProps = Pick<TagPickerProps, 'onSubmit' | 'shouldAutoFocusSearchInput'> & {
    model: TagPickerModel;
    shouldAddBottomSafeAreaPadding?: boolean;
    unfilteredSections?: TagPickerSections;
    setRowCountFrozen?: (shouldFreeze: boolean) => void;
};

function TagPickerSearch({model, shouldAutoFocusSearchInput = false, onSubmit, shouldAddBottomSafeAreaPadding = false, unfilteredSections, setRowCountFrozen}: TagPickerSearchProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const updateResultsQuery = (query: string) => {
        setSearchQuery(query);
        setRowCountFrozen?.(!!query);
    };

    return (
        <SelectionListWithSections.Root>
            <TagPickerSearchField
                shouldShowSearchInput={model.shouldShowSearchInput}
                isLoading={model.isLoading}
                shouldAutoFocusSearchInput={shouldAutoFocusSearchInput}
                onQueryChange={updateResultsQuery}
            />
            <TagPickerResults
                model={model}
                searchQuery={searchQuery}
                onSelectTag={onSubmit}
                unfilteredSections={unfilteredSections}
                shouldAddBottomSafeAreaPadding={shouldAddBottomSafeAreaPadding}
            />
        </SelectionListWithSections.Root>
    );
}

export default TagPickerSearch;
export type {TagPickerSearchProps};
