/** Personal details for non-React callers, and the one place the coming Onyx-collection reshape has to land */
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetails, PersonalDetailsList} from '@src/types/onyx';

import type {OnyxStateView} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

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

function buildLoginMapping(personalDetailsList: PersonalDetailsList): Record<string, PersonalDetails> {
    const mapping: Record<string, PersonalDetails> = {};
    for (const personalDetail of Object.values(personalDetailsList)) {
        if (!personalDetail?.login) {
            continue;
        }
        const login = personalDetail.login.toLowerCase();
        const existing = mapping[login];
        if (!existing || existing.isClosed || existing.isOptimisticPersonalDetail) {
            mapping[login] = personalDetail;
        }
    }
    return mapping;
}

// Only sanctioned connectWithoutView for personal details, don't add another: React uses @hooks/usePersonalDetails, everything else uses this store
Onyx.connectWithoutView({
    key: ONYXKEYS.PERSONAL_DETAILS_LIST,
    callback: (value) => {
        allPersonalDetails = value ?? {};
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

/** Read through the selector's snapshot so Onyx records the dependency. */
function selectPersonalDetails(state: OnyxStateView): PersonalDetailsList | undefined {
    return state[ONYXKEYS.PERSONAL_DETAILS_LIST];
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
    selectPersonalDetails,
    subscribeToPersonalDetails,
};
