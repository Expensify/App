import {
    isValidAddress,
    isValidCompanyName,
    isValidEmail,
    isValidPastDate,
    isValidPhoneInternational,
    isValidRegistrationNumber,
    isValidTaxIDEINNumber,
    isValidWebsite,
    isValidZipCodeInternational,
} from '@libs/ValidationUtils';

import CONST from '@src/CONST';
import INPUT_IDS from '@src/types/form/ReimbursementAccountForm';
import type {ReimbursementAccountForm} from '@src/types/form/ReimbursementAccountForm';
import type {Corpay} from '@src/types/onyx/ReimbursementAccount';

import {Str} from 'expensify-common';

import {BUSINESS_ACTIVITY_FIELDS} from './getBusinessActivityAnswers';
import isOtherCorpayPicklistSelection from './isOtherCorpayPicklistSelection';

const BUSINESS_INFO_STEP_KEYS = INPUT_IDS.ADDITIONAL_DATA.CORPAY;

type BusinessInfoData = Pick<
    ReimbursementAccountForm,
    | typeof BUSINESS_INFO_STEP_KEYS.COMPANY_NAME
    | typeof BUSINESS_INFO_STEP_KEYS.COMPANY_WEBSITE
    | typeof BUSINESS_INFO_STEP_KEYS.COMPANY_STREET
    | typeof BUSINESS_INFO_STEP_KEYS.COMPANY_CITY
    | typeof BUSINESS_INFO_STEP_KEYS.COMPANY_POSTAL_CODE
    | typeof BUSINESS_INFO_STEP_KEYS.COMPANY_STATE
    | typeof BUSINESS_INFO_STEP_KEYS.COMPANY_COUNTRY_CODE
    | typeof BUSINESS_INFO_STEP_KEYS.BUSINESS_CONTACT_NUMBER
    | typeof BUSINESS_INFO_STEP_KEYS.BUSINESS_CONFIRMATION_EMAIL
    | typeof BUSINESS_INFO_STEP_KEYS.BUSINESS_REGISTRATION_INCORPORATION_NUMBER
    | typeof BUSINESS_INFO_STEP_KEYS.TAX_ID_EIN_NUMBER
    | typeof BUSINESS_INFO_STEP_KEYS.FORMATION_INCORPORATION_COUNTRY_CODE
    | typeof BUSINESS_INFO_STEP_KEYS.FORMATION_INCORPORATION_STATE
    | typeof BUSINESS_INFO_STEP_KEYS.BUSINESS_CATEGORY
    | typeof BUSINESS_INFO_STEP_KEYS.APPLICANT_TYPE_ID
    | typeof BUSINESS_INFO_STEP_KEYS.ANNUAL_VOLUME
    | typeof BUSINESS_INFO_STEP_KEYS.TRADE_VOLUME
    | typeof BUSINESS_INFO_STEP_KEYS.SOURCE_OF_FUNDS
    | typeof BUSINESS_INFO_STEP_KEYS.OTHER_SOURCE_OF_FUNDS
    | typeof BUSINESS_INFO_STEP_KEYS.OTHER_BUSINESS_LEGAL_STRUCTURE
    | typeof BUSINESS_INFO_STEP_KEYS.NUMBER_OF_MONTHLY_TRANSACTION
    | typeof BUSINESS_INFO_STEP_KEYS.EXPECTED_FREQUENCY_OF_TRANSACTIONS
    | typeof BUSINESS_INFO_STEP_KEYS.CLIENT_INTENDS_TO_USE_CORPAY_ACCOUNT_TO
    | typeof BUSINESS_INFO_STEP_KEYS.DBA_OR_REGISTERED_TRADE_NAME
    | typeof BUSINESS_INFO_STEP_KEYS.DATE_OF_INCORPORATION
>;
type BusinessCountry = ReimbursementAccountForm[typeof BUSINESS_INFO_STEP_KEYS.COMPANY_COUNTRY_CODE];

function isMissingValidCompanyName(companyName: string) {
    return companyName === '' || !isValidCompanyName(companyName);
}

function isMissingValidWebsite(website: string) {
    return website === '' || !isValidWebsite(Str.sanitizeURL(website, CONST.COMPANY_WEBSITE_DEFAULT_SCHEME));
}

function isMissingValidAddress(street: string, city: string, postalCode: string, state: string, country: string) {
    return (
        street === '' ||
        city === '' ||
        postalCode === '' ||
        country === '' ||
        ((country === CONST.COUNTRY.US || country === CONST.COUNTRY.CA) && state === '') ||
        (country === '' && state === '') ||
        !isValidAddress(street) ||
        (country === CONST.COUNTRY.US && !isValidZipCodeInternational(postalCode))
    );
}

function isMissingValidBusinessContactInformation(contactNumber: string, contactEmail: string) {
    return contactNumber === '' || contactEmail === '' || !isValidPhoneInternational(contactNumber) || !isValidEmail(contactEmail);
}

function isMissingValidRegistrationNumber(registrationNumber: string, country: BusinessCountry) {
    return registrationNumber === '' || !isValidRegistrationNumber(registrationNumber, country);
}

function isMissingValidTaxIDEINNumber(taxIDEINNumber: string, country: BusinessCountry) {
    return taxIDEINNumber === '' || !isValidTaxIDEINNumber(taxIDEINNumber, country);
}

/**
 * Returns the initial subStep for the Business info step based on already existing data
 */
function getInitialSubStepForBusinessInfoStep(data: BusinessInfoData, isAustralianBusiness = false, activityAnswers: Partial<Corpay> = {}): number {
    if (isMissingValidCompanyName(data[BUSINESS_INFO_STEP_KEYS.COMPANY_NAME])) {
        return 0;
    }

    if (isMissingValidWebsite(data[BUSINESS_INFO_STEP_KEYS.COMPANY_WEBSITE])) {
        return 1;
    }

    if (
        isMissingValidAddress(
            data[BUSINESS_INFO_STEP_KEYS.COMPANY_STREET],
            data[BUSINESS_INFO_STEP_KEYS.COMPANY_CITY],
            data[BUSINESS_INFO_STEP_KEYS.COMPANY_POSTAL_CODE],
            data[BUSINESS_INFO_STEP_KEYS.COMPANY_STATE],
            data[BUSINESS_INFO_STEP_KEYS.COMPANY_COUNTRY_CODE],
        )
    ) {
        return 2;
    }

    if (isMissingValidBusinessContactInformation(data[BUSINESS_INFO_STEP_KEYS.BUSINESS_CONTACT_NUMBER], data[BUSINESS_INFO_STEP_KEYS.BUSINESS_CONFIRMATION_EMAIL])) {
        return 3;
    }

    if (isMissingValidRegistrationNumber(data[BUSINESS_INFO_STEP_KEYS.BUSINESS_REGISTRATION_INCORPORATION_NUMBER], data[BUSINESS_INFO_STEP_KEYS.COMPANY_COUNTRY_CODE])) {
        return 4;
    }

    if (isMissingValidTaxIDEINNumber(data[BUSINESS_INFO_STEP_KEYS.TAX_ID_EIN_NUMBER], data[BUSINESS_INFO_STEP_KEYS.COMPANY_COUNTRY_CODE])) {
        return 5;
    }

    if (
        data[BUSINESS_INFO_STEP_KEYS.FORMATION_INCORPORATION_COUNTRY_CODE] === '' ||
        ((data[BUSINESS_INFO_STEP_KEYS.FORMATION_INCORPORATION_COUNTRY_CODE] === CONST.COUNTRY.US ||
            data[BUSINESS_INFO_STEP_KEYS.FORMATION_INCORPORATION_COUNTRY_CODE] === CONST.COUNTRY.CA) &&
            data[BUSINESS_INFO_STEP_KEYS.FORMATION_INCORPORATION_STATE] === '')
    ) {
        return 6;
    }

    if (data[BUSINESS_INFO_STEP_KEYS.BUSINESS_CATEGORY] === '' || data[BUSINESS_INFO_STEP_KEYS.APPLICANT_TYPE_ID] === '') {
        return 7;
    }

    if (data[BUSINESS_INFO_STEP_KEYS.ANNUAL_VOLUME] === '') {
        return 8;
    }

    if (data[BUSINESS_INFO_STEP_KEYS.TRADE_VOLUME] === '') {
        return 9;
    }

    if (
        isAustralianBusiness &&
        (!data[BUSINESS_INFO_STEP_KEYS.SOURCE_OF_FUNDS] ||
            !data[BUSINESS_INFO_STEP_KEYS.EXPECTED_FREQUENCY_OF_TRANSACTIONS] ||
            !data[BUSINESS_INFO_STEP_KEYS.CLIENT_INTENDS_TO_USE_CORPAY_ACCOUNT_TO] ||
            !Number.isSafeInteger(Number(data[BUSINESS_INFO_STEP_KEYS.NUMBER_OF_MONTHLY_TRANSACTION])) ||
            Number(data[BUSINESS_INFO_STEP_KEYS.NUMBER_OF_MONTHLY_TRANSACTION]) < 0 ||
            !data[BUSINESS_INFO_STEP_KEYS.NUMBER_OF_MONTHLY_TRANSACTION] ||
            (isOtherCorpayPicklistSelection(data[BUSINESS_INFO_STEP_KEYS.SOURCE_OF_FUNDS], 'SOURCE_OF_FUNDS') && !data[BUSINESS_INFO_STEP_KEYS.OTHER_SOURCE_OF_FUNDS]) ||
            (isOtherCorpayPicklistSelection(data[BUSINESS_INFO_STEP_KEYS.APPLICANT_TYPE_ID], 'APPLICANT_TYPE') && !data[BUSINESS_INFO_STEP_KEYS.OTHER_BUSINESS_LEGAL_STRUCTURE]))
    ) {
        return 10;
    }

    if (isAustralianBusiness && (data[BUSINESS_INFO_STEP_KEYS.DBA_OR_REGISTERED_TRADE_NAME] === '' || !isValidPastDate(data[BUSINESS_INFO_STEP_KEYS.DATE_OF_INCORPORATION]))) {
        return 11;
    }

    if (isAustralianBusiness && BUSINESS_ACTIVITY_FIELDS.some(({inputID}) => typeof activityAnswers[inputID] !== 'boolean')) {
        return 12;
    }

    return 13;
}

export default getInitialSubStepForBusinessInfoStep;
