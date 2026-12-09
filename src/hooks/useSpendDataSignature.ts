import ONYXKEYS from '@src/ONYXKEYS';

import type {SpendDataSignature} from '@selectors/SpendDataSignature';

import {getSpendDataSignature} from '@selectors/SpendDataSignature';

import useOnyxState from './useOnyxState';

/** Returns counters that move when a local expense change means the Home and Insights snapshots are out of date. */
function useSpendDataSignature(): SpendDataSignature {
    return useOnyxState(
        (state) => getSpendDataSignature(state[ONYXKEYS.COLLECTION.TRANSACTION], state[ONYXKEYS.CARD_LIST], state[ONYXKEYS.SESSION]?.accountID),
        // The counters compare consecutive snapshots, so they must always follow live data, not a Search snapshot
        {shouldUseLiveData: true},
    );
}

export default useSpendDataSignature;
