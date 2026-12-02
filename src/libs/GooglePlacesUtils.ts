import {Str} from 'expensify-common';

type AddressComponent = {
    // eslint-disable-next-line @typescript-eslint/naming-convention
    long_name: string;
    // eslint-disable-next-line @typescript-eslint/naming-convention
    short_name: string;
    types: string[];
};
type FieldsToExtract = Record<string, Exclude<keyof AddressComponent, 'types'>>;

/**
 * Finds an address component by type, and returns the value associated to key. Each address component object
 * inside the addressComponents array has the following structure:
 * [{
 *   long_name: "New York",
 *   short_name: "New York",
 *   types: [ "locality", "political" ]
 * }]
 */
function getAddressComponents(addressComponents: AddressComponent[], fieldsToExtract: FieldsToExtract): Record<string, string> {
    const result: Record<string, string> = {};
    for (const key of Object.keys(fieldsToExtract)) {
        result[key] = '';
    }

    for (const addressComponent of addressComponents) {
        for (const addressType of addressComponent.types) {
            if (!(addressType in fieldsToExtract) || !(addressType in result && result[addressType] === '')) {
                continue;
            }
            const value = addressComponent[fieldsToExtract[addressType]] ? addressComponent[fieldsToExtract[addressType]] : '';
            result[addressType] = value;
        }
    }
    return result;
}

type AddressTerm = {value: string};
type GetPlaceAutocompleteTermsResultKey = 'country' | 'state' | 'city' | 'street';
type GetPlaceAutocompleteTermsResult = Partial<Record<GetPlaceAutocompleteTermsResultKey, string>>;

/**
 * Finds an address term by type, and returns the value associated to key. Note that each term in the address must
 * conform to the following ORDER: <street, city, state, country>
 */
function getPlaceAutocompleteTerms(addressTerms: AddressTerm[]): GetPlaceAutocompleteTermsResult {
    const fieldsToExtract: GetPlaceAutocompleteTermsResultKey[] = ['country', 'state', 'city', 'street'];
    const result: GetPlaceAutocompleteTermsResult = {};
    for (const [index, fieldToExtract] of fieldsToExtract.entries()) {
        const fieldTermIndex = addressTerms.length - (index + 1);
        result[fieldToExtract] = fieldTermIndex >= 0 ? addressTerms.at(fieldTermIndex)?.value : '';
    }
    return result;
}

type AdrAddressClassName = 'street-address' | 'locality';

/**
 * Finds the value Google tagged with the given class name in a place's adr_address, which is HTML formatted like:
 * <span class="street-address">King&#39;s Park Rise</span>, <span class="locality">King&#39;s Park</span>
 */
function getAdrAddressValue(adrAddress: string | undefined, className: AdrAddressClassName): string {
    return Str.htmlDecode(adrAddress?.match(new RegExp(`<span class="${className}">([^<]*)</span>`))?.[1] ?? '');
}

export {getAddressComponents, getPlaceAutocompleteTerms, getAdrAddressValue};
export type {AddressComponent, FieldsToExtract, AddressTerm};
