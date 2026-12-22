/**
 * `fetch` against the Cloudflare Access-protected QA origin: attaches the bearer token and recovers from an
 * expired one.
 */
import {refreshCloudflareSession} from '@userActions/CloudflareSession';

import CONST from '@src/CONST';

// Explicit `.web` path: Jest resolves native files first, and the native stub never returns a token
import getQAAccessToken from './getQAAccessToken/index.web';

/** Thrown when the session can't be recovered. The caller has to start a fresh authorize round trip */
const CF_REAUTH_REQUIRED = 'Cloudflare re-authentication required';

/** Narrow on purpose: keeps the header merge below a plain object spread */
type QAAuthRequestOptions = {
    method?: string;
    headers?: Record<string, string>;
    body?: FormData | string;
};

function sendRequest(url: string, options: QAAuthRequestOptions, accessToken: string | null): Promise<Response> {
    return fetch(url, {
        method: options.method,
        body: options.body,
        headers: accessToken ? {...options.headers, Authorization: `Bearer ${accessToken}`} : options.headers,
        // Same as HttpUtils: no cookies on API requests, the token travels in the header
        credentials: 'omit',
    });
}

/**
 * Attaches the bearer only for an exact match on one of the configured QA origins. On a 401 it refreshes once and
 * retries once, and a second 401 rejects with CF_REAUTH_REQUIRED. Transient refresh failures reject as-is.
 */
async function fetchWithQAAuth(url: string, options: QAAuthRequestOptions = {}): Promise<Response> {
    const accessToken = getQAAccessToken(url);
    const response = await sendRequest(url, options, accessToken);
    if (response.status !== CONST.HTTP_STATUS.UNAUTHORIZED || !accessToken) {
        return response;
    }

    const refreshResult = await refreshCloudflareSession(accessToken);
    if (refreshResult.status === 'reauth-required') {
        throw new Error(CF_REAUTH_REQUIRED);
    }

    // The renewed pair isn't saved when storage changed during the renewal, so the retry takes it from the result
    const retryAccessToken = refreshResult.status === 'refreshed' ? refreshResult.session.accessToken : getQAAccessToken(url);
    const retryResponse = await sendRequest(url, options, retryAccessToken);
    if (retryResponse.status === CONST.HTTP_STATUS.UNAUTHORIZED && retryAccessToken) {
        throw new Error(CF_REAUTH_REQUIRED);
    }
    return retryResponse;
}

export default fetchWithQAAuth;
export {CF_REAUTH_REQUIRED};
