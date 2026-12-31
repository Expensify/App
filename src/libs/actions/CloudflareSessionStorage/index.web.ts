/**
 * Keeps the Cloudflare session in localStorage on web. Every decision reads it fresh, because a tab's own
 * copy goes stale: background tabs get other tabs' updates late, and a page restored by Back never gets them.
 */
import getLocalStorage from '@libs/CloudflareAccess/getLocalStorage';
import {getErrorMessage} from '@libs/ErrorUtils';
import Log from '@libs/Log';
import {isRecord} from '@libs/ObjectUtils';

import CONST from '@src/CONST';
import type CloudflareSession from '@src/types/onyx/CloudflareSession';

import type {ReadCloudflareSession, RemoveCloudflareSession, SaveCloudflareSession} from './types';

const STORAGE_KEY = CONST.LOCAL_STORAGE_KEYS.QA_AUTH_SESSION;

/** The refresh token this tab knows is spent. A stored session carrying it counts as none here */
let spentRefreshToken: string | undefined;

function markRefreshTokenSpent(token: string): void {
    spentRefreshToken = token;
}

function clearSpentRefreshToken(): void {
    spentRefreshToken = undefined;
}

// A page restored by Back keeps the mark, so without this it would send no session and never start the sign-in
window.addEventListener('pageshow', (event) => {
    if (!event.persisted) {
        return;
    }
    clearSpentRefreshToken();
});

function isCloudflareSession(value: unknown): value is CloudflareSession {
    return isRecord(value) && typeof value.accessToken === 'string' && typeof value.refreshToken === 'string' && typeof value.expiresAt === 'number';
}

const readCloudflareSession: ReadCloudflareSession = () => {
    let parsed: unknown;
    try {
        const raw = getLocalStorage()?.getItem(STORAGE_KEY);
        if (!raw) {
            return null;
        }
        parsed = JSON.parse(raw);
    } catch {
        return null;
    }

    if (!isCloudflareSession(parsed)) {
        return null;
    }

    if (parsed.refreshToken === spentRefreshToken) {
        return null;
    }

    // Only the known fields, so nothing else stored under this key travels as part of the session
    return {accessToken: parsed.accessToken, refreshToken: parsed.refreshToken, expiresAt: parsed.expiresAt};
};

const saveCloudflareSession: SaveCloudflareSession = (session) => {
    try {
        const storage = getLocalStorage();
        if (!storage) {
            throw new Error('Local storage is unavailable');
        }
        storage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch (error) {
        Log.alert('[CloudflareSessionStorage] Failed to save the Cloudflare session', {message: getErrorMessage(error)});
    }
};

const removeCloudflareSession: RemoveCloudflareSession = () => {
    try {
        getLocalStorage()?.removeItem(STORAGE_KEY);
    } catch (error) {
        Log.alert('[CloudflareSessionStorage] Failed to remove the Cloudflare session', {message: getErrorMessage(error)});
    }
};

export {clearSpentRefreshToken, markRefreshTokenSpent, readCloudflareSession, removeCloudflareSession, saveCloudflareSession};
