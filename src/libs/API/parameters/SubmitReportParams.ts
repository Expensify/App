type SubmitReportParams = {
    reportID: string;
    managerAccountID?: number;
    reportActionID: string;
    managerEmail?: string;

    /** New Draft report the held transactions are split onto. */
    optimisticHoldReportID?: string;

    /** Report-preview action added to the parent chat for the new held report. */
    optimisticHoldActionID?: string;

    /**
     * Stringified JSON of the moved money-request actions, one entry per held transaction:
     * Array<{optimisticReportActionID: string; oldReportActionID: string}>
     */
    optimisticHoldReportExpenseActionIDs?: string;

    /** Set when the user confirmed "Submit anyway" on a report with a rejected-expense violation, so the backend also resolves that acknowledged violation. */
    shouldResolveAcknowledgedViolations?: boolean;

    /** Set when the user submits a report to themselves on a Submit workspace other than via PDF, so the backend saves it for the self-submit explainer. */
    shouldExplainSelfSubmit?: boolean;
};

export default SubmitReportParams;
