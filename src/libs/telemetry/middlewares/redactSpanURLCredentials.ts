import {filterCollectedUrl} from '@sentry/core';

import type {TelemetryBeforeSendSpan} from './index';

/**
 * Filters credentials such as `authToken` and `encryptedAuthToken` out of the URLs in a span. The SDK filters the URL attributes of
 * fetch and XHR spans, but names resource and page load timing spans after the raw URL and records raw image URLs in attributes like `lcp.url`.
 */

/**
 * Resource spans, such as image and iframe loads, are named after the URL they load, and page load timing spans, such as
 * `browser.request`, after the page URL.
 */
const URL_NAMED_SPAN_OP_PREFIXES = ['resource.', 'browser.'];

/** Span attributes that hold a URL, such as `lcp.url` and `ui.element.url`, end with this suffix. */
const URL_ATTRIBUTE_SUFFIX = '.url';

const redactSpanURLCredentials: TelemetryBeforeSendSpan = (span) => {
    const data = {...span.data};
    for (const [key, value] of Object.entries(data)) {
        if (key.endsWith(URL_ATTRIBUTE_SUFFIX) && typeof value === 'string') {
            data[key] = filterCollectedUrl(value);
        }
    }

    const isNamedAfterURL = URL_NAMED_SPAN_OP_PREFIXES.some((prefix) => span.op?.startsWith(prefix));
    const description = span.description && isNamedAfterURL ? filterCollectedUrl(span.description) : span.description;
    return {...span, description, data};
};

export default redactSpanURLCredentials;
