/**
 * A form with one text input and a Save button, for pages that edit a single text value (a name, a code, a description).
 * It decides once what every such page should do: focus the input, let it grow with long text, turn line breaks into spaces, trim the value, check its length,
 * and call the API only when the value changed, so pressing Save on an untouched field just closes the page.
 */
import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import TextInput from '@components/TextInput';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import StringUtils from '@libs/StringUtils';

import CONST from '@src/CONST';
import type {OnyxFormKey} from '@src/ONYXKEYS';

import React from 'react';

import type {FormInputErrors, FormOnyxKeys, FormOnyxValues} from './types';

import FormProvider from './FormProvider';
import InputWrapper from './InputWrapper';

type TextFieldFormProps<TFormID extends OnyxFormKey> = {
    /** The Onyx key of the form, where the typed value is kept as a draft until it is saved */
    formID: TFormID;

    /** The form value the input edits */
    inputID: FormOnyxKeys<TFormID>;

    /** The input's label, also read by screen readers */
    label: string;

    /** The saved value, which the input starts from */
    defaultValue?: string;

    /** The most characters the trimmed value may have */
    characterLimit?: number;

    /** Checks the trimmed value and returns an error message, or undefined when it is valid */
    validate?: (value: string) => string | undefined;

    /** Saves the trimmed value. It is not called when the value did not change */
    onSave: (value: string) => void;

    /** Leaves the page after Save, whether or not anything was saved */
    onClose: () => void;
};

type TextFieldFormPropsWidened = Omit<TextFieldFormProps<OnyxFormKey>, 'inputID'> & {
    inputID: string;
};

/**
 * Non-generic implementation so OXC's React Compiler can memoize the component.
 * OXC bails on type params inside components ("Unsupported declaration type for hoisting").
 */
function TextFieldFormImpl({formID, inputID, label, defaultValue = '', characterLimit, validate, onSave, onClose}: TextFieldFormPropsWidened) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput(true);

    const getValue = (values: FormOnyxValues<OnyxFormKey>) => {
        const value = (values as Record<string, unknown>)[inputID];
        // The input grows over several lines, but the value is one line, so a pasted line break becomes a space
        return typeof value === 'string' ? StringUtils.lineBreaksToSpaces(value).trim() : '';
    };

    const validateForm = (values: FormOnyxValues<OnyxFormKey>) => {
        const errors: FormInputErrors<OnyxFormKey> = {};
        const value = getValue(values);
        let error = validate?.(value);
        if (!error && characterLimit !== undefined && value.length > characterLimit) {
            error = translate('common.error.characterLimitExceedCounter', value.length, characterLimit);
        }
        if (error) {
            (errors as Record<string, string>)[inputID] = error;
        }
        return errors;
    };

    const submit = (values: FormOnyxValues<OnyxFormKey>) => {
        const value = getValue(values);
        if (value !== defaultValue.trim()) {
            onSave(value);
        }
        onClose();
    };

    return (
        <FormProvider
            formID={formID}
            validate={validateForm}
            onSubmit={submit}
            shouldConstrainWebContentHeight
            submitFlexEnabled={false}
            submitButtonText={translate('common.save')}
            style={[styles.flexGrow1, styles.ph5]}
            enabledWhenOffline
            shouldHideFixErrorsAlert
            addBottomSafeAreaPadding
        >
            <AutoGrowHeightInputContainer
                shouldKeepMinimumHeight
                style={styles.mb4}
            >
                {(maxAutoGrowHeight) => (
                    <InputWrapper
                        ref={inputCallbackRef}
                        InputComponent={TextInput}
                        inputID={inputID}
                        defaultValue={defaultValue}
                        shouldFollowStoredValue
                        label={label}
                        accessibilityLabel={label}
                        role={CONST.ROLE.PRESENTATION}
                        maxAutoGrowHeight={maxAutoGrowHeight}
                        autoGrowSingleLine
                    />
                )}
            </AutoGrowHeightInputContainer>
        </FormProvider>
    );
}

function TextFieldForm<TFormID extends OnyxFormKey>({formID, inputID, label, defaultValue, characterLimit, validate, onSave, onClose}: TextFieldFormProps<TFormID>) {
    return (
        <TextFieldFormImpl
            formID={formID}
            inputID={String(inputID)}
            label={label}
            defaultValue={defaultValue}
            characterLimit={characterLimit}
            validate={validate}
            onSave={onSave}
            onClose={onClose}
        />
    );
}

export default TextFieldForm;
export type {TextFieldFormProps};
