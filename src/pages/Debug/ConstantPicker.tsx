import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import type {ListItem} from '@components/SelectionList/types';

import useLocalize from '@hooks/useLocalize';

import {hasOwnKey} from '@libs/ObjectUtils';
import tokenizedSearch from '@libs/tokenizedSearch';

import isObject from 'lodash/isObject';
import React, {useState} from 'react';

import {DETAILS_CONSTANT_FIELDS} from './const';

type ConstantPickerProps = {
    formType: string;
    /** The form to object the constant list of options */

    /** Constant name to get list of options */
    fieldName: string;

    /** Current selected constant */
    fieldValue?: string;

    /** Callback to submit the selected constant */
    onSubmit: (item: ListItem) => void;
};

function ConstantPicker({formType, fieldName, fieldValue, onSubmit}: ConstantPickerProps) {
    const {translate} = useLocalize();
    const [searchValue, setSearchValue] = useState('');
    const formFields = hasOwnKey(DETAILS_CONSTANT_FIELDS, formType) ? DETAILS_CONSTANT_FIELDS[formType] : [];
    const sections: ListItem[] = Object.entries(formFields.find((field) => field.fieldName === fieldName)?.options ?? {})
        .reduce((acc: Array<[string, string]>, [key, value]) => {
            // Option has multiple constants, so we need to flatten these into separate options
            if (isObject(value)) {
                acc.push(...Object.entries(value));
                return acc;
            }
            acc.push([key, String(value)]);
            return acc;
        }, [])
        .map(
            ([key, value]) =>
                ({
                    text: value,
                    keyForList: key,
                    isSelected: value === fieldValue,
                    searchText: value,
                }) satisfies ListItem,
        )
        .filter(({searchText}) => {
            return tokenizedSearch([{searchText}], searchValue, (item) => [item.searchText]).length > 0;
        });
    const selectedOptionKey = sections.find((option) => option.searchText === fieldValue)?.keyForList;

    const textInputOptions = {
        value: searchValue,
        label: translate('common.search'),
        onChangeText: setSearchValue,
    };

    return (
        <SelectionList
            data={sections}
            textInputOptions={textInputOptions}
            onSelectRow={onSubmit}
            ListItem={SingleSelectListItem}
            initiallyFocusedItemKey={selectedOptionKey}
        />
    );
}

ConstantPicker.default = 'ConstantPicker';

export default ConstantPicker;
