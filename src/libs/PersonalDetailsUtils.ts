import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetailsForm} from '@src/types/form';
import INPUT_IDS from '@src/types/form/PersonalDetailsForm';
import type {InvitedEmailsToAccountIDs, OnyxInputOrEntry, PersonalDetails, PersonalDetailsList, PrivatePersonalDetails} from '@src/types/onyx';
import type {Address} from '@src/types/onyx/PrivatePersonalDetails';
import type {AnyOnyxUpdate, OnyxData} from '@src/types/onyx/Request';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry, OnyxMergeCollectionInput, OnyxMergeInput, OnyxUpdate} from 'react-native-onyx';
import type {SetNonNullable} from 'type-fest';

import {Str} from 'expensify-common';
import Onyx from 'react-native-onyx';

import {getCountryCode} from './CountryUtils';
import {areEmailsFromSamePrivateDomain} from './LoginUtils';
import {isRecord} from './ObjectUtils';
import {getPersonalDetailsKey} from './PersonalDetailsCollection';
import {getPersonalDetailByLogin} from './PersonalDetailsStore';
import {addSMSDomainIfPhoneNumber, parsePhoneNumber} from './PhoneNumber';
import {getDefaultAvatarURL} from './UserAvatarUtils';
import {generateAccountID} from './UserUtils';

type FirstAndLastName = {
    firstName: string;
    lastName: string;
};

const regexMergedAccount = new RegExp(CONST.REGEX.MERGED_ACCOUNT_PREFIX);

function temporaryGetDisplayNameOrDefault({
    passedPersonalDetails,
    defaultValue = '',
    shouldFallbackToHidden = true,
    shouldAddCurrentUserPostfix = false,
    youAfterTranslation,
    hiddenAfterTranslation,
    translate,
    formatPhoneNumber,
}: {
    passedPersonalDetails?: Partial<PersonalDetails> | null;
    defaultValue?: string;
    shouldFallbackToHidden?: boolean;
    shouldAddCurrentUserPostfix?: boolean;
    youAfterTranslation?: string;
    hiddenAfterTranslation?: string;
    translate?: LocalizedTranslate;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
}): string {
    const temporaryHiddenTranslation = hiddenAfterTranslation ?? translate?.('common.hidden') ?? '';
    const temporaryYouTranslation = translate?.('common.you').toLowerCase();
    let displayName = passedPersonalDetails?.displayName ?? '';

    const login = passedPersonalDetails?.login ?? '';

    // If the displayName starts with the merged account prefix, remove it.
    if (regexMergedAccount.test(displayName)) {
        // Remove the merged account prefix from the displayName.
        displayName = displayName.replaceAll(CONST.REGEX.MERGED_ACCOUNT_PREFIX, '');
    }

    // If the displayName is not set by the user, the backend sets the displayName same as the login so
    // we need to remove the sms domain from the displayName if it is an sms login.
    if (Str.isSMSLogin(login) && displayName === login) {
        displayName = formatPhoneNumber(displayName);
    }

    if (shouldAddCurrentUserPostfix && !!displayName) {
        displayName = `${displayName} (${youAfterTranslation ?? temporaryYouTranslation})`;
    }

    if (passedPersonalDetails?.accountID === CONST.ACCOUNT_ID.CONCIERGE) {
        displayName = CONST.CONCIERGE_DISPLAY_NAME;
    }

    if (displayName) {
        return displayName;
    }

    if (defaultValue) {
        return defaultValue;
    }

    if (login) {
        if (Str.isSMSLogin(login)) {
            return formatPhoneNumber(login);
        }
        return login;
    }
    return shouldFallbackToHidden ? temporaryHiddenTranslation : '';
}

function getPersonalDetailsByID(accountID: number | undefined, personalDetailsList: OnyxEntry<PersonalDetailsList>): PersonalDetails | undefined {
    return accountID ? (personalDetailsList?.[accountID] ?? undefined) : undefined;
}

function getPersonalDetailsByIDs(accountIDs: number[] | undefined, personalDetails: OnyxEntry<PersonalDetailsList>): PersonalDetails[] {
    if (!accountIDs) {
        return [];
    }

    const result: PersonalDetails[] = [];
    for (const accountID of accountIDs) {
        const detail = getPersonalDetailsByID(accountID, personalDetails);
        if (!detail) {
            continue;
        }

        result.push(detail);
    }
    return result;
}

/** Single-account lookup without the allocations required by the plural helper. */
function getPersonalDetailForAccountID(accountID: number, personalDetails: OnyxInputOrEntry<PersonalDetailsList>): PersonalDetails | undefined {
    const cleanAccountID = Number(accountID);
    if (!personalDetails || !cleanAccountID) {
        return undefined;
    }

    const personalDetail: PersonalDetails = personalDetails[accountID] ?? {accountID: cleanAccountID};

    if (cleanAccountID === CONST.ACCOUNT_ID.CONCIERGE) {
        personalDetail.avatar = CONST.CONCIERGE_ICON_URL;
    }

    personalDetail.accountID = cleanAccountID;
    return personalDetail;
}

/**
 * Returns the personal details for an array of accountIDs
 * @returns keys of the object are emails, values are PersonalDetails objects.
 */
function getPersonalDetailsForAccountIDs(accountIDs: number[] | undefined, personalDetails: OnyxInputOrEntry<PersonalDetailsList>): SetNonNullable<PersonalDetailsList> {
    const personalDetailsForAccountIDs: SetNonNullable<PersonalDetailsList> = {};
    if (!personalDetails) {
        return personalDetailsForAccountIDs;
    }
    if (accountIDs) {
        for (const accountID of accountIDs) {
            const personalDetail = getPersonalDetailForAccountID(accountID, personalDetails);
            if (!personalDetail) {
                continue;
            }
            personalDetailsForAccountIDs[personalDetail.accountID] = personalDetail;
        }
    }
    return personalDetailsForAccountIDs;
}

function getPersonalDetailsListByIDs(accountIDs: Array<number | undefined> | undefined, personalDetails: OnyxEntry<PersonalDetailsList>): PersonalDetailsList {
    return (
        accountIDs?.reduce((acc, accountID) => {
            if (!accountID) {
                return acc;
            }
            const detail = personalDetails?.[accountID];
            if (!detail) {
                return acc;
            }
            acc[accountID] = detail;
            return acc;
        }, {} as PersonalDetailsList) ?? {}
    );
}

/**
 * Build a personal details list scoped to the given participant accountIDs. A participant that is missing from the
 * source list stays missing (mapped to `null`) so optimistic-account detection keeps the same semantics as the full list.
 */
function getParticipantsPersonalDetails(accountIDs: number[], personalDetails: OnyxEntry<PersonalDetailsList>): PersonalDetailsList {
    const result: PersonalDetailsList = {};
    for (const accountID of accountIDs) {
        result[accountID] = personalDetails?.[accountID] ?? null;
    }
    return result;
}

function getDisplayNameOrYou(displayName: string, accountID: number, currentUserAccountID: number, translate: LocalizedTranslate) {
    if (accountID === currentUserAccountID) {
        return translate('common.you');
    }
    return displayName;
}

function getPersonalDetailByEmail(email: string | undefined): PersonalDetails | undefined {
    return getPersonalDetailByLogin(email);
}

/**
 * Given a list of logins, find the associated personal detail and return related accountIDs.
 *
 * @param logins Array of user logins
 * @returns Array of accountIDs according to passed logins
 */
function getAccountIDsByLogins(logins: string[], personalDetailsByLogins?: PersonalDetailsByLogin): number[] {
    return logins.reduce<number[]>((foundAccountIDs, login) => {
        const currentDetail = personalDetailsByLogins ? personalDetailsByLogins[login] : getPersonalDetailByEmail(login);
        if (!currentDetail) {
            // generate an account ID because in this case the detail is probably new, so we don't have a real accountID yet
            foundAccountIDs.push(generateAccountID(login));
        } else {
            foundAccountIDs.push(Number(currentDetail.accountID));
        }
        return foundAccountIDs;
    }, []);
}

function getLoginByAccountID(accountID: number | undefined, personalDetails: OnyxEntry<PersonalDetailsList>): string | undefined {
    return accountID ? personalDetails?.[accountID]?.login : undefined;
}

/**
 * Given a list of accountIDs, find the associated personal detail and return related logins.
 *
 * @param accountIDs Array of user accountIDs
 * @param personalDetailsList Record of user personal details, indexed by user id
 * @returns Array of logins according to passed accountIDs
 */
function getLoginsByAccountIDs(accountIDs: number[] | undefined, personalDetailsList: OnyxEntry<PersonalDetailsList>): string[] {
    return (
        accountIDs?.reduce((foundLogins: string[], accountID) => {
            const currentLogin = getLoginByAccountID(accountID, personalDetailsList);
            if (currentLogin) {
                foundLogins.push(currentLogin);
            }
            return foundLogins;
        }, []) ?? []
    );
}

/**
 * Provided a set of invited logins and optimistic accountIDs. Returns the ones which are not known to the user i.e. they do not exist in the personalDetailsList.
 */
function getNewAccountIDsAndLogins(invitedEmailsToAccountIDs: InvitedEmailsToAccountIDs | undefined, personalDetailsList: OnyxEntry<PersonalDetailsList>) {
    return Object.entries(invitedEmailsToAccountIDs ?? {}).reduce(
        (acc, [login, accountID]) => {
            if (isEmptyObject(personalDetailsList?.[accountID])) {
                acc.newAccountIDs.push(accountID);
                acc.newLogins.push(addSMSDomainIfPhoneNumber(login));
            }
            return acc;
        },
        {newAccountIDs: [] as number[], newLogins: [] as string[]},
    );
}

type PersonalDetailsUpdate = Record<string, OnyxMergeInput<typeof ONYXKEYS.COLLECTION.PERSONAL_DETAILS> | undefined>;

// All writes are merges, keyed by accountID. One MERGE_COLLECTION applies one merge per account, and a null value removes that account.
function buildPersonalDetailsUpdate(personalDetails: PersonalDetailsUpdate): OnyxUpdate<typeof ONYXKEYS.COLLECTION.PERSONAL_DETAILS> {
    const value: Record<string, OnyxMergeInput<typeof ONYXKEYS.COLLECTION.PERSONAL_DETAILS>> = {};
    for (const [accountID, personalDetail] of Object.entries(personalDetails)) {
        if (personalDetail !== undefined) {
            value[getPersonalDetailsKey(accountID)] = personalDetail;
        }
    }
    return {
        onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
        key: ONYXKEYS.COLLECTION.PERSONAL_DETAILS,
        // Onyx types collection merges as non-null members, but applies a null member as a removal, which the cleanup updates rely on
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        value: value as OnyxMergeCollectionInput<typeof ONYXKEYS.COLLECTION.PERSONAL_DETAILS>,
    };
}

/**
 * Personal details, keyed by accountID, carried by Onyx updates in either the collection or the legacy single-key format.
 */
function getPersonalDetailsFromOnyxUpdates(onyxData?: ReadonlyArray<{key: unknown; value?: unknown}>): Record<string, unknown> {
    const personalDetails: Record<string, unknown> = {};
    const addPersonalDetail = (key: string, detail: unknown) => {
        const accountID = key.startsWith(ONYXKEYS.COLLECTION.PERSONAL_DETAILS) ? key.slice(ONYXKEYS.COLLECTION.PERSONAL_DETAILS.length) : key;
        const earlierDetail = personalDetails[accountID];
        // One response can update a person twice, and Onyx merges both, so fields that only the first update has are kept
        personalDetails[accountID] = isRecord(earlierDetail) && isRecord(detail) ? {...earlierDetail, ...detail} : detail;
    };

    for (const update of onyxData ?? []) {
        const key = String(update.key);
        if (key === ONYXKEYS.PERSONAL_DETAILS_LIST || key === ONYXKEYS.COLLECTION.PERSONAL_DETAILS) {
            if (!isRecord(update.value)) {
                continue;
            }
            for (const [entryKey, detail] of Object.entries(update.value)) {
                addPersonalDetail(entryKey, detail);
            }
        } else if (key.startsWith(ONYXKEYS.COLLECTION.PERSONAL_DETAILS)) {
            addPersonalDetail(key, update.value);
        }
    }
    return personalDetails;
}

/**
 * Extracts logins from personal details updates in Onyx data.
 */
function getLoginsFromOnyxUpdates(onyxData?: AnyOnyxUpdate[]): string[] {
    return Object.values(getPersonalDetailsFromOnyxUpdates(onyxData))
        .filter(isRecord)
        .map((detail) => detail.login)
        .filter((login): login is string => typeof login === 'string');
}

// The Onyx update produced by buildPersonalDetailsUpdate. Use it instead of naming the key in an OnyxUpdate generic.
type PersonalDetailsOnyxUpdate = ReturnType<typeof buildPersonalDetailsUpdate>;

/** Reads each accountID and value that a list of Onyx updates writes to the personal details list. */
function getPersonalDetailsEntriesFromOnyxUpdates(onyxUpdates: ReadonlyArray<{key: unknown; value?: unknown}> | undefined): Array<[number, unknown]> {
    return Object.entries(getPersonalDetailsFromOnyxUpdates(onyxUpdates))
        .map(([accountIDKey, personalDetail]): [number, unknown] => [Number(accountIDKey), personalDetail])
        .filter(([accountID]) => !!accountID);
}

/** Reads the login of each account whose personal details a list of Onyx updates sets, such as the ones a server response sends. */
function getLoginsByAccountIDFromOnyxUpdates(onyxUpdates: ReadonlyArray<{key: unknown; value?: unknown}> | undefined): Map<number, string> {
    const loginsByAccountID = new Map<number, string>();
    for (const [accountID, personalDetail] of getPersonalDetailsEntriesFromOnyxUpdates(onyxUpdates)) {
        if (isRecord(personalDetail) && typeof personalDetail.login === 'string') {
            loginsByAccountID.set(accountID, personalDetail.login);
        }
    }
    return loginsByAccountID;
}

/** Reads the accountIDs whose personal details a list of Onyx updates removes, such as the placeholder ones an invite drops once it succeeds. */
function getRemovedPersonalDetailsAccountIDsFromOnyxUpdates(onyxUpdates: ReadonlyArray<{key: unknown; value?: unknown}> | undefined): Set<number> {
    return new Set(
        getPersonalDetailsEntriesFromOnyxUpdates(onyxUpdates)
            .filter(([, personalDetail]) => personalDetail === null)
            .map(([accountID]) => accountID),
    );
}

/**
 * Given a list of logins and accountIDs, return Onyx data for users with no existing personal details stored. These users might be brand new or unknown.
 * They will have an "optimistic" accountID that must be cleaned up later.
 */
function getPersonalDetailsOnyxDataForOptimisticUsers(
    newLogins: string[],
    newAccountIDs: number[],
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
): OnyxData<typeof ONYXKEYS.COLLECTION.PERSONAL_DETAILS> {
    const personalDetailsNew: PersonalDetailsList = {};
    const personalDetailsCleanup: PersonalDetailsList = {};

    for (const [index, login] of newLogins.entries()) {
        const accountID = newAccountIDs.at(index) ?? -1;
        personalDetailsNew[accountID] = {
            login,
            accountID,
            avatar: getDefaultAvatarURL({accountID, accountEmail: login}),
            displayName: formatPhoneNumber(login),
            isOptimisticPersonalDetail: true,
        };

        /**
         * Cleanup the optimistic user to ensure it does not permanently persist.
         * This is done to prevent duplicate entries (upon success) since the BE will return other personal details with the correct account IDs.
         */
        personalDetailsCleanup[accountID] = null;
    }

    const optimisticData: PersonalDetailsOnyxUpdate[] = [buildPersonalDetailsUpdate(personalDetailsNew)];

    const finallyData: PersonalDetailsOnyxUpdate[] = [buildPersonalDetailsUpdate(personalDetailsCleanup)];

    return {
        optimisticData,
        finallyData,
    };
}

/**
 * Applies common formatting to each piece of an address
 *
 * @param piece - address piece to format
 * @returns - formatted piece
 */
function formatPiece(piece?: string): string {
    return piece ? `${piece}, ` : '';
}

/**
 *
 * @param street1 - street line 1
 * @param street2 - street line 2
 * @returns formatted street
 */
function getFormattedStreet(street1 = '', street2 = '') {
    return `${street1}\n${street2}`;
}

/**
 *
 * @param - formatted address
 * @returns [street1, street2]
 */
function getStreetLines(street = '') {
    const streets = street.split('\n');
    return [streets.at(0), streets.at(1)];
}

/**
 * Get the current address from addresses array
 *
 * @param privatePersonalDetails - details object
 * @returns - current address object
 */
function getCurrentAddress(privatePersonalDetails: OnyxEntry<PrivatePersonalDetails>): Address | undefined {
    const {addresses} = privatePersonalDetails ?? {};
    const currentAddress = addresses?.find((address) => address.current);
    return currentAddress ?? addresses?.[addresses.length - 1];
}

/**
 * Builds a PersonalDetailsForm snapshot from Onyx private details,
 * optionally layering draft values on top so in-progress edits win.
 */
function getPrivatePersonalDetailsFormValues(privatePersonalDetails: OnyxEntry<PrivatePersonalDetails>, draftValues?: PersonalDetailsForm | null): PersonalDetailsForm {
    const address = getCurrentAddress(privatePersonalDetails);
    const [street1, street2] = getStreetLines(address?.street);
    return {
        [INPUT_IDS.LEGAL_FIRST_NAME]: draftValues?.[INPUT_IDS.LEGAL_FIRST_NAME] ?? privatePersonalDetails?.legalFirstName ?? '',
        [INPUT_IDS.LEGAL_LAST_NAME]: draftValues?.[INPUT_IDS.LEGAL_LAST_NAME] ?? privatePersonalDetails?.legalLastName ?? '',
        [INPUT_IDS.DATE_OF_BIRTH]: draftValues?.[INPUT_IDS.DATE_OF_BIRTH] ?? privatePersonalDetails?.dob ?? '',
        [INPUT_IDS.PHONE_NUMBER]: draftValues?.[INPUT_IDS.PHONE_NUMBER] ?? privatePersonalDetails?.phoneNumber ?? '',
        [INPUT_IDS.ADDRESS_LINE_1]: draftValues?.[INPUT_IDS.ADDRESS_LINE_1] ?? street1 ?? '',
        [INPUT_IDS.ADDRESS_LINE_2]: draftValues?.[INPUT_IDS.ADDRESS_LINE_2] ?? address?.street2 ?? street2 ?? '',
        [INPUT_IDS.CITY]: draftValues?.[INPUT_IDS.CITY] ?? address?.city ?? '',
        [INPUT_IDS.STATE]: draftValues?.[INPUT_IDS.STATE] ?? address?.state ?? '',
        [INPUT_IDS.ZIP_POST_CODE]: draftValues?.[INPUT_IDS.ZIP_POST_CODE] ?? address?.zip ?? '',
        [INPUT_IDS.COUNTRY]: draftValues?.[INPUT_IDS.COUNTRY] ?? address?.country ?? '',
    };
}

/**
 * Formats an address object into an easily readable string
 *
 * @param privatePersonalDetails - details object
 * @returns - formatted address
 */
function getFormattedAddress(privatePersonalDetails: OnyxEntry<PrivatePersonalDetails>): string {
    const address = getCurrentAddress(privatePersonalDetails);
    const [street1, street2] = getStreetLines(address?.street);
    const formattedAddress =
        formatPiece(street1) + formatPiece(street2) + formatPiece(address?.city) + formatPiece(address?.state) + formatPiece(address?.zip) + formatPiece(address?.country);

    // Remove the last comma of the address
    return formattedAddress.trim().replaceAll(/,$/g, '');
}

/**
 * @param personalDetail - details object
 * @returns - The effective display name
 */
function getEffectiveDisplayName(formatPhoneNumber: LocaleContextProps['formatPhoneNumber'], personalDetail?: PersonalDetails): string | undefined {
    if (personalDetail) {
        return formatPhoneNumber(personalDetail?.login ?? '') || personalDetail.displayName;
    }

    return undefined;
}

/**
 * Creates a new displayName for a user based on passed personal details or login.
 */
function createDisplayName(
    login: string,
    passedPersonalDetails: Pick<PersonalDetails, 'firstName' | 'lastName'> | OnyxInputOrEntry<PersonalDetails>,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
): string {
    // If we have a number like +15857527441@expensify.sms then let's remove @expensify.sms and format it
    // so that the option looks cleaner in our UI.
    const userLogin = formatPhoneNumber(login);

    if (!passedPersonalDetails) {
        return userLogin;
    }

    const firstName = passedPersonalDetails.firstName ?? '';
    const lastName = passedPersonalDetails.lastName ?? '';
    const fullName = `${firstName} ${lastName}`.trim();

    // It's possible for fullName to be empty string, so we must use "||" to fallback to userLogin.
    return fullName || userLogin;
}

/**
 * Gets the first and last name from the user's personal details.
 * If the login is the same as the displayName, then they don't exist,
 * so we return empty strings instead.
 */
function extractFirstAndLastNameFromAvailableDetails({login, displayName, firstName, lastName}: PersonalDetails): FirstAndLastName {
    // It's possible for firstName to be empty string, so we must use "||" to consider lastName instead.

    if (firstName || lastName) {
        return {firstName: firstName ?? '', lastName: lastName ?? ''};
    }
    if (login && Str.removeSMSDomain(login) === displayName) {
        return {firstName: '', lastName: ''};
    }

    if (displayName) {
        const firstSpaceIndex = displayName.indexOf(' ');
        const lastSpaceIndex = displayName.lastIndexOf(' ');
        if (firstSpaceIndex === -1) {
            return {firstName: displayName, lastName: ''};
        }

        return {
            firstName: displayName.substring(0, firstSpaceIndex).trim(),
            lastName: displayName.substring(lastSpaceIndex).trim(),
        };
    }

    return {firstName: '', lastName: ''};
}

const getShortMentionIfFound = (displayText: string, userAccountID: string, currentUserPersonalDetails: OnyxEntry<PersonalDetails>, userLogin = '') => {
    // If the userAccountID does not exist, this is an email-based mention so the displayText must be an email.
    // If the userAccountID exists but userLogin is different from displayText, this means the displayText is either user display name, Hidden, or phone number, in which case we should return it as is.
    if (userAccountID && userLogin !== displayText) {
        return displayText;
    }

    // If the emails are not in the same private domain, we also return the displayText
    if (!areEmailsFromSamePrivateDomain(displayText, currentUserPersonalDetails?.login ?? '')) {
        return displayText;
    }

    // Otherwise, the emails must be of the same private domain, so we should remove the domain part
    return displayText.split('@').at(0);
};

/**
 * Gets the phone number to display for SMS logins
 */
const getPhoneNumber = (details: OnyxEntry<PersonalDetails>): string | undefined => {
    const {login = '', displayName = ''} = details ?? {};
    // If the user hasn't set a displayName, it is set to their phone number
    const parsedPhoneNumber = parsePhoneNumber(displayName);

    if (parsedPhoneNumber.possible) {
        return parsedPhoneNumber?.number?.e164;
    }

    // If the user has set a displayName, get the phone number from the SMS login
    return login ? Str.removeSMSDomain(login) : '';
};

/**
 * Checks whether any personal details are missing
 */
function arePersonalDetailsMissing(privatePersonalDetails: OnyxEntry<PrivatePersonalDetails>): boolean {
    return (
        !privatePersonalDetails?.legalFirstName ||
        !privatePersonalDetails?.legalLastName ||
        !privatePersonalDetails?.dob ||
        !privatePersonalDetails?.phoneNumber ||
        isEmptyObject(privatePersonalDetails?.addresses) ||
        privatePersonalDetails.addresses.length === 0
    );
}

/**
 * Checks whether the personal details required for Expensify Card flows (ship + reveal)
 * are missing. Stricter than {@link arePersonalDetailsMissing}: also requires individual
 * address sub-fields (street, city, zip, country) that the backend asserts on those
 * commands. Without this, a user whose `addresses[0]` exists but has empty fields would
 * skip the missing-details prompt and hit a backend error on submit.
 */
function areAddressAndPersonalDetailsMissing(privatePersonalDetails: OnyxEntry<PrivatePersonalDetails>): boolean {
    if (arePersonalDetailsMissing(privatePersonalDetails)) {
        return true;
    }
    const currentAddress = getCurrentAddress(privatePersonalDetails);
    // For US addresses the state is required; non-US addresses use a province (also stored under `state`) that only
    // recently became required, so legacy non-US users may not have it. This check backs the home/wallet "add details"
    // prompts, which intentionally ignore a missing state/province for non-US addresses so those legacy users aren't
    // flagged (the personal-details form still requires it when actually entering details).
    const isStateMissing = getCountryCode(currentAddress?.country) === CONST.COUNTRY.US && !currentAddress?.state;
    return !currentAddress?.street || !currentAddress?.city || isStateMissing || !currentAddress?.zip || !currentAddress?.country;
}

/**
 * Checks if the user has a legal first and last name.
 */
function areTravelPersonalDetailsMissing(privatePersonalDetails: OnyxEntry<PrivatePersonalDetails>): boolean {
    return !privatePersonalDetails?.legalFirstName || !privatePersonalDetails?.legalLastName;
}

export type {PersonalDetailsOnyxUpdate};

export {
    getPersonalDetailForAccountID,
    getPersonalDetailsByID,
    getPersonalDetailsByIDs,
    getPersonalDetailsForAccountIDs,
    getParticipantsPersonalDetails,
    getPersonalDetailsListByIDs,
    getDisplayNameOrYou,
    getPersonalDetailByEmail,
    getAccountIDsByLogins,
    getLoginsByAccountIDs,
    getPersonalDetailsOnyxDataForOptimisticUsers,
    getLoginsByAccountIDFromOnyxUpdates,
    getRemovedPersonalDetailsAccountIDsFromOnyxUpdates,
    getCurrentAddress,
    getFormattedAddress,
    getFormattedStreet,
    getPrivatePersonalDetailsFormValues,
    getStreetLines,
    getEffectiveDisplayName,
    createDisplayName,
    extractFirstAndLastNameFromAvailableDetails,
    getNewAccountIDsAndLogins,
    getShortMentionIfFound,
    getLoginByAccountID,
    getPhoneNumber,
    arePersonalDetailsMissing,
    areAddressAndPersonalDetailsMissing,
    areTravelPersonalDetailsMissing,
    temporaryGetDisplayNameOrDefault,
    buildPersonalDetailsUpdate,
    getLoginsFromOnyxUpdates,
    getPersonalDetailsFromOnyxUpdates,
};
