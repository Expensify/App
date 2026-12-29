import alert from '@components/Alert';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {RequestType} from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';

import type {fetch as nitroFetch} from 'react-native-nitro-fetch';
import type {OnyxKey} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import Onyx from 'react-native-onyx';

import {createUnsolvedChallengeError, getRequestCredentials, requestCloudflareChallengeResolution} from './actions/CloudflareChallenge';
import {setTimeSkew} from './actions/Network';
import {alertUser} from './actions/UpdateRequired';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from './API/types';
import {getCommandURL} from './ApiUtils';
import HttpsError from './Errors/HttpsError';
import {setLoadTestParameters} from './Network/LoadTestState';
import moveJWTAuthTokenToHeader from './Network/moveJWTAuthTokenToHeader';
import {hasOwnKey} from './ObjectUtils';
import preparePrefetchRequest from './Prefetch/preparePrefetchRequest';
import registerPrefetchOnAppStart from './Prefetch/registerPrefetchOnAppStart';
import prepareRequestPayload from './prepareRequestPayload';
import {cancelSpan, endSpan, endSpanWithAttributes} from './telemetry/activeSpans';
import markAppStartupNetworkRequestEnd from './telemetry/markAppStartupNetworkRequestEnd';
import getRequestPhaseSpanNames, {getNextRequestPhaseAttempt} from './telemetry/measuredRequestPhaseCommands';
import startRequestPhaseSpan, {getRequestPhaseSpanId} from './telemetry/startRequestPhaseSpan';

let shouldFailAllRequests = false;
let shouldForceOffline = false;

const ABORT_COMMANDS = {
    All: 'All',
    [READ_COMMANDS.SEARCH_FOR_REPORTS]: READ_COMMANDS.SEARCH_FOR_REPORTS,
    [READ_COMMANDS.SEARCH_FOR_USERS]: READ_COMMANDS.SEARCH_FOR_USERS,
    [SIDE_EFFECT_REQUEST_COMMANDS.OPEN_SEARCH_TAG_FILTERS_PAGE]: SIDE_EFFECT_REQUEST_COMMANDS.OPEN_SEARCH_TAG_FILTERS_PAGE,
    [SIDE_EFFECT_REQUEST_COMMANDS.OPEN_SEARCH_USER_FILTERS_PAGE]: SIDE_EFFECT_REQUEST_COMMANDS.OPEN_SEARCH_USER_FILTERS_PAGE,
} as const;

type AbortCommand = keyof typeof ABORT_COMMANDS;

// We have used `connectWithoutView` here because HttpUtils is not connected to any UI component
Onyx.connectWithoutView({
    key: ONYXKEYS.NETWORK,
    callback: (network) => {
        if (!network) {
            return;
        }
        shouldFailAllRequests = !!network.shouldFailAllRequests;
        shouldForceOffline = !!network.shouldForceOffline;
    },
});

// We use the AbortController API to terminate pending request in `cancelPendingRequests`
const abortControllerMap = new Map<AbortCommand, AbortController>();
abortControllerMap.set(ABORT_COMMANDS.All, new AbortController());
abortControllerMap.set(ABORT_COMMANDS.SearchForReports, new AbortController());
abortControllerMap.set(ABORT_COMMANDS.SearchForUsers, new AbortController());
abortControllerMap.set(ABORT_COMMANDS.OpenSearchTagFiltersPage, new AbortController());
abortControllerMap.set(ABORT_COMMANDS.OpenSearchUserFiltersPage, new AbortController());

/**
 * The API commands that require the skew calculation
 */
const addSkewList = new Set<string>([WRITE_COMMANDS.OPEN_REPORT, SIDE_EFFECT_REQUEST_COMMANDS.RECONNECT_APP, WRITE_COMMANDS.OPEN_APP]);

/**
 * Per-command server response messages we recognize as the PHP-wrapped "AlreadyCreated" error.
 * Add new variants here as we discover them for other non-idempotent commands.
 *
 * DUPLICATE_RECORD is also listed here because the API layer can re-wrap Auth's 400 as a 666. Without it,
 * that form matches neither guard and a record that already exists on the server gets rolled back.
 */
const ALREADY_CREATED_MESSAGES = new Set<string>([CONST.ERROR_TITLE.ALREADY_CREATED_TRANSACTION, CONST.ERROR_TITLE.ALREADY_PAID, CONST.ERROR_TITLE.DUPLICATE_RECORD]);

/**
 * Regex to get API command from the command
 */
const APICommandRegex = /\/api\/([^&?]+)\??.*/;

type AttemptOptions = {
    method: RequestType;
    body: FormData | null;
    abortSignal: AbortSignal | undefined;
    command: string | undefined;

    /** Resolved by processHTTPRequest, and left out when it skips the prefetch */
    prefetchKey?: string;
    prefetchHeaders?: Record<string, string>;

    /** The JWT Authorization header, sent alongside the prefetch headers */
    authorizationHeaders?: Record<string, string>;

    /** Credentials mode for fetch, switched to 'include' on BeginSignIn after clearing a Cloudflare challenge */
    credentials: NonNullable<Parameters<typeof nitroFetch>[1]>['credentials'];
};

type AttemptResult<TKey extends OnyxKey> =
    | {
          response: Response<TKey>;

          /** Whether nitro-fetch served this attempt from a prefetch instead of sending it */
          isPrefetchedResponse: boolean;
          isCloudflareChallenged?: false;
          isPrefetchUnauthorized?: false;
      }
    | {
          isCloudflareChallenged: true;
          status: number;
      }
    | {
          /** A prefetched response with an HTTP 407, which has no body to read a jsonCode from */
          isPrefetchUnauthorized: true;
          isCloudflareChallenged?: false;
      };

/**
 * Send an HTTP request, and attempt to resolve the json response.
 * If there is a network error, we'll set the application offline.
 */
function processHTTPRequest<TKey extends OnyxKey>(
    url: string,
    method: RequestType = 'get',
    body: FormData | null = null,
    abortSignal: AbortSignal | undefined = undefined,
    shouldSkipPrefetch = false,
    authorizationHeaders: Record<string, string> | undefined = undefined,
    shouldSkipChallengeRetry = false,
): Promise<Response<TKey>> {
    const command = url.match(APICommandRegex)?.[1];
    const {prefetchKey, prefetchHeaders} = shouldSkipPrefetch ? {prefetchKey: undefined, prefetchHeaders: undefined} : preparePrefetchRequest(command);
    const credentials = getRequestCredentials(command);

    return attemptRequest<TKey>(url, {method, body, abortSignal, command, prefetchKey, prefetchHeaders, authorizationHeaders, credentials})
        .then((result) => {
            // Checked here because retrying needs the request url and body.
            // A retried request that is challenged again fails so the user is not asked twice.
            if (result.isCloudflareChallenged) {
                if (shouldSkipChallengeRetry) {
                    throw createUnsolvedChallengeError(result.status);
                }
                return requestCloudflareChallengeResolution().then(() => processHTTPRequest<TKey>(url, method, body, abortSignal, true, authorizationHeaders, true));
            }

            // A prefetch can be sent with a token that has expired or changed format since it was saved. Retry without the prefetchKey,
            // because nitro-fetch can serve the same cached failure again. A 407 on the retry is left to reauthentication.
            if (result.isPrefetchUnauthorized || (result.isPrefetchedResponse && result.response.jsonCode === CONST.JSON_CODE.NOT_AUTHENTICATED)) {
                return processHTTPRequest<TKey>(url, method, body, abortSignal, true, authorizationHeaders, shouldSkipChallengeRetry);
            }

            const {response, isPrefetchedResponse} = result;

            // Checked here rather than in processJSONResponse because retrying needs the request's url and body
            if (response.jsonCode === CONST.JSON_CODE.UPDATE_REQUIRED) {
                // A prefetched response can come from a body saved by the previous build, so it carries that build's appversion.
                // https://github.com/Expensify/App/pull/103842 leaves appversion out of saved bodies, but bodies saved by older builds still have it.
                // Retry without the prefetchKey, because nitro-fetch can serve the same cached response again for a few seconds.
                if (isPrefetchedResponse) {
                    return processHTTPRequest<TKey>(url, method, body, abortSignal, true, authorizationHeaders, shouldSkipChallengeRetry);
                }

                // Trigger a modal and disable the app as the user needs to upgrade to the latest minimum version to continue
                alertUser();
            }
            return processJSONResponse(response);
        })
        .finally(() => markAppStartupNetworkRequestEnd(command));
}

/**
 * Send the request once, check its HTTP status and parse the body. The JSON codes are handled separately in processJSONResponse.
 */
function attemptRequest<TKey extends OnyxKey>(
    url: string,
    {method, body, abortSignal, command, prefetchKey, prefetchHeaders, authorizationHeaders, credentials}: AttemptOptions,
): Promise<AttemptResult<TKey>> {
    const startTime = new Date().valueOf();

    let isPrefetchedResponse = false;
    // Requests with neither header source keep sending no headers object, as before.
    const headers = authorizationHeaders || prefetchHeaders ? {...authorizationHeaders, ...prefetchHeaders} : undefined;

    const fetchParams: NonNullable<Parameters<typeof nitroFetch>[1]> = {
        // We hook requests to the same Controller signal, so we can cancel them all at once
        signal: abortSignal,
        method,
        body,
        headers,
        // Requests use 'omit' so the expensifyWeb cookie is never sent, because the API requires a CSRF token
        // when it is (https://stackoverflowteams.com/c/expensify/questions/93). BeginSignIn switches to 'include'
        // after a Cloudflare challenge passes so the cf_clearance cookie is sent on cross-origin requests.
        credentials,
    };

    registerPrefetchOnAppStart({prefetchKey, fetchParams, command, url});

    // Mirrors the "Waiting" / "Content Download" split Chrome shows for this request.
    const phaseSpanNames = getRequestPhaseSpanNames(command);
    const attempt = phaseSpanNames ? getNextRequestPhaseAttempt(phaseSpanNames.WAIT) : 0;
    const waitSpanId = phaseSpanNames ? getRequestPhaseSpanId(phaseSpanNames.WAIT, attempt) : '';
    const downloadSpanId = phaseSpanNames ? getRequestPhaseSpanId(phaseSpanNames.DOWNLOAD, attempt) : '';
    if (phaseSpanNames && command) {
        startRequestPhaseSpan(phaseSpanNames.WAIT, attempt, command);
    }

    return fetch(url, fetchParams)
        .then((response) => {
            if (phaseSpanNames && command) {
                endSpan(waitSpanId);
                startRequestPhaseSpan(phaseSpanNames.DOWNLOAD, attempt, command, {
                    [CONST.TELEMETRY.ATTRIBUTE_CONTENT_LENGTH]: response.headers?.get('content-length') ?? undefined,
                });
            }
            if (response.headers) {
                setLoadTestParameters(response.headers.get('X-Load-Test'));
                isPrefetchedResponse = response.headers.get('nitroPrefetched') === 'true';
            }

            // We are calculating the skew to minimize the delay when posting the messages

            if (command && addSkewList.has(command) && response.headers) {
                const dateHeaderValue = response.headers.get('Date');
                const serverTime = dateHeaderValue ? new Date(dateHeaderValue).valueOf() : new Date().valueOf();
                const endTime = new Date().valueOf();
                const latency = (endTime - startTime) / 2;
                const skew = serverTime - startTime + latency;
                setTimeSkew(dateHeaderValue ? skew : 0);
            }
            return response;
        })
        .then<AttemptResult<TKey>>((response) => {
            // Test mode where all requests will succeed in the server, but fail to return a response
            if (shouldFailAllRequests || shouldForceOffline) {
                throw new HttpsError({
                    message: CONST.ERROR.FAILED_TO_FETCH,
                });
            }

            // Cloudflare answers challenged BeginSignIn requests with 403 and this header, so detect it before
            // the !response.ok check turns the response into a generic HTTP error.
            if (command === READ_COMMANDS.BEGIN_SIGNIN && response.headers?.get(CONST.CLOUDFLARE_CHALLENGE.MITIGATED_HEADER) === CONST.CLOUDFLARE_CHALLENGE.MITIGATED.CHALLENGE) {
                endSpan(downloadSpanId);
                return {isCloudflareChallenged: true, status: response.status};
            }

            if (isPrefetchedResponse && response.status === CONST.HTTP_STATUS.PROXY_AUTHENTICATION_REQUIRED) {
                endSpan(downloadSpanId);
                return {isPrefetchUnauthorized: true};
            }

            if (!response.ok) {
                // Expensify site is down or there was an internal server error, or something temporary like a Bad Gateway, or unknown error occurred
                const serviceInterruptedStatuses: Array<ValueOf<typeof CONST.HTTP_STATUS>> = [
                    CONST.HTTP_STATUS.INTERNAL_SERVER_ERROR,
                    CONST.HTTP_STATUS.BAD_GATEWAY,
                    CONST.HTTP_STATUS.GATEWAY_TIMEOUT,
                    CONST.HTTP_STATUS.UNKNOWN_ERROR,
                ];
                const responseStatus = response.status;
                if (serviceInterruptedStatuses.some((status) => status === responseStatus)) {
                    throw new HttpsError({
                        message: CONST.ERROR.EXPENSIFY_SERVICE_INTERRUPTED,
                        status: response.status.toString(),
                        title: 'Issue connecting to Expensify site',
                    });
                }
                if (response.status === CONST.HTTP_STATUS.TOO_MANY_REQUESTS) {
                    throw new HttpsError({
                        message: CONST.ERROR.THROTTLED,
                        status: response.status.toString(),
                        title: 'API request throttled',
                    });
                }

                throw new HttpsError({
                    message: response.statusText,
                    status: response.status.toString(),
                });
            }

            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the server's JSON body has no runtime schema; every API caller reads it as a Response
            const parsedResponse = response.json() as Promise<Response<TKey>>;
            if (!phaseSpanNames) {
                return parsedResponse.then((parsedBody) => ({response: parsedBody, isPrefetchedResponse}));
            }
            // The server's requestID only exists once the body is parsed, which is exactly when this phase ends. It ties every phase of one attempt together in Sentry.
            return parsedResponse.then(
                (parsedBody) => {
                    endSpanWithAttributes(downloadSpanId, {[CONST.TELEMETRY.ATTRIBUTE_REQUEST_ID]: parsedBody?.requestID});
                    return {response: parsedBody, isPrefetchedResponse};
                },
                (error: unknown) => {
                    endSpan(downloadSpanId);
                    throw error;
                },
            );
        })
        .catch((error: unknown) => {
            // A rejected fetch skips the success path above, leaving these spans open to record everything until something else tears them down.
            cancelSpan(waitSpanId);
            cancelSpan(downloadSpanId);
            throw error;
        });
}

/**
 * Turn the JSON codes that mean the request failed into errors, and alert when a command does too many Auth writes.
 * UPDATE_REQUIRED is handled in processHTTPRequest, which may retry the request.
 */
function processJSONResponse<TKey extends OnyxKey>(response: Response<TKey>): Response<TKey> {
    // Some retried requests will result in a "Unique Constraints Violation" error from the server, which just means the record already exists
    if (response.jsonCode === CONST.JSON_CODE.BAD_REQUEST && response.message === CONST.ERROR_TITLE.DUPLICATE_RECORD) {
        throw new HttpsError({
            message: CONST.ERROR.DUPLICATE_RECORD,
            status: CONST.JSON_CODE.BAD_REQUEST.toString(),
            title: CONST.ERROR_TITLE.DUPLICATE_RECORD,
            requestID: response.requestID,
        });
    }

    // Per-command messages indicating the resource already exists on the server (e.g. retry after a successful first attempt).
    if (response.jsonCode === CONST.JSON_CODE.EXP_ERROR && response.message && ALREADY_CREATED_MESSAGES.has(response.message)) {
        throw new HttpsError({
            message: CONST.ERROR.ALREADY_CREATED,
            status: CONST.JSON_CODE.EXP_ERROR.toString(),
            title: response.message,
        });
    }

    // Auth is down or timed out while making a request
    if (response.jsonCode === CONST.JSON_CODE.EXP_ERROR && response.title === CONST.ERROR_TITLE.SOCKET && response.type === CONST.ERROR_TYPE.SOCKET) {
        throw new HttpsError({
            message: CONST.ERROR.EXPENSIFY_SERVICE_INTERRUPTED,
            status: CONST.JSON_CODE.EXP_ERROR.toString(),
            title: CONST.ERROR_TITLE.SOCKET,
            requestID: response.requestID,
        });
    }

    // The server sheds writes during instability with an app-level 503, which asks us to try again shortly
    if (response.jsonCode === CONST.JSON_CODE.SERVICE_UNAVAILABLE) {
        throw new HttpsError({
            message: CONST.ERROR.SERVICE_UNAVAILABLE,
            status: CONST.JSON_CODE.SERVICE_UNAVAILABLE.toString(),
            title: CONST.ERROR_TITLE.SERVICE_UNAVAILABLE,
            requestID: response.requestID,
        });
    }

    if (response.data && (response.data?.authWriteCommands?.length ?? 0)) {
        const {phpCommandName, authWriteCommands} = response.data;
        const message = `The API command ${phpCommandName} is doing too many Auth writes. Count ${authWriteCommands.length}, commands: ${authWriteCommands.join(
            ', ',
        )}. If you modified this command, you MUST refactor it to remove the extra Auth writes. Otherwise, update the allowed write count in Web-Expensify APIWriteCommands.`;
        alert('Too many auth writes', message);
    }
    return response;
}

/** The signal that `cancelPendingRequests` aborts for a request sent now, or undefined when the request can't be cancelled. */
function getAbortSignal(command: string, data: Record<string, unknown> | undefined): AbortSignal | undefined {
    if (!data?.canCancel) {
        return undefined;
    }
    return ((hasOwnKey(ABORT_COMMANDS, command) ? abortControllerMap.get(command) : undefined) ?? abortControllerMap.get(ABORT_COMMANDS.All))?.signal;
}

/**
 * Makes XHR request
 * @param command the name of the API command
 * @param data parameters for the API command
 * @param type HTTP request type (get/post)
 * @param shouldUseSecure should we use the secure server
 */
function xhr<TKey extends OnyxKey>(
    command: string,
    data: Record<string, unknown>,
    type: RequestType = CONST.NETWORK.METHOD.POST,
    shouldUseSecure = false,
    initiatedOffline = false,
): Promise<Response<TKey>> {
    const url = getCommandURL({shouldUseSecure, command});

    // The header carries the authToken parameter itself, which callers can override (e.g. for LogOut or 2FA)
    const {payloadData, authorizationHeaders} = moveJWTAuthTokenToHeader(url, data);
    return prepareRequestPayload(command, payloadData, initiatedOffline).then((formData) => {
        return processHTTPRequest(url, type, formData, getAbortSignal(command, data), false, authorizationHeaders);
    });
}

function cancelPendingRequests(command: AbortCommand = ABORT_COMMANDS.All) {
    const controller = abortControllerMap.get(command);

    controller?.abort();

    // We create a new instance because once `abort()` is called any future requests using the same controller would
    // automatically get rejected: https://dom.spec.whatwg.org/#abortcontroller-api-integration
    abortControllerMap.set(command, new AbortController());
}

export default {
    xhr,
    getAbortSignal,
    cancelPendingRequests,
    processHTTPRequest,
};
