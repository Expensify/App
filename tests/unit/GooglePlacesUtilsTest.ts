/* eslint-disable @typescript-eslint/naming-convention */
import * as GooglePlacesUtils from '@src/libs/GooglePlacesUtils';
import type {AddressComponent, AddressTerm, FieldsToExtract} from '@src/libs/GooglePlacesUtils';

const standardObjectToFind: FieldsToExtract = {
    sublocality: 'long_name',
    administrative_area_level_1: 'short_name',
    postal_code: 'long_name',
    'does-not-exist': 'long_name',
};

const objectWithCountryToFind: FieldsToExtract = {
    sublocality: 'long_name',
    administrative_area_level_1: 'short_name',
    postal_code: 'long_name',
    'does-not-exist': 'long_name',
    country: 'long_name',
};

const addressComponents: AddressComponent[] = [
    {
        long_name: 'Bushwick',
        short_name: 'Bushwick',
        types: ['neighborhood', 'political'],
    },
    {
        long_name: 'Brooklyn',
        short_name: 'Brooklyn',
        types: ['sublocality_level_1', 'sublocality', 'political'],
    },
    {
        long_name: 'New York',
        short_name: 'NY',
        types: ['administrative_area_level_1', 'political'],
    },
    {
        long_name: 'United States',
        short_name: 'US',
        types: ['country', 'political'],
    },
    {
        long_name: '11206',
        short_name: '11206',
        types: ['postal_code'],
    },
];

const autoCompleteTerms: AddressTerm[] = [{value: 'Bangladesh Border Road'}, {value: 'Bangladesh'}];

describe('GooglePlacesUtilsTest', () => {
    describe('getAddressComponents', () => {
        it('should find address components by type', () => {
            expect(GooglePlacesUtils.getAddressComponents(addressComponents, {sublocality: 'long_name'})).toStrictEqual({sublocality: 'Brooklyn'});
            expect(GooglePlacesUtils.getAddressComponents(addressComponents, {administrative_area_level_1: 'short_name'})).toStrictEqual({administrative_area_level_1: 'NY'});
            expect(GooglePlacesUtils.getAddressComponents(addressComponents, {postal_code: 'long_name'})).toStrictEqual({postal_code: '11206'});
            expect(GooglePlacesUtils.getAddressComponents(addressComponents, {'does-not-exist': 'long_name'})).toStrictEqual({'does-not-exist': ''});
            expect(GooglePlacesUtils.getAddressComponents(addressComponents, standardObjectToFind)).toStrictEqual({
                sublocality: 'Brooklyn',
                administrative_area_level_1: 'NY',
                postal_code: '11206',
                'does-not-exist': '',
            });
        });
    });
    describe('getAddressComponentsWithCountry', () => {
        it('should find address components by type', () => {
            expect(GooglePlacesUtils.getAddressComponents(addressComponents, {sublocality: 'long_name'})).toStrictEqual({sublocality: 'Brooklyn'});
            expect(GooglePlacesUtils.getAddressComponents(addressComponents, {administrative_area_level_1: 'short_name'})).toStrictEqual({administrative_area_level_1: 'NY'});
            expect(GooglePlacesUtils.getAddressComponents(addressComponents, {postal_code: 'long_name'})).toStrictEqual({postal_code: '11206'});
            expect(GooglePlacesUtils.getAddressComponents(addressComponents, {'does-not-exist': 'long_name'})).toStrictEqual({'does-not-exist': ''});
            expect(GooglePlacesUtils.getAddressComponents(addressComponents, {country: 'long_name'})).toStrictEqual({country: 'United States'});
            expect(GooglePlacesUtils.getAddressComponents(addressComponents, objectWithCountryToFind)).toStrictEqual({
                sublocality: 'Brooklyn',
                administrative_area_level_1: 'NY',
                postal_code: '11206',
                'does-not-exist': '',
                country: 'United States',
            });
        });
    });
    describe('getPlaceAutocompleteTerms', () => {
        it('should find auto complete terms', () => {
            expect(GooglePlacesUtils.getPlaceAutocompleteTerms(autoCompleteTerms)).toStrictEqual({
                country: 'Bangladesh',
                state: 'Bangladesh Border Road',
                city: '',
                street: '',
            });
        });
    });
    describe('getAdrAddressValue', () => {
        const hongKongAdrAddress =
            '<span class="street-address">18 Salisbury Rd</span>, <span class="locality">Tsim Sha Tsui</span>, <span class="region">Kowloon</span>, <span class="country-name">Hong Kong</span>';

        it('should find the locality and street address of a Hong Kong place', () => {
            // Given the adr_address of a Hong Kong place, which has no locality, postal_town or sublocality address component
            // When reading the values Google tagged as locality and street address
            // Then the district and the street are returned, so the city is not guessed from the autocomplete terms
            expect(GooglePlacesUtils.getAdrAddressValue(hongKongAdrAddress, 'locality')).toBe('Tsim Sha Tsui');
            expect(GooglePlacesUtils.getAdrAddressValue(hongKongAdrAddress, 'street-address')).toBe('18 Salisbury Rd');
        });

        it('should decode HTML entities in the value', () => {
            // Given an adr_address where Google encoded the apostrophes, as it does for King's Park in Hong Kong
            const kingsParkAdrAddress = '<span class="street-address">King&#39;s Park Rise</span>, <span class="locality">King&#39;s Park</span>, <span class="region">Kowloon</span>';

            // When reading the locality and street address
            // Then the plain text is returned, because the values fill plain text inputs
            expect(GooglePlacesUtils.getAdrAddressValue(kingsParkAdrAddress, 'locality')).toBe("King's Park");
            expect(GooglePlacesUtils.getAdrAddressValue(kingsParkAdrAddress, 'street-address')).toBe("King's Park Rise");
        });

        it('should return an empty string when the value is missing', () => {
            // Given an adr_address without a locality, or no adr_address at all
            // When reading the locality
            // Then an empty string is returned so callers can fall through to their next source
            expect(GooglePlacesUtils.getAdrAddressValue('<span class="country-name">Hong Kong</span>', 'locality')).toBe('');
            expect(GooglePlacesUtils.getAdrAddressValue(undefined, 'locality')).toBe('');
        });
    });
});
