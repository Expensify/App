import type {SearchQueryString} from '@components/Search/types';

type QueueBulkDeleteExpensesParams = {
    /** Serialized search query describing every expense to delete, sent when "Select all" is checked so the backend can page through all matches */
    jsonQuery?: SearchQueryString;

    /** Comma-separated expenses the user ticked, sent instead of jsonQuery */
    transactionIDList?: string;

    /** ID of the bulk action record the backend updates as the deletes finish */
    bulkActionID: string;

    /** Comma-separated expenses the user deselected after "Select all" */
    excludedTransactionIDList?: string;
};

export default QueueBulkDeleteExpensesParams;
