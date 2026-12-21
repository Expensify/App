import INPUT_IDS from '@src/types/form/HomeAddressForm';

import type {TupleToUnion} from 'type-fest';

/** The four address parts the address pages track as the user edits AddressForm */
const ADDRESS_PART_INPUT_IDS = [INPUT_IDS.COUNTRY, INPUT_IDS.STATE, INPUT_IDS.CITY, INPUT_IDS.ZIP_POST_CODE] as const;
type AddressPartInputID = TupleToUnion<typeof ADDRESS_PART_INPUT_IDS>;

/**
 * AddressForm reports each input change as an untyped value and key.
 * Returns the change when it is a text value for one of the four address parts.
 */
function getAddressPartChange(value: unknown, key: unknown): {key: AddressPartInputID; value: string} | undefined {
    if (typeof value !== 'string') {
        return undefined;
    }
    const addressPartKey = ADDRESS_PART_INPUT_IDS.find((id) => id === key);
    return addressPartKey ? {key: addressPartKey, value} : undefined;
}

export default getAddressPartChange;
