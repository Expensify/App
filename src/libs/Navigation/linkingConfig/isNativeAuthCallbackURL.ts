import CONST from '@src/CONST';

/** Matches exact native OAuth and SAML callback paths so navigation leaves them to the auth session. */
function isNativeAuthCallbackURL(url: string): boolean {
    try {
        const {pathname} = new URL(url);
        return pathname === CONST.CLOUDFLARE_ACCESS.NATIVE_OAUTH_CALLBACK_PATH || pathname === CONST.NATIVE_SAML_CALLBACK_PATH;
    } catch {
        return false;
    }
}

export default isNativeAuthCallbackURL;
