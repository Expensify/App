import {waitFor} from '@testing-library/react-native';

import * as API from '@libs/API';
import {AUTHENTICATION_COMMAND, READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import DateUtils from '@libs/DateUtils';
import HttpUtils from '@libs/HttpUtils';
import Navigation from '@libs/Navigation/Navigation';
import * as SequentialQueue from '@libs/Network/SequentialQueue';

import CONST from '@src/CONST';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import '@libs/Navigation/AppNavigator/AuthScreens';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type Request from '../../src/types/onyx/Request';
import type {MockFetch} from '../utils/TestHelper';

import * as App from '../../src/libs/actions/App';
import * as PersistedRequests from '../../src/libs/actions/PersistedRequests';
import {openTroubleshootSettingsPage} from '../../src/libs/actions/User';
import {onServerDataReady, resetAllChecks} from '../../src/libs/actions/Welcome';
import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@src/components/ConfirmedRoute.tsx');

function mockRead() {
    return jest.spyOn(API, 'read').mockImplementation(() => {});
}

OnyxUpdateManager();

describe('actions/App', () => {
    let mockFetch: MockFetch;

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(() => {
        mockFetch = TestHelper.createGlobalFetchMock();
        global.fetch = mockFetch;
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test('lastFullReconnectTime - openApp', async () => {
        // When Open App runs
        App.openApp();
        await waitForBatchedUpdates();

        // The lastFullReconnectTime should be updated
        expect(await getOnyxValue(ONYXKEYS.LAST_FULL_RECONNECT_TIME)).toBeTruthy();
    });

    test('lastFullReconnectTime - full reconnectApp', async () => {
        // When a full ReconnectApp runs
        await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);
        App.reconnectApp();
        await waitForBatchedUpdates();

        // The lastFullReconnectTime should be updated
        expect(await getOnyxValue(ONYXKEYS.LAST_FULL_RECONNECT_TIME)).toBeTruthy();
    });

    test('lastFullReconnectTime - incremental reconnectApp', async () => {
        // When an incremental ReconnectApp runs
        await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);
        App.reconnectApp(123);
        await waitForBatchedUpdates();

        // The lastFullReconnectTime should NOT be updated
        expect(await getOnyxValue(ONYXKEYS.LAST_FULL_RECONNECT_TIME)).toBeUndefined();
    });

    test('clears a pending bulk archive when expired update history forces a full reconnect', async () => {
        // Given a loaded app with a pending archive and an update ID the server no longer recognizes
        const policyID = '1';
        const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
        const queuedPolicyKey = `${ONYXKEYS.COLLECTION.POLICY}2` as const;
        const removedPolicyKey = `${ONYXKEYS.COLLECTION.POLICY}3` as const;
        await Onyx.multiSet({
            [ONYXKEYS.HAS_LOADED_APP]: true,
            [ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT]: 100,
            [policyKey]: {id: policyID, isPendingBulkArchive: true},
            [queuedPolicyKey]: {id: '2', isPendingBulkArchive: true},
            [removedPolicyKey]: {id: '3', isPendingBulkArchive: true},
        });
        jest.spyOn(PersistedRequests, 'getAllIncludingOngoing').mockReturnValue([{command: WRITE_COMMANDS.QUEUE_BULK_ARCHIVE_POLICY, data: {policyIDList: '2'}}]);
        await waitForBatchedUpdates();

        // When expired history forces a full reconnect, it returns two active workspaces and removes the third
        const snapshotUpdateID = 5002;
        mockFetch.mockAPICommand(READ_COMMANDS.OPEN_TROUBLESHOOT_SETTINGS_PAGE, () => ({lastUpdateID: 5001}));
        const reconnect = jest.fn(() => ({
            lastUpdateID: snapshotUpdateID,
            onyxData: [
                {key: ONYXKEYS.COLLECTION.POLICY, onyxMethod: Onyx.METHOD.MERGE_COLLECTION, value: {[policyKey]: {archivedDate: null}, [queuedPolicyKey]: {archivedDate: null}}},
                {key: removedPolicyKey, onyxMethod: Onyx.METHOD.SET, value: null},
            ],
        }));
        mockFetch.mockAPICommand(WRITE_COMMANDS.RECONNECT_APP, reconnect);
        openTroubleshootSettingsPage();
        await waitForBatchedUpdates();

        // Then only the stale flag clears, the removed workspace stays gone, and the client reaches the snapshot
        expect(reconnect).toHaveBeenCalledTimes(1);
        expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(snapshotUpdateID);
        const policy = await getOnyxValue(policyKey);
        expect(policy?.id).toBe(policyID);
        expect(policy?.isPendingBulkArchive).toBeFalsy();
        expect((await getOnyxValue(queuedPolicyKey))?.isPendingBulkArchive).toBe(true);
        expect(await getOnyxValue(removedPolicyKey)).toBeUndefined();
    });

    test.each([
        {scenario: 'a full download', command: WRITE_COMMANDS.OPEN_APP, jsonCode: 200, shouldRemainPending: false},
        {scenario: 'a failed download', command: WRITE_COMMANDS.OPEN_APP, jsonCode: 400, shouldRemainPending: true},
        {scenario: 'an incremental replay', command: WRITE_COMMANDS.RECONNECT_APP, jsonCode: 200, previousUpdateID: 100, shouldRemainPending: true},
        {scenario: 'a full snapshot after history expires', command: WRITE_COMMANDS.RECONNECT_APP, jsonCode: 200, shouldRemainPending: false},
    ])('$scenario leaves the archive pending: $shouldRemainPending', async ({command, jsonCode, previousUpdateID, shouldRemainPending}) => {
        // Given a workspace whose archive result was missed
        const policyKey = `${ONYXKEYS.COLLECTION.POLICY}1` as const;
        await Onyx.multiSet({
            [ONYXKEYS.HAS_LOADED_APP]: true,
            [policyKey]: {id: '1', isPendingBulkArchive: true},
        });
        await waitForBatchedUpdates();

        // When the server replays history or returns a full snapshot without a previous update ID
        const download = jest.fn(() => ({
            jsonCode,
            previousUpdateID,
            lastUpdateID: 200,
            onyxData: [{key: policyKey, onyxMethod: Onyx.METHOD.MERGE, value: {archivedDate: null}}],
        }));
        mockFetch.mockAPICommand(command, download);
        if (command === WRITE_COMMANDS.OPEN_APP) {
            App.openApp();
        } else {
            App.reconnectApp(100);
        }
        await waitForBatchedUpdates();

        // Then a failed or incremental download leaves the pending flag in place
        expect(download).toHaveBeenCalledTimes(1);
        expect(!!(await getOnyxValue(policyKey))?.isPendingBulkArchive).toBe(shouldRemainPending);
    });

    test.each([
        {clientUpdateID: 100, shouldApplySnapshot: true},
        {clientUpdateID: 300, shouldApplySnapshot: false},
    ])('cleans up only workspaces in an applied history fallback (client update $clientUpdateID)', async ({clientUpdateID, shouldApplySnapshot}) => {
        // Given two pending archives and a client that may have applied updates while waiting for recovery
        const policyKey = `${ONYXKEYS.COLLECTION.POLICY}1` as const;
        const omittedPolicyKey = `${ONYXKEYS.COLLECTION.POLICY}2` as const;
        await Onyx.multiSet({
            [ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT]: clientUpdateID,
            [policyKey]: {id: '1', isPendingBulkArchive: true},
            [omittedPolicyKey]: {id: '2', isPendingBulkArchive: true},
        });
        await waitForBatchedUpdates();

        // When history has expired, its replacement snapshot confirms just one archive
        const archivedDate = '2026-12-21 04:17:27';
        mockFetch.mockAPICommand(SIDE_EFFECT_REQUEST_COMMANDS.GET_MISSING_ONYX_MESSAGES, () => ({
            lastUpdateID: 200,
            onyxData: [{key: ONYXKEYS.COLLECTION.POLICY, onyxMethod: Onyx.METHOD.MERGE_COLLECTION, value: {[policyKey]: {archivedDate}}}],
        }));
        await App.getMissingOnyxUpdates(100, 200);
        await waitForBatchedUpdates();

        // Then cleanup only follows an applied snapshot and never makes the omitted workspace active
        const policy = await getOnyxValue(policyKey);
        expect(policy?.archivedDate).toBe(shouldApplySnapshot ? archivedDate : undefined);
        expect(!!policy?.isPendingBulkArchive).toBe(!shouldApplySnapshot);
        expect((await getOnyxValue(omittedPolicyKey))?.isPendingBulkArchive).toBe(true);
        expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT)).toBe(shouldApplySnapshot ? 200 : clientUpdateID);
    });

    test('reconnectAppWithSideEffects falls back to openApp when the app has not finished loading', async () => {
        // Given OpenApp hasn't finished yet, so there's no base app state
        await Onyx.set(ONYXKEYS.HAS_LOADED_APP, false);

        // When the pause watchdog escalates with an incremental reconnect
        await App.reconnectAppWithSideEffects(123);
        await waitForBatchedUpdates();

        // Then it must fall back to a full OpenApp instead of sending a nonsensical incremental reconnect
        const calledCommands = mockFetch.mock.calls.map(([input]) => (typeof input === 'string' ? input.match(/api\/(\w+)\?/)?.[1] : undefined));
        expect(calledCommands).toContain('OpenApp');
        expect(calledCommands).not.toContain('ReconnectApp');
    });

    test('reconnectAppWithSideEffects is a no-op when using imported state', async () => {
        // Given the app has loaded from imported state
        await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);
        await Onyx.set(ONYXKEYS.IS_USING_IMPORTED_STATE, true);

        // When the pause watchdog escalates with an incremental reconnect
        await App.reconnectAppWithSideEffects(123);
        await waitForBatchedUpdates();

        // Then no API call should be made, since imported state never makes API calls
        expect(mockFetch).not.toHaveBeenCalled();
    });

    test('openApp is not deduped against an in-flight OpenApp when it carries preservation data', async () => {
        const writeOpenApp = jest.spyOn(API, 'writeWithNoDuplicatesOpenAppConflictAction').mockImplementation(() => Promise.resolve());

        App.openApp();
        await waitForBatchedUpdates();
        expect(writeOpenApp).toHaveBeenLastCalledWith(expect.anything(), expect.anything(), true);

        App.openApp(true);
        await waitForBatchedUpdates();
        expect(writeOpenApp).toHaveBeenLastCalledWith(expect.anything(), expect.anything(), false);

        App.openApp(false, {[`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}1`]: 'a draft'});
        await waitForBatchedUpdates();
        expect(writeOpenApp).toHaveBeenLastCalledWith(expect.anything(), expect.anything(), false);
    });

    test('trigger full reconnect', async () => {
        const triggerFullReconnect = jest.spyOn(App, 'triggerFullReconnect');

        // When OpenApp runs
        App.openApp();
        await waitForBatchedUpdates();

        // The lastFullReconnectTime should be updated
        const lastFullReconnectTime = await getOnyxValue(ONYXKEYS.LAST_FULL_RECONNECT_TIME);
        expect(lastFullReconnectTime).toBeTruthy();

        // And when a new server cutoff is received. It is set after the recorded time, not read from the clock,
        // because the clock can still be in the same millisecond and an equal cutoff does not trigger a reconnect.
        const serverReconnectCutoff = DateUtils.addMillisecondsFromDateTime(lastFullReconnectTime ?? '', 1);
        Onyx.set(ONYXKEYS.NVP_RECONNECT_APP_IF_FULL_RECONNECT_BEFORE, serverReconnectCutoff);
        await waitForBatchedUpdates();

        // Then a full reconnect should be triggered for the received server cutoff
        expect(triggerFullReconnect).toHaveBeenCalledTimes(1);
        expect(triggerFullReconnect).toHaveBeenCalledWith(serverReconnectCutoff);
    });

    test("don't trigger full reconnect", async () => {
        const triggerFullReconnect = jest.spyOn(App, 'triggerFullReconnect');

        // When OpenApp runs
        App.openApp();
        await waitForBatchedUpdates();

        // The lastFullReconnectTime should be updated
        expect(await getOnyxValue(ONYXKEYS.LAST_FULL_RECONNECT_TIME)).toBeTruthy();

        // And when a server cutoff is received with a timestamp in the past
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        Onyx.set(ONYXKEYS.NVP_RECONNECT_APP_IF_FULL_RECONNECT_BEFORE, DateUtils.getDBTime(yesterday.toISOString()));
        await waitForBatchedUpdates();

        // Then a full reconnect should NOT be triggered
        expect(triggerFullReconnect).toHaveBeenCalledTimes(0);
    });

    test('two reconnects the queue merges into one send one SearchForTodos', async () => {
        const read = mockRead();
        await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);

        // Offline holds the queue, so the first reconnect is still in it when the second arrives
        await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: true});

        App.reconnectApp();
        await waitForBatchedUpdates();
        App.reconnectApp();
        await waitForBatchedUpdates();

        // The queue kept one ReconnectApp and nothing has reached the server, so no read went out
        expect(PersistedRequests.getAll()).toHaveLength(1);
        expect(read).not.toHaveBeenCalled();

        await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: false});
        SequentialQueue.flush();
        await waitForBatchedUpdates();

        // The one response that came back sent the one read
        expect(read).toHaveBeenCalledTimes(1);
        expect(read).toHaveBeenCalledWith(READ_COMMANDS.SEARCH_FOR_TODOS, null);
    });

    test('a ReconnectApp restored from a previous session sends SearchForTodos when it drains', async () => {
        const read = mockRead();
        await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);

        // No caller is waiting on this one — it was persisted by a session that is gone
        await PersistedRequests.save({command: WRITE_COMMANDS.RECONNECT_APP, data: {}} as Request<never>);
        SequentialQueue.flush();
        await waitForBatchedUpdates();

        expect(read).toHaveBeenCalledTimes(1);
        expect(read).toHaveBeenCalledWith(READ_COMMANDS.SEARCH_FOR_TODOS, null);
    });

    test('a ReconnectApp sent again after the session expired sends one SearchForTodos', async () => {
        // Given a user who comes back with an expired session, so the server rejects ReconnectApp until the app gets a new authToken
        const read = mockRead();
        await Onyx.multiSet({
            [ONYXKEYS.HAS_LOADED_APP]: true,
            [ONYXKEYS.SESSION]: {authToken: 'expiredToken'},
            [ONYXKEYS.CREDENTIALS]: {autoGeneratedLogin: 'login', autoGeneratedPassword: 'password'},
        });
        const xhr = jest.spyOn(HttpUtils, 'xhr').mockImplementation((command, data) => {
            if (command === AUTHENTICATION_COMMAND) {
                return Promise.resolve({jsonCode: CONST.JSON_CODE.SUCCESS, authToken: 'newToken', encryptedAuthToken: 'newEncryptedToken'});
            }
            return Promise.resolve({jsonCode: data.authToken === 'expiredToken' ? CONST.JSON_CODE.NOT_AUTHENTICATED : CONST.JSON_CODE.SUCCESS});
        });

        // When the app reconnects
        App.reconnectApp(123);
        await waitForBatchedUpdates();

        // Then ReconnectApp is sent twice, but its response is handled once, so the to-dos are not requested twice
        expect(xhr.mock.calls.filter(([command]) => command === WRITE_COMMANDS.RECONNECT_APP)).toHaveLength(2);
        expect(read).toHaveBeenCalledTimes(1);
        expect(read).toHaveBeenCalledWith(READ_COMMANDS.SEARCH_FOR_TODOS, null);
    });

    test('clearOnyxAndResetApp preserves rolled-back ongoing requests across reset', async () => {
        const persistedRequest: Request<'reportMetadata_1' | 'reportMetadata_2'> = {
            command: 'AddComment',
            successData: [{key: 'reportMetadata_1', onyxMethod: 'merge', value: {}}],
            failureData: [{key: 'reportMetadata_2', onyxMethod: 'merge', value: {}}],
            requestIndex: 123,
        };

        jest.spyOn(Navigation, 'clearPreloadedRoutes').mockImplementation(() => {});
        await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: true});
        await PersistedRequests.save(persistedRequest);
        await waitForBatchedUpdates();

        PersistedRequests.processNextRequest();
        await waitForBatchedUpdates();

        expect(PersistedRequests.getOngoingRequest()).toEqual(persistedRequest);

        await App.clearOnyxAndResetApp();
        await waitForBatchedUpdates();

        await waitFor(async () => {
            const diskQueue = (await getOnyxValue(ONYXKEYS.PERSISTED_REQUESTS)) ?? [];
            expect(diskQueue).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        command: 'AddComment',
                        requestIndex: 123,
                        isRollback: true,
                    }),
                ]),
            );
            expect((await getOnyxValue(ONYXKEYS.PERSISTED_ONGOING_REQUESTS)) == null).toBe(true);
        });
    });

    test('clearing the cache makes onServerDataReady wait for the next OpenApp', async () => {
        // Given server data that already finished loading once, so onServerDataReady() is resolved
        jest.spyOn(Navigation, 'clearPreloadedRoutes').mockImplementation(() => {});
        await Onyx.set(ONYXKEYS.IS_LOADING_REPORT_DATA, true);
        await Onyx.set(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
        await waitForBatchedUpdates();
        await expect(onServerDataReady()).resolves.toBeUndefined();

        // When the cache is cleared while offline, so the follow-up OpenApp cannot finish
        await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: true});
        resetAllChecks(true);
        await App.clearOnyxAndResetApp();
        await waitForBatchedUpdates();

        // Then onServerDataReady() stays pending, so navigateToConciergeChat cannot create a duplicate Concierge chat
        let isServerDataReady = false;
        onServerDataReady().then(() => {
            isServerDataReady = true;
        });
        await waitForBatchedUpdates();
        expect(isServerDataReady).toBe(false);

        // When the app goes back online and the queued OpenApp finishes
        await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: false});
        SequentialQueue.flush();
        await waitForBatchedUpdates();

        // Then onServerDataReady() resolves, so callers waiting to open Concierge are not stuck forever
        await waitFor(() => expect(isServerDataReady).toBe(true));
    });

    test('a caller waiting on onServerDataReady still runs when the cache is cleared again before OpenApp finishes', async () => {
        // Given the cache was cleared while offline and a caller is waiting for OpenApp, like a Report a bug tap
        jest.spyOn(Navigation, 'clearPreloadedRoutes').mockImplementation(() => {});
        await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: true});
        resetAllChecks(true);
        await App.clearOnyxAndResetApp();
        await waitForBatchedUpdates();
        let isServerDataReady = false;
        onServerDataReady().then(() => {
            isServerDataReady = true;
        });

        // When the cache is cleared a second time and then the app goes back online and OpenApp finishes
        resetAllChecks(true);
        await App.clearOnyxAndResetApp();
        await waitForBatchedUpdates();
        expect(isServerDataReady).toBe(false);
        await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: false});
        SequentialQueue.flush();
        await waitForBatchedUpdates();

        // Then the waiting caller still runs, so the Report a bug tap is not lost
        await waitFor(() => expect(isServerDataReady).toBe(true));
    });

    test('a caller waiting on onServerDataReady before sign-out does not run after the next sign-in', async () => {
        // Given a caller that started waiting on onServerDataReady() before server data loaded
        resetAllChecks();
        let isServerDataReady = false;
        onServerDataReady().then(() => {
            isServerDataReady = true;
        });

        // When the user signs out and another account signs in and finishes loading
        resetAllChecks();
        await Onyx.set(ONYXKEYS.IS_LOADING_REPORT_DATA, true);
        await Onyx.set(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
        await waitForBatchedUpdates();

        // Then the old caller does not run, so it cannot open a Concierge chat with the previous account's ID
        expect(isServerDataReady).toBe(false);
        await expect(onServerDataReady()).resolves.toBeUndefined();
    });

    test('marks app data as received once OpenApp succeeds', async () => {
        // Given this page load has not received app data yet
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_HAS_FRESH_APP_DATA)).toBeFalsy();

        // When OpenApp succeeds
        App.openApp();
        await waitForBatchedUpdates();

        // Then the onboarding router and guard can trust the server-owned data
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_HAS_FRESH_APP_DATA)).toBe(true);
    });

    test('marks app data as received when OpenApp is skipped for imported state', async () => {
        // Given the app runs on an imported Onyx state, so OpenApp is never sent
        await Onyx.merge(ONYXKEYS.IS_USING_IMPORTED_STATE, true);
        await waitForBatchedUpdates();

        // When the app opens
        App.openApp();
        await waitForBatchedUpdates();

        // Then the imported data counts as loaded, so onboarding can still open from it
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_HAS_FRESH_APP_DATA)).toBe(true);
    });

    test('does not mark app data as received after GetMissingOnyxMessages', async () => {
        // Given this page load is still waiting for its OpenApp or ReconnectApp
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_HAS_FRESH_APP_DATA)).toBeFalsy();

        // When a partial sync for missed updates finishes first
        await App.getMissingOnyxUpdates(1, 2);
        await waitForBatchedUpdates();

        // Then the flag stays false, because a partial sync does not refresh the cached onboarding status
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_HAS_FRESH_APP_DATA)).toBeFalsy();
    });

    describe('RAM_ONLY_HAS_FRESH_APP_DATA', () => {
        beforeEach(async () => {
            // An app loaded in an earlier session, so reconnecting doesn't fall back to OpenApp
            await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);
            await waitForBatchedUpdates();
        });

        it.each([
            ['OpenApp', () => App.openApp()],
            ['a full ReconnectApp', () => App.reconnectApp()],
            ['an incremental ReconnectApp', () => App.reconnectApp(123)],
        ] as const)('is set together with the response data of %s', async (_, startApp) => {
            // Given a server that returns the account's settings
            mockFetch.mockAPICommand(WRITE_COMMANDS.OPEN_APP, () => ({
                onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_TRY_NEW_DOT, value: {classicRedirect: {dismissed: true}}}],
            }));
            mockFetch.mockAPICommand(WRITE_COMMANDS.RECONNECT_APP, () => ({
                onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_TRY_NEW_DOT, value: {classicRedirect: {dismissed: true}}}],
            }));
            let tryNewDotWhenFlagged: unknown;
            const connection = Onyx.connectWithoutView({
                key: ONYXKEYS.RAM_ONLY_HAS_FRESH_APP_DATA,
                callback: (hasFreshAppData) => {
                    if (!hasFreshAppData) {
                        return;
                    }
                    // Onyx.get captures the cached value right away, which is what a subscriber reacting to the flag sees
                    Onyx.get(ONYXKEYS.NVP_TRY_NEW_DOT).then((value) => (tryNewDotWhenFlagged = value));
                },
            });

            // When the app starts
            startApp();
            await waitForBatchedUpdates();

            // Then the flag is set, and anyone who reacts to it already sees the server's settings
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_HAS_FRESH_APP_DATA)).toBe(true);
            expect(tryNewDotWhenFlagged).toEqual({classicRedirect: {dismissed: true}});
            connection.unsubscribe();
        });

        it('is not set when the server rejects the request', async () => {
            // Given a server that fails the request
            mockFetch.fail();

            // When the app reconnects
            App.reconnectApp();
            await waitForBatchedUpdates();

            // Then the loading state is cleared, but nothing claims the data is fresh
            expect(await getOnyxValue(ONYXKEYS.IS_LOADING_REPORT_DATA)).toBe(false);
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_HAS_FRESH_APP_DATA)).toBeUndefined();
        });

        it.each([
            ['GetMissingOnyxMessages', () => App.getMissingOnyxUpdates(1, 2)],
            ['ReconnectApp with side effects', () => App.reconnectAppWithSideEffects()],
            ['the final ReconnectApp after reliable updates', () => App.finalReconnectAppAfterActivatingReliableUpdates()],
        ] as const)('is not set by %s, which can finish before the app start', async (_, sendRequest) => {
            // Given an app that has loaded before, whose start request hasn't finished yet
            // When a request outside the app start succeeds
            await sendRequest();
            await waitForBatchedUpdates();

            // Then the flag stays unset, so it can't run ahead of the OpenApp or ReconnectApp data
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_HAS_FRESH_APP_DATA)).toBeUndefined();
        });
    });

    describe('getNonOptimisticPolicyIDs', () => {
        it('should return empty array when policies is empty object', () => {
            const result = App.getNonOptimisticPolicyIDs({});
            expect(result).toEqual([]);
        });

        it('should filter out undefined policies', () => {
            const policies = createMock<OnyxCollection<Policy>>({
                policy1: {id: 'policy1', name: 'Policy 1'},
                policy2: undefined,
                policy3: {id: 'policy3', name: 'Policy 3'},
            });
            const result = App.getNonOptimisticPolicyIDs(policies);
            expect(result).toEqual(['policy1', 'policy3']);
        });

        it('should filter out policies with pendingAction ADD', () => {
            const policies = createMock<OnyxCollection<Policy>>({
                policy1: {id: 'policy1', name: 'Policy 1', pendingAction: 'add'},
                policy2: {id: 'policy2', name: 'Policy 2'},
                policy3: {id: 'policy3', name: 'Policy 3', pendingAction: 'update'},
            });
            const result = App.getNonOptimisticPolicyIDs(policies);
            expect(result).toEqual(['policy2', 'policy3']);
        });

        it('should return IDs for all valid non-optimistic policies', () => {
            const policies = createMock<OnyxCollection<Policy>>({
                policy1: {id: 'policy1', name: 'Policy 1'},
                policy2: {id: 'policy2', name: 'Policy 2'},
                policy3: {id: 'policy3', name: 'Policy 3'},
            });
            const result = App.getNonOptimisticPolicyIDs(policies);
            expect(result).toEqual(['policy1', 'policy2', 'policy3']);
        });

        it('should include policies with other pendingAction values', () => {
            const policies = createMock<OnyxCollection<Policy>>({
                policy1: {id: 'policy1', name: 'Policy 1', pendingAction: 'update'},
                policy2: {id: 'policy2', name: 'Policy 2', pendingAction: 'delete'},
                policy3: {id: 'policy3', name: 'Policy 3', pendingAction: null},
                policy4: {id: 'policy4', name: 'Policy 4', pendingAction: undefined},
            });
            const result = App.getNonOptimisticPolicyIDs(policies);
            expect(result).toEqual(['policy1', 'policy2', 'policy3', 'policy4']);
        });
    });
});
