import {getAddressPartChange} from '@libs/AddressUtils';

import INPUT_IDS from '@src/types/form/HomeAddressForm';

describe('AddressUtils', () => {
    describe('getAddressPartChange', () => {
        it.each([INPUT_IDS.COUNTRY, INPUT_IDS.STATE, INPUT_IDS.CITY, INPUT_IDS.ZIP_POST_CODE])('returns the change for the %s address part', (key) => {
            // Given a text value that AddressForm reports for one of the four address parts the address pages track
            // When the change is read
            const change = getAddressPartChange('NY', key);

            // Then the page gets the same key and value back, so it can update that part of the address
            expect(change).toEqual({key, value: 'NY'});
        });

        it('keeps an empty value, because clearing a field is a real change', () => {
            // Given AddressForm reports that the country field was cleared
            // When the change is read
            const change = getAddressPartChange('', INPUT_IDS.COUNTRY);

            // Then the empty value is returned, so the page clears the country instead of ignoring the edit
            expect(change).toEqual({key: INPUT_IDS.COUNTRY, value: ''});
        });

        it.each([INPUT_IDS.ADDRESS_LINE_1, INPUT_IDS.ADDRESS_LINE_2, 'lat', undefined])('ignores the %s key, which the address pages do not track', (key) => {
            // Given AddressForm reports a change for a field outside the four tracked address parts
            // When the change is read
            const change = getAddressPartChange('123 Main St', key);

            // Then nothing is returned, so the page leaves its address state alone
            expect(change).toBeUndefined();
        });

        it.each([null, undefined, 1, {country: 'US'}])('ignores a %p value that is not text', (value) => {
            // Given AddressForm reports a value that is not text for a tracked address part
            // When the change is read
            const change = getAddressPartChange(value, INPUT_IDS.CITY);

            // Then nothing is returned, so the page never stores a value that is not text
            expect(change).toBeUndefined();
        });

        it('compares the key without converting it to text', () => {
            // Given a key object whose text form matches a tracked address part
            const keyWithMatchingText = {toString: () => INPUT_IDS.CITY};

            // When the change is read
            const change = getAddressPartChange('Austin', keyWithMatchingText);

            // Then nothing is returned, because only the real field ID counts as that address part
            expect(change).toBeUndefined();
        });
    });
});
