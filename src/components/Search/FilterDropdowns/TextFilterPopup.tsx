import {shouldTextFilterGrow} from '@components/Search/FilterComponents/AdvancedFilters/TextInputFilterContent';
import NegatableFilter from '@components/Search/FilterComponents/NegatableFilter';
import useFilterPopupFocusWithoutPan from '@components/Search/hooks/useFilterPopupFocusWithoutPan';
import useTextFilterValidation from '@components/Search/hooks/useTextFilterValidation';
import type {ReportFieldTextKey, SearchTextFilterKeys} from '@components/Search/types';
import TextInput from '@components/TextInput';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import useThemeStyles from '@hooks/useThemeStyles';

import {getFilterFormValues} from '@libs/SearchQueryUtils';
import {FILTER_VIEW_MAP, getFilterNegatableValue} from '@libs/SearchUIUtils';
import StringUtils from '@libs/StringUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {SearchAdvancedFiltersForm} from '@src/types/form/SearchAdvancedFiltersForm';

import React, {useRef, useState} from 'react';

import type {PopoverComponentProps} from './FilterPopupButton';

import BasePopup from './BasePopup';

type TextFilterPopupProps = {
    baseFilterKey: Exclude<SearchTextFilterKeys, typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.LIMIT | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT | ReportFieldTextKey>;
    values: Partial<SearchAdvancedFiltersForm> | undefined;
    label: string;
    closeOverlay: PopoverComponentProps['closeOverlay'];
    updateFilterForm: (value: Partial<SearchAdvancedFiltersForm>) => void;
};

function TextFilterPopup({baseFilterKey, values, label, updateFilterForm, closeOverlay}: TextFilterPopupProps) {
    const styles = useThemeStyles();

    const {isNegated: initialIsNegated, value: initialValue} = getFilterNegatableValue(baseFilterKey, values);
    const [isNegated, setIsNegated] = useState(initialIsNegated);
    const [value, setValue] = useState(initialValue);

    const shouldGrow = shouldTextFilterGrow(baseFilterKey);
    const normalizedValue = shouldGrow && value !== undefined ? StringUtils.lineBreaksToSpaces(value) : value;
    const error = useTextFilterValidation(baseFilterKey, normalizedValue);

    // On native, a hardware Enter in the growing input reaches both its submit handler and the popup's Enter shortcut, so apply only once.
    const hasAppliedRef = useRef(false);

    const inputRef = useRef<BaseTextInputRef>(null);
    useFilterPopupFocusWithoutPan(inputRef);

    const applyChanges = () => {
        if (error || hasAppliedRef.current) {
            return;
        }
        hasAppliedRef.current = true;
        updateFilterForm(getFilterFormValues(baseFilterKey, normalizedValue, isNegated));
        closeOverlay();
    };

    return (
        <BasePopup
            label={label}
            onApply={applyChanges}
            applySentryLabel={FILTER_VIEW_MAP[baseFilterKey].applySentryLabel}
            shouldSubmitOnEnter
        >
            <NegatableFilter
                baseFilterKey={baseFilterKey}
                isNegated={isNegated}
                onNegationChange={setIsNegated}
            >
                <TextInput
                    ref={inputRef}
                    placeholder={label}
                    value={value}
                    errorText={error}
                    hasError={!!error}
                    onChangeText={setValue}
                    accessibilityLabel={label}
                    role={CONST.ROLE.PRESENTATION}
                    containerStyles={[styles.ph5]}
                    // Without a label the growing input has no top padding, so its first line would touch the border.
                    textInputContainerStyles={shouldGrow ? [styles.autoGrowInputWithoutLabelContainer] : undefined}
                    autoGrowHeight={shouldGrow}
                    maxAutoGrowHeight={shouldGrow ? variables.textInputAutoGrowMaxHeight : undefined}
                    submitBehavior={shouldGrow ? 'submit' : undefined}
                    onSubmitEditing={shouldGrow ? applyChanges : undefined}
                />
            </NegatableFilter>
        </BasePopup>
    );
}

export default TextFilterPopup;
