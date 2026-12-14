import urlCredentialFilterIntegration from '@libs/telemetry/integrations/urlCredentialFilter';

import type {Event} from '@sentry/core';

import {sentryClientStub} from '../utils/SentryEventTestUtils';

const ENCRYPTED_AUTH_TOKEN = 'ENCRYPTED_AUTH_TOKEN';
const SHORT_LIVED_AUTH_TOKEN = 'SHORT_LIVED_AUTH_TOKEN';

/** The integration type allows an async result, so awaiting it gives the tests the event itself. */
async function processEvent(event: Event) {
    return urlCredentialFilterIntegration.processEvent?.(event, {}, sentryClientStub);
}

describe('URLCredentialFilter', () => {
    it('filters the token out of the page URL and the referrer', async () => {
        // Given an error raised on the page Expensify Classic opens to sign the user in, which carries a short-lived token
        const event: Event = {
            request: {
                url: `https://new.expensify.com/transition?email=user%40example.com&shortLivedAuthToken=${SHORT_LIVED_AUTH_TOKEN}`,
                headers: {Referer: `https://new.expensify.com/transition?shortLivedAuthToken=${SHORT_LIVED_AUTH_TOKEN}`},
            },
        };

        // When the filter processes the event
        const result = await processEvent(event);

        // Then neither URL holds the token, which would let anyone who reads it act as the user, and the rest of each URL is kept
        expect(result?.request).toEqual({
            url: 'https://new.expensify.com/transition?email=user%40example.com&shortLivedAuthToken=[Filtered]',
            headers: {Referer: 'https://new.expensify.com/transition?shortLivedAuthToken=[Filtered]'},
        });
    });

    it('filters the token out of request and navigation breadcrumbs', async () => {
        // Given breadcrumbs for an image request and for a navigation away from a page with a token in its URL
        const event: Event = {
            breadcrumbs: [
                {category: 'xhr', data: {method: 'GET', url: `/receipts/w_123.jpg?encryptedAuthToken=${ENCRYPTED_AUTH_TOKEN}`}},
                {category: 'navigation', data: {from: `/transition?shortLivedAuthToken=${SHORT_LIVED_AUTH_TOKEN}`, to: '/home'}},
            ],
        };

        // When the filter processes the event
        const result = await processEvent(event);

        // Then the breadcrumbs keep everything except the tokens
        expect(result?.breadcrumbs).toEqual([
            {category: 'xhr', data: {method: 'GET', url: '/receipts/w_123.jpg?encryptedAuthToken=[Filtered]'}},
            {category: 'navigation', data: {from: '/transition?shortLivedAuthToken=[Filtered]', to: '/home'}},
        ]);
    });
});
