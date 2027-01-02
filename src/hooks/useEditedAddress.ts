import getAddressPartChange from '@libs/AddressUtils';
import {getCountryCode} from '@libs/CountryUtils';

import type {Country} from '@src/CONST';
import INPUT_IDS from '@src/types/form/HomeAddressForm';

import {useState} from 'react';

type AddressParts = {
    country?: Country | '';
    state?: string;
    city?: string;
    zip?: string;
};

/**
 * The state of a page that edits a stored address with AddressForm. The parts that the user hasn't edited follow the stored address, which can
 * arrive or change while the page is open, so that Save doesn't write an old part back.
 */
function useEditedAddress(storedAddress: AddressParts) {
    // Another country or state also counts as an edit of the city and zip, so those of the stored address aren't combined with it
    const [editedParts, setEditedParts] = useState<AddressParts>({});
    const {country, state, city, zip} = {...storedAddress, ...editedParts};

    const onAddressChanged = (value: unknown, key: unknown) => {
        const change = getAddressPartChange(value, key);
        if (!change) {
            return;
        }
        if (change.key === INPUT_IDS.COUNTRY) {
            if (change.value !== country) {
                setEditedParts({country: getCountryCode(change.value) ?? '', state: '', city: '', zip: ''});
            }
            return;
        }
        if (change.key === INPUT_IDS.STATE) {
            setEditedParts((prevParts) => ({...prevParts, state: change.value, city: '', zip: ''}));
            return;
        }
        if (change.key === INPUT_IDS.CITY) {
            setEditedParts((prevParts) => ({...prevParts, city: change.value}));
            return;
        }
        setEditedParts((prevParts) => ({...prevParts, zip: change.value}));
    };

    const followedInputIDs: string[] = [INPUT_IDS.ADDRESS_LINE_1, INPUT_IDS.ADDRESS_LINE_2];
    if (editedParts.city === undefined) {
        followedInputIDs.push(INPUT_IDS.CITY);
    }
    if (editedParts.zip === undefined) {
        followedInputIDs.push(INPUT_IDS.ZIP_POST_CODE);
    }

    return {country, state, city, zip, onAddressChanged, followedInputIDs};
}

export default useEditedAddress;
