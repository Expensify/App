/**
 * expensify.com serves New Expensify or Expensify Classic based on the `experience` cookie. Expensify Classic pages keep the cookie in sync
 * with the user's choice, but switching to Classic and signing out happen in New Expensify, whose API requests don't carry cookies,
 * so New Expensify writes the cookie itself for those two flows.
 */
import Log from '@libs/Log';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';

import type {ClearExperienceCookie, ExperienceCookieValue, IsSharedProductHost, ReadCookie, ReadExperienceCookie, WriteExperienceCookie, WriteSharedCookie} from './types';

const WWW_PREFIX = 'www.';

// The server writes the same cookie, so the attributes must match or the browser keeps two copies. It's not HttpOnly so New Expensify can update it.
const COOKIE_ATTRIBUTES = 'Path=/; Secure; SameSite=Lax';

function getHostnameWithoutWWW(url: string): string {
    const {hostname} = new URL(url);
    return hostname.startsWith(WWW_PREFIX) ? hostname.slice(WWW_PREFIX.length) : hostname;
}

/**
 * A cookie that both products read is shared by the Expensify Classic host and its subdomains, so its domain is that host without `www.`, for example `.expensify.com`.
 */
function getSharedCookieDomain(): string {
    return `.${getHostnameWithoutWWW(CONFIG.EXPENSIFY.EXPENSIFY_URL)}`;
}

/**
 * The origin of the host that serves both products, for example `https://expensify.com` in production.
 */
function getSharedProductOrigin(): string | undefined {
    return __SHARED_PRODUCT_HOST__ ? `https://${__SHARED_PRODUCT_HOST__}` : undefined;
}

/**
 * New Expensify on its own hosts (new.expensify.com, dev.new.expensify.com) doesn't use the cookie, so the host has to match exactly.
 * The cookie domain check stops a build with a mismatched EXPENSIFY_URL from writing a cookie for a different environment's domain.
 */
const isSharedProductHost: IsSharedProductHost = () => {
    const hostname = window.location.hostname;
    if (hostname !== __SHARED_PRODUCT_HOST__) {
        return false;
    }

    const cookieDomain = getSharedCookieDomain();

    // The leading dot lets the apex host match its own cookie domain, the same way browsers match a cookie's Domain attribute
    if (!`.${hostname}`.endsWith(cookieDomain)) {
        Log.hmmm('[ExperienceCookie] The shared product host does not match the configured cookie domain', {hostname, cookieDomain});
        return false;
    }
    return true;
};

/**
 * Deletes the host-only experience cookie by expiring it.
 */
function deleteHostOnlyCookie() {
    document.cookie = `${CONST.EXPERIENCE_COOKIE.NAME}=; Max-Age=0; ${COOKIE_ATTRIBUTES}`;
}

const writeSharedCookie: WriteSharedCookie = (name, value, maxAgeSeconds) => {
    document.cookie = `${name}=${value}; Max-Age=${maxAgeSeconds}; Domain=${getSharedCookieDomain()}; ${COOKIE_ATTRIBUTES}`;
};

const writeExperienceCookie: WriteExperienceCookie = (value) => {
    if (!isSharedProductHost()) {
        return false;
    }

    // A host-only cookie with the same name would shadow the shared one for this host, so it's removed first
    deleteHostOnlyCookie();
    writeSharedCookie(CONST.EXPERIENCE_COOKIE.NAME, value, CONST.EXPERIENCE_COOKIE.MAX_AGE_SECONDS);
    Log.info('[ExperienceCookie] Wrote the experience cookie', false, {value});
    return true;
};

const clearExperienceCookie: ClearExperienceCookie = () => {
    if (!isSharedProductHost()) {
        return false;
    }

    // An experience cookie can exist both host-only and on the shared domain, so both are cleared
    deleteHostOnlyCookie();
    writeSharedCookie(CONST.EXPERIENCE_COOKIE.NAME, '', 0);
    Log.info('[ExperienceCookie] Cleared the experience cookie');
    return true;
};

const readCookie: ReadCookie = (name) => {
    const prefix = `${name}=`;
    return document.cookie
        .split(';')
        .map((cookie) => cookie.trim())
        .find((cookie) => cookie.startsWith(prefix))
        ?.slice(prefix.length);
};

function isExperienceCookieValue(value: string | undefined): value is ExperienceCookieValue {
    return Object.values<string | undefined>(CONST.EXPERIENCE_COOKIE.VALUES).includes(value);
}

const readExperienceCookie: ReadExperienceCookie = () => {
    const value = readCookie(CONST.EXPERIENCE_COOKIE.NAME);
    return isExperienceCookieValue(value) ? value : undefined;
};

export {writeExperienceCookie, clearExperienceCookie, readExperienceCookie, readCookie, writeSharedCookie, isSharedProductHost, getSharedProductOrigin};
