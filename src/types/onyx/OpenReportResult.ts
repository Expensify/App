/** Model of the result the leader tab records for an OpenReport opened on a linked message */
type OpenReportResult = {
    /** Random ID of the OpenReport request this result belongs to */
    id: string;

    /** When the request was created, in milliseconds since the epoch, so results nobody picked up can expire */
    created: number;

    /** Whether the request failed */
    hasFailed?: boolean;
};

export default OpenReportResult;
