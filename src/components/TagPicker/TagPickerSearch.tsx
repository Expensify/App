/** Shares search and results between standalone and popover tag pickers. */
import SelectionListWithSections from '@components/SelectionList/SelectionListWithSections';
import DeferredSelectionListSearchInput from '@components/SelectionList/SelectionListWithSections/DeferredSelectionListSearchInput';

import React, {useState} from 'react';

import type {TagPickerProps} from '.';
import type {TagPickerSections} from './TagPickerResults';

import {useTagPickerModel} from './TagPickerModelContext';
import TagPickerResults from './TagPickerResults';

type TagPickerSearchProps = Pick<TagPickerProps, 'onSubmit' | 'shouldAutoFocusSearchInput'> & {
    shouldAddBottomSafeAreaPadding?: boolean;
    unfilteredSections?: TagPickerSections;
    setRowCountFrozen?: (shouldFreeze: boolean) => void;
};

function TagPickerSearch({shouldAutoFocusSearchInput = false, onSubmit, shouldAddBottomSafeAreaPadding = false, unfilteredSections, setRowCountFrozen}: TagPickerSearchProps) {
    const {shouldShowSearchInput, isLoading} = useTagPickerModel();
    const [searchQuery, setSearchQuery] = useState('');
    const updateResultsQuery = (query: string) => {
        setSearchQuery(query);
        setRowCountFrozen?.(!!query);
    };

    return (
        <SelectionListWithSections.Root>
            <DeferredSelectionListSearchInput
                shouldShowSearchInput={shouldShowSearchInput}
                isLoading={isLoading}
                shouldAutoFocusSearchInput={shouldAutoFocusSearchInput}
                onQueryChange={updateResultsQuery}
            />
            <TagPickerResults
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
