/** Asks whether an Australian company has a secretary, and collects their name and position when it does. */
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import PushRowWithModal from '@components/PushRowWithModal';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {getFieldRequiredErrors} from '@libs/ValidationUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/ReimbursementAccountForm';
import type {CorpayCompanySecretary} from '@src/types/onyx/ReimbursementAccount';

import React, {useState} from 'react';

const {HAS_COMPANY_SECRETARY, COMPANY_SECRETARY_FULL_LEGAL_NAME, COMPANY_SECRETARY_POSITION} = INPUT_IDS.ADDITIONAL_DATA.CORPAY;

type CompanySecretaryProps = {
    /** Undefined when the question hasn't been answered yet, and empty when the company has no secretary */
    secretaries?: CorpayCompanySecretary[];

    /** Called with an empty list when the company has no secretary */
    onSubmit: (secretaries: CorpayCompanySecretary[]) => void;
};

function CompanySecretary({secretaries, onSubmit}: CompanySecretaryProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const secretary = secretaries?.at(0);
    const defaultHasSecretary = secretaries === undefined ? '' : String(!!secretary);
    const [hasSecretary, setHasSecretary] = useState(defaultHasSecretary === 'true');

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM> => {
        const errors = getFieldRequiredErrors(values, [HAS_COMPANY_SECRETARY], translate);
        if (String(values[HAS_COMPANY_SECRETARY]) === 'true') {
            return {
                ...errors,
                ...getFieldRequiredErrors(values, [COMPANY_SECRETARY_FULL_LEGAL_NAME, COMPANY_SECRETARY_POSITION], translate),
            };
        }
        return errors;
    };

    const submitSecretary = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>) => {
        if (String(values[HAS_COMPANY_SECRETARY]) !== 'true') {
            onSubmit([]);
            return;
        }
        onSubmit([
            {
                FullLegalName: values[COMPANY_SECRETARY_FULL_LEGAL_NAME].trim(),
                Position: values[COMPANY_SECRETARY_POSITION].trim(),
            },
        ]);
    };

    const optionsList = {
        true: translate('common.yes'),
        false: translate('common.no'),
    };

    return (
        <FormProvider
            formID={ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM}
            submitButtonText={translate('common.continue')}
            validate={validate}
            onSubmit={submitSecretary}
            style={[styles.flexGrow1]}
            submitButtonStyles={[styles.mh5]}
            forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
        >
            <Text style={[styles.textHeadlineLineHeightXXL, styles.mh5, styles.mb3]}>{translate('ownershipInfoStep.companySecretary')}</Text>
            <InputWrapper
                InputComponent={PushRowWithModal}
                optionsList={optionsList}
                description={translate('ownershipInfoStep.hasCompanySecretary')}
                modalHeaderTitle={translate('ownershipInfoStep.hasCompanySecretary')}
                numberOfLinesDescription={0}
                inputID={HAS_COMPANY_SECRETARY}
                sentryLabel={CONST.SENTRY_LABEL.CORPAY_ONBOARDING.HAS_COMPANY_SECRETARY}
                defaultValue={defaultHasSecretary}
                onValueChange={(value: unknown) => setHasSecretary(value === 'true')}
            />
            {hasSecretary && (
                <>
                    <InputWrapper
                        InputComponent={TextInput}
                        label={translate('ownershipInfoStep.secretaryFullLegalName')}
                        aria-label={translate('ownershipInfoStep.secretaryFullLegalName')}
                        role={CONST.ROLE.PRESENTATION}
                        inputID={COMPANY_SECRETARY_FULL_LEGAL_NAME}
                        sentryLabel={CONST.SENTRY_LABEL.CORPAY_ONBOARDING.SECRETARY_FULL_LEGAL_NAME}
                        containerStyles={[styles.mt5, styles.mh5]}
                        defaultValue={secretary?.FullLegalName ?? ''}
                    />
                    <InputWrapper
                        InputComponent={TextInput}
                        label={translate('ownershipInfoStep.secretaryPosition')}
                        aria-label={translate('ownershipInfoStep.secretaryPosition')}
                        role={CONST.ROLE.PRESENTATION}
                        inputID={COMPANY_SECRETARY_POSITION}
                        sentryLabel={CONST.SENTRY_LABEL.CORPAY_ONBOARDING.SECRETARY_POSITION}
                        containerStyles={[styles.mt5, styles.mh5]}
                        defaultValue={secretary?.Position ?? ''}
                    />
                </>
            )}
        </FormProvider>
    );
}

export default CompanySecretary;
