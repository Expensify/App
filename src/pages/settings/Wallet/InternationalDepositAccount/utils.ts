import type {FormOnyxValues} from '@components/Form/types';
import type {LocaleContextProps} from '@components/LocaleContextProvider';

import {shouldSkipCorpayFieldValidation} from '@libs/BankAccountUtils';
import {addErrorMessage} from '@libs/ErrorUtils';
import {getCurrentAddress} from '@libs/PersonalDetailsUtils';

import CONST from '@src/CONST';
import type ONYXKEYS from '@src/ONYXKEYS';
import type {InternationalBankAccountForm} from '@src/types/form';
import INPUT_IDS from '@src/types/form/ReimbursementAccountForm';
import type {BankAccount, BankAccountList, CorpayFields, PrivatePersonalDetails} from '@src/types/onyx';
import type {CorpayFieldsMap} from '@src/types/onyx/CorpayFields';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

import lodashSortBy from 'lodash/sortBy';

import type {CorpayFieldsMapByPage, InternationalBankAccountFormValues} from './types';

function getFieldsMap(corpayFields: OnyxEntry<CorpayFields>): CorpayFieldsMapByPage {
    return (corpayFields?.formFields ?? []).reduce<CorpayFieldsMapByPage>((acc, field) => {
        if (!field.id) {
            return acc;
        }
        if (field.id === CONST.CORPAY_FIELDS.ACCOUNT_TYPE_KEY) {
            acc[CONST.CORPAY_FIELDS.PAGE_NAME.ACCOUNT_TYPE] = {[field.id]: field};
        } else if (CONST.CORPAY_FIELDS.ACCOUNT_HOLDER_FIELDS.includes(field.id)) {
            (acc[CONST.CORPAY_FIELDS.PAGE_NAME.ACCOUNT_HOLDER_DETAILS] ??= {})[field.id] = field;
        } else if (CONST.CORPAY_FIELDS.BANK_INFORMATION_FIELDS.includes(field.id)) {
            (acc[CONST.CORPAY_FIELDS.PAGE_NAME.BANK_INFORMATION] ??= {})[field.id] = field;
        } else {
            (acc[CONST.CORPAY_FIELDS.PAGE_NAME.ACCOUNT_DETAILS] ??= {})[field.id] = field;
        }
        return acc;
    }, {});
}

function getLatestCreatedBankAccount(bankAccountList: OnyxEntry<BankAccountList>): BankAccount | undefined {
    return lodashSortBy(Object.values(bankAccountList ?? {}), 'accountData.created').pop();
}

function getSubstepValues(
    privatePersonalDetails: OnyxEntry<PrivatePersonalDetails>,
    corpayFields: OnyxEntry<CorpayFields>,
    bankAccountList: OnyxEntry<BankAccountList>,
    // A draft holds input values only, never form status such as isLoading or errors
    internationalBankAccountDraft: OnyxEntry<Partial<Record<string, string>>>,
    country: OnyxEntry<string>,
    fieldsMap: CorpayFieldsMapByPage,
): InternationalBankAccountFormValues {
    const address = getCurrentAddress(privatePersonalDetails);
    const personalDetailsFieldMap = fieldsMap[CONST.CORPAY_FIELDS.PAGE_NAME.ACCOUNT_HOLDER_DETAILS];
    const {street} = address ?? {};
    const [street1, street2] = street ? street.split('\n') : [undefined, undefined];
    const firstName = privatePersonalDetails?.legalFirstName ?? '';
    const lastName = privatePersonalDetails?.legalLastName ?? '';
    const fullName = `${firstName} ${lastName}`.trim() ? `${firstName} ${lastName}`.trim() : undefined;
    const latestBankAccount = getLatestCreatedBankAccount(bankAccountList);
    // Copy the draft, and use undefined for each account-holder field below that this country does not use. The saved draft is not changed.
    return {
        ...internationalBankAccountDraft,
        bankCountry: internationalBankAccountDraft?.bankCountry ?? corpayFields?.bankCountry ?? address?.country ?? latestBankAccount?.bankCountry ?? country ?? '',
        bankCurrency: internationalBankAccountDraft?.bankCurrency ?? corpayFields?.bankCurrency,
        accountHolderName: !isEmptyObject(personalDetailsFieldMap?.accountHolderName) ? (internationalBankAccountDraft?.accountHolderName ?? fullName) : undefined,
        accountHolderAddress1: !isEmptyObject(personalDetailsFieldMap?.accountHolderAddress1) ? (internationalBankAccountDraft?.accountHolderAddress1 ?? street1) : undefined,
        accountHolderAddress2: !isEmptyObject(personalDetailsFieldMap?.accountHolderAddress2) ? (internationalBankAccountDraft?.accountHolderAddress2 ?? street2) : undefined,
        accountHolderCity: !isEmptyObject(personalDetailsFieldMap?.accountHolderCity) ? (internationalBankAccountDraft?.accountHolderCity ?? address?.city) : undefined,
        accountHolderCountry: !isEmptyObject(personalDetailsFieldMap?.accountHolderCountry)
            ? (internationalBankAccountDraft?.accountHolderCountry ?? corpayFields?.bankCountry ?? address?.country ?? latestBankAccount?.bankCountry ?? country ?? '')
            : undefined,
        accountHolderPostal: !isEmptyObject(personalDetailsFieldMap?.accountHolderPostal) ? (internationalBankAccountDraft?.accountHolderPostal ?? address?.zip) : undefined,
        accountHolderPhoneNumber: !isEmptyObject(personalDetailsFieldMap?.accountHolderPhoneNumber)
            ? (internationalBankAccountDraft?.accountHolderPhoneNumber ?? privatePersonalDetails?.phoneNumber)
            : undefined,
    };
}

function getInitialPersonalDetailsValues(privatePersonalDetails: OnyxEntry<PrivatePersonalDetails>): InternationalBankAccountForm {
    const address = getCurrentAddress(privatePersonalDetails);
    const {street} = address ?? {};
    const [street1, street2] = street ? street.split('\n') : [undefined, undefined];
    const firstName = privatePersonalDetails?.legalFirstName ?? '';
    const lastName = privatePersonalDetails?.legalLastName ?? '';
    const fullName = `${firstName} ${lastName}`.trim();
    return {
        accountHolderName: fullName,
        accountHolderAddress1: street1 ?? '',
        accountHolderAddress2: street2 ?? '',
        accountHolderCity: address?.city ?? '',
        accountHolderCountry: address?.country ?? '',
        accountHolderPostal: address?.zip ?? '',
        accountHolderPhoneNumber: privatePersonalDetails?.phoneNumber ?? '',
    };
}

function testValidation(values: Partial<InternationalBankAccountForm>, fieldsMap: CorpayFieldsMap = {}) {
    for (const fieldName in fieldsMap) {
        if (!fieldName) {
            continue;
        }
        if (fieldsMap[fieldName].isRequired && (values[fieldName] ?? '') === '') {
            return false;
        }

        if (shouldSkipCorpayFieldValidation(fieldsMap[fieldName], values[fieldName], values.bankCountry)) {
            continue;
        }
        for (const rule of fieldsMap[fieldName].validationRules) {
            const regExpCheck = new RegExp(rule.regEx);
            if (!regExpCheck.test(values[fieldName] ?? '')) {
                return false;
            }
        }
    }
    return true;
}

function getInitialSubstep(values: InternationalBankAccountFormValues, fieldsMap: CorpayFieldsMapByPage) {
    if (values.bankCountry === '' || isEmptyObject(fieldsMap)) {
        return CONST.CORPAY_FIELDS.INDEXES.MAPPING.COUNTRY_SELECTOR;
    }
    if (values.bankCurrency === '' || !testValidation(values, fieldsMap[CONST.CORPAY_FIELDS.PAGE_NAME.ACCOUNT_DETAILS])) {
        return CONST.CORPAY_FIELDS.INDEXES.MAPPING.BANK_ACCOUNT_DETAILS;
    }
    if (!testValidation(values, fieldsMap[CONST.CORPAY_FIELDS.PAGE_NAME.ACCOUNT_TYPE])) {
        return CONST.CORPAY_FIELDS.INDEXES.MAPPING.ACCOUNT_TYPE;
    }
    if (!testValidation(values, fieldsMap[CONST.CORPAY_FIELDS.PAGE_NAME.BANK_INFORMATION])) {
        return CONST.CORPAY_FIELDS.INDEXES.MAPPING.BANK_INFORMATION;
    }
    if (!testValidation(values, fieldsMap[CONST.CORPAY_FIELDS.PAGE_NAME.ACCOUNT_HOLDER_DETAILS])) {
        return CONST.CORPAY_FIELDS.INDEXES.MAPPING.ACCOUNT_HOLDER_INFORMATION;
    }
    return CONST.CORPAY_FIELDS.INDEXES.MAPPING.CONFIRMATION;
}

/**
 * @param bankCountry - country of the bank account being added, since a step's values only hold the inputs on that step
 */
function getValidationErrors(
    values: FormOnyxValues<typeof ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM>,
    fieldsMap: CorpayFieldsMap | undefined,
    translate: LocaleContextProps['translate'],
    bankCountry?: string,
) {
    const errors = {};
    for (const [fieldName, field] of Object.entries(fieldsMap ?? {})) {
        if (field.isRequired && values[fieldName] === '') {
            addErrorMessage(errors, fieldName, translate('common.error.fieldRequired'));
            continue;
        }

        if (shouldSkipCorpayFieldValidation(field, values[fieldName], bankCountry)) {
            continue;
        }
        for (const rule of field.validationRules) {
            const regExpCheck = new RegExp(rule.regEx);
            if (!regExpCheck.test(values[fieldName])) {
                // Corpay's strict SWIFT rule also requires a six-letter prefix, which its message may omit.
                const errorMessage =
                    fieldName === INPUT_IDS.ADDITIONAL_DATA.CORPAY.SWIFT_BIC_CODE && rule.regEx === CONST.CORPAY_FIELDS.STRICT_SWIFT_BIC_REGEX
                        ? translate('addPersonalBankAccount.swiftBicFormatError')
                        : rule.errorMessage;
                addErrorMessage(errors, fieldName, errorMessage);
            }
        }
    }
    return errors;
}

export {getFieldsMap, getSubstepValues, getInitialPersonalDetailsValues, getInitialSubstep, testValidation, getValidationErrors};
