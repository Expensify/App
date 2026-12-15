/** Content-hashed build output (`main-<16 hex>.bundle.js`, `main.<10 hex>.css`, ...), emitted at the root of `dist/`. */
const HASHED_ASSET_PATH = /^\/[^/]+(?:-[0-9a-f]{16}\.bundle\.js|\.[0-9a-f]{10}\.[a-z0-9]+)$/;

const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable';

/**
 * The Cache-Control header for a file response, or undefined to keep the one the response already has.
 *
 * A content-hashed file never changes, so a successful response is cached for a year without revalidation. An error is
 * never cached: browsers keep an `immutable` response even when it is an error, so one failed request to Static Assets
 * would otherwise stop the app from loading in that browser until its cache is cleared.
 */
function getCacheControl(pathname: string, status: number): string | undefined {
    if (status >= 400) {
        return 'no-store';
    }
    return HASHED_ASSET_PATH.test(pathname) ? IMMUTABLE_CACHE_CONTROL : undefined;
}

export default getCacheControl;
