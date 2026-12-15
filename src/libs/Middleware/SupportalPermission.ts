import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import Log from '@libs/Log';
import isUnauthorizedSupportalResponse from '@libs/Network/isUnauthorizedSupportalResponse';

import {clearOnyxAndResetApp, showSupportalPermissionDenied} from '@userActions/App';

import ONYXKEYS from '@src/ONYXKEYS';
import type Request from '@src/types/onyx/Request';
import type {PaginatedRequest} from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';

import type {OnyxKey} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type Middleware from './types';

const REFRESH_EXCLUDED_COMMANDS = new Set<string>([
    WRITE_COMMANDS.OPEN_APP,
    WRITE_COMMANDS.RECONNECT_APP,
    SIDE_EFFECT_REQUEST_COMMANDS.LOAD_PERSONAL_DETAILS,
    READ_COMMANDS.SEARCH_FOR_TODOS,
    READ_COMMANDS.SIGN_IN_WITH_SUPPORT_AUTH_TOKEN,
]);

let currentAuthToken: string | null | undefined;
let currentAuthTokenType: string | null | undefined;
let hasTriggeredRefreshForSession = false;
let isRefreshInProgress = false;

// Middleware runs outside React, so use connectWithoutView to reset the refresh guard when the session changes.
Onyx.connectWithoutView({
    key: ONYXKEYS.SESSION,
    callback: (session) => {
        const nextAuthToken = session?.authToken ?? null;
        const nextAuthTokenType = session?.authTokenType ?? null;
        if (nextAuthToken !== currentAuthToken || nextAuthTokenType !== currentAuthTokenType) {
            currentAuthToken = nextAuthToken;
            currentAuthTokenType = nextAuthTokenType;
            hasTriggeredRefreshForSession = false;
            isRefreshInProgress = false;
        }
    },
});

async function refreshAppAfterSupportalDenial(command: string, shouldRollbackOngoingRequest: boolean) {
    const refreshToken = currentAuthToken;
    const refreshTokenType = currentAuthTokenType;
    try {
        await clearOnyxAndResetApp(false, shouldRollbackOngoingRequest);
    } catch (error) {
        Log.warn('Failed to refresh app after supportal permission denial', {command, error});
    } finally {
        if (currentAuthToken === refreshToken && currentAuthTokenType === refreshTokenType) {
            isRefreshInProgress = false;
        }
    }
}

/**
 * Middleware that detects when a support token attempts an unauthorized command,
 * triggers a global modal while preventing retries, and runs one full refresh per session.
 */
const SupportalPermission: Middleware = async <TKey extends OnyxKey>(
    responsePromise: Promise<Response<TKey> | void>,
    request: Request<TKey> | PaginatedRequest<TKey>,
    isFromSequentialQueue: boolean,
) => {
    const response = await responsePromise;
    if (isUnauthorizedSupportalResponse(response)) {
        if (request?.data) {
            request.data.shouldRetry = false;
        }

        const command = request?.command ?? 'unknown';
        const shouldTriggerRefresh = !hasTriggeredRefreshForSession && !REFRESH_EXCLUDED_COMMANDS.has(command);

        if (shouldTriggerRefresh) {
            hasTriggeredRefreshForSession = true;
            isRefreshInProgress = true;
            Log.info('Supportal insufficient permissions; suppressing retry and refreshing app', false, {command});
        } else {
            Log.info('Supportal insufficient permissions; suppressing retry', false, {command});
        }

        showSupportalPermissionDenied({
            command,
            ...(shouldTriggerRefresh || isRefreshInProgress ? {isRefreshing: true} : {}),
        });

        if (shouldTriggerRefresh) {
            // Skip rolling back the rejected write so clearOnyxAndResetApp does not replay the 411 request after OpenApp.
            refreshAppAfterSupportalDenial(command, !isFromSequentialQueue);
        }
    }

    return response;
};

export default SupportalPermission;
