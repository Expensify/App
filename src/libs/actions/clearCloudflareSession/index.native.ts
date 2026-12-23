// QA auth is web-only (see @libs/CloudflareAccess/Config/index.native.ts), so native never holds a Cloudflare session to clear.
function clearCloudflareSession() {}

export default clearCloudflareSession;
