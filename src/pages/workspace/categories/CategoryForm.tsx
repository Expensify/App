import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import type {AnimatedTextInputRef} from '@components/RNTextInput';
import TextInput from '@components/TextInput';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {getCategoryNameError, getCategoryNameErrorMessage, getDecodedCategoryName} from '@libs/CategoryUtils';
import {addErrorMessage} from '@libs/ErrorUtils';
import mergeRefs from '@libs/mergeRefs';
import StringUtils from '@libs/StringUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/WorkspaceCategoryForm';
import type {PolicyCategories} from '@src/types/onyx';

import type {RefObject} from 'react';
import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {Keyboard} from 'react-native';

type CategoryFormProps = {
    policyCategories: OnyxEntry<PolicyCategories>;
    categoryName?: string;
    onSubmit: (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_CATEGORY_FORM>) => void;
    validateEdit?: (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_CATEGORY_FORM>) => FormInputErrors<typeof ONYXKEYS.FORMS.WORKSPACE_CATEGORY_FORM>;

    /** Whether to add bottom safe area padding to the form. Should be false when the parent wrapper already handles it. */
    addBottomSafeAreaPadding?: boolean;

    /** Receives the name as the user types it, for a page that asks before discarding it */
    onNameChange?: (name: string) => void;

    /** Pass false while a prompt covers the form, so iOS can't refocus the input and raise the keyboard over it */
    isNameEditable?: boolean;

    /** Lets a page focus the name again after a prompt that covered the form closes */
    nameInputRef?: RefObject<AnimatedTextInputRef | null>;
};

function CategoryForm({onSubmit, policyCategories, categoryName, validateEdit, addBottomSafeAreaPadding = true, onNameChange, isNameEditable = true, nameInputRef}: CategoryFormProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput(true);

    const decodedCategoryName = getDecodedCategoryName(categoryName ?? '');

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_CATEGORY_FORM>) => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.WORKSPACE_CATEGORY_FORM> = {};
        const nameError = getCategoryNameError(policyCategories, values.categoryName);

        if (nameError) {
            addErrorMessage(errors, 'categoryName', getCategoryNameErrorMessage(translate, nameError, values.categoryName));
        }

        return errors;
    };

    // The category name is a single-line value, so validate and save it with any pasted line breaks turned into spaces.
    const normalizeNameValues = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_CATEGORY_FORM>) => ({
        ...values,
        [INPUT_IDS.CATEGORY_NAME]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.CATEGORY_NAME]),
    });

    const submit = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_CATEGORY_FORM>) => {
        Keyboard.dismiss();
        onSubmit(values);
    };

    return (
        <FormProvider
            shouldConstrainWebContentHeight
            submitFlexEnabled={false}
            formID={ONYXKEYS.FORMS.WORKSPACE_CATEGORY_FORM}
            onSubmit={(values) => submit(normalizeNameValues(values))}
            submitButtonText={translate('common.save')}
            validate={(values) => (validateEdit ?? validate)(normalizeNameValues(values))}
            style={[styles.mh5, styles.flex1]}
            enabledWhenOffline
            shouldHideFixErrorsAlert
            addBottomSafeAreaPadding={addBottomSafeAreaPadding}
        >
            <AutoGrowHeightInputContainer shouldKeepMinimumHeight>
                {(maxAutoGrowHeight) => (
                    <InputWrapper
                        ref={mergeRefs(inputCallbackRef, nameInputRef)}
                        InputComponent={TextInput}
                        defaultValue={decodedCategoryName}
                        label={translate('common.name')}
                        accessibilityLabel={translate('common.name')}
                        inputID={INPUT_IDS.CATEGORY_NAME}
                        onChangeText={onNameChange}
                        editable={isNameEditable}
                        role={CONST.ROLE.PRESENTATION}
                        maxAutoGrowHeight={maxAutoGrowHeight}
                        autoGrowSingleLine
                    />
                )}
            </AutoGrowHeightInputContainer>
        </FormProvider>
    );
}

export default CategoryForm;
