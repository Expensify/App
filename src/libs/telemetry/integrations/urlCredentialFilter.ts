/**
 * Filters credentials such as `authToken` and `shortLivedAuthToken` out of the page URL and breadcrumbs before an event leaves the
 * client. The SDK records both with the raw URL, and Expensify Classic links, attachment images and sign-in hand-offs carry tokens in
 * their query string.
 */
import type {Breadcrumb, Integration} from '@sentry/core';

import {filterCollectedUrl} from '@sentry/core';

/** Fetch and XHR breadcrumbs keep the request URL in `url`, and navigation breadcrumbs keep the old and new page in `from` and `to`. */
const BREADCRUMB_URL_KEYS = ['url', 'from', 'to'];

function filterBreadcrumbURLs(breadcrumb: Breadcrumb) {
    const data = breadcrumb.data;
    if (!data) {
        return;
    }

    for (const key of BREADCRUMB_URL_KEYS) {
        const value: unknown = data[key];
        if (typeof value === 'string') {
            data[key] = filterCollectedUrl(value);
        }
    }
}

const urlCredentialFilterIntegration: Integration = {
    name: 'URLCredentialFilter',
    processEvent: (event) => {
        const request = event.request;
        if (request?.url) {
            request.url = filterCollectedUrl(request.url);
        }
        if (request?.headers?.Referer) {
            request.headers.Referer = filterCollectedUrl(request.headers.Referer);
        }

        for (const breadcrumb of event.breadcrumbs ?? []) {
            filterBreadcrumbURLs(breadcrumb);
        }

        return event;
    },
};

export default urlCredentialFilterIntegration;
