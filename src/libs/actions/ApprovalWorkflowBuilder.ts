/**
 * Actions of the single-panel approval workflow builder, for the draft behavior that differs from the step-by-step pages: a step
 * can be empty and still hold its place and condition. Everything the two share stays in the Workflow actions.
 */
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {
    buildEmptyApprovalStep,
    calculateApprovers,
    getNonMemberApproverError,
    INITIAL_APPROVAL_WORKFLOW,
    isEmptyApprovalStep,
    isOverLimitAmountBelowPreviousApprover,
} from '@libs/WorkflowUtils';

import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ApprovalWorkflowOnyx, PersonalDetailsList, Policy} from '@src/types/onyx';
import type {Approver, Member} from '@src/types/onyx/ApprovalWorkflow';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import {clearApprovalWorkflow, selectApprovalWorkflowForEdit, setApprovalWorkflow} from './Workflow';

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
 * Set the approver at the specified index in the approval workflow that is currently edited
 * @param approver - The new approver to set
 * @param approverIndex - The index of the approver to set
 * @param policy - The policy to set the approver for
 */
function setApprovalBuilderApprover({approver, approverIndex, currentApprovalWorkflow, policy, personalDetailsByEmail, shouldUseApprovalWorkflowRules}: SetApprovalWorkflowApproverParams) {
    if (!currentApprovalWorkflow || !policy?.employeeList || !personalDetailsByEmail) {
        return;
    }

    const approvers: Array<Approver | undefined> = [...currentApprovalWorkflow.approvers];
    approvers[approverIndex] = approver;

    // Employee settings decide who approves after the approver in every legacy workflow they're in, so the steps after them follow those settings.
    // Approval workflow rules give each workflow its own steps, so the ones the admin set up stay.
    if (!shouldUseApprovalWorkflowRules && policy.employeeList[approver.email]?.forwardsTo) {
        const additionalApprovers = calculateApprovers({employees: policy.employeeList, firstEmail: approver.email, personalDetailsByEmail});

        approvers.splice(approverIndex, approvers.length, ...additionalApprovers);

        // Preserve the reports the approver gets that were passed in, since calculateApprovers reads from stale policy data
        const existingApprover = approvers.at(approverIndex);
        if (existingApprover) {
            approvers[approverIndex] = {...existingApprover, overLimitAmount: approver.overLimitAmount};
        }
    }

    const errors: Record<string, TranslationPaths | null> = {};

    // Check for circular references (approver forwards to themselves) and reset other errors
    const updatedApprovers = approvers.map((existingApprover, index) => {
        if (!existingApprover) {
            return;
        }

        const hasCircularReference = !isEmptyApprovalStep(existingApprover) && approvers.slice(0, index).some((previousApprover) => existingApprover.email === previousApprover?.email);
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

/** Flag each approver who repeats an approver before them, since a change to an earlier step can add or resolve a repeat */
function getApproversWithCircularReferences(approvers: Array<Approver | undefined>): Array<Approver | undefined> {
    return approvers.map(
        (approver, index) =>
            approver && {
                ...approver,
                isCircularReference: !isEmptyApprovalStep(approver) && approvers.slice(0, index).some((previousApprover) => previousApprover?.email === approver.email),
            },
    );
}

/** Take the step at the specified index out of the approval workflow that is currently edited, moving up the steps after it */
function removeApprovalBuilderStep({approverIndex, currentApprovalWorkflow}: ClearApprovalWorkflowApproverParams) {
    if (!currentApprovalWorkflow) {
        return;
    }

    const approvers = currentApprovalWorkflow.approvers.filter((approver, index) => index !== approverIndex);
    Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {approvers: getApproversWithCircularReferences(approvers), errors: null});
}

/** Add an empty step at the end of the approval workflow that is currently edited */
function addApprovalWorkflowStep(currentApprovalWorkflow: ApprovalWorkflowOnyx | undefined) {
    if (!currentApprovalWorkflow) {
        return;
    }

    Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {approvers: [...currentApprovalWorkflow.approvers, undefined]});
}

/**
 * Take the approver off a step of the approval workflow that is currently edited, keeping the step in its place. The step keeps
 * its condition, so the approver picked next only gets the reports over its amount too.
 */
function clearApprovalWorkflowStepApprover({approverIndex, currentApprovalWorkflow}: ClearApprovalWorkflowApproverParams) {
    if (!currentApprovalWorkflow) {
        return;
    }

    const approvers: Array<Approver | undefined> = [...currentApprovalWorkflow.approvers];
    const overLimitAmount = approvers.at(approverIndex)?.overLimitAmount;
    approvers[approverIndex] = buildEmptyApprovalStep(overLimitAmount);

    Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {approvers: getApproversWithCircularReferences(approvers), errors: {[`approver-${approverIndex}`]: null}});
}

type SetApprovalWorkflowStepConditionParams = ClearApprovalWorkflowApproverParams & {
    /** Report total, in cents, the step only gets the reports over. Undefined when it gets every report. */
    overLimitAmount: number | undefined;
};

/** Set the reports a step of the approval workflow that is currently edited gets, whether or not it has an approver yet */
function setApprovalWorkflowStepCondition({approverIndex, overLimitAmount, currentApprovalWorkflow}: SetApprovalWorkflowStepConditionParams) {
    if (!currentApprovalWorkflow) {
        return;
    }

    const approvers: Array<Approver | undefined> = [...currentApprovalWorkflow.approvers];
    const approver = approvers.at(approverIndex);
    if (isEmptyApprovalStep(approver)) {
        approvers[approverIndex] = buildEmptyApprovalStep(overLimitAmount);
    } else if (approver) {
        approvers[approverIndex] = {...approver, overLimitAmount};
    }

    const errors: Record<string, null> = {[`approver-${approverIndex}`]: null};

    // The next step's amount is checked against this one, so that error may no longer apply
    const nextStepErrorKey = `approver-${approverIndex + 1}`;
    if (currentApprovalWorkflow.errors?.[nextStepErrorKey] === 'workflowsPage.overLimitAmountBelowPreviousApprover') {
        errors[nextStepErrorKey] = null;
    }

    Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {approvers, errors});
}

/** Errors about a step's condition */
const CONDITION_ERRORS = new Set<TranslationPaths>(['workflowsPage.overLimitAmountBelowPreviousApprover']);

/** Clear the errors about step conditions, which Simple hides along with the conditions they point at */
function clearApprovalWorkflowConditionErrors(currentApprovalWorkflow: ApprovalWorkflowOnyx | undefined) {
    const errors: Record<string, null> = {};
    for (const [key, error] of Object.entries(currentApprovalWorkflow?.errors ?? {})) {
        if (CONDITION_ERRORS.has(error)) {
            errors[key] = null;
        }
    }
    if (isEmptyObject(errors)) {
        return;
    }

    Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {errors});
}

type InitializeApprovalBuilderDraftParams = {
    /** Workspace the workflow is created in */
    policyID: string;

    /** Members not already in a workflow, used to populate the member picker. */
    availableMembers: Member[];

    /** Approver emails already taken by other workflows. */
    usedApproverEmails: string[];
};

/** Seed an empty approval workflow draft for the create flow. */
function initializeApprovalBuilderDraft({policyID, availableMembers, usedApproverEmails}: InitializeApprovalBuilderDraftParams) {
    setApprovalWorkflow({
        ...INITIAL_APPROVAL_WORKFLOW,
        // The shared initial draft starts the step-by-step wizard, which the builder has no use for
        isInitialFlow: false,
        policyID,
        availableMembers,
        usedApproverEmails,
    });
}

type InitializeApprovalBuilderEditDraftParams = Parameters<typeof selectApprovalWorkflowForEdit>[0] & {
    /** Workspace the workflow belongs to */
    policyID: string;
};

/**
 * Seed the draft of an existing workflow. The draft records its workspace, since workflows of two workspaces can start with the
 * same approver and the edit page would otherwise resume one workspace's changes in the other.
 */
function initializeApprovalBuilderEditDraft({policyID, ...params}: InitializeApprovalBuilderEditDraftParams) {
    selectApprovalWorkflowForEdit(params);
    Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {policyID});
}

/**
 * Drops the draft of an editor that's about to close. The draft outlives the page, so opening its URL again would otherwise
 * resume the discarded changes. Clearing waits for the close animation, so the editor doesn't empty while it slides away.
 */
function clearApprovalWorkflowAfterClose() {
    TransitionTracker.runAfterTransitions({callback: clearApprovalWorkflow, waitForUpcomingTransition: 'navigation'});
}

type ApprovalWorkflowOnyxValidated = Omit<ApprovalWorkflowOnyx, 'approvers'> & {approvers: Approver[]};

/**
 * Validates the approval workflow and sets the errors on the approval workflow
 * @param approvalWorkflow the approval workflow to validate
 * @returns true if the approval workflow is valid, false otherwise
 */
function validateApprovalBuilderWorkflow(approvalWorkflow: ApprovalWorkflowOnyx): approvalWorkflow is ApprovalWorkflowOnyxValidated {
    const errors: Record<string, TranslationPaths> = {};

    for (const [approverIndex, approver] of approvalWorkflow.approvers.entries()) {
        if (isEmptyApprovalStep(approver)) {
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

    // The editor still shows an empty Step 1 when there are no approvers, so the error goes there
    if (!approvalWorkflow.approvers.length) {
        errors['approver-0'] = 'common.error.fieldRequired';
    }

    Onyx.merge(ONYXKEYS.APPROVAL_WORKFLOW, {errors});
    return isEmptyObject(errors);
}

export {
    initializeApprovalBuilderDraft,
    initializeApprovalBuilderEditDraft,
    setApprovalBuilderApprover,
    validateApprovalBuilderWorkflow,
    removeApprovalBuilderStep,
    addApprovalWorkflowStep,
    clearApprovalWorkflowStepApprover,
    setApprovalWorkflowStepCondition,
    clearApprovalWorkflowConditionErrors,
    clearApprovalWorkflowAfterClose,
};
