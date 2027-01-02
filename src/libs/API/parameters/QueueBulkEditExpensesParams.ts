import type {SearchQueryString} from '@components/Search/types';

type QueueBulkEditExpensesParams = {
    /** Serialized search query describing every expense to edit, so the backend can page through all matches instead of relying on a client-side list */
    jsonQuery: SearchQueryString;

    /** ID of the bulk action record the backend updates as the edits finish */
    bulkActionID: string;

    /** Comma-separated expenses the user deselected after "Select all" */
    excludedTransactionIDList: string;

    /** JSON object of the fields to set on every expense, out of merchant, comment, category, reimbursable and billable */
    changes: string;
};

export default QueueBulkEditExpensesParams;
