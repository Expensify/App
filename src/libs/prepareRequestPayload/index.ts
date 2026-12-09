import validateFormDataParameter from '@libs/validateFormDataParameter';

import type PrepareRequestPayload from './types';

/** FormData turns every value that is not a Blob into a string, so String() gives exactly what it sent before. */
function toFormDataValue(value: unknown): string | Blob {
    return value instanceof Blob ? value : String(value);
}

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
        formData.append(key, toFormDataValue(value));
    }

    return Promise.resolve(formData);
};

export default prepareRequestPayload;
