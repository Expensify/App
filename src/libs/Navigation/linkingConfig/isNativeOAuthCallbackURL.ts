import CONST from '@src/CONST';

/**
 * The Cloudflare callback is an exact pathname match only. The apple-app-site-association file claiming this path is
 * served by the production and staging NewDot hosts, so a substring match would also swallow unrelated deep links.
 *
 * On Android the system browser hands the Gmail redirect to the app as a deep link, and routing it would cover the
 * Connect to Gmail page with the web Connection complete page.
 */
function isNativeOAuthCallbackURL(url: string): boolean {
    if (url === CONST.OAUTH_CONNECTIONS.NATIVE_REDIRECT_URL || url.startsWith(`${CONST.OAUTH_CONNECTIONS.NATIVE_REDIRECT_URL}?`)) {
        return true;
    }
    try {
        return new URL(url).pathname === CONST.CLOUDFLARE_ACCESS.NATIVE_OAUTH_CALLBACK_PATH;
    } catch {
        return false;
    }
}

export default isNativeOAuthCallbackURL;
