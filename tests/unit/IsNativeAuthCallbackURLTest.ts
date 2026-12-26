import isNativeAuthCallbackURL from '@libs/Navigation/linkingConfig/isNativeAuthCallbackURL';

import CONST from '@src/CONST';

describe('isNativeAuthCallbackURL', () => {
    it('leaves native SAML callbacks to the auth session', () => {
        // Given a code returned to the app after SAML sign-in
        const url = 'https://new.expensify.com/saml/native-callback?code=example&state=example';

        // When navigation checks the URL
        const result = isNativeAuthCallbackURL(url);

        // Then it skips React Navigation so the active auth session can handle it
        expect(result).toBe(true);
    });

    it('matches the native callback path on any host, with or without a query string', () => {
        // Given the claimed native callback path on the production host with OAuth query params
        const url = `https://new.expensify.com${CONST.CLOUDFLARE_ACCESS.NATIVE_OAUTH_CALLBACK_PATH}?code=abc&state=xyz`;

        // When the URL is checked
        const result = isNativeAuthCallbackURL(url);

        // Then it is recognized as the native callback
        expect(result).toBe(true);
    });

    it('does not match the web callback path', () => {
        // Given the web-only callback path that Safari must keep
        const url = 'https://new.expensify.com/oauth/callback?code=abc';

        // When the URL is checked
        const result = isNativeAuthCallbackURL(url);

        // Then it is left for normal routing
        expect(result).toBe(false);
    });

    it('does not match a path that merely contains the callback path', () => {
        // Given a deep link whose path embeds the callback path as a substring
        const url = `https://new.expensify.com/r/123${CONST.CLOUDFLARE_ACCESS.NATIVE_OAUTH_CALLBACK_PATH}`;

        // When the URL is checked
        const result = isNativeAuthCallbackURL(url);

        // Then it is not treated as the callback
        expect(result).toBe(false);
    });

    it('returns false for a value that is not a URL', () => {
        // Given a relative path with no origin
        const url = CONST.CLOUDFLARE_ACCESS.NATIVE_OAUTH_CALLBACK_PATH;

        // When the URL is checked
        const result = isNativeAuthCallbackURL(url);

        // Then parsing fails safely
        expect(result).toBe(false);
    });

    it('matches the Gmail redirect to the app, with or without a query string', () => {
        // Given the redirect that ends a mobile Gmail sign-in, which Android hands to the app as a deep link
        const urls = [CONST.OAUTH_CONNECTIONS.NATIVE_REDIRECT_URL, `${CONST.OAUTH_CONNECTIONS.NATIVE_REDIRECT_URL}?error=access_denied`];

        // When each URL is checked
        const results = urls.map(isNativeAuthCallbackURL);

        // Then both are kept away from routing so the Connect to Gmail page stays open
        expect(results).toEqual([true, true]);
    });

    it('does not match the web Connection complete page', () => {
        // Given the web route that other partner sign-ins land on in a browser tab
        const url = 'https://new.expensify.com/connection-complete';

        // When the URL is checked
        const result = isNativeAuthCallbackURL(url);

        // Then it is left for normal routing
        expect(result).toBe(false);
    });
});
