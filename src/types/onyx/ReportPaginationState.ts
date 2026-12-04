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

    /**
     * Shared with the tab that requested the newest page. Failed and stale requests also set `settled`.
     * Only an accepted page supplies `newestActionID`. Cleanup sets `expiresAt` to one week after it first sees a settled result.
     */
    liveTailRequestResults?: Record<string, {settled?: boolean; newestActionID?: string; expiresAt?: number}>;
};

export default ReportPaginationState;
