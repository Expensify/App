type ApplyToExistingDataParams = {
    /** Whether the admin also asks RuleBot, in the #admins room, to apply the rule to the workspace's existing expenses */
    applyToExistingData?: boolean;

    /** ID of the #admins comment that asks RuleBot, so that a retried request posts it only once */
    applyToExistingDataReportActionID?: string;
};

export default ApplyToExistingDataParams;
