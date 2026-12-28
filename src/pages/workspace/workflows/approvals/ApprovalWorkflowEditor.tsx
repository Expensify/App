import Button from '@components/Button';
import FormHelpMessage from '@components/FormHelpMessage';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ScrollView from '@components/ScrollView';
import TabSelectorBase from '@components/TabSelector/TabSelectorBase';
import TabSelectorContextProvider from '@components/TabSelector/TabSelectorContext';
import type {TabSelectorBaseItem} from '@components/TabSelector/types';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useShouldUseApprovalWorkflowRules from '@hooks/useShouldUseApprovalWorkflowRules';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import {isControlPolicy} from '@libs/PolicyUtils';
import {canApprovalStepHaveCondition, getNonMemberApproverError, getWorkflowKey, isEmptyApprovalStep} from '@libs/WorkflowUtils';

import {callIfAuthenticated} from '@userActions/Session';
import {addApprovalWorkflowStep, clearApprovalWorkflowConditionErrors} from '@userActions/Workflow';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {ApprovalWorkflowOnyx, Policy} from '@src/types/onyx';
import type {Approver} from '@src/types/onyx/ApprovalWorkflow';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';

import type {ComponentRef, ForwardedRef} from 'react';
// eslint-disable-next-line no-restricted-imports
import type {ScrollView as ScrollViewRN} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {authTokenTypeSelector} from '@selectors/Session';
import {Str} from 'expensify-common';
import React from 'react';
import {View} from 'react-native';

import ApprovalWorkflowMembersField from './ApprovalWorkflowMembersField';
import ApprovalWorkflowNameField from './ApprovalWorkflowNameField';
import ApprovalWorkflowStepCard from './ApprovalWorkflowStepCard';

type ApprovalWorkflowEditorMode = ValueOf<typeof CONST.APPROVAL_WORKFLOW.EDITOR_MODE>;

type ApprovalWorkflowEditorProps = {
    approvalWorkflow: ApprovalWorkflowOnyx;

    /** The policy for the current route */
    policy: OnyxEntry<Policy>;

    policyID: string;

    /** Whether the steps show their report total conditions */
    mode: ApprovalWorkflowEditorMode;

    onModeChange: (mode: ApprovalWorkflowEditorMode) => void;

    /** Undefined when the workflow can't have a name */
    suggestedName: string | undefined;

    ref: ForwardedRef<ComponentRef<typeof ScrollViewRN>>;
};

function ApprovalWorkflowEditor({approvalWorkflow, policy, policyID, mode, onModeChange, suggestedName, ref}: ApprovalWorkflowEditorProps) {
    const icons = useMemoizedLazyExpensifyIcons(['Gear', 'Plus', 'Workflows']);
    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();
    const shouldUseApprovalWorkflowRules = useShouldUseApprovalWorkflowRules();
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const currency = policy?.outputCurrency ?? CONST.CURRENCY.USD;
    const isControlWorkspace = isControlPolicy(policy);
    const isAdvancedMode = mode === CONST.APPROVAL_WORKFLOW.EDITOR_MODE.ADVANCED;
    const approvers = approvalWorkflow.approvers;
    const isNewMemberWorkflow = !!approvalWorkflow.memberWorkflow?.isConfirmed && !approvalWorkflow.memberWorkflow.destination;
    let memberDescriptionKey: TranslationPaths = 'workflowsEditApprovalsPage.memberChangeDescription';
    if (isNewMemberWorkflow) {
        memberDescriptionKey = 'workflowsEditApprovalsPage.memberNewWorkflowDescription';
    } else if (approvalWorkflow.memberWorkflow?.isConfirmed) {
        memberDescriptionKey = 'workflowsEditApprovalsPage.memberJoinWorkflowDescription';
    }

    // A new workflow starts with an empty first step, since every workflow needs one
    const stepCount = Math.max(approvers.length, 1);
    const canAddStep = approvers.length > 0 && !isEmptyApprovalStep(approvers.at(-1));

    const navigateToUpgrade = () => Navigation.navigate(ROUTES.WORKSPACE_UPGRADE.getRoute(policyID, CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvals.alias, Navigation.getActiveRoute()));

    const getApprovalPendingAction = (index: number) => {
        // The approver's own `pendingAction` comes first. It's set while an agent added from Workflows > Add agent waits for
        // the CREATE_AGENT response, and the opacity tells the admin the server hasn't confirmed the agent yet.
        const approverPendingAction = approvers.at(index)?.pendingAction;
        if (approverPendingAction) {
            return approverPendingAction;
        }
        let pendingAction: PendingAction | undefined;
        if (index === 0) {
            for (const member of approvalWorkflow.members) {
                pendingAction = pendingAction ?? member.pendingFields?.submitsTo;
            }
            return pendingAction;
        }
        const previousApprover = approvers.at(index - 1);
        const previousMember = approvalWorkflow.members.find((member) => member?.email === previousApprover?.email);
        return previousMember?.pendingFields?.forwardsTo;
    };

    const approverErrorMessage = (approver: Approver | undefined, approverIndex: number) => {
        const previousApprover = approvers.slice(0, approverIndex).findLast(Boolean);
        const error = approvalWorkflow.errors?.[`approver-${approverIndex}`];

        // Flag a route to a non-member as soon as the editor opens, rather than only after a Save attempt
        const nonMemberApproverError = getNonMemberApproverError(approver, approvalWorkflow.isDefault);
        if (!error && nonMemberApproverError) {
            return translate(nonMemberApproverError);
        }

        if (!error) {
            return;
        }

        if (error === 'workflowsPage.approverCircularReference') {
            if (!previousApprover || !approver) {
                return;
            }
            return translate(
                'workflowsPage.approverCircularReference',
                Str.isSMSLogin(approver.displayName) ? formatPhoneNumber(approver.displayName) : approver.displayName,
                Str.isSMSLogin(previousApprover.displayName) ? formatPhoneNumber(previousApprover.displayName) : previousApprover.displayName,
            );
        }

        return translate(error);
    };

    // Report total conditions are a Control feature, so Advanced is where a Collect workspace upgrades
    const selectMode = (selectedMode: string) => {
        const isAdvancedSelected = selectedMode === CONST.APPROVAL_WORKFLOW.EDITOR_MODE.ADVANCED;
        if (isAdvancedSelected && !isControlWorkspace) {
            navigateToUpgrade();
            return;
        }
        if (!isAdvancedSelected) {
            clearApprovalWorkflowConditionErrors(approvalWorkflow);
        }
        onModeChange(isAdvancedSelected ? CONST.APPROVAL_WORKFLOW.EDITOR_MODE.ADVANCED : CONST.APPROVAL_WORKFLOW.EDITOR_MODE.SIMPLE);
    };

    // Approving in several steps is a Control feature, so adding a second step is where a Collect workspace upgrades
    const addStep = () => {
        if (!isControlWorkspace) {
            navigateToUpgrade();
            return;
        }
        addApprovalWorkflowStep(approvalWorkflow);
    };

    const modeTabs: Array<TabSelectorBaseItem<ApprovalWorkflowEditorMode>> = [
        {
            key: CONST.APPROVAL_WORKFLOW.EDITOR_MODE.SIMPLE,
            title: translate('workflowsApprovalPanel.simple'),
            icon: icons.Workflows,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_MODE.SIMPLE,
        },
        {
            key: CONST.APPROVAL_WORKFLOW.EDITOR_MODE.ADVANCED,
            title: translate('workflowsApprovalPanel.advanced'),
            icon: icons.Gear,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_MODE.ADVANCED,
        },
    ];

    return (
        <ScrollView
            style={styles.flex1}
            ref={ref}
            addBottomSafeAreaPadding
        >
            <View style={[styles.mh5, styles.pb5]}>
                {isNewMemberWorkflow && <Text style={[styles.textHeadlineH1, styles.mv3]}>{translate('workflowsEditApprovalsPage.memberNewWorkflowHeader')}</Text>}
                {suggestedName !== undefined && (
                    <View style={[styles.mt2, styles.mb4]}>
                        <ApprovalWorkflowNameField
                            // Choosing another destination for a member loads another workflow, whose name replaces what was typed
                            key={getWorkflowKey(approvalWorkflow.originalApprovers, approvalWorkflow.originalName)}
                            name={approvalWorkflow.name}
                            suggestedName={suggestedName}
                        />
                    </View>
                )}
                <Text
                    variant="textStrong"
                    style={[styles.mt2, styles.mb3]}
                >
                    {translate('workflowsApprovalPanel.whoIsThisFor')}
                </Text>
                <ApprovalWorkflowMembersField
                    approvalWorkflow={approvalWorkflow}
                    policy={policy}
                />
                {!!approvalWorkflow.memberWorkflow && (
                    <Text style={[styles.textSupporting, styles.mt2]}>
                        {translate(memberDescriptionKey, {
                            member: Str.isSMSLogin(approvalWorkflow.memberWorkflow.member.displayName)
                                ? formatPhoneNumber(approvalWorkflow.memberWorkflow.member.displayName)
                                : approvalWorkflow.memberWorkflow.member.displayName,
                        })}
                    </Text>
                )}
                <View style={[styles.mt6, styles.mb4]}>
                    <TabSelectorContextProvider activeTabKey={mode}>
                        <TabSelectorBase
                            tabs={modeTabs}
                            activeTabKey={mode}
                            onTabPress={selectMode}
                            contentContainerStyles={[styles.ph0, styles.pb0]}
                            equalWidth
                        />
                    </TabSelectorContextProvider>
                </View>
                {Array.from({length: stepCount}, (_, stepIndex) => {
                    const approver = approvers.at(stepIndex);
                    const errorText = approverErrorMessage(isEmptyApprovalStep(approver) ? undefined : approver, stepIndex);
                    // Without rules an approver has one employeeList entry shared by every workflow they are in, so an edit here
                    // reaches all of them. With rules each workflow routes through its own rules and the edit stays in this one.
                    const isApproverInMultipleWorkflows =
                        !shouldUseApprovalWorkflowRules && !errorText && !!approver?.email && approvalWorkflow.usedApproverEmails.some((approverEmail) => approverEmail === approver.email);

                    return (
                        <OfflineWithFeedback
                            // eslint-disable-next-line react/no-array-index-key
                            key={`step-${approver?.email}-${stepIndex}`}
                            pendingAction={getApprovalPendingAction(stepIndex)}
                        >
                            {stepIndex > 0 && <View style={[styles.borderLeft, styles.h7, styles.alignSelfCenter]} />}
                            <ApprovalWorkflowStepCard
                                approvalWorkflow={approvalWorkflow}
                                stepIndex={stepIndex}
                                isAdvancedMode={isAdvancedMode}
                                canHaveCondition={canApprovalStepHaveCondition(stepIndex)}
                                policyID={policyID}
                                currency={currency}
                                errorText={errorText}
                            >
                                {isApproverInMultipleWorkflows && (
                                    <FormHelpMessage
                                        isError={false}
                                        shouldShowRedDotIndicator={false}
                                        message={translate('workflowsPage.approverInMultipleWorkflows')}
                                        style={[styles.mt0, styles.mb0]}
                                    />
                                )}
                            </ApprovalWorkflowStepCard>
                        </OfflineWithFeedback>
                    );
                })}
                {canAddStep && (
                    <>
                        <View style={[styles.borderLeft, styles.h7, styles.alignSelfCenter]} />
                        {/* As wide as one of a step's two buttons: the card's padding on each side, and half of what's left after their gap */}
                        <View style={[styles.flexRow, styles.ph4, styles.gap1]}>
                            <View style={styles.flex1} />
                            <Button
                                onPress={callIfAuthenticated(addStep, session)}
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_ADDITIONAL_APPROVER}
                                style={styles.flex2}
                            >
                                <Button.Icon src={icons.Plus} />
                                <Button.Text>{translate('workflowsApprovalPanel.addStep')}</Button.Text>
                            </Button>
                            <View style={styles.flex1} />
                        </View>
                    </>
                )}
            </View>
        </ScrollView>
    );
}

export default ApprovalWorkflowEditor;
export type {ApprovalWorkflowEditorMode};
