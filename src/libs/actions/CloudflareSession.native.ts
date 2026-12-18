// QA auth is web-only (see @libs/CloudflareAccess/Config/index.native.ts), so native never holds a Cloudflare session to clear.
function clearCloudflareSession() {}

// eslint-disable-next-line import/prefer-default-export -- Shared sign-out code only clears the session; the rest of CloudflareSession is only used on web
export {clearCloudflareSession};
