import {isConnectionInProgress} from '@libs/actions/connections';
import {getDomainsWithErrors, hasPendingDomainAdminRequestsToReview} from '@libs/DomainUtils';
import {getFailedExportReportsByPolicyID, getFailedExportsToRetry, getRetryWindow} from '@libs/FailedExportRetryUtils';
import {isMergeHRCompleteSetupNeeded, shouldShowHRConnectionError} from '@libs/merge/HRUtils';
import {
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
import type {Policy} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import type IndicatorStatus from '@src/types/utils/IndicatorStatus';

import type {OnyxCollection} from 'react-native-onyx';
import type {TupleToUnion} from 'type-fest';

import {accountIDSelector, emailSelector} from '@selectors/Session';

import useOnyx from './useOnyx';
import usePermissions from './usePermissions';
import usePoliciesWithCardFeedErrors from './usePoliciesWithCardFeedErrors';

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
    {name: 'mergeHRSetupNeeded', check: (policy: Policy) => isPolicyAdmin(policy) && isMergeHRCompleteSetupNeeded(policy)},
] as const satisfies ReadonlyArray<{name: string; check: (policy: Policy) => boolean}>;

type PolicyOnlyCheck = TupleToUnion<typeof POLICY_ONLY_CHECKS>['name'];

type PolicyCheckResults = {
    failedChecks: readonly PolicyOnlyCheck[];

    /** Sync and HR connection errors also depend on sync progress, so they're checked on each render, but only an admin's connected policy can have one */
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
        canHaveConnectionError: isPolicyAdmin(policy) && !isEmptyObject(policy.connections),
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

function usePolicyIndicatorChecks(): PolicyIndicatorChecksResult {
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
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
    const [failedExportReportsByPolicyID] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {selector: getFailedExportReportsByPolicyID});

    const hasPendingDomainAdminRequests = Object.entries(allDomains ?? {}).some(([key, domain]) =>
        hasPendingDomainAdminRequestsToReview(domain, currentUserAccountID, allDomainPendingActions?.[key.replace(ONYXKEYS.COLLECTION.DOMAIN, ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS)]),
    );

    const {cleanPolicies, policiesWithCardFeedErrors, isPolicyAdmin: isAdminOfPolicyWithCardFeedErrors} = usePoliciesWithCardFeedErrors();
    const {firstPolicyFailingCheck, policiesThatCanHaveConnectionErrors} = scanPoliciesForIndicator(allPolicies);

    const policyErrorChecks: Array<[IndicatorStatus, Policy | undefined]> = [
        [CONST.INDICATOR_STATUS.HAS_POLICY_ERRORS, firstPolicyFailingCheck.policyError],
        [CONST.INDICATOR_STATUS.HAS_CUSTOM_UNITS_ERROR, firstPolicyFailingCheck.customUnitsError],
        [CONST.INDICATOR_STATUS.HAS_UK_FUEL_RATE_TAX_ERROR, firstPolicyFailingCheck.ukFuelRateTaxError],
        [CONST.INDICATOR_STATUS.HAS_EMPLOYEE_LIST_ERROR, firstPolicyFailingCheck.employeeListError],
        [
            CONST.INDICATOR_STATUS.HAS_SYNC_ERRORS,
            policiesThatCanHaveConnectionErrors.find((cleanPolicy) =>
                shouldShowSyncError(
                    cleanPolicy,
                    isConnectionInProgress(allConnectionSyncProgresses?.[`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${cleanPolicy?.id}`], cleanPolicy),
                    CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES,
                ),
            ),
        ],
        [CONST.INDICATOR_STATUS.HAS_REIMBURSEMENT_EXPORT_ERROR, firstPolicyFailingCheck.reimbursementExportError],
        [
            CONST.INDICATOR_STATUS.HAS_FAILED_EXPORTS_TO_RETRY,
            policiesThatCanHaveConnectionErrors.find(
                (policy) =>
                    getFailedExportsToRetry(failedExportReportsByPolicyID?.[policy.id], getRetryWindow(policy, CONST.POLICY.CONNECTIONS.FAILED_EXPORT_RETRY_DEFAULT_LOOKBACK_DAYS)).length >
                    0,
            ),
        ],
        [CONST.INDICATOR_STATUS.HAS_UBER_CREDENTIALS_ERROR, firstPolicyFailingCheck.uberCredentialsError],
        [CONST.INDICATOR_STATUS.HAS_POLICY_ADMIN_CARD_FEED_ERRORS, isAdminOfPolicyWithCardFeedErrors ? policiesWithCardFeedErrors.at(0) : undefined],
        [
            CONST.INDICATOR_STATUS.HAS_HR_CONNECTION_ERROR,
            policiesThatCanHaveConnectionErrors.find((cleanPolicy) =>
                shouldShowHRConnectionError(
                    cleanPolicy,
                    isConnectionInProgress(allConnectionSyncProgresses?.[`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${cleanPolicy?.id}`], cleanPolicy),
                    isPolicyAdmin(cleanPolicy),
                ),
            ),
        ],
        [
            CONST.INDICATOR_STATUS.HAS_APPROVAL_WORKFLOW_NON_MEMBER_APPROVER,
            nonMemberApproverPolicyID ? cleanPolicies.find((cleanPolicy) => cleanPolicy?.id === nonMemberApproverPolicyID) : undefined,
        ],
    ];
    const policyInfoChecks: Array<[IndicatorStatus, Policy | undefined]> = [[CONST.INDICATOR_STATUS.HAS_MERGE_HR_SETUP_NEEDED, firstPolicyFailingCheck.mergeHRSetupNeeded]];
    const domainChecks: Array<[IndicatorStatus, boolean]> = [[CONST.INDICATOR_STATUS.HAS_DOMAIN_ERRORS, getDomainsWithErrors(allDomainErrors, allDomains).length > 0]];
    const domainInfoChecks: Array<[IndicatorStatus, boolean]> = [[CONST.INDICATOR_STATUS.HAS_PENDING_DOMAIN_ADMIN_REQUESTS, hasPendingDomainAdminRequests]];

    const activePolicyErrorCheck = policyErrorChecks.find(([, value]) => value);
    const activePolicyInfoCheck = policyInfoChecks.find(([, value]) => value);
    const activeDomainCheck = domainChecks.find(([, value]) => value);
    const activeDomainInfoCheck = domainInfoChecks.find(([, value]) => value);

    const [policyErrorStatus] = activePolicyErrorCheck ?? [];
    const [policyInfoStatus] = activePolicyInfoCheck ?? [];
    const [domainErrorStatus] = activeDomainCheck ?? [];
    const [domainInfoStatus] = activeDomainInfoCheck ?? [];

    const indicatorPolicyID = activePolicyErrorCheck?.[1]?.id ?? activePolicyInfoCheck?.[1]?.id;

    return {
        policyErrorStatus,
        policyInfoStatus,
        domainErrorStatus,
        domainInfoStatus,
        indicatorPolicyID,
    };
}

export default usePolicyIndicatorChecks;
