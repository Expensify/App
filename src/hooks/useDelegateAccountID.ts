import {shouldReplaceLoginMatch} from '@libs/PersonalDetailsStore';

import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetails, PersonalDetailsList} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {delegateEmailSelector} from '@selectors/Account';

import useOnyx from './useOnyx';
import {useAllPersonalDetails} from './usePersonalDetails';

const accountIDByLoginSelector = (lowerEmail: string | undefined) => (personalDetails: OnyxEntry<PersonalDetailsList>) => {
    if (!lowerEmail || !personalDetails) {
        return undefined;
    }
    let match: PersonalDetails | undefined;
    for (const detail of Object.values(personalDetails)) {
        if (detail?.login?.toLowerCase() === lowerEmail && shouldReplaceLoginMatch(match)) {
            match = detail;
        }
    }
    return match?.accountID;
};

function useDelegateAccountID(): number | undefined {
    const [delegateEmail] = useOnyx(ONYXKEYS.ACCOUNT, {selector: delegateEmailSelector});
    const [accountID] = useAllPersonalDetails(accountIDByLoginSelector(delegateEmail?.toLowerCase()));

    return accountID;
}

export default useDelegateAccountID;
