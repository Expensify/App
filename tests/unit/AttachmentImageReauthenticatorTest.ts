import {isEmpty as isQueuedOnyxUpdatesEmpty} from '@libs/actions/QueuedOnyxUpdates';
import {reconnect} from '@libs/actions/Reconnect';
import activateReauthenticator from '@libs/actions/Session/AttachmentImageReauthenticator';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getIsOffline} from '@libs/NetworkState';
import reauthenticate from '@libs/Reauthentication';

import {getAllIncludingOngoing} from '@userActions/PersistedRequests';

import ONYXKEYS from '@src/ONYXKEYS';

import type {OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

jest.mock('@libs/Log');
jest.mock('@userActions/PersistedRequests', () => ({getAllIncludingOngoing: jest.fn(() => [])}));
jest.mock('@libs/actions/QueuedOnyxUpdates', () => ({isEmpty: jest.fn(() => true)}));
jest.mock('@libs/actions/Reconnect', () => ({reconnect: jest.fn()}));
jest.mock('@libs/Reauthentication', () => ({__esModule: true, default: jest.fn(() => Promise.resolve({wasSuccessful: true}))}));
jest.mock('@libs/NetworkState', () => ({getIsOffline: jest.fn(() => false)}));

const TIME_BEFORE_RECONNECT_MS = 3500;
const SLOW_RECONNECT_ANSWER_MS = 15000;

async function waitForOnyx(promise: Promise<void>) {
    await jest.advanceTimersByTimeAsync(0);
    await promise;
    await jest.advanceTimersByTimeAsync(0);
}

let reconnectAnswerCount = 0;

/** Applies a successful ReconnectApp answer, which writes a new APP_DATA_REFRESH_ID after any session it brings */
async function answerReconnect(sessionUpdates: Array<OnyxUpdate<typeof ONYXKEYS.SESSION>> = []) {
    reconnectAnswerCount++;
    await waitForOnyx(Onyx.update([...sessionUpdates, {onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.APP_DATA_REFRESH_ID, value: `reconnectAnswer${reconnectAnswerCount}`}]));
}

describe('AttachmentImageReauthenticator', () => {
    let testCount = 0;

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        jest.useFakeTimers();
    });

    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(getIsOffline).mockReturnValue(false);
        jest.mocked(getAllIncludingOngoing).mockReturnValue([]);
        jest.mocked(isQueuedOnyxUpdatesEmpty).mockReturnValue(true);
    });

    afterEach(async () => {
        // A new session stops whatever the test left waiting, so it can't reauthenticate in the next test
        testCount++;
        await waitForOnyx(Onyx.merge(ONYXKEYS.SESSION, {authToken: `nextTestToken${testCount}`}));
        jest.clearAllTimers();
    });

    afterAll(() => {
        jest.useRealTimers();
    });

    test('reconnects before reauthenticating', async () => {
        // Given a receipt shown with an expired session
        activateReauthenticator({authToken: 'firstToken', encryptedAuthToken: 'firstEncryptedToken'});

        // When the first wait is over, and ReconnectApp has not answered yet
        await jest.advanceTimersByTimeAsync(TIME_BEFORE_RECONNECT_MS + SLOW_RECONNECT_ANSWER_MS);

        // Then the app reconnects and waits for the answer, so a session the server still accepts comes back without signing in again
        expect(reconnect).toHaveBeenCalledTimes(1);
        expect(reauthenticate).not.toHaveBeenCalled();
    });

    test('does not reauthenticate when the reconnect brings back a new session', async () => {
        // Given a receipt shown with an expired session that already reconnected
        activateReauthenticator({authToken: 'secondToken', encryptedAuthToken: 'secondEncryptedToken'});
        await jest.advanceTimersByTimeAsync(TIME_BEFORE_RECONNECT_MS);

        // When ReconnectApp answers late with a new session
        await jest.advanceTimersByTimeAsync(SLOW_RECONNECT_ANSWER_MS);
        await answerReconnect([{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.SESSION, value: {authToken: 'secondTokenRefreshed', encryptedAuthToken: 'secondEncryptedTokenRefreshed'}}]);

        // Then the app does not sign in again, since the new session already works, however long the answer took
        expect(reconnect).toHaveBeenCalledTimes(1);
        expect(reauthenticate).not.toHaveBeenCalled();
    });

    test('does not reauthenticate when the reconnect only brings back a new creation date', async () => {
        // Given a receipt shown with an expired session that already reconnected
        const expiredSession = {authToken: 'fifthToken', encryptedAuthToken: 'fifthEncryptedToken', creationDate: 1};
        await waitForOnyx(Onyx.set(ONYXKEYS.SESSION, expiredSession));
        activateReauthenticator(expiredSession);
        await jest.advanceTimersByTimeAsync(TIME_BEFORE_RECONNECT_MS);

        // When ReconnectApp answers with the same token but a new creation date
        await answerReconnect([{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.SESSION, value: {creationDate: 2}}]);

        // Then the app does not sign in again, since the receipt can load with the refreshed session
        expect(reauthenticate).not.toHaveBeenCalled();
    });

    test('reauthenticates when ReconnectApp answers without a new session', async () => {
        // Given a receipt shown with an expired session that already reconnected
        activateReauthenticator({authToken: 'thirdToken', encryptedAuthToken: 'thirdEncryptedToken'});
        await jest.advanceTimersByTimeAsync(TIME_BEFORE_RECONNECT_MS);

        // When ReconnectApp answers and the session is still the same
        await answerReconnect();

        // Then the app signs in again, so the receipt still loads
        expect(reconnect).toHaveBeenCalledTimes(1);
        expect(reauthenticate).toHaveBeenCalledTimes(1);
    });

    test('does not reauthenticate when another request stops the loading state before ReconnectApp answers', async () => {
        // Given a receipt shown with an expired session that already reconnected
        activateReauthenticator({authToken: 'sixthToken', encryptedAuthToken: 'sixthEncryptedToken'});
        await jest.advanceTimersByTimeAsync(TIME_BEFORE_RECONNECT_MS);

        // When GetMissingOnyxMessages finishes first and sets isLoadingReportData back to false
        await waitForOnyx(Onyx.merge(ONYXKEYS.IS_LOADING_REPORT_DATA, true));
        await waitForOnyx(Onyx.merge(ONYXKEYS.IS_LOADING_REPORT_DATA, false));

        // Then the app keeps waiting, since only the ReconnectApp answer can bring the new session
        expect(reauthenticate).not.toHaveBeenCalled();
    });

    test('does not reauthenticate when reset and refresh clears the app data refresh ID', async () => {
        // Given a receipt shown with an expired session that already reconnected
        activateReauthenticator({authToken: 'seventhToken', encryptedAuthToken: 'seventhEncryptedToken'});
        await jest.advanceTimersByTimeAsync(TIME_BEFORE_RECONNECT_MS);

        // When reset and refresh clears the ID before OpenApp answers
        await waitForOnyx(Onyx.set(ONYXKEYS.APP_DATA_REFRESH_ID, null));

        // Then the app keeps waiting, and only signs in again once OpenApp answers without a new session
        expect(reauthenticate).not.toHaveBeenCalled();
        await answerReconnect();
        expect(reauthenticate).toHaveBeenCalledTimes(1);
    });

    test('reconnects again when the receipt is reopened after the queue dropped ReconnectApp', async () => {
        // Given a receipt shown with an expired session that already reconnected, and the queue then dropped ReconnectApp
        const session = {authToken: 'eighthToken', encryptedAuthToken: 'eighthEncryptedToken'};
        activateReauthenticator(session);
        await jest.advanceTimersByTimeAsync(TIME_BEFORE_RECONNECT_MS);

        // When the receipt is reopened with the same session
        activateReauthenticator(session);
        await jest.advanceTimersByTimeAsync(TIME_BEFORE_RECONNECT_MS);

        // Then it reconnects again, instead of leaving the receipt loading forever
        expect(reconnect).toHaveBeenCalledTimes(2);
        expect(reauthenticate).not.toHaveBeenCalled();
    });

    test('keeps waiting when the receipt is reopened while ReconnectApp is still queued', async () => {
        // Given a receipt shown with an expired session that already reconnected, and ReconnectApp still in the queue
        const session = {authToken: 'ninthToken', encryptedAuthToken: 'ninthEncryptedToken'};
        activateReauthenticator(session);
        await jest.advanceTimersByTimeAsync(TIME_BEFORE_RECONNECT_MS);
        jest.mocked(getAllIncludingOngoing).mockReturnValue([{command: WRITE_COMMANDS.RECONNECT_APP}]);

        // When the receipt is reopened with the same session
        activateReauthenticator(session);
        await jest.advanceTimersByTimeAsync(TIME_BEFORE_RECONNECT_MS);

        // Then it doesn't send another ReconnectApp, since the queued one can still bring the new session
        expect(reconnect).toHaveBeenCalledTimes(1);
    });

    test('keeps waiting when the receipt is reopened while the ReconnectApp answer is still waiting for the queue to drain', async () => {
        // Given a receipt shown with an expired session that already reconnected, and ReconnectApp left the queue with its answer not applied yet
        const session = {authToken: 'tenthToken', encryptedAuthToken: 'tenthEncryptedToken'};
        activateReauthenticator(session);
        await jest.advanceTimersByTimeAsync(TIME_BEFORE_RECONNECT_MS);
        jest.mocked(isQueuedOnyxUpdatesEmpty).mockReturnValue(false);

        // When the receipt is reopened with the same session
        activateReauthenticator(session);
        await jest.advanceTimersByTimeAsync(TIME_BEFORE_RECONNECT_MS);

        // Then it keeps waiting for that answer instead of sending another ReconnectApp
        expect(reconnect).toHaveBeenCalledTimes(1);
    });

    test('does nothing while offline', async () => {
        // Given the app is offline
        jest.mocked(getIsOffline).mockReturnValue(true);

        // When a receipt is shown with an expired session and the wait is over
        activateReauthenticator({authToken: 'fourthToken', encryptedAuthToken: 'fourthEncryptedToken'});
        await jest.advanceTimersByTimeAsync(TIME_BEFORE_RECONNECT_MS + SLOW_RECONNECT_ANSWER_MS);

        // Then nothing is sent, since neither request can reach the server
        expect(reconnect).not.toHaveBeenCalled();
        expect(reauthenticate).not.toHaveBeenCalled();
    });

    test('tries again once back online when the device went offline during the wait', async () => {
        // Given a receipt is shown with an expired session, and the device goes offline before the wait is over
        const session = {authToken: 'fifthToken', encryptedAuthToken: 'fifthEncryptedToken'};
        activateReauthenticator(session);
        jest.mocked(getIsOffline).mockReturnValue(true);
        await jest.advanceTimersByTimeAsync(TIME_BEFORE_RECONNECT_MS);
        expect(reconnect).not.toHaveBeenCalled();

        // When the device is back online and the receipt asks again with the same session
        jest.mocked(getIsOffline).mockReturnValue(false);
        activateReauthenticator(session);
        await jest.advanceTimersByTimeAsync(TIME_BEFORE_RECONNECT_MS);

        // Then it reconnects, instead of leaving the receipt loading forever
        expect(reconnect).toHaveBeenCalledTimes(1);
    });
});
