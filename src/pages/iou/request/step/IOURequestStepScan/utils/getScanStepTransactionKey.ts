import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {shouldUseTransactionDraft} from '@libs/IOUUtils';

import CONST from '@src/CONST';
import type {IOUAction, IOUType} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

/* Picks the Onyx key of the expense the Scan step works on, so its parts that read the whole expense agree on which one it is. */

/** Onyx key of a saved expense, an expense draft or a split expense draft */
type ScanTransactionKey =
    | `${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}`
    | `${typeof ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${string}`
    | `${typeof ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${string}`;

/**
 * Gets the Onyx key of the expense the Scan step works on. It picks the same expense `withFullTransactionOrNotFound` gives the
 * other money request steps, so the Scan step and the parts of it that read the full expense agree on which one it is.
 */
function getScanStepTransactionKey(action: IOUAction | undefined, iouType: IOUType | undefined, transactionID: string | undefined): ScanTransactionKey {
    // An empty action or type counts as missing, as it does in withFullTransactionOrNotFound
    const userAction = action || CONST.IOU.ACTION.CREATE;
    const userType = iouType || CONST.IOU.TYPE.CREATE;
    const onyxID = getNonEmptyStringOnyxID(transactionID);

    if (!shouldUseTransactionDraft(userAction, userType)) {
        return `${ONYXKEYS.COLLECTION.TRANSACTION}${onyxID}`;
    }
    if (userType === CONST.IOU.TYPE.SPLIT_EXPENSE) {
        return `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${onyxID}`;
    }
    return `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${onyxID}`;
}

export default getScanStepTransactionKey;
export type {ScanTransactionKey};
