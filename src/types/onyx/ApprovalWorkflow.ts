import type {AvatarSource} from '@libs/UserAvatarUtils';

import type CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';

import type {ValueOf} from 'type-fest';

import type {Errors, OnyxValueWithOfflineFeedback, PendingAction, PendingFields} from './OnyxCommon';

/**
 * Approver in the approval workflow
 */
type Approver = {
    /**
     * Email of the approver. May be the empty string when this approver was seeded from an
     * optimistic agent creation that has not yet received its server-assigned login. In that
     * case `accountID` carries the identity and `pendingAction` is set so the row renders with
     * opacity. Once `CREATE_AGENT` resolves we migrate this approver to the real email.
     */
    email: string;

    /**
     * Account ID of the approver. Tracked so we can identify the approver even when `email`
     * is missing (optimistic agent creation flow). For approvers added from the workspace
     * member picker this matches the personal detail's `accountID`.
     */
    accountID?: number;

    /**
     * Pending action that mirrors the underlying personal detail. When set (e.g. `ADD` while
     * a new agent is being created), the approver row renders with reduced opacity to signal
     * that the approver is still being confirmed by the server.
     */
    pendingAction?: PendingAction;

    /**
     * Transient errors attached to an optimistic agent approver. Surfaced on the workflows
     * page so a failed `CREATE_AGENT` shows up as an RBR / dismissible message next to the
     * pending approver row. Not persisted to the server — set in the page-level overlay only.
     */
    errors?: Errors;

    /**
     * Email of the user this user forwards all approved reports to
     */
    forwardsTo?: string;

    /**
     * Avatar URL of the current user from their personal details
     */
    avatar?: AvatarSource;

    /**
     * Display name of the current user from their personal details
     */
    displayName: string;

    /**
     * Is this approver in a circular reference (approver forwards to themselves, or a cycle of forwards)
     *
     * example: A -> A (self forwards)
     * example: A -> B -> C -> A (cycle)
     */
    isCircularReference?: boolean;

    /**
     * Is this approver no longer a workspace member. Members can still submit to them when they were removed without
     * their submitters being reassigned, so the workflow is shown with an error until an admin fixes it.
     */
    isNotWorkspaceMember?: boolean;

    /**
     * Report total, in cents, that the approver only gets the reports over, which makes them an optional over-limit approver.
     * Undefined when they get every report.
     */
    overLimitAmount?: number;

    /**
     * Who gets the reports that leave the workflow right after the approver, by report total, since the approver's own
     * employee settings send them somewhere other than the approver the workflow has next. Approval workflow rules can only
     * send a report along the workflow, so the workflow keeps routing by employee settings until an admin removes its
     * forks. Undefined when every report follows it.
     */
    forkBranches?: ApproverForkBranch[];
};

/** Where employee settings send the reports of a range of totals once the approver approves them */
type ApproverForkBranch = {
    /** Report total, in cents, the branch gets the reports over. Undefined when it gets the lowest totals that reach the approver. */
    over?: number;

    /** Report total, in cents, the branch gets the reports up to, inclusive. Undefined when it gets the highest totals. */
    upTo?: number;

    /** Who gets the reports after the approver, in order. Empty when the approver final approves them. */
    approvers: Array<Pick<Approver, 'email' | 'displayName'>>;
};

/**
 * Member in the approval workflow
 */
type Member = {
    /**
     * Email of the member
     */
    email: string;

    /**
     * Display name of the current user from their personal details
     */
    displayName: string;

    /**
     * Avatar URL of the current user from their personal details
     */
    avatar?: AvatarSource;

    /**
     * Pending states for offline updates
     */
    pendingFields?: PendingFields<'submitsTo' | 'forwardsTo'>;
};

/**
 * Approval workflow for a group of employees
 */
type ApprovalWorkflow = OnyxValueWithOfflineFeedback<{
    /**
     * List of member emails in the workflow
     */
    members: Member[];

    /**
     * List of approvers in the workflow (the order of approvers in this array is important)
     *
     * The first approver in the array is the first approver in the workflow, next approver is the one they forward to, etc.
     */
    approvers: Approver[];

    /**
     * Is this the default workflow for the policy
     */
    isDefault: boolean;

    /**
     * Name an admin gave the workflow. Undefined for a workflow that was never named, and for one that isn't saved as rules
     */
    name?: string;

    /**
     * Errors of a failed save of the approval workflow rules that route its members
     */
    errors?: Errors;
}>;

/**
 * Approval workflow for a group of employees with additional properties for the Onyx store
 */
type ApprovalWorkflowOnyx = Omit<ApprovalWorkflow, 'approvers'> & {
    /**
     * List of approvers in the workflow (the order of approvers in this array is important)
     *
     * The first approver in the array is the first approver in the workflow, next approver is the one they forward to, etc.
     */
    approvers: Array<Approver | undefined>;

    /**
     * The current action of the workflow, used to navigate between different screens
     */
    action: ValueOf<typeof CONST.APPROVAL_WORKFLOW.ACTION>;

    /**
     * List of available members that can be selected in the workflow
     */
    availableMembers: Member[];

    /**
     * List of emails that are already in use in other workflows
     */
    usedApproverEmails: string[];

    /** Workspace a new workflow is being created in, so opening another workspace's create page starts a new draft */
    policyID?: string;

    errors?: Record<string, TranslationPaths>;

    /**
     * List of original approvers in the workflow
     */
    originalApprovers: Approver[];

    /**
     * Name the workflow had before this edit
     */
    originalName?: string;

    /**
     * List of original members in the workflow, used to work out which members were removed by an edit
     */
    originalMembers?: Member[];

    /** Candidate selection passed to invitation confirmation; not accepted into members until invitations are sent. */
    pendingInviteMembers?: Member[];

    /**
     * The policy's default workflow, where members taken out of this workflow go back to
     */
    defaultApprovalWorkflow?: ApprovalWorkflow;

    /**
     * Email of the member whose workflow this edit session belongs to.
     */
    memberEmail?: string;

    /** Members entry point context. Changing the first approver requires a confirmed destination. */
    memberWorkflow?: {
        policyID: string;
        member: Member;
        isConfirmed: boolean;
        /** Undefined for a new chain; otherwise the shared destination before this member joins. */
        destination?: ApprovalWorkflow;
        /** First approver whose workflow chooser opened this editor. */
        chooserApprover?: Approver;
    };

    /**
     * Whether this edit session was opened from the "+N more" shortcut on the workflows page. No edit page is
     * behind it, so the members page has to save the workflow itself.
     */
    isFastEdit?: boolean;
};

export default ApprovalWorkflow;
export type {ApprovalWorkflowOnyx, Approver, ApproverForkBranch, Member};
