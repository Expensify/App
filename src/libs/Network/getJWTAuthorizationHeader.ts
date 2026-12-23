/**
 * Builds the `Authorization: Bearer` header that carries the JWT authToken of an API request, so Cloudflare can validate it at the edge.
 */
import getQAAccessToken from '@libs/CloudflareAccess/getQAAccessToken';

import CONST from '@src/CONST';

function getJWTAuthorizationHeader(url: string, authToken: unknown): Record<string, string> | undefined {
    // The Cloudflare Access bearer of the QA server takes the Authorization header there
    if (typeof authToken !== 'string' || !authToken || getQAAccessToken(url)) {
        return undefined;
    }

    return {[CONST.HTTP_HEADER_NAMES.AUTHORIZATION]: `Bearer ${authToken}`};
}

export default getJWTAuthorizationHeader;
