import ListFilterContent from '@components/Search/FilterComponents/ListFilterContent';
import type {ListFilterContentProps} from '@components/Search/FilterComponents/ListFilterContent';
import useFilterDraftState from '@components/Search/hooks/useFilterDraftState';
import {completeFilterUpdate} from '@components/Search/hooks/useFilterPopupSubmission';
import type {FilterUpdate} from '@components/Search/hooks/useFilterPopupSubmission';

import {getFilterFormValues} from '@libs/SearchQueryUtils';
import {FILTER_VIEW_MAP, getFilterNegatableValue} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type {SearchAdvancedFiltersForm} from '@src/types/form/SearchAdvancedFiltersForm';

import React from 'react';

import type {PopoverComponentProps} from './FilterPopupButton';

import BasePopup from './BasePopup';

type ListPopupProps = Pick<ListFilterContentProps, 'baseFilterKey'> & {
    isDefault: boolean;
    values: Partial<SearchAdvancedFiltersForm> | undefined;
    label: string;
    closeOverlay: PopoverComponentProps['closeOverlay'];
    updateFilterForm: FilterUpdate<Partial<SearchAdvancedFiltersForm>>;
};

function ListPopup({baseFilterKey, isDefault, values, label, updateFilterForm, closeOverlay}: ListPopupProps) {
    const {isNegated: initialIsNegated, value: initialValue} = getFilterNegatableValue(baseFilterKey, values);
    const [value, setValue] = useFilterDraftState(initialValue);
    const [isNegated, setIsNegated] = useFilterDraftState(initialIsNegated);

    const applyChanges = () => {
        completeFilterUpdate(updateFilterForm(getFilterFormValues(baseFilterKey, value, isNegated)), closeOverlay);
    };

    return (
        <BasePopup
            label={label}
            onApply={applyChanges}
            shouldShowActionButtons={!isDefault || !!value?.length}
            applySentryLabel={FILTER_VIEW_MAP[baseFilterKey].applySentryLabel}
        >
            <ListFilterContent
                baseFilterKey={baseFilterKey}
                value={value}
                isNegated={isNegated}
                type={values?.type}
                violationNames={values?.violationName}
                policyID={getFilterNegatableValue(CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID, values)}
                onChange={setValue}
                onNegationChange={setIsNegated}
            />
        </BasePopup>
    );
}

export default ListPopup;
