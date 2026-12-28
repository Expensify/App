/** Keeps the immediate search query local so typing doesn't rebuild the results. */
import SelectionListWithSections from '@components/SelectionList/SelectionListWithSections';
import isTextInputRef from '@components/TextInput/BaseTextInput/isTextInputRef';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';

import canFocusInputOnScreenFocus from '@libs/canFocusInputOnScreenFocus';

import React, {startTransition, useState} from 'react';

type TagPickerSearchFieldProps = {
    shouldShowSearchInput: boolean;
    isLoading: boolean;
    shouldAutoFocusSearchInput: boolean;
    onQueryChange: (query: string) => void;
};

function TagPickerSearchField({shouldShowSearchInput, isLoading, shouldAutoFocusSearchInput, onQueryChange}: TagPickerSearchFieldProps) {
    const {inputCallbackRef} = useAutoFocusInput();
    const {translate} = useLocalize();
    const [query, setQuery] = useState('');

    if (!shouldShowSearchInput) {
        return null;
    }

    const updateQuery = (value: string) => {
        setQuery(value);
        // An urgent input update must not render the parent that builds the results.
        startTransition(() => onQueryChange(value));
    };

    return (
        <SelectionListWithSections.SearchInput
            ref={(ref) => inputCallbackRef(isTextInputRef(ref) ? ref : null)}
            label={translate('common.search')}
            value={query}
            onChangeText={updateQuery}
            shouldAutoFocus={shouldAutoFocusSearchInput && canFocusInputOnScreenFocus()}
            isLoading={isLoading}
        />
    );
}

export default TagPickerSearchField;
