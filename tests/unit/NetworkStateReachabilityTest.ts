// cspell:ignore bssid
import CONST from '@src/CONST';
import type Middleware from '@src/libs/Middleware/types';
import type * as NetworkState from '@src/libs/NetworkState';
import type Request from '@src/types/onyx/Request';

import type {NetInfoState, NetInfoWifiState} from '@react-native-community/netinfo';
import type {OnyxKey} from 'react-native-onyx';

import {NetInfoStateType} from '@react-native-community/netinfo';

let netInfoListener: ((state: NetInfoState) => void) | null = null;
const mockOnyxCallbacks = new Map<string, (value: unknown) => void>();

jest.mock('@react-native-community/netinfo', () => ({
    NetInfoStateType: {wifi: 'wifi'},
    addEventListener: jest.fn((cb: (state: NetInfoState) => void) => {
        netInfoListener = cb;
        return () => {
            netInfoListener = null;
        };
    }),
    configure: jest.fn(),
    refresh: jest.fn(),
    fetch: jest.fn(),
}));

jest.mock('@src/libs/Log');
jest.mock('react-native-onyx', () => ({
    connectWithoutView: jest.fn(({key, callback}: {key: string; callback: (value: unknown) => void}) => {
        mockOnyxCallbacks.set(key, callback);
    }),
}));

function fireNetInfoState(overrides: Partial<NetInfoWifiState>) {
    if (!netInfoListener) {
        throw new Error('NetInfo listener not registered');
    }
    netInfoListener({
        isConnected: true,
        isInternetReachable: true,
        type: NetInfoStateType.wifi,
        details: {
            isConnectionExpensive: false,
            ssid: null,
            bssid: null,
            strength: null,
            ipAddress: null,
            subnet: null,
            frequency: null,
            linkSpeed: null,
            rxLinkSpeed: null,
            txLinkSpeed: null,
        },
        ...overrides,
    });
}

function fireSessionChange(accountID: number) {
    const cb = mockOnyxCallbacks.get('session');
    if (!cb) {
        throw new Error('SESSION callback not registered');
    }
    cb({accountID});
}

describe('NetworkState — internetUnreachable hard stop via NetInfo', () => {
    let getIsOffline: typeof NetworkState.getIsOffline;

    beforeEach(() => {
        jest.resetModules();
        netInfoListener = null;
        mockOnyxCallbacks.clear();

        const mod = require<typeof NetworkState>('@src/libs/NetworkState');
        getIsOffline = mod.getIsOffline;
    });

    test('null→false fires internetUnreachable (cold start ping failure)', () => {
        // First event delivers null (indeterminate, ping hasn't completed yet)
        fireNetInfoState({isInternetReachable: null});
        expect(getIsOffline()).toBe(false);

        // Ping completes and fails — should trigger internetUnreachable
        fireNetInfoState({isInternetReachable: false});
        expect(getIsOffline()).toBe(true);
    });

    test('true→false fires internetUnreachable', () => {
        fireNetInfoState({isInternetReachable: true});
        expect(getIsOffline()).toBe(false);

        fireNetInfoState({isInternetReachable: false});
        expect(getIsOffline()).toBe(true);
    });

    test('false→false does not re-trigger (already offline)', () => {
        // Go offline
        fireNetInfoState({isInternetReachable: null});
        fireNetInfoState({isInternetReachable: false});
        expect(getIsOffline()).toBe(true);

        // Redundant false event — should not cause issues
        fireNetInfoState({isInternetReachable: false});
        expect(getIsOffline()).toBe(true);
    });
});

describe('NetworkState — reachability recovery triggers reconnect', () => {
    let onReachabilityConfirmed: typeof NetworkState.onReachabilityConfirmed;
    let setForceOffline: typeof NetworkState.setForceOffline;

    beforeEach(() => {
        jest.resetModules();
        netInfoListener = null;
        mockOnyxCallbacks.clear();

        // Fresh import each test so prevIsInternetReachable resets
        const mod = require<typeof NetworkState>('@src/libs/NetworkState');
        onReachabilityConfirmed = mod.onReachabilityConfirmed;
        setForceOffline = mod.setForceOffline;
    });

    test('false→true fires reconnect listener', () => {
        const reconnectListener = jest.fn();
        onReachabilityConfirmed(reconnectListener);

        // Simulate going unreachable then recovering
        fireNetInfoState({isInternetReachable: false});
        fireNetInfoState({isInternetReachable: true});

        expect(reconnectListener).toHaveBeenCalledTimes(1);
    });

    test('null→true does NOT fire reconnect listener when the app was never offline (fake recovery)', () => {
        // Boot, post-configure, and refresh() all look like this:
        // NetInfo emits null while a Ping is in flight, then true when it succeeds.
        // No hard stop was active, so there is nothing to recover from.
        const reconnectListener = jest.fn();
        onReachabilityConfirmed(reconnectListener);

        fireNetInfoState({isInternetReachable: null});
        fireNetInfoState({isInternetReachable: true});

        expect(reconnectListener).not.toHaveBeenCalled();
    });

    test('false→null→true fires reconnect listener once (real outage with lost tracking)', () => {
        const reconnectListener = jest.fn();
        onReachabilityConfirmed(reconnectListener);

        // Confirmed unreachable, so the internetUnreachable hard stop is active
        fireNetInfoState({isInternetReachable: false});
        // Tracking lost mid-outage, then recovery confirmed
        fireNetInfoState({isInternetReachable: null});
        fireNetInfoState({isInternetReachable: true});

        expect(reconnectListener).toHaveBeenCalledTimes(1);
    });

    test('repeated re-confirmations after a fake-recovery shape never fire reconnect', () => {
        // Re-emitting null/true pairs should not result in a reconnect
        const reconnectListener = jest.fn();
        onReachabilityConfirmed(reconnectListener);

        for (let i = 0; i < 5; i++) {
            fireNetInfoState({isInternetReachable: null});
            fireNetInfoState({isInternetReachable: true});
        }

        expect(reconnectListener).not.toHaveBeenCalled();
    });

    test('undefined→true does NOT fire reconnect listener (boot event)', () => {
        const reconnectListener = jest.fn();
        onReachabilityConfirmed(reconnectListener);

        // First NetInfo event on subscribe delivers current state (undefined→true)
        // This is not a recovery — should not trigger reconnect
        fireNetInfoState({isInternetReachable: true});

        expect(reconnectListener).not.toHaveBeenCalled();
    });

    test('true→true does NOT fire reconnect listener', () => {
        const reconnectListener = jest.fn();
        onReachabilityConfirmed(reconnectListener);

        fireNetInfoState({isInternetReachable: true});
        fireNetInfoState({isInternetReachable: true});

        expect(reconnectListener).not.toHaveBeenCalled();
    });

    test('recovery does NOT fire reconnect when shouldForceOffline is active', () => {
        const reconnectListener = jest.fn();
        onReachabilityConfirmed(reconnectListener);

        setForceOffline(true);

        fireNetInfoState({isInternetReachable: false});
        fireNetInfoState({isInternetReachable: true});

        expect(reconnectListener).not.toHaveBeenCalled();
    });

    test('SESSION accountID change does NOT fire reconnect listener via the post-reconfigure synthetic transition', () => {
        // Repro for the doubled-OpenApp bug on delegate switch: the SESSION accountID change
        // re-runs configureAndSubscribe(), which tears down and re-subscribes to NetInfo. The
        // new subscription emits null then true, which would look like a recovery. The fix
        // resets prev to undefined on reconfigure so the new subscription's first transitions
        // are treated like boot, not recovery.
        const reconnectListener = jest.fn();
        onReachabilityConfirmed(reconnectListener);

        // Establish a baseline reachable state (boot)
        fireNetInfoState({isInternetReachable: true});
        expect(reconnectListener).not.toHaveBeenCalled();

        // Delegate switch: SESSION accountID changes → reconfigure → new NetInfo subscription
        fireSessionChange(42);

        // New subscription's initial events: null while the first Ping is in flight, then true
        fireNetInfoState({isInternetReachable: null});
        fireNetInfoState({isInternetReachable: true});

        expect(reconnectListener).not.toHaveBeenCalled();
    });

    test('genuine offline→online after a SESSION reconfigure still fires reconnect listener', () => {
        // Make sure the reconfigure suppression doesn't swallow real recoveries that happen
        // afterwards — only the synthetic post-reconfigure transition should be ignored.
        const reconnectListener = jest.fn();
        onReachabilityConfirmed(reconnectListener);

        fireNetInfoState({isInternetReachable: true});
        fireSessionChange(42);

        // Settle on the reconfigured subscription
        fireNetInfoState({isInternetReachable: true});
        expect(reconnectListener).not.toHaveBeenCalled();

        // Now a real outage and recovery
        fireNetInfoState({isInternetReachable: false});
        fireNetInfoState({isInternetReachable: true});

        expect(reconnectListener).toHaveBeenCalledTimes(1);
    });

    test('genuine offline before reconfigure still recovers on the next true', () => {
        // Boot offline scenario: NetInfo confirms unreachable BEFORE SESSION hydrates and triggers
        // a reconfigure. The post-reconfigure true must NOT be suppressed — otherwise the app would
        // remain stuck with internetUnreachable=true until a brand new outage cycle.
        const reconnectListener = jest.fn();
        onReachabilityConfirmed(reconnectListener);

        // Cold boot: null then false → app is genuinely offline, prev=false
        fireNetInfoState({isInternetReachable: null});
        fireNetInfoState({isInternetReachable: false});

        // SESSION hydrates → reconfigure happens while we are still offline
        fireSessionChange(42);

        // New subscription's first definitive event recovers
        fireNetInfoState({isInternetReachable: true});

        expect(reconnectListener).toHaveBeenCalledTimes(1);
    });

    test('turning off force-offline resets prevIsInternetReachable so next refresh triggers reconnect', () => {
        const reconnectListener = jest.fn();
        onReachabilityConfirmed(reconnectListener);

        // Boot event — sets prevIsInternetReachable to true
        fireNetInfoState({isInternetReachable: true});
        expect(reconnectListener).not.toHaveBeenCalled();

        // Enable force-offline. Real network stays reachable throughout.
        setForceOffline(true);
        fireNetInfoState({isInternetReachable: true});
        expect(reconnectListener).not.toHaveBeenCalled();

        // Disable force-offline. This resets prevIsInternetReachable to null.
        setForceOffline(false);

        // NetInfo.refresh() would deliver current state — simulate that.
        // With the fix, prevIsInternetReachable is null so null→true fires reconnect.
        fireNetInfoState({isInternetReachable: true});
        expect(reconnectListener).toHaveBeenCalledTimes(1);
    });
});

describe('NetworkState — a successful request clears the INTERNET_UNREACHABLE hard stop', () => {
    const mockRequest: Request<OnyxKey> = {command: 'MockCommand'};
    let getIsOffline: typeof NetworkState.getIsOffline;
    let onReachabilityConfirmed: typeof NetworkState.onReachabilityConfirmed;
    let subscribe: typeof NetworkState.subscribe;
    let FailureTracking: Middleware;

    beforeEach(() => {
        jest.resetModules();
        netInfoListener = null;
        mockOnyxCallbacks.clear();

        // Require NetworkState and the middleware in the same module registry generation so
        // they share FailureTracker's module state (recordSuccess → onSustainedFailureChange).
        const mod = require<typeof NetworkState>('@src/libs/NetworkState');
        getIsOffline = mod.getIsOffline;
        onReachabilityConfirmed = mod.onReachabilityConfirmed;
        subscribe = mod.subscribe;
        FailureTracking = require<{default: Middleware}>('@src/libs/Middleware/FailureTracking').default;
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    test('success while INTERNET_UNREACHABLE is set clears the hard stop and fires reconnect once (jittered)', async () => {
        jest.useFakeTimers();
        const reconnectListener = jest.fn();
        onReachabilityConfirmed(reconnectListener);

        // Ping fails and sets the INTERNET_UNREACHABLE hard stop
        fireNetInfoState({isInternetReachable: false});
        expect(getIsOffline()).toBe(true);

        // A read/side-effect command resolves through the FailureTracking middleware
        await FailureTracking(Promise.resolve({jsonCode: 200}), mockRequest, false);

        expect(getIsOffline()).toBe(false);
        // Reconnect is deferred with jitter to stagger clients after a server-wide outage
        expect(reconnectListener).not.toHaveBeenCalled();
        jest.runAllTimers();
        expect(reconnectListener).toHaveBeenCalledTimes(1);
    });

    test('success while NO_RADIO is set clears it once a NetInfo re-read finds a connection', async () => {
        jest.useFakeTimers();
        const reconnectListener = jest.fn();
        onReachabilityConfirmed(reconnectListener);
        const {refresh} = jest.requireMock<{refresh: jest.Mock}>('@react-native-community/netinfo');

        // Given NetInfo missed the reconnect, so only a re-read sees the connection
        fireNetInfoState({isConnected: false, isInternetReachable: false});
        refresh.mockImplementationOnce(async () => fireNetInfoState({isConnected: true, isInternetReachable: false}));

        // When a request succeeds
        await FailureTracking(Promise.resolve({jsonCode: 200}), mockRequest, false);
        await Promise.resolve();

        // Then the app is back online and fires one reconnect to catch up on missed updates
        expect(getIsOffline()).toBe(false);
        jest.runAllTimers();
        expect(reconnectListener).toHaveBeenCalledTimes(1);
    });

    test('success while NO_RADIO is set never brings the app online when the NetInfo re-read still reports no connection', async () => {
        jest.useFakeTimers();
        const reconnectListener = jest.fn();
        onReachabilityConfirmed(reconnectListener);
        const {refresh} = jest.requireMock<{refresh: jest.Mock}>('@react-native-community/netinfo');

        // Given NetInfo is stuck on no connection while requests still succeed
        fireNetInfoState({isConnected: false, isInternetReachable: false});
        refresh.mockImplementationOnce(async () => fireNetInfoState({isConnected: false, isInternetReachable: false}));
        const offlineStates: boolean[] = [];
        subscribe(() => offlineStates.push(getIsOffline()));

        // When a request succeeds
        await FailureTracking(Promise.resolve({jsonCode: 200}), mockRequest, false);
        await Promise.resolve();

        // Then the app stays offline throughout, because a brief online state re-fires reads that loop with each re-read
        expect(offlineStates).not.toContain(false);
        expect(getIsOffline()).toBe(true);
        jest.runAllTimers();
        expect(reconnectListener).not.toHaveBeenCalled();
    });

    test('success while the app was never offline is a complete no-op', async () => {
        jest.useFakeTimers();
        const reconnectListener = jest.fn();
        const stateListener = jest.fn();
        onReachabilityConfirmed(reconnectListener);

        fireNetInfoState({isInternetReachable: true});
        expect(getIsOffline()).toBe(false);
        subscribe(stateListener);

        await FailureTracking(Promise.resolve({jsonCode: 200}), mockRequest, false);
        jest.runAllTimers();

        expect(getIsOffline()).toBe(false);
        expect(reconnectListener).not.toHaveBeenCalled();
        expect(stateListener).not.toHaveBeenCalled();
    });

    test('after recovery-by-success, steady Ping failure does not re-trigger and a later Ping success does not double-fire', async () => {
        jest.useFakeTimers();
        const reconnectListener = jest.fn();
        onReachabilityConfirmed(reconnectListener);

        fireNetInfoState({isInternetReachable: false});
        expect(getIsOffline()).toBe(true);

        await FailureTracking(Promise.resolve({jsonCode: 200}), mockRequest, false);
        jest.runAllTimers();
        expect(getIsOffline()).toBe(false);
        expect(reconnectListener).toHaveBeenCalledTimes(1);

        // Ping keeps failing: prev stays false, so false→false must not re-set the hard stop
        fireNetInfoState({isInternetReachable: false});
        expect(getIsOffline()).toBe(false);

        // Ping finally recovers: the app is already online, so the re-confirmation is ignored
        fireNetInfoState({isInternetReachable: true});
        jest.runAllTimers();
        expect(reconnectListener).toHaveBeenCalledTimes(1);
    });

    test('success while BOTH hard stops are set clears both and fires reconnect exactly once', async () => {
        jest.useFakeTimers();
        const reconnectListener = jest.fn();
        onReachabilityConfirmed(reconnectListener);

        // Ping fails and sets the INTERNET_UNREACHABLE hard stop
        fireNetInfoState({isInternetReachable: false});
        expect(getIsOffline()).toBe(true);

        // Requests fail past both thresholds, adding the SUSTAINED_FAILURES hard stop on top
        const connectivityError = new Error(CONST.ERROR.FAILED_TO_FETCH);
        for (let i = 0; i < CONST.NETWORK.SUSTAINED_FAILURE_THRESHOLD_COUNT - 1; i++) {
            await expect(FailureTracking(Promise.reject(connectivityError), mockRequest, false)).rejects.toThrow();
        }
        jest.advanceTimersByTime(CONST.NETWORK.SUSTAINED_FAILURE_WINDOW_MS + 1);
        await expect(FailureTracking(Promise.reject(connectivityError), mockRequest, false)).rejects.toThrow();
        expect(getIsOffline()).toBe(true);

        // One success clears both stops. The success listener resets the failure counters
        // before recordSuccess reaches its early return, so the sustained-failure path
        // must not schedule a second reconnect.
        await FailureTracking(Promise.resolve({jsonCode: 200}), mockRequest, false);
        expect(getIsOffline()).toBe(false);
        jest.runAllTimers();
        expect(reconnectListener).toHaveBeenCalledTimes(1);
    });
});
