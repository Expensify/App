/** Collects the details Corpay requires for one director of an Australian company. */
import Button from '@components/Button';
import DatePicker from '@components/DatePicker';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import PushRowWithModal from '@components/PushRowWithModal';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {
    getFieldRequiredErrors,
    isValidEmail,
    isValidPastDate,
    isValidPhoneInternational,
    isValidSSNFullNine,
    meetsMaximumAgeRequirement,
    meetsMinimumAgeRequirement,
} from '@libs/ValidationUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/ReimbursementAccountForm';
import type {CorpayCompanyDirector} from '@src/types/onyx/ReimbursementAccount';

import {subYears} from 'date-fns';
import React, {useState} from 'react';

const {
    COMPANY_DIRECTORS_FULL_NAME,
    COMPANY_DIRECTORS_JOB_TITLE,
    COMPANY_DIRECTORS_OCCUPATION,
    COMPANY_DIRECTORS_NATIONALITY,
    COMPANY_DIRECTORS_DATE_OF_BIRTH,
    COMPANY_DIRECTORS_ADDRESS,
    COMPANY_DIRECTORS_EMAIL,
    COMPANY_DIRECTORS_PHONE,
    COMPANY_DIRECTORS_SSN,
} = INPUT_IDS.ADDITIONAL_DATA.CORPAY;

const REQUIRED_FIELDS = [
    COMPANY_DIRECTORS_FULL_NAME,
    COMPANY_DIRECTORS_JOB_TITLE,
    COMPANY_DIRECTORS_OCCUPATION,
    COMPANY_DIRECTORS_NATIONALITY,
    COMPANY_DIRECTORS_DATE_OF_BIRTH,
    COMPANY_DIRECTORS_ADDRESS,
    COMPANY_DIRECTORS_EMAIL,
    COMPANY_DIRECTORS_PHONE,
];

const NAME_AND_ROLE_FIELDS = [
    {
        inputID: COMPANY_DIRECTORS_FULL_NAME,
        label: 'ownershipInfoStep.directorFullName',
        sentryLabel: CONST.SENTRY_LABEL.CORPAY_ONBOARDING.DIRECTOR_FULL_NAME,
        directorKey: 'FullName',
    },
    {
        inputID: COMPANY_DIRECTORS_JOB_TITLE,
        label: 'ownershipInfoStep.directorJobTitle',
        sentryLabel: CONST.SENTRY_LABEL.CORPAY_ONBOARDING.DIRECTOR_JOB_TITLE,
        directorKey: 'JobTitle',
    },
    {
        inputID: COMPANY_DIRECTORS_OCCUPATION,
        label: 'ownershipInfoStep.directorOccupation',
        sentryLabel: CONST.SENTRY_LABEL.CORPAY_ONBOARDING.DIRECTOR_OCCUPATION,
        directorKey: 'Occupation',
    },
] as const;

const MIN_DATE_OF_BIRTH = subYears(new Date(), CONST.DATE_BIRTH.MAX_AGE);
const MAX_DATE_OF_BIRTH = subYears(new Date(), CONST.DATE_BIRTH.MIN_AGE_FOR_PAYMENT);

type CompanyDirectorDetailsProps = {
    /** Undefined when adding a new director */
    director?: CorpayCompanyDirector;

    onSubmit: (director: CorpayCompanyDirector) => void;

    /** Only passed when editing a director that's already in the list */
    onRemove?: () => void;
};

function CompanyDirectorDetails({director, onSubmit, onRemove}: CompanyDirectorDetailsProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const [nationality, setNationality] = useState(director?.NationalityCitizenship ?? '');
    const isUSCitizen = nationality === CONST.COUNTRY.US;

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM> => {
        const errors = getFieldRequiredErrors(values, isUSCitizen ? [...REQUIRED_FIELDS, COMPANY_DIRECTORS_SSN] : REQUIRED_FIELDS, translate);
        const dateOfBirth = values[COMPANY_DIRECTORS_DATE_OF_BIRTH];
        if (dateOfBirth && (!isValidPastDate(dateOfBirth) || !meetsMaximumAgeRequirement(dateOfBirth))) {
            errors[COMPANY_DIRECTORS_DATE_OF_BIRTH] = translate('bankAccount.error.dob');
        } else if (dateOfBirth && !meetsMinimumAgeRequirement(dateOfBirth)) {
            errors[COMPANY_DIRECTORS_DATE_OF_BIRTH] = translate('bankAccount.error.age');
        }
        if (values[COMPANY_DIRECTORS_EMAIL] && !isValidEmail(values[COMPANY_DIRECTORS_EMAIL])) {
            errors[COMPANY_DIRECTORS_EMAIL] = translate('common.error.email');
        }
        if (values[COMPANY_DIRECTORS_PHONE] && !isValidPhoneInternational(values[COMPANY_DIRECTORS_PHONE])) {
            errors[COMPANY_DIRECTORS_PHONE] = translate('common.error.phoneNumber');
        }
        if (isUSCitizen && values[COMPANY_DIRECTORS_SSN] && !isValidSSNFullNine(values[COMPANY_DIRECTORS_SSN])) {
            errors[COMPANY_DIRECTORS_SSN] = translate('additionalDetailsStep.ssnFull9Error');
        }
        return errors;
    };

    const submitDirector = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>) => {
        onSubmit({
            FullName: values[COMPANY_DIRECTORS_FULL_NAME].trim(),
            JobTitle: values[COMPANY_DIRECTORS_JOB_TITLE].trim(),
            Occupation: values[COMPANY_DIRECTORS_OCCUPATION].trim(),
            NationalityCitizenship: values[COMPANY_DIRECTORS_NATIONALITY],
            DateOfBirth: values[COMPANY_DIRECTORS_DATE_OF_BIRTH],
            CompleteResidentialAddress: values[COMPANY_DIRECTORS_ADDRESS].trim(),
            Email: values[COMPANY_DIRECTORS_EMAIL].trim(),
            TelephoneNo: values[COMPANY_DIRECTORS_PHONE].trim(),
            ...(isUSCitizen && {ssn: values[COMPANY_DIRECTORS_SSN]}),
        });
    };

    return (
        <FormProvider
            formID={ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM}
            submitButtonText={translate('common.save')}
            validate={validate}
            onSubmit={submitDirector}
            style={[styles.flexGrow1]}
            submitButtonStyles={[styles.mh5]}
            forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
            footerContent={
                !!onRemove && (
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.CORPAY_ONBOARDING.REMOVE_COMPANY_DIRECTOR}
                        style={[styles.mh5, styles.mt3]}
                        onPress={onRemove}
                    >
                        <Button.Text>{translate('ownershipInfoStep.removeDirector')}</Button.Text>
                    </Button>
                )
            }
        >
            <Text style={[styles.textHeadlineLineHeightXXL, styles.mh5, styles.mb3]}>{translate('ownershipInfoStep.directorDetails')}</Text>
            {NAME_AND_ROLE_FIELDS.map(({inputID, label, sentryLabel, directorKey}) => (
                <InputWrapper
                    key={inputID}
                    InputComponent={TextInput}
                    label={translate(label)}
                    aria-label={translate(label)}
                    role={CONST.ROLE.PRESENTATION}
                    inputID={inputID}
                    sentryLabel={sentryLabel}
                    containerStyles={[styles.mt5, styles.mh5]}
                    defaultValue={director?.[directorKey] ?? ''}
                />
            ))}
            <InputWrapper
                InputComponent={PushRowWithModal}
                optionsList={CONST.ALL_COUNTRIES}
                description={translate('ownershipInfoStep.countryOfCitizenship')}
                modalHeaderTitle={translate('countryStep.selectCountry')}
                searchInputTitle={translate('countryStep.findCountry')}
                inputID={COMPANY_DIRECTORS_NATIONALITY}
                sentryLabel={CONST.SENTRY_LABEL.CORPAY_ONBOARDING.DIRECTOR_NATIONALITY}
                defaultValue={nationality}
                onValueChange={(value: unknown) => setNationality(String(value))}
                forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
            />
            <InputWrapper
                InputComponent={DatePicker}
                inputID={COMPANY_DIRECTORS_DATE_OF_BIRTH}
                label={translate('common.dob')}
                placeholder={translate('common.dateFormat')}
                wrapperStyle={[styles.mt5, styles.mh5]}
                defaultValue={director?.DateOfBirth ?? ''}
                minDate={MIN_DATE_OF_BIRTH}
                maxDate={MAX_DATE_OF_BIRTH}
                forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
            />
            <InputWrapper
                InputComponent={TextInput}
                label={translate('ownershipInfoStep.directorResidentialAddress')}
                aria-label={translate('ownershipInfoStep.directorResidentialAddress')}
                role={CONST.ROLE.PRESENTATION}
                inputID={COMPANY_DIRECTORS_ADDRESS}
                sentryLabel={CONST.SENTRY_LABEL.CORPAY_ONBOARDING.DIRECTOR_ADDRESS}
                containerStyles={[styles.mt5, styles.mh5]}
                defaultValue={director?.CompleteResidentialAddress ?? ''}
            />
            <InputWrapper
                InputComponent={TextInput}
                label={translate('common.email')}
                aria-label={translate('common.email')}
                role={CONST.ROLE.PRESENTATION}
                inputMode={CONST.INPUT_MODE.EMAIL}
                inputID={COMPANY_DIRECTORS_EMAIL}
                sentryLabel={CONST.SENTRY_LABEL.CORPAY_ONBOARDING.DIRECTOR_EMAIL}
                containerStyles={[styles.mt5, styles.mh5]}
                defaultValue={director?.Email ?? ''}
            />
            <InputWrapper
                InputComponent={TextInput}
                label={translate('common.phoneNumber')}
                aria-label={translate('common.phoneNumber')}
                role={CONST.ROLE.PRESENTATION}
                inputMode={CONST.INPUT_MODE.TEL}
                inputID={COMPANY_DIRECTORS_PHONE}
                sentryLabel={CONST.SENTRY_LABEL.CORPAY_ONBOARDING.DIRECTOR_PHONE}
                containerStyles={[styles.mt5, styles.mh5]}
                defaultValue={director?.TelephoneNo ?? ''}
            />
            {isUSCitizen && (
                <InputWrapper
                    InputComponent={TextInput}
                    label={translate('common.ssnFull9')}
                    aria-label={translate('common.ssnFull9')}
                    role={CONST.ROLE.PRESENTATION}
                    inputMode={CONST.INPUT_MODE.NUMERIC}
                    inputID={COMPANY_DIRECTORS_SSN}
                    sentryLabel={CONST.SENTRY_LABEL.CORPAY_ONBOARDING.DIRECTOR_SSN}
                    containerStyles={[styles.mt5, styles.mh5]}
                    maxLength={CONST.BANK_ACCOUNT.MAX_LENGTH.FULL_SSN}
                    defaultValue={director?.ssn ?? ''}
                />
            )}
        </FormProvider>
    );
}

export default CompanyDirectorDetails;
