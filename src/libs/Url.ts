import CONST from '@src/CONST';

import 'react-native-url-polyfill/auto';
import type {Route} from '@src/ROUTES';

import escapeRegExp from 'lodash/escapeRegExp';

const SECURE_KEY_PARAM = 'secureKey';

function addLeadingForwardSlash(url: string): string {
    if (!url.startsWith('/')) {
        return `/${url}`;
    }
    return url;
}

/**
 * Get path from URL string
 */
function getPathFromURL(url: string): string {
    try {
        const parsedUrl = new URL(url);
        const path = parsedUrl.pathname + parsedUrl.search + parsedUrl.hash;
        return path.substring(1); // Remove the leading '/'
    } catch (error) {
        console.error('Error parsing URL:', error);
        return ''; // Return empty string for invalid URLs
    }
}

/**
 * Determine if two urls have the same origin
 */
function hasSameExpensifyOrigin(url1: string, url2: string): boolean {
    const removeW3 = (host: string) => host.replaceAll(/^www\./gi, '');
    try {
        const parsedUrl1 = new URL(url1);
        const parsedUrl2 = new URL(url2);

        return removeW3(parsedUrl1.host) === removeW3(parsedUrl2.host);
    } catch (error) {
        // Handle invalid URLs or other parsing errors
        console.error('Error parsing URLs:', error);
        return false;
    }
}

/**
 * Whether the URL is on exactly the given origin. A string that isn't an absolute URL, such as an in-app route, is on no origin.
 */
function isURLOnOrigin(url: string, origin: string): boolean {
    try {
        return new URL(url).origin === origin;
    } catch {
        return false;
    }
}

/**
 * Appends or updates a query parameter in a given URL.
 */
function appendParam(url: string, paramName: string, paramValue: string) {
    let urlWithParam: string;
    // If parameter exists, replace it
    if (url.includes(`${paramName}=`)) {
        const regex = new RegExp(`${paramName}=([^&]*)`);
        urlWithParam = url.replace(regex, `${paramName}=${paramValue}`);
    } else {
        // If parameter doesn't exist, append it
        const separator = url.includes('?') ? '&' : '?';
        urlWithParam = `${url}${separator}${paramName}=${paramValue}`;
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- most callers navigate to the result, so it is typed `Route`; `Route` lists route templates, and no runtime check can prove that a URL with an added query parameter matches one
    return urlWithParam as Route;
}

function hasURL(text: string) {
    const urlPattern = /((https|http)?:\/\/[^\s]+)/g;

    return urlPattern.test(text);
}

function extractUrlDomain(url: string): string | undefined {
    const match = String(url).match(CONST.REGEX.DOMAIN_BASE);
    return match?.[1];
}

function getSearchParamFromUrl(currentUrl: string, param: string) {
    return currentUrl ? new URL(currentUrl).searchParams.get(param) : null;
}

/**
 * Decodes a URI component without throwing. Returns the value unchanged when it has malformed
 * percent-encoding (e.g. a lone "%" or a truncated multi-byte escape), which can come from untrusted content.
 */
function decodeURIComponentSafely(value: string): string {
    try {
        return decodeURIComponent(value);
    } catch {
        return value;
    }
}

function getSearchParamFromPath(path: string, param: string) {
    if (!path) {
        return null;
    }

    const [pathWithoutHash] = path.split('#', 2);
    const queryIndex = pathWithoutHash.indexOf('?');

    const getParamFromQueryString = (queryString: string) => {
        if (!queryString) {
            return null;
        }

        const match = queryString.match(new RegExp(`(?:^|&)${escapeRegExp(param)}=([^&]*)`));
        const rawValue = match?.[1];

        if (!rawValue) {
            return null;
        }

        // Match previous behavior: decode the query value twice and truncate on decoded delimiters.
        return decodeURIComponentSafely(decodeURIComponentSafely(rawValue));
    };

    if (queryIndex !== -1) {
        const queryString = pathWithoutHash.slice(queryIndex + 1);
        const directParam = getParamFromQueryString(queryString);
        if (directParam !== null) {
            return directParam;
        }
    }

    // Fallback: extract params from encoded backTo segment (e.g., ".../search/<encoded>/amount")
    const encodedBackToMatch = pathWithoutHash.match(/\/search\/([^/]+)/);
    const encodedBackTo = encodedBackToMatch?.[1];
    if (!encodedBackTo) {
        return null;
    }

    const decodedBackTo = decodeURIComponentSafely(encodedBackTo);
    const backToQueryIndex = decodedBackTo.indexOf('?');
    if (backToQueryIndex === -1) {
        return null;
    }

    const backToQueryString = decodedBackTo.slice(backToQueryIndex + 1);
    return getParamFromQueryString(backToQueryString);
}

type UrlWithParams<TBase extends string> = TBase | `${TBase}${`?${string}` | `&${string}`}`;
type UrlParams = {backTo?: string; forwardTo?: string} & Record<string, string | number | undefined>;
/**
 * Generate a URL with properly encoded query parameters.
 *
 * @param baseUrl - The base URL.
 * @param params - Object containing key-value pairs for query parameters.
 * @returns A URL string with encoded query parameters.
 */
function getUrlWithParams<TBase extends string, TParams extends UrlParams>(baseUrl: TBase, params: TParams): UrlWithParams<TBase>;
function getUrlWithParams(baseUrl: string, params: UrlParams): string {
    const [path, existingQuery] = baseUrl.split('?', 2);
    const searchParams = new URLSearchParams(existingQuery || '');

    for (const [key, value] of Object.entries(params)) {
        if (value) {
            searchParams.set(key, String(value));
        }
    }

    const queryString = searchParams.toString();
    return queryString ? `${path}?${queryString}` : path;
}

/**
 * Whether a URL or route carries a Submit-via-PDF secure access key (the `secureKey` query param).
 */
function hasSecureLinkKey(url: string | null | undefined): boolean {
    if (!url) {
        return false;
    }
    if (url.includes(`${SECURE_KEY_PARAM}=`)) {
        return true;
    }

    // Navigation decodes the names of query params, so a name written with percent-encoding, such as `secureKe%79`, carries the key too
    const queryIndex = url.indexOf('?');
    if (queryIndex === -1) {
        return false;
    }
    return new URLSearchParams(url.slice(queryIndex + 1)).has(SECURE_KEY_PARAM);
}

export {
    decodeURIComponentSafely,
    getSearchParamFromUrl,
    getSearchParamFromPath,
    hasSameExpensifyOrigin,
    isURLOnOrigin,
    getPathFromURL,
    appendParam,
    hasURL,
    addLeadingForwardSlash,
    extractUrlDomain,
    getUrlWithParams,
    hasSecureLinkKey,
};

export type {UrlWithParams};
