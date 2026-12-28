import Log from '@libs/Log';
import {getPersonalDetailsKey} from '@libs/PersonalDetailsCollection';
import readOnceOnyxValue from '@libs/readOnceOnyxValue';

import ONYXKEYS from '@src/ONYXKEYS';

import type {OnyxMergeCollectionInput} from 'react-native-onyx';

import {fastMerge} from 'expensify-common';
import Onyx from 'react-native-onyx';

/**
 * Personal details moved from the single `personalDetailsList` key to the `personalDetails_` collection. ReconnectApp only
 * sends what changed, so a client upgrading with a cached list would otherwise miss everyone who didn't change.
 *
 * The server can still send the old key after this runs, so a stored flag marks the copy as done. Without it, a later launch
 * could bring back people who were removed from the collection since.
 */
export default async function MovePersonalDetailsListToCollection(): Promise<void> {
    if (await readOnceOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST_MIGRATED)) {
        return;
    }

    const [personalDetailsList, personalDetailsCollection] = await Promise.all([readOnceOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST), readOnceOnyxValue(ONYXKEYS.COLLECTION.PERSONAL_DETAILS)]);

    const personalDetailsToStore: OnyxMergeCollectionInput<typeof ONYXKEYS.COLLECTION.PERSONAL_DETAILS> = {};
    for (const [accountID, personalDetail] of Object.entries(personalDetailsList ?? {})) {
        if (!personalDetail) {
            continue;
        }
        const key = getPersonalDetailsKey(accountID);
        // A push notification can update the collection before the app is first opened. What it wrote is newer than the list, but it can be only
        // some of the person's fields, so the list fills in the rest.
        personalDetailsToStore[key] = fastMerge(personalDetail, personalDetailsCollection?.[key] ?? {}, true);
    }

    // The copy finishes before the list is removed, so a launch interrupted in between copies again instead of losing people.
    // A migration runs before the app starts, so it writes to Onyx directly instead of through an action
    // eslint-disable-next-line rulesdir/prefer-actions-set-data
    await Onyx.mergeCollection(ONYXKEYS.COLLECTION.PERSONAL_DETAILS, personalDetailsToStore);
    await Onyx.multiSet({[ONYXKEYS.PERSONAL_DETAILS_LIST]: null, [ONYXKEYS.PERSONAL_DETAILS_LIST_MIGRATED]: true});
    Log.info(`[Migrate Onyx] Ran MovePersonalDetailsListToCollection migration on ${Object.keys(personalDetailsToStore).length} personal details`);
}
