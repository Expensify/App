import {shouldTextFilterGrow} from '@components/Search/FilterComponents/AdvancedFilters/TextInputFilterContent';
import NegatableFilter from '@components/Search/FilterComponents/NegatableFilter';
import useFilterDraftState from '@components/Search/hooks/useFilterDraftState';
import useFilterPopupFocusWithoutPan from '@components/Search/hooks/useFilterPopupFocusWithoutPan';
import {completeFilterUpdate} from '@components/Search/hooks/useFilterPopupSubmission';
import type {FilterUpdate} from '@components/Search/hooks/useFilterPopupSubmission';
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

import React, {useRef} from 'react';

import type {PopoverComponentProps} from './FilterPopupButton';

import BasePopup from './BasePopup';

type TextFilterPopupProps = {
    baseFilterKey: Exclude<SearchTextFilterKeys, typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.LIMIT | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT | ReportFieldTextKey>;
    values: Partial<SearchAdvancedFiltersForm> | undefined;
    label: string;
    closeOverlay: PopoverComponentProps['closeOverlay'];
    updateFilterForm: FilterUpdate<Partial<SearchAdvancedFiltersForm>>;
};

function TextFilterPopup({baseFilterKey, values, label, updateFilterForm, closeOverlay}: TextFilterPopupProps) {
    const styles = useThemeStyles();

    const {isNegated: initialIsNegated, value: initialValue} = getFilterNegatableValue(baseFilterKey, values);
    const [isNegated, setIsNegated] = useFilterDraftState(initialIsNegated);
    const [value, setValue] = useFilterDraftState(initialValue);

    const shouldGrow = shouldTextFilterGrow(baseFilterKey);
    const normalizedValue = shouldGrow && value !== undefined ? StringUtils.lineBreaksToSpaces(value) : value;
    const error = useTextFilterValidation(baseFilterKey, normalizedValue);

    // On native, a hardware Enter in the growing input reaches both its submit handler and the popup's Enter shortcut, so apply only once.
    const appliedAttempt = useRef<Record<string, never> | null>(null);

    const inputRef = useRef<BaseTextInputRef>(null);
    useFilterPopupFocusWithoutPan(inputRef);

    const applyChanges = () => {
        if (error || appliedAttempt.current) {
            return;
        }
        const attempt = {};
        appliedAttempt.current = attempt;
        const result = updateFilterForm(getFilterFormValues(baseFilterKey, normalizedValue, isNegated));
        completeFilterUpdate(result, closeOverlay);
        result?.then((outcome) => {
            if (outcome.status === 'applied' || appliedAttempt.current !== attempt) {
                return;
            }
            appliedAttempt.current = null;
        });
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
                onNegationChange={(next) => {
                    appliedAttempt.current = null;
                    setIsNegated(next);
                }}
            >
                <TextInput
                    ref={inputRef}
                    placeholder={label}
                    value={value}
                    errorText={error}
                    hasError={!!error}
                    onChangeText={(next) => {
                        appliedAttempt.current = null;
                        setValue(next);
                    }}
                    accessibilityLabel={label}
                    role={CONST.ROLE.PRESENTATION}
                    containerStyles={[styles.ph5]}
                    // Without a label the growing input has no top padding, so its first line would touch the border.
                    textInputContainerStyles={shouldGrow ? [styles.pt3] : undefined}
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
