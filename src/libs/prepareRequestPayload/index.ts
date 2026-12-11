import validateFormDataParameter from '@libs/validateFormDataParameter';

import type PrepareRequestPayload from './types';

/**
 * Prepares the request payload (body) for a given command and data.
 */
const prepareRequestPayload: PrepareRequestPayload = (command, data) => {
    const formData = new FormData();

    for (const key of Object.keys(data)) {
        const value = data[key];

        if (value === undefined || value === null) {
            continue;
        }

        validateFormDataParameter(command, key, value);
        // eslint-disable-next-line @typescript-eslint/no-base-to-string -- FormData turns every non-Blob value into a string the same way
        formData.append(key, value instanceof Blob ? value : String(value));
    }

    return Promise.resolve(formData);
};

export default prepareRequestPayload;
