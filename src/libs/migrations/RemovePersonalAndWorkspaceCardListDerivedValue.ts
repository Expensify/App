/* eslint-disable @typescript-eslint/no-deprecated -- removing the old personal and workspace card list is this file's entire purpose */
import Log from '@libs/Log';
import readOnceOnyxValue from '@libs/readOnceOnyxValue';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

/**
 * The personal and workspace card list used to be a derived value written to disk, holding every card the user can see.
 * Nothing reads it anymore, so the stored copy is deleted instead of staying on the device until sign-out.
 */
export default async function RemovePersonalAndWorkspaceCardListDerivedValue(): Promise<void> {
    if ((await readOnceOnyxValue(ONYXKEYS.LEGACY_PERSONAL_AND_WORKSPACE_CARD_LIST)) === undefined) {
        return;
    }
    await Onyx.multiSet({[ONYXKEYS.LEGACY_PERSONAL_AND_WORKSPACE_CARD_LIST]: null});
    Log.info('[Migrate Onyx] Ran RemovePersonalAndWorkspaceCardListDerivedValue migration');
}
