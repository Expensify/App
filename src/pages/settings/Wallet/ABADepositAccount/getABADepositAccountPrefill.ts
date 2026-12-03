import {getCountryCode} from '@libs/CountryUtils';
import {getCurrentAddress, getStreetLines} from '@libs/PersonalDetailsUtils';

import CONST from '@src/CONST';
import INPUT_IDS from '@src/types/form/ABADepositAccountForm';
import type {PrivatePersonalDetails} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

type ABADepositAccountPrefill = {
    [INPUT_IDS.FIRST_NAME]?: string;
    [INPUT_IDS.LAST_NAME]?: string;
    [INPUT_IDS.BILLING_ADDRESS]?: string;
    [INPUT_IDS.CITY]?: string;
};

/**
 * The account holder details the user already saved, as starting values for the ABA deposit account form.
 * The billing address only searches Australian addresses, so a saved address in another country is left out.
 */
function getABADepositAccountPrefill(privatePersonalDetails: OnyxEntry<PrivatePersonalDetails>): ABADepositAccountPrefill {
    const address = getCurrentAddress(privatePersonalDetails);
    const isAustralianAddress = getCountryCode(address?.country || undefined) === CONST.COUNTRY.AU;
    const [street1, street2] = getStreetLines(address?.street);

    return {
        [INPUT_IDS.FIRST_NAME]: privatePersonalDetails?.legalFirstName,
        [INPUT_IDS.LAST_NAME]: privatePersonalDetails?.legalLastName,
        [INPUT_IDS.BILLING_ADDRESS]: isAustralianAddress ? [street1, address?.street2 ?? street2].filter(Boolean).join(', ') : undefined,
        [INPUT_IDS.CITY]: isAustralianAddress ? address?.city : undefined,
    };
}

export default getABADepositAccountPrefill;
export type {ABADepositAccountPrefill};
