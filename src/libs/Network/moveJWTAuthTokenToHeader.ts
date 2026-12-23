/**
 * Decides how an API request sends its authToken. A JWT goes in the `Authorization: Bearer` header instead of the body, so Cloudflare
 * can validate it at the edge. It stays in the body when it can't use the header, see getJWTAuthorizationHeader.
 */
import getJWTAuthorizationHeader from './getJWTAuthorizationHeader';

type AuthTokenPlacement = {
    /** The parameters to serialize into the body, without `authToken` when it moved to the header */
    payloadData: Record<string, unknown>;

    /** Undefined when the authToken stays in the body */
    authorizationHeaders?: Record<string, string>;
};

function moveJWTAuthTokenToHeader(url: string, data: Record<string, unknown>): AuthTokenPlacement {
    const {authToken, ...dataWithoutAuthToken} = data;
    const authorizationHeaders = getJWTAuthorizationHeader(url, authToken);

    if (!authorizationHeaders) {
        return {payloadData: data};
    }

    return {payloadData: dataWithoutAuthToken, authorizationHeaders};
}

export default moveJWTAuthTokenToHeader;
