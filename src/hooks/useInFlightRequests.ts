import {WRITE_COMMANDS} from '@libs/API/types';
import type {WriteCommand} from '@libs/API/types';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import ONYXKEYS from '@src/ONYXKEYS';
import {isLoadingInitialReportActionsSelector} from '@src/selectors/ReportMetaData';
import type {AnyRequest} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {useEffect} from 'react';

import useNetwork from './useNetwork';
import useOnyx from './useOnyx';

/**
 * Derives loading truth from the request queue.
 *
 * A "group" is a set of API commands whose presence in the queue means some part of the app is loading.
 * Each group reads the same two Onyx keys (the persisted queue and the single ongoing request) and reports
 * a single boolean. Groups can be scoped, so a caller only sees the requests it cares about (e.g. the
 * OpenReport request for one specific report, keyed by `reportID`).
 *
 * Each group is reached through a dedicated public hook. The generic that powers them stays internal so
 * call sites cannot pass the wrong scope key for a group.
 *
 * See contributingGuides/LOADING_STATE.md for the group contract and the rules for using these hooks.
 */

type PendingRequestGroupConfig = {
    /** Commands whose presence in the queue counts as "pending" for this group. */
    commands: Set<string>;

    /**
     * Extracts the scope key from a request for scoped groups (e.g. `reportID` for report loading).
     * Omitted for unscoped groups, which match on command alone. Returns `undefined` when the request
     * carries no usable scope key, which can only equal an undefined caller scope key.
     */
    getScopeKey?: (request: AnyRequest) => string | number | undefined;

    /**
     * When true, persisted requests that were initiated while offline are ignored. Such requests sit in the
     * queue until the user reconnects, so they should not read as "loading". The ongoing request is never
     * filtered this way. This mirrors the exact semantics of the original `useLoadingBarVisibility` selectors.
     */
    ignoreOfflineInitiatedPersisted?: boolean;

    /**
     * Commands from `commands` that count only while they are the ongoing request, not while they wait in the
     * persisted queue. The queue is sequential, so a quick request can wait behind a slow write for many seconds.
     */
    ongoingOnlyCommands?: Set<string>;
};

const APP_LOAD_COMMANDS = new Set<string>([WRITE_COMMANDS.OPEN_APP] satisfies WriteCommand[]);
const REPORT_LOAD_COMMANDS = new Set<string>([WRITE_COMMANDS.OPEN_REPORT] satisfies WriteCommand[]);
const LOADING_BAR_COMMANDS = new Set<string>([WRITE_COMMANDS.OPEN_APP, WRITE_COMMANDS.RECONNECT_APP, WRITE_COMMANDS.OPEN_REPORT, WRITE_COMMANDS.READ_NEWEST_ACTION] satisfies WriteCommand[]);

// When a write adds an action to the report the user is viewing, such as paying it, the report is marked as read right
// away and ReadNewestAction waits behind that write. Counting it while it waits would keep the bar on for the whole
// write, which takes 6-12 seconds for a Wise payment, even though nothing on screen is loading.
const LOADING_BAR_ONGOING_ONLY_COMMANDS = new Set<string>([WRITE_COMMANDS.READ_NEWEST_ACTION] satisfies WriteCommand[]);

const PENDING_REQUEST_GROUPS = {
    reportLoad: {
        commands: REPORT_LOAD_COMMANDS,
        getScopeKey: (request) => (typeof request.data?.reportID === 'string' ? request.data.reportID : undefined),
    },
    loadingBar: {
        commands: LOADING_BAR_COMMANDS,
        ignoreOfflineInitiatedPersisted: true,
        ongoingOnlyCommands: LOADING_BAR_ONGOING_ONLY_COMMANDS,
    },
} satisfies Record<string, PendingRequestGroupConfig>;

type PendingRequestGroup = keyof typeof PENDING_REQUEST_GROUPS;

type AppLoadVariant = 'appLoad' | 'appLoadOnline';

type AppLoadQueueState = {
    isPending: boolean;

    // Reports whether this application load ever reached the network, rather than whether it is moving now.
    isOnlinePending: boolean;
};

type AppLoadPendingState = {
    isAppLoadPending: boolean;
    isOnlineAppLoadPending: boolean;
    isLoadingApp: boolean;
};

type AppLoadSkeletonStateInput = Pick<AppLoadPendingState, 'isAppLoadPending' | 'isLoadingApp'> & {
    hasLoadedApp: boolean;
};

type PendingRequestSelectors = {
    /** Selector over the persisted request queue. */
    persisted: (requests: OnyxEntry<AnyRequest[]>) => boolean;

    /** Selector over the single ongoing request. */
    ongoing: (request: OnyxEntry<AnyRequest>) => boolean;
};

function buildSelectors(group: PendingRequestGroup, scopeKey?: string | number): PendingRequestSelectors {
    const config: PendingRequestGroupConfig = PENDING_REQUEST_GROUPS[group];
    const {commands, getScopeKey, ignoreOfflineInitiatedPersisted, ongoingOnlyCommands} = config;
    const matchesScope = (request: AnyRequest) => (getScopeKey ? getScopeKey(request) === scopeKey : true);

    return {
        persisted: (requests) =>
            !!requests?.some(
                (request) =>
                    commands.has(request.command) &&
                    !ongoingOnlyCommands?.has(request.command) &&
                    matchesScope(request) &&
                    (ignoreOfflineInitiatedPersisted ? !request.initiatedOffline : true),
            ),
        ongoing: (request) => !!request && commands.has(request.command) && matchesScope(request),
    };
}

function useIsPendingInternal(group: PendingRequestGroup, scopeKey?: string | number): boolean {
    // React Compiler memoizes this call keyed on (group, scopeKey), so the selector references stay stable
    // across renders and `useOnyx` does not re-subscribe. Do not replace this with a manual selector cache.
    const {persisted, ongoing} = buildSelectors(group, scopeKey);
    const [hasPendingPersistedRequest] = useOnyx(ONYXKEYS.PERSISTED_REQUESTS, {selector: persisted});
    const [hasPendingOngoingRequest] = useOnyx(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, {selector: ongoing});

    return !!hasPendingPersistedRequest || !!hasPendingOngoingRequest;
}

// Process-session memory: an OpenApp was seen in the queue this session and its deferred updates (whose
// finallyData clears IS_LOADING_APP) have not flushed yet. The sequential queue drops the request from
// PERSISTED_(ONGOING_)REQUESTS before it flushes those held updates, so `hasQueuedOpenApp` alone goes
// false too early and the migrated screens would render cleared/stale data during that window. This latch
// keeps the gate pending across it. It is NOT a stored flag: a stranded IS_LOADING_APP read from disk on
// a fresh reload never sets it, because that reload runs ReconnectApp, not OpenApp. Keying on an observed
// OpenApp rather than HAS_LOADED_APP is what also covers an account switch, where HAS_LOADED_APP is
// already true but a real OpenApp still fires (see Delegate's atomic reset).
//
// These are deliberately module scoped, not a useRef: the observing consumer can unmount while the flush is
// still in progress (an account switch remounts screens), and a different consumer that mounts during the
// window must still see the latch. Reading a mutable module value during render is safe here because the
// only value the render combines it with is the reactive isLoadingApp, and a latch only changes inside the
// effect below: any latch change is therefore accompanied by a dep change that re-renders every consumer,
// so no consumer can strand a stale read.
const appLoadVariantsWithPendingFlush = new Set<AppLoadVariant>();

// Keep this outside the hook so a new consumer can see a report whose deferred updates are still pending.
const reportIDsWithPendingOpenReportFlush = new Set<string>();

function selectAppLoadQueueState(requests: OnyxEntry<AnyRequest[]>): AppLoadQueueState {
    let isPending = false;
    let isOnlinePending = false;

    for (const request of requests ?? []) {
        if (!APP_LOAD_COMMANDS.has(request.command)) {
            continue;
        }

        isPending = true;

        if (!request.initiatedOffline) {
            isOnlinePending = true;
            break;
        }
    }

    return {isPending, isOnlinePending};
}

function selectIsAppLoadOngoing(request: OnyxEntry<AnyRequest>): boolean {
    return !!request && APP_LOAD_COMMANDS.has(request.command);
}

function useAppLoadPendingState(): AppLoadPendingState {
    const [queueState] = useOnyx(ONYXKEYS.PERSISTED_REQUESTS, {selector: selectAppLoadQueueState});
    const [hasOngoingOpenApp] = useOnyx(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, {selector: selectIsAppLoadOngoing});
    const [isLoadingApp] = useOnyx(ONYXKEYS.IS_LOADING_APP);

    const hasQueuedOpenApp = !!queueState?.isPending || !!hasOngoingOpenApp;

    // The ongoing request counts towards the online answer whatever its `initiatedOffline` stamp says:
    // reaching that key means the request is being sent, so the stamp is stale by then.
    const hasQueuedOnlineOpenApp = !!queueState?.isOnlinePending || !!hasOngoingOpenApp;

    // One entry per variant, not one shared entry: an offline-initiated OpenApp latches `appLoad` alone, so
    // the online answer cannot read pending across a flush window that will never resolve while offline.
    useEffect(() => {
        if (hasQueuedOpenApp) {
            appLoadVariantsWithPendingFlush.add('appLoad');
        } else if (isLoadingApp !== true) {
            // The flag cleared, so the deferred OpenApp updates flushed: stop covering the window.
            appLoadVariantsWithPendingFlush.delete('appLoad');
        }

        if (hasQueuedOnlineOpenApp) {
            appLoadVariantsWithPendingFlush.add('appLoadOnline');
        } else if (isLoadingApp !== true) {
            appLoadVariantsWithPendingFlush.delete('appLoadOnline');
        }
    }, [hasQueuedOpenApp, hasQueuedOnlineOpenApp, isLoadingApp]);

    return {
        isAppLoadPending: hasQueuedOpenApp || (appLoadVariantsWithPendingFlush.has('appLoad') && isLoadingApp === true),
        isOnlineAppLoadPending: hasQueuedOnlineOpenApp || (appLoadVariantsWithPendingFlush.has('appLoadOnline') && isLoadingApp === true),
        isLoadingApp: isLoadingApp ?? false,
    };
}

function computeAppLoadSkeletonState({isAppLoadPending, isLoadingApp, hasLoadedApp}: AppLoadSkeletonStateInput): boolean {
    const isColdRestartRecoveryFallback = !hasLoadedApp && isLoadingApp;

    return (!hasLoadedApp && isAppLoadPending) || isColdRestartRecoveryFallback;
}

/** Whether an OpenApp request or its deferred Onyx updates are pending. */
function useIsAppLoadPending(): boolean {
    return useAppLoadPendingState().isAppLoadPending;
}

/**
 * Whether the initial app skeleton should be visible, ignoring whether the load can still resolve.
 * Use `useAppLoadSkeletonVisibility` unless the caller shows a skeleton while offline.
 */
function useAppLoadSkeletonState(): boolean {
    const {isAppLoadPending, isLoadingApp} = useAppLoadPendingState();
    const [hasLoadedApp = false] = useOnyx(ONYXKEYS.HAS_LOADED_APP);

    return computeAppLoadSkeletonState({isAppLoadPending, isLoadingApp, hasLoadedApp});
}

/**
 * Whether the initial app skeleton should be visible: the app load gate is open and that load can still resolve.
 */
function useAppLoadSkeletonVisibility(): boolean {
    const {isAppLoadPending, isOnlineAppLoadPending, isLoadingApp} = useAppLoadPendingState();
    const [hasLoadedApp = false] = useOnyx(ONYXKEYS.HAS_LOADED_APP);
    const {isOffline} = useNetwork();

    const shouldShowSkeleton = computeAppLoadSkeletonState({isAppLoadPending, isLoadingApp, hasLoadedApp});

    const canAppLoadResolve = !isOffline || isOnlineAppLoadPending;

    return shouldShowSkeleton && canAppLoadResolve;
}

/**
 * Whether an OpenReport request or its deferred Onyx updates are pending for this report.
 *
 * `undefined` returns false, so callers can pass an optional reportID without a fallback value.
 *
 * Do not use this hook in list rows. Each call creates three Onyx subscriptions.
 * Use it in report-level components or guards.
 */
function useIsReportLoadPending(reportID: string | undefined): boolean {
    const hasPendingRequest = useIsPendingInternal('reportLoad', reportID);
    const [isLoadingInitialReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${getNonEmptyStringOnyxID(reportID)}`, {
        selector: isLoadingInitialReportActionsSelector,
    });

    // Track the loading flag only after this session sees a matching OpenReport request, so stale flags are ignored.
    // Keep tracking until the deferred updates clear the flag.
    useEffect(() => {
        if (!reportID) {
            return;
        }

        if (hasPendingRequest) {
            reportIDsWithPendingOpenReportFlush.add(reportID);
        } else if (isLoadingInitialReportActions !== true) {
            reportIDsWithPendingOpenReportFlush.delete(reportID);
        }
    }, [hasPendingRequest, isLoadingInitialReportActions, reportID]);

    return hasPendingRequest || (!!reportID && reportIDsWithPendingOpenReportFlush.has(reportID) && isLoadingInitialReportActions === true);
}

/** Whether a request relevant to the top-of-screen loading bar is queued or being sent. ReadNewestAction counts only while it is being sent. */
function useIsLoadingBarPending(): boolean {
    return useIsPendingInternal('loadingBar');
}

/**
 * Whether the LoadingBar should be visible: any loading-bar command is being processed and the app is online.
 */
function useLoadingBarVisibility(): boolean {
    const hasPendingLoadingBarRequest = useIsPendingInternal('loadingBar');
    const {isOffline} = useNetwork();

    // Don't show loading bar if currently offline
    return !isOffline && hasPendingLoadingBarRequest;
}

export {useIsAppLoadPending, useAppLoadSkeletonState, useAppLoadSkeletonVisibility, useIsReportLoadPending, useIsLoadingBarPending, useLoadingBarVisibility};
