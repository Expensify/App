import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

type UpdateGustoApprovalModeParams = {
    policyID: string;
    approvalMode: ValueOf<typeof CONST.GUSTO.APPROVAL_MODE>;

    /** Whether the admin was warned that this change deletes the workspace's approval workflow rules */
    hasConfirmedApprovalWorkflowRulesDeletion: boolean;
};

export default UpdateGustoApprovalModeParams;
