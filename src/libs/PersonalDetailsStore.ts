/** Personal details for non-React callers, and the one place the coming Onyx-collection reshape has to land */
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetails, PersonalDetailsList} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import {toPersonalDetailsList} from './PersonalDetailsCollection';

let allPersonalDetails: PersonalDetailsList = {};
let loginToPersonalDetails: Record<string, PersonalDetails> = {};
let accountIDToName: Record<string, string> = {};
let allLogins: string[] = [];

// Cleanup callers must wait for the initial read before treating an absent record as already removed.
let resolvePersonalDetailsHydration!: () => void;
const personalDetailsHydrationPromise = new Promise<void>((resolve) => {
    resolvePersonalDetailsHydration = resolve;
});

const personalDetailsListeners = new Set<() => void>();

// A login can also belong to a closed account or an optimistic placeholder, and the live account must win over both.
function shouldReplaceLoginMatch(existing: PersonalDetails | undefined): boolean {
    return !existing || !!existing.isClosed || !!existing.isOptimisticPersonalDetail;
}

function buildLoginMapping(personalDetailsList: PersonalDetailsList): Record<string, PersonalDetails> {
    const mapping: Record<string, PersonalDetails> = {};
    for (const personalDetail of Object.values(personalDetailsList)) {
        if (!personalDetail?.login) {
            continue;
        }
        const login = personalDetail.login.toLowerCase();
        if (shouldReplaceLoginMatch(mapping[login])) {
            mapping[login] = personalDetail;
        }
    }
    return mapping;
}

// Only sanctioned connectWithoutView for personal details, don't add another: React uses @hooks/usePersonalDetails, everything else uses this store
Onyx.connectWithoutView({
    key: ONYXKEYS.COLLECTION.PERSONAL_DETAILS,
    callback: (value) => {
        allPersonalDetails = toPersonalDetailsList(value) ?? {};
        loginToPersonalDetails = buildLoginMapping(allPersonalDetails);
        accountIDToName = {};
        for (const personalDetail of Object.values(allPersonalDetails)) {
            if (personalDetail) {
                accountIDToName[personalDetail.accountID] = personalDetail.login ?? personalDetail.displayName ?? '';
            }
        }
        allLogins = Object.values(allPersonalDetails).map((personalDetail) => personalDetail?.login ?? '');
        resolvePersonalDetailsHydration();
        for (const listener of personalDetailsListeners) {
            listener();
        }
    },
});

function getAllPersonalDetails(): PersonalDetailsList {
    return allPersonalDetails;
}

function getPersonalDetail(accountID: number | undefined): PersonalDetails | undefined {
    return accountID ? (allPersonalDetails[accountID] ?? undefined) : undefined;
}

function getPersonalDetailByLogin(login: string | undefined): PersonalDetails | undefined {
    if (!login) {
        return undefined;
    }
    return loginToPersonalDetails[login.toLowerCase()];
}

// Login, falling back to display name, per accountID, in the shape ExpensiMark expects for mentions
function getAccountIDToNameMap(): Record<string, string> {
    return accountIDToName;
}

// Every known login, in the shape `addDomainToShortMention` expects
function getAllPersonalDetailLogins(): string[] {
    return allLogins;
}

// For non-React code that must act once a personal detail arrives, since it cannot add its own connection. Returns the
// unsubscribe function.
function subscribeToPersonalDetails(listener: () => void): () => void {
    personalDetailsListeners.add(listener);
    return () => {
        personalDetailsListeners.delete(listener);
    };
}

export {
    getAllPersonalDetails,
    getPersonalDetail,
    getPersonalDetailByLogin,
    getAccountIDToNameMap,
    getAllPersonalDetailLogins,
    personalDetailsHydrationPromise,
    shouldReplaceLoginMatch,
    subscribeToPersonalDetails,
};
