type CreateWorkspaceApprovalParams = {
    policyID: string;
    /**
     * Stringified JSON object with type of following structure:
     * Array<{
     *  email: string;
     *  forwardsTo?: string;
     *  submitsTo?: string;
     *  isApproverManual?: boolean;
     *  hrApprover?: string;
     * }>
     * isApproverManual and hrApprover are sent in Merge HR manager mode: true with the approver the HR sync last set when an admin
     * picks a member's approver by hand, and false to hand the member back to the sync
     */
    employees: string;

    /** Email of the approver to make the policy's default approver */
    defaultApprover?: string;
};

type UpdateWorkspaceApprovalParams = CreateWorkspaceApprovalParams;

type RemoveWorkspaceApprovalParams = CreateWorkspaceApprovalParams;

export type {CreateWorkspaceApprovalParams, UpdateWorkspaceApprovalParams, RemoveWorkspaceApprovalParams};
