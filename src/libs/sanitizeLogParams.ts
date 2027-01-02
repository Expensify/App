import CONST from '@src/CONST';

import {isRecord} from './ObjectUtils';

const SENSITIVE_KEYS = new Set<string>(CONST.SENSITIVE_AUTH_KEYS);

const REDACTED = '<redacted>';

function sanitizeLogRecord(params: Record<string, unknown>, depth = 0): Record<string, unknown> {
    const sanitized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(params)) {
        if (SENSITIVE_KEYS.has(key)) {
            sanitized[key] = REDACTED;
        } else if (value != null && typeof value === 'object') {
            sanitized[key] = sanitizeLogParams(value, depth + 1);
        } else {
            sanitized[key] = value;
        }
    }

    return sanitized;
}

function sanitizeLogParams<T>(params: T, depth = 0): T | Record<string, unknown> | unknown[] {
    if (depth > 5) {
        return params;
    }

    if (Array.isArray(params)) {
        return params.map((item: unknown) => sanitizeLogParams(item, depth + 1));
    }

    if (!isRecord(params)) {
        return params;
    }

    return sanitizeLogRecord(params, depth);
}

/**
 * Redact sensitive segments from URL paths before logging.
 * Handles /v/:accountID/:validateCode and /u/:accountID/:validateCode patterns,
 * and strips query parameters that may contain tokens.
 */
function sanitizeUrlForLogging(url: string): string {
    return (
        url
            // Redact validateCode in /v/:accountID/:validateCode and /u/:accountID/:validateCode
            .replace(/\/([vu])\/(\d+)\/[^/?#]+/, '/$1/$2/<redacted>')
            // Strip query string (may contain authToken, token, etc.)
            .replace(/\?.*$/, '?<redacted>')
    );
}

export default sanitizeLogParams;
export {sanitizeLogRecord, sanitizeUrlForLogging};
