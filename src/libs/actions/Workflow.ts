import {write} from '@libs/API';
import type {CreateWorkspaceApprovalParams, RemoveWorkspaceApprovalParams, SetApprovalWorkflowParams, UpdateWorkspaceApprovalParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getHRFinalApprover, isMergeHRManagerMode} from '@libs/merge/HRUtils';
import {getDefaultApprover, getPolicyApproverLogins, hasDynamicExternalWorkflow, shouldFilterExpensifyTeam} from '@libs/PolicyUtils';
import type {ApprovalWorkflowRulesDiff} from '@libs/RuleUtils';
import {filterRulesForPolicy, getApprovalWorkflowRulesForPolicy} from '@libs/RuleUtils';
import {
    addMembersToDefaultWorkflowRules,
    applyApprovalWorkflowRulesDiff,
    buildApprovalWorkflowRules,
    buildApprovalWorkflowRulesDiffToUnflagMembers,
    buildApprovalWorkflowRulesForSave,
    buildMembersFromEmails,
    calculateApprovers,
    convertApprovalWorkflowToPolicyEmployees,
    extractSubmitterEmails,
    getApproverChainKey,
    getApproversFromImportedApprovers,
    getDefaultFlaggedSubmittersOutsideWorkflow,
    getMembersApprovalWorkflowRuleEntries,
    getNonMemberApproverError,
    getWorkflowMemberEmails,
    hasApprovalWorkflowForks,
    hasRuleBasedDefaultWorkflow,
    hasMemberApprovalWorkflowChanges,
    hasUnsafeLegacyMemberWorkflowChanges,
    includesEveryWorkspaceMember,
    INITIAL_APPROVAL_WORKFLOW,
    isOverLimitAmountBelowPreviousApprover,
    mergeApprovalWorkflowRulesDiffs,
    mergeWorkflowMembersWithAvailableMembers,
    reconcileApprovalWorkflowRulesForCreate,
    reconcileApprovalWorkflowRulesForEdit,
    reconcileApprovalWorkflowRulesForMembersChange,
    reconcileApprovalWorkflowRulesForRemove,
    updateWorkflowDataOnApproverRemoval,
} from '@libs/WorkflowUtils';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ApprovalWorkflowOnyx, PersonalDetails, PersonalDetailsList, Policy, Report} from '@src/types/onyx';
import type {Approver, Member} from '@src/types/onyx/ApprovalWorkflow';
import type ApprovalWorkflow from '@src/types/onyx/ApprovalWorkflow';
import type {ApprovalWorkflowRule} from '@src/types/onyx/ApprovalWorkflowRules';
import type {ImportedSpreadsheetApprover} from '@src/types/onyx/ImportedSpreadsheetMemberData';
import type {PolicyEmployeeList} from '@src/types/onyx/PolicyEmployee';
import type Rule from '@src/types/onyx/Rule';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {NullishDeep, OnyxCollection, OnyxEntry, OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import lodashDropRightWhile from 'lodash/dropRightWhile';
import Onyx from 'react-native-onyx';

import type {ApprovalWorkflowRulesOnyxDataParams} from './ApprovalWorkflowRulesOnyxData';

import {buildApprovalWorkflowRulesOnyxData} from './ApprovalWorkflowRulesOnyxData';
import buildMemberApproverOnyxData from './buildMemberApproverOnyxData';
import {completeTask} from './Task';

type CreateApprovalWorkflowParams = {
    approvalWorkflow: ApprovalWorkflow;
    policy: OnyxEntry<Policy>;
    addExpenseApprovalsTaskReport: OnyxEntry<Report>;
    /** Originating Members row, where save errors should be displayed. */
    memberEmail?: string;
};

type SetApprovalWorkflowApproverParams = {
    approver: Approver;
    approverIndex: number;
    currentApprovalWorkflow: ApprovalWorkflowOnyx | undefined;
    policy: OnyxEntry<Policy>;
    personalDetailsByEmail: OnyxEntry<PersonalDetailsList>;

    /** Whether the workflow saves as approval workflow rules, where each workflow has its own chain rather than the approver's employee settings */
    shouldUseApprovalWorkflowRules: boolean;
};

type ClearApprovalWorkflowApproverParams = {
    approverIndex: number;
    currentApprovalWorkflow: ApprovalWorkflowOnyx | undefined;
};

/**
 * Dynamic External Workflow policies keep their approval mode when workflows are edited, since the backend does not change it.
 * Neither do Merge HR policies in manager mode, whose sync keeps the mode advanced.
 */
function getOptimisticApprovalMode(policy: Policy, approvalMode: ValueOf<typeof CONST.POLICY.APPROVAL_MODE>) {
    return hasDynamicExternalWorkflow(policy) || isMergeHRManagerMode(policy) ? policy.approvalMode : approvalMode;
}

/**
 * The approver that members who leave a workflow submit to. Merge HR in manager mode sends them to its final approver,
 * which its own settings own, so a workflow save there never changes the policy's default approver.
 */
function getWorkflowDefaultApprover(policy: Policy): string {
    if (isMergeHRManagerMode(policy)) {
        return getHRFinalApprover(policy) ?? getDefaultApprover(policy);
    }
    return getDefaultApprover(policy);
}

/**
 * Roll the policy's employees back to what they were before an approval workflow save.
 *
 * Restoring the previous values is not enough to undo the optimistic pending markers, because an Onyx merge leaves
 * keys the rollback omits alone. Every employee the save touched has to null its `pendingFields` the same way
 * `successData` does, or a surface reading those fields keeps the member dimmed for good.
 */
function getRolledBackEmployeeList(previousEmployeeList: NullishDeep<PolicyEmployeeList>, updatedEmployees: PolicyEmployeeList): NullishDeep<PolicyEmployeeList> {
    return Object.fromEntries(
        Object.keys({...previousEmployeeList, ...updatedEmployees}).map((email) => [
            email,
            updatedEmployees[email]
                ? {
                      ...previousEmployeeList[email],
                      // Omitting previously absent fields would leave optimistic routing in place after MERGE.
                      submitsTo: previousEmployeeList[email]?.submitsTo ?? null,
                      forwardsTo: previousEmployeeList[email]?.forwardsTo ?? null,
                      overLimitForwardsTo: previousEmployeeList[email]?.overLimitForwardsTo ?? null,
                      approvalLimit: previousEmployeeList[email]?.approvalLimit ?? null,
                      isApproverManual: previousEmployeeList[email]?.isApproverManual ?? null,
                      hrApprover: previousEmployeeList[email]?.hrApprover ?? null,
                      pendingAction: null,
                      pendingFields: null,
                  }
                : previousEmployeeList[email],
        ]),
    );
}

function createApprovalWorkflow({approvalWorkflow, policy, addExpenseApprovalsTaskReport, memberEmail}: CreateApprovalWorkflowParams) {
    if (!policy) {
        return;
    }

    const previousEmployeeList = Object.fromEntries(Object.entries(policy.employeeList ?? {}).map(([key, value]) => [key, {...value, pendingAction: null}]));
    const previousApprovalMode = policy.approvalMode;
    const previousDefaultApprover = getDefaultApprover(policy);
    const firstApprover = approvalWorkflow.approvers.at(0)?.email;
    const isHRManagerMode = isMergeHRManagerMode(policy);

    // A default workflow's first approver is the policy's default approver, which only needs sending when it changes
    const newDefaultApprover = !isHRManagerMode && approvalWorkflow.isDefault && firstApprover !== previousDefaultApprover ? firstApprover : undefined;
    const updatedEmployees = convertApprovalWorkflowToPolicyEmployees({
        previousEmployeeList,
        approvalWorkflow,
        type: CONST.APPROVAL_WORKFLOW.TYPE.CREATE,
        defaultApprover: getWorkflowDefaultApprover(policy),
        shouldMarkApproverManual: isHRManagerMode,
    });

    // If there are no changes to the employees list or the default approver, we can exit early
    if (isEmptyObject(updatedEmployees) && !newDefaultApprover) {
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.APPROVAL_WORKFLOW | typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.APPROVAL_WORKFLOW,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`,
            value: {
                employeeList: updatedEmployees,
                approvalMode: getOptimisticApprovalMode(policy, CONST.POLICY.APPROVAL_MODE.ADVANCED),
                ...(newDefaultApprover ? {approver: newDefaultApprover} : {}),
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`,
            value: {
                employeeList: getRolledBackEmployeeList(previousEmployeeList, updatedEmployees),
                approvalMode: previousApprovalMode,
                ...(newDefaultApprover ? {approver: previousDefaultApprover} : {}),
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`,
            value: {
                employeeList: Object.fromEntries(Object.keys(updatedEmployees).map((key) => [key, {pendingAction: null, pendingFields: null}])),
            },
        },
    ];

    const parameters: CreateWorkspaceApprovalParams = {policyID: policy.id, employees: JSON.stringify(Object.values(updatedEmployees)), defaultApprover: newDefaultApprover};
    const feedback = buildMemberApproverOnyxData(policy.id, memberEmail);
    optimisticData.push(...feedback.optimisticData);
    successData.push(...feedback.successData);
    failureData.push(...feedback.failureData);
    write(WRITE_COMMANDS.CREATE_WORKSPACE_APPROVAL, parameters, {optimisticData, failureData, successData});

    if (
        addExpenseApprovalsTaskReport &&
        (addExpenseApprovalsTaskReport.stateNum !== CONST.REPORT.STATE_NUM.APPROVED || addExpenseApprovalsTaskReport.statusNum !== CONST.REPORT.STATUS_NUM.APPROVED)
    ) {
        // delegateEmail: will be threaded in PR 16; buildOptimisticTaskReportAction falls back to module-level Onyx.connect value (https://github.com/Expensify/App/issues/66425)
        completeTask(addExpenseApprovalsTaskReport, false, false, undefined, undefined, undefined, false);
    }
}

function updateApprovalWorkflow(approvalWorkflow: ApprovalWorkflow, membersToRemove: Member[], approversToRemove: Approver[], policy: OnyxEntry<Policy>, memberEmail?: string) {
    if (!policy) {
        return;
    }

    const isHRManagerMode = isMergeHRManagerMode(policy);
    const previousDefaultApprover = getWorkflowDefaultApprover(policy);
    const newDefaultApprover = !isHRManagerMode && approvalWorkflow.isDefault ? approvalWorkflow.approvers.at(0)?.email : undefined;
    const previousEmployeeList = Object.fromEntries(Object.entries(policy.employeeList ?? {}).map(([key, value]) => [key, {...value, pendingAction: null}]));
    const updatedEmployees = convertApprovalWorkflowToPolicyEmployees({
        previousEmployeeList,
        approvalWorkflow,
        type: CONST.APPROVAL_WORKFLOW.TYPE.UPDATE,
        membersToRemove,
        approversToRemove,
        defaultApprover: newDefaultApprover ?? previousDefaultApprover ?? '',
        shouldMarkApproverManual: isHRManagerMode,
    });

    // Force the new default approver's `submitsTo` to themselves whenever the default
    // approver changes. `convertApprovalWorkflowToPolicyEmployees` only rewrites `submitsTo`
    // for emails present in `approvalWorkflow.members`, so a newly-promoted approver who
    // wasn't already a member (e.g., an agent the backend's `shareWithEmployees` just added
    // with `submitsTo = previous default approver`) keeps that stale value and shows up as
    // their own orphan submission group on the workflows page. This backstop guarantees the
    // new default approver self-submits regardless of the caller's `members` snapshot.
    if (newDefaultApprover && newDefaultApprover !== previousDefaultApprover) {
        const existing = updatedEmployees[newDefaultApprover] ?? previousEmployeeList[newDefaultApprover];
        if (existing && existing.submitsTo !== newDefaultApprover) {
            const previousPendingAction = previousEmployeeList[newDefaultApprover]?.pendingAction;
            updatedEmployees[newDefaultApprover] = {
                ...existing,
                email: newDefaultApprover,
                submitsTo: newDefaultApprover,
                pendingAction: previousPendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE ? previousPendingAction : CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                pendingFields: {
                    ...existing.pendingFields,
                    submitsTo: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            };
        }
    }

    // If there are no changes to the employees list, we can exit early
    if (isEmptyObject(updatedEmployees) && !newDefaultApprover) {
        return;
    }

    // Determine if approvalMode should change based on updated employee state
    // Deep merge at the employee level to preserve fields not included in updatedEmployees (e.g., overLimitForwardsTo)
    const mergedEmployeeList = Object.fromEntries(Object.keys({...previousEmployeeList, ...updatedEmployees}).map((key) => [key, {...previousEmployeeList[key], ...updatedEmployees[key]}]));
    const effectiveDefaultApprover = newDefaultApprover ?? previousDefaultApprover ?? '';
    const hasMultipleWorkflows = Object.values(mergedEmployeeList).some((employee) => !!employee.submitsTo && employee.submitsTo !== effectiveDefaultApprover);
    const defaultApproverEmployee = mergedEmployeeList[effectiveDefaultApprover];
    const hasForwardsToChain = !!defaultApproverEmployee?.forwardsTo || !!defaultApproverEmployee?.overLimitForwardsTo;
    const shouldKeepAdvancedMode = hasMultipleWorkflows || hasForwardsToChain;
    const previousApprovalMode = policy.approvalMode;

    const updatedApprovalMode = getOptimisticApprovalMode(policy, shouldKeepAdvancedMode ? CONST.POLICY.APPROVAL_MODE.ADVANCED : CONST.POLICY.APPROVAL_MODE.BASIC);

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.APPROVAL_WORKFLOW | typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.APPROVAL_WORKFLOW,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`,
            value: {
                employeeList: updatedEmployees,
                approvalMode: updatedApprovalMode,
                ...(newDefaultApprover ? {approver: newDefaultApprover} : {}),
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`,
            value: {
                employeeList: getRolledBackEmployeeList(previousEmployeeList, updatedEmployees),
                approvalMode: previousApprovalMode,
                pendingFields: {employeeList: null},
                ...(newDefaultApprover ? {approver: previousDefaultApprover} : {}),
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`,
            value: {
                employeeList: Object.fromEntries(Object.keys(updatedEmployees).map((key) => [key, {pendingAction: null, pendingFields: null}])),
            },
        },
    ];

    const parameters: UpdateWorkspaceApprovalParams = {
        policyID: policy.id,
        employees: JSON.stringify(Object.values(updatedEmployees)),
        defaultApprover: newDefaultApprover,
    };
    const feedback = buildMemberApproverOnyxData(policy.id, memberEmail);
    optimisticData.push(...feedback.optimisticData);
    successData.push(...feedback.successData);
    failureData.push(...feedback.failureData);
    write(WRITE_COMMANDS.UPDATE_WORKSPACE_APPROVAL, parameters, {optimisticData, failureData, successData});
}

function removeApprovalWorkflow(approvalWorkflow: ApprovalWorkflow, policy: OnyxEntry<Policy>) {
    if (!policy) {
        return;
    }

    const previousEmployeeList = Object.fromEntries(Object.entries(policy.employeeList ?? {}).map(([key, value]) => [key, {...value, pendingAction: null}]));
    const defaultApprover = getWorkflowDefaultApprover(policy);
    const updatedEmployees = convertApprovalWorkflowToPolicyEmployees({
        previousEmployeeList,
        approvalWorkflow,
        type: CONST.APPROVAL_WORKFLOW.TYPE.REMOVE,
        defaultApprover,
        shouldMarkApproverManual: isMergeHRManagerMode(policy),
    });
    // Deep merge at the employee level to preserve fields not included in updatedEmployees (e.g., overLimitForwardsTo)
    const mergedEmployeeList = Object.fromEntries(Object.keys({...previousEmployeeList, ...updatedEmployees}).map((key) => [key, {...previousEmployeeList[key], ...updatedEmployees[key]}]));

    // The removed workflow's members are sent with an empty `submitsTo`, which the backend resolves to the default
    // approver. Storing that empty value optimistically would instead read as "no approver at all" until the response
    // lands, blanking these members everywhere their approver is shown (and indefinitely while offline), so the
    // optimistic copy states the resolved value. The request itself still carries the empty string.
    const optimisticEmployees = Object.fromEntries(
        Object.entries(updatedEmployees).map(([email, employee]) => [email, employee?.submitsTo === '' ? {...employee, submitsTo: defaultApprover} : employee]),
    );

    // If there is more than one workflow, we need to keep the advanced approval mode (first workflow is the default)
    const hasMoreThanOneWorkflow = Object.values(mergedEmployeeList).some((employee) => !!employee.submitsTo && employee.submitsTo !== defaultApprover);
    // The default workflow can still have a forwardsTo chain (multi-level approvers), which also requires advanced mode
    const defaultApproverEmployee = mergedEmployeeList[defaultApprover];
    const hasForwardsToChain = !!defaultApproverEmployee?.forwardsTo || !!defaultApproverEmployee?.overLimitForwardsTo;
    const shouldKeepAdvancedMode = hasMoreThanOneWorkflow || hasForwardsToChain;
    const previousApprovalMode = policy.approvalMode;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.APPROVAL_WORKFLOW | typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.APPROVAL_WORKFLOW,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`,
            value: {
                employeeList: optimisticEmployees,
                approvalMode: getOptimisticApprovalMode(policy, shouldKeepAdvancedMode ? CONST.POLICY.APPROVAL_MODE.ADVANCED : CONST.POLICY.APPROVAL_MODE.BASIC),
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`,
            value: {
                employeeList: getRolledBackEmployeeList(previousEmployeeList, updatedEmployees),
                approvalMode: previousApprovalMode,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`,
            value: {
                employeeList: Object.fromEntries(Object.keys(updatedEmployees).map((key) => [key, {pendingAction: null, pendingFields: null}])),
            },
        },
    ];

    const parameters: RemoveWorkspaceApprovalParams = {policyID: policy.id, employees: JSON.stringify(Object.values(updatedEmployees))};
    write(WRITE_COMMANDS.REMOVE_WORKSPACE_APPROVAL, parameters, {optimisticData, failureData, successData});
}

/**
 * Apply a set of approval-workflow rule changes to a policy via the SetApprovalWorkflow Auth command.
 */
function setApprovalWorkflowRules({policyID, rulesDiff, previousRules, membersWithPendingApprover, memberEmail}: ApprovalWorkflowRulesOnyxDataParams) {
    if (!policyID || isEmptyObject(rulesDiff)) {
        return;
    }

    const parameters: SetApprovalWorkflowParams = {
        policyID,
        rules: JSON.stringify(rulesDiff),
    };

    write(WRITE_COMMANDS.SET_APPROVAL_WORKFLOW, parameters, buildApprovalWorkflowRulesOnyxData({policyID, rulesDiff, previousRules, membersWithPendingApprover, memberEmail}));
}

type CreateApprovalWorkflowRulesParams = CreateApprovalWorkflowParams & {
    rules: OnyxCollection<Rule>;
};

/** Create an approval workflow using the rules-based backend structure. */
function createApprovalWorkflowRules({approvalWorkflow, policy, addExpenseApprovalsTaskReport, rules, memberEmail}: CreateApprovalWorkflowRulesParams) {
    if (!policy) {
        return;
    }

    const existingRules = getApprovalWorkflowRulesForPolicy(rules, policy.id);
    const selectedMemberEmails = new Set(getWorkflowMemberEmails(approvalWorkflow.members));
    // Replacing the default must move its hidden submitters too, or their rules keep a second default chain alive.
    const remainingDefaultMemberEmails = approvalWorkflow.isDefault
        ? [
              ...new Set(
                  Object.values(existingRules)
                      .filter((rule) => !!rule.isDefaultApprovalWorkflow)
                      .flatMap(extractSubmitterEmails),
              ),
          ].filter((email) => !selectedMemberEmails.has(email))
        : [];
    const workflowToCreate = {...approvalWorkflow, members: [...approvalWorkflow.members, ...buildMembersFromEmails(remainingDefaultMemberEmails)]};
    const memberEmails = getWorkflowMemberEmails(workflowToCreate.members);

    // A submitter can only belong to one workflow, so first drop these members from any OTHER
    // workflow's rules, then add them to the new workflow.
    const removeDiff = reconcileApprovalWorkflowRulesForRemove(memberEmails, {existingRules});
    const rulesAfterRemoval = applyApprovalWorkflowRulesDiff(existingRules, removeDiff);

    const newRules = buildApprovalWorkflowRulesForSave(workflowToCreate, {
        existingRules: rulesAfterRemoval,
        employees: policy.employeeList ?? {},
        defaultApprover: getDefaultApprover(policy),
    });
    const createDiff = reconcileApprovalWorkflowRulesForCreate(newRules, memberEmails, {existingRules: rulesAfterRemoval});

    const rulesDiff = {...removeDiff, ...createDiff};

    setApprovalWorkflowRules({policyID: policy.id, rulesDiff, previousRules: rules, memberEmail});
    updatePolicyDefaultApprover(approvalWorkflow, policy);

    if (
        addExpenseApprovalsTaskReport &&
        (addExpenseApprovalsTaskReport.stateNum !== CONST.REPORT.STATE_NUM.APPROVED || addExpenseApprovalsTaskReport.statusNum !== CONST.REPORT.STATUS_NUM.APPROVED)
    ) {
        completeTask(addExpenseApprovalsTaskReport, false, false, undefined, undefined, undefined, false);
    }
}

/**
 * Change the Policy's default first approver. Used to keep `policy.approver` in sync when we change
 * who the first approver for the default workflow is
 */
function updatePolicyDefaultApprover(approvalWorkflow: ApprovalWorkflow, policy: Policy) {
    if (!approvalWorkflow.isDefault) {
        return;
    }

    const previousDefaultApprover = getDefaultApprover(policy);
    const newDefaultApprover = approvalWorkflow.approvers.at(0)?.email;
    if (!newDefaultApprover || newDefaultApprover === previousDefaultApprover) {
        return;
    }

    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policy.id}` as const;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [{onyxMethod: Onyx.METHOD.MERGE, key: policyKey, value: {approver: newDefaultApprover}}];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [{onyxMethod: Onyx.METHOD.MERGE, key: policyKey, value: {approver: previousDefaultApprover}}];

    const parameters: UpdateWorkspaceApprovalParams = {policyID: policy.id, employees: '[]', defaultApprover: newDefaultApprover};
    write(WRITE_COMMANDS.UPDATE_WORKSPACE_APPROVAL, parameters, {optimisticData, failureData});
}

type UpdateApprovalWorkflowRulesParams = {
    approvalWorkflow: ApprovalWorkflow;
    initialApprovalWorkflow: ApprovalWorkflow;
    policy: OnyxEntry<Policy>;
    rules: OnyxCollection<Rule>;
    memberEmail?: string;

    /** The policy's default workflow, which members taken out of this workflow go back to. */
    defaultApprovalWorkflow?: ApprovalWorkflow;

    /** The current user's login, which decides whether the Workflows page hides Expensify team members. Without it, they count as shown. */
    currentUserLogin?: string;
};

/** Update an existing workflow using the rules-based backend structure. */
function updateApprovalWorkflowRules({approvalWorkflow, initialApprovalWorkflow, policy, rules, defaultApprovalWorkflow, memberEmail, currentUserLogin}: UpdateApprovalWorkflowRulesParams) {
    if (!policy) {
        return;
    }

    const {rulesDiff, leavingMemberEmails} = buildApprovalWorkflowRulesDiffForUpdate({
        approvalWorkflow,
        initialApprovalWorkflow,
        policy,
        existingRules: getApprovalWorkflowRulesForPolicy(rules, policy.id),
        defaultApprovalWorkflow,
        currentUserLogin,
    });
    setApprovalWorkflowRules({policyID: policy.id, rulesDiff, previousRules: rules, membersWithPendingApprover: leavingMemberEmails, memberEmail});
    updatePolicyDefaultApprover(approvalWorkflow, policy);
}

type BuildApprovalWorkflowRulesDiffForUpdateParams = Omit<UpdateApprovalWorkflowRulesParams, 'policy' | 'rules'> & {
    policy: Policy;

    /** The policy's approval workflow rules the diff is worked out against */
    existingRules: Record<string, ApprovalWorkflowRule>;
};

/**
 * Work out the rules changes that save an edited workflow, without sending them, so that several saves can go out as one request.
 *
 * @returns the rules changes, and the members taken out of the workflow
 */
function buildApprovalWorkflowRulesDiffForUpdate({
    approvalWorkflow,
    initialApprovalWorkflow,
    policy,
    existingRules,
    defaultApprovalWorkflow,
    currentUserLogin,
}: BuildApprovalWorkflowRulesDiffForUpdateParams): {rulesDiff: ApprovalWorkflowRulesDiff; leavingMemberEmails: string[]} {
    const employees = policy.employeeList ?? {};
    const defaultApprover = getDefaultApprover(policy);
    const previousMemberEmails = getWorkflowMemberEmails(initialApprovalWorkflow.members);
    const newMemberEmails = getWorkflowMemberEmails(approvalWorkflow.members);
    const previousMemberEmailSet = new Set(previousMemberEmails);
    const newMemberEmailSet = new Set(newMemberEmails);

    // A policy has a single default approval workflow, and the backend refuses a save that leaves a second default
    // `ReportSubmit` rule. The default workflow's rules can list submitters the page doesn't show in it, and they would keep
    // the old default rules alive, so a save of the default workflow moves every one of them.
    const isDefaultWorkflowSave = !!approvalWorkflow.isDefault || !!initialApprovalWorkflow.isDefault;
    const {unlistedSubmitterEmails, listedSubmitterEmails} = isDefaultWorkflowSave
        ? getDefaultFlaggedSubmittersOutsideWorkflow(existingRules, employees, shouldFilterExpensifyTeam(policy.owner, currentUserLogin), [...previousMemberEmails, ...newMemberEmails])
        : {unlistedSubmitterEmails: [], listedSubmitterEmails: []};

    // 1. A submitter can only belong to one workflow, so drop joining members (those not previously in
    // this workflow) from any OTHER workflow's rules first.
    const joiningMemberEmails = newMemberEmails.filter((email) => !previousMemberEmailSet.has(email));
    const removeFromOthersDiff = reconcileApprovalWorkflowRulesForRemove(joiningMemberEmails, {existingRules});
    const rulesAfterRemoval = applyApprovalWorkflowRulesDiff(existingRules, removeFromOthersDiff);

    // 2. Sync membership across this workflow's rules (add joiners, drop leavers).
    const memberDiff = reconcileApprovalWorkflowRulesForMembersChange(previousMemberEmails, newMemberEmails, {existingRules: rulesAfterRemoval});
    const rulesAfterMembers = applyApprovalWorkflowRulesDiff(rulesAfterRemoval, memberDiff);

    // 3. Members the page shows in another workflow keep their routing, on rules that no longer claim to be the default workflow.
    const unflagDiff = buildApprovalWorkflowRulesDiffToUnflagMembers(listedSubmitterEmails, rulesAfterMembers, employees);
    const rulesAfterUnflag = applyApprovalWorkflowRulesDiff(rulesAfterMembers, unflagDiff);

    // 4. Reconcile the approver chain with the membership-updated rules, carrying along the default workflow's submitters the
    // page doesn't show, such as members removed from the policy, whose rules keep their workflow for when they rejoin.
    const workflowToSave = {...approvalWorkflow, members: [...approvalWorkflow.members, ...buildMembersFromEmails(unlistedSubmitterEmails)]};
    const newRules = buildApprovalWorkflowRulesForSave(workflowToSave, {existingRules: rulesAfterUnflag, employees, defaultApprover});
    const chainDiff = reconcileApprovalWorkflowRulesForEdit(newRules, getWorkflowMemberEmails(workflowToSave.members), {existingRules: rulesAfterUnflag});

    // 5. Members taken out of this workflow go back to the default workflow.
    const returnToDefaultDiff = buildReturnToDefaultWorkflowDiff({
        approvalWorkflow: {...initialApprovalWorkflow, members: initialApprovalWorkflow.members.filter((member) => !newMemberEmailSet.has(member.email))},
        defaultApprovalWorkflow,
        existingRules: applyApprovalWorkflowRulesDiff(rulesAfterUnflag, chainDiff),
        employees,
        defaultApprover,
    });

    const rulesDiff = mergeApprovalWorkflowRulesDiffs(existingRules, [removeFromOthersDiff, memberDiff, unflagDiff, chainDiff, returnToDefaultDiff]);

    // Members taken out of this workflow are dropped from its rules, so nothing left in the rules records that their
    // approver is changing. They are marked here instead.
    const leavingMemberEmails = previousMemberEmails.filter((email) => !newMemberEmailSet.has(email));

    return {rulesDiff, leavingMemberEmails};
}

type RemoveApprovalWorkflowForksParams = {
    /** Workflow whose employee settings fork some reports away from it, as shown, with its forks */
    approvalWorkflow: ApprovalWorkflow;
    policy: OnyxEntry<Policy>;
    rules: OnyxCollection<Rule>;
};

/**
 * Remove every fork of a workflow by saving it as approval workflow rules, which send each report along the approvers
 * shown. The employee settings that forked the reports stay as they are, since other workflows can still go through them.
 */
function removeApprovalWorkflowForks({approvalWorkflow, policy, rules}: RemoveApprovalWorkflowForksParams) {
    updateApprovalWorkflowRules({approvalWorkflow, initialApprovalWorkflow: approvalWorkflow, policy, rules});
}

type ClearApprovalWorkflowRulesErrorsParams = {
    /** Members of the workflow whose failed rules save is dismissed */
    members: Member[];
    rules: OnyxCollection<Rule>;
};

/**
 * Dismiss the error of a failed save of the rules that route a workflow's members. A rule that failed to be added never
 * reached the server, so it's removed, and the members go back to the routing they had.
 */
function clearApprovalWorkflowRulesErrors({members, rules}: ClearApprovalWorkflowRulesErrorsParams) {
    for (const [ruleKey, rule] of getMembersApprovalWorkflowRuleEntries(members, rules)) {
        if (isEmptyObject(rule.errors)) {
            continue;
        }
        if (rule.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD) {
            Onyx.set(ruleKey, null);
            continue;
        }
        Onyx.merge(ruleKey, {errors: null});
    }
}

type BuildReturnToDefaultWorkflowDiffParams = {
    /** The workflow these members are leaving, because it is deleted or they are taken out of it, listing only them. */
    approvalWorkflow: ApprovalWorkflow;

    /** The policy's default workflow, or undefined when the page couldn't resolve one. */
    defaultApprovalWorkflow: ApprovalWorkflow | undefined;

    /** The policy's rules with these members already taken out of the workflow they are leaving. */
    existingRules: Record<string, ApprovalWorkflowRule>;

    /** The policy's employees, used to check where these members would fall back to without rules. */
    employees: PolicyEmployeeList;

    /** The policy's default approver. */
    defaultApprover: string;
};

/**
 * List the members leaving a workflow in the default workflow's rules.
 */
function buildReturnToDefaultWorkflowDiff({
    approvalWorkflow,
    defaultApprovalWorkflow,
    existingRules,
    employees,
    defaultApprover,
}: BuildReturnToDefaultWorkflowDiffParams): ApprovalWorkflowRulesDiff {
    const memberEmails = getWorkflowMemberEmails(approvalWorkflow.members);
    if (!defaultApprovalWorkflow || memberEmails.length === 0) {
        return {};
    }

    const hasRuleBasedDefault = hasRuleBasedDefaultWorkflow(existingRules);
    const buildDefaultRules = (isDefault: boolean) => buildApprovalWorkflowRules({...defaultApprovalWorkflow, members: approvalWorkflow.members, isDefault});

    const foldDiff = reconcileApprovalWorkflowRulesForCreate(buildDefaultRules(hasRuleBasedDefault), memberEmails, {existingRules});
    if (Object.keys(foldDiff).every((ruleID) => ruleID in existingRules)) {
        return foldDiff;
    }

    // A policy has a single default workflow, so when its rules route differently from the chain we were handed, the
    // members still join those rules. New rules declaring themselves default would stand up a second default workflow.
    if (hasRuleBasedDefault) {
        return addMembersToDefaultWorkflowRules(existingRules, defaultApprover, memberEmails);
    }

    if (memberEmails.every((email) => employees[email]?.submitsTo === defaultApprover)) {
        return {};
    }

    return reconcileApprovalWorkflowRulesForCreate(buildDefaultRules(true), memberEmails, {existingRules});
}

/**
 * Delete an approval workflow using the rules-based backend structure.
 *
 * Returns false without calling the API when the policy has no approval rules, so the caller can fall back to the `employeeList` path.
 */
function removeApprovalWorkflowRules(approvalWorkflow: ApprovalWorkflow, policy: OnyxEntry<Policy>, rules: OnyxCollection<Rule>, defaultApprovalWorkflow?: ApprovalWorkflow): boolean {
    if (!policy) {
        return false;
    }

    const rulesDiff = buildApprovalWorkflowRulesDiffForRemove(approvalWorkflow, policy, getApprovalWorkflowRulesForPolicy(rules, policy.id), defaultApprovalWorkflow);
    if (!rulesDiff) {
        return false;
    }

    setApprovalWorkflowRules({policyID: policy.id, rulesDiff, previousRules: rules});
    return true;
}

/**
 * Work out the rules changes that delete a workflow, without sending them, so that several saves can go out as one request.
 *
 * @returns the rules changes, or undefined when the policy has no approval rules, so the caller falls back to the `employeeList` path
 */
function buildApprovalWorkflowRulesDiffForRemove(
    approvalWorkflow: ApprovalWorkflow,
    policy: Policy,
    existingRules: Record<string, ApprovalWorkflowRule>,
    defaultApprovalWorkflow?: ApprovalWorkflow,
): ApprovalWorkflowRulesDiff | undefined {
    const memberEmails = getWorkflowMemberEmails(approvalWorkflow.members);
    const removeDiff = reconcileApprovalWorkflowRulesForRemove(memberEmails, {existingRules});

    // Members no rule covers still return to the default workflow through rules, since the backend rejects
    // `employeeList` routing changes once a policy's approvals are rule-based.
    if (isEmptyObject(removeDiff) && isEmptyObject(existingRules)) {
        return undefined;
    }

    const returnToDefaultDiff = buildReturnToDefaultWorkflowDiff({
        approvalWorkflow,
        defaultApprovalWorkflow,
        existingRules: applyApprovalWorkflowRulesDiff(existingRules, removeDiff),
        employees: policy.employeeList ?? {},
        defaultApprover: getDefaultApprover(policy),
    });

    return {...removeDiff, ...returnToDefaultDiff};
}

type SaveApprovalWorkflowsOnApproversRemovalParams = {
    policy: OnyxEntry<Policy>;

    /** The policy's workflows as the Workflows page shows them */
    approvalWorkflows: ApprovalWorkflow[];

    /** Every member about to be removed from the policy. Only the ones who approve reports change the workflows. */
    removedMemberEmails: string[];

    /** The policy owner, who takes the place of a removed approver where a workflow would otherwise lose its last one */
    ownerEmail: string;

    ownerDetails?: PersonalDetails | null;
    rules: OnyxCollection<Rule>;

    /** Whether the workflows are saved as approval workflow rules rather than on `employeeList` */
    shouldUseApprovalWorkflowRules: boolean;

    /** The current user's login, which decides whether the Workflows page hides Expensify team members */
    currentUserLogin?: string;
};

/**
 * Take the approvers among the members about to be removed out of the policy's approval workflows. Call it before removing them.
 *
 * Workflows saved as rules must be saved as rules here too, since the backend ignores `employeeList` routing for them. The
 * stale rules would still name the removed approver, and once the backend puts the owner in their place, a rule forwarding
 * the owner's reports back to the owner makes the owner show up twice in the chain.
 */
function saveApprovalWorkflowsOnApproversRemoval({
    policy,
    approvalWorkflows,
    removedMemberEmails,
    ownerEmail,
    ownerDetails,
    rules,
    shouldUseApprovalWorkflowRules,
    currentUserLogin,
}: SaveApprovalWorkflowsOnApproversRemovalParams) {
    if (!policy) {
        return;
    }

    const rulesBeforeRemoval = getApprovalWorkflowRulesForPolicy(rules, policy.id);

    // A policy without approval rules still routes reports by `employeeList`, so it keeps being saved there
    const shouldSaveAsRules = shouldUseApprovalWorkflowRules && !isEmptyObject(rulesBeforeRemoval);
    let currentWorkflows = approvalWorkflows;

    // Every removal's rules changes go out in one request. Separate requests would each roll back to the rules the one before
    // them only expected to save, so when they all fail, rules the backend never saved come back.
    let currentRules = rulesBeforeRemoval;
    const rulesDiffs: ApprovalWorkflowRulesDiff[] = [];
    const workflowsToRemoveFromEmployeeList: ApprovalWorkflow[] = [];
    let savedDefaultWorkflow: ApprovalWorkflow | undefined;
    const policyApproverLogins = getPolicyApproverLogins(policy);
    for (const removedMemberEmail of removedMemberEmails) {
        // Rules route reports to an approver without listing them in `employeeList`, so the workflows also say who approves
        const isApprover = policyApproverLogins.has(removedMemberEmail) || currentWorkflows.some((workflow) => workflow.approvers.some((approver) => approver.email === removedMemberEmail));
        if (!isApprover) {
            continue;
        }

        // The removal helper also drops every custom workflow the owner alone approves. Rules route each workflow on its own, so with
        // rules it only gets the workflows the removed approver is in, plus the default one it reads, and the others keep their routing.
        // A workflow with forks keeps its routing too: rules would send every one of its reports along the approvers shown.
        const isAffectedByRemoval = (workflow: ApprovalWorkflow) =>
            !shouldSaveAsRules || (!hasApprovalWorkflowForks(workflow) && (!!workflow.isDefault || workflow.approvers.some((approver) => approver.email === removedMemberEmail)));
        const unaffectedWorkflows = currentWorkflows.filter((workflow) => !isAffectedByRemoval(workflow));
        const updatedWorkflows: ReturnType<typeof updateWorkflowDataOnApproverRemoval> = [
            ...updateWorkflowDataOnApproverRemoval({approvalWorkflows: currentWorkflows.filter(isAffectedByRemoval), removedApproverEmail: removedMemberEmail, ownerEmail, ownerDetails}),
            ...unaffectedWorkflows,
        ];
        const keptWorkflows = updatedWorkflows.filter((workflow) => !workflow.removeApprovalWorkflow);

        // Members of a removed workflow now submit through the default workflow. The next removal saves the default workflow
        // with its members, and without them it would move these members back onto a chain that names a removed approver.
        const membersOfRemovedWorkflows = updatedWorkflows.filter((workflow) => workflow.removeApprovalWorkflow).flatMap((workflow) => workflow.members);
        const workflowsForNextRemoval =
            membersOfRemovedWorkflows.length > 0
                ? keptWorkflows.map((workflow) => (workflow.isDefault ? {...workflow, members: [...workflow.members, ...membersOfRemovedWorkflows]} : workflow))
                : keptWorkflows;

        if (!shouldSaveAsRules) {
            for (const workflow of updatedWorkflows) {
                if (workflow.removeApprovalWorkflow) {
                    const {removeApprovalWorkflow: shouldRemoveWorkflow, ...workflowToRemove} = workflow;
                    removeApprovalWorkflow(workflowToRemove, policy);
                } else {
                    updateApprovalWorkflow(workflow, [], [], policy);
                }
            }
            currentWorkflows = workflowsForNextRemoval;
            continue;
        }

        // Workflows the removal leaves alone come back as the same objects, so they aren't saved again. The default workflow
        // is saved first, so that members of a removed workflow join its new chain rather than one still naming the removed approver.
        const defaultApprovalWorkflow = keptWorkflows.find((workflow) => workflow.isDefault);
        const workflowsBeforeRemoval = new Set(currentWorkflows);
        const changedWorkflows = updatedWorkflows
            .filter((workflow) => !workflowsBeforeRemoval.has(workflow))
            .sort((workflow, otherWorkflow) => Number(!!otherWorkflow.isDefault) - Number(!!workflow.isDefault));
        for (const workflow of changedWorkflows) {
            if (!workflow.removeApprovalWorkflow) {
                const {rulesDiff} = buildApprovalWorkflowRulesDiffForUpdate({
                    approvalWorkflow: workflow,
                    initialApprovalWorkflow: workflow,
                    policy,
                    existingRules: currentRules,
                    defaultApprovalWorkflow,
                    currentUserLogin,
                });
                currentRules = applyApprovalWorkflowRulesDiff(currentRules, rulesDiff);
                rulesDiffs.push(rulesDiff);
                if (workflow.isDefault) {
                    savedDefaultWorkflow = workflow;
                }
                continue;
            }

            const {removeApprovalWorkflow: shouldRemoveWorkflow, ...workflowToRemove} = workflow;
            const rulesDiff = buildApprovalWorkflowRulesDiffForRemove(workflowToRemove, policy, currentRules, defaultApprovalWorkflow);
            if (rulesDiff) {
                currentRules = applyApprovalWorkflowRulesDiff(currentRules, rulesDiff);
                rulesDiffs.push(rulesDiff);
            } else {
                workflowsToRemoveFromEmployeeList.push(workflowToRemove);
            }
        }
        currentWorkflows = workflowsForNextRemoval;
    }

    if (!shouldSaveAsRules) {
        return;
    }
    setApprovalWorkflowRules({policyID: policy.id, rulesDiff: mergeApprovalWorkflowRulesDiffs(rulesBeforeRemoval, rulesDiffs), previousRules: rules});
    if (savedDefaultWorkflow) {
        updatePolicyDefaultApprover(savedDefaultWorkflow, policy);
    }

    // The backend rejects `employeeList` routing changes while the policy has approval rules, so these go after the request that
    // deletes the last of them. Rules a later removal saved still route these members, since they joined the default workflow.
    if (!isEmptyObject(currentRules)) {
        return;
    }
    for (const workflow of workflowsToRemoveFromEmployeeList) {
        removeApprovalWorkflow(workflow, policy);
    }
}

type ImportApprovalWorkflowRulesParams = {
    policy: OnyxEntry<Policy>;
    rules: OnyxCollection<Rule>;

    /** The imported members whose approvers the spreadsheet lists, with those approvers in order */
    members: Array<{email: string; approvers: ImportedSpreadsheetApprover[]}>;

    /** The members the import has just added to the policy */
    addedMemberEmails: string[];

    /** The current user's login, which decides whether the Workflows page hides Expensify team members. Without it, they count as shown. */
    currentUserLogin?: string;
};

/** Move imported members into the workflows of the approvers the spreadsheet lists for them, using the rules-based backend structure. */
function importApprovalWorkflowRules({policy, rules, members, addedMemberEmails, currentUserLogin}: ImportApprovalWorkflowRulesParams) {
    if (!policy || members.length === 0) {
        return;
    }

    const defaultApprover = getDefaultApprover(policy);
    const existingRules = getApprovalWorkflowRulesForPolicy(rules, policy.id);

    // The backend has given the added members the default approver as `submitsTo`, and listed them in the default workflow's
    // rules unless a rule listed them already, so the workflows are worked out from there
    const employees: PolicyEmployeeList = {...policy.employeeList};
    for (const email of addedMemberEmails) {
        employees[email] = {email, submitsTo: defaultApprover};
    }
    const listedSubmitterEmails = new Set(Object.values(existingRules).flatMap(extractSubmitterEmails));
    const unlistedAddedMemberEmails = addedMemberEmails.filter((email) => !listedSubmitterEmails.has(email));
    let rulesAfterImport = {...existingRules, ...addMembersToDefaultWorkflowRules(existingRules, defaultApprover, unlistedAddedMemberEmails)};

    // Members listing the same approvers share a workflow
    const workflowsByApprovers = new Map<string, ApprovalWorkflow>();
    for (const member of members) {
        const approvers = getApproversFromImportedApprovers(member.approvers);
        const approversKey = getApproverChainKey(approvers);
        const workflow: ApprovalWorkflow = workflowsByApprovers.get(approversKey) ?? {members: [], approvers, isDefault: false};
        workflow.members.push({email: member.email, displayName: member.email});
        workflowsByApprovers.set(approversKey, workflow);
    }

    const shouldFilterOutExpensifyTeam = shouldFilterExpensifyTeam(policy.owner, currentUserLogin);
    const rulesDiffs: ApprovalWorkflowRulesDiff[] = [];
    let defaultWorkflow: ApprovalWorkflow | undefined;
    for (const workflow of workflowsByApprovers.values()) {
        // A workflow with everyone in it leaves every other workflow empty, so it becomes the default one
        const isDefault = includesEveryWorkspaceMember(getWorkflowMemberEmails(workflow.members), employees);
        if (isDefault) {
            defaultWorkflow = {...workflow, isDefault};
        }

        // The backend refuses a save that leaves a second default `ReportSubmit` rule, so the default workflow carries along
        // the submitters the old default rules list that the page doesn't show, such as members removed from the policy.
        // Every member the page shows is already in this workflow.
        const unlistedSubmitterEmails = isDefault
            ? getDefaultFlaggedSubmittersOutsideWorkflow(rulesAfterImport, employees, shouldFilterOutExpensifyTeam, getWorkflowMemberEmails(workflow.members)).unlistedSubmitterEmails
            : [];
        const workflowToSave = {...workflow, isDefault, members: [...workflow.members, ...buildMembersFromEmails(unlistedSubmitterEmails)]};
        const memberEmails = getWorkflowMemberEmails(workflowToSave.members);

        // A submitter can only belong to one workflow, so first drop these members from every workflow's rules
        const removeDiff = reconcileApprovalWorkflowRulesForRemove(memberEmails, {existingRules: rulesAfterImport});
        rulesAfterImport = applyApprovalWorkflowRulesDiff(rulesAfterImport, removeDiff);
        const newRules = buildApprovalWorkflowRulesForSave(workflowToSave, {existingRules: rulesAfterImport, employees, defaultApprover});
        const createDiff = reconcileApprovalWorkflowRulesForCreate(newRules, memberEmails, {existingRules: rulesAfterImport});
        rulesAfterImport = applyApprovalWorkflowRulesDiff(rulesAfterImport, createDiff);
        rulesDiffs.push(removeDiff, createDiff);
    }

    setApprovalWorkflowRules({policyID: policy.id, rulesDiff: mergeApprovalWorkflowRulesDiffs(existingRules, rulesDiffs), previousRules: rules});
    if (defaultWorkflow) {
        updatePolicyDefaultApprover(defaultWorkflow, policy);
    }
}

/** Set the members of the approval workflow that is currently edited */
function setApprovalWorkflowMembers(members: Member[]) {
    Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {members, pendingInviteMembers: null, errors: null});
}

/** Stage a selection for invitation confirmation without changing the parent editor's accepted members. */
function setApprovalWorkflowPendingInviteMembers(members: Member[] | null) {
    Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {pendingInviteMembers: members});
}

/**
 * Set the approver at the specified index in the approval workflow that is currently edited
 * @param approver - The new approver to set
 * @param approverIndex - The index of the approver to set
 * @param policy - The policy to set the approver for
 */
function setApprovalWorkflowApprover({approver, approverIndex, currentApprovalWorkflow, policy, personalDetailsByEmail, shouldUseApprovalWorkflowRules}: SetApprovalWorkflowApproverParams) {
    if (!currentApprovalWorkflow || !policy?.employeeList || !personalDetailsByEmail) {
        return;
    }

    const approvers: Array<Approver | undefined> = [...currentApprovalWorkflow.approvers];
    approvers[approverIndex] = approver;
    const hrFinalApproverEmail = isMergeHRManagerMode(policy) ? getHRFinalApprover(policy) : undefined;

    // Merge HR in manager mode routes every report through one approver and then its final approver, which only its
    // settings change, so the chain is rebuilt around the chosen approver instead of following their employee settings
    if (hrFinalApproverEmail) {
        approvers.splice(0, approvers.length, approver);
        if (approver.email !== hrFinalApproverEmail) {
            approvers.push({
                email: hrFinalApproverEmail,
                avatar: personalDetailsByEmail[hrFinalApproverEmail]?.avatar,
                displayName: personalDetailsByEmail[hrFinalApproverEmail]?.displayName ?? hrFinalApproverEmail,
                isCircularReference: false,
            });
        }
    } else if (!shouldUseApprovalWorkflowRules && policy.employeeList[approver.email]?.forwardsTo) {
        // Employee settings decide who approves after the approver in every legacy workflow they're in, so the steps after them follow those settings.
        // Approval workflow rules give each workflow its own steps, so the ones the admin set up stay.
        const additionalApprovers = calculateApprovers({employees: policy.employeeList, firstEmail: approver.email, personalDetailsByEmail});

        approvers.splice(approverIndex, approvers.length, ...additionalApprovers);

        // Preserve the reports the approver gets that were passed in, since calculateApprovers reads from stale policy data
        const existingApprover = approvers.at(approverIndex);
        if (existingApprover) {
            approvers[approverIndex] = {...existingApprover, overLimitAmount: approver.overLimitAmount};
        }
    }

    // Always clear the additional approver error when an approver is added
    const errors: Record<string, TranslationPaths | null> = {additionalApprover: null};

    // Check for circular references (approver forwards to themselves) and reset other errors
    const updatedApprovers = approvers.map((existingApprover, index) => {
        if (!existingApprover) {
            return;
        }

        const hasCircularReference = approvers.slice(0, index).some((previousApprover) => existingApprover.email === previousApprover?.email);
        if (hasCircularReference) {
            errors[`approver-${index}`] = 'workflowsPage.approverCircularReference';
        } else {
            errors[`approver-${index}`] = null;
        }

        return {
            ...existingApprover,
            isCircularReference: hasCircularReference,
        };
    });

    Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {approvers: updatedApprovers, errors});
}

/** Clear one approver at the specified index in the approval workflow that is currently edited */
function clearApprovalWorkflowApprover({approverIndex, currentApprovalWorkflow}: ClearApprovalWorkflowApproverParams) {
    if (!currentApprovalWorkflow) {
        return;
    }

    const approvers: Array<Approver | undefined> = [...currentApprovalWorkflow.approvers];
    approvers[approverIndex] = undefined;

    Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {approvers: lodashDropRightWhile(approvers, (approver) => !approver), errors: null});
}

/** Take the approver at the specified index out of the approval workflow that is currently edited, moving up the approvers after them */
function removeApprovalWorkflowApprover({approverIndex, currentApprovalWorkflow}: ClearApprovalWorkflowApproverParams) {
    if (!currentApprovalWorkflow) {
        return;
    }

    const approvers = lodashDropRightWhile(
        currentApprovalWorkflow.approvers.filter((approver, index) => index !== approverIndex),
        (approver) => !approver,
    );
    Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {
        // An approver after the removed one may only have repeated them
        approvers: approvers.map(
            (approver, index) => approver && {...approver, isCircularReference: approvers.slice(0, index).some((previousApprover) => previousApprover?.email === approver.email)},
        ),
        errors: null,
    });
}

/** Clear all approvers of the approval workflow that is currently edited */
function clearApprovalWorkflowApprovers() {
    Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {approvers: []});
}

/** Set whether the user is in the initial creation flow */
function setApprovalWorkflowIsInitialFlow(isInitialFlow: boolean) {
    Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {isInitialFlow});
}

function setApprovalWorkflow(approvalWorkflow: NullishDeep<ApprovalWorkflowOnyx>) {
    Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, approvalWorkflow);
}

type InitializeApprovalCreationDraftParams = {
    /** Members not already in a workflow, used to populate the member picker. */
    availableMembers: Member[];

    /** Approver emails already taken by other workflows. */
    usedApproverEmails: string[];

    /** Whether the draft starts the step-by-step wizard (true) or opens straight on the create page (false). */
    isInitialFlow?: boolean;
};

/** Seed an empty approval workflow draft for the create flow. */
function initializeApprovalCreationDraft({availableMembers, usedApproverEmails, isInitialFlow = INITIAL_APPROVAL_WORKFLOW.isInitialFlow}: InitializeApprovalCreationDraftParams) {
    setApprovalWorkflow({
        ...INITIAL_APPROVAL_WORKFLOW,
        isInitialFlow,
        availableMembers,
        usedApproverEmails,
    });
}

type SelectApprovalWorkflowForEditParams = {
    workflow: ApprovalWorkflow;
    /** Members not already in this workflow — used to populate the picker. */
    defaultWorkflowMembers: Member[];
    /** Approver emails already taken by other workflows. */
    usedApproverEmails: string[];
    /** Override for the approvers list (the Edit page uses this to seed an optimistic agent). */
    approvers?: Approver[];
    /** Identity anchor of the member whose workflow is being edited, preserved across sub-page back routes. */
    memberEmail?: string;
    /** The policy's default workflow, where members taken out of this workflow go back to. */
    defaultApprovalWorkflow?: ApprovalWorkflow;
    /** Set by the "+N more" shortcut, which skips the Edit RHP, so the members page knows to save the workflow itself. */
    isFastEdit?: boolean;
};

/** Commits a workflow to onyx in EDIT mode so any sub-page can be entered directly, skipping the Edit RHP. */
function selectApprovalWorkflowForEdit({
    workflow,
    defaultWorkflowMembers,
    usedApproverEmails,
    approvers,
    memberEmail,
    defaultApprovalWorkflow,
    isFastEdit,
}: SelectApprovalWorkflowForEditParams) {
    setApprovalWorkflow({
        ...workflow,
        approvers: approvers ?? workflow.approvers,
        availableMembers: mergeWorkflowMembersWithAvailableMembers(workflow.members, defaultWorkflowMembers),
        usedApproverEmails,
        action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
        errors: null,
        originalApprovers: workflow.approvers,
        originalMembers: workflow.members,
        defaultApprovalWorkflow,
        memberEmail,
        isFastEdit,
    });
}

function clearApprovalWorkflow() {
    Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, null);
}

/** Changing the first approver discards chain edits and loads the confirmed destination's save scope. */
function selectMemberApprovalWorkflowDestination(currentWorkflow: ApprovalWorkflowOnyx, approver: Approver, destination?: ApprovalWorkflow) {
    const context = currentWorkflow.memberWorkflow;
    if (!context) {
        return;
    }
    const members = [...(destination?.members ?? [])];
    if (!members.some((member) => member.email === context.member.email)) {
        members.push(context.member);
    }
    setApprovalWorkflow({
        ...currentWorkflow,
        members,
        approvers: destination?.approvers ?? [approver],
        isDefault: destination?.isDefault ?? false,
        originalMembers: destination?.members ?? [],
        originalApprovers: destination?.approvers ?? [approver],
        errors: null,
        memberWorkflow: {...context, isConfirmed: true, destination},
    });
}

/** Save the destination, never treating the hidden source members or approvers as removals. */
function saveMemberApprovalWorkflow({approvalWorkflow, policy, rules, shouldUseApprovalWorkflowRules, currentUserLogin}: SaveFastEditApprovalWorkflowParams) {
    const context = approvalWorkflow.memberWorkflow;
    if (!policy || context?.policyID !== policy.id || !hasMemberApprovalWorkflowChanges(approvalWorkflow)) {
        return;
    }
    if (!shouldUseApprovalWorkflowRules && hasUnsafeLegacyMemberWorkflowChanges(approvalWorkflow, policy)) {
        return;
    }
    if (!validateApprovalWorkflow(approvalWorkflow)) {
        return;
    }
    const workflow: ApprovalWorkflow = {
        ...approvalWorkflow,
        isDefault: approvalWorkflow.isDefault || includesEveryWorkspaceMember(getWorkflowMemberEmails(approvalWorkflow.members), policy.employeeList),
    };
    if (!context.destination) {
        const params = {approvalWorkflow: workflow, policy, addExpenseApprovalsTaskReport: undefined, memberEmail: context.member.email};
        if (shouldUseApprovalWorkflowRules) {
            createApprovalWorkflowRules({...params, rules});
        } else {
            createApprovalWorkflow(params);
        }
    } else if (shouldUseApprovalWorkflowRules) {
        updateApprovalWorkflowRules({approvalWorkflow: workflow, initialApprovalWorkflow: context.destination, policy, rules, memberEmail: context.member.email, currentUserLogin});
    } else {
        const approversToRemove = context.destination.approvers.filter((approver) => !workflow.approvers.some((updated) => updated.email === approver.email));
        updateApprovalWorkflow(workflow, [], approversToRemove, policy, context.member.email);
    }
    clearApprovalWorkflow();
}

/**
 * Sends a member that an admin moved by hand back to the approver the HR sync set for them, and clears the manual flag so
 * the sync keeps their approver up to date again. A member whose HR approver is unknown or has left the workspace goes
 * to the HR final approver, which is where the sync sends members without a manager.
 */
function resetMemberApproverToHR(policy: OnyxEntry<Policy>, memberEmail: string) {
    const previousEmployee = policy?.employeeList?.[memberEmail];
    if (!policy || !previousEmployee?.isApproverManual) {
        return;
    }

    const hrApprover = previousEmployee.hrApprover;
    const submitsTo = hrApprover && policy.employeeList?.[hrApprover] ? hrApprover : getWorkflowDefaultApprover(policy);
    const key = `${ONYXKEYS.COLLECTION.POLICY}${policy.id}` as const;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key,
            value: {
                employeeList: {
                    [memberEmail]: {
                        submitsTo,
                        isApproverManual: null,
                        hrApprover: null,
                    },
                },
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key,
            value: {
                employeeList: {
                    [memberEmail]: {
                        submitsTo: previousEmployee.submitsTo ?? null,
                        isApproverManual: true,
                        hrApprover: hrApprover ?? null,
                    },
                },
            },
        },
    ];
    const feedback = buildMemberApproverOnyxData(policy.id, memberEmail);
    optimisticData.push(...feedback.optimisticData);
    successData.push(...feedback.successData);
    failureData.push(...feedback.failureData);

    const parameters: UpdateWorkspaceApprovalParams = {
        policyID: policy.id,
        employees: JSON.stringify([{email: memberEmail, submitsTo, isApproverManual: false}]),
    };
    write(WRITE_COMMANDS.UPDATE_WORKSPACE_APPROVAL, parameters, {
        optimisticData,
        successData,
        failureData,
    });
}

function clearMemberApproverError(policyID: string, memberEmail: string, rules?: OnyxCollection<Rule>) {
    clearApprovalWorkflowRulesErrors({members: buildMembersFromEmails([memberEmail]), rules: filterRulesForPolicy(rules, policyID)});
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {employeeList: {[memberEmail]: {errorFields: {submitsTo: null}}}});
}

type SaveFastEditApprovalWorkflowParams = {
    approvalWorkflow: ApprovalWorkflowOnyx;
    policy: OnyxEntry<Policy>;
    rules: OnyxCollection<Rule>;

    /** Whether the workflow is saved as approval workflow rules rather than on `employeeList` */
    shouldUseApprovalWorkflowRules: boolean;

    /** The current user's login, which decides whether the Workflows page hides Expensify team members. Without it, they count as shown. */
    currentUserLogin?: string;
};

/** Saves the member changes made through the "+N more" shortcut and discards the draft, since no edit page will. */
function saveFastEditApprovalWorkflow({approvalWorkflow, policy, rules, shouldUseApprovalWorkflowRules, currentUserLogin}: SaveFastEditApprovalWorkflowParams) {
    // A workflow with everyone in it leaves every other workflow empty, so it becomes the default one
    const isDefault =
        approvalWorkflow.isDefault ||
        includesEveryWorkspaceMember(getWorkflowMemberEmails(approvalWorkflow.members), policy?.employeeList, shouldFilterExpensifyTeam(policy?.owner, currentUserLogin));
    const workflow: ApprovalWorkflow = {...approvalWorkflow, isDefault, approvers: approvalWorkflow.approvers.filter((approver): approver is Approver => !!approver)};
    const originalMembers = approvalWorkflow.originalMembers ?? [];

    if (shouldUseApprovalWorkflowRules) {
        updateApprovalWorkflowRules({
            approvalWorkflow: workflow,
            initialApprovalWorkflow: {...workflow, members: originalMembers},
            policy,
            rules,
            defaultApprovalWorkflow: approvalWorkflow.defaultApprovalWorkflow,
            currentUserLogin,
        });
    } else {
        const memberEmails = new Set(workflow.members.map((member) => member.email));
        const membersToRemove = originalMembers.filter((originalMember) => !memberEmails.has(originalMember.email));
        updateApprovalWorkflow(workflow, membersToRemove, [], policy);
    }

    clearApprovalWorkflow();
}

type ApprovalWorkflowOnyxValidated = Omit<ApprovalWorkflowOnyx, 'approvers'> & {approvers: Approver[]};

/**
 * Validates the approval workflow and sets the errors on the approval workflow
 * @param approvalWorkflow the approval workflow to validate
 * @returns true if the approval workflow is valid, false otherwise
 */
function validateApprovalWorkflow(approvalWorkflow: ApprovalWorkflowOnyx): approvalWorkflow is ApprovalWorkflowOnyxValidated {
    const errors: Record<string, TranslationPaths> = {};

    for (const [approverIndex, approver] of approvalWorkflow.approvers.entries()) {
        if (!approver) {
            errors[`approver-${approverIndex}`] = 'common.error.fieldRequired';
        }

        if (approver?.isCircularReference) {
            errors[`approver-${approverIndex}`] = 'workflowsPage.approverCircularReference';
        }

        const nonMemberApproverError = getNonMemberApproverError(approver, approvalWorkflow.isDefault);
        if (nonMemberApproverError) {
            errors[`approver-${approverIndex}`] = nonMemberApproverError;
        }

        const previousOverLimitAmount = approverIndex > 0 ? approvalWorkflow.approvers.at(approverIndex - 1)?.overLimitAmount : undefined;
        if (isOverLimitAmountBelowPreviousApprover(approver?.overLimitAmount, previousOverLimitAmount)) {
            errors[`approver-${approverIndex}`] = 'workflowsPage.overLimitAmountBelowPreviousApprover';
        }
    }

    if (!approvalWorkflow.members.length && !approvalWorkflow.isDefault) {
        errors.members = 'common.error.fieldRequired';
    }

    if (!approvalWorkflow.approvers.length) {
        errors.additionalApprover = 'common.error.fieldRequired';
    }

    Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {errors});
    return isEmptyObject(errors);
}

export {
    selectMemberApprovalWorkflowDestination,
    saveMemberApprovalWorkflow,
    clearMemberApproverError,
    resetMemberApproverToHR,
    createApprovalWorkflow,
    createApprovalWorkflowRules,
    importApprovalWorkflowRules,
    removeApprovalWorkflowRules,
    removeApprovalWorkflowForks,
    clearApprovalWorkflowRulesErrors,
    updateApprovalWorkflow,
    updateApprovalWorkflowRules,
    removeApprovalWorkflow,
    setApprovalWorkflowMembers,
    setApprovalWorkflowPendingInviteMembers,
    setApprovalWorkflowApprover,
    setApprovalWorkflow,
    initializeApprovalCreationDraft,
    selectApprovalWorkflowForEdit,
    clearApprovalWorkflowApprover,
    removeApprovalWorkflowApprover,
    clearApprovalWorkflowApprovers,
    clearApprovalWorkflow,
    saveFastEditApprovalWorkflow,
    saveApprovalWorkflowsOnApproversRemoval,
    validateApprovalWorkflow,
    setApprovalWorkflowIsInitialFlow,
};
