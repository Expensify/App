/** Content-hashed build output (`main-<16 hex>.bundle.js`, `main.<10 hex>.css`, ...), emitted at the root of `dist/`. */
const HASHED_ASSET_PATH = /^\/[^/]+(?:-[0-9a-f]{16}\.bundle\.js|\.[0-9a-f]{10}\.[a-z0-9]+)$/;

const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable';

function isErrorStatus(status: number): boolean {
    return status >= 400;
}

function isHashedAssetPath(pathname: string): boolean {
    return HASHED_ASSET_PATH.test(pathname);
}

/**
 * The Cache-Control header for a file response, or undefined to keep the one it already has.
 * Errors are never stored: browsers keep an `immutable` 500 too, and it stops the app from loading until the cache is cleared.
 */
function getCacheControl(pathname: string, status: number): string | undefined {
    if (isErrorStatus(status)) {
        return 'no-store';
    }
    return status < 300 && isHashedAssetPath(pathname) ? IMMUTABLE_CACHE_CONTROL : undefined;
}

export default getCacheControl;
export {isErrorStatus, isHashedAssetPath};
