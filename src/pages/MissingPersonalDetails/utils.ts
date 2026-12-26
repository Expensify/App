import {getCountryCode} from '@libs/CountryUtils';
import {getPrivatePersonalDetailsFormValues} from '@libs/PersonalDetailsUtils';
import {isValidPastDate, meetsMaximumAgeRequirement, meetsMinimumAgeRequirement} from '@libs/ValidationUtils';

import CONST from '@src/CONST';
import type {PersonalDetailsForm} from '@src/types/form';
import INPUT_IDS from '@src/types/form/PersonalDetailsForm';
import type {PrivatePersonalDetails} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

/** Uses Profile's mapping so the confirmation screen and the save see the same values, including `address.street2`. */
function getSubPageValues(privatePersonalDetails: OnyxEntry<PrivatePersonalDetails>, personalDetailsDraft: OnyxEntry<PersonalDetailsForm>): PersonalDetailsForm {
    return getPrivatePersonalDetailsFormValues(privatePersonalDetails, personalDetailsDraft);
}

function getInitialSubPage(values: PersonalDetailsForm, shouldCollectPin = false, pin = '') {
    if (values[INPUT_IDS.LEGAL_FIRST_NAME] === '' || values[INPUT_IDS.LEGAL_LAST_NAME] === '') {
        return CONST.MISSING_PERSONAL_DETAILS.PAGE_NAME.LEGAL_NAME;
    }
    const dobValue = values[INPUT_IDS.DATE_OF_BIRTH];
    if (dobValue === '' || !isValidPastDate(dobValue) || !meetsMaximumAgeRequirement(dobValue) || !meetsMinimumAgeRequirement(dobValue)) {
        return CONST.MISSING_PERSONAL_DETAILS.PAGE_NAME.DATE_OF_BIRTH;
    }
    if (
        values[INPUT_IDS.ADDRESS_LINE_1] === '' ||
        values[INPUT_IDS.CITY] === '' ||
        values[INPUT_IDS.STATE] === '' ||
        values[INPUT_IDS.ZIP_POST_CODE] === '' ||
        values[INPUT_IDS.COUNTRY] === ''
    ) {
        return CONST.MISSING_PERSONAL_DETAILS.PAGE_NAME.ADDRESS;
    }
    if (values[INPUT_IDS.PHONE_NUMBER] === '') {
        return CONST.MISSING_PERSONAL_DETAILS.PAGE_NAME.PHONE_NUMBER;
    }
    if (shouldCollectPin && !pin) {
        return CONST.MISSING_PERSONAL_DETAILS.PAGE_NAME.PIN;
    }
    return CONST.MISSING_PERSONAL_DETAILS.PAGE_NAME.CONFIRM;
}

/**
 * Builds the `PersonalDetailsForm` values used to populate the reveal payload from the
 * stored private details only, and normalizes the country code so legacy "United States"-
 * style data is converted to "US". Intentionally ignores `PERSONAL_DETAILS_FORM_DRAFT` —
 * the reveal flow shouldn't silently submit stale drafts left over from an abandoned
 * Profile > Private edit.
 */
function getNormalizedSubPageValues(privatePersonalDetails: OnyxEntry<PrivatePersonalDetails>): PersonalDetailsForm {
    const values = getSubPageValues(privatePersonalDetails, undefined);
    if (!values[INPUT_IDS.COUNTRY]) {
        return values;
    }
    const normalizedCountry = getCountryCode(values[INPUT_IDS.COUNTRY]);
    if (!normalizedCountry) {
        return values;
    }
    return {...values, [INPUT_IDS.COUNTRY]: normalizedCountry};
}

export {getSubPageValues, getInitialSubPage, getNormalizedSubPageValues};
