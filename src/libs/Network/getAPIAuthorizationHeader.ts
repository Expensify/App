/**
 * Builds the JWT `Authorization` header for an API request made outside HttpUtils, such as a file download or a PDF viewer.
 * Any other URL, such as an attachment, gets no header: it would send the token to that host, and on the web force a CORS preflight.
 */
import {getApiRoot} from '@libs/ApiUtils';

import getJWTAuthorizationHeader from './getJWTAuthorizationHeader';

function getAPIAuthorizationHeader(url: string, authToken: string | null | undefined): Record<string, string> | undefined {
    if (!url.startsWith(`${getApiRoot()}api/`)) {
        return undefined;
    }

    return getJWTAuthorizationHeader(url, authToken);
}

export default getAPIAuthorizationHeader;
