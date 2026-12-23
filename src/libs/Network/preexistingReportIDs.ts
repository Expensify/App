import type {AnyRequest} from '@src/types/onyx/Request';

import isPlainObject from 'lodash/isPlainObject';

/** Optimistic to preexisting report IDs, kept until the app restarts because requests can be built from the old ID. */
const preexistingReportIDs = new Map<string, string>();

const REPORT_ID_FIELD = /reportID/i;

function registerPreexistingReportID(optimisticReportID: string, preexistingReportID: string) {
    if (optimisticReportID === preexistingReportID) {
        return;
    }
    preexistingReportIDs.set(optimisticReportID, preexistingReportID);
}

// Files and blobs are not plain objects, so they are sent untouched
function isRecord(value: unknown): value is Record<string, unknown> {
    return isPlainObject(value);
}

function replaceInString(value: string, isReportIDField: boolean): string {
    const isSerialized = value.startsWith('{') || value.startsWith('[');
    if (!isReportIDField && !isSerialized) {
        return value;
    }
    let result = value;
    for (const [optimisticReportID, preexistingReportID] of preexistingReportIDs) {
        result = isReportIDField
            ? result.replaceAll(new RegExp(`\\b${optimisticReportID}\\b`, 'g'), preexistingReportID)
            : result.replaceAll(new RegExp(`("[^"\\\\]*reportID"\\s*:\\s*")${optimisticReportID}"`, 'gi'), (_match, field: string) => `${field}${preexistingReportID}"`);
    }
    return result;
}

function replaceInValue(value: unknown, isReportIDField: boolean): unknown {
    if (typeof value === 'string') {
        return replaceInString(value, isReportIDField);
    }
    if (Array.isArray(value)) {
        return value.map((item) => replaceInValue(item, isReportIDField));
    }
    if (isRecord(value)) {
        return replaceInFields(value);
    }
    return value;
}

function replaceInFields(fields: Record<string, unknown>): Record<string, unknown> {
    return Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, replaceInValue(value, REPORT_ID_FIELD.test(name))]));
}

/**
 * Points the request at the preexisting reports, because the server returns a 404 for the optimistic IDs.
 * Only fields named after a report ID change, so text the user typed is sent as is.
 */
function replaceOptimisticReportIDs<TRequest extends Pick<AnyRequest, 'data'>>(request: TRequest): TRequest {
    if (!request.data || preexistingReportIDs.size === 0) {
        return request;
    }
    return {...request, data: replaceInFields(request.data)};
}

function clearPreexistingReportIDs() {
    preexistingReportIDs.clear();
}

export {clearPreexistingReportIDs, registerPreexistingReportID, replaceOptimisticReportIDs};
