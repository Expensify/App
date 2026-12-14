import urlCredentialFilterIntegration from '@libs/telemetry/integrations/urlCredentialFilter';

import type {Client, Event, SpanJSON} from '@sentry/core';

const AUTH_TOKEN = 'SESSION_AUTH_TOKEN';
const ENCRYPTED_AUTH_TOKEN = 'ENCRYPTED_AUTH_TOKEN';
const SHORT_LIVED_AUTH_TOKEN = 'SHORT_LIVED_AUTH_TOKEN';

/**
 * `filterCollectedUrl` reads only the client's `urlQueryParams` setting. The SDK filters the credential keys on its own sensitive list at every
 * setting other than `false`, so the default `true` stands in for the production client.
 */
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the filter reads nothing else from the client, so a full client would only add setup
const client = {getDataCollectionOptions: () => ({urlQueryParams: true})} as unknown as Client;

function buildSpan(op: string, description: string): SpanJSON {
    // eslint-disable-next-line @typescript-eslint/naming-convention -- Sentry protocol field names
    return {span_id: 'a', trace_id: 'b', start_timestamp: 0, timestamp: 1, op, description, data: {}};
}

/** The integration type allows an async result, so awaiting it gives the tests the event itself. */
async function processEvent(event: Event) {
    return urlCredentialFilterIntegration.processEvent?.(event, {}, client);
}

describe('URLCredentialFilter', () => {
    it('filters the auth token out of a resource span named after the iframe URL', async () => {
        // Given a transaction with the resource span the browser records for an iframe whose URL carries the session token
        const event: Event = {type: 'transaction', spans: [buildSpan('resource.iframe', `https://www.expensify.com/statement.php?period=202611&authToken=${AUTH_TOKEN}`)]};

        // When the filter processes the transaction
        const result = await processEvent(event);

        // Then the span keeps its URL and other parameters but no longer holds the token, which would let anyone who reads it act as the user
        expect(result).toEqual({type: 'transaction', spans: [buildSpan('resource.iframe', 'https://www.expensify.com/statement.php?period=202611&authToken=[Filtered]')]});
    });

    it('filters the encrypted auth token out of a resource span for an attachment image', async () => {
        // Given an image span for a receipt, which loads with the encrypted auth token in its query string
        const event: Event = {type: 'transaction', spans: [buildSpan('resource.img', `/receipts/w_123.jpg?encryptedAuthToken=${ENCRYPTED_AUTH_TOKEN}`)]};

        // When the filter processes the transaction
        const result = await processEvent(event);

        // Then the token is gone
        expect(result?.spans?.at(0)?.description).toBe('/receipts/w_123.jpg?encryptedAuthToken=[Filtered]');
    });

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

        // Then neither URL holds the token, and the rest of each URL is kept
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
