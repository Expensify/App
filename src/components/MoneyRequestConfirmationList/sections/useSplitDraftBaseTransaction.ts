import useOnyx from '@hooks/useOnyx';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

/**
 * Resolves the transaction a split draft write should start from: the split draft when one exists, or the saved
 * transaction when the draft hasn't been created yet.
 *
 * `setDraftSplitTransaction` does not fall back to the saved transaction. When it receives `undefined` it
 * merges `null`, which clears the draft, so every caller has to resolve the base transaction first.
 */
function getSplitDraftBaseTransaction(splitDraftTransaction: OnyxEntry<Transaction>, savedTransaction: OnyxEntry<Transaction>): OnyxEntry<Transaction> {
    return !isEmptyObject(splitDraftTransaction) ? splitDraftTransaction : savedTransaction;
}

function useSplitDraftBaseTransaction(transactionID: string | undefined) {
    const [splitDraftTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`);
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);

    return {splitDraftTransaction, baseTransaction: getSplitDraftBaseTransaction(splitDraftTransaction, transaction)};
}

export default useSplitDraftBaseTransaction;
export {getSplitDraftBaseTransaction};
