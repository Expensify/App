/** Writes values into search query syntax, escaped and quoted so the search parser reads them back unchanged. */
import CONST from '@src/CONST';

/**
 * Escapes the characters the parser would otherwise act on, then wraps the value in quotes "" if it contains a space,
 * &nbsp; (no-breaking space) or a comma. Callers pass one value at a time and join them with commas themselves, so a
 * comma inside the value is part of it and has to survive being read back.
 */
function sanitizeSearchValue(str: string) {
    const escaped = str.replaceAll(/[\\"“”]/g, '\\$&');
    if (escaped.includes(' ') || escaped.includes(`\xA0`) || escaped.includes(',')) {
        return `"${escaped}"`;
    }
    return escaped;
}

/** Escapes a filter's value like `sanitizeSearchValue`, and also wraps any value with a quote in it, which the parser would otherwise read as a delimiter */
function sanitizeFilterValue(str: string) {
    const sanitized = sanitizeSearchValue(str);
    return !sanitized.startsWith('"') && /["“”]/.test(str) ? `"${sanitized}"` : sanitized;
}

/** Escapes a dependent tag's parent path like `sanitizeFilterValue`, writing an empty path as `""` so the parser still reads it */
function sanitizeTagParentValue(tagParent: string) {
    return sanitizeFilterValue(tagParent) || '""';
}

/** Builds the `excludedViolations:` query segment, or an empty string when nothing is excluded */
function getExcludedViolationsSegment(excludedViolations: readonly string[] | undefined) {
    return excludedViolations?.length ? `${CONST.SEARCH.SYNTAX_ROOT_KEYS.EXCLUDED_VIOLATIONS}:${excludedViolations.map((name) => sanitizeFilterValue(name)).join(',')}` : '';
}

export {getExcludedViolationsSegment, sanitizeFilterValue, sanitizeSearchValue, sanitizeTagParentValue};
