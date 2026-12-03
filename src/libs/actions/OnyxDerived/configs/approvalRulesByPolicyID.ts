import {groupRulesByPolicyID, isApprovalWorkflowRule} from '@libs/RuleUtils';

import createOnyxDerivedValueConfig from '@userActions/OnyxDerived/createOnyxDerivedValueConfig';

import ONYXKEYS from '@src/ONYXKEYS';

export default createOnyxDerivedValueConfig({
    key: ONYXKEYS.DERIVED.RAM_ONLY_APPROVAL_RULES_BY_POLICY_ID,
    dependencies: [ONYXKEYS.COLLECTION.RULE],
    compute: ([rules]) => groupRulesByPolicyID(Object.fromEntries(Object.entries(rules ?? {}).filter(([, rule]) => !!rule && isApprovalWorkflowRule(rule)))),
});
