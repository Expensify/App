import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type Transaction from '@src/types/onyx/Transaction';

import useOnyx from './useOnyx';

function useTransactionDraftValues(): Array<Transaction | null | undefined> {
    const [drafts] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT);

    // Bulk edit keeps its pending values in a draft as well, but that draft isn't an expense being created
    return Object.values(drafts ?? {}).filter((draft) => draft?.transactionID !== CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID);
}

export default useTransactionDraftValues;
