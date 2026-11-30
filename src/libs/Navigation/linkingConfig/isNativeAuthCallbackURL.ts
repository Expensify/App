import CONST from '@src/CONST';

/**
 * Exact pathname match only. The apple-app-site-association file claiming this path is served by the production
 * and staging NewDot hosts, so a substring match would also swallow unrelated deep links.
 */
function isNativeAuthCallbackURL(url: string): boolean {
    try {
        const {pathname} = new URL(url);
        return pathname === CONST.CLOUDFLARE_ACCESS.NATIVE_OAUTH_CALLBACK_PATH || pathname === CONST.NATIVE_SAML_CALLBACK_PATH;
    } catch {
        return false;
    }
}

export default isNativeAuthCallbackURL;
