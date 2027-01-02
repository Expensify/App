import {isMergeHRManagerMode} from '@libs/merge/HRUtils';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import usePermissions from './usePermissions';

/**
 * Whether approval workflows are read from and saved as approval workflow rules, which the `MULTIPLE_APPROVERS` beta turns on.
 * A workflow whose employee settings send some reports where it doesn't keeps routing by them, see `hasApprovalWorkflowForks`.
 * Merge HR in manager mode syncs each member's approver into `employeeList`, so its workflows stay there even with the beta.
 */
function useShouldUseApprovalWorkflowRules(policy: OnyxEntry<Policy>): boolean {
    const {isBetaEnabled} = usePermissions();
    return isBetaEnabled(CONST.BETAS.MULTIPLE_APPROVERS) && !isMergeHRManagerMode(policy);
}

export default useShouldUseApprovalWorkflowRules;
