import Log from '@libs/Log';

import type {OnyxKey} from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

// The derived value behind this key is gone, so the key is no longer part of OnyxKey
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the key only needs to name the stored value so it can be removed
const RETIRED_CARD_LIST_KEY = 'nonPersonalAndWorkspaceCardList' as OnyxKey;

/**
 * Devices that ran the old derived value still store the merged card list. Nothing reads it anymore, but Onyx still
 * loads it at startup and a masked state export would include its card fields, so it's removed once.
 */
export default async function RemoveNonPersonalAndWorkspaceCardList(): Promise<void> {
    // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the retired key is not in OnyxKey anymore, and it was never a Search snapshot key
    if ((await Onyx.get(RETIRED_CARD_LIST_KEY)) === undefined) {
        return;
    }

    // A migration runs before the app starts, so it writes to Onyx directly instead of through an action
    // eslint-disable-next-line rulesdir/prefer-actions-set-data
    await Onyx.set(RETIRED_CARD_LIST_KEY, null);
    Log.info('[Migrate Onyx] Ran RemoveNonPersonalAndWorkspaceCardList migration');
}
