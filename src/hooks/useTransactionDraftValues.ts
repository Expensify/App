import ONYXKEYS from '@src/ONYXKEYS';
import type Transaction from '@src/types/onyx/Transaction';

import {isExpenseFlowDraft} from '@selectors/TransactionDraft';

import useOnyx from './useOnyx';

function useTransactionDraftValues(): Transaction[] {
    const [drafts] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT);

    return Object.entries(drafts ?? {}).flatMap(([key, draft]) => (isExpenseFlowDraft(key, draft) ? [draft] : []));
}

export default useTransactionDraftValues;
