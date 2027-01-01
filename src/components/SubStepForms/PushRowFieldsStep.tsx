import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxKeys, FormOnyxValues} from '@components/Form/types';
import PushRowWithModal from '@components/PushRowWithModal';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import type {SubPageProps} from '@hooks/useSubPage/types';
import useThemeStyles from '@hooks/useThemeStyles';

import {getFieldRequiredErrors} from '@libs/ValidationUtils';

import type {OnyxFormValuesMapping} from '@src/ONYXKEYS';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import React from 'react';

type PushRowField<TFormID extends keyof OnyxFormValuesMapping> = {
    inputID: Extract<FormOnyxKeys<TFormID>, string>;
    defaultValue: string;
    options: Record<string, string>;
    description: string;
    modalHeaderTitle: string;
    searchInputTitle: string;
    sentryLabel?: SentryLabel;
};

type PushRowFieldsStepProps<TFormID extends keyof OnyxFormValuesMapping> = SubPageProps & {
    formID: TFormID;
    formTitle: string;
    submitButtonText?: string;
    onSubmit: (values: FormOnyxValues<TFormID>) => void;
    pushRowFields: Array<PushRowField<TFormID>>;
};

function PushRowFieldsStep<TFormID extends keyof OnyxFormValuesMapping>({formID, formTitle, submitButtonText, pushRowFields, onSubmit, isEditing}: PushRowFieldsStepProps<TFormID>) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const pushRowFieldsIDs = pushRowFields.map((field) => field.inputID);

    const validate = (values: FormOnyxValues<TFormID>): FormInputErrors<TFormID> => {
        return getFieldRequiredErrors(values, pushRowFieldsIDs, translate);
    };

    return (
        <FormProvider
            formID={formID}
            submitButtonText={submitButtonText ?? translate(isEditing ? 'common.confirm' : 'common.next')}
            onSubmit={onSubmit}
            style={[styles.flexGrow1]}
            submitButtonStyles={[styles.mh5]}
            validate={validate}
        >
            <Text style={[styles.textHeadlineLineHeightXXL, styles.mh5, styles.mb3]}>{formTitle}</Text>
            {pushRowFields.map((pushRowField) => (
                <InputWrapper
                    key={pushRowField.inputID}
                    InputComponent={PushRowWithModal}
                    optionsList={pushRowField.options}
                    description={pushRowField.description}
                    modalHeaderTitle={pushRowField.modalHeaderTitle}
                    searchInputTitle={pushRowField.searchInputTitle}
                    sentryLabel={pushRowField.sentryLabel}
                    inputID={pushRowField.inputID}
                    shouldSaveDraft={!isEditing}
                    defaultValue={pushRowField.defaultValue}
                />
            ))}
        </FormProvider>
    );
}

export default PushRowFieldsStep;
