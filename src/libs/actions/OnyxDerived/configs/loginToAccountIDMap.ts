import {getPersonalDetailsKey} from '@libs/PersonalDetailsCollection';

import createOnyxDerivedValueConfig from '@userActions/OnyxDerived/createOnyxDerivedValueConfig';

import ONYXKEYS from '@src/ONYXKEYS';
import type {LoginToAccountIDMapDerivedValue} from '@src/types/onyx';

import {shallowEqual} from 'fast-equals';

/**
 * Derives a map of login (lowercased) -> accountID from the personal details collection.
 *
 * This is the reactive, persisted replacement for the imperative `emailToPersonalDetailsCache`
 * login lookup that was built via `Onyx.connect` in `PersonalDetailsUtils` (see issue #66391).
 * Keys are lowercased since logins/emails are case-insensitive, matching the previous cache behavior.
 */
export default createOnyxDerivedValueConfig({
    key: ONYXKEYS.DERIVED.LOGIN_TO_ACCOUNT_ID_MAP,
    dependencies: [ONYXKEYS.COLLECTION.PERSONAL_DETAILS],
    compute: ([personalDetailsCollection], {currentValue}) => {
        if (!personalDetailsCollection) {
            return {};
        }

        const loginToAccountIDMap: LoginToAccountIDMapDerivedValue = {};
        for (const personalDetails of Object.values(personalDetailsCollection)) {
            if (!personalDetails?.login) {
                continue;
            }
            const login = personalDetails.login.toLowerCase();
            const existingAccountID = loginToAccountIDMap[login];
            const existingDetail = existingAccountID === undefined ? undefined : personalDetailsCollection[getPersonalDetailsKey(existingAccountID)];
            if (!existingDetail || existingDetail.isClosed || existingDetail.isOptimisticPersonalDetail) {
                loginToAccountIDMap[login] = personalDetails.accountID;
            }
        }
        return currentValue && shallowEqual(currentValue, loginToAccountIDMap) ? currentValue : loginToAccountIDMap;
    },
});
