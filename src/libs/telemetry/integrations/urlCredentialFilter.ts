/**
 * Filters credentials such as `authToken` and `encryptedAuthToken` out of URL query strings before an event leaves the client.
 * The SDK filters the `url.full` attribute it collects, but it records resource span names, the page URL and breadcrumbs with
 * the raw URL. Attachment images, Expensify Classic links and sign-in hand-offs carry tokens in their query string.
 */
import type {Breadcrumb, Client, Integration} from '@sentry/core';

import {filterCollectedUrl} from '@sentry/core';

/** Resource spans, such as image and iframe loads, are named after the URL they load. */
const RESOURCE_SPAN_OP_PREFIX = 'resource.';

/** Fetch and XHR breadcrumbs keep the request URL in `url`, and navigation breadcrumbs keep the old and new page in `from` and `to`. */
const BREADCRUMB_URL_KEYS = ['url', 'from', 'to'];

function filterBreadcrumbURLs(breadcrumb: Breadcrumb, client: Client) {
    const data = breadcrumb.data;
    if (!data) {
        return;
    }

    for (const key of BREADCRUMB_URL_KEYS) {
        const value: unknown = data[key];
        if (typeof value === 'string') {
            data[key] = filterCollectedUrl(value, client);
        }
    }
}

const urlCredentialFilterIntegration: Integration = {
    name: 'URLCredentialFilter',
    processEvent: (event, hint, client) => {
        const request = event.request;
        if (request?.url) {
            request.url = filterCollectedUrl(request.url, client);
        }
        if (request?.headers?.Referer) {
            request.headers.Referer = filterCollectedUrl(request.headers.Referer, client);
        }

        for (const breadcrumb of event.breadcrumbs ?? []) {
            filterBreadcrumbURLs(breadcrumb, client);
        }

        for (const span of event.spans ?? []) {
            if (span.description && span.op?.startsWith(RESOURCE_SPAN_OP_PREFIX)) {
                span.description = filterCollectedUrl(span.description, client);
            }
        }

        return event;
    },
};

export default urlCredentialFilterIntegration;
