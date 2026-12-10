/**
 * Keeps the Cloudflare session in Onyx on iOS and Android, with an in-memory copy so it can be read synchronously.
 * Native runs a single JS context, so that copy never goes stale, but it is null until Onyx loads the key at startup.
 */
import {isQAAuthConfigured} from '@libs/CloudflareAccess/Config';
import {getErrorMessage} from '@libs/ErrorUtils';
import Log from '@libs/Log';

import ONYXKEYS from '@src/ONYXKEYS';
import type CloudflareSession from '@src/types/onyx/CloudflareSession';

import Onyx from 'react-native-onyx';

import type {ReadCloudflareSession, RemoveCloudflareSession, SaveCloudflareSession} from './types';

/** Onyx reads are async, but callers need the session synchronously, so the latest value is kept here */
let sessionCache: CloudflareSession | null = null;

if (isQAAuthConfigured()) {
    // We have used `connectWithoutView` here because this module-level cache is not connected to any UI component
    Onyx.connectWithoutView({
        key: ONYXKEYS.CLOUDFLARE_SESSION,
        callback: (value) => {
            sessionCache = value ?? null;
        },
    });
}

const readCloudflareSession: ReadCloudflareSession = () => sessionCache;

const saveCloudflareSession: SaveCloudflareSession = (session) => {
    sessionCache = session;
    Onyx.set(ONYXKEYS.CLOUDFLARE_SESSION, session).catch((error: unknown) => {
        Log.alert('[CloudflareSessionStorage] Failed to save the Cloudflare session', {message: getErrorMessage(error)});
    });
};

const removeCloudflareSession: RemoveCloudflareSession = () => {
    sessionCache = null;
    Onyx.set(ONYXKEYS.CLOUDFLARE_SESSION, null).catch((error: unknown) => {
        // A session left in Onyx comes back on the next app start, after the user signed out
        Log.alert('[CloudflareSessionStorage] Failed to remove the Cloudflare session', {message: getErrorMessage(error)});
    });
};

export {readCloudflareSession, removeCloudflareSession, saveCloudflareSession};
