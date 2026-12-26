/** The Wallet starts the update flow's forms from these values and its discard guard compares against them, so both have to read the bank account the same way. */
import type {PersonalBankAccountForm} from '@src/types/form/PersonalBankAccountForm';
import type {BankAccountAdditionalData} from '@src/types/onyx/BankAccount';

import {getStreetLines} from './PersonalDetailsUtils';

/** Fields the bank account lacks stay undefined, so the forms fill them from the user's private personal details */
function getBankAccountPersonalInfo(additionalData: BankAccountAdditionalData | undefined): Partial<PersonalBankAccountForm> {
    const {addressStreet} = additionalData ?? {};
    // An empty second line is part of a saved street, but without a street it would hide the second line of the user's own address
    const [street1, street2 = ''] = addressStreet ? getStreetLines(addressStreet) : [undefined, undefined];

    return {
        legalFirstName: additionalData?.firstName ?? additionalData?.legalFirstName,
        legalLastName: additionalData?.lastName ?? additionalData?.legalLastName,
        addressStreet: street1,
        addressStreet2: addressStreet ? street2 : undefined,
        addressCity: additionalData?.addressCity,
        addressState: additionalData?.addressState,
        addressZipCode: additionalData?.addressZipCode,
        phoneNumber: additionalData?.companyPhone,
    };
}

export default getBankAccountPersonalInfo;
