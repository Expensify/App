import SelectionListWithSections from '@components/SelectionList/SelectionListWithSections';

import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import useDebouncedState from '@hooks/useDebouncedState';

import React from 'react';

import type {CategoryPickerProps} from '.';

import {useCategoryPickerListProps, useCategoryPickerOptions} from '.';

/** Category picker where a row tap only marks the category and Save submits it. */
function CategoryConfirmedPicker({
    policyID,
    selectedCategory,
    ownerAccountID,
    submitterAccountID,
    shouldShowNoneOption,
    shouldAlwaysShowGLCode,
    searchInputThreshold,
    onSubmit,
    ...pickerProps
}: CategoryPickerProps) {
    const options = useCategoryPickerOptions({policyID, selectedCategory, ownerAccountID, submitterAccountID, shouldShowNoneOption, shouldAlwaysShowGLCode, searchInputThreshold});
    const [searchValue, debouncedSearchValue, setSearchValue] = useDebouncedState('');
    const sections = options.getSections(debouncedSearchValue);

    // A parent of a nested category can be listed twice: as a disabled heading for its children and as the category itself.
    // Only the rows that can be picked take part in the draft, so the heading never stands in for the real category.
    const isSelectable = (row: {isDisabled?: boolean | null}) => !row.isDisabled;
    const draft = useAccountingSelectionDraft(
        sections.flatMap((section) => section.data).filter(isSelectable),
        onSubmit,
        options
            .getSections('')
            .flatMap((section) => section.data)
            .filter(isSelectable),
    );
    const selectedKeys = new Set(draft.data.filter((row) => row.isSelected).map((row) => row.keyForList));

    const listProps = useCategoryPickerListProps({
        ...pickerProps,
        onSubmit: draft.selectRow,
        policyID,
        selectedCategory,
        ownerAccountID,
        options,
        sections,
        searchValue,
        debouncedSearchValue,
        setSearchValue,
    });

    return (
        <SelectionListWithSections
            {...listProps}
            sections={listProps.sections.map((section) => ({
                ...section,
                data: section.data.map((row) => ({...row, isSelected: isSelectable(row) && selectedKeys.has(row.keyForList)})),
            }))}
            confirmButtonOptions={draft.confirmButtonOptions}
        />
    );
}

export default CategoryConfirmedPicker;
