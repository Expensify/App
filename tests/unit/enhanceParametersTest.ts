/* eslint-disable @typescript-eslint/naming-convention */
import Onyx from 'react-native-onyx';

import pkg from '../../package.json';
import CONFIG from '../../src/CONFIG';
import CONST from '../../src/CONST';
import {SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '../../src/libs/API/types';
import enhanceParameters from '../../src/libs/Network/enhanceParameters';
import ONYXKEYS from '../../src/ONYXKEYS';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

beforeAll(() => {
    Onyx.init({
        keys: ONYXKEYS,
    });
});

beforeEach(() => Onyx.clear());

test('Enhance parameters adds correct parameters for Log command with no authToken', () => {
    const command = 'Log';
    const parameters = {testParameter: 'test'};
    const email = 'test-user@test.com';
    const authToken = 'test-token';
    Onyx.merge(ONYXKEYS.SESSION, {email, authToken});
    return waitForBatchedUpdates().then(() => {
        const finalParameters = enhanceParameters(command, parameters);
        expect(finalParameters).toEqual({
            testParameter: 'test',
            api_setCookie: false,
            appversion: pkg.version,
            email,
            isFromDevEnv: true,
            platform: 'ios',
            referer: CONFIG.EXPENSIFY.EXPENSIFY_CASH_REFERER,
            clientUpdateID: -1,
        });
    });
});

test('Enhance parameters adds correct parameters for a command that requires authToken', () => {
    const command = 'Report_AddComment';
    const parameters = {testParameter: 'test'};
    const email = 'test-user@test.com';
    const authToken = 'test-token';
    Onyx.merge(ONYXKEYS.SESSION, {email, authToken});
    return waitForBatchedUpdates().then(() => {
        const finalParameters = enhanceParameters(command, parameters);
        expect(finalParameters).toEqual({
            testParameter: 'test',
            api_setCookie: false,
            appversion: pkg.version,
            email,
            isFromDevEnv: true,
            platform: 'ios',
            authToken,
            clientUpdateID: -1,
            referer: CONFIG.EXPENSIFY.EXPENSIFY_CASH_REFERER,
        });
    });
});

test('Enhance parameters keeps the authToken a caller passes instead of the session one', () => {
    // Given a session token, and LogOut sending a different token, as the 2FA flows also do
    const command = SIDE_EFFECT_REQUEST_COMMANDS.LOG_OUT;
    const callerAuthToken = 'eyJhbGciOiJFUzI1NiJ9.eyJzdWIiOiIyIn0.Y2FsbGVy';
    Onyx.merge(ONYXKEYS.SESSION, {email: 'test-user@test.com', authToken: 'eyJhbGciOiJFUzI1NiJ9.eyJzdWIiOiIxIn0.c2Vzc2lvbg'});
    return waitForBatchedUpdates().then(() => {
        // When the parameters are enhanced
        const finalParameters = enhanceParameters(command, {authToken: callerAuthToken});

        // Then the caller's token wins, so HttpUtils builds the Authorization header from the same token the server receives
        expect(finalParameters.authToken).toBe(callerAuthToken);
    });
});

test('Enhance parameters keeps the primary contact on a security code request', async () => {
    // Given a session that still holds the original phone login after a work email became primary
    const sessionLogin = `+12025550123${CONST.SMS.DOMAIN}`;
    const workEmail = 'user@example.com';
    await Onyx.merge(ONYXKEYS.SESSION, {email: sessionLogin});
    await waitForBatchedUpdates();

    // When the request supplies the work email and the network layer adds session defaults
    const parameters = enhanceParameters(WRITE_COMMANDS.RESEND_VALIDATE_CODE, {email: workEmail});

    // Then the request keeps the work email so Auth does not try to send the code to the old phone
    expect(parameters.email).toBe(workEmail);
});
