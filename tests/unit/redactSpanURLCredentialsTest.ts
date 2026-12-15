import redactSpanURLCredentials from '@libs/telemetry/middlewares/redactSpanURLCredentials';

import type {SpanJSON} from '@sentry/core';

const LCP_URL_ATTRIBUTE = 'lcp.url';

function buildSpan(op: string, description: string, data: SpanJSON['data'] = {}): SpanJSON {
    // eslint-disable-next-line @typescript-eslint/naming-convention -- Sentry protocol field names
    return {span_id: 'a', trace_id: 'b', start_timestamp: 0, timestamp: 1, op, description, data};
}

describe('redactSpanURLCredentials', () => {
    it('filters the auth token out of a resource span named after the iframe URL', () => {
        // Given the resource span the browser records for an iframe whose URL carries the session token
        const span = buildSpan('resource.iframe', 'https://www.expensify.com/statement.php?period=202611&authToken=SESSION_AUTH_TOKEN');

        // When the span goes through the middleware
        const result = redactSpanURLCredentials(span);

        // Then the span keeps its URL and other parameters but no longer holds the token, which would let anyone who reads it act as the user
        expect(result.description).toBe('https://www.expensify.com/statement.php?period=202611&authToken=[Filtered]');
    });

    it('filters the short-lived token out of a page load timing span named after the sign-in URL', () => {
        // Given the request timing span of the page Expensify Classic opens to sign the user in, which carries a short-lived token
        const span = buildSpan('browser.request', 'https://new.expensify.com/transition?shortLivedAuthToken=SHORT_LIVED_AUTH_TOKEN');

        // When the span goes through the middleware
        const result = redactSpanURLCredentials(span);

        // Then the span keeps the page URL but not the token
        expect(result.description).toBe('https://new.expensify.com/transition?shortLivedAuthToken=[Filtered]');
    });

    it('filters the encrypted auth token out of the largest image a page load paints', () => {
        // Given a page load whose largest paint is a receipt image, which loads with the encrypted auth token in its query string
        const span = buildSpan('pageload', '/home', {[LCP_URL_ATTRIBUTE]: '/receipts/w_123.jpg?encryptedAuthToken=ENCRYPTED_AUTH_TOKEN'});

        // When the span goes through the middleware
        const result = redactSpanURLCredentials(span);

        // Then the attribute keeps the image URL but not the token
        expect(result.data[LCP_URL_ATTRIBUTE]).toBe('/receipts/w_123.jpg?encryptedAuthToken=[Filtered]');
    });
});
