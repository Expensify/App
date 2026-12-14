import {filterCollectedUrl} from '@sentry/core';

import type {TelemetryBeforeSendSpan} from './index';

/**
 * Filters credentials such as `authToken` and `encryptedAuthToken` out of the URLs in a span. The SDK filters the URL attributes of
 * fetch and XHR spans, but names resource spans after the raw URL and records raw image URLs in attributes like `lcp.url`.
 */

/** Resource spans, such as image and iframe loads, are named after the URL they load. */
const RESOURCE_SPAN_OP_PREFIX = 'resource.';

/** Span attributes that hold a URL, such as `lcp.url` and `ui.element.url`, end with this suffix. */
const URL_ATTRIBUTE_SUFFIX = '.url';

const redactSpanURLCredentials: TelemetryBeforeSendSpan = (span) => {
    const data = {...span.data};
    for (const [key, value] of Object.entries(data)) {
        if (key.endsWith(URL_ATTRIBUTE_SUFFIX) && typeof value === 'string') {
            data[key] = filterCollectedUrl(value);
        }
    }

    const description = span.description && span.op?.startsWith(RESOURCE_SPAN_OP_PREFIX) ? filterCollectedUrl(span.description) : span.description;
    return {...span, description, data};
};

export default redactSpanURLCredentials;
