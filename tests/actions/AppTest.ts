import {waitFor} from '@testing-library/react-native';

import * as ActiveClientManager from '@libs/ActiveClientManager';
import * as API from '@libs/API';
import {AUTHENTICATION_COMMAND, READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import DateUtils from '@libs/DateUtils';
import HttpUtils from '@libs/HttpUtils';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import * as SequentialQueue from '@libs/Network/SequentialQueue';

import CONST from '@src/CONST';
import applyOnyxUpdatesReliably from '@src/libs/actions/applyOnyxUpdatesReliably';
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
import {onServerDataReady, resetAllChecks} from '../../src/libs/actions/Welcome';
import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@src/components/ConfirmedRoute.tsx');

const originalOnyxUpdate = Onyx.update;

function mockRead() {
    return jest.spyOn(API, 'read').mockImplementation(() => {});
}

function spyOnOpenAppWrite() {
    return jest.spyOn(API, 'writeWithNoDuplicatesOpenAppConflictAction');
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
        SequentialQueue.resetQueue();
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

    test('a later response is stored while an earlier one is still being stored', async () => {
        // Given a response whose save doesn't finish
        let finishFirstSave = () => {};
        const firstSave = new Promise<void>((resolve) => {
            finishFirstSave = resolve;
        });
        jest.spyOn(Onyx, 'update').mockImplementation(async (updates) => {
            if (updates.some((update) => update.key === ONYXKEYS.NVP_TRY_FOCUS_MODE)) {
                await firstSave;
            }
            return originalOnyxUpdate(updates);
        });
        mockFetch.mockAPICommand(WRITE_COMMANDS.HANDLE_RESTRICTED_EVENT, () => ({onyxData: [{onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.NVP_TRY_FOCUS_MODE, value: true}]}));
        App.handleRestrictedEvent('test');
        await waitForBatchedUpdates();

        // When another request is answered
        mockFetch.mockAPICommand(WRITE_COMMANDS.HANDLE_RESTRICTED_EVENT, () => ({
            onyxData: [{onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.PREFERRED_THEME, value: CONST.THEME.DARK}],
        }));
        App.handleRestrictedEvent('test');
        await waitForBatchedUpdates();

        // Then its data is stored, because one stuck save must not hold back every later response
        expect(await getOnyxValue(ONYXKEYS.PREFERRED_THEME)).toBe(CONST.THEME.DARK);
        finishFirstSave();
        await waitForBatchedUpdates();
    });

    test('reconnectApp sends its request when the session loads after the call', async () => {
        await jest.isolateModulesAsync(async () => {
            // Given a signed-in user with a loaded app, and App.ts not used yet. Native loads a file on its first use, so a reconnect can be that use.
            const {default: IsolatedOnyx} = jest.requireActual<{default: typeof Onyx}>('react-native-onyx');
            IsolatedOnyx.init({keys: ONYXKEYS});
            await IsolatedOnyx.multiSet({[ONYXKEYS.SESSION]: {accountID: 1}, [ONYXKEYS.HAS_LOADED_APP]: true});
            const isolatedAPI = jest.requireActual<typeof API>('@libs/API');
            const reconnectWrite = jest.spyOn(isolatedAPI, 'writeWithNoDuplicatesReconnectConflictAction').mockResolvedValue(undefined);

            // When the app reconnects before the session subscription of App.ts has its value
            jest.requireActual<typeof App>('../../src/libs/actions/App').reconnectApp(10);
            await waitForBatchedUpdates();

            // Then the reconnect is sent, because a loaded app doesn't wait or check for an account change
            expect(reconnectWrite).toHaveBeenCalledTimes(1);
        });
    });

    describe('a reconnect during OpenApp storage', () => {
        let releaseGates: Array<() => void> = [];

        afterEach(async () => {
            // A failed test can leave a save waiting, which would hold back the next test
            for (const release of releaseGates) {
                release();
            }
            releaseGates = [];
            await waitForBatchedUpdates();
        });

        function getAppRequests() {
            return mockFetch.mock.calls.map(([input]) => (typeof input === 'string' ? input.match(/api\/(OpenApp|ReconnectApp)\?/)?.[1] : undefined)).filter(Boolean);
        }

        function getReconnectUpdateIDFrom() {
            const reconnectCall = mockFetch.mock.calls.find(([input]) => typeof input === 'string' && input.includes('/ReconnectApp?'));
            const body = reconnectCall?.[1]?.body;
            if (!(body instanceof FormData)) {
                throw new Error('Expected ReconnectApp form data');
            }
            return body.get('updateIDFrom');
        }

        function delayStorage(key: typeof ONYXKEYS.NVP_TRY_NEW_DOT | typeof ONYXKEYS.NVP_TRY_FOCUS_MODE | typeof ONYXKEYS.HAS_LOADED_APP) {
            let release = () => {};
            let fail: (error: Error) => void = () => {};
            const gate = new Promise<void>((resolve, reject) => {
                release = resolve;
                fail = reject;
            });
            releaseGates.push(release);
            let didIntercept = false;
            jest.spyOn(Onyx, 'update').mockImplementation(async (updates) => {
                if (!didIntercept && updates.some((item) => item.key === key)) {
                    didIntercept = true;
                    await gate;
                }
                return originalOnyxUpdate(updates);
            });
            return {release, fail};
        }

        async function startOpenApp({
            shouldPause = false,
            storedUpdateID = 10,
            writeNextRequest,
        }: {shouldPause?: boolean; storedUpdateID?: number | null; writeNextRequest?: () => void} = {}) {
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: 1, authToken: 'token'},
                [ONYXKEYS.HAS_LOADED_APP]: false,
                [ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT]: storedUpdateID,
            });
            mockRead();
            mockFetch.mockAPICommand(WRITE_COMMANDS.OPEN_APP, () => {
                if (shouldPause) {
                    SequentialQueue.pause();
                }
                return {
                    lastUpdateID: 100,
                    previousUpdateID: 10,
                    onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_TRY_NEW_DOT, value: {classicRedirect: {dismissed: true}}}],
                };
            });
            App.openApp();
            writeNextRequest?.();
            await waitForBatchedUpdates();
            expect(getAppRequests()).toEqual(['OpenApp']);
            expect(PersistedRequests.getAllIncludingOngoing()).toHaveLength(0);
        }

        describe.each([
            ['reconnectApp', App.reconnectApp],
            ['reconnectAppWithSideEffects', App.reconnectAppWithSideEffects],
        ] as const)('%s', (_, reconnect) => {
            test.each([
                [false, ONYXKEYS.NVP_TRY_NEW_DOT],
                [false, ONYXKEYS.HAS_LOADED_APP],
                [true, ONYXKEYS.NVP_TRY_NEW_DOT],
                [true, ONYXKEYS.HAS_LOADED_APP],
            ] as const)('waits for complete storage (paused: %s, delayed key: %s)', async (shouldPause, delayedKey) => {
                // Given OpenApp has answered with ID 100, but its data or final loaded marker is not stored yet
                const storage = delayStorage(delayedKey);
                await startOpenApp({shouldPause});

                // When reconnect receives the stale ID 10, it must not request another full account download
                await reconnect(10);
                await waitForBatchedUpdates();
                expect(getAppRequests()).toEqual(['OpenApp']);
                if (shouldPause) {
                    expect(SequentialQueue.isPaused()).toBe(true);
                    SequentialQueue.unpause();
                    await waitForBatchedUpdates();
                    expect(getAppRequests()).toEqual(['OpenApp']);
                }
                storage.release();
                await waitForBatchedUpdates();

                // Then reconnect starts where the OpenApp data ends, because the ID from before it would bring the same data again
                expect(getAppRequests()).toEqual(['OpenApp', 'ReconnectApp']);
                expect(getReconnectUpdateIDFrom()).toBe('100');
                expect(await getOnyxValue(ONYXKEYS.HAS_LOADED_APP)).toBe(true);
            });

            test.each([
                ['a queued request', WRITE_COMMANDS.HANDLE_RESTRICTED_EVENT],
                ['a request outside the queue', SIDE_EFFECT_REQUEST_COMMANDS.LOAD_PERSONAL_DETAILS],
            ] as const)('goes full when %s may have skipped updates', async (source, command) => {
                // Given a fresh sign-in, where the client has no update ID yet, and another response that moves it to ID 150
                // without saying what came before
                const storage = delayStorage(ONYXKEYS.NVP_TRY_NEW_DOT);
                mockFetch.mockAPICommand(command, () => ({lastUpdateID: 150, onyxData: []}));
                await startOpenApp({storedUpdateID: null, writeNextRequest: () => App.handleRestrictedEvent('test')});

                // When the app reconnects while the OpenApp data is being stored
                await reconnect();
                await waitForBatchedUpdates();
                storage.release();
                await waitForBatchedUpdates();

                // Then the reconnect asks for everything, because the updates between 100 and 150 may be missing
                expect(getAppRequests()).toEqual(['OpenApp', 'ReconnectApp']);
                expect(getReconnectUpdateIDFrom()).toBeNull();
            });

            test.each(['a queued request', 'a Pusher event'])('stays incremental when %s brings the next update', async (source) => {
                // Given a fresh sign-in with an OpenApp that ends at ID 100 and is being stored
                const storage = delayStorage(ONYXKEYS.NVP_TRY_NEW_DOT);
                if (source === 'a queued request') {
                    mockFetch.mockAPICommand(WRITE_COMMANDS.HANDLE_RESTRICTED_EVENT, () => ({previousUpdateID: 100, lastUpdateID: 101, onyxData: []}));
                    await startOpenApp({storedUpdateID: null, writeNextRequest: () => App.handleRestrictedEvent('test')});
                } else {
                    await startOpenApp({storedUpdateID: null});
                    await applyOnyxUpdatesReliably({type: CONST.ONYX_UPDATE_TYPES.PUSHER, previousUpdateID: 100, lastUpdateID: 101, updates: []});
                }

                // When the app reconnects, like the server asks for after a sign-in
                await reconnect();
                await waitForBatchedUpdates();
                storage.release();
                await waitForBatchedUpdates();

                // Then the account isn't downloaded again, because update 101 follows the OpenApp data without a gap
                expect(getAppRequests()).toEqual(['OpenApp', 'ReconnectApp']);
                expect(getReconnectUpdateIDFrom()).toBe('100');
            });

            test('goes full when a newer update was applied before the OpenApp data', async () => {
                // Given an OpenApp that ends at ID 100 and waits for the queue to unpause
                await startOpenApp({shouldPause: true});

                // When update 101 is applied first, so the older OpenApp data is written over it
                await Onyx.merge(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 101);
                await reconnect(101);
                SequentialQueue.unpause();
                await waitForBatchedUpdates();

                // Then the reconnect asks for everything, because starting from 101 would never bring update 101 back
                expect(getAppRequests()).toEqual(['OpenApp', 'ReconnectApp']);
                expect(getReconnectUpdateIDFrom()).toBeNull();
            });

            test('still reconnects after the session token is refreshed while waiting', async () => {
                // Given a reconnect that waits for the OpenApp data
                const storage = delayStorage(ONYXKEYS.NVP_TRY_NEW_DOT);
                await startOpenApp();
                await reconnect(10);

                // When the same user gets a new token before the data is stored
                await Onyx.merge(ONYXKEYS.SESSION, {authToken: 'new-token'});
                storage.release();
                await waitForBatchedUpdates();

                // Then the reconnect is sent, because only another account makes it useless
                expect(getAppRequests()).toEqual(['OpenApp', 'ReconnectApp']);
                expect(getReconnectUpdateIDFrom()).toBe('100');
            });

            test.each([false, true])('does not reconnect after the account changes while waiting (same account returns: %s)', async (shouldReturnToAccount) => {
                // Given an answered OpenApp whose data is still being stored for account 1
                const storage = delayStorage(ONYXKEYS.NVP_TRY_NEW_DOT);
                await startOpenApp();

                // When the account changes before that storage completes
                await reconnect(10);
                await Onyx.set(ONYXKEYS.SESSION, {accountID: 2});
                if (shouldReturnToAccount) {
                    await Onyx.set(ONYXKEYS.SESSION, {accountID: 1});
                }
                storage.release();
                await waitForBatchedUpdates();

                // Then nothing is sent, because signing in to an account loads its own data
                expect(getAppRequests()).toEqual(['OpenApp']);
            });

            test('does not wait for the OpenApp of another account', async () => {
                // Given an OpenApp of account 1 that is still being stored
                const storage = delayStorage(ONYXKEYS.NVP_TRY_NEW_DOT);
                await startOpenApp();

                // When account 2 signs in and reconnects
                await Onyx.set(ONYXKEYS.SESSION, {accountID: 2});
                await reconnect(10);
                await waitForBatchedUpdates();

                // Then it loads its own data right away, because the data of account 1 is of no use to it
                expect(getAppRequests()).toEqual(['OpenApp', 'OpenApp']);
                storage.release();
                await waitForBatchedUpdates();
            });

            test.each([false, true])('another WRITE cannot complete OpenApp storage early (storage fails: %s)', async (shouldFail) => {
                // Given OpenApp's base data is still being stored when reconnect starts waiting
                const storage = delayStorage(ONYXKEYS.NVP_TRY_NEW_DOT);
                await startOpenApp();
                await reconnect(10);

                // When a later WRITE drains before the OpenApp storage finishes
                App.handleRestrictedEvent('test');
                await waitForBatchedUpdates();
                expect(getAppRequests()).toEqual(['OpenApp']);
                if (shouldFail) {
                    storage.fail(new Error('Storage failed'));
                } else {
                    storage.release();
                }
                await waitForBatchedUpdates();

                // Then the result of the OpenApp save decides, because the later WRITE says nothing about the OpenApp data
                expect(getAppRequests()).toEqual(['OpenApp', shouldFail ? 'OpenApp' : 'ReconnectApp']);
            });

            test('reconnects after the first OpenApp is stored, even if another one is still being stored', async () => {
                // Given a reconnect that waits for the first answered OpenApp
                const firstStorage = delayStorage(ONYXKEYS.NVP_TRY_NEW_DOT);
                await startOpenApp();
                await reconnect(10);

                // When a second OpenApp answers during that wait, and only the first one is stored
                const secondStorage = delayStorage(ONYXKEYS.NVP_TRY_FOCUS_MODE);
                mockFetch.mockAPICommand(WRITE_COMMANDS.OPEN_APP, () => ({
                    lastUpdateID: 200,
                    previousUpdateID: 100,
                    onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_TRY_FOCUS_MODE, value: true}],
                }));
                App.openApp(false, undefined, false, false);
                await waitForBatchedUpdates();
                firstStorage.release();
                await waitForBatchedUpdates();

                // Then the reconnect starts from the first one, so it also brings what the second one would if it's never stored
                expect(getAppRequests()).toEqual(['OpenApp', 'OpenApp', 'ReconnectApp']);
                expect(getReconnectUpdateIDFrom()).toBe('100');
                secondStorage.release();
                await waitForBatchedUpdates();
            });

            test('still reconnects a loaded app when the OpenApp save never finishes', async () => {
                // Given an OpenApp whose save is stuck, in an app that a later response already marked as loaded
                const storage = delayStorage(ONYXKEYS.NVP_TRY_NEW_DOT);
                await startOpenApp();
                App.handleRestrictedEvent('test');
                await waitForBatchedUpdates();
                expect(await getOnyxValue(ONYXKEYS.HAS_LOADED_APP)).toBe(true);

                // When the app reconnects
                await reconnect(10);
                await waitForBatchedUpdates();

                // Then the request is sent, because waiting for the stuck save would hold back the sync of a loaded app
                expect(getAppRequests()).toEqual(['OpenApp', 'ReconnectApp']);
                storage.release();
                await waitForBatchedUpdates();
            });

            test('sends OpenApp when the first one is not stored in time', async () => {
                // Given a reconnect that waits for an OpenApp whose save is stuck
                const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
                const storage = delayStorage(ONYXKEYS.NVP_TRY_NEW_DOT);
                await startOpenApp();
                await reconnect(10);
                await waitForBatchedUpdates();
                expect(getAppRequests()).toEqual(['OpenApp']);

                // When the time limit for storing it passes
                const timeLimit = setTimeoutSpy.mock.calls.find(([, delay]) => delay === CONST.NETWORK.MAX_OPEN_APP_STORAGE_TIME_MS);
                expect(timeLimit).toBeDefined();
                timeLimit?.[0]();
                await waitForBatchedUpdates();

                // Then the account is loaded again, because waiting longer would leave the user with old data
                expect(getAppRequests()).toEqual(['OpenApp', 'OpenApp']);
                storage.release();
                await waitForBatchedUpdates();
            });

            test('marks the app as loaded when another tab takes the lead while OpenApp is being stored', async () => {
                // Given an answered OpenApp whose data is still being stored, and a reconnect that waits for it
                const isClientTheLeader = jest.spyOn(ActiveClientManager, 'isClientTheLeader').mockReturnValue(true);
                const storage = delayStorage(ONYXKEYS.NVP_TRY_NEW_DOT);
                await startOpenApp();
                await reconnect(10);

                // When the user switches to another tab, which takes the lead, before the data is stored
                isClientTheLeader.mockReturnValue(false);
                storage.release();
                await waitForBatchedUpdates();

                // Then this tab still marks the app as loaded, because the new leader would do it only after its next request
                expect(await getOnyxValue(ONYXKEYS.HAS_LOADED_APP)).toBe(true);
                expect(getAppRequests()).toEqual(['OpenApp']);
                expect(PersistedRequests.getAllIncludingOngoing().map((request) => request.command)).toEqual([WRITE_COMMANDS.RECONNECT_APP]);
            });

            test.each([ONYXKEYS.NVP_TRY_NEW_DOT, ONYXKEYS.HAS_LOADED_APP] as const)('retries OpenApp when storing %s fails', async (delayedKey) => {
                // Given an answered OpenApp that cannot finish storing its base data or loaded marker
                const alertSpy = jest.spyOn(Log, 'alert');
                const storage = delayStorage(delayedKey);
                await startOpenApp();

                // When reconnect is waiting and the storage write rejects
                await reconnect(10);
                await waitForBatchedUpdates();
                expect(getAppRequests()).toEqual(['OpenApp']);
                storage.fail(new Error('Storage failed'));
                await waitForBatchedUpdates();

                // Then OpenApp is sent again, because an incremental reconnect would not bring the data that was lost
                expect(getAppRequests()).toEqual(['OpenApp', 'OpenApp']);

                // And a lost loaded marker is logged with the prefix that Log forwards to Sentry, because nothing else reports that one
                expect(alertSpy.mock.calls.filter(([message]) => message === '[OnyxUpdateManagerError] Failed to store queueFlushedData')).toHaveLength(
                    delayedKey === ONYXKEYS.HAS_LOADED_APP ? 1 : 0,
                );
            });

            test('falls back to OpenApp when no OpenApp has answered', async () => {
                // Given startup has no answered OpenApp to wait for
                await Onyx.set(ONYXKEYS.HAS_LOADED_APP, false);

                // When reconnect runs before startup data is available
                await reconnect(10);
                await waitForBatchedUpdates();

                // Then the account is loaded, because there is no data to sync yet
                expect(getAppRequests()).toEqual(['OpenApp']);
            });

            test('keeps the OpenApp fallback while the first request is unanswered', async () => {
                // Given the initial OpenApp is still waiting for its HTTP response
                await Onyx.set(ONYXKEYS.HAS_LOADED_APP, false);
                mockFetch.pause();
                const writeOpenApp = spyOnOpenAppWrite();
                App.openApp();
                await waitForBatchedUpdates();

                // When reconnect arrives, it must not wait for that unanswered request
                await reconnect(10);
                await waitForBatchedUpdates();

                // Then OpenApp is written again and the queue drops it, because the first one can still fail and needs no second copy until then
                expect(writeOpenApp).toHaveBeenCalledTimes(2);
                expect(getAppRequests()).toEqual(['OpenApp']);
                await mockFetch.resume();
            });
        });

        test.each([
            ['a new server cutoff', () => App.triggerFullReconnect('2027-01-02 10:00:00.000')],
            [
                'a response after a gap in the updates',
                () => {
                    mockFetch.mockAPICommand(WRITE_COMMANDS.HANDLE_RESTRICTED_EVENT, () => ({lastUpdateID: 150, onyxData: []}));
                    App.handleRestrictedEvent('test');
                },
            ],
        ])('stays full when it is caused by %s', async (_, requestFullReconnect) => {
            // Given an answered OpenApp whose data is still being stored
            const storage = delayStorage(ONYXKEYS.NVP_TRY_NEW_DOT);
            await startOpenApp();

            // When something needs all the data again before it is stored
            requestFullReconnect();
            await waitForBatchedUpdates();
            storage.release();
            await waitForBatchedUpdates();

            // Then the reconnect has no start ID, because an incremental one would skip the updates the client never received
            expect(getAppRequests().filter((command) => command === 'ReconnectApp')).toHaveLength(1);
            expect(getReconnectUpdateIDFrom()).toBeNull();
        });
    });

    test('openApp is not deduped against an in-flight OpenApp when it carries preservation data', async () => {
        const writeOpenApp = spyOnOpenAppWrite().mockImplementation(() => Promise.resolve());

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
