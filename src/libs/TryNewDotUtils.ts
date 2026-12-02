import type {TryNewDot} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

import {differenceInDays} from 'date-fns';
import {toDate} from 'date-fns-tz';

const NEW_DOT_MIN_DAYS_BEFORE_HIDING_CLASSIC_REDIRECT = 30;

/** After a cache reset, loaded storage metadata does not mean OpenApp has resolved Classic eligibility. */
function isTryNewDotLoading(tryNewDot: OnyxEntry<TryNewDot>, isLoadingFromStorage: boolean, isLoadingApp: OnyxEntry<boolean>): boolean {
    return isLoadingFromStorage || (tryNewDot === undefined && isLoadingApp !== false);
}

function isLockedToNewApp(tryNewDot: OnyxEntry<TryNewDot>): boolean {
    return tryNewDot?.isLockedToNewApp === true;
}

/**
 * The backend stores classicRedirect timestamps in UTC, either as a SQL datetime with no zone (`2026-12-01 08:00:00`) or as ISO 8601 (`2026-12-01T08:00:00.000Z`).
 * `new Date()` reads the SQL format as local time on web and has returned an invalid date for it on Hermes, so we parse it as UTC to match the backend's 30-day rule.
 * The type says `Date`, but the NVP arrives as a string.
 */
function getDaysSinceClassicRedirectTimestamp(timestamp: Date | string): number {
    return differenceInDays(new Date(), toDate(timestamp, {timeZone: 'UTC'}));
}

function hasBeenInNewDot30Days(tryNewDot: OnyxEntry<TryNewDot>): boolean {
    const classicRedirect = tryNewDot?.classicRedirect;
    if (!classicRedirect || classicRedirect.dismissed !== false || !classicRedirect.timestamp) {
        return false;
    }

    const daysSinceNudge = getDaysSinceClassicRedirectTimestamp(classicRedirect.timestamp);
    return daysSinceNudge >= NEW_DOT_MIN_DAYS_BEFORE_HIDING_CLASSIC_REDIRECT;
}

function shouldBlockOldAppExit(tryNewDot: OnyxEntry<TryNewDot>, isLoadingTryNewDot: boolean, shouldSetNVP: boolean): boolean {
    if (isLockedToNewApp(tryNewDot)) {
        return true;
    }

    return shouldSetNVP && isLoadingTryNewDot;
}

function isOldAppRedirectBlocked(tryNewDot: OnyxEntry<TryNewDot>, shouldRespectMobileLock: boolean): boolean {
    return tryNewDot?.classicRedirect?.isLockedToNewDot === true || hasBeenInNewDot30Days(tryNewDot) || (shouldRespectMobileLock && isLockedToNewApp(tryNewDot));
}

function shouldHideOldAppRedirect(tryNewDot: OnyxEntry<TryNewDot>, isLoadingTryNewDot: boolean, shouldRespectMobileLock: boolean, isDevelopment = false): boolean {
    if (isDevelopment) {
        return false;
    }

    return (shouldRespectMobileLock && isLoadingTryNewDot) || isOldAppRedirectBlocked(tryNewDot, shouldRespectMobileLock);
}

function shouldUseOldApp(tryNewDot: TryNewDot): boolean | undefined {
    if (isLockedToNewApp(tryNewDot)) {
        return false;
    }

    if (isEmptyObject(tryNewDot) || isEmptyObject(tryNewDot.classicRedirect)) {
        return true;
    }

    return tryNewDot.classicRedirect.dismissed;
}

/**
 * Whether the account uses Expensify Classic on the web. This matches the backend's choice of product, so the app and Classic never
 * disagree about where the account belongs. Unlike `shouldUseOldApp`, the mobile app lock doesn't count, because it only applies to the mobile app.
 */
function shouldUseClassicOnWeb(tryNewDot: OnyxEntry<TryNewDot>): boolean {
    return tryNewDot?.classicRedirect?.dismissed !== false;
}

export {
    getDaysSinceClassicRedirectTimestamp,
    isTryNewDotLoading,
    hasBeenInNewDot30Days,
    isLockedToNewApp,
    isOldAppRedirectBlocked,
    shouldBlockOldAppExit,
    shouldHideOldAppRedirect,
    shouldUseClassicOnWeb,
    shouldUseOldApp,
};
