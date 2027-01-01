import DatePicker from '@components/DatePicker';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxKeys, FormOnyxValues} from '@components/Form/types';
import PatriotActLink from '@components/PatriotActLink';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import type {SubPageProps} from '@hooks/useSubPage/types';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ForwardedFSClassProps} from '@libs/Fullstory/types';
import {getFieldRequiredErrors, isValidPastDate, meetsMaximumAgeRequirement, meetsMinimumAgeRequirement} from '@libs/ValidationUtils';

import CONST from '@src/CONST';
import type {OnyxFormValuesMapping} from '@src/ONYXKEYS';

import {subYears} from 'date-fns';
import React from 'react';

type DateOfBirthStepProps<TFormID extends keyof OnyxFormValuesMapping> = SubPageProps &
    ForwardedFSClassProps & {
        formID: TFormID;
        formTitle: string;

        /** The validation function to call when the form is submitted */
        customValidate?: (values: FormOnyxValues<TFormID>) => FormInputErrors<TFormID>;

        onSubmit: (values: FormOnyxValues<TFormID>) => void;
        stepFields: Array<FormOnyxKeys<TFormID>>;
        dobInputID: string;

        /** The default value for the date of birth input */
        dobDefaultValue: string;

        footerComponent?: React.ReactNode;

        /** Whether to show the Patriot Act help link (EnablePayments-only) */
        shouldShowPatriotActLink?: boolean;
    };

function DateOfBirthStep<TFormID extends keyof OnyxFormValuesMapping>({
    formID,
    formTitle,
    customValidate,
    onSubmit,
    stepFields,
    dobInputID,
    dobDefaultValue,
    isEditing,
    footerComponent,
    shouldShowPatriotActLink = false,
    forwardedFSClass = CONST.FULLSTORY.CLASS.MASK,
}: DateOfBirthStepProps<TFormID>) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();

    const minDate = subYears(new Date(), CONST.DATE_BIRTH.MAX_AGE);
    const maxDate = subYears(new Date(), CONST.DATE_BIRTH.MIN_AGE_FOR_PAYMENT);

    const validate = (values: FormOnyxValues<TFormID>): FormInputErrors<TFormID> => {
        const errors = getFieldRequiredErrors(values, stepFields, translate);

        const formValues: Record<string, unknown> = values;
        const valuesToValidate = formValues[dobInputID];
        if (valuesToValidate) {
            if (typeof valuesToValidate !== 'string' || !isValidPastDate(valuesToValidate) || !meetsMaximumAgeRequirement(valuesToValidate)) {
                // @ts-expect-error type mismatch to be fixed
                errors[dobInputID] = translate('bankAccount.error.dob');
            } else if (!meetsMinimumAgeRequirement(valuesToValidate)) {
                // @ts-expect-error type mismatch to be fixed
                errors[dobInputID] = translate('bankAccount.error.age');
            }
        }

        return errors;
    };

    return (
        <FormProvider
            formID={formID}
            submitButtonText={translate(isEditing ? 'common.confirm' : 'common.next')}
            validate={customValidate ?? validate}
            onSubmit={onSubmit}
            style={[styles.mh5, styles.flexGrow2, styles.justifyContentBetween]}
            submitButtonStyles={[styles.mb0]}
            enabledWhenOffline
            shouldHideFixErrorsAlert
        >
            <Text style={[styles.textHeadlineLineHeightXXL, styles.mb5]}>{formTitle}</Text>
            <InputWrapper
                InputComponent={DatePicker}
                inputID={dobInputID}
                label={translate('common.dob')}
                placeholder={translate('common.dateFormat')}
                defaultValue={dobDefaultValue}
                minDate={minDate}
                maxDate={maxDate}
                shouldSaveDraft={!isEditing}
                autoFocus
                forwardedFSClass={forwardedFSClass}
                autoComplete="birthdate-full"
            />
            {footerComponent}
            {shouldShowPatriotActLink && <PatriotActLink containerStyles={[styles.mt2]} />}
        </FormProvider>
    );
}

export default DateOfBirthStep;
