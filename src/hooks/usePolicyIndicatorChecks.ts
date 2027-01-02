import {isConnectionInProgress} from '@libs/actions/connections';
import {getDomainsWithErrors, hasPendingDomainAdminRequestsToReview} from '@libs/DomainUtils';
import {hasFailedExportsToRetry} from '@libs/FailedExportRetryUtils';
import {isMergeHRCompleteSetupNeeded, shouldShowHRConnectionError} from '@libs/merge/HRUtils';
import {
    canCurrentUserWriteAccounting,
    getPoliciesToCheckForErrors,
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
import createPolicyCollectionMemo from '@libs/PolicyUtils/createPolicyCollectionMemo';
import {getApprovalWorkflowRulesForPolicy, groupRulesByPolicyID} from '@libs/RuleUtils';
import {hasApprovalWorkflowWithNonMemberApprover} from '@libs/WorkflowUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyConnectionSyncProgress} from '@src/types/onyx';
import type {CardFeedErrors} from '@src/types/onyx/DerivedValues';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import type IndicatorStatus from '@src/types/utils/IndicatorStatus';

import type {OnyxCollection} from 'react-native-onyx';
import type {TupleToUnion} from 'type-fest';

import {reviewableMergeRequestIDsByDomainSelector} from '@selectors/Domain';
import {loadedMembersPolicyIDsSelector} from '@selectors/Policy';
import {accountIDSelector, emailSelector} from '@selectors/Session';

import useCardFeedErrors from './useCardFeedErrors';
import useOnyx from './useOnyx';
import useOnyxState from './useOnyxState';
import usePendingAccountMergeApprovals from './usePendingAccountMergeApprovals';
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

// These checks read nothing but the policy itself, so their result for a policy holds for as long as Onyx keeps that object
const POLICY_ONLY_CHECKS = [
    {name: 'policyError', check: shouldShowPolicyError},
    {name: 'customUnitsError', check: shouldShowCustomUnitsError},
    {name: 'ukFuelRateTaxError', check: shouldShowUKFuelRateTaxError},
    {name: 'employeeListError', check: shouldShowEmployeeListError},
    {name: 'reimbursementExportError', check: (policy: Policy) => shouldShowReimbursableExportDestinationAccountError(policy)},
    {name: 'uberCredentialsError', check: getUberConnectionErrorDirectlyFromPolicy},
    {name: 'mergeHRSetupNeeded', check: (policy: Policy) => canCurrentUserWriteAccounting(policy) && isMergeHRCompleteSetupNeeded(policy)},
] as const satisfies ReadonlyArray<{name: string; check: (policy: Policy) => boolean}>;

type PolicyOnlyCheck = TupleToUnion<typeof POLICY_ONLY_CHECKS>['name'];

type PolicyCheckResults = {
    failedChecks: readonly PolicyOnlyCheck[];

    /** Sync and HR connection errors also depend on sync progress, so they're checked each time the indicator selector runs, but only a connected policy where the user can write accounting can have one */
    canHaveConnectionError: boolean;
};

const NO_FAILED_CHECKS: readonly PolicyOnlyCheck[] = [];
const checkResultsByPolicy = new WeakMap<Policy, PolicyCheckResults>();

function getPolicyCheckResults(policy: Policy): PolicyCheckResults {
    const cachedResults = checkResultsByPolicy.get(policy);
    if (cachedResults) {
        return cachedResults;
    }
    const failedChecks: PolicyOnlyCheck[] = POLICY_ONLY_CHECKS.filter(({check}) => check(policy)).map(({name}) => name);
    const results = {
        failedChecks: failedChecks.length > 0 ? failedChecks : NO_FAILED_CHECKS,
        canHaveConnectionError: canCurrentUserWriteAccounting(policy) && !isEmptyObject(policy.connections),
    };
    checkResultsByPolicy.set(policy, results);
    return results;
}

type PolicyIndicatorScan = {
    firstPolicyFailingCheck: Partial<Record<PolicyOnlyCheck, Policy>>;
    policiesThatCanHaveConnectionErrors: Policy[];
};

const indicatorScanMemo = createPolicyCollectionMemo<PolicyIndicatorScan>();

// A write re-runs the checks only for the policies it replaced, and every hook instance shares one scan per collection
function scanPoliciesForIndicator(allPolicies: OnyxCollection<Policy>): PolicyIndicatorScan {
    return indicatorScanMemo(allPolicies, '', () => {
        const scan: PolicyIndicatorScan = {firstPolicyFailingCheck: {}, policiesThatCanHaveConnectionErrors: []};
        for (const policy of getPoliciesToCheckForErrors(allPolicies)) {
            const {failedChecks, canHaveConnectionError} = getPolicyCheckResults(policy);
            for (const checkName of failedChecks) {
                scan.firstPolicyFailingCheck[checkName] ??= policy;
            }
            if (canHaveConnectionError) {
                scan.policiesThatCanHaveConnectionErrors.push(policy);
            }
        }
        return scan;
    });
}

type PolicyIndicator = Pick<PolicyIndicatorChecksResult, 'policyErrorStatus' | 'policyInfoStatus' | 'indicatorPolicyID'>;

type PolicyIndicatorInputs = {
    allConnectionSyncProgresses: OnyxCollection<PolicyConnectionSyncProgress>;
    shouldShowRbrForWorkspaceAccountID: CardFeedErrors['shouldShowRbrForWorkspaceAccountID'];
    currentUserLogin: string | undefined;
    nonMemberApproverPolicyID: string | undefined;

    /** The admin policies whose failed exports an admin can export again now */
    policyIDsWithFailedExportsToRetry: readonly string[];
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
    {allConnectionSyncProgresses, shouldShowRbrForWorkspaceAccountID, currentUserLogin, nonMemberApproverPolicyID, policyIDsWithFailedExportsToRetry}: PolicyIndicatorInputs,
): PolicyIndicator {
    const cleanPolicies = getPoliciesToCheckForErrors(policies);
    const {firstPolicyFailingCheck, policiesThatCanHaveConnectionErrors} = scanPoliciesForIndicator(policies);
    const getConnectionSyncProgress = (policy: Policy) => allConnectionSyncProgresses?.[`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${policy.id}`];

    const policyErrorChecks: Array<[IndicatorStatus, () => Policy | undefined]> = [
        [CONST.INDICATOR_STATUS.HAS_POLICY_ERRORS, () => firstPolicyFailingCheck.policyError],
        [CONST.INDICATOR_STATUS.HAS_CUSTOM_UNITS_ERROR, () => firstPolicyFailingCheck.customUnitsError],
        [CONST.INDICATOR_STATUS.HAS_UK_FUEL_RATE_TAX_ERROR, () => firstPolicyFailingCheck.ukFuelRateTaxError],
        [CONST.INDICATOR_STATUS.HAS_EMPLOYEE_LIST_ERROR, () => firstPolicyFailingCheck.employeeListError],
        [
            CONST.INDICATOR_STATUS.HAS_SYNC_ERRORS,
            () =>
                policiesThatCanHaveConnectionErrors.find((cleanPolicy) =>
                    shouldShowSyncError(cleanPolicy, isConnectionInProgress(getConnectionSyncProgress(cleanPolicy), cleanPolicy), CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES),
                ),
        ],
        [CONST.INDICATOR_STATUS.HAS_REIMBURSEMENT_EXPORT_ERROR, () => firstPolicyFailingCheck.reimbursementExportError],
        [
            CONST.INDICATOR_STATUS.HAS_FAILED_EXPORTS_TO_RETRY,
            () => {
                const failedExportPolicyIDs = new Set(policyIDsWithFailedExportsToRetry);
                return policiesThatCanHaveConnectionErrors.find((cleanPolicy) => failedExportPolicyIDs.has(cleanPolicy.id));
            },
        ],
        [CONST.INDICATOR_STATUS.HAS_UBER_CREDENTIALS_ERROR, () => firstPolicyFailingCheck.uberCredentialsError],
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
                policiesThatCanHaveConnectionErrors.find((cleanPolicy) =>
                    shouldShowHRConnectionError(cleanPolicy, isConnectionInProgress(getConnectionSyncProgress(cleanPolicy), cleanPolicy), canCurrentUserWriteAccounting(cleanPolicy)),
                ),
        ],
        [
            CONST.INDICATOR_STATUS.HAS_APPROVAL_WORKFLOW_NON_MEMBER_APPROVER,
            () => (nonMemberApproverPolicyID ? cleanPolicies.find((cleanPolicy) => cleanPolicy.id === nonMemberApproverPolicyID) : undefined),
        ],
    ];
    const policyInfoChecks: Array<[IndicatorStatus, () => Policy | undefined]> = [[CONST.INDICATOR_STATUS.HAS_MERGE_HR_SETUP_NEEDED, () => firstPolicyFailingCheck.mergeHRSetupNeeded]];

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
    const [allDomains] = useOnyx(ONYXKEYS.COLLECTION.DOMAIN);
    const [allDomainPendingActions] = useOnyx(ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS);
    const [currentUserAccountID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const [currentUserLogin] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const {isBetaEnabled} = usePermissions();
    const isMultipleApproversBetaEnabled = isBetaEnabled(CONST.BETAS.MULTIPLE_APPROVERS);
    const canUseMergeDomainAccounts = isBetaEnabled(CONST.BETAS.MERGE_DOMAIN_ACCOUNTS);
    const [allRules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const rulesByPolicyID = groupRulesByPolicyID(allRules);
    const [loadedMembersPolicyIDs] = useOnyx(ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_MEMBERS_LOADING_STATE, {selector: loadedMembersPolicyIDsSelector});

    // Building approval workflows is heavy on large accounts, so it runs in a selector and only reruns when its inputs change, not on every render
    const nonMemberApproverPolicyIDSelector = (policies: OnyxCollection<Policy>) =>
        Object.values(policies ?? {}).find((policy) => {
            if (!shouldCheckPolicyForErrors(policy)) {
                return false;
            }
            const approvalWorkflowRules = getApprovalWorkflowRulesForPolicy(rulesByPolicyID[policy.id], policy.id);
            return hasApprovalWorkflowWithNonMemberApprover({
                policy,
                currentUserLogin,
                // Rules only route the workflows under the beta, so they aren't used otherwise
                rules: isMultipleApproversBetaEnabled ? approvalWorkflowRules : undefined,
                hasPolicyApprovalWorkflowRules: !isEmptyObject(approvalWorkflowRules),
                isMultipleApproversBetaEnabled,
                hasLoadedMembers: !!loadedMembersPolicyIDs?.[policy.id],
            });
        })?.id;
    const [nonMemberApproverPolicyID] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: nonMemberApproverPolicyIDSelector});

    const hasPendingDomainAdminRequests = Object.entries(allDomains ?? {}).some(([key, domain]) =>
        hasPendingDomainAdminRequestsToReview(domain, currentUserAccountID, allDomainPendingActions?.[key.replace(ONYXKEYS.COLLECTION.DOMAIN, ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS)]),
    );

    const {count: pendingAccountMergeApprovalsCount} = usePendingAccountMergeApprovals();

    const {shouldShowRbrForWorkspaceAccountID} = useCardFeedErrors();

    const policyIDsWithFailedExportsToRetry = useOnyxState(
        (state) =>
            getPoliciesToCheckForErrors(state[ONYXKEYS.COLLECTION.POLICY])
                .filter((policy) => isPolicyAdmin(policy) && hasFailedExportsToRetry(policy, state))
                .map((policy) => policy.id),
        {shouldUseLiveData: true},
    );

    // The checks run in the selector and return only their results, so a write to a policy field none of them read doesn't render the tab bar
    const [policyIndicator] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies: OnyxCollection<Policy>) =>
            getPolicyIndicator(policies, {allConnectionSyncProgresses, shouldShowRbrForWorkspaceAccountID, currentUserLogin, nonMemberApproverPolicyID, policyIDsWithFailedExportsToRetry}),
    });

    // One selector over all three collections so the tab bar only re-renders when the set of errored domains changes, not on every error-field write
    const hasDomainError = useOnyxState((state) => {
        const reviewableMergeRequestIDsByDomain = canUseMergeDomainAccounts
            ? reviewableMergeRequestIDsByDomainSelector(state[ONYXKEYS.COLLECTION.DOMAIN_ACCOUNT_MERGE_REQUESTS_TO_REVIEW])
            : undefined;
        return getDomainsWithErrors(state[ONYXKEYS.COLLECTION.DOMAIN_ERRORS], state[ONYXKEYS.COLLECTION.DOMAIN], reviewableMergeRequestIDsByDomain).length > 0;
    });

    const domainChecks: Array<[IndicatorStatus, boolean]> = [[CONST.INDICATOR_STATUS.HAS_DOMAIN_ERRORS, hasDomainError]];
    const domainInfoChecks: Array<[IndicatorStatus, boolean]> = [
        [CONST.INDICATOR_STATUS.HAS_PENDING_DOMAIN_ADMIN_REQUESTS, hasPendingDomainAdminRequests],
        [CONST.INDICATOR_STATUS.HAS_PENDING_DOMAIN_ACCOUNT_MERGE_REQUESTS, pendingAccountMergeApprovalsCount > 0],
    ];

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
