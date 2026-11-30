import {isConnectionInProgress} from '@libs/actions/connections';
import {getDomainsWithErrors, hasPendingDomainAdminRequestsToReview} from '@libs/DomainUtils';
import {isMergeHRCompleteSetupNeeded, shouldShowHRConnectionError} from '@libs/merge/HRUtils';
import {
    getUberConnectionErrorDirectlyFromPolicy,
    isPolicyAdmin,
    shouldCheckPolicyForErrors,
    shouldShowCustomUnitsError,
    shouldShowUKFuelRateTaxError,
    shouldShowEmployeeListError,
    shouldShowPolicyError,
    shouldShowReimbursableExportDestinationAccountError,
    shouldShowSyncError,
} from '@libs/PolicyUtils';
import {getApprovalWorkflowRulesForPolicy, groupRulesByPolicyID} from '@libs/RuleUtils';
import {hasApprovalWorkflowWithNonMemberApprover} from '@libs/WorkflowUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyConnectionSyncProgress} from '@src/types/onyx';
import type {CardFeedErrors} from '@src/types/onyx/DerivedValues';
import type IndicatorStatus from '@src/types/utils/IndicatorStatus';

import type {OnyxCollection} from 'react-native-onyx';

import {accountIDSelector, emailSelector} from '@selectors/Session';

import useCardFeedErrors from './useCardFeedErrors';
import useOnyx from './useOnyx';
import usePermissions from './usePermissions';
import {getPoliciesWithCardFeedErrors} from './usePoliciesWithCardFeedErrors';

type PolicyIndicatorChecksResult = {
    policyErrorStatus: IndicatorStatus | undefined;
    policyInfoStatus: IndicatorStatus | undefined;

    /** The domain error indicator status. */
    domainErrorStatus: IndicatorStatus | undefined;

    /** The domain info indicator status. */
    domainInfoStatus: IndicatorStatus | undefined;

    /** The policy ID associated with the active policy error or info indicator. */
    indicatorPolicyID: string | undefined;
};

type PolicyIndicator = Pick<PolicyIndicatorChecksResult, 'policyErrorStatus' | 'policyInfoStatus' | 'indicatorPolicyID'>;

type PolicyIndicatorInputs = {
    allConnectionSyncProgresses: OnyxCollection<PolicyConnectionSyncProgress>;
    shouldShowRbrForWorkspaceAccountID: CardFeedErrors['shouldShowRbrForWorkspaceAccountID'];
    currentUserLogin: string | undefined;
    nonMemberApproverPolicyID: string | undefined;
};

/** Returns the status of the first check that finds a policy, with that policy's ID, so the order of the checks sets their priority. */
function getFirstMatchingPolicyCheck(checks: Array<[IndicatorStatus, () => Policy | undefined]>): [IndicatorStatus, Policy] | undefined {
    for (const [status, findPolicy] of checks) {
        const policy = findPolicy();
        if (policy) {
            return [status, policy];
        }
    }
    return undefined;
}

/**
 * Runs the policy error and info checks and keeps only their results. It runs in a policy collection selector,
 * so the indicators don't render again when a policy changes in a way that leaves the results the same.
 */
function getPolicyIndicator(
    policies: OnyxCollection<Policy>,
    {allConnectionSyncProgresses, shouldShowRbrForWorkspaceAccountID, currentUserLogin, nonMemberApproverPolicyID}: PolicyIndicatorInputs,
): PolicyIndicator {
    const cleanPolicies = Object.values(policies ?? {}).filter(shouldCheckPolicyForErrors);
    const getConnectionSyncProgress = (policy: Policy) => allConnectionSyncProgresses?.[`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${policy.id}`];

    const policyErrorChecks: Array<[IndicatorStatus, () => Policy | undefined]> = [
        [CONST.INDICATOR_STATUS.HAS_POLICY_ERRORS, () => cleanPolicies.find(shouldShowPolicyError)],
        [CONST.INDICATOR_STATUS.HAS_CUSTOM_UNITS_ERROR, () => cleanPolicies.find(shouldShowCustomUnitsError)],
        [CONST.INDICATOR_STATUS.HAS_UK_FUEL_RATE_TAX_ERROR, () => cleanPolicies.find(shouldShowUKFuelRateTaxError)],
        [CONST.INDICATOR_STATUS.HAS_EMPLOYEE_LIST_ERROR, () => cleanPolicies.find(shouldShowEmployeeListError)],
        [
            CONST.INDICATOR_STATUS.HAS_SYNC_ERRORS,
            () =>
                cleanPolicies.find((cleanPolicy) =>
                    shouldShowSyncError(cleanPolicy, isConnectionInProgress(getConnectionSyncProgress(cleanPolicy), cleanPolicy), CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES),
                ),
        ],
        [CONST.INDICATOR_STATUS.HAS_REIMBURSEMENT_EXPORT_ERROR, () => cleanPolicies.find((cleanPolicy) => shouldShowReimbursableExportDestinationAccountError(cleanPolicy))],
        [CONST.INDICATOR_STATUS.HAS_UBER_CREDENTIALS_ERROR, () => cleanPolicies.find(getUberConnectionErrorDirectlyFromPolicy)],
        [
            CONST.INDICATOR_STATUS.HAS_POLICY_ADMIN_CARD_FEED_ERRORS,
            () => {
                const policiesWithCardFeedErrors = getPoliciesWithCardFeedErrors(cleanPolicies, shouldShowRbrForWorkspaceAccountID);
                return policiesWithCardFeedErrors.some((policy) => isPolicyAdmin(policy, currentUserLogin)) ? policiesWithCardFeedErrors.at(0) : undefined;
            },
        ],
        [
            CONST.INDICATOR_STATUS.HAS_HR_CONNECTION_ERROR,
            () =>
                cleanPolicies.find((cleanPolicy) =>
                    shouldShowHRConnectionError(cleanPolicy, isConnectionInProgress(getConnectionSyncProgress(cleanPolicy), cleanPolicy), isPolicyAdmin(cleanPolicy)),
                ),
        ],
        [
            CONST.INDICATOR_STATUS.HAS_APPROVAL_WORKFLOW_NON_MEMBER_APPROVER,
            () => (nonMemberApproverPolicyID ? cleanPolicies.find((cleanPolicy) => cleanPolicy.id === nonMemberApproverPolicyID) : undefined),
        ],
    ];
    const policyInfoChecks: Array<[IndicatorStatus, () => Policy | undefined]> = [
        [CONST.INDICATOR_STATUS.HAS_MERGE_HR_SETUP_NEEDED, () => cleanPolicies.find((policy) => isPolicyAdmin(policy) && isMergeHRCompleteSetupNeeded(policy))],
    ];

    const activePolicyErrorCheck = getFirstMatchingPolicyCheck(policyErrorChecks);
    const activePolicyInfoCheck = getFirstMatchingPolicyCheck(policyInfoChecks);

    return {
        policyErrorStatus: activePolicyErrorCheck?.[0],
        policyInfoStatus: activePolicyInfoCheck?.[0],
        indicatorPolicyID: activePolicyErrorCheck?.[1].id ?? activePolicyInfoCheck?.[1].id,
    };
}

function usePolicyIndicatorChecks(): PolicyIndicatorChecksResult {
    const [allConnectionSyncProgresses] = useOnyx(ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS);
    const [allDomainErrors] = useOnyx(ONYXKEYS.COLLECTION.DOMAIN_ERRORS);
    const [allDomains] = useOnyx(ONYXKEYS.COLLECTION.DOMAIN);
    const [allDomainPendingActions] = useOnyx(ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS);
    const [currentUserAccountID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const [currentUserLogin] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const {isBetaEnabled} = usePermissions();
    const isMultipleApproversBetaEnabled = isBetaEnabled(CONST.BETAS.MULTIPLE_APPROVERS);
    const [allRules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const rulesByPolicyID = isMultipleApproversBetaEnabled ? groupRulesByPolicyID(allRules) : undefined;

    // Building approval workflows is heavy on large accounts, so it runs in a selector and only reruns when its inputs change, not on every render
    const nonMemberApproverPolicyIDSelector = (policies: OnyxCollection<Policy>) =>
        Object.values(policies ?? {}).find(
            (policy) =>
                shouldCheckPolicyForErrors(policy) &&
                hasApprovalWorkflowWithNonMemberApprover({
                    policy,
                    currentUserLogin,
                    // Rules only route the workflows under the beta, so they aren't used otherwise
                    rules: rulesByPolicyID ? getApprovalWorkflowRulesForPolicy(rulesByPolicyID[policy.id], policy.id) : undefined,
                    isMultipleApproversBetaEnabled,
                }),
        )?.id;
    const [nonMemberApproverPolicyID] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: nonMemberApproverPolicyIDSelector});

    const hasPendingDomainAdminRequests = Object.entries(allDomains ?? {}).some(([key, domain]) =>
        hasPendingDomainAdminRequestsToReview(domain, currentUserAccountID, allDomainPendingActions?.[key.replace(ONYXKEYS.COLLECTION.DOMAIN, ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS)]),
    );

    const {shouldShowRbrForWorkspaceAccountID} = useCardFeedErrors();

    // The checks run in the selector and return only their results, so a write to a policy field none of them read doesn't render the tab bar
    const [policyIndicator] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies: OnyxCollection<Policy>) =>
            getPolicyIndicator(policies, {allConnectionSyncProgresses, shouldShowRbrForWorkspaceAccountID, currentUserLogin, nonMemberApproverPolicyID}),
    });

    const domainChecks: Array<[IndicatorStatus, boolean]> = [[CONST.INDICATOR_STATUS.HAS_DOMAIN_ERRORS, getDomainsWithErrors(allDomainErrors, allDomains).length > 0]];
    const domainInfoChecks: Array<[IndicatorStatus, boolean]> = [[CONST.INDICATOR_STATUS.HAS_PENDING_DOMAIN_ADMIN_REQUESTS, hasPendingDomainAdminRequests]];

    const activeDomainCheck = domainChecks.find(([, value]) => value);
    const activeDomainInfoCheck = domainInfoChecks.find(([, value]) => value);

    const [domainErrorStatus] = activeDomainCheck ?? [];
    const [domainInfoStatus] = activeDomainInfoCheck ?? [];

    return {
        policyErrorStatus: policyIndicator?.policyErrorStatus,
        policyInfoStatus: policyIndicator?.policyInfoStatus,
        domainErrorStatus,
        domainInfoStatus,
        indicatorPolicyID: policyIndicator?.indicatorPolicyID,
    };
}

export default usePolicyIndicatorChecks;
