import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import {
    arePersonalDetailsMissing,
    areTravelPersonalDetailsMissing,
    createDisplayName,
    getAccountIDsByLogins,
    getDisplayNameOrYou,
    getEffectiveDisplayName,
    getLoginsFromOnyxUpdates,
    getNewAccountIDsAndLogins,
    getPersonalDetailByEmail,
    getPersonalDetailsListByIDs,
    getPersonalDetailsOnyxDataForOptimisticUsers,
    getPersonalDetailsByIDs,
    getPersonalDetailsFromOnyxUpdates,
    temporaryGetDisplayNameOrDefault,
} from '@libs/PersonalDetailsUtils';
import {generateAccountID} from '@libs/UserUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {InvitedEmailsToAccountIDs, PersonalDetails, PersonalDetailsList} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import {personalDetailsUpdate, setPersonalDetailsList} from '../../utils/PersonalDetailsTestUtils';
import {formatPhoneNumber, translateLocal} from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const mockTranslate = jest.fn((key: string) => {
    if (key === 'common.hidden') {
        return 'Hidden';
    }
    if (key === 'common.you') {
        return 'you';
    }
    return key;
});

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({
        translate: mockTranslate,
    }),
}));

type PersonalDetailsForDisplayName = Pick<PersonalDetails, 'firstName' | 'lastName'> & {
    firstName?: string | null;
    lastName?: string | null;
};

describe('PersonalDetailsUtils', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
        return IntlStore.load(CONST.LOCALES.EN);
    });

    afterEach(() => Onyx.clear());

    describe('getEffectiveDisplayName', () => {
        test('should return undefined when personalDetail is undefined', () => {
            const result = getEffectiveDisplayName(formatPhoneNumber, undefined);
            expect(result).toBeUndefined();
        });

        test('should return undefined when personalDetail has neither login nor displayName', () => {
            const personalDetail: PersonalDetails = {accountID: 123};
            const result = getEffectiveDisplayName(formatPhoneNumber, personalDetail);
            expect(result).toBeUndefined();
        });

        test('should return displayName when login is empty or null but displayName exists', () => {
            const personalDetail1: PersonalDetails = {accountID: 123, displayName: 'John Doe', login: ''};
            const personalDetail2: PersonalDetails = {
                accountID: 456,
                displayName: 'Jane Smith',
                // @ts-expect-error -- deliberately null login exercises the display-name fallback.
                login: null,
            };

            let result = getEffectiveDisplayName(formatPhoneNumber, personalDetail1);
            expect(result).toBe('John Doe');

            result = getEffectiveDisplayName(formatPhoneNumber, personalDetail2);
            expect(result).toBe('Jane Smith');
        });

        test('should return login (email) when only login exists (not a phone number)', () => {
            const personalDetail: PersonalDetails = {accountID: 123, login: 'john.doe@example.com'};
            const result = getEffectiveDisplayName(formatPhoneNumber, personalDetail);
            expect(result).toBe('john.doe@example.com');
        });

        test('should return national format for phone login if from the same region (US)', () => {
            const personalDetail: PersonalDetails = {accountID: 123, login: '+15551234567'};
            const result = getEffectiveDisplayName(formatPhoneNumber, personalDetail);
            expect(result).toBe('+1 555-123-4567');
        });

        test('should return international format for phone login if from a different region (GB)', () => {
            const personalDetail: PersonalDetails = {accountID: 123, login: '+442079460000'};
            const result = getEffectiveDisplayName(formatPhoneNumber, personalDetail);
            expect(result).toBe('+44 20 7946 0000');
        });

        test('should return formatted login (email) when both login and displayName exist (login takes precedence)', () => {
            const personalDetail: PersonalDetails = {
                accountID: 123,
                login: 'john.doe@example.com',
                displayName: 'John Doe Full Name',
            };
            const result = getEffectiveDisplayName(formatPhoneNumber, personalDetail);
            expect(result).toBe('john.doe@example.com');
        });

        test('should return formatted login (phone) when both login (same region) and displayName exist', () => {
            const personalDetail: PersonalDetails = {
                accountID: 123,
                login: '+15551234567',
                displayName: 'John Doe Full Name',
            };
            const result = getEffectiveDisplayName(formatPhoneNumber, personalDetail);
            expect(result).toBe('+1 555-123-4567');
        });

        test('should return formatted login (phone) when both login (different region) and displayName exist', () => {
            const personalDetail: PersonalDetails = {
                accountID: 123,
                login: '+442079460000',
                displayName: 'Jane Smith Full Name',
            };
            const result = getEffectiveDisplayName(formatPhoneNumber, personalDetail);
            expect(result).toBe('+44 20 7946 0000');
        });

        test('should correctly handle login with SMS domain', () => {
            const personalDetail: PersonalDetails = {
                accountID: 123,
                login: `+18005550000`,
                displayName: 'SMS User',
            };
            const result = getEffectiveDisplayName(formatPhoneNumber, personalDetail);
            expect(result).toBe('(800) 555-0000');
        });

        test('should fall back to displayName if formatted login is an empty string and displayName exists', () => {
            const personalDetail: PersonalDetails = {accountID: 123, login: '', displayName: 'Fallback Name'};
            const result = getEffectiveDisplayName(formatPhoneNumber, personalDetail);
            expect(result).toBe('Fallback Name');
        });
    });

    describe('getPersonalDetailsOnyxDataForOptimisticUsers', () => {
        test('should return correct optimistic and finally data', () => {
            const newLogins = ['3322076524', 'test2@test.com', '+14185438090'];
            const newAccountIDs = [1, 2, 3];
            const result = getPersonalDetailsOnyxDataForOptimisticUsers(newLogins, newAccountIDs, formatPhoneNumber);
            const expected = {
                optimisticData: [
                    personalDetailsUpdate({
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        '1': {
                            accountID: 1,
                            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_15.png',
                            displayName: '3322076524',
                            isOptimisticPersonalDetail: true,
                            login: '3322076524',
                        },
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        '2': {
                            accountID: 2,
                            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/generated/letter/v1/ice700/T.png',
                            displayName: 'test2@test.com',
                            isOptimisticPersonalDetail: true,
                            login: 'test2@test.com',
                        },
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        '3': {
                            accountID: 3,
                            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_6.png',
                            displayName: '(418) 543-8090',
                            isOptimisticPersonalDetail: true,
                            login: '+14185438090',
                        },
                    }),
                ],
                finallyData: [
                    personalDetailsUpdate({
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        '1': null,
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        '2': null,
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        '3': null,
                    }),
                ],
            };
            expect(result).toEqual(expected);
        });
    });

    describe('createDisplayName', () => {
        test('should return full name when firstName and lastName are both non-empty', () => {
            const login = 'test@example.com';
            const personalDetails: PersonalDetailsForDisplayName = {firstName: 'John', lastName: 'Doe'};
            const result = createDisplayName(login, personalDetails, formatPhoneNumber);
            expect(result).toBe('John Doe');
        });

        // Scenario 2.2: Only firstName is present
        test('should return firstName when only firstName is present (lastName is empty string)', () => {
            const login = 'test@example.com';
            const personalDetails: PersonalDetailsForDisplayName = {firstName: 'Jane', lastName: ''};
            const result = createDisplayName(login, personalDetails, formatPhoneNumber);
            expect(result).toBe('Jane');
        });

        test('should return firstName when only firstName is present (lastName is undefined)', () => {
            const login = 'test@example.com';
            const personalDetails: PersonalDetailsForDisplayName = {firstName: 'Jane', lastName: undefined};
            const result = createDisplayName(login, personalDetails, formatPhoneNumber);
            expect(result).toBe('Jane');
        });

        test('should return firstName when only firstName is present (lastName is null)', () => {
            const login = 'test@example.com';
            const personalDetails: PersonalDetailsForDisplayName = {firstName: 'Jane', lastName: undefined};
            const result = createDisplayName(login, personalDetails, formatPhoneNumber);
            expect(result).toBe('Jane');
        });

        // Scenario 2.3: Only lastName is present
        test('should return lastName when only lastName is present (firstName is empty string)', () => {
            const login = 'test@example.com';
            const personalDetails: PersonalDetailsForDisplayName = {firstName: '', lastName: 'Smith'};
            const result = createDisplayName(login, personalDetails, formatPhoneNumber);
            expect(result).toBe('Smith');
        });

        test('should return lastName when only lastName is present (firstName is undefined)', () => {
            const login = 'test@example.com';
            const personalDetails: PersonalDetailsForDisplayName = {firstName: undefined, lastName: 'Smith'};
            const result = createDisplayName(login, personalDetails, formatPhoneNumber);
            expect(result).toBe('Smith');
        });

        test('should return lastName when only lastName is present (firstName is null)', () => {
            const login = 'test@example.com';
            const personalDetails: PersonalDetailsForDisplayName = {firstName: undefined, lastName: 'Smith'};
            const result = createDisplayName(login, personalDetails, formatPhoneNumber);
            expect(result).toBe('Smith');
        });

        // Scenario 2.4: Neither firstName nor lastName is present (empty, null, or undefined)
        test('should fall back to formatted login when firstName and lastName are empty strings', () => {
            const login = 'user@example.com';
            const personalDetails: PersonalDetailsForDisplayName = {firstName: '', lastName: ''};
            const result = createDisplayName(login, personalDetails, formatPhoneNumber);
            expect(result).toBe(login);
        });

        test('should fall back to formatted login when firstName and lastName are null', () => {
            const login = 'another@example.com';
            const personalDetails: PersonalDetailsForDisplayName = {firstName: undefined, lastName: undefined};
            const result = createDisplayName(login, personalDetails, formatPhoneNumber);
            expect(result).toBe(login);
        });

        test('should fall back to formatted login when firstName and lastName are undefined', () => {
            const login = '+442079460000'; // Use an international number to verify formatting fallback
            const personalDetails: PersonalDetailsForDisplayName = {firstName: undefined, lastName: undefined};
            const result = createDisplayName(login, personalDetails, formatPhoneNumber);
            expect(result).toBe('+44 20 7946 0000'); // Expect international phone number to be formatted
        });

        test('should fall back to formatted SMS login when firstName and lastName are empty', () => {
            const login = '+18005550000@expensify.sms';
            const personalDetails: PersonalDetailsForDisplayName = {firstName: '', lastName: ''};
            const result = createDisplayName(login, personalDetails, formatPhoneNumber);
            expect(result).toBe('(800) 555-0000');
        });

        test('should trim leading/trailing spaces from a single name component', () => {
            const login = 'test@example.com';
            const personalDetails: PersonalDetailsForDisplayName = {firstName: '  SingleName  ', lastName: ''};
            const result = createDisplayName(login, personalDetails, formatPhoneNumber);
            expect(result).toBe('SingleName');
        });

        test('should correctly handle spaces when one name component is empty', () => {
            const login = 'test@example.com';
            const personalDetails: PersonalDetailsForDisplayName = {firstName: '', lastName: '  Last  '};
            const result = createDisplayName(login, personalDetails, formatPhoneNumber);
            expect(result).toBe('Last');
        });

        test('should return formatted email login when passedPersonalDetails is null', () => {
            const login = 'test@example.com';
            const result = createDisplayName(login, null, formatPhoneNumber);
            // Expect email to remain unchanged by formatPhoneNumber
            expect(result).toBe(login);
        });

        test('should return formatted US phone login when passedPersonalDetails is undefined', () => {
            const login = '+15551234567';
            const result = createDisplayName(login, undefined, formatPhoneNumber);
            // Expect US phone number to be formatted based on country code
            expect(result).toBe('+1 555-123-4567');
        });

        test('should return formatted international phone login when passedPersonalDetails is undefined', () => {
            const login = '+442079460000'; // UK number
            const result = createDisplayName(login, undefined, formatPhoneNumber);
            expect(result).toBe('+44 20 7946 0000');
        });

        test('should return formatted SMS login (stripped of suffix) when passedPersonalDetails is null', () => {
            const login = '+18005550000@expensify.sms';
            const result = createDisplayName(login, null, formatPhoneNumber);
            // This test assumes `formatPhoneNumber` correctly strips the `@expensify.sms` suffix
            // and formats the remaining phone number, as implied by the function's internal comment.
            expect(result).toBe('(800) 555-0000');
        });
    });

    describe('arePersonalDetailsMissing', () => {
        it.each<[string, Parameters<typeof arePersonalDetailsMissing>[0], boolean]>([
            [
                'all required personal details are present',
                {
                    legalFirstName: 'John',
                    legalLastName: 'Doe',
                    dob: '1990-01-01',
                    phoneNumber: '+15555555555',
                    addresses: [{street: '123 Main St', city: 'New York', state: 'NY', country: 'US'}],
                },
                false,
            ],
            [
                'addresses has multiple entries',
                {
                    legalFirstName: 'John',
                    legalLastName: 'Doe',
                    dob: '1990-01-01',
                    phoneNumber: '+15555555555',
                    addresses: [
                        {street: '123 Main St', city: 'New York', state: 'NY'},
                        {street: '456 Oak Ave', city: 'Los Angeles', state: 'CA', current: true},
                    ],
                },
                false,
            ],
            [
                'all fields are present with extra optional fields',
                {
                    legalFirstName: 'John',
                    legalLastName: 'Doe',
                    dob: '1990-01-01',
                    phoneNumber: '+15555555555',
                    addresses: [{street: '123 Main St', street2: 'Apt 4B', city: 'New York', state: 'NY', zip: '10001', country: 'US', current: true}],
                    isLoading: false,
                    errorFields: {},
                    errors: null,
                },
                false,
            ],
            [
                'whitespace-only strings are considered present',
                {
                    legalFirstName: '   ',
                    legalLastName: '   ',
                    dob: '   ',
                    phoneNumber: '   ',
                    addresses: [{street: '   '}],
                },
                false,
            ],
            [
                'addresses contains minimal valid data',
                {
                    legalFirstName: 'John',
                    legalLastName: 'Doe',
                    dob: '1990-01-01',
                    phoneNumber: '+15555555555',
                    addresses: [{street: '123 Main St'}],
                },
                false,
            ],
        ])('should return false when %s', (_description, details, expected) => {
            expect(arePersonalDetailsMissing(details)).toBe(expected);
        });

        it.each<[string, Parameters<typeof arePersonalDetailsMissing>[0]]>([
            [
                'legalFirstName is missing',
                {
                    legalLastName: 'Doe',
                    dob: '1990-01-01',
                    phoneNumber: '+15555555555',
                    addresses: [{street: '123 Main St'}],
                },
            ],
            [
                'legalFirstName is empty string',
                {
                    legalFirstName: '',
                    legalLastName: 'Doe',
                    dob: '1990-01-01',
                    phoneNumber: '+15555555555',
                    addresses: [{street: '123 Main St'}],
                },
            ],
            [
                'legalLastName is missing',
                {
                    legalFirstName: 'John',
                    dob: '1990-01-01',
                    phoneNumber: '+15555555555',
                    addresses: [{street: '123 Main St'}],
                },
            ],
            [
                'legalLastName is empty string',
                {
                    legalFirstName: 'John',
                    legalLastName: '',
                    dob: '1990-01-01',
                    phoneNumber: '+15555555555',
                    addresses: [{street: '123 Main St'}],
                },
            ],
            [
                'dob is missing',
                {
                    legalFirstName: 'John',
                    legalLastName: 'Doe',
                    phoneNumber: '+15555555555',
                    addresses: [{street: '123 Main St'}],
                },
            ],
            [
                'dob is empty string',
                {
                    legalFirstName: 'John',
                    legalLastName: 'Doe',
                    dob: '',
                    phoneNumber: '+15555555555',
                    addresses: [{street: '123 Main St'}],
                },
            ],
            [
                'phoneNumber is missing',
                {
                    legalFirstName: 'John',
                    legalLastName: 'Doe',
                    dob: '1990-01-01',
                    addresses: [{street: '123 Main St'}],
                },
            ],
            [
                'phoneNumber is empty string',
                {
                    legalFirstName: 'John',
                    legalLastName: 'Doe',
                    dob: '1990-01-01',
                    phoneNumber: '',
                    addresses: [{street: '123 Main St'}],
                },
            ],
            [
                'addresses is missing',
                {
                    legalFirstName: 'John',
                    legalLastName: 'Doe',
                    dob: '1990-01-01',
                    phoneNumber: '+15555555555',
                },
            ],
            [
                'addresses is an empty array',
                {
                    legalFirstName: 'John',
                    legalLastName: 'Doe',
                    dob: '1990-01-01',
                    phoneNumber: '+15555555555',
                    addresses: [],
                },
            ],
            ['multiple required fields are missing', {legalFirstName: 'John'}],
            ['all fields are missing', {}],
            ['undefined', undefined],
        ])('should return true when %s', (_description, details) => {
            expect(arePersonalDetailsMissing(details)).toBe(true);
        });

        it('should return true for null runtime input', () => {
            // @ts-expect-error -- This test preserves runtime defensive behavior for null outside the static Onyx entry contract.
            expect(arePersonalDetailsMissing(null)).toBe(true);
        });
    });

    describe('areTravelPersonalDetailsMissing', () => {
        it.each<[string, Parameters<typeof areTravelPersonalDetailsMissing>[0], boolean]>([
            [
                'all required travel personal details are present',
                {
                    legalFirstName: 'John',
                    legalLastName: 'Doe',
                },
                false,
            ],
            [
                'legalFirstName is missing',
                {
                    legalLastName: 'Doe',
                },
                true,
            ],
            [
                'legalFirstName is empty',
                {
                    legalFirstName: '',
                    legalLastName: 'Doe',
                },
                true,
            ],
            [
                'legalLastName is missing',
                {
                    legalFirstName: 'John',
                },
                true,
            ],
            [
                'legalLastName is empty',
                {
                    legalFirstName: 'John',
                    legalLastName: '',
                },
                true,
            ],
            ['all fields are missing', {}, true],
            ['undefined', undefined, true],
        ])('should return %s when %s', (_description, details, expected) => {
            expect(areTravelPersonalDetailsMissing(details)).toBe(expected);
        });

        it('should return true for null runtime input', () => {
            // @ts-expect-error -- This test preserves runtime defensive behavior for null outside the static Onyx entry contract.
            expect(areTravelPersonalDetailsMissing(null)).toBe(true);
        });
    });

    describe('getAccountIDsByLogins', () => {
        const accountID1 = 1;
        const accountID2 = 2;
        const accountID3 = 3;
        const user1Login = 'user1@example.com';
        const user2Login = 'user2@example.com';
        const user3Login = 'user3@example.com';

        it('should return account IDs for existing users', () => {
            // Given personal details for three users
            const personalDetailsByLogins: PersonalDetailsByLogin = {
                [user1Login]: {
                    accountID: accountID1,
                    login: user1Login,
                    displayName: 'User One',
                },
                [user2Login]: {
                    accountID: accountID2,
                    login: user2Login,
                    displayName: 'User Two',
                },
                [user3Login]: {
                    accountID: accountID3,
                    login: user3Login,
                    displayName: 'User Three',
                },
            };

            // When looking up two of their logins
            const result = getAccountIDsByLogins([user1Login, user2Login], personalDetailsByLogins);

            // Then only their accountIDs are returned, in the same order
            expect(result).toEqual([accountID1, accountID2]);
        });

        it('should generate optimistic account IDs for unknown users', () => {
            // Given personal details for only one of the users
            const personalDetailsByLogins: PersonalDetailsByLogin = {
                [user1Login]: {
                    accountID: accountID1,
                    login: user1Login,
                    displayName: 'User One',
                },
            };

            // When looking up a known and an unknown login
            const result = getAccountIDsByLogins([user1Login, 'unknown@example.com'], personalDetailsByLogins);

            // Then the known login gets its accountID, and the unknown one an optimistic accountID because it's probably a new user
            expect(result).toEqual([accountID1, generateAccountID('unknown@example.com')]);
        });

        it('should handle empty array', () => {
            // Given no logins to look up
            // When looking them up
            const result = getAccountIDsByLogins([], {});

            // Then there are no accountIDs
            expect(result).toEqual([]);
        });

        // The remaining cases cover the personal details store that callers without personalDetailsByLogins still fall back to
        it('should handle case-insensitive email matching', async () => {
            const personalDetails: PersonalDetailsList = {
                [accountID1]: {
                    accountID: accountID1,
                    login: 'user1@example.com',
                    displayName: 'User One',
                },
            };

            await setPersonalDetailsList(personalDetails);
            await waitForBatchedUpdates();

            // The cache is built with lowercase keys, so we need to test that the lookup works
            const result = getAccountIDsByLogins(['USER1@EXAMPLE.COM']);
            expect(result).toEqual([accountID1]);
        });

        it('should prefer the live account when a closed merged-away account shares the same login, regardless of order', async () => {
            // A closed merged-away account is served with the MERGED_ prefix stripped from its login,
            // so it collides with the live account's login.
            const closedHasHigherAccountID: PersonalDetailsList = {
                [accountID1]: {
                    accountID: accountID1,
                    login: 'user1@example.com',
                },
                [accountID2]: {
                    accountID: accountID2,
                    login: 'user1@example.com',
                    isClosed: true,
                },
            };

            await setPersonalDetailsList(closedHasHigherAccountID);
            await waitForBatchedUpdates();

            expect(getAccountIDsByLogins(['user1@example.com'])).toEqual([accountID1]);

            const closedHasLowerAccountID: PersonalDetailsList = {
                [accountID1]: {
                    accountID: accountID1,
                    login: 'user1@example.com',
                    isClosed: true,
                },
                [accountID2]: {
                    accountID: accountID2,
                    login: 'user1@example.com',
                },
            };

            await setPersonalDetailsList(closedHasLowerAccountID);
            await waitForBatchedUpdates();

            expect(getAccountIDsByLogins(['user1@example.com'])).toEqual([accountID2]);
        });

        it('should prefer the real account when an optimistic personal detail shares the same login, regardless of order', async () => {
            const optimisticHasHigherAccountID: PersonalDetailsList = {
                [accountID1]: {
                    accountID: accountID1,
                    login: 'user1@example.com',
                },
                [accountID2]: {
                    accountID: accountID2,
                    login: 'user1@example.com',
                    isOptimisticPersonalDetail: true,
                },
            };

            await setPersonalDetailsList(optimisticHasHigherAccountID);
            await waitForBatchedUpdates();

            expect(getAccountIDsByLogins(['user1@example.com'])).toEqual([accountID1]);

            const optimisticHasLowerAccountID: PersonalDetailsList = {
                [accountID1]: {
                    accountID: accountID1,
                    login: 'user1@example.com',
                    isOptimisticPersonalDetail: true,
                },
                [accountID2]: {
                    accountID: accountID2,
                    login: 'user1@example.com',
                },
            };

            await setPersonalDetailsList(optimisticHasLowerAccountID);
            await waitForBatchedUpdates();

            expect(getAccountIDsByLogins(['user1@example.com'])).toEqual([accountID2]);
        });
    });

    describe('getPersonalDetailByEmail', () => {
        const testAccountID = 1;

        it('should return personal details for an existing email', async () => {
            const personalDetails: PersonalDetailsList = {
                [testAccountID]: {
                    accountID: testAccountID,
                    login: 'test@example.com',
                    displayName: 'Test User',
                },
            };

            await setPersonalDetailsList(personalDetails);
            await waitForBatchedUpdates();

            const result = getPersonalDetailByEmail('test@example.com');
            expect(result).toEqual({
                accountID: testAccountID,
                login: 'test@example.com',
                displayName: 'Test User',
            });
        });

        it('should return undefined for unknown email', async () => {
            const personalDetails: PersonalDetailsList = {
                [testAccountID]: {
                    accountID: testAccountID,
                    login: 'test@example.com',
                    displayName: 'Test User',
                },
            };

            await setPersonalDetailsList(personalDetails);
            await waitForBatchedUpdates();

            const result = getPersonalDetailByEmail('unknown@example.com');
            expect(result).toBeUndefined();
        });

        it('should handle case-insensitive email lookup', async () => {
            const personalDetails: PersonalDetailsList = {
                [testAccountID]: {
                    accountID: testAccountID,
                    login: 'Test@Example.com',
                    displayName: 'Test User',
                },
            };

            await setPersonalDetailsList(personalDetails);
            await waitForBatchedUpdates();

            const result = getPersonalDetailByEmail('test@example.com');
            expect(result).toEqual({
                accountID: testAccountID,
                login: 'Test@Example.com',
                displayName: 'Test User',
            });
        });

        it('should return undefined when email is undefined', async () => {
            const result = getPersonalDetailByEmail(undefined);
            expect(result).toBeUndefined();
        });
    });

    describe('temporaryGetDisplayNameOrDefault', () => {
        const translate = translateLocal;

        test('should return displayName when present', () => {
            expect(
                temporaryGetDisplayNameOrDefault({
                    passedPersonalDetails: {accountID: 1, displayName: 'Ada Lovelace', login: 'ada@example.com'},
                    translate,
                    formatPhoneNumber,
                }),
            ).toBe('Ada Lovelace');
        });

        test('should strip merged-account prefix from displayName', () => {
            expect(
                temporaryGetDisplayNameOrDefault({
                    passedPersonalDetails: {
                        accountID: 1,
                        displayName: 'MERGED_99@visible.name@example.com',
                        login: 'user@example.com',
                    },
                    translate,
                    formatPhoneNumber,
                }),
            ).toBe('visible.name@example.com');
        });

        test('should normalize SMS login when displayName equals login', () => {
            const smsLogin = '+18005550000@expensify.sms';
            expect(
                temporaryGetDisplayNameOrDefault({
                    passedPersonalDetails: {
                        accountID: 1,
                        login: smsLogin,
                        displayName: smsLogin,
                    },
                    translate,
                    formatPhoneNumber,
                }),
            ).toBe(formatPhoneNumber(smsLogin));
        });

        test('should append current-user postfix using localized "you"', () => {
            expect(
                temporaryGetDisplayNameOrDefault({
                    passedPersonalDetails: {accountID: 1, displayName: 'Sam', login: 'sam@example.com'},
                    shouldAddCurrentUserPostfix: true,
                    translate,
                    formatPhoneNumber,
                }),
            ).toBe('Sam (you)');
        });

        test('should prefer explicit youAfterTranslation over localized "you"', () => {
            expect(
                temporaryGetDisplayNameOrDefault({
                    passedPersonalDetails: {accountID: 1, displayName: 'Sam', login: 'sam@example.com'},
                    shouldAddCurrentUserPostfix: true,
                    youAfterTranslation: 'anotherYou',
                    translate,
                    formatPhoneNumber,
                }),
            ).toBe('Sam (anotherYou)');
        });

        test('should return concierge display name for concierge accountID', () => {
            expect(
                temporaryGetDisplayNameOrDefault({
                    passedPersonalDetails: {
                        accountID: CONST.ACCOUNT_ID.CONCIERGE,
                        displayName: 'Ignored',
                        login: CONST.EMAIL.CONCIERGE,
                    },
                    translate,
                    formatPhoneNumber,
                }),
            ).toBe(CONST.CONCIERGE_DISPLAY_NAME);
        });

        test('should return defaultValue when displayName is empty', () => {
            expect(
                temporaryGetDisplayNameOrDefault({
                    passedPersonalDetails: {accountID: 1, login: 'only@example.com'},
                    defaultValue: 'Custom default',
                    translate,
                    formatPhoneNumber,
                }),
            ).toBe('Custom default');
        });

        test('should fall back to login when displayName and defaultValue are empty', () => {
            expect(
                temporaryGetDisplayNameOrDefault({
                    passedPersonalDetails: {accountID: 1, login: 'fallback@example.com'},
                    translate,
                    formatPhoneNumber,
                }),
            ).toBe('fallback@example.com');
        });

        test('should return hidden translation when nothing else applies', () => {
            expect(
                temporaryGetDisplayNameOrDefault({
                    passedPersonalDetails: {accountID: 1},
                    translate,
                    formatPhoneNumber,
                }),
            ).toBe('Hidden');
        });

        test('should return empty string when shouldFallbackToHidden is false and nothing else applies', () => {
            expect(
                temporaryGetDisplayNameOrDefault({
                    passedPersonalDetails: {accountID: 1},
                    shouldFallbackToHidden: false,
                    translate,
                    formatPhoneNumber,
                }),
            ).toBe('');
        });
    });

    describe('getPersonalDetailsByIDs', () => {
        const accountID1 = 1;
        const accountID2 = 2;
        const personalDetails: PersonalDetailsList = {
            [accountID1]: {
                accountID: accountID1,
                login: 'user1@example.com',
                displayName: 'User One',
            },
            [accountID2]: {
                accountID: accountID2,
                login: 'user2@example.com',
                displayName: 'User Two',
            },
        };

        it('should return an empty array if accountIDs is undefined', () => {
            const result = getPersonalDetailsByIDs(undefined, personalDetails);
            expect(result).toEqual([]);
        });

        it('should return an empty array if accountIDs is empty', () => {
            const result = getPersonalDetailsByIDs([], personalDetails);
            expect(result).toEqual([]);
        });

        it('should return personal details for the given accountIDs', () => {
            const result = getPersonalDetailsByIDs([accountID1, accountID2], personalDetails);
            expect(result).toEqual([personalDetails[accountID1], personalDetails[accountID2]]);
        });

        it('should filter out accountIDs that do not have corresponding personal details', () => {
            const result = getPersonalDetailsByIDs([accountID1, 999], personalDetails);
            expect(result).toEqual([personalDetails[accountID1]]);
        });
    });

    describe('getPersonalDetailsListByIDs', () => {
        const accountID1 = 1;
        const accountID2 = 2;
        const personalDetails: PersonalDetailsList = {
            [accountID1]: {
                accountID: accountID1,
                login: 'user1@example.com',
                displayName: 'User One',
            },
            [accountID2]: {
                accountID: accountID2,
                login: 'user2@example.com',
                displayName: 'User Two',
            },
        };

        it('should return an empty object if accountIDs is undefined', () => {
            const result = getPersonalDetailsListByIDs(undefined, personalDetails);
            expect(result).toEqual({});
        });

        it('should return an empty object if accountIDs is empty', () => {
            const result = getPersonalDetailsListByIDs([], personalDetails);
            expect(result).toEqual({});
        });

        it('should return personal details list for the given accountIDs', () => {
            const result = getPersonalDetailsListByIDs([accountID1, accountID2], personalDetails);
            expect(result).toEqual(personalDetails);
        });

        it('should filter out accountIDs that do not have corresponding personal details', () => {
            const result = getPersonalDetailsListByIDs([accountID1, 999], personalDetails);
            expect(result).toEqual({[accountID1]: personalDetails[accountID1]});
        });

        it('should ignore undefined in accountIDs array', () => {
            const result = getPersonalDetailsListByIDs([accountID1, undefined], personalDetails);
            expect(result).toEqual({[accountID1]: personalDetails[accountID1]});
        });
    });

    describe('getNewAccountIDsAndLogins', () => {
        // Keys are dynamic emails/phone numbers, so build the record programmatically to satisfy the naming-convention lint rule.
        const buildInvited = (entries: Array<[string, number]>): InvitedEmailsToAccountIDs => Object.fromEntries(entries);
        const existingAccountID = 1;
        const existingPersonalDetails: PersonalDetailsList = {
            [existingAccountID]: {
                accountID: existingAccountID,
                login: 'existing@example.com',
                displayName: 'Existing User',
            },
        };

        test('should return empty arrays when invitedEmailsToAccountIDs is undefined', () => {
            const result = getNewAccountIDsAndLogins(undefined, existingPersonalDetails);
            expect(result).toEqual({newAccountIDs: [], newLogins: []});
        });

        test('should return empty arrays when invitedEmailsToAccountIDs is empty', () => {
            const result = getNewAccountIDsAndLogins({}, existingPersonalDetails);
            expect(result).toEqual({newAccountIDs: [], newLogins: []});
        });

        test('should return all users as new when personalDetailsList is undefined', () => {
            const result = getNewAccountIDsAndLogins(
                buildInvited([
                    ['new1@example.com', 2],
                    ['new2@example.com', 3],
                ]),
                undefined,
            );
            expect(result).toEqual({newAccountIDs: [2, 3], newLogins: ['new1@example.com', 'new2@example.com']});
        });

        test('should return all users as new when none exist in personalDetailsList', () => {
            const result = getNewAccountIDsAndLogins(
                buildInvited([
                    ['new1@example.com', 2],
                    ['new2@example.com', 3],
                ]),
                existingPersonalDetails,
            );
            expect(result).toEqual({newAccountIDs: [2, 3], newLogins: ['new1@example.com', 'new2@example.com']});
        });

        test('should filter out users that already exist in personalDetailsList', () => {
            const result = getNewAccountIDsAndLogins(
                buildInvited([
                    ['existing@example.com', 1],
                    ['new@example.com', 2],
                ]),
                existingPersonalDetails,
            );
            expect(result).toEqual({newAccountIDs: [2], newLogins: ['new@example.com']});
        });

        test('should append the SMS domain to new logins that are phone numbers', () => {
            const result = getNewAccountIDsAndLogins(
                buildInvited([
                    ['+14185438090', 2],
                    ['new@example.com', 3],
                ]),
                existingPersonalDetails,
            );
            expect(result).toEqual({newAccountIDs: [2, 3], newLogins: ['+14185438090@expensify.sms', 'new@example.com']});
        });
    });

    describe('getDisplayNameOrYou', () => {
        test('should return "you" translation when accountID is the same as currentUserAccountID', () => {
            const result = getDisplayNameOrYou('John Doe', 123, 123, translateLocal);
            expect(result).toBe('You');
        });

        test('should return displayName when accountID is not the same as currentUserAccountID', () => {
            const result = getDisplayNameOrYou('John Doe', 123, 456, translateLocal);
            expect(result).toBe('John Doe');
        });
    });

    describe('getPersonalDetailsFromOnyxUpdates', () => {
        const accountID = 101;
        const personKey = `${ONYXKEYS.COLLECTION.PERSONAL_DETAILS}${accountID}`;
        const person = {accountID, login: 'alice@example.com', displayName: 'Alice'};

        test.each([
            {
                format: 'legacy list',
                updates: [
                    {key: ONYXKEYS.PERSONAL_DETAILS_LIST, value: {[accountID]: person}},
                    {key: ONYXKEYS.PERSONAL_DETAILS_LIST, value: {[accountID]: {displayName: 'Renamed'}}},
                ],
            },
            {
                format: 'collection',
                updates: [
                    {key: ONYXKEYS.COLLECTION.PERSONAL_DETAILS, value: {[personKey]: person}},
                    {key: personKey, value: {displayName: 'Renamed'}},
                ],
            },
        ])('combines two updates of the same person in the $format format', ({updates}) => {
            // Given a response that sends a person and then only their new name
            // When their details are read from the response
            // Then the login from the first update is kept, because Onyx merges both and queued requests are fixed by login
            expect(getPersonalDetailsFromOnyxUpdates(updates)).toEqual({[accountID]: {...person, displayName: 'Renamed'}});
        });

        test('respects a removal between two updates of the same person', () => {
            // Given updates that add a person, remove them and add them back with only a name
            const updates = [
                {key: personKey, value: person},
                {key: personKey, value: null},
            ];

            // When their details are read from the updates
            // Then nothing from before the removal is kept, because Onyx removes the whole person
            expect(getPersonalDetailsFromOnyxUpdates(updates)).toEqual({[accountID]: null});
            expect(getPersonalDetailsFromOnyxUpdates([...updates, {key: personKey, value: {displayName: 'Renamed'}}])).toEqual({[accountID]: {displayName: 'Renamed'}});
        });
    });

    describe('getLoginsFromOnyxUpdates', () => {
        test('extracts string logins from the personalDetailsList update and ignores entries without a login', () => {
            // Given Onyx updates containing a personalDetailsList update with valid and login-less entries
            const accountID1 = 101;
            const accountID2 = 102;
            const accountID3 = 103;
            const accountID4 = 104;
            const onyxUpdates = [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                    value: {
                        [accountID1]: {accountID: accountID1, login: 'alice@example.com'},
                        [accountID2]: {accountID: accountID2, displayName: 'Public Profile Only'},
                        [accountID3]: null,
                        [accountID4]: {accountID: accountID4, login: 'bob@example.com'},
                    },
                },
            ];

            // When extracting logins from the updates
            const logins = getLoginsFromOnyxUpdates(onyxUpdates);

            // Then only the string logins are returned
            expect(logins).toEqual(['alice@example.com', 'bob@example.com']);
        });

        test('returns an empty array when onyxData is undefined or has no personalDetailsList object update', () => {
            // Given undefined onyxData or updates without a record personalDetailsList value
            expect(getLoginsFromOnyxUpdates(undefined)).toEqual([]);
            expect(
                getLoginsFromOnyxUpdates([
                    {
                        onyxMethod: Onyx.METHOD.SET,
                        key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                        value: null,
                    },
                ]),
            ).toEqual([]);
        });
    });
});
