import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';

import {isEmailPublicDomain} from '@libs/LoginUtils';
import {
    getLoginByAccountID,
    getLoginsByAccountIDs,
    getNewAccountIDsAndLogins,
    getPersonalDetailsByID,
    getPersonalDetailsListByIDs,
    getPersonalDetailsByIDs,
    temporaryGetDisplayNameOrDefault,
} from '@libs/PersonalDetailsUtils';

import CONST from '@src/CONST';
import type {InvitedEmailsToAccountIDs, PersonalDetails, PersonalDetailsList, Report} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

import {Str} from 'expensify-common';

const personalDetailsSelector = (accountID: number | undefined) => (personalDetailsList: OnyxEntry<PersonalDetailsList>) => getPersonalDetailsByID(accountID, personalDetailsList);

const multiPersonalDetailsSelector = (accountIDs: number[] | undefined) => (personalDetails: OnyxEntry<PersonalDetailsList>) => getPersonalDetailsByIDs(accountIDs, personalDetails);

const personalDetailsListSelector = (accountIDs: Array<number | undefined> | undefined) => (personalDetailsList: OnyxEntry<PersonalDetailsList>) =>
    getPersonalDetailsListByIDs(accountIDs, personalDetailsList);

const personalDetailsLoginSelector = (accountID: number | undefined) => (personalDetailsList: OnyxEntry<PersonalDetailsList>) => getLoginByAccountID(accountID, personalDetailsList);

/**
 * Logins a short mention can resolve to: `@name` only matches `name@<current user's private domain>`. Phone logins are kept for
 * addDomainToShortMention's phone branch. A subscriber then skips writes that add or change anyone else.
 */
const shortMentionLoginsSelector =
    (currentUserLogin: string) =>
    (personalDetailsList: OnyxEntry<PersonalDetailsList>): string[] => {
        const userEmailDomain = isEmailPublicDomain(currentUserLogin) ? '' : Str.extractEmailDomain(currentUserLogin);
        const logins: string[] = [];
        for (const personalDetail of Object.values(personalDetailsList ?? {})) {
            const login = personalDetail?.login;
            if (!login) {
                continue;
            }
            const isOnUserDomain = !!userEmailDomain && login.endsWith(`@${userEmailDomain}`);
            const isPhoneLogin = login.endsWith(CONST.SMS.DOMAIN) || (!login.includes('@') && Str.isValidE164Phone(login));
            if (isOnUserDomain || isPhoneLogin) {
                logins.push(login);
            }
        }
        return logins;
    };

const personalDetailsLoginsSelector = (accountIDs: number[] | undefined) => (personalDetailsList: OnyxEntry<PersonalDetailsList>) => getLoginsByAccountIDs(accountIDs, personalDetailsList);

type DisplayDetails = Pick<PersonalDetails, 'accountID' | 'displayName' | 'login' | 'avatar'>;

/**
 * Creates a selector returning only the display details (name, login, avatar) of the given accounts,
 * so subscribers don't re-render when anything else in the personal details list changes.
 */
const createDisplayDetailsByAccountIDsSelector =
    (accountIDs: number[]) =>
    (personalDetailsList: OnyxEntry<PersonalDetailsList>): Record<number, DisplayDetails> => {
        const result: Record<number, DisplayDetails> = {};
        for (const accountID of accountIDs) {
            const detail = personalDetailsList?.[accountID];
            if (!detail) {
                continue;
            }
            result[accountID] = {
                accountID: detail.accountID,
                displayName: detail.displayName,
                login: detail.login,
                avatar: detail.avatar,
            };
        }
        return result;
    };

const doesPersonalDetailExistSelector =
    (accountID: number | undefined) =>
    (personalDetailsList: OnyxEntry<PersonalDetailsList>): boolean =>
        accountID !== undefined && !!personalDetailsList?.[accountID];

const accountIDToLoginSelector = (reportsToArchive: Report[]) => (personalDetailsList: OnyxEntry<PersonalDetailsList>) => {
    const map: Record<number, string> = {};
    for (const report of reportsToArchive) {
        const {ownerAccountID} = report;
        if (ownerAccountID && ownerAccountID !== CONST.POLICY.OWNER_ACCOUNT_ID_FAKE && personalDetailsList?.[ownerAccountID]?.login) {
            map[ownerAccountID] = personalDetailsList[ownerAccountID].login;
        }
    }
    return map;
};

function isPersonalDetailOptimistic(personalDetail: PersonalDetails | null | undefined): boolean {
    return isEmptyObject(personalDetail) || !!personalDetail?.isOptimisticPersonalDetail;
}

/**
 * Returns only the personal details that were created optimistically. The optimistic set is tiny compared to the whole
 * personal details list, so subscribers using it don't re-render every time an unrelated (server-backed) detail changes.
 */
const optimisticPersonalDetailsSelector = (personalDetailsList: OnyxEntry<PersonalDetailsList>): PersonalDetailsList => {
    const optimisticPersonalDetails: PersonalDetailsList = {};
    for (const [accountID, personalDetail] of Object.entries(personalDetailsList ?? {})) {
        if (!personalDetail?.isOptimisticPersonalDetail) {
            continue;
        }
        optimisticPersonalDetails[accountID] = personalDetail;
    }
    return optimisticPersonalDetails;
};

type PersonalDetailsForLogin = Pick<PersonalDetails, 'accountID' | 'displayName' | 'avatar'>;

const personalDetailsByLoginCache = new WeakMap<PersonalDetailsList, Map<string, PersonalDetails>>();

/**
 * Indexes personal details by lowercased login. When two accounts share a login, a closed or optimistic one loses to the other.
 * Only walks the values, so it works whether the list is keyed by accountID or by collection member key.
 * Cached on the list reference, so every Search row that reads it after the same write shares one build.
 */
function getPersonalDetailsByLogin(personalDetailsList: PersonalDetailsList): Map<string, PersonalDetails> {
    const cachedPersonalDetailsByLogin = personalDetailsByLoginCache.get(personalDetailsList);
    if (cachedPersonalDetailsByLogin) {
        return cachedPersonalDetailsByLogin;
    }

    const personalDetailsByLogin = new Map<string, PersonalDetails>();
    for (const personalDetails of Object.values(personalDetailsList)) {
        if (!personalDetails?.login) {
            continue;
        }
        const login = personalDetails.login.toLowerCase();
        const existingPersonalDetails = personalDetailsByLogin.get(login);
        if (!existingPersonalDetails || existingPersonalDetails.isClosed || existingPersonalDetails.isOptimisticPersonalDetail) {
            personalDetailsByLogin.set(login, personalDetails);
        }
    }
    personalDetailsByLoginCache.set(personalDetailsList, personalDetailsByLogin);
    return personalDetailsByLogin;
}

/** Selects the accountID, display name and avatar of each login, in order, so a write that doesn't touch these people selects an equal array */
const personalDetailsForLoginsSelector =
    (logins: Array<string | undefined>) =>
    (personalDetailsList: OnyxEntry<PersonalDetailsList>): Array<PersonalDetailsForLogin | undefined> => {
        const personalDetailsByLogin = personalDetailsList ? getPersonalDetailsByLogin(personalDetailsList) : undefined;
        return logins.map((login) => {
            const personalDetails = login ? personalDetailsByLogin?.get(login) : undefined;
            return personalDetails && {accountID: personalDetails.accountID, displayName: personalDetails.displayName, avatar: personalDetails.avatar};
        });
    };

/** Selects only the accountID of each login, in order, so a rename or avatar change selects an equal array */
const accountIDsForLoginsSelector =
    (logins: Array<string | undefined>) =>
    (personalDetailsList: OnyxEntry<PersonalDetailsList>): Array<number | undefined> => {
        const personalDetailsByLogin = personalDetailsList ? getPersonalDetailsByLogin(personalDetailsList) : undefined;
        return logins.map((login) => (login ? personalDetailsByLogin?.get(login)?.accountID : undefined));
    };

const newAccountIDsAndLoginsSelector = (invitedEmailsToAccountIDs: InvitedEmailsToAccountIDs | undefined) => (personalDetailsList: OnyxEntry<PersonalDetailsList>) =>
    getNewAccountIDsAndLogins(invitedEmailsToAccountIDs, personalDetailsList);

const displayNameSelector = (personalDetails: PersonalDetails | undefined) => personalDetails?.displayName;

const accountIDSelector = (personalDetails: PersonalDetails | undefined) => personalDetails?.accountID;

const loginSelector = (personalDetails: PersonalDetails | undefined) => personalDetails?.login;

const loginListSelector = (personalDetailsList: PersonalDetailsList): PersonalDetailsList => {
    const loginList: PersonalDetailsList = {};
    for (const [accountID, personalDetails] of Object.entries(personalDetailsList)) {
        if (!personalDetails) {
            continue;
        }
        loginList[accountID] = {accountID: personalDetails.accountID, login: personalDetails.login};
    }
    return loginList;
};

const avatarStyleColorSelector = (personalDetails: PersonalDetails | undefined) => personalDetails?.avatarStyle?.color;

const doesPersonalDetailExist = (personalDetails: PersonalDetails | undefined) => !!personalDetails;

const firstNameSelector = (personalDetails: PersonalDetails | undefined) => (personalDetails?.firstName?.trim() ? personalDetails.firstName : undefined);

const displayNameOrDefaultSelector = (translate: LocalizedTranslate, formatPhoneNumber: LocaleContextProps['formatPhoneNumber']) => (personalDetails: PersonalDetails | undefined) =>
    temporaryGetDisplayNameOrDefault({passedPersonalDetails: personalDetails, translate, formatPhoneNumber});

export {
    avatarStyleColorSelector,
    personalDetailsSelector,
    multiPersonalDetailsSelector,
    personalDetailsListSelector,
    personalDetailsLoginSelector,
    personalDetailsLoginsSelector,
    shortMentionLoginsSelector,
    doesPersonalDetailExistSelector,
    accountIDToLoginSelector,
    isPersonalDetailOptimistic,
    optimisticPersonalDetailsSelector,
    personalDetailsForLoginsSelector,
    accountIDsForLoginsSelector,
    createDisplayDetailsByAccountIDsSelector,
    newAccountIDsAndLoginsSelector,
    displayNameSelector,
    accountIDSelector,
    loginSelector,
    loginListSelector,
    firstNameSelector,
    displayNameOrDefaultSelector,
    doesPersonalDetailExist,
};

export type {PersonalDetailsForLogin};
