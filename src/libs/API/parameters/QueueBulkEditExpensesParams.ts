import type {SearchQueryString} from '@components/Search/types';

type QueueBulkEditExpensesParams = {
    /** Serialized search query describing every expense to edit, sent when "Select all" is checked so the backend can page through all matches */
    jsonQuery?: SearchQueryString;

    /** Comma-separated expenses the user ticked, sent instead of jsonQuery */
    transactionIDList?: string;

    /** ID of the bulk action record the backend updates as the edits finish */
    bulkActionID: string;

    /** Comma-separated expenses the user deselected after "Select all" */
    excludedTransactionIDList?: string;

    /** JSON object of the fields to set on every expense, out of merchant, comment, category, reimbursable and billable */
    changes: string;
};

export default QueueBulkEditExpensesParams;
