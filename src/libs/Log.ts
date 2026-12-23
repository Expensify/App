import type Response from '@src/types/onyx/Response';

import type {OnyxKey} from 'react-native-onyx';
import type {Merge} from 'type-fest';

// Making an exception to this rule here since we don't need an "action" for Log and Log should just be used directly. Creating a Log
// action would likely cause confusion about which one to use. But most other API methods should happen inside an action file.
import HybridAppModule from '@expensify/react-native-hybrid-app';
import {Logger} from 'expensify-common';
import lodashIsPlainObject from 'lodash/isPlainObject';
import AppLogs from 'react-native-app-logs';

import pkg from '../../package.json';
import {getLogTab} from './ActiveClientManager';
import {getCurrentUserEmail} from './CurrentUserStore';
import getPlatform from './getPlatform';
import MainQueueStore from './Network/MainQueueStore';
import {isRecord} from './ObjectUtils';
import requireParameters from './requireParameters';
import forwardLogsToSentry from './telemetry/forwardLogsToSentry';

let timeout: NodeJS.Timeout;

type LogCommandParameters = {
    expensifyCashAppVersion: string;
    logPacket: string;
};

function LogCommand(parameters: LogCommandParameters): Promise<Response<OnyxKey>> {
    const commandName = 'Log';
    requireParameters(['logPacket', 'expensifyCashAppVersion'], parameters, commandName);

    // Note: We are forcing Log to run since it requires no authToken and should only be queued when we are offline.
    // Non-cancellable request: during logout, when requests are cancelled, we don't want to cancel any remaining logs
    return MainQueueStore.enqueue(commandName, {...parameters, forceNetworkRequest: true, canCancel: false});
}

// eslint-disable-next-line hosted/naming-convention
type ServerLoggingCallbackOptions = {api_setCookie: boolean; logPacket: string};
type RequestParams = Merge<
    ServerLoggingCallbackOptions,
    {shouldProcessImmediately: boolean; shouldRetry: boolean; expensifyCashAppVersion: string; parameters?: string; email?: string | null}
>;

/**
 * Network interface for logger.
 * Splits log packets by email to ensure logs are attributed to the correct user,
 * even when multiple users' logs are queued before flushing.
 */
function serverLoggingCallback(logger: Logger, params: ServerLoggingCallbackOptions): Promise<{requestID: string}> {
    const baseParams = {
        shouldProcessImmediately: false,
        shouldRetry: false,
        expensifyCashAppVersion: `expensifyCash[${getPlatform()}]${pkg.version}`,
    };

    // Parse log lines and group by email to handle multi-user scenarios
    // (e.g., user signs out and another signs in before logs flush)
    const parsedLogPacket: unknown = JSON.parse(params.logPacket);
    const logLines: unknown[] = Array.isArray(parsedLogPacket) ? parsedLogPacket : [];
    const logsByEmail = new Map<string | null, Array<Record<string, unknown>>>();
    for (const line of logLines) {
        if (!isRecord(line)) {
            continue;
        }
        const email = typeof line.email === 'string' ? line.email : null;
        const existing = logsByEmail.get(email) ?? [];
        existing.push(line);
        logsByEmail.set(email, existing);
    }

    // Create a request for each email group
    const requests: Array<Promise<Response<OnyxKey>>> = [];
    for (const [email, lines] of logsByEmail) {
        const requestParams: RequestParams = {
            ...params,
            ...baseParams,
            logPacket: JSON.stringify(lines),
            email,
        };

        if (requestParams.parameters) {
            requestParams.parameters = JSON.stringify(requestParams.parameters);
        }

        requests.push(LogCommand(requestParams));
    }

    // Mirror backend log payload into Telemetry logger for better context
    forwardLogsToSentry(params.logPacket);
    clearTimeout(timeout);
    timeout = setTimeout(() => logger.info('Flushing logs older than 10 minutes', true, {}, true), 10 * 60 * 1000);

    // Use allSettled to handle partial failures gracefully.
    // If we used Promise.all, a single failed group would reject and cause the Logger
    // to retry the entire original packet, duplicating already-uploaded groups.
    // With allSettled: if ANY succeed we resolve (preventing duplicates), only rejecting
    // if ALL fail (allowing the Logger to retry). This trades potential log loss on
    // partial failure for guaranteed no duplicates.
    return Promise.allSettled(requests).then((results) => {
        const fulfilled = results.filter((r): r is PromiseFulfilledResult<Response<OnyxKey>> => r.status === 'fulfilled');
        const rejected = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');

        if (fulfilled.length > 0) {
            // At least one group succeeded - resolve to prevent retry/duplicates
            if (rejected.length > 0) {
                // Log warning about lost logs (rare: partial failure + multiple email groups)
                console.error(`[Log] ${rejected.length} of ${results.length} log groups failed to upload and will not be retried`);
            }
            // The Logger skips an empty requestID like a missing one
            const firstRequestID = fulfilled.at(0)?.value.requestID;
            return firstRequestID ? {requestID: firstRequestID} : {requestID: ''};
        }

        // All requests failed - reject so Logger can retry the whole batch
        throw rejected.at(0)?.reason ?? new Error('All log requests failed');
    });
}

type LogParameters = Parameters<Logger['add']>[1];

const isPlainObject = (value: unknown): value is Record<string, unknown> => lodashIsPlainObject(value);

function addTabToParameters(parameters: LogParameters): LogParameters {
    const tab = getLogTab();
    if (!tab) {
        return parameters;
    }
    if (!parameters) {
        return {tab};
    }
    if (isPlainObject(parameters)) {
        return {...parameters, tab};
    }
    return parameters;
}

class ContextualLogger extends Logger {
    add(...[message, parameters, ...rest]: Parameters<Logger['add']>) {
        super.add(message, addTabToParameters(parameters), ...rest);
    }
}

// Note: We are importing Logger from expensify-common because it is used by other platforms. The server and client logging
// callback methods are passed in here so we can decouple the logging library from the logging methods.
const Log = new ContextualLogger({
    serverLoggingCallback,
    clientLoggingCallback: (message, extraData) => {
        console.debug(message, extraData);
    },
    maxLogLinesBeforeFlush: 500,
    isDebug: true,
    getContextEmail: getCurrentUserEmail,
});
timeout = setTimeout(() => Log.info('Flushing logs older than 10 minutes', true, {}, true), 10 * 60 * 1000);

// eslint-disable-next-line no-restricted-properties
const appGroupName = HybridAppModule.isHybridApp() ? 'group.com.expensify' : 'group.com.expensify.new';
AppLogs.configure({appGroupName, interval: -1});
AppLogs.registerHandler({
    filter: '[NotificationService]',
    handler: ({filter, logs}) => {
        for (const log of logs) {
            // Both native and JS logs are captured by the filter so we replace the filter before logging to avoid an infinite loop
            const message = `[PushNotification] ${log.message.replace(filter, 'NotificationService -')}`;

            if (log.level === 'error') {
                Log.hmmm(message);
            } else {
                Log.info(message);
            }
        }
    },
});

export default Log;
