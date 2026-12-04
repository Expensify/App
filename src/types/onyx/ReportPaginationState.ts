/** The result of an OpenReport request for the newest page, shared with the tab that sent it */
type LiveTailRequestResult = {
    /** Whether the request finished. Failed and stale requests settle too. */
    settled?: boolean;

    /** The newest action of the page. Only an accepted page sets it. */
    newestActionID?: string;

    /** Whether the page was skipped during a buffered collection replacement, so the caller should send the request again */
    shouldRetry?: boolean;

    /** When cleanup removes the result, in epoch milliseconds. Cleanup sets it to one week after it first sees a settled result. */
    expiresAt?: number;
};

/**
 * Pagination cursors for a single report's action list.
 *
 * Kept separate from business metadata because cursors are rewritten on every
 * paginated fetch (via the Pagination middleware) and have no bearing on
 * any report-level UI state other than the paginator itself.
 */
type ReportPaginationState = {
    /** The newest report action ID from the last pagination response (excludes Pusher-delivered actions) */
    newestFetchedReportActionID?: string;

    /** The oldest report action ID from the last pagination response, used as advancing cursor for backfill */
    oldestFetchedReportActionID?: string;

    /** Results of newest-page requests, keyed by the request ID the sending tab generated */
    liveTailRequestResults?: Record<string, LiveTailRequestResult>;
};

export default ReportPaginationState;
