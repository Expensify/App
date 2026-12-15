import CONST from '@src/CONST';
import type Request from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';

import type {OnyxKey} from 'react-native-onyx';

import type {Server} from './ApiUtils';
import type Middleware from './Middleware/types';
import type SentAuthState from './Network/types';

import {getCurrentFlushPromise} from './actions/QueuedOnyxUpdates';
import {getCurrentActiveServerState} from './ApiUtils';
import isStartupNetworkRequest from './AppStartupNetworkRequest';
import HttpUtils from './HttpUtils';
import Log from './Log';
import enhanceParameters from './Network/enhanceParameters';
import {getAuthTokenType, hasReadRequiredDataFromStorage} from './Network/NetworkStore';
import {cancelSpan, endSpanWithAttributes} from './telemetry/activeSpans';
import {endOperation, startOperation} from './telemetry/frameDrops/frameDropTimeline';
import getRequestPhaseSpanNames, {getNextRequestPhaseAttempt, getRequestPhaseApplyAttributes} from './telemetry/measuredRequestPhaseCommands';
import startRequestPhaseSpan, {getRequestPhaseSpanId} from './telemetry/startRequestPhaseSpan';
import trackStartupDataRender from './telemetry/trackStartupDataRender';

let middlewares: Middleware[] = [];

/** Reauthentication retries the same request object from inside the still-pending original call, so only its newest attempt may record the phase. */
const latestApplyAttemptByRequest = new WeakMap<WeakKey, number>();

/** The session each request's latest attempt was sent with, so an auth failure can be compared with the session that is current when it arrives. */
const sentAuthStateByRequest = new WeakMap<WeakKey, SentAuthState>();

/** The server each request's latest attempt was sent to, so an answer can be dropped when the app has since switched to a server with another database. */
const sentServerByRequest = new WeakMap<WeakKey, Server>();

function getSentAuthState(request: WeakKey): SentAuthState | undefined {
    return sentAuthStateByRequest.get(request);
}

function getSentServer(request: WeakKey): Server | undefined {
    return sentServerByRequest.get(request);
}

function makeXHR<TKey extends OnyxKey>(request: Request<TKey>): Promise<Response<TKey> | void> {
    return hasReadRequiredDataFromStorage().then((): Promise<Response<TKey> | void> => {
        // Add the session only once storage has it, otherwise the first request of a launch goes without one
        const finalParameters = enhanceParameters(request.command, request?.data ?? {});
        sentAuthStateByRequest.set(request, {
            authToken: typeof finalParameters.authToken === 'string' ? finalParameters.authToken : null,
            authTokenType: getAuthTokenType(),
        });
        sentServerByRequest.set(request, getCurrentActiveServerState().activeServer);
        return HttpUtils.xhr(request.command, finalParameters, request.type, request.shouldUseSecure, request.initiatedOffline);
    });
}

const frameDropIgnoredCommands = new Set<string>(CONST.TELEMETRY.FRAME_DROPS.IGNORED_COMMANDS);

function processWithMiddleware<TKey extends OnyxKey>(request: Request<TKey>, isFromSequentialQueue = false): Promise<Response<TKey> | void> {
    let result = makeXHR(request);

    // Frames dropped while the response is processed and applied are attributed to this command (see frameDropMonitor). A 407 is
    // left out: the Reauthentication middleware waits for a network round trip and retries, and the retry is measured on its own.
    let frameDropOperationID: number | undefined;
    result = result.then((response) => {
        if (response?.jsonCode !== CONST.JSON_CODE.NOT_AUTHENTICATED && !frameDropIgnoredCommands.has(request.command)) {
            frameDropOperationID = startOperation(`${CONST.TELEMETRY.FRAME_DROPS.OPERATION_API_PREFIX}${request.command}`);
        }
        return response;
    });

    // The splash-based startup spans measure nothing for flows that never show a splash (magic code, copilot, supportal), and nothing at all for Search.
    const phaseSpanNames = getRequestPhaseSpanNames(request.command);
    const attempt = phaseSpanNames ? getNextRequestPhaseAttempt(phaseSpanNames.APPLY) : 0;
    const applySpanId = phaseSpanNames ? getRequestPhaseSpanId(phaseSpanNames.APPLY, attempt) : '';
    if (phaseSpanNames) {
        latestApplyAttemptByRequest.set(request, attempt);
        result = result.then((response) => {
            // The Reauthentication middleware below is about to retry this request, and that attempt measures the apply.
            if (response?.jsonCode === CONST.JSON_CODE.NOT_AUTHENTICATED) {
                return response;
            }

            startRequestPhaseSpan(phaseSpanNames.APPLY, attempt, request.command);
            return response;
        });
    }

    for (const middleware of middlewares) {
        result = middleware(result, request, isFromSequentialQueue);
    }

    if (phaseSpanNames) {
        result = result.then(
            (response) => {
                // The reauthentication retry already measured this request, and this attempt only waited for it.
                if (latestApplyAttemptByRequest.get(request) !== attempt) {
                    cancelSpan(applySpanId);
                    return response;
                }

                const endApplyPhase = () => {
                    endSpanWithAttributes(applySpanId, {
                        [CONST.TELEMETRY.ATTRIBUTE_REQUEST_ID]: response?.requestID,
                        ...getRequestPhaseApplyAttributes(request.command, request.data),
                    });
                    // Startup only: the probe ends on frame health, which attributes the busy window to this response only while nothing else runs on the thread.
                    if (!isStartupNetworkRequest(request.command)) {
                        return;
                    }
                    trackStartupDataRender(request.command, attempt);
                };

                // Only WRITE responses are staged by queueOnyxUpdates (see OnyxUpdates.applyHTTPSOnyxUpdates), reaching Onyx once SequentialQueue
                // flushes them after this promise settles. Everything else already applied inline, and the flush promise is shared, so awaiting it
                // here would fold an unrelated write's flush into the phase.
                if (request.data?.apiRequestType !== CONST.API_REQUEST_TYPE.WRITE) {
                    endApplyPhase();
                    return response;
                }

                getCurrentFlushPromise().then(endApplyPhase);
                return response;
            },
            (error: unknown) => {
                // A failed request applies nothing, so ending this span would record a phase that never ran.
                cancelSpan(applySpanId);
                throw error;
            },
        );
    }

    result = result.finally(() => endOperation(frameDropOperationID));

    return result.catch((reason: unknown) => {
        // Real Errors are already normalized/classified by the Logging middleware; pass them through untouched.
        if (reason instanceof Error) {
            throw reason;
        }
        // A non-Error rejection (e.g. a bare `null` bubbling up from an outer data middleware above
        // Logging) would otherwise surface as a stack-less, context-free onunhandledrejection (APP-5J).
        // Wrap it so the next occurrence on any command carries command context and a stack.
        const normalizedError = new Error(`[API] ${request.command} rejected: ${String(reason)}`);
        Log.alert('[API] non-Error rejection surfaced from the request pipeline', {command: request.command, reason: String(reason)});
        throw normalizedError;
    });
}

function addMiddleware(middleware: Middleware) {
    middlewares.push(middleware);
}

function clearMiddlewares() {
    middlewares = [];
}

export {clearMiddlewares, processWithMiddleware, addMiddleware, getSentAuthState, getSentServer};
export type {Middleware};
