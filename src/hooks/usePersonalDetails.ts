/** Personal details reads for components, so nothing touches PERSONAL_DETAILS_LIST directly */
import ONYXKEYS from '@src/ONYXKEYS';
import {accountIDsForLoginsSelector, personalDetailsForLoginsSelector, personalDetailsListSelector, personalDetailsSelector} from '@src/selectors/PersonalDetails';
import type {PersonalDetails, PersonalDetailsList} from '@src/types/onyx';

import type {OnyxEntry, OnyxStateView, UseOnyxResult} from 'react-native-onyx';

// We need direct access to useOnyx from react-native-onyx to read the live personal details list instead of the search snapshot
// eslint-disable-next-line no-restricted-imports
import {useOnyx as useOnyxWithoutSnapshots} from 'react-native-onyx';

import useOnyx from './useOnyx';

const skipPersonalDetailsSelector = (): {value: unknown} | undefined => undefined;

// On Search, @hooks/useOnyx reads the snapshot, which is missing while it loads. The live list covers that gap.
function usePersonalDetailsByIDs(accountIDs: Array<number | undefined> | undefined): UseOnyxResult<PersonalDetailsList>;
function usePersonalDetailsByIDs<TReturn>(accountIDs: Array<number | undefined> | undefined, selector: (personalDetails: PersonalDetailsList) => TReturn): UseOnyxResult<TReturn>;
function usePersonalDetailsByIDs<TReturn>(accountIDs: Array<number | undefined> | undefined, selector?: (personalDetails: PersonalDetailsList) => TReturn) {
    // Wrapped so a missing list (undefined) differs from a selector that returns undefined, and Onyx still deep-compares the selector output
    const wrappedSelector = (personalDetailsList: OnyxEntry<PersonalDetailsList>) => {
        if (!personalDetailsList) {
            return undefined;
        }
        const personalDetails = personalDetailsListSelector(accountIDs)(personalDetailsList);
        return {value: selector ? selector(personalDetails) : personalDetails};
    };
    const [personalDetailsFromSnapshot, result] = useOnyx(ONYXKEYS.PERSONAL_DETAILS_LIST, {selector: wrappedSelector});
    // Off Search both reads hit the same live key, so the live one only selects while the first has nothing
    const hasPersonalDetailsFromSnapshot = !!personalDetailsFromSnapshot;
    const [livePersonalDetails, liveResult] = useOnyxWithoutSnapshots(ONYXKEYS.PERSONAL_DETAILS_LIST, {
        selector: hasPersonalDetailsFromSnapshot ? skipPersonalDetailsSelector : wrappedSelector,
    });
    if (personalDetailsFromSnapshot) {
        return [personalDetailsFromSnapshot.value, result];
    }
    if (livePersonalDetails) {
        return [livePersonalDetails.value, liveResult];
    }
    return [selector ? selector({}) : {}, result];
}

// Pass a selector when only part of the record is needed, so the caller doesn't re-render on the person's other fields
function usePersonalDetail(accountID: number | undefined): UseOnyxResult<PersonalDetails | undefined>;
function usePersonalDetail<TReturn>(accountID: number | undefined, selector: (personalDetail: PersonalDetails | undefined) => TReturn): UseOnyxResult<TReturn>;
function usePersonalDetail<TReturn>(accountID: number | undefined, selector?: (personalDetail: PersonalDetails | undefined) => TReturn) {
    const personalDetailSelector = (personalDetails: PersonalDetailsList) => {
        const personalDetail = personalDetailsSelector(accountID)(personalDetails);
        return selector ? selector(personalDetail) : personalDetail;
    };
    return usePersonalDetailsByIDs([accountID], personalDetailSelector);
}

// Re-renders on any account change, prefer usePersonalDetail/usePersonalDetailsByIDs when the accounts are known
function useAllPersonalDetails<TReturn>(selector: (value: PersonalDetailsList | undefined) => TReturn): UseOnyxResult<TReturn>;
function useAllPersonalDetails(selector?: (value: PersonalDetailsList | undefined) => PersonalDetailsList | undefined): UseOnyxResult<PersonalDetailsList | undefined>;
function useAllPersonalDetails<TReturn>(selector?: (value: PersonalDetailsList | undefined) => TReturn) {
    return useOnyx(ONYXKEYS.PERSONAL_DETAILS_LIST, {selector});
}

/** Keeps the personal details storage key here when a useOnyxState selector also depends on other keys. */
function selectPersonalDetailsFromState<TReturn>(state: OnyxStateView, selector: (value: OnyxEntry<PersonalDetailsList>) => TReturn): TReturn {
    return selector(state[ONYXKEYS.PERSONAL_DETAILS_LIST]);
}

// @hooks/useOnyx redirects this key to the search snapshot. Search surfaces need the live list.
function useAllPersonalDetailsWithoutSnapshots(): UseOnyxResult<PersonalDetailsList | undefined>;
function useAllPersonalDetailsWithoutSnapshots<TReturn>(selector: (value: PersonalDetailsList | undefined) => TReturn): UseOnyxResult<TReturn>;
function useAllPersonalDetailsWithoutSnapshots<TReturn>(selector?: (value: PersonalDetailsList | undefined) => TReturn) {
    return useOnyxWithoutSnapshots(ONYXKEYS.PERSONAL_DETAILS_LIST, {selector});
}

// Live list, so attendees on Search show current names and avatars like everywhere else
function usePersonalDetailsForLogins(logins: Array<string | undefined>) {
    return useAllPersonalDetailsWithoutSnapshots(personalDetailsForLoginsSelector(logins));
}

function useAccountIDsForLogins(logins: Array<string | undefined>) {
    return useAllPersonalDetailsWithoutSnapshots(accountIDsForLoginsSelector(logins));
}

export {
    usePersonalDetail,
    usePersonalDetailsByIDs,
    useAllPersonalDetails,
    useAllPersonalDetailsWithoutSnapshots,
    usePersonalDetailsForLogins,
    useAccountIDsForLogins,
    selectPersonalDetailsFromState,
};
