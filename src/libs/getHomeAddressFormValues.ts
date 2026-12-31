/** The bank account flows save an address under the bank account form's field names, while their address step uses the home address form's. */
import type {PersonalBankAccountForm} from '@src/types/form/PersonalBankAccountForm';

function getHomeAddressFormValues({addressStreet, addressStreet2, addressCity, addressState, addressZipCode}: Partial<PersonalBankAccountForm>) {
    return {
        addressLine1: addressStreet,
        addressLine2: addressStreet2,
        city: addressCity,
        state: addressState,
        zipPostCode: addressZipCode,
    };
}

export default getHomeAddressFormValues;
