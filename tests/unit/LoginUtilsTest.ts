import {
    appendCountryCode,
    formatE164PhoneNumber,
    getEmailDomain,
    getPhoneLogin,
    getPhoneNumberWithoutSpecialChars,
    isDomainPublic,
    isEmailPublicDomain,
    parsePhoneNumberForAddress,
    postSAMLLogin,
    sanitizePhoneOrEmail,
    validateNumber,
} from '@libs/LoginUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

describe('LoginUtils', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.COUNTRY_CODE]: 1,
            },
        });
        return waitForBatchedUpdates();
    });

    afterEach(() => {
        jest.useRealTimers();
        Onyx.clear();
    });
    describe('getPhoneNumberWithoutSpecialChars', () => {
        it('Should return valid phone number', () => {
            const givenPhone = '+12345678901';
            const parsedPhone = getPhoneNumberWithoutSpecialChars(givenPhone);
            expect(parsedPhone).toBe('+12345678901');
        });
        it('Should return valid phone number even if received special chars', () => {
            const givenPhone = '+1(234) 56-7\t8-9 01';
            const parsedPhone = getPhoneNumberWithoutSpecialChars(givenPhone);
            expect(parsedPhone).toBe('+12345678901');
        });
    });
    describe('appendCountryCode', () => {
        it('Should return valid phone number with country code when received a phone with country code', () => {
            const givenPhone = '+12345678901';
            const countryCode = CONST.DEFAULT_COUNTRY_CODE;
            const parsedPhone = appendCountryCode(givenPhone, countryCode);
            expect(parsedPhone).toBe('+12345678901');
        });
        it('Should return valid phone number with country code when received a phone without country code', () => {
            const givenPhone = '2345678901';
            const countryCode = CONST.DEFAULT_COUNTRY_CODE;
            const parsedPhone = appendCountryCode(givenPhone, countryCode);
            expect(parsedPhone).toBe('+12345678901');
        });
    });
    describe('formatE164PhoneNumber', () => {
        it('Should keep the calling code of a number that already has one', () => {
            expect(formatE164PhoneNumber('+442071234567', CONST.DEFAULT_COUNTRY_CODE)).toBe('+442071234567');
        });
        it('Should prepend the country code to a bare US number', () => {
            expect(formatE164PhoneNumber('201 867 5309', CONST.DEFAULT_COUNTRY_CODE)).toBe('+12018675309');
        });
        it('Should prepend the country code to a bare UK number', () => {
            expect(formatE164PhoneNumber('20 7123 4567', 44)).toBe('+442071234567');
        });
        it('Should keep the calling code when it differs from the country code', () => {
            expect(formatE164PhoneNumber('+61255501234', CONST.DEFAULT_COUNTRY_CODE)).toBe('+61255501234');
        });
        it('Should return undefined for a value that is not a phone number', () => {
            expect(formatE164PhoneNumber('abcdefg', CONST.DEFAULT_COUNTRY_CODE)).toBeUndefined();
        });
    });
    describe('parsePhoneNumberForAddress', () => {
        it.each([44, 48, 91, 380])('Should interpret the reported US number using its address instead of IP code %s', (countryCode) => {
            // Given a US address and a location with a different calling code
            // When the reported number is entered without a calling code
            const parsedPhoneNumber = parsePhoneNumberForAddress('9833330123', CONST.COUNTRY.US, countryCode);

            // Then validation and submission agree on the US number
            expect(parsedPhoneNumber.possible).toBe(true);
            expect(parsedPhoneNumber.number?.e164).toBe('+19833330123');
        });
        it('Should recognize legacy address country names', () => {
            // Given an address saved before countries were stored as ISO codes
            // When the number is parsed outside the US
            const parsedPhoneNumber = parsePhoneNumberForAddress('9833330123', 'United States', 91);

            // Then the stored country name still takes precedence over location
            expect(parsedPhoneNumber.possible).toBe(true);
            expect(parsedPhoneNumber.number?.e164).toBe('+19833330123');
        });
        it.each(['', 'Atlantis'])('Should fall back to location for an unusable address country "%s"', (country) => {
            // Given an address without a recognized country
            // When a local UK number is entered
            const parsedPhoneNumber = parsePhoneNumberForAddress('2071234567', country, 44);

            // Then location remains the fallback instead of rejecting the number
            expect(parsedPhoneNumber.possible).toBe(true);
            expect(parsedPhoneNumber.number?.e164).toBe('+442071234567');
        });
        it('Should preserve a national trunk prefix when interpreting a UK number', () => {
            // Given a UK address and an Indian location
            // When the number includes its national trunk prefix
            const parsedPhoneNumber = parsePhoneNumberForAddress('020 7123 4567', CONST.COUNTRY.GB, 91);

            // Then region-aware parsing removes the trunk prefix in E.164 format
            expect(parsedPhoneNumber.possible).toBe(true);
            expect(parsedPhoneNumber.number?.e164).toBe('+442071234567');
        });
        it('Should read a number without a country code as one from the address country', () => {
            // Given a US address entered by someone whose location is Singapore
            const singaporeCountryCode = 65;

            // When they enter a US number without the country code
            const parsedPhoneNumber = parsePhoneNumberForAddress('(585) 752-7441', CONST.COUNTRY.US, singaporeCountryCode);

            // Then it's read as a US number, the same way the admin shipping form reads it
            expect(parsedPhoneNumber.possible).toBe(true);
            expect(parsedPhoneNumber.number?.e164).toBe('+15857527441');
        });
        it('Should use the location country code when there is no address country', () => {
            // Given no address country yet
            // When a number without a country code is entered from the US
            const parsedPhoneNumber = parsePhoneNumberForAddress('201 867 5309', undefined, CONST.DEFAULT_COUNTRY_CODE);

            // Then the location's country code is used
            expect(parsedPhoneNumber.number?.e164).toBe('+12018675309');
        });
        it('Should keep the calling code of a number that already has one', () => {
            // Given a US address
            // When a UK number with its calling code is entered
            const parsedPhoneNumber = parsePhoneNumberForAddress('+442071234567', CONST.COUNTRY.US, CONST.DEFAULT_COUNTRY_CODE);

            // Then the number keeps its own calling code
            expect(parsedPhoneNumber.number?.e164).toBe('+442071234567');
        });
    });
    describe('isEmailPublicDomain', () => {
        it('Should return true if email is from public domain', () => {
            const givenEmail = 'test@gmail.com';
            const parsedEmail = isEmailPublicDomain(givenEmail);
            expect(parsedEmail).toBe(true);
        });
        it('Should return false if email is not from public domain', () => {
            const givenEmail = 'test@test.com';
            const parsedEmail = isEmailPublicDomain(givenEmail);
            expect(parsedEmail).toBe(false);
        });
        it("Should return false if provided string isn't email", () => {
            const givenEmail = 'test';
            const parsedEmail = isEmailPublicDomain(givenEmail);
            expect(parsedEmail).toBe(false);
        });
    });
    describe('validateNumber', () => {
        it("Should return valid phone number with '@expensify.sms' suffix if provided phone number is valid", () => {
            const givenPhone = '+12345678901';
            const parsedPhone = validateNumber(givenPhone);
            expect(parsedPhone).toBe('+12345678901@expensify.sms');
        });
        it('Should return empty string if provided phone number is not valid', () => {
            const givenPhone = '786';
            const parsedPhone = validateNumber(givenPhone);
            expect(parsedPhone).toBe('');
        });
        it('Should return empty string if provided phone number is empty', () => {
            const givenPhone = '';
            const parsedPhone = validateNumber(givenPhone);
            expect(parsedPhone).toBe('');
        });
    });
    describe('getPhoneLogin', () => {
        it('Should return valid phone number with country code if provided phone number is valid and with country code', () => {
            const givenPhone = '+12345678901';
            const countryCode = CONST.DEFAULT_COUNTRY_CODE;
            const parsedPhone = getPhoneLogin(givenPhone, countryCode);
            expect(parsedPhone).toBe('+12345678901');
        });
        it('Should return valid phone number with country code if provided phone number is valid and without country code', () => {
            const givenPhone = '2345678901';
            const countryCode = CONST.DEFAULT_COUNTRY_CODE;
            const parsedPhone = getPhoneLogin(givenPhone, countryCode);
            expect(parsedPhone).toBe('+12345678901');
        });
        it('Should return empty string if provided phone number is empty', () => {
            const givenPhone = '';
            const countryCode = CONST.DEFAULT_COUNTRY_CODE;
            const parsedPhone = getPhoneLogin(givenPhone, countryCode);
            expect(parsedPhone).toBe('');
        });
    });
    describe('isDomainPublic', () => {
        it('Should return true for public domains', () => {
            expect(isDomainPublic('gmail.com')).toBe(true);
            expect(isDomainPublic('yahoo.com')).toBe(true);
            expect(isDomainPublic('hotmail.com')).toBe(true);
        });

        it('Should return false for private/custom domains', () => {
            expect(isDomainPublic('expensify.com')).toBe(false);
            expect(isDomainPublic('customdomain.com')).toBe(false);
            expect(isDomainPublic('test.org')).toBe(false);
        });

        it('Should return false for empty string', () => {
            expect(isDomainPublic('')).toBe(false);
        });

        it('Should handle case sensitivity correctly', () => {
            expect(isDomainPublic('GMAIL.COM')).toBe(false);
            expect(isDomainPublic('Gmail.Com')).toBe(false);
        });
    });

    describe('getEmailDomain', () => {
        it('Should extract domain from valid email addresses', () => {
            expect(getEmailDomain('user@gmail.com')).toBe('gmail.com');
            expect(getEmailDomain('test@example.org')).toBe('example.org');
            expect(getEmailDomain('admin@company.co.uk')).toBe('company.co.uk');
        });

        it('Should handle emails with multiple dots in domain', () => {
            expect(getEmailDomain('user@sub.domain.com')).toBe('sub.domain.com');
        });

        it('Should return lowercase domain', () => {
            expect(getEmailDomain('user@GMAIL.COM')).toBe('gmail.com');
            expect(getEmailDomain('test@Example.ORG')).toBe('example.org');
        });

        it('Should handle emails with uppercase local part', () => {
            expect(getEmailDomain('USER@gmail.com')).toBe('gmail.com');
        });

        it('Should handle invalid email formats gracefully', () => {
            expect(getEmailDomain('email')).toBe('email');
            expect(getEmailDomain('')).toBe('');
            expect(getEmailDomain('@gmail.com')).toBe('gmail.com');
            expect(getEmailDomain('user@')).toBe('');
        });

        it('Should handle emails with special characters', () => {
            expect(getEmailDomain('user+tag@gmail.com')).toBe('gmail.com');
            expect(getEmailDomain('user.name@example.com')).toBe('example.com');
        });
    });

    describe('sanitizePhoneOrEmail', () => {
        it.each([
            ['email without spaces', 'test@example.com', 'test@example.com'],
            ['email with spaces', 'test @example. com', 'test@example.com'],
            ['email with multiple spaces', 'test  @  example  .  com', 'test@example.com'],
            ['email with tabs and spaces', 'test\t@ example .com', 'test@example.com'],
            ['email with uppercase', 'Test@Example.COM', 'test@example.com'],
            ['email with spaces and uppercase', 'Test @Example. COM', 'test@example.com'],
        ])('Should sanitize email - %s', (_description, input, expected) => {
            expect(sanitizePhoneOrEmail(input)).toBe(expected);
        });

        it.each([
            ['phone without spaces', '+12345678901', '+12345678901'],
            ['phone with spaces', '+1 234 567 8901', '+12345678901'],
            ['phone with multiple spaces', '+1  234  567  8901', '+12345678901'],
            ['phone with tabs', '+1\t234\t567\t8901', '+12345678901'],
            ['phone with mixed whitespace', '+1 234\t567  8901', '+12345678901'],
        ])('Should sanitize phone number - %s', (_description, input, expected) => {
            expect(sanitizePhoneOrEmail(input)).toBe(expected);
        });

        it.each([
            ['empty string', '', ''],
            ['string with only spaces', '   ', ''],
            ['string with only tabs', '\t\t\t', ''],
            ['string with mixed whitespace', ' \t \t ', ''],
            ['email with newlines', 'test\n@example.\ncom', 'test@example.com'],
            ['phone with newlines', '+1\n234\n567\n8901', '+12345678901'],
            ['mixed newlines and spaces', 'test \n @example. \n com', 'test@example.com'],
        ])('Should handle edge cases - %s', (_description, input, expected) => {
            expect(sanitizePhoneOrEmail(input)).toBe(expected);
        });
    });

    describe('postSAMLLogin', () => {
        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('returns only the SAML redirect URL when the response JSON contains a string url and extra fields', async () => {
            // Given a successful SAML login response with a redirect URL and extra payload fields in its JSON body
            jest.spyOn(global, 'fetch').mockResolvedValue(
                createMock<Response>({
                    ok: true,
                    json: jest.fn().mockResolvedValue({url: 'https://idp.example.com/sso', jsonCode: 200}),
                }),
            );

            // When posting the SAML login request
            const result = await postSAMLLogin(new FormData());

            // Then only the parsed redirect URL object is returned for the sign-in page
            expect(result).toEqual({url: 'https://idp.example.com/sso'});
        });

        it.each([
            ['non-string url', {url: 123}],
            ['missing url', {}],
            ['null body', null],
        ])('returns undefined when the response JSON has a %s', async (_label, payload) => {
            // Given a 200 response whose JSON body does not carry a string url
            jest.spyOn(global, 'fetch').mockResolvedValue(
                createMock<Response>({
                    ok: true,
                    json: jest.fn().mockResolvedValue(payload),
                }),
            );

            // When posting the SAML login request
            const result = await postSAMLLogin(new FormData());

            // Then undefined is returned so the caller shows the SAML login error instead of redirecting to an invalid value
            expect(result).toBeUndefined();
        });
    });
});
