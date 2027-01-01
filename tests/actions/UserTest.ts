import * as ActiveClientManager from '@libs/ActiveClientManager';
import AgentZeroOptimisticStore from '@libs/AgentZeroOptimisticStore';
import * as API from '@libs/API';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {openClassicSignOutAfter} from '@libs/ClassicSignIn';
import DateUtils from '@libs/DateUtils';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import * as SequentialQueue from '@libs/Network/SequentialQueue';
import Pusher from '@libs/Pusher';
import type {EventData} from '@libs/Pusher/types';
import PusherUtils from '@libs/PusherUtils';
import * as RequestModule from '@libs/Request';
import playSound, {SOUNDS} from '@libs/Sound';
import Visibility from '@libs/Visibility';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {NewLogin} from '@src/types/onyx';
import type {OnyxServerUpdate} from '@src/types/onyx/OnyxUpdatesFromServer';

import {CONST as COMMON_CONST} from 'expensify-common';
import Onyx from 'react-native-onyx';

import * as App from '../../src/libs/actions/App';
import * as OnyxUpdatesReliably from '../../src/libs/actions/applyOnyxUpdatesReliably';
import * as DeviceActions from '../../src/libs/actions/Device';
import redirectToSignIn from '../../src/libs/actions/SignInRedirect';
import * as UserActions from '../../src/libs/actions/User';
import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import PusherHelper from '../utils/PusherHelper';
import {anyArray, anyObject, anyString, formatPhoneNumber} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/API');
jest.mock('../../src/libs/actions/SignInRedirect');
jest.mock('@libs/ClassicSignIn');
jest.mock('@libs/Sound', () => ({
    __esModule: true,
    default: jest.fn(),
    SOUNDS: {SUCCESS: 'success', ATTENTION: 'attention', RECEIVE: 'receive'},
}));

const mockAPI = jest.mocked(API);

describe('actions/User', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(() => {
        jest.clearAllMocks();
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    describe('updateTheme', () => {
        it('only stores the theme locally for a passed anonymous session even when the stored session is signed in', async () => {
            // Given a signed-in session stored in Onyx
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1, email: 'user@example.com'});
            await waitForBatchedUpdates();
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write');

            // When the theme is updated for an anonymous session passed by the caller
            UserActions.updateTheme(CONST.THEME.DARK_CONTRAST, false, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});
            await waitForBatchedUpdates();

            // Then the passed session decides: the preference is saved locally and not sent to the server
            expect(apiWriteSpy).not.toHaveBeenCalled();
            expect(await getOnyxValue(ONYXKEYS.PREFERRED_THEME)).toBe(CONST.THEME.DARK_CONTRAST);
            apiWriteSpy.mockRestore();
        });

        it('sends the theme to the server for a passed signed-in session even when the stored session is anonymous', async () => {
            // Given an anonymous session with an accountID stored in Onyx, as during an anonymous-to-signed-in transition
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1, authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});
            await waitForBatchedUpdates();
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write');

            // When the theme is updated for a signed-in session passed by the caller
            UserActions.updateTheme(CONST.THEME.DARK_CONTRAST, false, {accountID: 1, email: 'user@example.com'});
            await waitForBatchedUpdates();

            // Then the passed session decides: the preference is saved on the server for the signed-in user
            expect(apiWriteSpy).toHaveBeenCalledTimes(1);
            apiWriteSpy.mockRestore();
        });
    });

    describe('joinIntegrationWaitlist', () => {
        afterEach(() => {
            jest.restoreAllMocks();
        });

        it.each([
            {integration: CONST.POLICY.CONNECTIONS.NAME.EXACT_ONLINE, nvpKey: ONYXKEYS.NVP_EXACT_ONLINE_WAITLIST, field: 'exactOnlineWaitlist'},
            {integration: CONST.POLICY.CONNECTIONS.NAME.ODOO, nvpKey: ONYXKEYS.NVP_ODOO_WAITLIST, field: 'odooWaitlist'},
        ] as const)('queues the $integration signup timestamp with a rollback to the absent value', ({integration, nvpKey, field}) => {
            // Given the account has not joined the waitlist
            const signupTimestamp = '2026-10-14 10:00:00.000';
            const errorTimestamp = 1;
            const getDBTime = jest.spyOn(DateUtils, 'getDBTime').mockReturnValue(signupTimestamp);
            jest.spyOn(DateUtils, 'getMicroseconds').mockReturnValue(errorTimestamp);

            // When the account joins the waitlist
            UserActions.joinIntegrationWaitlist(integration);

            // Then the queued request and confirmed signup share one timestamp, with the previous value restored on failure
            expect(getDBTime).toHaveBeenCalledTimes(1);
            expect(mockAPI.write).toHaveBeenCalledTimes(1);
            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.SET_NAME_VALUE_PAIR,
                {name: nvpKey, value: signupTimestamp},
                {
                    optimisticData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.ACCOUNT,
                            value: {pendingFields: {[field]: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}, errorFields: {[field]: null}},
                        },
                    ],
                    successData: [
                        {onyxMethod: Onyx.METHOD.MERGE, key: nvpKey, value: signupTimestamp},
                        {onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.ACCOUNT, value: {pendingFields: {[field]: null}}},
                    ],
                    failureData: [
                        {onyxMethod: Onyx.METHOD.MERGE, key: nvpKey, value: ''},
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.ACCOUNT,
                            value: {pendingFields: {[field]: null}, errorFields: {[field]: {[errorTimestamp]: anyString}}},
                        },
                    ],
                },
            );
        });
    });

    describe('joinAccountingIntegrationWaitlist', () => {
        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('tracks the signup for the workspace without rewriting the waitlist', () => {
            // Given the user joins the Sage Accounting waitlist for a workspace
            const errorTimestamp = 1;
            jest.spyOn(DateUtils, 'getMicroseconds').mockReturnValue(errorTimestamp);

            // When the request is sent
            UserActions.joinAccountingIntegrationWaitlist('policy', CONST.POLICY.CONNECTIONS.NAME.SAGE_ACCOUNTING);

            // Then only this workspace's signup changes, since the server sends back the whole waitlist and a saved copy could overwrite newer ones
            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.JOIN_ACCOUNTING_INTEGRATION_WAITLIST,
                {policyID: 'policy', connectionName: CONST.POLICY.CONNECTIONS.NAME.SAGE_ACCOUNTING},
                {
                    optimisticData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.ACCOUNTING_INTEGRATION_WAITLIST_REQUESTS,
                            value: {policy: {[CONST.POLICY.CONNECTIONS.NAME.SAGE_ACCOUNTING]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, errors: null}}},
                        },
                    ],
                    successData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.ACCOUNTING_INTEGRATION_WAITLIST_REQUESTS,
                            value: {policy: {[CONST.POLICY.CONNECTIONS.NAME.SAGE_ACCOUNTING]: null}},
                        },
                    ],
                    failureData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.ACCOUNTING_INTEGRATION_WAITLIST_REQUESTS,
                            value: {policy: {[CONST.POLICY.CONNECTIONS.NAME.SAGE_ACCOUNTING]: {pendingAction: null, errors: {[errorTimestamp]: anyString}}}},
                        },
                    ],
                },
            );
        });

        it('removes only the failed signup when its error is dismissed', async () => {
            // Given a failed Sage Accounting signup next to a pending one for the same workspace
            const errorTimestamp = 1;
            const pendingSignup = {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD};
            await Onyx.set(ONYXKEYS.ACCOUNTING_INTEGRATION_WAITLIST_REQUESTS, {
                policy: {[CONST.POLICY.CONNECTIONS.NAME.SAGE_ACCOUNTING]: {errors: {[errorTimestamp]: 'Signup failed'}}, [CONST.POLICY.CONNECTIONS.NAME.EXACT_ONLINE]: pendingSignup},
            });

            // When the user dismisses the error
            UserActions.clearAccountingIntegrationWaitlistError('policy', CONST.POLICY.CONNECTIONS.NAME.SAGE_ACCOUNTING);
            await waitForBatchedUpdates();

            // Then the failed signup is gone so Join waitlist is offered again, and the other signup stays
            expect(await getOnyxValue(ONYXKEYS.ACCOUNTING_INTEGRATION_WAITLIST_REQUESTS)).toEqual({policy: {[CONST.POLICY.CONNECTIONS.NAME.EXACT_ONLINE]: pendingSignup}});
        });
    });

    describe('clearContactMethod', () => {
        it('should return early when contactMethods array is empty', async () => {
            // Given an empty array
            const contactMethods: string[] = [];

            // When clearContactMethod is called
            UserActions.clearContactMethod(contactMethods);
            await waitForBatchedUpdates();

            // Then LOGINS should remain unchanged (null/undefined)
            const loginList = await new Promise<Record<string, unknown> | null>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.LOGINS,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value ?? null);
                    },
                });
            });

            expect(loginList).toBeNull();
        });

        it('should clear a single contact method from LOGIN_LIST', async () => {
            // Given a login list with a contact method
            const contactMethod = 'test@example.com';
            const initialLoginList = {
                [`1_${contactMethod}`]: {
                    partnerID: 1,
                    partnerUserID: contactMethod,
                    validatedDate: '2024-01-01',
                },
            };

            await Onyx.merge(ONYXKEYS.LOGINS, initialLoginList);
            await waitForBatchedUpdates();

            // When clearContactMethod is called with that contact method
            UserActions.clearContactMethod([contactMethod]);
            await waitForBatchedUpdates();

            // Then the contact method should be set to null in LOGINS
            const loginList = await new Promise<Record<string, unknown> | null>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.LOGINS,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value ?? null);
                    },
                });
            });

            expect(loginList).toEqual({});
        });

        it('should clear multiple contact methods from LOGIN_LIST', async () => {
            // Given a login list with multiple contact methods
            const contactMethod1 = 'test1@example.com';
            const contactMethod2 = 'test2@example.com';
            const contactMethod3 = 'test3@example.com';
            const initialLoginList = {
                [`1_${contactMethod1}`]: {
                    partnerID: 1,
                    partnerUserID: contactMethod1,
                    validatedDate: '2024-01-01',
                },
                [`1_${contactMethod2}`]: {
                    partnerID: 1,
                    partnerUserID: contactMethod2,
                    validatedDate: '2024-01-02',
                },
                [`1_${contactMethod3}`]: {
                    partnerID: 1,
                    partnerUserID: contactMethod3,
                    validatedDate: '2024-01-03',
                },
            };

            await Onyx.merge(ONYXKEYS.LOGINS, initialLoginList);
            await waitForBatchedUpdates();

            // When clearContactMethod is called with multiple contact methods
            UserActions.clearContactMethod([contactMethod1, contactMethod3]);
            await waitForBatchedUpdates();

            // Then the specified contact methods should be set to null, while others remain unchanged
            const loginList = await new Promise<Record<string, unknown> | null>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.LOGINS,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value ?? null);
                    },
                });
            });

            expect(loginList).toEqual({
                [`1_${contactMethod2}`]: {
                    partnerID: 1,
                    partnerUserID: contactMethod2,
                    validatedDate: '2024-01-02',
                },
            });
        });

        it('should handle clearing contact methods that do not exist in LOGIN_LIST', async () => {
            // Given a login list with some contact methods
            const existingContactMethod = 'existing@example.com';
            const nonExistentContactMethod = 'nonexistent@example.com';
            const initialLoginList = {
                [`1_${existingContactMethod}`]: {
                    partnerID: 1,
                    partnerUserID: existingContactMethod,
                    validatedDate: '2024-01-01',
                },
            };

            await Onyx.merge(ONYXKEYS.LOGINS, initialLoginList);
            await waitForBatchedUpdates();

            // When clearContactMethod is called with both existing and non-existent contact methods
            UserActions.clearContactMethod([existingContactMethod, nonExistentContactMethod]);
            await waitForBatchedUpdates();

            // Then both should be set to null in LOGINS
            const loginList = await new Promise<Record<string, unknown> | null>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.LOGINS,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value ?? null);
                    },
                });
            });

            expect(loginList).toEqual({});
        });
    });

    describe('dismissMarketingWindow', () => {
        it('should dismiss the supplied marketing update key optimistically', async () => {
            const updateKey = 'productUpdateJuly2026';

            UserActions.dismissMarketingWindow(updateKey);
            await waitForBatchedUpdates();

            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.DISMISS_MARKETING_WINDOW,
                {updateKey},
                {
                    optimisticData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.NVP_LAST_DISMISSED_MARKETING_WINDOW,
                            value: updateKey,
                        },
                    ],
                },
            );
        });
    });

    describe('verifyAddSecondaryLoginCode', () => {
        it('should call API.write with correct parameters', async () => {
            // Given a validate code
            const validateCode = '123456';

            // When verifyAddSecondaryLoginCode is called
            UserActions.verifyAddSecondaryLoginCode(validateCode);
            await waitForBatchedUpdates();

            // Then API.write should be called with correct parameters
            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.VERIFY_ADD_SECONDARY_LOGIN_CODE,
                {validateCode},
                expect.objectContaining({
                    optimisticData: anyArray,
                    successData: anyArray,
                    failureData: anyArray,
                }),
            );
        });

        it('should apply optimisticData correctly', async () => {
            // Given a validate code
            const validateCode = '123456';

            // When verifyAddSecondaryLoginCode is called
            UserActions.verifyAddSecondaryLoginCode(validateCode);
            await waitForBatchedUpdates();

            // Then verify the optimisticData structure

            const onyxData = mockAPI.write.mock.calls.at(0)?.[2];
            const optimisticData = onyxData?.optimisticData ?? [];

            expect(optimisticData).toHaveLength(1);
            expect(optimisticData.at(0)).toEqual({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.PENDING_CONTACT_ACTION,
                value: {
                    validateActionCode: validateCode,
                    isLoading: true,
                    errorFields: {
                        validateActionCode: null,
                    },
                },
            });
        });

        it('should have correct successData structure', async () => {
            // Given a validate code
            const validateCode = '123456';

            // When verifyAddSecondaryLoginCode is called
            UserActions.verifyAddSecondaryLoginCode(validateCode);
            await waitForBatchedUpdates();

            // Then verify the successData structure

            const onyxData = mockAPI.write.mock.calls.at(0)?.[2];
            const successData = onyxData?.successData ?? [];

            expect(successData).toHaveLength(2);
            expect(successData.at(0)).toEqual({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.PENDING_CONTACT_ACTION,
                value: {
                    isVerifiedValidateActionCode: true,
                    isLoading: false,
                },
            });
            expect(successData.at(1)).toEqual({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.VALIDATE_ACTION_CODE,
                value: {
                    lastValidateCodeRequestedAt: null,
                    lastValidateCodeReason: null,
                },
            });
        });

        it('should have correct failureData structure', async () => {
            // Given a validate code
            const validateCode = '123456';

            // When verifyAddSecondaryLoginCode is called
            UserActions.verifyAddSecondaryLoginCode(validateCode);
            await waitForBatchedUpdates();

            // Then verify the failureData structure

            const onyxData = mockAPI.write.mock.calls.at(0)?.[2];
            const failureData = onyxData?.failureData ?? [];

            expect(failureData).toHaveLength(1);
            expect(failureData.at(0)).toEqual({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.PENDING_CONTACT_ACTION,
                value: {
                    isVerifiedValidateActionCode: false,
                    isLoading: false,
                },
            });
        });

        it('should apply optimisticData to Onyx when API.write applies it', async () => {
            // Given a validate code and mock API.write that applies optimisticData
            const validateCode = '123456';

            // Mock API.write to apply optimisticData

            mockAPI.write.mockImplementation((_command, _params, options) => {
                if (options?.optimisticData) {
                    for (const update of options.optimisticData) {
                        if (update.onyxMethod === Onyx.METHOD.MERGE) {
                            Onyx.merge(update.key, update.value);
                        }
                    }
                }
                return Promise.resolve();
            });

            // When verifyAddSecondaryLoginCode is called
            UserActions.verifyAddSecondaryLoginCode(validateCode);
            await waitForBatchedUpdates();

            // Then PENDING_CONTACT_ACTION should be updated with optimistic data
            const pendingContactAction = await new Promise<Record<string, unknown> | null>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.PENDING_CONTACT_ACTION,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value ?? null);
                    },
                });
            });

            expect(pendingContactAction).toEqual({
                validateActionCode: validateCode,
                isLoading: true,
                errorFields: {},
            });
        });
    });

    describe('setAlertContactMethod', () => {
        const e164Phone = '+15555551234';
        const phone = `${e164Phone}${CONST.SMS.DOMAIN}`;
        const phoneLoginKey = `${CONST.PARTNER_ID.EXPENSIFY}_${phone}`;
        const defaultEmail = 'user@example.com';
        const defaultLoginKey = `${CONST.PARTNER_ID.EXPENSIFY}_${defaultEmail}`;
        const workEmail = 'work@example.com';
        const workLoginKey = `${CONST.PARTNER_ID.EXPENSIFY}_${workEmail}`;

        it('sends the magic code and flags the new alert login only once the server accepts it', () => {
            // Given alerts go to the user's work email
            const previousAlertContactMethod = workEmail;

            // When the user enters the magic code to move alerts to their phone
            UserActions.setAlertContactMethod(phone, '123456', defaultEmail, previousAlertContactMethod);

            // Then the phone and the code are sent, the phone shows as pending, and the flag moves from the work email to the phone only on success
            const [command, parameters, onyxData] = mockAPI.write.mock.calls.at(0) ?? [];
            expect(command).toBe(WRITE_COMMANDS.SET_ALERT_CONTACT_METHOD);
            expect(parameters).toEqual({partnerUserID: phone, validateCode: '123456'});
            expect(onyxData?.optimisticData?.find((update) => update.key === ONYXKEYS.LOGINS)?.value).toEqual({
                [phoneLoginKey]: {pendingFields: {alertLogin: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}, errorFields: {alertLogin: null}},
            });
            expect(onyxData?.successData?.find((update) => update.key === ONYXKEYS.LOGINS)?.value).toEqual({
                [workLoginKey]: {additionalData: {isAlertLogin: null, isWhatsAppAlert: null}},
                [phoneLoginKey]: {additionalData: {isAlertLogin: true, isWhatsAppAlert: null}, pendingFields: {alertLogin: null}},
            });
        });

        it('clears the flag when alerts go back to the default', () => {
            // Given alerts go to the user's phone
            const previousAlertContactMethod = phone;

            // When the user moves alerts back to their default email
            UserActions.setAlertContactMethod(defaultEmail, '123456', defaultEmail, previousAlertContactMethod);

            // Then no login is flagged, like the server does, so alerts keep following the default if it changes later
            const onyxData = mockAPI.write.mock.calls.at(0)?.[2];
            expect(onyxData?.successData?.find((update) => update.key === ONYXKEYS.LOGINS)?.value).toEqual({
                [phoneLoginKey]: {additionalData: {isAlertLogin: null, isWhatsAppAlert: null}},
                [defaultLoginKey]: {additionalData: {isAlertLogin: null, isWhatsAppAlert: null}, pendingFields: {alertLogin: null}},
            });

            // When the stored default login differs from the session email only in case
            const mixedCaseDefault = 'User@Example.com';
            UserActions.setAlertContactMethod(mixedCaseDefault, '123456', defaultEmail, mixedCaseDefault);

            // Then it's still treated as the default, so it's not flagged and nothing else is cleared
            expect(mockAPI.write.mock.calls.at(1)?.[2]?.successData?.find((update) => update.key === ONYXKEYS.LOGINS)?.value).toEqual({
                [`${CONST.PARTNER_ID.EXPENSIFY}_${mixedCaseDefault}`]: {additionalData: {isAlertLogin: null, isWhatsAppAlert: null}, pendingFields: {alertLogin: null}},
            });
        });

        it('shows an error on the contact method when the request fails', () => {
            // Given alerts go to the default email
            const previousAlertContactMethod = defaultEmail;

            // When the user tries to move them to their phone and the server rejects the request
            UserActions.setAlertContactMethod(phone, '123456', defaultEmail, previousAlertContactMethod);

            // Then the pending state is cleared and the phone gets a generic error under the lowest key, so a specific error from the server wins
            const onyxData = mockAPI.write.mock.calls.at(0)?.[2];
            const failedLogins = JSON.stringify(onyxData?.failureData?.find((update) => update.key === ONYXKEYS.LOGINS)?.value);
            expect(failedLogins).toContain(`"${phoneLoginKey}":{"pendingFields":{"alertLogin":null},"errorFields":{"alertLogin":{`);
            expect(failedLogins).toContain('"alertLogin":{"0":"contacts.genericFailureMessages.setAlertContactMethod"}');
            expect(failedLogins).not.toContain('isAlertLogin');
            expect(failedLogins).not.toContain('isWhatsAppAlert');
        });

        it.each([
            ['a secondary phone to WhatsApp', defaultEmail, true, {isAlertLogin: true, isWhatsAppAlert: true}, {[e164Phone]: true}],
            ['a secondary phone to SMS', defaultEmail, false, {isAlertLogin: true, isWhatsAppAlert: null}, undefined],
            ['the default phone to WhatsApp', phone, true, {isAlertLogin: null, isWhatsAppAlert: true}, {[e164Phone]: true}],
        ])('stores the alert channel on the login when switching %s', (_label, defaultContactMethod, useWhatsApp, additionalData, whatsAppPhones) => {
            // Given a phone that already gets the alerts
            // When the user switches its alert channel
            UserActions.setAlertContactMethod(phone, '123456', defaultContactMethod, phone, useWhatsApp);

            // Then the channel is saved on the login, and nvp_whatsAppPhones only ever gets true, because it just lists the connected phones
            const [command, parameters, onyxData] = mockAPI.write.mock.calls.at(0) ?? [];
            expect(command).toBe(WRITE_COMMANDS.SET_ALERT_CONTACT_METHOD);
            expect(parameters).toEqual({partnerUserID: phone, validateCode: '123456', useWhatsApp});
            expect(onyxData?.successData?.find((update) => update.key === ONYXKEYS.LOGINS)?.value).toEqual({[phoneLoginKey]: {additionalData, pendingFields: {alertLogin: null}}});
            expect(onyxData?.successData?.find((update) => update.key === ONYXKEYS.NVP_WHATSAPP_PHONES)?.value).toEqual(whatsAppPhones);
        });
    });

    describe('setContactMethodWhatsAppPreference', () => {
        const phone = '+16475551234@expensify.sms';
        const e164Phone = '+16475551234';
        const phoneLoginKey = `${CONST.PARTNER_ID.EXPENSIFY}_${phone}`;

        it.each([
            [true, true, null],
            [false, null, true],
        ])('updates nvp_whatsAppPhones optimistically when enabled is %s and undoes it on failure', (enabled, optimisticValue, rollbackValue) => {
            // Given a verified phone contact method
            // When the user connects or disconnects WhatsApp
            UserActions.setContactMethodWhatsAppPreference(phone, enabled);

            // Then SetContactMethodWhatsAppPreference is sent with optimistic Onyx state and undoes it on failure
            const [command, parameters, onyxData] = mockAPI.write.mock.calls.at(0) ?? [];
            expect(command).toBe(WRITE_COMMANDS.SET_CONTACT_METHOD_WHATSAPP_PREFERENCE);
            expect(parameters).toEqual({partnerUserID: phone, enabled});
            expect(onyxData?.optimisticData?.find((update) => update.key === ONYXKEYS.NVP_WHATSAPP_PHONES)?.value).toEqual({[e164Phone]: optimisticValue});
            expect(onyxData?.optimisticData?.find((update) => update.key === ONYXKEYS.LOGINS)?.value).toEqual({
                [phoneLoginKey]: {pendingFields: {whatsAppPreference: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}, errorFields: {whatsAppPreference: null}},
            });
            expect(onyxData?.successData?.find((update) => update.key === ONYXKEYS.LOGINS)?.value).toEqual({
                [phoneLoginKey]: {pendingFields: {whatsAppPreference: null}},
            });
            expect(onyxData?.failureData?.find((update) => update.key === ONYXKEYS.NVP_WHATSAPP_PHONES)?.value).toEqual({[e164Phone]: rollbackValue});
            const failedLogins = JSON.stringify(onyxData?.failureData?.find((update) => update.key === ONYXKEYS.LOGINS)?.value);
            expect(failedLogins).toContain('"whatsAppPreference":{"0":"contacts.genericFailureMessages.setWhatsAppPreference"}');
            expect(failedLogins).not.toContain('additionalData');
        });

        it.each([
            ['both flags', true, true, {isAlertLogin: null, isWhatsAppAlert: null}, {isAlertLogin: true, isWhatsAppAlert: true}],
            ['only isWhatsAppAlert on a default phone', false, true, {isWhatsAppAlert: null}, {isWhatsAppAlert: true}],
        ])('clears %s when removing the WhatsApp alerts row and restores the same on failure', (_label, shouldClearAlertLogin, shouldClearWhatsAppAlert, clearedFlags, restoredFlags) => {
            // Given a verified phone that gets its alerts over WhatsApp
            // When its WhatsApp row is removed
            UserActions.setContactMethodWhatsAppPreference(phone, false, shouldClearAlertLogin, shouldClearWhatsAppAlert);

            // Then only the flags that were set are cleared, and a failure restores exactly those
            const [, , onyxData] = mockAPI.write.mock.calls.at(0) ?? [];
            expect(onyxData?.optimisticData?.find((update) => update.key === ONYXKEYS.LOGINS)?.value).toEqual({
                [phoneLoginKey]: {
                    additionalData: clearedFlags,
                    pendingFields: {whatsAppPreference: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                    errorFields: {whatsAppPreference: null},
                },
            });
            const failedLogins = JSON.stringify(onyxData?.failureData?.find((update) => update.key === ONYXKEYS.LOGINS)?.value);
            expect(failedLogins).toContain(`"additionalData":${JSON.stringify(restoredFlags)}`);
        });

        it('does nothing for non-phone contact methods', () => {
            // Given an email contact method
            // When attempting to toggle its WhatsApp preference
            UserActions.setContactMethodWhatsAppPreference('user@example.com', true);

            // Then no API request is issued
            expect(mockAPI.write).not.toHaveBeenCalled();
        });
    });

    describe('deleteContactMethod', () => {
        it('clears nvp_whatsAppPhones on success for phone logins', () => {
            // Given an existing phone login
            const e164Phone = '+16475551234';
            const phone = `${e164Phone}${CONST.SMS.DOMAIN}`;

            // When deleteContactMethod is called
            UserActions.deleteContactMethod(phone, {});

            // Then successData removes the phone from nvp_whatsAppPhones
            const [command, , onyxData] = mockAPI.write.mock.calls.at(0) ?? [];
            expect(command).toBe(WRITE_COMMANDS.DELETE_CONTACT_METHOD);
            expect(onyxData?.successData?.find((update) => update.key === ONYXKEYS.NVP_WHATSAPP_PHONES)?.value).toEqual({[e164Phone]: null});
        });
    });

    describe('setContactMethodAsDefault', () => {
        it('clears the alert flag on the new default once the server accepts it', () => {
            // Given the phone that gets alerts
            const phone = '+15555551234@expensify.sms';
            const currentUserPersonalDetails = {accountID: 1, login: 'user@example.com', email: 'user@example.com'};

            // When the user makes it their default contact method
            UserActions.setContactMethodAsDefault(currentUserPersonalDetails, phone, formatPhoneNumber, undefined, true, '123456');

            // Then it stops being flagged, like Auth does, because alerts follow the default when nothing else is flagged
            const loginsUpdate = mockAPI.write.mock.calls.at(0)?.[2]?.successData?.find((update) => update.key === ONYXKEYS.LOGINS)?.value;
            expect(loginsUpdate).toEqual({[`${CONST.PARTNER_ID.EXPENSIFY}_${phone}`]: {pendingFields: {defaultLogin: null}, additionalData: {isAlertLogin: null}}});
        });
    });

    describe('dismissContactMethodError', () => {
        it('clears the error but keeps a pending request on the same field', async () => {
            // Given a phone whose alert change failed while its removal is still waiting to be sent
            const phone = '+15555551234@expensify.sms';
            const phoneLoginKey = `${CONST.PARTNER_ID.EXPENSIFY}_${phone}`;
            const errorKey = 1;
            await Onyx.set(ONYXKEYS.LOGINS, {
                [phoneLoginKey]: {
                    created: '2024-01-01',
                    accountID: 1,
                    partnerID: CONST.PARTNER_ID.EXPENSIFY,
                    partnerUserID: phone,
                    lastLogin: '2024-01-02',
                    validatedDate: '2024-01-01',
                    errorFields: {alertLogin: {[errorKey]: 'Error updating contact method. Please try again.'}, deletedLogin: {[errorKey]: 'Failed to delete contact method.'}},
                    pendingFields: {deletedLogin: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                },
            });

            // When the user dismisses the row's errors
            UserActions.dismissContactMethodError(phone, ['alertLogin', 'deletedLogin']);
            await waitForBatchedUpdates();

            // Then the errors are gone, and the removal still shows as pending
            const logins = await getOnyxValue(ONYXKEYS.LOGINS);
            expect(logins?.[phoneLoginKey]?.errorFields?.alertLogin).toBeUndefined();
            expect(logins?.[phoneLoginKey]?.errorFields?.deletedLogin).toBeUndefined();
            expect(logins?.[phoneLoginKey]?.pendingFields?.deletedLogin).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
        });
    });

    describe('requestValidateCodeAction', () => {
        it.each([null, COMMON_CONST.VALIDATE_CODE_REASONS.ADD_CONTACT_METHOD])('stores the request time and reason together and clears both on failure (%s)', (reasonCode) => {
            // Given a security code request for a contact the caller provides.
            const email = 'user@example.com';

            // When the caller requests a code.
            UserActions.requestValidateCodeAction({email, reasonCode});

            // Then the resend cooldown tracks this request and a failure lets the user try again.
            const [command, , onyxData] = mockAPI.write.mock.calls.at(0) ?? [];
            const optimisticUpdate = onyxData?.optimisticData?.find((update) => update.key === ONYXKEYS.VALIDATE_ACTION_CODE);
            const failureUpdate = onyxData?.failureData?.find((update) => update.key === ONYXKEYS.VALIDATE_ACTION_CODE);
            const anyNumber: unknown = expect.any(Number);

            expect(command).toBe(WRITE_COMMANDS.RESEND_VALIDATE_CODE);
            expect(optimisticUpdate?.value).toEqual(expect.objectContaining({lastValidateCodeRequestedAt: anyNumber, lastValidateCodeReason: reasonCode}));
            expect(failureUpdate?.value).toEqual(expect.objectContaining({lastValidateCodeRequestedAt: null, lastValidateCodeReason: null}));
        });

        it.each([
            {email: 'work@example.com', expectedEmail: 'work@example.com'},
            {email: '', expectedEmail: undefined},
        ])('handles the destination when the request has no reason ($email)', ({email, expectedEmail}) => {
            // Given the caller has a contact or needs to fall back to the session login.

            // When the caller requests a code without a reason.
            UserActions.requestValidateCodeAction({email, reasonCode: null});

            // Then the request uses the supplied contact or lets the network use the session login.
            expect(mockAPI.write.mock.calls.at(0)?.[0]).toBe(WRITE_COMMANDS.RESEND_VALIDATE_CODE);
            expect(mockAPI.write.mock.calls.at(0)?.[1]).toStrictEqual({email: expectedEmail, reasonCode: null});
        });

        it('uses the supplied destination even when the stored logins differ', async () => {
            // Given the caller supplies a contact that differs from the stored logins.
            const email = 'user@example.com';
            const reasonCode = COMMON_CONST.VALIDATE_CODE_REASONS.UPDATE_PERSONAL_DETAILS;
            await Onyx.merge(ONYXKEYS.SESSION, {email: 'login@example.com'});
            await Onyx.merge(ONYXKEYS.ACCOUNT, {primaryLogin: 'work@example.com'});
            await waitForBatchedUpdates();

            // When the caller requests a code.
            UserActions.requestValidateCodeAction({email, reasonCode});

            // Then the request uses the supplied contact and keeps the reason for the code.
            const [command, parameters] = mockAPI.write.mock.calls.at(0) ?? [];
            expect(command).toBe(WRITE_COMMANDS.RESEND_VALIDATE_CODE);
            expect(parameters).toEqual({email, reasonCode});
        });

        it('keeps the card reason and ID when the network supplies the session login', () => {
            // Given the caller supplies a card and leaves the destination blank.
            const params = {reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.REVEAL_CARD_DETAILS, reasonCardID: 885522} as const;

            // When the user requests a code to reveal the card.
            UserActions.requestValidateCodeAction({...params, email: ''});

            // Then the request keeps the card fields and leaves the destination for the network to supply.
            const [command, parameters] = mockAPI.write.mock.calls.at(0) ?? [];
            expect(command).toBe(WRITE_COMMANDS.RESEND_VALIDATE_CODE);
            expect(parameters).toStrictEqual({...params, email: undefined});
        });

        it.each([
            {
                flow: 'card details',
                email: 'work@example.com',
                expectedEmail: 'work@example.com',
                params: {reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.REVEAL_CARD_DETAILS, reasonCardID: 885522},
            },
            {
                flow: 'Copilot',
                email: '+12025550123',
                expectedEmail: `+12025550123${CONST.SMS.DOMAIN}`,
                params: {reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.ADD_DELEGATE, reasonTargetEmail: 'copilot@example.com'},
            },
            {
                flow: 'multifactor authentication',
                email: 'work@example.com',
                expectedEmail: 'work@example.com',
                params: {reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.REGISTER_AUTHENTICATION_KEY},
            },
        ] as const)('normalizes the destination and keeps the reason fields for $flow', ({email, expectedEmail, params}) => {
            // Given the caller supplies an email address or a phone number for the code.

            // When the user requests a code for the protected action.
            UserActions.requestValidateCodeAction({...params, email});

            // Then the request uses a full login and keeps the fields for that action.
            const [command, parameters] = mockAPI.write.mock.calls.at(0) ?? [];
            expect(command).toBe(WRITE_COMMANDS.RESEND_VALIDATE_CODE);
            expect(parameters).toEqual({...params, email: expectedEmail});
        });
    });

    describe('requestEmailUnblock', () => {
        it('should call API.write with USER_UNBLOCK_EMAIL and no params', async () => {
            // Given the user is on the email issue page

            // When requestEmailUnblock is called
            UserActions.requestEmailUnblock();
            await waitForBatchedUpdates();

            // Then API.write targets USER_UNBLOCK_EMAIL with null params, since the backend derives the email from the session
            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.USER_UNBLOCK_EMAIL,
                null,
                expect.objectContaining({
                    optimisticData: anyArray,
                    successData: anyArray,
                    failureData: anyArray,
                }),
            );
        });

        it('should set isUnblockingEmail optimistically', async () => {
            // When requestEmailUnblock is called
            UserActions.requestEmailUnblock();
            await waitForBatchedUpdates();

            // Then the optimistic update flags the account as unblocking
            const onyxData = mockAPI.write.mock.calls.at(0)?.[2];
            const optimisticUpdate = onyxData?.optimisticData?.find((update) => update.key === ONYXKEYS.ACCOUNT);

            expect(optimisticUpdate?.value).toEqual({isUnblockingEmail: true});
        });

        it('should clear isUnblockingEmail on both success and failure without writing to account.errors', async () => {
            // When requestEmailUnblock is called
            UserActions.requestEmailUnblock();
            await waitForBatchedUpdates();

            // Then both branches clear the loading flag, and neither writes account.errors: the ConfirmModal on
            // EmailIssuePage is the only failure surface (deliberate deviation from the generic-error spec).
            const onyxData = mockAPI.write.mock.calls.at(0)?.[2];
            const successUpdate = onyxData?.successData?.find((update) => update.key === ONYXKEYS.ACCOUNT);
            const failureUpdate = onyxData?.failureData?.find((update) => update.key === ONYXKEYS.ACCOUNT);

            expect(successUpdate?.value).toEqual({isUnblockingEmail: false});
            expect(failureUpdate?.value).toEqual({isUnblockingEmail: false});
        });
    });

    describe('validateSecondaryLogin', () => {
        beforeEach(() => {
            jest.spyOn(DeviceActions, 'getDeviceInfoWithID').mockResolvedValue('{"deviceID":"test-device"}');
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('should clear the validate-code stamp in successData alongside validated: true', async () => {
            const contactMethod = 'test@example.com';
            const validateCode = '123456';

            UserActions.validateSecondaryLogin(contactMethod, validateCode);
            await waitForBatchedUpdates();

            const onyxData = mockAPI.write.mock.calls.at(0)?.[2];
            const successData = onyxData?.successData ?? [];
            const validateActionCodeUpdate = successData.find((update) => update.key === ONYXKEYS.VALIDATE_ACTION_CODE);
            const accountUpdate = successData.find((update) => update.key === ONYXKEYS.ACCOUNT);

            expect(validateActionCodeUpdate).toEqual({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.VALIDATE_ACTION_CODE,
                value: {
                    lastValidateCodeRequestedAt: null,
                    lastValidateCodeReason: null,
                },
            });
            expect(accountUpdate?.value).toEqual(expect.objectContaining({validated: true}));
        });

        it('should not clear the validate-code stamp in failureData', async () => {
            const contactMethod = 'test@example.com';
            const validateCode = '123456';

            UserActions.validateSecondaryLogin(contactMethod, validateCode);
            await waitForBatchedUpdates();

            const onyxData = mockAPI.write.mock.calls.at(0)?.[2];
            const failureData = onyxData?.failureData ?? [];
            const validateActionCodeUpdate = failureData.find((update) => update.key === ONYXKEYS.VALIDATE_ACTION_CODE);

            expect(validateActionCodeUpdate).toBeUndefined();
        });
    });

    describe('addNewContactMethod', () => {
        it('should call API.write with correct parameters when validateCode is provided', async () => {
            // Given a contact method and validate code
            const contactMethod = 'test@example.com';
            const validateCode = '123456';

            // When addNewContactMethod is called
            UserActions.addNewContactMethod(contactMethod, validateCode);
            await waitForBatchedUpdates();

            // Then API.write should be called with correct parameters
            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.ADD_NEW_CONTACT_METHOD,
                {partnerUserID: contactMethod, validateCode},
                expect.objectContaining({
                    optimisticData: anyArray,
                    successData: anyArray,
                    failureData: anyArray,
                }),
            );
        });

        it('should send sendViaWhatsApp and optimistically update nvp_whatsAppPhones when enabled', () => {
            // Given a user adding a new phone number with WhatsApp delivery selected
            const e164Phone = '+16475551234';
            const phone = `${e164Phone}${CONST.SMS.DOMAIN}`;

            // When addNewContactMethod is called with sendViaWhatsApp=true
            UserActions.addNewContactMethod(phone, '123456', true);

            // Then AddNewContactMethod carries sendViaWhatsApp and updates nvp_whatsAppPhones with failure rollback
            const [command, parameters, onyxData] = mockAPI.write.mock.calls.at(0) ?? [];
            expect(command).toBe(WRITE_COMMANDS.ADD_NEW_CONTACT_METHOD);
            expect(parameters).toEqual({partnerUserID: phone, validateCode: '123456', sendViaWhatsApp: true});
            expect(onyxData?.optimisticData?.find((update) => update.key === ONYXKEYS.NVP_WHATSAPP_PHONES)?.value).toEqual({[e164Phone]: true});
            expect(onyxData?.failureData?.find((update) => update.key === ONYXKEYS.NVP_WHATSAPP_PHONES)?.value).toEqual({[e164Phone]: null});
        });

        it('should call API.write with empty validateCode when validateCode is not provided', async () => {
            // Given a contact method without validate code
            const contactMethod = 'test@example.com';

            // When addNewContactMethod is called without validateCode
            UserActions.addNewContactMethod(contactMethod);
            await waitForBatchedUpdates();

            // Then API.write should be called with empty validateCode
            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.ADD_NEW_CONTACT_METHOD,
                {partnerUserID: contactMethod, validateCode: ''},
                expect.objectContaining({
                    optimisticData: anyArray,
                    successData: anyArray,
                    failureData: anyArray,
                }),
            );
        });

        it('should have correct optimisticData structure', async () => {
            // Given a contact method
            const contactMethod = 'test@example.com';

            // When addNewContactMethod is called
            UserActions.addNewContactMethod(contactMethod);
            await waitForBatchedUpdates();

            // Then verify the optimisticData structure

            const onyxData = mockAPI.write.mock.calls.at(0)?.[2];
            const optimisticData = onyxData?.optimisticData ?? [];

            expect(optimisticData).toHaveLength(3);

            // Verify LOGINS update
            const loginListUpdate = optimisticData.find((update) => update.key === ONYXKEYS.LOGINS);
            expect(loginListUpdate).toEqual({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.LOGINS,
                value: {
                    [`1_${contactMethod}`]: {
                        partnerID: 1,
                        partnerUserID: contactMethod,
                        validatedDate: '',
                        errorFields: {
                            addedLogin: null,
                        },
                    },
                },
            });

            // Verify ACCOUNT update
            const accountUpdate = optimisticData.find((update) => update.key === ONYXKEYS.ACCOUNT);
            expect(accountUpdate).toEqual({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.ACCOUNT,
                value: {isLoading: true},
            });

            // Verify PENDING_CONTACT_ACTION update
            const pendingContactActionUpdate = optimisticData.find((update) => update.key === ONYXKEYS.PENDING_CONTACT_ACTION);
            expect(pendingContactActionUpdate).toEqual({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.PENDING_CONTACT_ACTION,
                value: {
                    contactMethod,
                    isLoading: true,
                    errorFields: {
                        actionVerified: null,
                    },
                },
            });
        });

        it('should have correct successData structure', async () => {
            // Given a contact method
            const contactMethod = 'test@example.com';

            // When addNewContactMethod is called
            UserActions.addNewContactMethod(contactMethod);
            await waitForBatchedUpdates();

            // Then verify the successData structure
            const onyxData = mockAPI.write.mock.calls.at(0)?.[2];
            const successData = onyxData?.successData ?? [];

            expect(successData).toHaveLength(2);

            // Verify PENDING_CONTACT_ACTION success update
            const pendingContactActionUpdate = successData.find((update) => update.key === ONYXKEYS.PENDING_CONTACT_ACTION);
            expect(pendingContactActionUpdate).toEqual({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.PENDING_CONTACT_ACTION,
                value: {
                    actionVerified: true,
                    isLoading: false,
                    isVerifiedValidateActionCode: false,
                    validateActionCode: null,
                },
            });

            // Verify ACCOUNT success update
            const accountUpdate = successData.find((update) => update.key === ONYXKEYS.ACCOUNT);
            expect(accountUpdate).toEqual({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.ACCOUNT,
                value: {isLoading: false},
            });
        });

        it('should have correct failureData structure', async () => {
            // Given a contact method
            const contactMethod = 'test@example.com';

            // When addNewContactMethod is called
            UserActions.addNewContactMethod(contactMethod);
            await waitForBatchedUpdates();

            // Then verify the failureData structure

            const onyxData = mockAPI.write.mock.calls.at(0)?.[2];
            const failureData = onyxData?.failureData ?? [];

            expect(failureData).toHaveLength(3);

            // Verify ACCOUNT failure update
            const accountUpdate = failureData.find((update) => update.key === ONYXKEYS.ACCOUNT);
            expect(accountUpdate).toEqual({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.ACCOUNT,
                value: {isLoading: false},
            });

            // Verify PENDING_CONTACT_ACTION failure update
            const pendingContactActionUpdate = failureData.find((update) => update.key === ONYXKEYS.PENDING_CONTACT_ACTION);
            expect(pendingContactActionUpdate).toEqual({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.PENDING_CONTACT_ACTION,
                value: {
                    isLoading: false,
                    actionVerified: false,
                },
            });
        });

        it('should show the server error over the generic fallback even when the device clock is ahead of the server', async () => {
            // Given a server error stamped by the server clock and a device clock 3 seconds ahead of it
            const contactMethod = 'test@example.com';
            const serverErrorKey = Date.now() * 1000;
            const serverErrorMessage = 'Cannot add an existing Expensify account as a new contact method.';
            const dateNowSpy = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 3000);

            // And a failing request whose server response writes its error before failureData is applied
            mockAPI.write.mockImplementation((_command, _params, options) => {
                Onyx.merge(ONYXKEYS.LOGINS, {[`1_${contactMethod}`]: {errorFields: {addedLogin: {[serverErrorKey]: serverErrorMessage}}}});
                for (const update of options?.failureData ?? []) {
                    Onyx.merge(update.key, update.value);
                }
                return Promise.resolve();
            });

            // When addNewContactMethod is called
            UserActions.addNewContactMethod(contactMethod);
            await waitForBatchedUpdates();
            dateNowSpy.mockRestore();

            // Then the fallback is keyed with 0, so the server error sorts as the latest error and is shown
            const logins = await getOnyxValue(ONYXKEYS.LOGINS);
            const login = logins?.[`1_${contactMethod}`];
            expect(Object.keys(login?.errorFields?.addedLogin ?? {})).toContain('0');
            expect(getLatestErrorField(login, 'addedLogin')).toEqual({[serverErrorKey]: serverErrorMessage});
        });

        it('should show the generic fallback when the server does not send an error', async () => {
            // Given a contact method and a failing request with no server error
            const contactMethod = 'test@example.com';
            mockAPI.write.mockImplementation((_command, _params, options) => {
                for (const update of options?.failureData ?? []) {
                    Onyx.merge(update.key, update.value);
                }
                return Promise.resolve();
            });

            // When addNewContactMethod is called
            UserActions.addNewContactMethod(contactMethod);
            await waitForBatchedUpdates();

            // Then the fallback is the only error, so it is still shown
            const logins = await getOnyxValue(ONYXKEYS.LOGINS);
            const latestError = getLatestErrorField(logins?.[`1_${contactMethod}`], 'addedLogin');
            expect(Object.keys(latestError)).toEqual(['0']);
            expect(Object.values(latestError).at(0)).toBeTruthy();
        });

        it('should apply optimisticData to Onyx when API.write applies it', async () => {
            // Given a contact method and mock API.write that applies optimisticData
            const contactMethod = 'test@example.com';

            // Mock API.write to apply optimisticData

            mockAPI.write.mockImplementation((_command, _params, options) => {
                if (options?.optimisticData) {
                    for (const update of options.optimisticData) {
                        if (update.onyxMethod === Onyx.METHOD.MERGE) {
                            Onyx.merge(update.key, update.value);
                        }
                    }
                }
                return Promise.resolve();
            });

            // When addNewContactMethod is called
            UserActions.addNewContactMethod(contactMethod);
            await waitForBatchedUpdates();

            // Then LOGINS should be updated with the new contact method
            const loginList = await new Promise<Record<string, unknown> | null>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.LOGINS,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value ?? null);
                    },
                });
            });

            expect(loginList?.[`1_${contactMethod}`]).toEqual({
                partnerID: 1,
                partnerUserID: contactMethod,
                validatedDate: '',
                errorFields: {},
            });

            // Then ACCOUNT should have isLoading: true
            const account = await new Promise<{isLoading?: boolean} | null>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.ACCOUNT,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value ?? null);
                    },
                });
            });

            expect(account?.isLoading).toBe(true);

            // Then PENDING_CONTACT_ACTION should be updated
            const pendingContactAction = await new Promise<Record<string, unknown> | null>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.PENDING_CONTACT_ACTION,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value ?? null);
                    },
                });
            });

            expect(pendingContactAction).toEqual({
                contactMethod,
                isLoading: true,
                errorFields: {},
            });
        });
    });

    describe('openMultifactorAuthenticationRevokePage', () => {
        it('should call API.read with the correct command', () => {
            // When the function is called
            UserActions.openMultifactorAuthenticationRevokePage();

            // Then it should issue a read API call with the correct command
            expect(mockAPI.read).toHaveBeenCalledWith(READ_COMMANDS.OPEN_MULTIFACTOR_AUTHENTICATION_REVOKE_PAGE, null);
        });
    });

    describe('lockAccount', () => {
        const currentUserAccountID = 999;
        it('should execute with explicit accountID ', async () => {
            const accountID = 123456;
            UserActions.lockAccount(currentUserAccountID, accountID, undefined, undefined);

            await waitForBatchedUpdates();

            expect(mockAPI.makeRequestWithSideEffects).toHaveBeenCalledWith(
                SIDE_EFFECT_REQUEST_COMMANDS.LOCK_ACCOUNT,
                {accountID},
                expect.objectContaining({
                    optimisticData: anyArray,
                    successData: anyArray,
                    failureData: anyArray,
                }),
            );
        });

        it('should execute without accountID (uses current user)', async () => {
            UserActions.lockAccount(currentUserAccountID, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            expect(mockAPI.makeRequestWithSideEffects).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.LOCK_ACCOUNT, {accountID: currentUserAccountID}, anyObject);
        });

        it('should pass domainAccountID and domainName as params when provided', async () => {
            const accountID = 100;
            const domainAccountID = 200;
            const domainName = 'expensify.com';

            UserActions.lockAccount(currentUserAccountID, accountID, domainAccountID, domainName);
            await waitForBatchedUpdates();

            expect(mockAPI.makeRequestWithSideEffects).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.LOCK_ACCOUNT, {accountID, domainAccountID, domainName}, anyObject);
        });

        describe('when locking current user (no accountID or matching currentUserAccountID)', () => {
            it('should include correct ACCOUNT optimistic, success, and failure data', async () => {
                UserActions.lockAccount(currentUserAccountID, undefined, undefined, undefined);
                await waitForBatchedUpdates();

                const onyxData = mockAPI.makeRequestWithSideEffects.mock.calls.at(0)?.[2];

                const optimisticAccountUpdate = onyxData?.optimisticData?.find((update) => update.key === ONYXKEYS.ACCOUNT);
                expect(optimisticAccountUpdate).toEqual({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.ACCOUNT,
                    value: {
                        isLoading: true,
                        lockAccount: {errors: null},
                    },
                });

                const successAccountUpdate = onyxData?.successData?.find((update) => update.key === ONYXKEYS.ACCOUNT);
                expect(successAccountUpdate).toEqual({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.ACCOUNT,
                    value: {
                        isLoading: false,
                        lockAccount: {errors: null},
                    },
                });

                const failureAccountUpdate = onyxData?.failureData?.find((update) => update.key === ONYXKEYS.ACCOUNT);
                expect(failureAccountUpdate).toEqual(
                    expect.objectContaining({
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: ONYXKEYS.ACCOUNT,
                        value: expect.objectContaining({
                            isLoading: false,
                            errors: anyObject,
                        }),
                    }),
                );
            });

            it('should NOT include domain-related onyx data', async () => {
                UserActions.lockAccount(currentUserAccountID, undefined, undefined, undefined);
                await waitForBatchedUpdates();

                const onyxData = mockAPI.makeRequestWithSideEffects.mock.calls.at(0)?.[2];

                expect(
                    onyxData?.optimisticData?.some(
                        (update) =>
                            update.key.startsWith(ONYXKEYS.COLLECTION.DOMAIN) ||
                            update.key.startsWith(ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS) ||
                            update.key.startsWith(ONYXKEYS.COLLECTION.DOMAIN_ERRORS),
                    ) ?? false,
                ).toBe(false);
                expect(
                    onyxData?.successData?.some(
                        (update) =>
                            update.key.startsWith(ONYXKEYS.COLLECTION.DOMAIN) ||
                            update.key.startsWith(ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS) ||
                            update.key.startsWith(ONYXKEYS.COLLECTION.DOMAIN_ERRORS),
                    ) ?? false,
                ).toBe(false);
                expect(
                    onyxData?.failureData?.some(
                        (update) =>
                            update.key.startsWith(ONYXKEYS.COLLECTION.DOMAIN) ||
                            update.key.startsWith(ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS) ||
                            update.key.startsWith(ONYXKEYS.COLLECTION.DOMAIN_ERRORS),
                    ) ?? false,
                ).toBe(false);
            });
        });

        describe('when locking another user via domain (accountID + domainAccountID)', () => {
            const accountID = 100;
            const domainAccountID = 200;
            const domainName = 'expensify.com';
            const userLockKey = `${CONST.DOMAIN.PRIVATE_LOCKED_ACCOUNT_PREFIX}${accountID}`;

            it('should include correct domain optimistic, success, and failure data', async () => {
                UserActions.lockAccount(currentUserAccountID, accountID, domainAccountID, domainName);
                await waitForBatchedUpdates();

                const onyxData = mockAPI.makeRequestWithSideEffects.mock.calls.at(0)?.[2];
                const optimisticData = onyxData?.optimisticData ?? [];
                const failureData = onyxData?.failureData ?? [];
                const successData = onyxData?.successData ?? [];

                // Optimistic: sets lock flag to true
                expect(optimisticData.find((update) => update.key === `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`)).toEqual({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                    value: {[userLockKey]: true, [`${CONST.DOMAIN.PRIVATE_UNLOCK_REQUESTED_PREFIX}${accountID}`]: false},
                });

                // Optimistic: sets pending action to UPDATE
                expect(optimisticData.find((update) => update.key === `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`)).toEqual({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                    value: {member: {[accountID]: {lockAccount: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}},
                });

                // Optimistic: clears errors
                expect(optimisticData.find((update) => update.key === `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`)).toEqual({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                    value: {memberErrors: {[accountID]: {lockAccountErrors: null}}},
                });

                // Failure: reverts lock flag to false
                expect(failureData.find((update) => update.key === `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`)).toEqual({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                    value: {[userLockKey]: false},
                });

                // Failure: clears pending actions
                expect(failureData.find((update) => update.key === `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`)).toEqual({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                    value: {member: {[accountID]: {lockAccount: null}}},
                });

                // Failure: sets lock account errors
                expect(failureData.find((update) => update.key === `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`)).toEqual(
                    expect.objectContaining({
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                        value: {memberErrors: {[accountID]: {lockAccountErrors: anyObject}}},
                    }),
                );

                // Success: clears pending actions
                expect(successData.find((update) => update.key === `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`)).toEqual({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                    value: {member: {[accountID]: {lockAccount: null}}},
                });
            });

            it('should NOT include ACCOUNT data when locking a different user', async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: 999, email: 'admin@expensify.com'});
                await waitForBatchedUpdates();

                UserActions.lockAccount(currentUserAccountID, accountID, domainAccountID, domainName);
                await waitForBatchedUpdates();

                const onyxData = mockAPI.makeRequestWithSideEffects.mock.calls.at(0)?.[2];

                expect(onyxData?.optimisticData?.some((update) => update.key === ONYXKEYS.ACCOUNT) ?? false).toBe(false);
                expect(onyxData?.successData?.some((update) => update.key === ONYXKEYS.ACCOUNT) ?? false).toBe(false);
                expect(onyxData?.failureData?.some((update) => update.key === ONYXKEYS.ACCOUNT) ?? false).toBe(false);
            });
        });
    });

    describe('requestUnlockAccount', () => {
        it('should call API.write with REQUEST_UNLOCK_ACCOUNT command and explicit accountID', async () => {
            const accountID = 123456;
            UserActions.requestUnlockAccount(accountID);
            await waitForBatchedUpdates();

            expect(mockAPI.write).toHaveBeenCalledWith(WRITE_COMMANDS.REQUEST_UNLOCK_ACCOUNT, {accountID}, {optimisticData: [], successData: [], failureData: []});
        });

        it('marks a domain unlock as requested only on success and exposes failures for retry', async () => {
            // Given a locked domain member with no submitted unlock request
            const accountID = 123456;
            const domainAccountID = 200;
            const domainName = 'expensify.com';
            const domainKey = `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}` as const;
            const pendingKey = `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}` as const;
            const errorsKey = `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}` as const;

            // When the admin submits the request
            UserActions.requestUnlockAccount(accountID, domainAccountID, domainName);
            await waitForBatchedUpdates();
            const data = mockAPI.write.mock.calls.at(0)?.[2];

            // Then only the in-flight action is optimistic, not the submitted state
            expect(mockAPI.write).toHaveBeenCalledWith(WRITE_COMMANDS.REQUEST_UNLOCK_ACCOUNT, {accountID, domainAccountID, domainName}, expect.anything());
            expect(data?.optimisticData).toEqual([
                {onyxMethod: Onyx.METHOD.MERGE, key: pendingKey, value: {member: {[accountID]: {unlockAccount: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}}},
                {onyxMethod: Onyx.METHOD.MERGE, key: errorsKey, value: {memberErrors: {[accountID]: {unlockAccountErrors: null}}}},
            ]);
            expect(data?.successData).toEqual([
                {onyxMethod: Onyx.METHOD.MERGE, key: domainKey, value: {[`${CONST.DOMAIN.PRIVATE_UNLOCK_REQUESTED_PREFIX}${accountID}`]: true}},
                {onyxMethod: Onyx.METHOD.MERGE, key: pendingKey, value: {member: {[accountID]: {unlockAccount: null}}}},
            ]);
            expect(data?.failureData).toEqual([
                {onyxMethod: Onyx.METHOD.MERGE, key: pendingKey, value: {member: {[accountID]: {unlockAccount: null}}}},
                {onyxMethod: Onyx.METHOD.MERGE, key: errorsKey, value: {memberErrors: {[accountID]: {unlockAccountErrors: anyObject}}}},
            ]);
        });
    });

    describe('respondToProactiveAppReview', () => {
        const TEST_USER_ACCOUNT_ID = 42;
        const TEST_USER_EMAIL = 'user@example.com';
        const TEST_CONCIERGE_REPORT_ID = '999';
        const TEST_POLICY_ID = '123';

        it('should call RESPOND_TO_PROACTIVE_APP_REVIEW API with the given response', async () => {
            UserActions.respondToProactiveAppReview('positive', undefined, TEST_USER_EMAIL, TEST_USER_ACCOUNT_ID, undefined, TEST_POLICY_ID);
            await waitForBatchedUpdates();

            expect(mockAPI.write).toHaveBeenCalledWith(WRITE_COMMANDS.RESPOND_TO_PROACTIVE_APP_REVIEW, expect.objectContaining({response: 'positive'}), expect.anything());
        });

        it('should call RESPOND_TO_PROACTIVE_APP_REVIEW API with skip response', async () => {
            UserActions.respondToProactiveAppReview('skip', undefined, TEST_USER_EMAIL, TEST_USER_ACCOUNT_ID, undefined, TEST_POLICY_ID);
            await waitForBatchedUpdates();

            expect(mockAPI.write).toHaveBeenCalledWith(WRITE_COMMANDS.RESPOND_TO_PROACTIVE_APP_REVIEW, expect.objectContaining({response: 'skip'}), expect.anything());
        });

        it('should include optimisticReportActionID when message and conciergeChatReportID are provided for non-skip response', async () => {
            UserActions.respondToProactiveAppReview('positive', undefined, TEST_USER_EMAIL, TEST_USER_ACCOUNT_ID, undefined, TEST_POLICY_ID, 'Great app!', TEST_CONCIERGE_REPORT_ID);
            await waitForBatchedUpdates();

            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.RESPOND_TO_PROACTIVE_APP_REVIEW,
                expect.objectContaining({
                    response: 'positive',
                    optimisticReportActionID: anyString,
                }),
                expect.anything(),
            );
        });

        it('should NOT include optimisticReportActionID when response is skip even with message', async () => {
            UserActions.respondToProactiveAppReview('skip', undefined, TEST_USER_EMAIL, TEST_USER_ACCOUNT_ID, undefined, TEST_POLICY_ID, 'Some message', TEST_CONCIERGE_REPORT_ID);
            await waitForBatchedUpdates();

            expect(mockAPI.write).toHaveBeenCalledWith(WRITE_COMMANDS.RESPOND_TO_PROACTIVE_APP_REVIEW, expect.not.objectContaining({optimisticReportActionID: anyString}), expect.anything());
        });

        it('should optimistically update NVP_APP_REVIEW with the response', async () => {
            const currentReview = {response: 'positive' as const, lastPrompt: '2024-01-01 00:00:00.000'};
            await Onyx.merge(ONYXKEYS.NVP_APP_REVIEW, currentReview);
            await waitForBatchedUpdates();

            UserActions.respondToProactiveAppReview('negative', currentReview, TEST_USER_EMAIL, TEST_USER_ACCOUNT_ID, undefined, TEST_POLICY_ID);
            await waitForBatchedUpdates();

            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.RESPOND_TO_PROACTIVE_APP_REVIEW,
                expect.objectContaining({response: 'negative', policyID: TEST_POLICY_ID}),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: ONYXKEYS.NVP_APP_REVIEW,
                            value: expect.objectContaining({response: 'negative'}),
                        }),
                    ]),
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            key: ONYXKEYS.NVP_APP_REVIEW,
                            value: expect.objectContaining({response: 'positive'}),
                        }),
                    ]),
                }),
            );
        });
    });

    describe('revokeDevice', () => {
        it('should include correct optimistic, success, and failure data', async () => {
            // Given a device to revoke
            const partnerID = CONST.PARTNER_ID.IPHONE;
            const partnerUserID = 'device_123';
            const loginKey = `${partnerID}_${partnerUserID}`;
            const login = createMock<NewLogin>({partnerID, partnerUserID});

            // When revokeDevice is called
            UserActions.revokeDevice(login, 'a');
            await waitForBatchedUpdates();

            // Then API.write should be called with correct command and parameters
            const lastCall = mockAPI.write.mock.calls.at(-1);
            const command = lastCall?.[0];
            const parameters = lastCall?.[1];
            const onyxData = lastCall?.[2];

            expect(command).toBe(WRITE_COMMANDS.REVOKE_DEVICE);
            expect(parameters).toEqual({partnerID, partnerUserID});

            const optimisticData = onyxData?.optimisticData ?? [];
            const successData = onyxData?.successData ?? [];
            const failureData = onyxData?.failureData ?? [];

            // And it should include correct optimistic, success, and failure data structures
            // Optimistic: sets pendingAction to DELETE
            expect(optimisticData.find((update) => update.key === ONYXKEYS.LOGINS)).toEqual({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.LOGINS,
                value: {
                    [loginKey]: {
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    },
                },
            });

            // Success: clears the login
            expect(successData.find((update) => update.key === ONYXKEYS.LOGINS)).toEqual({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.LOGINS,
                value: {
                    [loginKey]: null,
                },
            });

            // Failure: reverts pendingAction and sets error
            expect(failureData.find((update) => update.key === ONYXKEYS.LOGINS)).toEqual({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.LOGINS,
                value: {
                    [loginKey]: {
                        errorFields: {
                            revoke: anyObject,
                        },
                        pendingAction: null,
                    },
                },
            });
        });

        it('should call redirectToSignIn when the device belongs to the current user', async () => {
            // Given a device to revoke that belongs to the current user
            const partnerID = CONST.PARTNER_ID.IPHONE;
            const partnerUserID = 'device_123';
            const autoGeneratedLogin = 'device_123';
            const login = createMock<NewLogin>({partnerID, partnerUserID});

            mockAPI.write.mockResolvedValue(undefined);

            // When revokeDevice is called
            UserActions.revokeDevice(login, autoGeneratedLogin);
            await waitForBatchedUpdates();

            // Then redirectToSignIn should be called, and the Expensify Classic session ends with it
            expect(redirectToSignIn).toHaveBeenCalled();
            expect(openClassicSignOutAfter).toHaveBeenCalledTimes(1);
        });
    });

    describe('subscribeToUserEvents AGENT_ZERO_PROCESSING_STATUS', () => {
        const CHANNEL_NAME = `${CONST.PUSHER.PRIVATE_USER_CHANNEL_PREFIX}1${CONFIG.PUSHER.SUFFIX}`;
        const ACTOR_ACCOUNT_ID = 123;
        const REPORT_NVP_KEY = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1001` as const;
        const PARENT_REPORT_NVP_KEY = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1002` as const;
        const processingStatusEvent: EventData<typeof Pusher.TYPE.AGENT_ZERO_PROCESSING_STATUS> = {
            updates: [REPORT_NVP_KEY, PARENT_REPORT_NVP_KEY].map((key) => ({
                onyxMethod: 'merge',
                key,
                value: {agentZeroProcessingRequestIndicator: {[ACTOR_ACCOUNT_ID]: 'Thinking...'}},
            })),
        };

        beforeEach(async () => {
            jest.spyOn(ActiveClientManager, 'isClientTheLeader').mockReturnValue(true);
            jest.spyOn(OnyxUpdatesReliably, 'default').mockResolvedValue(undefined);
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1, email: 'test@example.com'});
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 42);
            await waitForBatchedUpdates();
            PusherHelper.setup();
            UserActions.subscribeToUserEvents(1, 'test@example.com', () => undefined, formatPhoneNumber, undefined);
            await waitForBatchedUpdates();
        });

        afterEach(() => {
            PusherHelper.teardown();
            jest.restoreAllMocks();
        });

        it('sets and clears processing labels without advancing or recovering the reliable update stream', async () => {
            // Given a subscribed client with a synchronization watermark
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(42);

            // When temporary status updates arrive for a report and its parent
            Pusher.sendEvent(CHANNEL_NAME, Pusher.TYPE.AGENT_ZERO_PROCESSING_STATUS, processingStatusEvent);
            await waitForBatchedUpdates();

            // Then both reports show the processing label
            expect(await getOnyxValue(REPORT_NVP_KEY)).toEqual({agentZeroProcessingRequestIndicator: {[ACTOR_ACCOUNT_ID]: 'Thinking...'}});
            expect(await getOnyxValue(PARENT_REPORT_NVP_KEY)).toEqual({agentZeroProcessingRequestIndicator: {[ACTOR_ACCOUNT_ID]: 'Thinking...'}});

            // When the agent finishes and clears its processing labels
            Pusher.sendEvent(CHANNEL_NAME, Pusher.TYPE.AGENT_ZERO_PROCESSING_STATUS, {
                updates: processingStatusEvent.updates.map((update) => ({...update, value: {agentZeroProcessingRequestIndicator: {[ACTOR_ACCOUNT_ID]: null}}})),
            });
            await waitForBatchedUpdates();

            // Then the labels clear without affecting the synchronization watermark or fetching catch-up updates
            expect(await getOnyxValue(REPORT_NVP_KEY)).toEqual({agentZeroProcessingRequestIndicator: {}});
            expect(await getOnyxValue(PARENT_REPORT_NVP_KEY)).toEqual({agentZeroProcessingRequestIndicator: {}});
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(42);
            expect(OnyxUpdatesReliably.default).not.toHaveBeenCalled();
            expect(API.makeRequestWithSideEffects).not.toHaveBeenCalled();
        });

        it('applies new processing status after an older OpenApp response clears the indicator', async () => {
            // Given an earlier OpenApp request is still applying its response
            let finishRequest = () => {};
            const currentRequest = new Promise<void>((resolve) => {
                finishRequest = resolve;
            });
            jest.spyOn(SequentialQueue, 'getCurrentRequest').mockReturnValue(currentRequest);

            // When a new processing status arrives before that response completes
            Pusher.sendEvent(CHANNEL_NAME, Pusher.TYPE.AGENT_ZERO_PROCESSING_STATUS, processingStatusEvent);
            await waitForBatchedUpdates();

            // Then the status waits for the earlier request
            expect(await getOnyxValue(REPORT_NVP_KEY)).toBeUndefined();

            // When the older snapshot clears the indicator and finishes
            await Onyx.merge(REPORT_NVP_KEY, {agentZeroProcessingRequestIndicator: null});
            finishRequest();
            await waitForBatchedUpdates();

            // Then the new label survives the older response
            expect(await getOnyxValue(REPORT_NVP_KEY)).toEqual({agentZeroProcessingRequestIndicator: {[ACTOR_ACCOUNT_ID]: 'Thinking...'}});
        });

        it('keeps a newer clear after status events arrive during different queued requests', async () => {
            // Given two requests waiting in the real sequential queue
            SequentialQueue.resetQueue();
            let finishFirstRequest = () => {};
            let finishSecondRequest = () => {};
            const firstRequest = new Promise<void>((resolve) => {
                finishFirstRequest = resolve;
            });
            const secondRequest = new Promise<void>((resolve) => {
                finishSecondRequest = resolve;
            });
            const processSpy = jest.spyOn(RequestModule, 'processWithMiddleware').mockReturnValueOnce(firstRequest).mockReturnValueOnce(secondRequest);
            await SequentialQueue.push({command: 'OpenApp'});
            await waitForBatchedUpdates();
            await SequentialQueue.push({command: 'ReadNewestAction'});
            expect(processSpy).toHaveBeenCalledTimes(1);

            // When a thinking label arrives during the first request and that request finishes
            Pusher.sendEvent(CHANNEL_NAME, Pusher.TYPE.AGENT_ZERO_PROCESSING_STATUS, processingStatusEvent);
            finishFirstRequest();
            await waitForBatchedUpdates();

            // Then the next request starts while the label is still waiting
            expect(processSpy).toHaveBeenCalledTimes(2);
            expect(await getOnyxValue(REPORT_NVP_KEY)).toBeUndefined();

            // When the clear arrives during the second request and the queue drains
            Pusher.sendEvent(CHANNEL_NAME, Pusher.TYPE.AGENT_ZERO_PROCESSING_STATUS, {
                updates: processingStatusEvent.updates.map((update) => ({...update, value: {agentZeroProcessingRequestIndicator: {[ACTOR_ACCOUNT_ID]: null}}})),
            });
            finishSecondRequest();
            await waitForBatchedUpdates();

            // Then the newer clear wins over the earlier thinking label
            expect(await getOnyxValue(REPORT_NVP_KEY)).toEqual({agentZeroProcessingRequestIndicator: {}});
        });

        it('ignores processing status events on a non-leader client', async () => {
            // Given another client is responsible for updating shared Onyx data
            jest.mocked(ActiveClientManager.isClientTheLeader).mockReturnValue(false);

            // When a temporary processing status arrives
            Pusher.sendEvent(CHANNEL_NAME, Pusher.TYPE.AGENT_ZERO_PROCESSING_STATUS, processingStatusEvent);
            await waitForBatchedUpdates();

            // Then this client leaves the report unchanged
            expect(await getOnyxValue(REPORT_NVP_KEY)).toBeUndefined();
        });

        it.each([undefined, 2])('ignores processing status from an earlier session after the account changes to %s', async (accountID) => {
            // Given a status listener is waiting for the current account's API request
            let finishRequest = () => {};
            const currentRequest = new Promise<void>((resolve) => {
                finishRequest = resolve;
            });
            jest.spyOn(SequentialQueue, 'getCurrentRequest').mockReturnValue(currentRequest);

            // When a status arrives and the account signs out or changes before the request finishes
            Pusher.sendEvent(CHANNEL_NAME, Pusher.TYPE.AGENT_ZERO_PROCESSING_STATUS, processingStatusEvent);
            await Onyx.set(ONYXKEYS.SESSION, accountID ? {accountID} : null);
            await waitForBatchedUpdates();
            finishRequest();
            await waitForBatchedUpdates();

            // Then it cannot populate the new session's report data
            expect(await getOnyxValue(REPORT_NVP_KEY)).toBeUndefined();
        });

        it('reports a failed local status update', async () => {
            // Given Onyx cannot apply the temporary status update
            jest.spyOn(Onyx, 'update').mockRejectedValueOnce(new Error('apply failed'));
            const alertSpy = jest.spyOn(Log, 'alert');

            // When a processing status arrives
            Pusher.sendEvent(CHANNEL_NAME, Pusher.TYPE.AGENT_ZERO_PROCESSING_STATUS, processingStatusEvent);
            await waitForBatchedUpdates();

            // Then the failure is logged without an unhandled rejection or a synchronization recovery
            expect(alertSpy).toHaveBeenCalledWith('[subscribeToUserEvents] Applying Agent Zero processing status failed', expect.objectContaining({error: 'apply failed'}));
            expect(OnyxUpdatesReliably.default).not.toHaveBeenCalled();
        });

        it.each([true, false])('completes only the matching local turn without a reply when leader is %s', async (isLeader) => {
            // Given two messages were sent and this tab owns their local pending state.
            jest.mocked(ActiveClientManager.isClientTheLeader).mockReturnValue(isLeader);
            AgentZeroOptimisticStore.addTurn('1001', CONST.ACCOUNT_ID.CONCIERGE, null, {questionReportActionID: 'first', responseReportActionID: 'first-reply'});
            AgentZeroOptimisticStore.addTurn('1001', CONST.ACCOUNT_ID.CONCIERGE, null, {questionReportActionID: 'second', responseReportActionID: 'second-reply'});

            // When the server chooses another reply destination and a different tab receives the HTTP response.
            Pusher.sendEvent(CHANNEL_NAME, Pusher.TYPE.AGENT_ZERO_PROCESSING_STATUS, {
                updates: [],
                conciergeProcessingStatus: {reportID: '3001', reportActionID: 'second', isProcessing: true},
            });
            await waitForBatchedUpdates();

            // Then the sending tab follows the decision through its private event, and the first message stays where it was.
            expect(AgentZeroOptimisticStore.getEntry('1001', CONST.ACCOUNT_ID.CONCIERGE)?.turns.map((turn) => turn.questionReportActionID)).toEqual(['first']);
            expect(AgentZeroOptimisticStore.getEntry('3001', CONST.ACCOUNT_ID.CONCIERGE)?.turns.map((turn) => turn.questionReportActionID)).toEqual(['second']);

            // When the first run completes silently.
            Pusher.sendEvent(CHANNEL_NAME, Pusher.TYPE.AGENT_ZERO_PROCESSING_STATUS, {
                updates: [],
                conciergeProcessingStatus: {
                    reportID: '3001',
                    reportActionID: 'first',
                    isProcessing: false,
                },
            });
            await waitForBatchedUpdates();

            // Then the second message still has a pending indicator.
            expect(AgentZeroOptimisticStore.getEntry('1001', CONST.ACCOUNT_ID.CONCIERGE)).toBeUndefined();
            expect(AgentZeroOptimisticStore.getEntry('3001', CONST.ACCOUNT_ID.CONCIERGE)?.turns.map((turn) => turn.questionReportActionID)).toEqual(['second']);

            // When the second run also completes without posting a reply.
            Pusher.sendEvent(CHANNEL_NAME, Pusher.TYPE.AGENT_ZERO_PROCESSING_STATUS, {
                updates: [],
                conciergeProcessingStatus: {
                    reportID: '3001',
                    reportActionID: 'second',
                    isProcessing: false,
                },
            });
            await waitForBatchedUpdates();

            // Then every tab retires its local state without touching synchronization recovery.
            expect(AgentZeroOptimisticStore.getEntry('3001', CONST.ACCOUNT_ID.CONCIERGE)).toBeUndefined();
            expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(42);
            expect(OnyxUpdatesReliably.default).not.toHaveBeenCalled();
        });

        it('finishes a pending message while this tab still waits on its own queued request', async () => {
            // Given this tab is still waiting on an unrelated request, which can take as long as a Concierge reply.
            let finishCurrentRequest = () => {};
            jest.spyOn(SequentialQueue, 'getCurrentRequest').mockReturnValue(
                new Promise<void>((resolve) => {
                    finishCurrentRequest = resolve;
                }),
            );
            AgentZeroOptimisticStore.addTurn('1001', CONST.ACCOUNT_ID.CONCIERGE, null, {questionReportActionID: 'question', responseReportActionID: 'question-reply'});

            // When the server answers in a different report than the client predicted.
            Pusher.sendEvent(CHANNEL_NAME, Pusher.TYPE.AGENT_ZERO_PROCESSING_STATUS, {
                updates: [],
                conciergeProcessingStatus: {reportID: '3001', reportActionID: 'question', isProcessing: true},
            });
            await waitForBatchedUpdates();

            // Then the indicator moves there now, instead of after that request.
            expect(AgentZeroOptimisticStore.getEntry('1001', CONST.ACCOUNT_ID.CONCIERGE)).toBeUndefined();
            expect(AgentZeroOptimisticStore.getEntry('3001', CONST.ACCOUNT_ID.CONCIERGE)?.turns.map((turn) => turn.questionReportActionID)).toEqual(['question']);

            // When the server reports that Concierge finished the message without replying.
            Pusher.sendEvent(CHANNEL_NAME, Pusher.TYPE.AGENT_ZERO_PROCESSING_STATUS, {
                updates: [],
                conciergeProcessingStatus: {reportID: '3001', reportActionID: 'question', isProcessing: false},
            });
            await waitForBatchedUpdates();

            // Then the indicator clears now as well, because only the Onyx label needs to wait for that request.
            expect(AgentZeroOptimisticStore.getEntry('3001', CONST.ACCOUNT_ID.CONCIERGE)).toBeUndefined();
            finishCurrentRequest();
            await waitForBatchedUpdates();
        });

        afterEach(() => {
            AgentZeroOptimisticStore.clear('1001', CONST.ACCOUNT_ID.CONCIERGE);
            AgentZeroOptimisticStore.clear('3001', CONST.ACCOUNT_ID.CONCIERGE);
        });
    });

    describe('subscribeToUserEvents RECONNECT_APP', () => {
        const reconnectAppMock = jest.fn();

        beforeEach(() => {
            reconnectAppMock.mockClear();
            jest.spyOn(App, 'reconnectApp').mockImplementation(reconnectAppMock);
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('passes lastUpdateIDAppliedToClient when reconnecting as an anonymous user', async () => {
            const lastUpdateID = 42;
            await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS, accountID: 1, authToken: 'anon'});
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, lastUpdateID);
            await waitForBatchedUpdates();

            UserActions.subscribeToUserEvents(1, 'anon@test.com', () => {}, formatPhoneNumber, undefined);
            await waitForBatchedUpdates();

            await PusherUtils.triggerMultiEventHandler(Pusher.TYPE.MULTIPLE_EVENT_TYPE.RECONNECT_APP, []);
            await waitForBatchedUpdates();

            expect(reconnectAppMock).toHaveBeenCalledWith(lastUpdateID);
        });

        it('passes lastUpdateIDAppliedToClient when reconnecting as an authenticated user', async () => {
            // Given a signed-in device that has already applied updates up to a known ID
            const lastUpdateID = 42;
            await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: undefined, accountID: 1, authToken: 'token'});
            await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, lastUpdateID);
            await waitForBatchedUpdates();

            UserActions.subscribeToUserEvents(1, 'test@test.com', () => {}, formatPhoneNumber, undefined);
            await waitForBatchedUpdates();

            // When the account-wide RECONNECT_APP event arrives (for example, because another device signed in)
            await PusherUtils.triggerMultiEventHandler(Pusher.TYPE.MULTIPLE_EVENT_TYPE.RECONNECT_APP, []);
            await waitForBatchedUpdates();

            // Then the reconnect is incremental, so a full ReconnectApp doesn't wipe report actions this device already has
            expect(reconnectAppMock).toHaveBeenCalledWith(lastUpdateID);
        });

        it('falls back to a full reconnect when the client has no lastUpdateIDAppliedToClient', async () => {
            // Given a signed-in device that has not applied any updates yet
            await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: undefined, accountID: 1, authToken: 'token'});
            await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, null);
            await waitForBatchedUpdates();

            UserActions.subscribeToUserEvents(1, 'test@test.com', () => {}, formatPhoneNumber, undefined);
            await waitForBatchedUpdates();

            // When the RECONNECT_APP event arrives
            await PusherUtils.triggerMultiEventHandler(Pusher.TYPE.MULTIPLE_EVENT_TYPE.RECONNECT_APP, []);
            await waitForBatchedUpdates();

            // Then no updateIDFrom is passed, so reconnectApp still does a full reconnect to recover
            expect(reconnectAppMock).toHaveBeenCalledWith(undefined);
        });
    });

    describe('subscribeToUserEvents notification sound', () => {
        const REPORT_ID = '1001';
        const ACCOUNT_ID = 1;
        const TASK_ACTION_ID = '1';
        const DELETED_ACTION_ID = '2';

        beforeEach(async () => {
            jest.spyOn(ActiveClientManager, 'isClientTheLeader').mockReturnValue(false);
            jest.spyOn(Navigation, 'getTopmostReportId').mockReturnValue(REPORT_ID);
            jest.spyOn(Visibility, 'isVisible').mockReturnValue(true);
            jest.spyOn(Visibility, 'hasFocus').mockReturnValue(true);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
                reportID: REPORT_ID,
                participants: {[ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}},
            });
            await waitForBatchedUpdates();
            UserActions.subscribeToUserEvents(ACCOUNT_ID, 'test@example.com', () => undefined, formatPhoneNumber, undefined);
            await waitForBatchedUpdates();
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it.each([
            {name: 'plays no sound for a push that holds only a deleted action', reportActions: {[DELETED_ACTION_ID]: null}, expectedSoundCalls: []},
            {
                name: 'still plays the task sound when a completed task comes before a deleted action',
                reportActions: {[TASK_ACTION_ID]: {reportActionID: TASK_ACTION_ID, actionName: CONST.REPORT.ACTIONS.TYPE.TASK_COMPLETED}, [DELETED_ACTION_ID]: null},
                expectedSoundCalls: [[SOUNDS.SUCCESS]],
            },
        ])('$name, and logs no parse error', async ({reportActions, expectedSoundCalls}) => {
            // Given the user is looking at an unmuted report while the app is visible and focused, so a push to it can play a sound
            const logSpy = jest.spyOn(Log, 'client');
            const updates: Array<OnyxServerUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
                {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, value: reportActions},
            ];

            // When a push for that report deletes an action (a null value), and the debounced sound check runs
            await PusherUtils.triggerMultiEventHandler(Pusher.TYPE.MULTIPLE_EVENT_TYPE.ONYX_API_UPDATE, updates);
            await new Promise((resolve) => {
                setTimeout(resolve, CONST.TIMING.PLAY_SOUND_MESSAGE_DEBOUNCE_TIME + 100);
            });
            await waitForBatchedUpdates();

            // Then the deleted action ends the check quietly: the sound depends only on the actions before it, and no parse error is logged
            expect(jest.mocked(playSound).mock.calls).toEqual(expectedSoundCalls);
            expect(logSpy).not.toHaveBeenCalledWith(expect.stringContaining('play a sound'));
        });
    });
});
