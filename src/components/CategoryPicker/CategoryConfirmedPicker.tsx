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
    // The heading stays out of the draft so it never stands in for the real category. A saved category that was disabled later
    // is listed once, so it stays in and keeps its tick until another category is picked.
    const allRows = options.getSections('').flatMap((section) => section.data);
    const selectableKeys = new Set(allRows.filter((row) => !row.isDisabled).map((row) => row.keyForList));
    const isHeadingOfListedCategory = (row: {isDisabled?: boolean | null; keyForList?: string}) => !!row.isDisabled && selectableKeys.has(row.keyForList ?? '');
    const draft = useAccountingSelectionDraft(
        sections.flatMap((section) => section.data).filter((row) => !isHeadingOfListedCategory(row)),
        onSubmit,
        allRows.filter((row) => !isHeadingOfListedCategory(row)),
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
                data: section.data.map((row) => ({...row, isSelected: !isHeadingOfListedCategory(row) && selectedKeys.has(row.keyForList)})),
            }))}
            confirmButtonOptions={draft.confirmButtonOptions}
        />
    );
}

export default CategoryConfirmedPicker;
