import ActivityIndicator from '@components/ActivityIndicator';
import AddressSearch from '@components/AddressSearch';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useReimbursementAccountStepFormSubmit from '@hooks/useReimbursementAccountStepFormSubmit';
import useThemeStyles from '@hooks/useThemeStyles';

import getTextInputAutocorrectProps from '@libs/getTextInputAutocorrectProps';

import type BankInfoSubStepProps from '@pages/ReimbursementAccount/NonUSD/BankInfo/types';
import {getBankInfoStepValues} from '@pages/ReimbursementAccount/NonUSD/utils/getBankInfoStepValues';
import getInputForValueSet from '@pages/ReimbursementAccount/NonUSD/utils/getInputForValueSet';
import getInputKeysForBankInfoStep from '@pages/ReimbursementAccount/NonUSD/utils/getInputKeysForBankInfoStep';
import putBankAddressBeforeBankCity from '@pages/ReimbursementAccount/NonUSD/utils/putBankAddressBeforeBankCity';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CorpayFormField} from '@src/types/onyx';

import {SafeString} from 'expensify-common';
import React from 'react';
import {View} from 'react-native';

function getInputComponent(field: CorpayFormField) {
    if (CONST.CORPAY_FIELDS.SPECIAL_LIST_ADDRESS_KEYS.includes(field.id)) {
        return AddressSearch;
    }
    return TextInput;
}

function BankAccountDetails({onNext, isEditing, corpayFields}: BankInfoSubStepProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const [reimbursementAccount] = useOnyx(ONYXKEYS.REIMBURSEMENT_ACCOUNT);
    const [reimbursementAccountDraft] = useOnyx(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM_DRAFT);

    const bankAccountDetailsFields = corpayFields?.formFields
        ? putBankAddressBeforeBankCity(corpayFields.formFields.filter((field) => !field.id.includes(CONST.NON_USD_BANK_ACCOUNT.BANK_INFO_STEP_ACCOUNT_HOLDER_KEY_PREFIX)))
        : undefined;

    const inputKeys = getInputKeysForBankInfoStep(corpayFields);
    const defaultValues = getBankInfoStepValues(inputKeys, reimbursementAccountDraft, reimbursementAccount);

    const fieldIds = bankAccountDetailsFields?.map((field) => inputKeys[field.id]);

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM> => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM> = {};

        if (corpayFields?.formFields) {
            for (const field of corpayFields.formFields) {
                const fieldID = inputKeys[field.id];

                if (field.isRequired && !values[fieldID]) {
                    errors[fieldID] = translate('common.error.fieldRequired');
                }

                for (const rule of field.validationRules) {
                    if (!rule.regEx) {
                        continue;
                    }

                    if (new RegExp(rule.regEx).test(SafeString(values[fieldID]))) {
                        continue;
                    }

                    errors[fieldID] = rule.errorMessage;
                }
            }
        }

        return errors;
    };

    const handleSubmit = useReimbursementAccountStepFormSubmit({
        fieldIds: fieldIds ?? [],
        onNext,
        shouldSaveDraft: true,
    });

    const inputs = bankAccountDetailsFields?.map((field) => {
        if (field.valueSet !== undefined) {
            return getInputForValueSet(field, SafeString(defaultValues[inputKeys[field.id]]), isEditing, styles);
        }

        const inputComponent = getInputComponent(field);
        return (
            <View
                style={styles.mb6}
                key={field.id}
            >
                <InputWrapper
                    InputComponent={inputComponent}
                    inputID={field.id}
                    label={field.label}
                    aria-label={field.label}
                    role={CONST.ROLE.PRESENTATION}
                    shouldSaveDraft={!isEditing}
                    defaultValue={SafeString(defaultValues[inputKeys[field.id]])}
                    limitSearchesToCountry={reimbursementAccountDraft?.country}
                    renamedInputKeys={{
                        street: 'bankAddressLine1',
                        city: 'bankCity',
                        country: '',
                    }}
                    forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                    {...(inputComponent === TextInput ? getTextInputAutocorrectProps() : {})}
                />
            </View>
        );
    });

    return (
        <FormProvider
            formID={ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM}
            submitButtonText={translate(isEditing ? 'common.confirm' : 'common.next')}
            onSubmit={handleSubmit}
            validate={validate}
            style={[styles.mh5, styles.flexGrow1]}
            isSubmitDisabled={!inputs}
            shouldHideFixErrorsAlert={(bankAccountDetailsFields?.length ?? 0) <= 1}
        >
            <>
                <Text style={[styles.textHeadlineLineHeightXXL, styles.mb6]}>{translate('bankInfoStep.whatAreYour')}</Text>
                {corpayFields?.isLoading ? (
                    <View style={[styles.flexGrow4, styles.alignItemsCenter]}>
                        <ActivityIndicator
                            size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE}
                            style={styles.flexGrow1}
                        />
                    </View>
                ) : (
                    inputs
                )}
            </>
        </FormProvider>
    );
}

export default BankAccountDetails;
