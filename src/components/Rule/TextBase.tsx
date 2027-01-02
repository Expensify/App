import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import TextInput from '@components/TextInput';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import StringUtils from '@libs/StringUtils';
import {isInvalidMerchantValue, isRequiredFulfilled, isValidInputLength} from '@libs/ValidationUtils';

import CONST from '@src/CONST';
import type {OnyxFormKey} from '@src/ONYXKEYS';
import EXPENSE_RULE_INPUT_IDS from '@src/types/form/ExpenseRuleForm';
import MERCHANT_RULE_INPUT_IDS from '@src/types/form/MerchantRuleForm';

import React from 'react';

type TextBaseProps<TFormID extends OnyxFormKey> = {
    fieldID: string;
    hint?: string;
    isRequired?: boolean;
    title: string;
    label: string;
    characterLimit?: number;
    formID: TFormID;
    onSubmit: (values: FormOnyxValues<TFormID>) => void;

    /** Whether to use markdown input type */
    isMarkdownEnabled?: boolean;
};

function TextBase<TFormID extends OnyxFormKey>({
    fieldID,
    hint,
    isRequired,
    title,
    label,
    onSubmit,
    formID,
    characterLimit = CONST.MERCHANT_NAME_MAX_BYTES,
    isMarkdownEnabled = false,
}: TextBaseProps<TFormID>) {
    const {translate} = useLocalize();
    const [form] = useOnyx(formID);
    const styles = useThemeStyles();

    const formValues: Record<string, unknown> | undefined = form;
    const currentValue = formValues?.[fieldID] ?? '';
    const {inputCallbackRef} = useAutoFocusInput(true);

    const normalizeValues = (values: FormOnyxValues<TFormID>) => {
        const fields: Record<string, unknown> = values;
        const fieldValue = fields[fieldID];
        if (isMarkdownEnabled || typeof fieldValue !== 'string') {
            return values;
        }
        return {...values, [fieldID]: StringUtils.lineBreaksToSpaces(fieldValue)};
    };

    const validate = (values: FormOnyxValues<TFormID>) => {
        const errors: FormInputErrors<TFormID> = {};
        const fieldErrors: Record<string, string | undefined> = errors;
        const fields: Record<string, unknown> = values;
        const fieldValue = fields[fieldID] ?? '';

        if (typeof fieldValue !== 'string') {
            return errors;
        }

        const trimmedValue = fieldValue.trim();

        if (isRequired && !isRequiredFulfilled(fieldValue)) {
            fieldErrors[fieldID] = translate('common.error.fieldRequired');
        } else {
            const {isValid, byteLength} = isValidInputLength(trimmedValue, characterLimit);

            if (!isValid) {
                fieldErrors[fieldID] = translate('common.error.characterLimitExceedCounter', byteLength, characterLimit);
            } else if (fieldID === EXPENSE_RULE_INPUT_IDS.RENAME_MERCHANT || fieldID === MERCHANT_RULE_INPUT_IDS.MERCHANT) {
                if (trimmedValue && isInvalidMerchantValue(trimmedValue)) {
                    fieldErrors[fieldID] = translate('iou.error.invalidMerchant');
                }
            }
        }

        return errors;
    };

    return (
        <FormProvider
            shouldConstrainWebContentHeight
            submitFlexEnabled={false}
            style={[styles.flex1, styles.ph5]}
            formID={formID}
            validate={(values) => validate(normalizeValues(values))}
            onSubmit={(values) => onSubmit(normalizeValues(values))}
            submitButtonText={translate('common.save')}
            enabledWhenOffline
            shouldUseStrictHtmlTagValidation
        >
            <AutoGrowHeightInputContainer
                shouldKeepMinimumHeight
                style={styles.mb5}
            >
                {(maxAutoGrowHeight) => (
                    <InputWrapper
                        hint={hint}
                        InputComponent={TextInput}
                        inputID={fieldID}
                        name={fieldID}
                        defaultValue={typeof currentValue === 'string' ? currentValue : undefined}
                        label={label}
                        accessibilityLabel={title}
                        role={CONST.ROLE.PRESENTATION}
                        ref={inputCallbackRef}
                        type={isMarkdownEnabled ? 'markdown' : undefined}
                        autoGrowHeight={isMarkdownEnabled}
                        autoGrowSingleLine={!isMarkdownEnabled}
                        maxAutoGrowHeight={maxAutoGrowHeight}
                        shouldSubmitForm={isMarkdownEnabled}
                    />
                )}
            </AutoGrowHeightInputContainer>
        </FormProvider>
    );
}

export default TextBase;
