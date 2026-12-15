/**
 * Session-scoped loading state for a single report.
 *
 * Transient by nature: describes in-flight API work and error conditions.
 * Kept in a separate Onyx key (and registered RAM-only) so that routine
 * loading-flag flips during pagination/warm-nav don't broadcast to every
 * subscriber of report-level business state.
 */
type ReportLoadingState = {
    /** Whether the user has successfully opened a report at least once in this session */
    hasOnceLoadedReportActions?: boolean;

    isLoadingNewerReportActions?: boolean;
    hasLoadingNewerReportActionsError?: boolean;
    isLoadingOlderReportActions?: boolean;
    hasLoadingOlderReportActionsError?: boolean;

    /** Flag to check if the initial report actions fetch is in flight */
    isLoadingInitialReportActions?: boolean;

    /** Whether a support-ticket creation request is in flight in this session */
    isCreatingSupportTicket?: boolean;

    /** Whether participants private notes are being currently loaded */
    isLoadingPrivateNotes?: boolean;

    /** Whether the report's history and upcoming steps are being loaded */
    isLoadingReportStatus?: boolean;

    /** Whether a search-row action (hold/pay/approve) is in flight */
    isActionLoading?: boolean;

    /** The newest action of the newest page that an accepted response fetched in this session */
    confirmedNewestReportActionID?: string;

    /** IDs of accepted responses whose page is rebuilt once a buffered collection replacement lands */
    acceptedPageRebuilds?: Record<string, boolean>;

    /** In-flight and failed export retries, keyed by the workspace alert's action ID. */
    exportRetryByActionID?: Record<string, {isLoading: boolean; hasError: boolean}>;
};

export default ReportLoadingState;
