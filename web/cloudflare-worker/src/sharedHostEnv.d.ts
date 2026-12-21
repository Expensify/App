/**
 * The shared host variables that the types Wrangler generates leave out.
 * SHARED_HOST_ROUTING is set in the Cloudflare dashboard, and a local Worker has the three only when a developer sets them.
 */
interface Env {
    SHARED_HOST_ROUTING?: string;
}

interface DevelopmentEnv {
    SHARED_HOST_ROLE?: string;
    SHARED_HOST_ROUTING?: string;
    LEGACY_NEW_ORIGIN?: string;
}
