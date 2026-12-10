type AddMembersToWorkspaceParams = {
    employees: string;
    welcomeNote: string;
    policyID: string;
    hasOfficeWorkArrangement?: boolean;
    /** A JSON-encoded array of the only categories the invited members can use. Left out, they can use every category */
    categoryNames?: string;

    /** The inviter's travel choice when it differs from the workspace's new member travel setting. Omitted, the setting decides. The server never stores true. */
    canUseTravel?: boolean;
    reportCreationData?: string;
    announceChatReportID?: string;
    announceCreatedReportActionID?: string;
};

export default AddMembersToWorkspaceParams;
