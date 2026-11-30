import FormHelpMessage from '@components/FormHelpMessage';
import FSClassView from '@components/FSClassView';
import type {Choice} from '@components/RadioButtons';
import SelectionList from '@components/SelectionList';
import MultiSelectListItem from '@components/SelectionList/ListItem/MultiSelectListItem';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import type {ListItem} from '@components/SelectionList/ListItem/types';

import useDebouncedState from '@hooks/useDebouncedState';
import useInitialValue from '@hooks/useInitialValue';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ForwardedFSClassProps} from '@libs/Fullstory/types';
import searchOptions from '@libs/searchOptions';
import moveInitialSelectionToTop from '@libs/SelectionListOrderUtils';
import StringUtils from '@libs/StringUtils';
import toggleArrayItem from '@libs/toggleArrayItem';

import type {ComponentRef, Ref} from 'react';

import React from 'react';
import {View} from 'react-native';

type InlineSelectionListAdapterBaseProps = ForwardedFSClassProps & {
    /** Options, one row each */
    items: Choice[];

    /** Validation error shown under the list */
    errorText?: string;

    /** Shows a search box above the list, for long option sets such as countries */
    isSearchable?: boolean;

    /** Label of the search box */
    searchInputLabel?: string;

    /** Lets FormProvider scroll to the field when the user asks to fix the errors */
    ref?: Ref<ComponentRef<typeof View>>;
};

type InlineSelectionListAdapterSingleProps = {
    /** One option can be picked */
    canSelectMultiple?: false;

    /** Key of the picked option */
    value?: string;

    /** Called with the key of the picked option */
    onInputChange?: (value: string) => void;
};

type InlineSelectionListAdapterMultipleProps = {
    /** Several options can be picked */
    canSelectMultiple: true;

    /** Keys of the picked options */
    value?: string[];

    /** Called with the keys of every picked option after each tap */
    onInputChange?: (value: string[]) => void;
};

type InlineSelectionListAdapterProps = InlineSelectionListAdapterBaseProps & (InlineSelectionListAdapterSingleProps | InlineSelectionListAdapterMultipleProps);

/** A choice list shown as the page itself, for a choice field that is alone on its page */
function InlineSelectionListAdapter(props: InlineSelectionListAdapterProps) {
    const {items, errorText = '', isSearchable = false, searchInputLabel, forwardedFSClass, ref} = props;
    const styles = useThemeStyles();
    const [searchValue, debouncedSearchValue, setSearchValue] = useDebouncedState('');

    let selectedKeys: string[] = [];
    if (props.canSelectMultiple) {
        selectedKeys = Array.isArray(props.value) ? props.value : [];
    } else if (props.value) {
        selectedKeys = [props.value];
    }
    const options = items.map((item) => ({
        value: item.value,
        keyForList: item.value,
        text: item.label,
        isSelected: selectedKeys.includes(item.value),
        searchValue: StringUtils.sanitizeString(item.label),
    }));
    // The search input takes focus when the page opens, so the keyboard can hide an answer the field already holds.
    // The answer the page opened with moves to the top, and it is not updated afterwards so tapping a row does not reorder the list.
    // A searchable list always opens with the keyboard up, so the answer moves whatever the length of the list.
    const initialSelectedKeys = useInitialValue(() => selectedKeys);
    const data: ListItem[] = isSearchable ? searchOptions(debouncedSearchValue, moveInitialSelectionToTop(options, initialSelectedKeys, 1)) : options;

    const selectItem = (item: ListItem) => {
        const key = item.keyForList;
        if (!key) {
            return;
        }
        if (!props.canSelectMultiple) {
            props.onInputChange?.(key);
            return;
        }
        // A key missing from items has no row to deselect, so the next change drops it
        const offeredKeys = selectedKeys.filter((selectedKey) => items.some((option) => option.value === selectedKey));
        props.onInputChange?.(toggleArrayItem(offeredKeys, key));
    };

    return (
        <FSClassView
            ref={ref}
            forwardedFSClass={forwardedFSClass}
        >
            <SelectionList
                data={data}
                canSelectMultiple={!!props.canSelectMultiple}
                ListItem={props.canSelectMultiple ? MultiSelectListItem : SingleSelectListItem}
                onSelectRow={selectItem}
                onSelectionButtonPress={selectItem}
                shouldShowTextInput={isSearchable}
                textInputOptions={isSearchable ? {label: searchInputLabel, value: searchValue, onChangeText: setSearchValue} : undefined}
                shouldScrollToFocusedIndexOnMount={false}
            />
            {!!errorText && (
                <View style={styles.ph5}>
                    <FormHelpMessage message={errorText} />
                </View>
            )}
        </FSClassView>
    );
}

export default InlineSelectionListAdapter;
