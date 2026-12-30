import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type Transaction from '@src/types/onyx/Transaction';

import useOnyx from './useOnyx';

function useTransactionDraftValues(): Array<Transaction | null | undefined> {
    const [drafts] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT);

    // Bulk edit keeps its pending values in a draft as well, but that draft isn't an expense being created. It is matched
    // by key because a draft that was only merged into has no transactionID.
    return Object.entries(drafts ?? {})
        .filter(([key]) => key !== `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID}`)
        .map(([, draft]) => draft);
}

export default useTransactionDraftValues;
