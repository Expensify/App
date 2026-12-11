import AddressSearch from '@components/AddressSearch';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxKeys, FormOnyxValues} from '@components/Form/types';
import FSClassView from '@components/FSClassView';
import PushRowWithModal from '@components/PushRowWithModal';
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

import {setDraftValues} from '@userActions/FormActions';

import CONST from '@src/CONST';
import type {Country} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReimbursementAccountForm} from '@src/types/form/ReimbursementAccountForm';
import INPUT_IDS from '@src/types/form/ReimbursementAccountForm';
import type {CorpayFormField} from '@src/types/onyx';

import {SafeString} from 'expensify-common';
import React, {useState} from 'react';
import {View} from 'react-native';

const {ACCOUNT_HOLDER_COUNTRY} = INPUT_IDS.ADDITIONAL_DATA.CORPAY;
const {COUNTRY, ACCOUNT_HOLDER_NAME, ACCOUNT_HOLDER_REGION} = INPUT_IDS.ADDITIONAL_DATA;

function getInputComponent(field: CorpayFormField) {
    if (CONST.CORPAY_FIELDS.SPECIAL_LIST_ADDRESS_KEYS.includes(field.id)) {
        return AddressSearch;
    }
    return TextInput;
}

function AccountHolderDetails({onNext, isEditing, corpayFields, accountHolderCountry, onAccountHolderCountryChange}: BankInfoSubStepProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();

    const accountHolderDetailsFields = corpayFields?.formFields?.filter((field) => field.id.includes(CONST.NON_USD_BANK_ACCOUNT.BANK_INFO_STEP_ACCOUNT_HOLDER_KEY_PREFIX));
    const fieldIds = accountHolderDetailsFields?.map((field) => field.id);

    const subStepKeys = accountHolderDetailsFields?.reduce(
        (acc, field) => {
            acc[field.id as keyof ReimbursementAccountForm] = field.id as keyof ReimbursementAccountForm;
            return acc;
        },
        {} as Record<keyof ReimbursementAccountForm, keyof ReimbursementAccountForm>,
    );

    const [reimbursementAccount] = useOnyx(ONYXKEYS.REIMBURSEMENT_ACCOUNT);
    const [reimbursementAccountDraft] = useOnyx(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM_DRAFT);
    const defaultValues = getBankInfoStepValues(subStepKeys ?? {}, reimbursementAccountDraft, reimbursementAccount);
    const defaultBankAccountCountry = reimbursementAccount?.achData?.[COUNTRY] ?? reimbursementAccountDraft?.[COUNTRY] ?? '';
    const holderCountry = accountHolderCountry || defaultValues[ACCOUNT_HOLDER_COUNTRY] || defaultBankAccountCountry;
    const [holderRegionOverride, setHolderRegion] = useState<string>();
    const holderRegion = holderRegionOverride ?? SafeString(defaultValues[ACCOUNT_HOLDER_REGION]);

    const changeHolderCountry = (value: string) => {
        if (value === holderCountry || !Object.hasOwn(CONST.ALL_COUNTRIES, value)) {
            return;
        }
        setHolderRegion('');
        if (!isEditing) {
            setDraftValues(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {[ACCOUNT_HOLDER_REGION]: ''});
        }
        onAccountHolderCountryChange?.(value as Country | '');
    };

    const handleSubmit = useReimbursementAccountStepFormSubmit({
        fieldIds: fieldIds as Array<FormOnyxKeys<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>>,
        onNext,
        shouldSaveDraft: true,
    });

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM> => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM> = {};

        if (accountHolderDetailsFields) {
            for (const field of accountHolderDetailsFields) {
                const fieldID = field.id as keyof FormOnyxValues<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>;

                if (field.isRequired && !values[fieldID]) {
                    errors[fieldID] = translate('common.error.fieldRequired');
                }

                for (const rule of field.validationRules) {
                    if (!rule.regEx) {
                        continue;
                    }

                    if (new RegExp(rule.regEx).test(values[fieldID] ? SafeString(values[fieldID]) : '')) {
                        continue;
                    }

                    errors[fieldID] = rule.errorMessage;
                }
            }
        }

        return errors;
    };

    const inputs = accountHolderDetailsFields?.map((field) => {
        const fieldID = field.id as keyof typeof defaultValues;
        if (field.id === ACCOUNT_HOLDER_COUNTRY) {
            return (
                <FSClassView
                    style={[styles.mb6, styles.mhn5]}
                    key={field.id}
                    forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                >
                    <InputWrapper
                        InputComponent={PushRowWithModal}
                        valueType="string"
                        optionsList={CONST.ALL_COUNTRIES}
                        description={field.label}
                        shouldSaveDraft={!isEditing}
                        value={holderCountry}
                        disabled={corpayFields?.isLoading}
                        onValueChange={changeHolderCountry}
                        modalHeaderTitle={translate('countryStep.selectCountry')}
                        searchInputTitle={translate('countryStep.findCountry')}
                        inputID={field.id}
                        forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                    />
                </FSClassView>
            );
        }

        if (field.valueSet !== undefined) {
            return getInputForValueSet(field, SafeString(defaultValues[fieldID]), isEditing, styles, {
                disabled: corpayFields?.isLoading,
                ...(field.id === ACCOUNT_HOLDER_REGION ? {value: holderRegion, onValueChange: setHolderRegion} : {}),
            });
        }

        const inputComponent = getInputComponent(field);
        return (
            <View
                style={styles.mb6}
                key={field.id}
            >
                <InputWrapper
                    InputComponent={inputComponent}
                    valueType="string"
                    inputID={field.id}
                    label={field.label}
                    aria-label={field.label}
                    role={CONST.ROLE.PRESENTATION}
                    defaultValue={SafeString(defaultValues[fieldID])}
                    {...(field.id === ACCOUNT_HOLDER_REGION ? {value: holderRegion} : {})}
                    onValueChange={(value, key) => {
                        if (key === ACCOUNT_HOLDER_COUNTRY) {
                            changeHolderCountry(value);
                        } else if (key === ACCOUNT_HOLDER_REGION) {
                            setHolderRegion(value);
                        }
                    }}
                    shouldSaveDraft={!isEditing}
                    limitSearchesToCountry={holderCountry}
                    renamedInputKeys={{
                        street: 'accountHolderAddress1',
                        city: 'accountHolderCity',
                        country: 'accountHolderCountry',
                    }}
                    hint={field.id === ACCOUNT_HOLDER_NAME ? translate('bankInfoStep.accountHolderNameDescription') : undefined}
                    forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                    sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.CORPAY_HOLDER_FIELD}
                    {...(inputComponent === TextInput ? getTextInputAutocorrectProps() : {})}
                />
            </View>
        );
    });

    return (
        <FormProvider
            formID={ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM}
            submitButtonText={translate(isEditing ? 'common.confirm' : 'common.next')}
            validate={validate}
            onSubmit={handleSubmit}
            style={[styles.mh5, styles.flexGrow1]}
            shouldHideFixErrorsAlert={(accountHolderDetailsFields?.length ?? 0) <= 1}
            isSubmitDisabled={!accountHolderDetailsFields?.length || corpayFields?.isLoading}
            isLoading={corpayFields?.isLoading}
        >
            <View>
                <Text style={[styles.textHeadlineLineHeightXXL, styles.mb6]}>{translate('bankInfoStep.whatAreYour')}</Text>
                {inputs}
            </View>
        </FormProvider>
    );
}

export default AccountHolderDetails;
