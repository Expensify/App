import Log from '@libs/Log';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {getIsOffline, subscribe as subscribeToNetwork} from '@libs/NetworkState';

import {authenticatePusher} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {PusherAuthorizerResult, PusherChannel} from '@pusher/pusher-websocket-react-native';
import type {ValueOf} from 'type-fest';

import {Pusher} from '@pusher/pusher-websocket-react-native';
import * as Sentry from '@sentry/react-native';
import isObject from 'lodash/isObject';
import {AppState, NativeModules, Platform} from 'react-native';
import Onyx from 'react-native-onyx';

import type {Args, ChunkedDataEvents, EventCallbackError, EventData, PusherEventName, PusherSubscription, SocketEventCallback, SocketEventName, States} from './types';
import type PusherModule from './types';

import TYPE from './EventType';
import toEventData, {callWithChunkedEventData} from './toEventData';

let shouldForceOffline = false;
// We have used `connectWithoutView` here because it is not connected to any UI
Onyx.connectWithoutView({
    key: ONYXKEYS.NETWORK,
    callback: (network) => {
        if (!network) {
            return;
        }
        shouldForceOffline = !!network.shouldForceOffline;
    },
});

// Cover messages sent after the first wake sync, then wait for a new foreground or network transition.
const RECOVERY_DELAYS_MS = [5000, 10000, 20000, 40000, 80000, 160000];

let recovery: ReturnType<typeof startRecovery> | undefined;
let socket: Pusher | null;
let pusherSocketID: string | undefined;
const socketEventCallbacks: SocketEventCallback[] = [];

let resolveInitPromise: () => void;
let initPromise = new Promise<void>((resolve) => {
    resolveInitPromise = resolve;
});

type BoundCallback = (eventData: unknown) => void;

const eventsBoundToChannels = new Map<string, Map<PusherEventName, Set<BoundCallback>>>();
let channels: Record<string, ValueOf<typeof CONST.PUSHER.CHANNEL_STATUS>> = {};

const resubscribeCallbacks = new Map<string, Array<() => void>>();

/**
 * Trigger each of the socket event callbacks with the event information
 */
function callSocketEventCallbacks(eventName: SocketEventName, data?: EventCallbackError | States) {
    for (const cb of socketEventCallbacks) {
        cb(eventName, data);
    }
}

function canRestorePrivateChannel(bridge: unknown): bridge is {restorePrivateChannel: (channelName: string) => Promise<void>} {
    return isObject(bridge) && 'restorePrivateChannel' in bridge && typeof bridge.restorePrivateChannel === 'function';
}

function restorePrivateChannel(client: Pusher) {
    const name = Object.keys(channels).find((key) => key.startsWith(CONST.PUSHER.PRIVATE_USER_CHANNEL_PREFIX));
    const bridge: unknown = NativeModules.PusherWebsocketReactNative;
    if (!name || !client.getChannel(name) || !canRestorePrivateChannel(bridge)) {
        return;
    }

    bridge.restorePrivateChannel(name).catch((error: unknown) => {
        Log.warn('[Pusher] Failed to restore private channel', {error});
    });
}

function canResumePendingRetry(bridge: unknown): bridge is {resumePendingRetry: () => Promise<void>} {
    return isObject(bridge) && 'resumePendingRetry' in bridge && typeof bridge.resumePendingRetry === 'function';
}

function resumePendingRetry(client: Pusher) {
    const bridge: unknown = NativeModules.PusherWebsocketReactNative;
    // Older native builds can still rely on the regular retry and recovery sync.
    if (client.connectionState !== 'RECONNECTING' || !canResumePendingRetry(bridge)) {
        return;
    }

    bridge.resumePendingRetry().catch((error: unknown) => {
        Log.warn('[Pusher] Failed to resume the pending retry', {error});
    });
}

function startRecovery(client: Pusher, sync: () => void, initializing: boolean) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    let restartPending = initializing;
    let stopped = false;
    let offline = getIsOffline();
    let active = AppState.currentState === CONST.APP_STATE.ACTIVE;

    let resumeAfterSync = !active;

    function schedule(delay: number | undefined) {
        if (stopped || timer !== undefined || delay === undefined || AppState.currentState !== CONST.APP_STATE.ACTIVE || getIsOffline()) {
            return;
        }

        timer = setTimeout(() => {
            timer = undefined;
            if (stopped || AppState.currentState !== CONST.APP_STATE.ACTIVE || getIsOffline()) {
                return;
            }

            // The SDK retries on its own until it reaches DISCONNECTED.
            if (client.connectionState === CONST.PUSHER.STATE.DISCONNECTED && !restartPending) {
                restartPending = true;
                client.connect().catch((error: unknown) => {
                    restartPending = false;
                    Log.warn('[Pusher] Failed to restart connection', {error});
                });
            } else if (client.connectionState === CONST.PUSHER.STATE.CONNECTED) {
                restorePrivateChannel(client);
            }
            if (attempt < RECOVERY_DELAYS_MS.length) {
                attempt++;
                sync();
                // Give messages sent during wake the first recovery sync before resuming the socket.
                if (resumeAfterSync) {
                    resumeAfterSync = false;
                    resumePendingRetry(client);
                }
                schedule(RECOVERY_DELAYS_MS[attempt]);
            }
        }, delay);
    }

    function restart() {
        if (stopped) {
            return;
        }
        if (!active) {
            resumeAfterSync = true;
        }

        clearTimeout(timer);
        timer = undefined;
        attempt = 0;
        schedule(RECOVERY_DELAYS_MS[0]);
    }

    const subscription = AppState.addEventListener('change', (state) => {
        const nextActive = state === CONST.APP_STATE.ACTIVE;
        if (active !== nextActive) {
            active = nextActive;
            restart();
        }
    });
    const unsubscribeNetwork = subscribeToNetwork(() => {
        const nextOffline = getIsOffline();
        if (offline === nextOffline) {
            return;
        }
        offline = nextOffline;
        restart();
    });
    // Give a normal launch a full activity timeout, even if the SDK never emits a connection event.
    schedule(initializing ? CONST.PUSHER.ACTIVITY_TIMEOUT_MS : RECOVERY_DELAYS_MS[0]);

    return {
        onStateChange(connected: boolean) {
            restartPending = false;
            // A late connection still needs a channel check even after HTTP retries have stopped.
            if (connected && attempt > 0) {
                clearTimeout(timer);
                timer = undefined;
                schedule(RECOVERY_DELAYS_MS[0]);
            }
        },
        stop() {
            stopped = true;
            clearTimeout(timer);
            subscription.remove();
            unsubscribeNetwork();
        },
    };
}

/**
 * Initialize our pusher lib
 * @returns resolves when Pusher has connected
 */
function init(args: Args): Promise<void> {
    const session = initPromise;
    return new Promise<void>((resolve) => {
        if (socket) {
            resolve();
            return;
        }

        socket = Pusher.getInstance();
        const sync = Platform.OS === CONST.PLATFORM.ANDROID ? args.onConnectionUnavailable : undefined;
        if (sync) {
            recovery = startRecovery(socket, sync, true);
        }
        socket.init({
            apiKey: args.appKey,
            cluster: args.cluster,
            activityTimeout: CONST.PUSHER.ACTIVITY_TIMEOUT_MS,
            pongTimeout: CONST.PUSHER.PONG_TIMEOUT_MS,
            onConnectionStateChange: (currentState: string, previousState: string) => {
                if (!socket || session !== initPromise) {
                    return;
                }
                recovery?.onStateChange(currentState === CONST.PUSHER.STATE.CONNECTED);
                if (currentState === CONST.PUSHER.STATE.CONNECTED) {
                    socket.getSocketId().then((id: string) => {
                        if (session !== initPromise) {
                            return;
                        }
                        pusherSocketID = id;
                        callSocketEventCallbacks('connected');
                        resolve();
                    });
                } else if (sync && previousState === CONST.PUSHER.STATE.CONNECTED) {
                    recovery ??= startRecovery(socket, sync, false);
                }
                if (currentState === CONST.PUSHER.STATE.DISCONNECTED) {
                    callSocketEventCallbacks('disconnected');
                }
                callSocketEventCallbacks('state_change', {previous: previousState, current: currentState});
            },
            onError: (message, code) => callSocketEventCallbacks('error', {type: CONST.ERROR.WEB_SOCKET_ERROR, data: {code: Number(code) || undefined, message}}),
            // authenticatePusher resolves to undefined when authorization fails. The library skips a falsy result at runtime,
            // but its type does not allow undefined, and returning {} would send an empty authorization to the native module instead.
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            onAuthorizer: (channelName: string, socketId: string) => authenticatePusher(socketId, channelName) as Promise<PusherAuthorizerResult>,
        });
        socket.connect();
    }).then(resolveInitPromise);
}

/**
 * Returns a Pusher channel for a channel name
 */
function getChannel(channelName: string): PusherChannel | undefined {
    if (!socket) {
        return;
    }

    return socket.getChannel(channelName);
}

/**
 * Parses JSON data that may be single or double-encoded
 * This handles cases where the backend sometimes sends double-encoded JSON
 * Reference issue: https://github.com/Expensify/App/issues/60332
 */
function parseEventData<EventName extends PusherEventName>(eventData: unknown): EventData<EventName> | null {
    if (isObject(eventData)) {
        return toEventData<EventName>(eventData);
    }

    if (typeof eventData !== 'string') {
        Log.alert('[Pusher] Event data is neither object nor string', {eventData});
        return null;
    }

    try {
        const firstParse: unknown = JSON.parse(eventData);

        // If result is still a string, it was double-encoded - parse again
        if (typeof firstParse === 'string') {
            return toEventData<EventName>(JSON.parse(firstParse));
        }

        return toEventData<EventName>(firstParse);
    } catch (error) {
        Log.alert('[Pusher] Failed to parse event data', {
            error: error instanceof Error ? error.message : 'Unknown error',
            eventData,
        });
        return null;
    }
}

/**
 * Binds an event callback to a channel + eventName.
 * Returns the wrapped callback so it can be individually unbound later.
 */
function bindEventToChannel<EventName extends PusherEventName>(
    channel: string,
    eventName?: EventName,
    eventCallback: (data: EventData<EventName>) => void = () => {},
): BoundCallback | undefined {
    if (!eventName) {
        return undefined;
    }

    const chunkedDataEvents: Record<string, ChunkedDataEvents> = {};
    const callback = (eventData: unknown) => {
        if (shouldForceOffline) {
            Log.info('[Pusher] Ignoring a Push event because shouldForceOffline = true');
            return;
        }

        const data = parseEventData<EventName>(eventData);
        if (!data) {
            // Error already logged in parseEventData
            return;
        }
        if (data.id === undefined || data.chunk === undefined || data.final === undefined) {
            eventCallback(data);
            return;
        }

        // If we are chunking the requests, we need to construct a rolling list of all packets that have come through
        // Pusher. If we've completed one of these full packets, we'll combine the data and act on the event that it's
        // assigned to.

        // If we haven't seen this eventID yet, initialize it into our rolling list of packets.
        if (!chunkedDataEvents[data.id]) {
            chunkedDataEvents[data.id] = {chunks: [], receivedFinal: false};
        }

        // Add it to the rolling list.
        const chunkedEvent = chunkedDataEvents[data.id];
        if (data.index !== undefined) {
            chunkedEvent.chunks[data.index] = data.chunk;
        }

        // If this is the last packet, mark that we've hit the end.
        if (data.final) {
            chunkedEvent.receivedFinal = true;
        }

        // Only call the event callback if we've received the last packet and we don't have any holes in the complete
        // packet.
        if (chunkedEvent.receivedFinal && chunkedEvent.chunks.length === Object.keys(chunkedEvent.chunks).length) {
            try {
                callWithChunkedEventData(chunkedEvent.chunks, eventCallback);
            } catch (err) {
                Log.alert('[Pusher] Unable to parse chunked JSON response from Pusher', {
                    error: err,
                    eventData: chunkedEvent.chunks.join(''),
                });

                // Using console.error is helpful here because it will print a usable stack trace to the console to debug where the error comes from
                console.error(err);
            }

            delete chunkedDataEvents[data.id];
        }
    };

    if (!eventsBoundToChannels.has(channel)) {
        eventsBoundToChannels.set(channel, new Map());
    }
    const eventMap = eventsBoundToChannels.get(channel);
    if (!eventMap?.has(eventName)) {
        eventMap?.set(eventName, new Set());
    }
    eventMap?.get(eventName)?.add(callback);

    return callback;
}

function onChannelResubscribe(channelName: string, callback: () => void) {
    const callbacks = resubscribeCallbacks.get(channelName) ?? [];
    resubscribeCallbacks.set(channelName, callbacks);
    callbacks.push(callback);

    return () => {
        const index = callbacks.indexOf(callback);
        if (index === -1) {
            return;
        }
        callbacks.splice(index, 1);
    };
}

/**
 * Subscribe to a channel and an event.
 * Returns a PusherSubscription — a Promise (for backward-compatible .catch()/.then())
 * with an .unsubscribe() method that removes only this specific callback.
 */
function subscribe<EventName extends PusherEventName>(channelName: string, eventName?: EventName, eventCallback: (data: EventData<EventName>) => void = () => {}): PusherSubscription {
    let wrappedCb: BoundCallback | undefined;
    let disposed = false;

    const session = initPromise;
    const promise = session.then(
        () =>
            new Promise<void>((resolve, reject) => {
                TransitionTracker.runAfterTransitions({
                    callback: () => {
                        if (disposed || (socket && session !== initPromise)) {
                            resolve();
                            return;
                        }

                        // We cannot call subscribe() before init(). Prevent any attempt to do this on dev.
                        if (!socket) {
                            const error = new Error('[Pusher] instance not found. Pusher.subscribe() most likely has been called before Pusher.init()');

                            if (__DEV__) {
                                // TransitionTracker isolates callback errors, so reject explicitly instead of relying on a thrown scheduler callback to reject this Promise.
                                reject(error);
                                return;
                            }

                            // In production this is an expected teardown race, not a crash: disconnect() (e.g. during
                            // the "Upgrade Required" teardown) can run before this deferred TransitionTracker callback
                            // does. It goes to Sentry logs rather than the error stream, and the app carries on.
                            Sentry.logger.warn('[Pusher] Socket disconnected before subscribe could complete', {
                                source: 'Pusher.subscribe',
                                channelName,
                                eventName,
                            });
                            Log.info('[Pusher] Socket disconnected before subscribe could complete, skipping subscription', false, {channelName, eventName});
                            resolve();
                            return;
                        }

                        Log.info('[Pusher] Attempting to subscribe to channel', false, {channelName, eventName});

                        if (!channels[channelName]) {
                            channels[channelName] = CONST.PUSHER.CHANNEL_STATUS.SUBSCRIBING;
                            socket.subscribe({
                                channelName,
                                onEvent: (event) => {
                                    if (session !== initPromise) {
                                        return;
                                    }
                                    const callbacks = eventsBoundToChannels.get(event.channelName)?.get(event.eventName);
                                    if (callbacks) {
                                        for (const cb of callbacks) {
                                            cb(event.data);
                                        }
                                    }
                                },
                                onSubscriptionSucceeded: () => {
                                    if (session !== initPromise) {
                                        resolve();
                                        return;
                                    }
                                    if (channelName.startsWith(CONST.PUSHER.PRIVATE_USER_CHANNEL_PREFIX)) {
                                        recovery?.stop();
                                        recovery = undefined;
                                    }
                                    const wasSubscribed = channels[channelName] === CONST.PUSHER.CHANNEL_STATUS.SUBSCRIBED;
                                    channels[channelName] = CONST.PUSHER.CHANNEL_STATUS.SUBSCRIBED;
                                    if (!disposed) {
                                        wrappedCb ??= bindEventToChannel(channelName, eventName, eventCallback);
                                    } else {
                                        // Handle was disposed mid-handshake — clean up the channel
                                        // if no other subscribers have bound callbacks to it
                                        const eventMap = eventsBoundToChannels.get(channelName);
                                        if (!eventMap || eventMap.size === 0) {
                                            eventsBoundToChannels.delete(channelName);
                                            delete channels[channelName];
                                            socket?.unsubscribe({channelName});
                                        }
                                    }
                                    resolve();

                                    if (wasSubscribed) {
                                        for (const resubscribeCallback of resubscribeCallbacks.get(channelName) ?? []) {
                                            resubscribeCallback();
                                        }
                                    }
                                },
                                onSubscriptionError: (name: string, message: string) => {
                                    if (session !== initPromise) {
                                        resolve();
                                        return;
                                    }
                                    delete channels[channelName];
                                    Log.hmmm('[Pusher] Issue authenticating with Pusher during subscribe attempt.', {
                                        channelName,
                                        message,
                                    });
                                    reject(message);
                                },
                            });
                        } else {
                            if (!disposed) {
                                wrappedCb = bindEventToChannel(channelName, eventName, eventCallback);
                            }
                            resolve();
                        }
                    },
                });
            }),
    );

    return Object.assign(promise, {
        unsubscribe: () => {
            disposed = true;
            if (session !== initPromise || !wrappedCb || !eventName) {
                return;
            }

            // 1. Remove this specific callback from tracking
            const eventMap = eventsBoundToChannels.get(channelName);
            const callbacks = eventMap?.get(eventName);
            callbacks?.delete(wrappedCb);

            // 2. If last callback for this event, remove the event
            if (callbacks?.size === 0) {
                eventMap?.delete(eventName);
            }

            // 3. If last event on this channel, unsubscribe entirely
            if (eventMap?.size === 0) {
                eventsBoundToChannels.delete(channelName);
                delete channels[channelName];
                socket?.unsubscribe({channelName});
            }

            wrappedCb = undefined;
        },
    });
}

/**
 * Unsubscribe from a channel and optionally a specific event.
 * This removes ALL callbacks for the given event (or all events on the channel).
 * For per-callback removal, use the .unsubscribe() method on the PusherSubscription handle.
 */
function unsubscribe(channelName: string, eventName: PusherEventName = '') {
    const channel = getChannel(channelName);

    if (!channel) {
        Log.hmmm('[Pusher] Attempted to unsubscribe or unbind from a channel, but Pusher-JS has no knowledge of it', {channelName, eventName});
        return;
    }

    if (eventName) {
        Log.info('[Pusher] Unbinding event', false, {eventName, channelName});
        eventsBoundToChannels.get(channelName)?.delete(eventName);
        if (eventsBoundToChannels.get(channelName)?.size === 0) {
            Log.info(`[Pusher] After unbinding ${eventName} from channel ${channelName}, no other events were bound to that channel. Unsubscribing...`, false);
            eventsBoundToChannels.delete(channelName);
            delete channels[channelName];
            socket?.unsubscribe({channelName});
        }
    } else {
        Log.info('[Pusher] Unsubscribing from channel', false, {channelName});
        eventsBoundToChannels.delete(channelName);
        delete channels[channelName];
        socket?.unsubscribe({channelName});
    }
}

/**
 * Are we already in the process of subscribing to this channel?
 */
function isAlreadySubscribing(channelName: string): boolean {
    if (!socket) {
        return false;
    }

    return channels[channelName] === CONST.PUSHER.CHANNEL_STATUS.SUBSCRIBING;
}

/**
 * Are we already subscribed to this channel?
 */
function isSubscribed(channelName: string): boolean {
    if (!socket) {
        return false;
    }

    return channels[channelName] === CONST.PUSHER.CHANNEL_STATUS.SUBSCRIBED;
}

/**
 * Sends an event over a specific event/channel in pusher.
 */
function sendEvent<EventName extends PusherEventName>(channelName: string, eventName: EventName, payload: EventData<EventName>) {
    // Check to see if we are subscribed to this channel before sending the event. Sending client events over channels
    // we are not subscribed too will throw errors and cause reconnection attempts. Subscriptions are not instant and
    // can happen later than we expect.
    if (!isSubscribed(channelName)) {
        return;
    }

    if (shouldForceOffline) {
        Log.info('[Pusher] Ignoring a Send event because shouldForceOffline = true');
        return;
    }

    // Subscription status survives reconnects, but client events need a connected socket.
    if (!socket || socket.connectionState !== CONST.PUSHER.STATE.CONNECTED) {
        return;
    }

    // The socket can disconnect after the check. These broadcasts should not be retried once stale.
    socket.trigger({channelName, eventName, data: JSON.stringify(payload)}).catch((error: unknown) => {
        Log.info('[Pusher] Failed to send client event, ignoring', false, {eventName, error: String(error)});
        Sentry.captureException(error, {
            level: 'warning',
            // Native rejection messages include report IDs and states, which should not split Sentry issues.
            fingerprint: ['pusher-native-client-event-send-failure'],
            extra: {eventName, connectionState: socket?.connectionState},
        });
    });
}

/**
 * Register a method that will be triggered when a socket event happens (like disconnecting)
 */
function registerSocketEventCallback(cb: SocketEventCallback) {
    socketEventCallbacks.push(cb);
}

/**
 * Disconnect from Pusher
 */
function disconnect() {
    if (!socket) {
        Log.info('[Pusher] Attempting to disconnect from Pusher before initialization has occurred, ignoring.');
        return;
    }

    recovery?.stop();
    recovery = undefined;
    const client = socket;
    socket = null;
    client.disconnect();
    pusherSocketID = '';
    channels = {};
    eventsBoundToChannels.clear();
    resubscribeCallbacks.clear();
    initPromise = new Promise((resolve) => {
        resolveInitPromise = resolve;
    });
}

/**
 * Disconnect and Re-Connect Pusher
 */
function reconnect() {
    if (!socket) {
        Log.info('[Pusher] Unable to reconnect since Pusher instance does not yet exist.');
        return;
    }

    Log.info('[Pusher] Reconnecting to Pusher');
    socket.disconnect();
    socket.connect();
}

function getPusherSocketID(): string | undefined {
    return pusherSocketID;
}

// The native SDK exposes no `unavailable` state, so it cannot tell a blip from an outage and keeps syncing on every resubscribe.
function claimOutageSync(): boolean {
    return true;
}

if (window) {
    /**
     * Pusher socket for debugging purposes
     */
    window.getPusherInstance = () => socket;
}

const MobilePusher: PusherModule = {
    init,
    subscribe,
    unsubscribe,
    onChannelResubscribe,
    getChannel,
    isSubscribed,
    isAlreadySubscribing,
    sendEvent,
    disconnect,
    reconnect,
    registerSocketEventCallback,
    claimOutageSync,
    TYPE,
    getPusherSocketID,
};

export default MobilePusher;
