import CONST from '@src/CONST';
import * as UserUtils from '@src/libs/UserUtils';
import type {LoginList, Logins} from '@src/types/onyx';

import {formatPhoneNumber, translateLocal} from '../utils/TestHelper';

describe('UserUtils', () => {
    describe('missing display name indicators', () => {
        it.each([
            {firstName: '', lastName: '', expected: true},
            {firstName: 'Ada', lastName: '', expected: false},
            {firstName: '', lastName: 'Lovelace', expected: true},
            {firstName: ' ', lastName: 'Lovelace', expected: true},
            {firstName: 'Ada', lastName: 'Lovelace', expected: false},
        ])('shows INFO for missing names: %j', ({firstName, lastName, expected}) => {
            // Given loaded personal details with a required first name and optional last name.
            const personalDetails = {firstName, lastName};
            // When calculating the Profile indicator from current personal details.
            const status = UserUtils.getProfilePageBrickRoadIndicator(undefined, undefined, undefined, undefined, false, UserUtils.hasMissingDisplayName(personalDetails));
            // Then a valid first name clears INFO even when the optional last name is empty.
            expect(status).toBe(expected ? CONST.BRICK_ROAD_INDICATOR_STATUS.INFO : undefined);
        });

        it('does not flag unloaded details', () => {
            // Given a current-user provider without a loaded personal-details record.
            // When checking for missing names before that record arrives.
            // Then there is no transient missing-name indicator.
            expect(UserUtils.hasMissingDisplayName(undefined)).toBe(false);
            expect(UserUtils.hasMissingDisplayName({})).toBe(false);
        });

        it('preserves error priority over missing-name INFO', () => {
            // Given a missing name and a phone-number error.
            const details = {errorFields: {phoneNumber: {message: 'error'}}};
            // When calculating the Profile indicator.
            const status = UserUtils.getProfilePageBrickRoadIndicator(undefined, details, undefined, undefined, false, true);
            // Then the actionable error retains priority.
            expect(status).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
        });
    });

    describe('getContactMethodsOptions', () => {
        type TestCase = {
            name: string;
            loginList: LoginList;
            defaultEmail?: string;
            expectedIndicators: Array<undefined | string>;
        };

        const TEST_CASES: TestCase[] = [
            {
                name: 'shows error indicator when any errorFields are present',
                loginList: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'user@example.com': {
                        partnerUserID: 'user@example.com',
                        errorFields: {addedLogin: {message: 'err'}},
                    },
                },
                defaultEmail: 'user@example.com',
                expectedIndicators: [CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR],
            },
            {
                name: 'shows info indicator for unvalidated non-default contact method',
                loginList: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'primary@example.com': {
                        partnerUserID: 'primary@example.com',
                        validatedDate: '2024-01-01',
                    },
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'secondary@example.com': {
                        partnerUserID: 'secondary@example.com',
                        // no validatedDate => unvalidated
                    },
                },
                defaultEmail: 'primary@example.com',
                // Sorted order puts default first, then secondary
                expectedIndicators: [undefined, CONST.BRICK_ROAD_INDICATOR_STATUS.INFO],
            },
            {
                name: 'shows no indicator when validated and no errors',
                loginList: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'ok@example.com': {
                        partnerUserID: 'ok@example.com',
                        validatedDate: '2024-01-01',
                    },
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'another@example.com': {
                        partnerUserID: 'another@example.com',
                        validatedDate: '2024-03-03',
                    },
                },
                defaultEmail: 'ok@example.com',
                expectedIndicators: [undefined],
            },
        ];

        describe.each(TEST_CASES)('$name', ({loginList, defaultEmail, expectedIndicators}) => {
            test('verifies indicator states', () => {
                const options = UserUtils.getContactMethodsOptions(translateLocal, formatPhoneNumber, loginList, defaultEmail);
                const indicators = options.map((o) => o?.indicator);
                expect(indicators).toEqual(expectedIndicators);
            });
        });

        it('formats SMS contact method titles using the passed formatter', () => {
            const phoneLogin = '+18172057554@expensify.sms';
            const formatPhoneNumberMock = jest.fn(() => '(817) 205-7554');
            const options = UserUtils.getContactMethodsOptions(
                translateLocal,
                formatPhoneNumberMock,
                {
                    [phoneLogin]: {
                        partnerUserID: phoneLogin,
                        validatedDate: '2024-01-01',
                    },
                },
                phoneLogin,
            );

            expect(options.at(0)?.menuItemTitle).toBe('(817) 205-7554');
            expect(formatPhoneNumberMock).toHaveBeenCalledWith(phoneLogin);
        });
    });

    describe('getAlertContactMethod', () => {
        const defaultEmail = 'user@example.com';
        const phone = '+15555551234@expensify.sms';

        it('uses the login flagged for alerts while it is validated', () => {
            // Given a validated phone flagged for alerts
            const loginList: LoginList = {
                [defaultEmail]: {partnerUserID: defaultEmail, validatedDate: '2024-01-01'},
                [phone]: {partnerUserID: phone, validatedDate: '2024-01-01', isAlertLogin: true},
            };

            // When the app works out where alerts go
            const alertContactMethod = UserUtils.getAlertContactMethod(loginList, defaultEmail);

            // Then alerts go to the phone
            expect(alertContactMethod).toBe(phone);
        });

        it('falls back to the default contact method when no usable login is flagged', () => {
            // Given no flagged login, then a flagged unvalidated phone, then a flagged contact method being removed
            const removingEmail = 'removing@example.com';
            const unflagged: LoginList = {
                [defaultEmail]: {partnerUserID: defaultEmail, validatedDate: '2024-01-01'},
                [phone]: {partnerUserID: phone, validatedDate: '2024-01-01'},
            };
            const flaggedUnvalidated: LoginList = {
                [defaultEmail]: {partnerUserID: defaultEmail, validatedDate: '2024-01-01'},
                [phone]: {partnerUserID: phone, isAlertLogin: true},
            };
            const flaggedRemoving: LoginList = {
                [defaultEmail]: {partnerUserID: defaultEmail, validatedDate: '2024-01-01'},
                [removingEmail]: {
                    partnerUserID: removingEmail,
                    validatedDate: '2024-01-01',
                    isAlertLogin: true,
                    pendingFields: {deletedLogin: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                },
            };

            // When the app works out where alerts go in each case
            const alertContactMethods = [unflagged, flaggedUnvalidated, flaggedRemoving].map((loginList) => UserUtils.getAlertContactMethod(loginList, defaultEmail));

            // Then alerts go to the default contact method, which is where the server sends them in those cases
            expect(alertContactMethods).toEqual([defaultEmail, defaultEmail, defaultEmail]);
        });
    });

    describe('expensifyLoginsSelector', () => {
        it("keeps the alert flag from the login's additional data", () => {
            // Given the phone login flagged for alerts in its additional data
            const phone = '+15555551234@expensify.sms';
            const logins: Logins = {
                [`${CONST.PARTNER_ID.EXPENSIFY}_${phone}`]: {
                    created: '2024-01-01',
                    accountID: 1,
                    partnerID: CONST.PARTNER_ID.EXPENSIFY,
                    partnerUserID: phone,
                    lastLogin: '2024-01-02',
                    validatedDate: '2024-01-01',
                    additionalData: {
                        // eslint-disable-next-line @typescript-eslint/naming-convention -- Device metadata uses the server's field name.
                        app_version: '',
                        deviceName: '',
                        os: '',
                        osVersion: '',
                        timestamp: '',
                        isAlertLogin: true,
                        isWhatsAppAlert: true,
                    },
                },
            };

            // When the contact methods list reads the logins
            const loginList = UserUtils.expensifyLoginsSelector(logins);

            // Then it sees the phone as the alert login that uses WhatsApp
            expect(loginList?.[phone]?.isAlertLogin).toBe(true);
            expect(loginList?.[phone]?.isWhatsAppAlert).toBe(true);
        });

        it('ignores the alert flag on logins that are not Expensify logins', () => {
            // Given a device login from another partner that carries the alert flag in its additional data
            const defaultEmail = 'user@example.com';
            const deviceLogin = 'expensify.cash-device';
            const additionalData = {
                // eslint-disable-next-line @typescript-eslint/naming-convention -- Device metadata uses the server's field name.
                app_version: '',
                deviceName: '',
                os: '',
                osVersion: '',
                timestamp: '',
            };
            const logins: Logins = {
                [`${CONST.PARTNER_ID.EXPENSIFY}_${defaultEmail}`]: {
                    created: '2024-01-01',
                    accountID: 1,
                    partnerID: CONST.PARTNER_ID.EXPENSIFY,
                    partnerUserID: defaultEmail,
                    lastLogin: '2024-01-02',
                    validatedDate: '2024-01-01',
                    additionalData,
                },
                [`83_${deviceLogin}`]: {
                    created: '2024-01-01',
                    accountID: 1,
                    partnerID: 83,
                    partnerUserID: deviceLogin,
                    lastLogin: '2024-01-02',
                    validatedDate: '2024-01-01',
                    additionalData: {...additionalData, isAlertLogin: true},
                },
            };

            // When the contact methods list reads the logins
            const loginList = UserUtils.expensifyLoginsSelector(logins);

            // Then it never becomes the alert contact method, and alerts stay on the default
            expect(loginList?.[deviceLogin]).toBeUndefined();
            expect(UserUtils.getAlertContactMethod(loginList, defaultEmail)).toBe(defaultEmail);
        });
    });

    describe('getContactMethodListOptions', () => {
        const defaultEmail = 'user@example.com';
        const otherEmail = 'other@example.com';
        const phone = '+15555551234@expensify.sms';
        const unverifiedEmail = 'unverified@example.com';
        const loginList: LoginList = {
            [otherEmail]: {partnerUserID: otherEmail, validatedDate: '2024-01-01'},
            [unverifiedEmail]: {partnerUserID: unverifiedEmail},
            [phone]: {partnerUserID: phone, validatedDate: '2024-01-01'},
            [defaultEmail]: {partnerUserID: defaultEmail, validatedDate: '2024-01-01'},
        };
        const loginListWithPhoneAlerts: LoginList = {...loginList, [phone]: {partnerUserID: phone, validatedDate: '2024-01-01', isAlertLogin: true}};

        it('describes the default as getting both notifications and alerts when no other login is flagged for alerts', () => {
            // Given no login is flagged for alerts
            const unflaggedLoginList = loginList;

            // When the contact methods list is built
            const options = UserUtils.getContactMethodListOptions(translateLocal, formatPhoneNumber, unflaggedLoginList, defaultEmail);

            // Then the default comes first and gets both badges, and the others have no description unless they still need verifying
            const [defaultOption, ...otherOptions] = options;
            expect(defaultOption?.partnerUserID).toBe(defaultEmail);
            expect(defaultOption?.isDefault).toBe(true);
            expect(defaultOption?.isAlert).toBe(true);
            expect(defaultOption?.description).toBe(translateLocal('contacts.usedForNotificationsAndAlerts'));
            expect(otherOptions.every((option) => !option.isDefault && !option.isAlert)).toBe(true);
            expect(otherOptions.find((option) => option.partnerUserID === otherEmail)?.description).toBe('');
            const unverifiedOption = otherOptions.find((option) => option.partnerUserID === unverifiedEmail);
            expect(unverifiedOption?.isValidated).toBe(false);
            expect(unverifiedOption?.description).toBe(translateLocal('contacts.pleaseVerify'));

            // When the default email differs only in case from the stored login
            const mixedCaseDefaultOption = UserUtils.getContactMethodListOptions(translateLocal, formatPhoneNumber, unflaggedLoginList, defaultEmail.toUpperCase()).at(0);

            // Then it still matches as both default and alert
            expect(mixedCaseDefaultOption?.partnerUserID).toBe(defaultEmail);
            expect(mixedCaseDefaultOption?.isDefault).toBe(true);
            expect(mixedCaseDefaultOption?.isAlert).toBe(true);
            expect(mixedCaseDefaultOption?.description).toBe(translateLocal('contacts.usedForNotificationsAndAlerts'));
        });

        it('puts the alert contact method right after the default when they are different', () => {
            // Given the phone is flagged for alerts
            const flaggedLoginList = loginListWithPhoneAlerts;

            // When the contact methods list is built
            const options = UserUtils.getContactMethodListOptions(translateLocal, formatPhoneNumber, flaggedLoginList, defaultEmail);

            // Then the default gets the other notifications, and the phone comes next described as getting alerts
            expect(options.at(0)?.partnerUserID).toBe(defaultEmail);
            expect(options.at(0)?.isAlert).toBe(false);
            expect(options.at(0)?.description).toBe(translateLocal('contacts.usedForNotifications'));
            expect(options.at(1)?.partnerUserID).toBe(phone);
            expect(options.at(1)?.isAlert).toBe(true);
            expect(options.at(1)?.description).toBe(translateLocal('contacts.usedForAlerts'));
            expect(options.slice(2).map((option) => option.partnerUserID)).toEqual(expect.arrayContaining([otherEmail, unverifiedEmail]));
        });

        it('emits a separate Alerts-only WhatsApp row and moves the Alerts badge to it when WhatsApp alerts are active', () => {
            // Given a validated phone connected to WhatsApp with active WhatsApp alerts
            const e164Phone = '+15555551234';
            const whatsAppPhones = {[e164Phone]: true};
            const loginListWithWhatsAppAlerts: LoginList = {...loginListWithPhoneAlerts, [phone]: {...loginListWithPhoneAlerts[phone], isWhatsAppAlert: true}};

            // When the contact methods list is built
            const whatsAppAlertOptions = UserUtils.getContactMethodListOptions(translateLocal, formatPhoneNumber, loginListWithWhatsAppAlerts, defaultEmail, whatsAppPhones);

            // Then Default is first, the separate WhatsApp row (without the phone number) is second with Alerts, and the plain phone row has no Alerts badge
            expect(whatsAppAlertOptions.at(0)?.partnerUserID).toBe(defaultEmail);
            expect(whatsAppAlertOptions.at(1)).toMatchObject({
                partnerUserID: phone,
                menuItemTitle: translateLocal('contacts.whatsApp'),
                description: translateLocal('contacts.usedForAlerts'),
                isDefault: false,
                isAlert: true,
                isWhatsApp: true,
            });
            const plainPhoneRow = whatsAppAlertOptions.find((option) => option.partnerUserID === phone && !option.isWhatsApp);
            expect(plainPhoneRow?.isAlert).toBe(false);
            expect(plainPhoneRow?.description).toBe('');

            // When the phone is connected to WhatsApp but isWhatsAppAlert is not set, so its alerts go by SMS
            const smsAlertOptions = UserUtils.getContactMethodListOptions(translateLocal, formatPhoneNumber, loginListWithPhoneAlerts, defaultEmail, whatsAppPhones);

            // Then the plain phone row keeps Alerts right after Default and the WhatsApp row still appears without Alerts
            expect(smsAlertOptions.at(1)).toMatchObject({partnerUserID: phone, isAlert: true});
            expect(smsAlertOptions.at(1)?.isWhatsApp).toBeUndefined();
            const inactiveWhatsAppRow = smsAlertOptions.find((option) => option.isWhatsApp);
            expect(inactiveWhatsAppRow).toMatchObject({
                partnerUserID: phone,
                menuItemTitle: translateLocal('contacts.whatsApp'),
                description: '',
                isDefault: false,
                isAlert: false,
                isWhatsApp: true,
            });
        });

        it.each([
            [
                'deleted, even while WhatsApp is also changing',
                {deletedLogin: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, whatsAppPreference: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                true,
                2,
                'delete',
            ],
            ['disconnected from WhatsApp', {whatsAppPreference: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}, false, 1, 'update'],
            ['connected to WhatsApp', {whatsAppPreference: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}, true, 2, 'update'],
        ] as const)('marks every row of a phone as pending while it is being %s', (_label, pendingFields, isConnected, expectedRowCount, expectedPendingAction) => {
            // Given a phone with a queued change, which the plain and WhatsApp rows share because they use the same login
            const loginListWithPendingPhone: LoginList = {...loginListWithPhoneAlerts, [phone]: {...loginListWithPhoneAlerts[phone], pendingFields}};
            const whatsAppPhones: Record<string, boolean> = isConnected ? {[phone.replace(CONST.SMS.DOMAIN, '')]: true} : {};

            // When the contact methods list is built
            const options = UserUtils.getContactMethodListOptions(translateLocal, formatPhoneNumber, loginListWithPendingPhone, defaultEmail, whatsAppPhones);

            // Then every row of the phone has the same pending action, so no second change can be queued from either row
            const phonePendingActions = options.filter((option) => option.partnerUserID === phone).map((option) => option.pendingAction);
            expect(phonePendingActions).toEqual(Array(expectedRowCount).fill(expectedPendingAction));
        });

        it('puts Alerts on the WhatsApp row of a default phone that is not flagged with isAlertLogin', () => {
            // Given a default phone with isWhatsAppAlert only, because the default login is never flagged with isAlertLogin
            const primaryPhoneLoginList: LoginList = {[phone]: {partnerUserID: phone, validatedDate: '2024-01-01', isWhatsAppAlert: true}};

            // When the contact methods list is built
            const options = UserUtils.getContactMethodListOptions(translateLocal, formatPhoneNumber, primaryPhoneLoginList, phone, {[phone.replace(CONST.SMS.DOMAIN, '')]: true});

            // Then the plain row stays the default and the WhatsApp row gets the alerts
            expect(options).toHaveLength(2);
            expect(options.at(0)).toMatchObject({isDefault: true, isAlert: false, description: translateLocal('contacts.usedForNotifications')});
            expect(options.at(1)).toMatchObject({isWhatsApp: true, isDefault: false, isAlert: true, description: translateLocal('contacts.usedForAlerts')});
        });
    });

    describe('getLoginListBrickRoadIndicator', () => {
        type TestCase = {
            name: string;
            loginList: LoginList;
            email?: string;
            expected: undefined | string;
        };

        const TEST_CASES: TestCase[] = [
            {
                name: 'returns ERROR when any login has errorFields',
                loginList: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'a@example.com': {
                        partnerUserID: 'a@example.com',
                        errorFields: {validateCodeSent: {code: 'oops'}},
                    },
                },
                email: 'a@example.com',
                expected: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR,
            },
            {
                name: 'returns INFO when there is unvalidated non-default login and no errors',
                loginList: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'primary@example.com': {
                        partnerUserID: 'primary@example.com',
                        validatedDate: '2024-01-01',
                    },
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'pending@example.com': {
                        partnerUserID: 'pending@example.com',
                        // missing validatedDate => unvalidated
                    },
                },
                email: 'primary@example.com',
                expected: CONST.BRICK_ROAD_INDICATOR_STATUS.INFO,
            },
            {
                name: 'returns undefined when all validated and no errors',
                loginList: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'a@example.com': {
                        partnerUserID: 'a@example.com',
                        validatedDate: '2024-01-01',
                    },
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'b@example.com': {
                        partnerUserID: 'b@example.com',
                        validatedDate: '2024-03-03',
                    },
                },
                email: 'a@example.com',
                expected: undefined,
            },
        ];

        describe.each(TEST_CASES)('$name', ({loginList, email, expected}) => {
            test('verifies brick road indicator', () => {
                const result = UserUtils.getLoginListBrickRoadIndicator(loginList, email);
                expect(result).toBe(expected);
            });
        });
    });

    describe('expensifyLoginsSelector', () => {
        test('returns undefined when there are no logins', () => {
            expect(UserUtils.expensifyLoginsSelector(undefined)).toBeUndefined();
        });

        test('keeps Expensify contact methods and excludes device and synthetic policy-domain logins', () => {
            const logins = {
                // eslint-disable-next-line @typescript-eslint/naming-convention
                '1_user@example.com': {
                    created: '2024-01-01',
                    accountID: 1,
                    partnerID: CONST.PARTNER_ID.EXPENSIFY,
                    partnerUserID: 'user@example.com',
                    lastLogin: '2024-01-02',
                    validatedDate: '2024-01-01',
                },
                // eslint-disable-next-line @typescript-eslint/naming-convention
                '1_card@expensify-policy7c203ee7387a8f06.exfy': {
                    created: '2024-01-01',
                    accountID: 1,
                    partnerID: CONST.PARTNER_ID.EXPENSIFY,
                    partnerUserID: 'card@expensify-policy7c203ee7387a8f06.exfy',
                    lastLogin: '2024-01-02',
                    validatedDate: null,
                },
                // eslint-disable-next-line @typescript-eslint/naming-convention
                '14_device': {
                    created: '2024-01-01',
                    accountID: 1,
                    partnerID: CONST.PARTNER_ID.IPHONE,
                    partnerUserID: 'device@example.com',
                    lastLogin: '2024-01-02',
                    validatedDate: null,
                },
            };

            const result = UserUtils.expensifyLoginsSelector(logins);

            expect(Object.keys(result ?? {})).toEqual(['user@example.com']);
        });
    });

    describe('getDeviceLogins', () => {
        test('returns an empty array when there are no logins', () => {
            expect(UserUtils.getDeviceLogins(undefined)).toEqual([]);
        });

        test('sorts device logins by most recent timestamp first', () => {
            const logins = {
                // eslint-disable-next-line @typescript-eslint/naming-convention
                '14_oldest': {
                    created: '2024-01-01',
                    accountID: 1,
                    partnerID: CONST.PARTNER_ID.IPHONE,
                    partnerUserID: 'oldest@example.com',
                    lastLogin: '2024-01-02',
                    validatedDate: null,
                },
                // eslint-disable-next-line @typescript-eslint/naming-convention
                '16_newest': {
                    created: '2024-01-01',
                    accountID: 1,
                    partnerID: CONST.PARTNER_ID.ANDROID,
                    partnerUserID: 'newest@example.com',
                    lastLogin: '2024-03-10',
                    validatedDate: null,
                },
                // eslint-disable-next-line @typescript-eslint/naming-convention
                '83_middle': {
                    created: '2024-01-01',
                    accountID: 1,
                    partnerID: CONST.PARTNER_ID.NEWDOT,
                    partnerUserID: 'middle@example.com',
                    lastLogin: '2024-02-05',
                    validatedDate: null,
                },
            };

            const result = UserUtils.getDeviceLogins(logins);

            expect(result.map((login) => login.partnerUserID)).toEqual(['newest@example.com', 'middle@example.com', 'oldest@example.com']);
        });

        test('falls back to created when lastLogin is the default 2008 value', () => {
            const logins = {
                // eslint-disable-next-line @typescript-eslint/naming-convention
                '14_a': {
                    created: '2024-01-01',
                    accountID: 1,
                    partnerID: CONST.PARTNER_ID.IPHONE,
                    partnerUserID: 'a@example.com',
                    lastLogin: '2008-01-01',
                    validatedDate: null,
                },
                // eslint-disable-next-line @typescript-eslint/naming-convention
                '16_b': {
                    created: '2024-05-01',
                    accountID: 1,
                    partnerID: CONST.PARTNER_ID.ANDROID,
                    partnerUserID: 'b@example.com',
                    lastLogin: '2008-01-01',
                    validatedDate: null,
                },
            };

            const result = UserUtils.getDeviceLogins(logins);

            expect(result.map((login) => login.partnerUserID)).toEqual(['b@example.com', 'a@example.com']);
        });
    });

    describe('integrationServerLoginsSelector', () => {
        test('returns an empty array when there are no logins', () => {
            // Given the logins key hasn't loaded
            // When the Integration Server logins are selected
            const result = UserUtils.integrationServerLoginsSelector(undefined);

            // Then the contact methods page gets an empty list, so it shows no Integrations section
            expect(result).toEqual([]);
        });

        test('keeps only Integration Server logins', () => {
            // Given an account with an email contact method, a device login, the standard Integration Server login and two issued to OAuth partners,
            // one of which reached the client before the server sent partner names
            const logins = {
                // eslint-disable-next-line @typescript-eslint/naming-convention
                '1_user@example.com': {
                    created: '2024-01-01',
                    accountID: 1,
                    partnerID: CONST.PARTNER_ID.EXPENSIFY,
                    partnerUserID: 'user@example.com',
                    lastLogin: '2024-01-02',
                    validatedDate: '2024-01-01',
                },
                // eslint-disable-next-line @typescript-eslint/naming-convention
                '14_device': {
                    created: '2024-01-01',
                    accountID: 1,
                    partnerID: CONST.PARTNER_ID.IPHONE,
                    partnerUserID: 'device@example.com',
                    lastLogin: '2024-01-02',
                    validatedDate: null,
                },
                // eslint-disable-next-line @typescript-eslint/naming-convention
                '53_aa_user_example_com': {
                    created: '2024-01-01',
                    accountID: 1,
                    partnerID: CONST.PARTNER_ID.INTEGRATIONS,
                    partnerUserID: 'aa_user_example_com',
                    lastLogin: '2024-01-02',
                    validatedDate: null,
                },
                // eslint-disable-next-line @typescript-eslint/naming-convention
                '201_is-oauth-0123456789abcdef': {
                    created: '2024-01-01',
                    accountID: 1,
                    partnerID: 201,
                    partnerUserID: 'is-oauth-0123456789abcdef',
                    lastLogin: '2024-01-02',
                    validatedDate: null,
                    integrationPartnerName: 'Acme',
                },
                // eslint-disable-next-line @typescript-eslint/naming-convention
                '202_is-oauth-fedcba9876543210': {
                    created: '2024-01-01',
                    accountID: 1,
                    partnerID: 202,
                    partnerUserID: 'is-oauth-fedcba9876543210',
                    lastLogin: '2024-01-02',
                    validatedDate: null,
                },
            };

            // When the Integration Server logins are selected
            const result = UserUtils.integrationServerLoginsSelector(logins);

            // Then only the Integration Server logins are kept, including the one without a name, because the other logins have their own sections and pages
            expect(result.map((login) => login.partnerUserID)).toEqual(['aa_user_example_com', 'is-oauth-0123456789abcdef', 'is-oauth-fedcba9876543210']);
        });

        test('ignores malformed logins and Expensify logins that resemble Integration Server logins', () => {
            // Given an Expensify login whose ID has the Integration Server OAuth prefix and a malformed login without an ID
            const logins = {
                expensifyLogin: {
                    created: '2024-01-01',
                    accountID: 1,
                    partnerID: CONST.PARTNER_ID.EXPENSIFY,
                    partnerUserID: 'is-oauth-0123456789abcdef',
                    lastLogin: '2024-01-02',
                    validatedDate: '2024-01-01',
                },
                malformedLogin: {
                    created: '2024-01-01',
                    accountID: 1,
                    partnerID: 201,
                    partnerUserID: '',
                    lastLogin: '2024-01-02',
                    validatedDate: null,
                },
            };

            // When the Integration Server logins are selected
            const result = UserUtils.integrationServerLoginsSelector(logins);

            // Then neither login is exposed as an Integration Server contact method
            expect(result).toEqual([]);
        });

        test('selects one Integration Server login by its partner user ID', () => {
            // Given two Integration Server logins
            const logins: Logins = {
                firstLogin: {
                    created: '2024-01-01',
                    accountID: 1,
                    partnerID: CONST.PARTNER_ID.INTEGRATIONS,
                    partnerUserID: 'first_integration_login',
                    lastLogin: '2024-01-02',
                    validatedDate: null,
                },
                secondLogin: {
                    created: '2024-01-01',
                    accountID: 1,
                    partnerID: CONST.PARTNER_ID.INTEGRATIONS,
                    partnerUserID: 'second_integration_login',
                    lastLogin: '2024-01-02',
                    validatedDate: null,
                },
            };

            // When one login is selected by its partner user ID
            const result = UserUtils.integrationServerLoginSelector('second_integration_login')(logins);

            // Then the selector returns only the requested login
            expect(result?.partnerUserID).toBe('second_integration_login');
        });
    });

    describe('hasIntegrationServerLoginError', () => {
        test('returns true when an Integration Server login has a revoke error', () => {
            // Given an Integration Server login whose revoke request failed
            const logins: Logins = {
                integrationLogin: {
                    created: '2024-01-01',
                    accountID: 1,
                    partnerID: CONST.PARTNER_ID.INTEGRATIONS,
                    partnerUserID: 'aa_user_example_com',
                    lastLogin: '2024-01-02',
                    validatedDate: null,
                    errorFields: {
                        revoke: {message: 'Unable to revoke login'},
                        defaultLogin: undefined,
                        alertLogin: undefined,
                        validateLogin: undefined,
                        addedLogin: undefined,
                        deletedLogin: undefined,
                        validateCodeSent: undefined,
                        whatsAppPreference: undefined,
                    },
                },
            };

            // When the settings indicator state is selected
            const result = UserUtils.hasIntegrationServerLoginError(logins);

            // Then the error is surfaced to the parent settings pages
            expect(result).toBe(true);
        });
    });

    describe('getIntegrationServerLoginCopy', () => {
        const baseLogin = {
            created: '2024-01-01',
            accountID: 1,
            lastLogin: '2024-01-02',
            validatedDate: null,
        };

        test('names the standard Integration Server login "Integrations"', () => {
            // Given the standard Integration Server login, which has no partner name
            const login = {...baseLogin, partnerID: CONST.PARTNER_ID.INTEGRATIONS, partnerUserID: 'aa_user_example_com'};

            // When its copy is built
            const result = UserUtils.getIntegrationServerLoginCopy(login, translateLocal);

            // Then it describes the Integration Server API, since no partner issued it
            expect(result).toEqual({
                title: translateLocal('contacts.integrationServerLogin.title'),
                description: translateLocal('contacts.integrationServerLogin.description'),
                removeDescription: translateLocal('contacts.integrationServerLogin.removeDescription'),
            });
        });

        test('names an OAuth partner login after the partner', () => {
            // Given a login issued to the Acme OAuth partner
            const login = {...baseLogin, partnerID: 201, partnerUserID: 'is-oauth-0123456789abcdef', integrationPartnerName: 'Acme'};

            // When its copy is built
            const result = UserUtils.getIntegrationServerLoginCopy(login, translateLocal);

            // Then the label and text use the partner's name, so the user can tell which integration they would revoke
            expect(result).toEqual({
                title: 'Acme',
                description: translateLocal('contacts.integrationServerLogin.partnerDescription', {partnerName: 'Acme'}),
                removeDescription: translateLocal('contacts.integrationServerLogin.partnerRemoveDescription', {partnerName: 'Acme'}),
            });
        });
    });
});
