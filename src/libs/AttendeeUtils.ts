import type {LocaleContextProps} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import type {PolicyCategories, TransactionViolation} from '@src/types/onyx';
import type {Attendee} from '@src/types/onyx/IOU';

import type {PersonalDetailsForLogin} from '@selectors/PersonalDetails';

import {Str} from 'expensify-common';

import {parsePhoneNumber} from './PhoneNumber';
import sortAlphabetically from './sortAlphabetically';
import {getLetterAvatarURLForName} from './UserAvatarUtils';

/** Keeps guest names consistent across typed options, recents, and identity comparisons without changing capitalization. */
function normalizeAttendeeName(displayName: string): string {
    return displayName.trim().replace(CONST.REGEX.WHITESPACE, ' ');
}

/** Legacy guests stored their name as email. Persisted phone logins include a country code, so no viewer-specific region is needed. */
function isNameOnlyAttendee(attendee: Attendee): boolean {
    const login = attendee.email?.trim();
    if (!login) {
        return true;
    }
    if (Str.isValidEmail(login) && !Str.isDomainEmail(login) && !Str.endsWith(login, CONST.SMS.DOMAIN)) {
        return false;
    }

    const phoneNumber = parsePhoneNumber(Str.removeSMSDomain(login));
    return !phoneNumber.possible || !Str.isValidE164Phone(phoneNumber.number?.e164 ?? '');
}

function getNormalizedString(value?: string): string | undefined {
    const normalizedValue = value?.trim();
    if (normalizedValue) {
        return normalizedValue;
    }

    return undefined;
}

function normalizeAttendee(attendee: Attendee): Attendee {
    const {email, displayName: attendeeDisplayName, ...rest} = attendee;
    const normalizedEmail = getNormalizedString(email);
    const displayName = getNormalizedString(attendeeDisplayName) ?? normalizedEmail ?? '';

    return {
        ...rest,
        displayName,
        ...(normalizedEmail ? {email: normalizedEmail} : {}),
    };
}

function normalizeAttendees(attendees: Attendee[] | undefined): Attendee[] {
    return (attendees ?? []).map(normalizeAttendee);
}

/**
 * Converts raw attendees value to an array.
 * Onyx may deserialize arrays as plain objects, so both shapes are handled.
 */
function convertAttendeesToArray(rawAttendees: unknown): Attendee[] {
    if (!rawAttendees || typeof rawAttendees !== 'object') {
        return [];
    }
    // Attendees are stored without a runtime shape check, and checking each one here would copy or drop entries that callers read today.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    return (Array.isArray(rawAttendees) ? rawAttendees : Object.values(rawAttendees)) as Attendee[];
}

/** The API requires all three fields, even for name-only attendees, and rejects wholly blank placeholders. */
function normalizeAttendeesForAPI(rawAttendees: unknown): Attendee[] {
    return convertAttendeesToArray(rawAttendees)
        .filter((attendee) => !!(attendee.email?.trim() || attendee.displayName?.trim()))
        .map((attendee) => ({
            ...attendee,
            email: attendee.email ?? '',
            displayName: attendee.displayName ?? '',
            avatarUrl: attendee.avatarUrl ?? '',
        }));
}

/**
 * Counts the attendees other than the expense owner. The backend leaves out the report owner rather than the viewer, so this does the same.
 * If the owner is unknown, assumes they're one of the attendees.
 */
function getAttendeesMinusOwnerCount(attendees: Attendee[], ownerLogin: string | null | undefined): number {
    if (!ownerLogin) {
        return Math.max(0, attendees.length - 1);
    }
    const normalizedOwnerLogin = ownerLogin.toLowerCase();
    return attendees.filter((attendee) => attendee?.email?.toLowerCase() !== normalizedOwnerLogin).length;
}

/** Returns whether there are missing attendees for the given category */
function getIsMissingAttendeesViolation(
    policyCategories: PolicyCategories | undefined,
    category: string,
    iouAttendees: Attendee[] | string | undefined,
    ownerLogin: string | undefined,
    isAttendeeTrackingEnabled = false,
    isControlPolicy = false,
) {
    // Only enforce attendee requirement on Control policies
    if (!isControlPolicy) {
        return false;
    }

    const areAttendeesRequired = !!policyCategories?.[category ?? '']?.areAttendeesRequired;
    // If attendee tracking is disabled at the policy level, don't enforce attendee requirement
    if (!isAttendeeTrackingEnabled || !areAttendeesRequired) {
        return false;
    }

    const attendees = convertAttendeesToArray(iouAttendees);
    if (attendees.length === 0 || getAttendeesMinusOwnerCount(attendees, ownerLogin) === 0) {
        return true;
    }

    return false;
}

/**
 * Syncs the missingAttendees violation with current policy settings.
 * - Adds the violation when it should show but isn't present from BE
 * - Removes stale BE violation when policy settings changed (e.g., category no longer requires attendees)
 */
function syncMissingAttendeesViolation(
    violations: TransactionViolation[],
    policyCategories: PolicyCategories | undefined,
    category: string,
    attendees: Attendee[] | undefined,
    ownerLogin: string | undefined,
    isAttendeeTrackingEnabled: boolean,
    isControlPolicy: boolean,
    isInvoice = false,
): TransactionViolation[] {
    // Don't show missingAttendees violation on invoices
    if (isInvoice) {
        return violations.filter((violation) => violation.name !== CONST.VIOLATIONS.MISSING_ATTENDEES);
    }

    const hasMissingAttendeesViolation = violations.some((v) => v.name === CONST.VIOLATIONS.MISSING_ATTENDEES);
    const shouldShowMissingAttendees =
        isControlPolicy && getIsMissingAttendeesViolation(policyCategories ?? {}, category ?? '', attendees ?? [], ownerLogin, isAttendeeTrackingEnabled, isControlPolicy);

    if (!hasMissingAttendeesViolation && shouldShowMissingAttendees) {
        // Add violation when it should show but isn't present from BE
        return [
            ...violations,
            {
                name: CONST.VIOLATIONS.MISSING_ATTENDEES,
                type: CONST.VIOLATION_TYPES.VIOLATION,
                showInReview: true,
            },
        ];
    }
    if (hasMissingAttendeesViolation && !shouldShowMissingAttendees) {
        // Remove stale BE violation when policy settings changed
        return violations.filter((v) => v.name !== CONST.VIOLATIONS.MISSING_ATTENDEES);
    }

    return violations;
}

type AttendeeWithAccountID = Attendee & {accountID?: number};

function getAttendeeLogins(attendees: Attendee[] | undefined): Array<string | undefined> {
    return Array.isArray(attendees) ? attendees.map((attendee) => attendee.email) : [];
}

/**
 * Enrich each attendee with its live personal details (same order as `attendees`) and return them sorted alphabetically by displayName.
 */
function enrichAndSortAttendees(
    attendees: Attendee[] | undefined,
    attendeePersonalDetails: Array<PersonalDetailsForLogin | undefined> | undefined,
    localeCompare: LocaleContextProps['localeCompare'],
): AttendeeWithAccountID[] | undefined {
    if (!Array.isArray(attendees)) {
        return attendees;
    }
    return sortAlphabetically(
        attendees.map((a, index) => {
            const pd = attendeePersonalDetails?.at(index);
            const accountID = pd?.accountID ?? CONST.DEFAULT_NUMBER_ID;
            const freshAvatar = typeof pd?.avatar === 'string' ? pd.avatar : undefined;
            return {
                ...a,
                accountID,
                // intentional || to fall back when personalDetails has an empty string
                displayName: pd?.displayName || a?.displayName,
                // intentional || to fall back when personalDetails has an empty string
                avatarUrl: freshAvatar || a?.avatarUrl || (isNameOnlyAttendee(a) ? getLetterAvatarURLForName(a.displayName) : '') || '',
            };
        }),
        'displayName',
        localeCompare,
    );
}

export {
    enrichAndSortAttendees,
    getAttendeeLogins,
    getAttendeesMinusOwnerCount,
    getIsMissingAttendeesViolation,
    isNameOnlyAttendee,
    normalizeAttendee,
    normalizeAttendeeName,
    normalizeAttendees,
    normalizeAttendeesForAPI,
    syncMissingAttendeesViolation,
    convertAttendeesToArray,
};
