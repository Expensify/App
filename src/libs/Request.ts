import CONST from '@src/CONST';
import type Request from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';

import type {OnyxKey} from 'react-native-onyx';

import type Middleware from './Middleware/types';
import type SentRequestState from './Network/types';

import {getCurrentFlushPromise} from './actions/QueuedOnyxUpdates';
import {getCurrentActiveServerState} from './ApiUtils';
import isStartupNetworkRequest from './AppStartupNetworkRequest';
import HttpUtils from './HttpUtils';
import Log from './Log';
import canRenewExpiredSession from './Network/canRenewExpiredSession';
import enhanceParameters from './Network/enhanceParameters';
import {getAuthTokenType, hasReadRequiredDataFromStorage} from './Network/NetworkStore';
import PrefetchQueries from './Prefetch/PrefetchQueries';
import {cancelSpan, endSpanWithAttributes} from './telemetry/activeSpans';
import {endOperation, startOperation} from './telemetry/frameDrops/frameDropTimeline';
import getRequestPhaseSpanNames, {getNextRequestPhaseAttempt, getRequestPhaseApplyAttributes} from './telemetry/measuredRequestPhaseCommands';
import startRequestPhaseSpan, {getRequestPhaseSpanId} from './telemetry/startRequestPhaseSpan';
import trackStartupDataRender from './telemetry/trackStartupDataRender';

let middlewares: Middleware[] = [];

type ResponseMeasurement = {
    applyAttempt: number;

    frameDropOperationID?: number;
};

/** Kept per request, because after a 407 the original call ends the measurement that the request sent again started. */
const responseMeasurementByRequest = new WeakMap<WeakKey, ResponseMeasurement>();

/** The session and server each request's latest attempt was sent with, so an answer can be compared with the session and server that are current when it arrives. */
const sentRequestStateByRequest = new WeakMap<WeakKey, SentRequestState>();

function getSentRequestState(request: WeakKey): SentRequestState | undefined {
    return sentRequestStateByRequest.get(request);
}

/**
 * Some API requests should not be retried when there is an auth failure, like creating and deleting logins. They handle the original response instead.
 * SignInWithShortLivedAuthToken and the other sign-in requests set skipReauthentication, because there are no credentials to reauthenticate with yet.
 */
function shouldReauthenticate<TKey extends OnyxKey>(request: Request<TKey>): boolean {
    return (!!request.data?.shouldRetry || !!request.data?.apiRequestType) && !request.data?.skipReauthentication;
}

function makeXHR<TKey extends OnyxKey>(request: Request<TKey>): Promise<Response<TKey> | void> {
    return hasReadRequiredDataFromStorage().then((): Promise<Response<TKey> | void> => {
        // Add the session only once storage has it, otherwise the first request of a launch goes without one
        const finalParameters = enhanceParameters(request.command, request?.data ?? {});
        sentRequestStateByRequest.set(request, {
            authToken: typeof finalParameters.authToken === 'string' ? finalParameters.authToken : null,
            authTokenType: getAuthTokenType(),
            server: getCurrentActiveServerState().activeServer,
        });

        // The server would answer with a 407, so reauthenticate without waiting for it. Prefetched commands get a new authToken natively, so their answer may already be here.
        if (canRenewExpiredSession() && shouldReauthenticate(request) && !request.data?.authToken && !PrefetchQueries.has(request.command)) {
            return Promise.resolve({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED});
        }
        return HttpUtils.xhr(request.command, finalParameters, request.type, request.shouldUseSecure, request.initiatedOffline);
    });
}

const frameDropIgnoredCommands = new Set<string>(CONST.TELEMETRY.FRAME_DROPS.IGNORED_COMMANDS);

async function sendAndMeasure<TKey extends OnyxKey>(request: Request<TKey>): Promise<Response<TKey> | void> {
    // The splash-based startup spans measure nothing for flows that never show a splash (magic code, copilot, supportal), and nothing at all for Search.
    const phaseSpanNames = getRequestPhaseSpanNames(request.command);
    const applyAttempt = phaseSpanNames ? getNextRequestPhaseAttempt(phaseSpanNames.APPLY) : 0;
    responseMeasurementByRequest.set(request, {applyAttempt});

    const response = await makeXHR(request);

    // A 407 is not measured, because the wait for reauthentication would count as applying the response.
    if (response?.jsonCode === CONST.JSON_CODE.NOT_AUTHENTICATED) {
        return response;
    }

    // Frames dropped while the response is processed and applied are attributed to this command (see frameDropMonitor).
    if (!frameDropIgnoredCommands.has(request.command)) {
        const frameDropOperationID = startOperation(`${CONST.TELEMETRY.FRAME_DROPS.OPERATION_API_PREFIX}${request.command}`);
        responseMeasurementByRequest.set(request, {applyAttempt, frameDropOperationID});
    }
    if (phaseSpanNames) {
        startRequestPhaseSpan(phaseSpanNames.APPLY, applyAttempt, request.command);
    }
    return response;
}

function runMiddlewares<TKey extends OnyxKey>(
    response: Promise<Response<TKey> | void>,
    request: Request<TKey>,
    isFromSequentialQueue: boolean,
    middlewaresToRun: Middleware[],
): Promise<Response<TKey> | void> {
    let result = response;
    for (const middleware of middlewaresToRun) {
        result = middleware(result, request, isFromSequentialQueue);
    }
    return result;
}

/**
 * Sends a request again from inside a middleware. The middlewares after `currentMiddleware` don't run here, because the
 * original call is still pending and runs them on the returned answer.
 */
function resendFromMiddleware<TKey extends OnyxKey>(request: Request<TKey>, isFromSequentialQueue: boolean, currentMiddleware: Middleware): Promise<Response<TKey> | void> {
    const middlewaresToRun = middlewares.slice(0, middlewares.indexOf(currentMiddleware) + 1);
    return runMiddlewares(sendAndMeasure(request), request, isFromSequentialQueue, middlewaresToRun);
}

function processWithMiddleware<TKey extends OnyxKey>(request: Request<TKey>, isFromSequentialQueue = false): Promise<Response<TKey> | void> {
    let result = runMiddlewares(sendAndMeasure(request), request, isFromSequentialQueue, middlewares);

    const phaseSpanNames = getRequestPhaseSpanNames(request.command);
    if (phaseSpanNames) {
        // Read once the request settles, because sending it again starts a new attempt.
        const getApplyAttempt = () => responseMeasurementByRequest.get(request)?.applyAttempt ?? 0;
        result = result.then(
            (response) => {
                const applyAttempt = getApplyAttempt();
                const endApplyPhase = () => {
                    endSpanWithAttributes(getRequestPhaseSpanId(phaseSpanNames.APPLY, applyAttempt), {
                        [CONST.TELEMETRY.ATTRIBUTE_REQUEST_ID]: response?.requestID,
                        ...getRequestPhaseApplyAttributes(request.command, request.data),
                    });
                    // Startup only: the probe ends on frame health, which attributes the busy window to this response only while nothing else runs on the thread.
                    if (!isStartupNetworkRequest(request.command)) {
                        return;
                    }
                    trackStartupDataRender(request.command, applyAttempt);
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
                cancelSpan(getRequestPhaseSpanId(phaseSpanNames.APPLY, getApplyAttempt()));
                throw error;
            },
        );
    }

    result = result.finally(() => endOperation(responseMeasurementByRequest.get(request)?.frameDropOperationID));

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

export {clearMiddlewares, processWithMiddleware, resendFromMiddleware, addMiddleware, getSentRequestState, shouldReauthenticate};
export type {Middleware};
