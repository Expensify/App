import useLocalize from '@hooks/useLocalize';

import React from 'react';

import type {SelectionListTextFieldProps} from './SelectionListTextField';

import SelectionListSearchStatus from './SelectionListSearchStatus';
import SelectionListTextField from './SelectionListTextField';

type TextInputProps = SelectionListTextFieldProps & {
    shouldShowLoadingPlaceholder?: boolean;
    isLoadingNewOptions?: boolean;
};

function TextInput({shouldShowLoadingPlaceholder, isLoadingNewOptions, ...props}: TextInputProps) {
    const {translate} = useLocalize();
    const {options, dataLength, shouldShowTextInput} = props;
    const hasNoData = dataLength === 0 && !shouldShowLoadingPlaceholder;
    const shouldShowMessage = !isLoadingNewOptions || options?.headerMessage !== translate('common.noResultsFound') || hasNoData;

    return (
        <>
            <SelectionListTextField {...props} />
            {shouldShowTextInput && (
                <SelectionListSearchStatus
                    query={options?.value ?? ''}
                    itemCount={dataLength ?? 0}
                    message={shouldShowMessage ? options?.headerMessage : undefined}
                    isLoading={isLoadingNewOptions}
                    shouldAnnounceSuggestions={!shouldShowLoadingPlaceholder}
                    style={options?.style?.headerMessageStyle}
                />
            )}
        </>
    );
}

export default TextInput;
