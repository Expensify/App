import CONST from '@src/CONST';

/**
 * Matches exact native OAuth and SAML callback paths so navigation leaves them to the auth session.
 *
 * On Android the system browser hands the Gmail redirect to the app as a deep link, and routing it would cover the
 * Connect to Gmail page with the web Connection complete page.
 */
function isNativeAuthCallbackURL(url: string): boolean {
    if (url === CONST.OAUTH_CONNECTIONS.NATIVE_REDIRECT_URL || url.startsWith(`${CONST.OAUTH_CONNECTIONS.NATIVE_REDIRECT_URL}?`)) {
        return true;
    }
    try {
        const {pathname} = new URL(url);
        return pathname === CONST.CLOUDFLARE_ACCESS.NATIVE_OAUTH_CALLBACK_PATH || pathname === CONST.NATIVE_SAML_CALLBACK_PATH;
    } catch {
        return false;
    }
}

export default isNativeAuthCallbackURL;
