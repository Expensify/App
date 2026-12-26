import type {SearchQueryString} from '@components/Search/types';

type QueueBulkApproveReportsParams = {
    /** Serialized search query describing every report to approve, so the backend can page through all matches instead of relying on a client-side list */
    jsonQuery?: SearchQueryString;

    /** Comma-separated IDs of the selected reports to approve, sent instead of jsonQuery */
    reportIDList?: string;

    /** ID of the bulk action record the backend updates as the approvals finish */
    bulkActionID: string;
};

export default QueueBulkApproveReportsParams;
