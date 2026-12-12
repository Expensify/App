/** Identifies feedback started after a report workflow's guards have passed. */
type ReportActionAttempt = {
    reportID: string;
    reportActionID: string;
    /** Skew-adjusted database timestamp; failures older than it by more than the skew tolerance are history loaded later and must not reject this attempt. */
    startedAt?: string;
    requiresServerValidation: boolean;
    shouldShowMarkAsDoneCopy?: boolean;
    /** Failures already present when this attempt started must not reject a retry. */
    previousFailureActionIDs: string[];
};

export default ReportActionAttempt;
