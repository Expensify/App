/** Identifies feedback started after a report workflow's guards have passed. */
type ReportActionAttempt = {
    reportActionID: string;
    requiresServerValidation: boolean;
    shouldShowMarkAsDoneCopy?: boolean;
};

export default ReportActionAttempt;
