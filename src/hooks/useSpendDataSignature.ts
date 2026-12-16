import ONYXKEYS from '@src/ONYXKEYS';

import type {SpendDataSignature} from '@selectors/SpendDataSignature';

import {getSpendDataSignature, resetSpendDataSignatureBaseline} from '@selectors/SpendDataSignature';
import {useEffect} from 'react';

import useOnyxState from './useOnyxState';

let mountedConsumerCount = 0;

function useSpendDataSignature(): SpendDataSignature {
    useEffect(() => {
        mountedConsumerCount++;
        return () => {
            mountedConsumerCount--;
            // A screen swap runs the old consumer's cleanup before the new consumer's effect, so wait for that
            // effect before deciding nobody is left, or the new consumer would lose its baseline and miss a change.
            queueMicrotask(() => {
                if (mountedConsumerCount > 0) {
                    return;
                }
                resetSpendDataSignatureBaseline();
            });
        };
    }, []);

    return useOnyxState(
        (state) => getSpendDataSignature(state[ONYXKEYS.COLLECTION.TRANSACTION], state[ONYXKEYS.CARD_LIST], state[ONYXKEYS.SESSION]?.accountID),
        // The counters compare consecutive snapshots, so they must always follow live data, not a Search snapshot
        {shouldUseLiveData: true},
    );
}

export default useSpendDataSignature;
