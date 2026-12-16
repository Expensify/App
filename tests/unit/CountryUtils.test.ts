import {getCountryCode, normalizeCountryCode, resolveStateCode, toCountryCode} from '@libs/CountryUtils';

import STATES_BY_COUNTRY from '@src/CONST/STATES_BY_COUNTRY';
import type {Address} from '@src/types/onyx/PrivatePersonalDetails';

describe('CountryUtils', () => {
    describe('getCountryCode', () => {
        it('should return the same value if it is already a valid country code', () => {
            expect(getCountryCode('US')).toBe('US');
            expect(getCountryCode('CA')).toBe('CA');
            expect(getCountryCode('GB')).toBe('GB');
            expect(getCountryCode('EG')).toBe('EG');
        });

        it('should return the country code when given a country name', () => {
            expect(getCountryCode('United States')).toBe('US');
            expect(getCountryCode('Canada')).toBe('CA');
            expect(getCountryCode('United Kingdom')).toBe('GB');
            expect(getCountryCode('Egypt')).toBe('EG');
        });

        it('should return undefined for invalid country names or codes', () => {
            // Given values that are neither a country code nor a country name
            // When they are looked up
            // Then no country is returned, so callers never receive an unknown value typed as a country
            expect(getCountryCode('Invalid Country')).toBeUndefined();
            expect(getCountryCode('XX')).toBeUndefined();
            expect(getCountryCode('123')).toBeUndefined();
            expect(getCountryCode('MISSING TRANSLATION')).toBeUndefined();
            expect(getCountryCode('')).toBeUndefined();
            expect(getCountryCode('constructor')).toBeUndefined();
            expect(getCountryCode('toString')).toBeUndefined();
            expect(getCountryCode(undefined)).toBeUndefined();
        });

        it('should handle edge cases with special characters', () => {
            expect(getCountryCode('Bosnia & Herzegovina')).toBe('BA');
        });

        it('should be case sensitive for country names', () => {
            expect(getCountryCode('united states')).toBeUndefined();
            expect(getCountryCode('UNITED STATES')).toBeUndefined();
            expect(getCountryCode('United States')).toBe('US');
        });

        it('should convert common country names to codes', () => {
            expect(getCountryCode('United States')).toBe('US');
        });

        it('should handle multiple country formats correctly', () => {
            const testCases = [
                {name: 'Afghanistan', code: 'AF'},
                {name: 'Australia', code: 'AU'},
                {name: 'Brazil', code: 'BR'},
                {name: 'China', code: 'CN'},
                {name: 'France', code: 'FR'},
                {name: 'Germany', code: 'DE'},
                {name: 'India', code: 'IN'},
                {name: 'Japan', code: 'JP'},
                {name: 'Mexico', code: 'MX'},
                {name: 'Russia', code: 'RU'},
            ];

            for (const {name, code} of testCases) {
                expect(getCountryCode(name)).toBe(code);
                expect(getCountryCode(code)).toBe(code);
            }
        });
    });

    describe('normalizeCountryCode', () => {
        it('should return undefined when data is undefined', () => {
            expect(normalizeCountryCode(undefined)).toBeUndefined();
        });

        it('should return data unchanged when country field is missing', () => {
            const data = {street: '123 Main St', city: 'New York', state: 'NY'};
            expect(normalizeCountryCode(data)).toEqual(data);
        });

        it('should return data unchanged when country is undefined', () => {
            const data = {street: '123 Main St', city: 'New York', state: 'NY', country: undefined};
            expect(normalizeCountryCode(data)).toEqual(data);
        });

        it('should convert country name to country code', () => {
            const data = {street: '123 Main St', city: 'New York', state: 'NY', country: 'United States'};
            // @ts-expect-error - Legacy addresses can contain country names before normalization.
            const result = normalizeCountryCode(data);
            expect(result).toEqual({street: '123 Main St', city: 'New York', state: 'NY', country: 'US'});
        });

        it('should preserve country code if already a valid code', () => {
            const data: Address = {street: '456 Oak Ave', city: 'Toronto', state: 'ON', country: 'CA'};
            const result = normalizeCountryCode(data);
            expect(result).toEqual({street: '456 Oak Ave', city: 'Toronto', state: 'ON', country: 'CA'});
        });

        it('should handle multiple country name conversions', () => {
            const testCases = [
                {input: 'United States', expected: 'US'},
                {input: 'Canada', expected: 'CA'},
                {input: 'United Kingdom', expected: 'GB'},
                {input: 'Germany', expected: 'DE'},
                {input: 'France', expected: 'FR'},
                {input: 'Japan', expected: 'JP'},
                {input: 'Australia', expected: 'AU'},
            ];

            for (const {input, expected} of testCases) {
                const data = {street: '789 Test St', city: 'Test City', country: input};
                // @ts-expect-error - Legacy addresses can contain country names before normalization.
                const result = normalizeCountryCode(data);
                expect(result?.country).toBe(expected);
            }
        });

        it('should preserve invalid country values', () => {
            const data = {street: '789 Test St', city: 'Test City', country: 'Invalid Country'};
            // @ts-expect-error - This deliberately exercises an invalid country value.
            const result = normalizeCountryCode(data);
            expect(result).toEqual({street: '789 Test St', city: 'Test City', country: 'Invalid Country'});
        });

        it('should handle special characters in country names', () => {
            const data = {street: '123 Main St', city: 'Sarajevo', country: 'Bosnia & Herzegovina'};
            // @ts-expect-error - Legacy addresses can contain country names before normalization.
            const result = normalizeCountryCode(data);
            expect(result).toEqual({street: '123 Main St', city: 'Sarajevo', country: 'BA'});
        });

        it('should be case sensitive when normalizing country names', () => {
            const dataLowerCase = {street: '789 Test St', city: 'Test City', country: 'united states'};
            const dataUpperCase = {street: '789 Test St', city: 'Test City', country: 'UNITED STATES'};
            const dataProperCase = {street: '789 Test St', city: 'Test City', country: 'United States'};

            // @ts-expect-error - Legacy addresses can contain country names before normalization.
            expect(normalizeCountryCode(dataLowerCase)).toEqual({street: '789 Test St', city: 'Test City', country: 'united states'});
            // @ts-expect-error - Legacy addresses can contain country names before normalization.
            expect(normalizeCountryCode(dataUpperCase)).toEqual({street: '789 Test St', city: 'Test City', country: 'UNITED STATES'});
            // @ts-expect-error - Legacy addresses can contain country names before normalization.
            expect(normalizeCountryCode(dataProperCase)).toEqual({street: '789 Test St', city: 'Test City', country: 'US'});
        });

        it('should preserve all other fields in the data object', () => {
            const data = {
                street: '123 Main St',
                city: 'Los Angeles',
                state: 'CA',
                zipCode: '90001',
                country: 'United States',
            };
            // @ts-expect-error - Legacy addresses can contain country names before normalization.
            const result = normalizeCountryCode(data);
            expect(result).toEqual({
                street: '123 Main St',
                city: 'Los Angeles',
                state: 'CA',
                zipCode: '90001',
                country: 'US',
            });
        });

        it('should handle MISSING TRANSLATION value', () => {
            const data = {street: '789 Test St', city: 'Test City', country: 'MISSING TRANSLATION'};
            // @ts-expect-error - This deliberately exercises a missing translation value.
            const result = normalizeCountryCode(data);
            expect(result).toEqual({street: '789 Test St', city: 'Test City', country: 'MISSING TRANSLATION'});
        });
    });

    describe('resolveStateCode', () => {
        it('turns a full US state name into its code, whatever the case', () => {
            // Given a stored address that names its state in full
            // When the state is resolved for the state picker
            // Then the picker gets the 2-letter code it lists states by
            expect(resolveStateCode('California')).toBe('CA');
            expect(resolveStateCode('new york')).toBe('NY');
        });

        it('keeps a code, an empty value and a name it does not know as they are', () => {
            // Given states that are already codes, missing, or unknown
            // When they are resolved
            // Then they come back unchanged, so the caller decides what to do with an unknown name
            expect(resolveStateCode('TX')).toBe('TX');
            expect(resolveStateCode('')).toBe('');
            expect(resolveStateCode('Ontario')).toBe('Ontario');
        });

        it('turns a full name into its code from the state list it is given', () => {
            // Given the Australian state list and a stored address that names its state in full
            // When the state is resolved against that list
            // Then the picker gets the code it lists that state by
            expect(resolveStateCode('new south wales', STATES_BY_COUNTRY.AU)).toBe('NSW');
        });
    });

    describe('toCountryCode', () => {
        it('returns a valid ISO country code unchanged', () => {
            // Given known ISO country codes stored in a form draft
            // When narrowed to a Country value
            // Then each valid code is preserved
            expect(toCountryCode('US')).toBe('US');
            expect(toCountryCode('GB')).toBe('GB');
        });

        it('returns an empty string for unknown strings, non-strings, and undefined', () => {
            // Given draft values that are not valid ISO country codes (unknown strings, prototype keys, non-strings, or undefined)
            // When narrowed to a Country value
            // Then an empty string is returned so callers only receive a valid Country or ''
            expect(toCountryCode('Invalid Country')).toBe('');
            expect(toCountryCode('United States')).toBe('');
            expect(toCountryCode('XX')).toBe('');
            expect(toCountryCode('')).toBe('');
            expect(toCountryCode('toString')).toBe('');
            expect(toCountryCode(123)).toBe('');
            expect(toCountryCode({})).toBe('');
            expect(toCountryCode([])).toBe('');
            expect(toCountryCode(null)).toBe('');
            expect(toCountryCode(undefined)).toBe('');
        });
    });
});
