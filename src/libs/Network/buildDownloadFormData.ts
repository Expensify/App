/**
 * Builds the body of a file download request, such as a CSV export. The download sends a JWT authToken in the
 * `Authorization` header (see getAPIAuthorizationHeader), so it is left out of the body.
 */
import {SafeString} from 'expensify-common';

import moveJWTAuthTokenToHeader from './moveJWTAuthTokenToHeader';

function buildDownloadFormData(url: string, parameters: Record<string, unknown>): FormData {
    const formData = new FormData();
    for (const [key, value] of Object.entries(moveJWTAuthTokenToHeader(url, parameters).payloadData)) {
        formData.append(key, Array.isArray(value) ? value.join(',') : SafeString(value));
    }
    return formData;
}

export default buildDownloadFormData;
