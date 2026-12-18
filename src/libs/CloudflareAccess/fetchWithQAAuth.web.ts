/**
 * `fetch` against the Cloudflare Access-protected QA origin: attaches the bearer token and recovers from an
 * expired one.
 */
import {refreshCloudflareSession} from '@userActions/CloudflareSession';
import {readCloudflareSession} from '@userActions/CloudflareSessionStorage';

import CONST from '@src/CONST';

import type GetQAAccessToken from './GetQAAccessToken';

import {isQAServerRequest} from './Config';

/** Thrown when the session can't be recovered. The caller has to start a fresh authorize round trip */
const CF_REAUTH_REQUIRED = 'Cloudflare re-authentication required';

/** Narrow on purpose: keeps the header merge below a plain object spread */
type QAAuthRequestOptions = {
    method?: string;
    headers?: Record<string, string>;
    body?: FormData | string;
};

/** The Cloudflare Access token a request to this URL carries as its bearer, or null when it carries none */
const getQAAccessToken: GetQAAccessToken = (url) => (isQAServerRequest(url) ? (readCloudflareSession()?.accessToken ?? null) : null);

/**
 * Attaches the bearer only for an exact match on one of the configured QA origins. On a 401 it refreshes once and
 * retries once, and a second 401 rejects with CF_REAUTH_REQUIRED. Transient refresh failures reject as-is.
 */
async function fetchWithQAAuth(url: string, options: QAAuthRequestOptions = {}, isRetry = false): Promise<Response> {
    const accessToken = getQAAccessToken(url);

    const response = await fetch(url, {
        method: options.method,
        body: options.body,
        headers: accessToken ? {...options.headers, Authorization: `Bearer ${accessToken}`} : options.headers,
        // Same as HttpUtils: no cookies on API requests, the token travels in the header
        credentials: 'omit',
    });

    if (response.status !== CONST.HTTP_STATUS.UNAUTHORIZED || !accessToken) {
        return response;
    }

    if (isRetry) {
        throw new Error(CF_REAUTH_REQUIRED);
    }

    const refreshResult = await refreshCloudflareSession(accessToken);
    if (refreshResult === 'reauth-required') {
        throw new Error(CF_REAUTH_REQUIRED);
    }

    return fetchWithQAAuth(url, options, true);
}

export default fetchWithQAAuth;
export {CF_REAUTH_REQUIRED, getQAAccessToken};
