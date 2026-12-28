import type {SearchQueryString} from '@components/Search/types';

type QueueBulkDeleteReportsParams = {
    /** Serialized search query describing every report to delete, sent when "Select all" is checked so the backend can page through all matches */
    jsonQuery?: SearchQueryString;

    /** Comma-separated reports the user ticked, sent instead of jsonQuery */
    reportIDList?: string;

    /** ID of the bulk action record the backend updates as the deletes finish */
    bulkActionID: string;
};

export default QueueBulkDeleteReportsParams;
