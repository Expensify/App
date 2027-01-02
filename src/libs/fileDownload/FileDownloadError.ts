/**
 * The error a file download throws when the server doesn't return the file. It keeps the API's answer, so the code that
 * started the download can tell the user why it failed.
 */
import {isRecord} from '@libs/ObjectUtils';

import type {FileDownloadAPIError} from './types';

import {isErrorResponseForFileDownload} from './FileUtils';

class FileDownloadError extends Error {
    readonly apiError?: FileDownloadAPIError;

    constructor(apiError?: FileDownloadAPIError) {
        // The API's message stays out of the error's own message, which iOS searches for words like "cancel" to detect a dismissed share sheet.
        super('Failed to download file');
        this.name = 'FileDownloadError';
        this.apiError = apiError;
    }
}

async function readAPIError(response: Response): Promise<FileDownloadAPIError | undefined> {
    try {
        const body: unknown = await response.json();
        return isRecord(body) ? body : undefined;
    } catch {
        // The download has already failed, so a body that can't be read only means there is no reason to show.
        return undefined;
    }
}

/**
 * The API refuses a download with an HTTP 200 and a JSON body, so the HTTP status alone doesn't tell whether the response is the file.
 */
async function throwIfDownloadFailed(response: Response, fileName?: string): Promise<void> {
    if (isErrorResponseForFileDownload(response.headers.get('content-type'), fileName)) {
        throw new FileDownloadError(await readAPIError(response));
    }
    if (!response.ok) {
        throw new FileDownloadError();
    }
}

/**
 * @returns the API's answer, or undefined when the download failed for another reason, like a lost connection
 */
function getDownloadAPIError(error: unknown): FileDownloadAPIError | undefined {
    return error instanceof FileDownloadError ? error.apiError : undefined;
}

export {getDownloadAPIError, throwIfDownloadFailed};
