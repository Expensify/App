/** Keeps the immediate search query local so typing doesn't rebuild the results. */
import isTextInputRef from '@components/TextInput/BaseTextInput/isTextInputRef';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';

import canFocusInputOnScreenFocus from '@libs/canFocusInputOnScreenFocus';

import React, {startTransition, useState} from 'react';

import SelectionListWithSections from '.';

type DeferredSelectionListSearchInputProps = {
    shouldShowSearchInput: boolean;
    isLoading: boolean;
    shouldAutoFocusSearchInput: boolean;
    onQueryChange: (query: string) => void;
    hint?: string;
};

function DeferredSelectionListSearchInput({shouldShowSearchInput, isLoading, shouldAutoFocusSearchInput, onQueryChange, hint}: DeferredSelectionListSearchInputProps) {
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
            hint={hint}
        />
    );
}

export default DeferredSelectionListSearchInput;
