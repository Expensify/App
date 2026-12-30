/**
 * One step of the approval workflow being edited: its approver, and in Advanced mode the report total it only gets the
 * reports over.
 */
import Badge from '@components/Badge';
import Button from '@components/Button';
import FormHelpMessage from '@components/FormHelpMessage';
import Icon from '@components/Icon';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import RenderHTML from '@components/RenderHTML';
import ThreeDotsMenu from '@components/ThreeDotsMenu';
import UserPill from '@components/UserPill';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import Parser from '@libs/Parser';
import {isEmptyApprovalStep, isOptionalOverLimitApprover} from '@libs/WorkflowUtils';

import variables from '@styles/variables';

import {callIfAuthenticated} from '@userActions/Session';
import {clearApprovalWorkflowStepApprover, removeApprovalWorkflowApprover} from '@userActions/Workflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {ApprovalWorkflowOnyx} from '@src/types/onyx';

import {authTokenTypeSelector} from '@selectors/Session';
import {Str} from 'expensify-common';
import React from 'react';
import {View} from 'react-native';

type ApprovalWorkflowStepCardProps = {
    approvalWorkflow: ApprovalWorkflowOnyx;

    /** Where the step is in the workflow, from 0 */
    stepIndex: number;

    /** Whether the editor shows the report total conditions */
    isAdvancedMode: boolean;

    /** Whether the step can only get the reports over an amount */
    canHaveCondition: boolean;

    policyID: string;

    /** Currency the report totals are in */
    currency: string;

    /** Error to show under the step, as HTML */
    errorText?: string;

    /** Content shown at the bottom of the card, such as a hint about the approver */
    children?: React.ReactNode;
};

function ApprovalWorkflowStepCard({approvalWorkflow, stepIndex, isAdvancedMode, canHaveCondition, policyID, currency, errorText, children}: ApprovalWorkflowStepCardProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const icons = useMemoizedLazyExpensifyIcons(['Clear', 'Filters', 'Pencil', 'Plus', 'Trashcan']);
    const {translate, formatPhoneNumber} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});

    const step = approvalWorkflow.approvers.at(stepIndex);
    const approver = isEmptyApprovalStep(step) ? undefined : step;
    const approverName = Str.isSMSLogin(approver?.displayName ?? '') ? formatPhoneNumber(approver?.displayName ?? '') : (approver?.displayName ?? '');
    const hasCondition = isOptionalOverLimitApprover(step);
    const shouldShowCondition = isAdvancedMode && hasCondition;
    const shouldShowAddCondition = isAdvancedMode && canHaveCondition && !hasCondition;
    // From a member's profile, the first approver picks the workflow the member joins, so it is only changed through the picker
    const canRemoveApprover = !(approvalWorkflow.memberWorkflow && stepIndex === 0);

    const openApproverPicker = () => Navigation.navigate(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_APPROVER.getRoute(policyID, stepIndex));
    const openCondition = () => Navigation.navigate(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_APPROVAL_LIMIT.getRoute(policyID, stepIndex, !hasCondition));
    const removeApprover = () => clearApprovalWorkflowStepApprover({approverIndex: stepIndex, currentApprovalWorkflow: approvalWorkflow});
    const deleteStep = () => removeApprovalWorkflowApprover({approverIndex: stepIndex, currentApprovalWorkflow: approvalWorkflow});

    const menuItems: PopoverMenuItem[] = [];
    if (shouldShowCondition) {
        menuItems.push({
            text: translate('workflowsApprovalLimitPage.editCondition'),
            icon: icons.Pencil,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_EDIT_CONDITION,
            onSelected: callIfAuthenticated(openCondition, session),
        });
    }
    // Every workflow needs a first step, so only the steps after it can be deleted
    if (stepIndex > 0) {
        menuItems.push({
            text: translate('workflowsApprovalPanel.deleteStep'),
            icon: icons.Trashcan,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_DELETE_STEP,
            onSelected: deleteStep,
        });
    }

    return (
        <View style={[styles.borderedContentCardLarge, styles.p4, styles.gap3]}>
            <View style={[styles.flexRow, styles.alignItemsCenter, styles.justifyContentBetween]}>
                <Badge
                    success
                    text={translate('workflowsApprovalPanel.step', {stepNumber: stepIndex + 1})}
                    badgeStyles={styles.ml0}
                />
                {menuItems.length > 0 && (
                    <ThreeDotsMenu
                        shouldSelfPosition
                        iconStyles={[styles.h7, styles.mtn1, styles.mbn1]}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_STEP_MENU}
                        menuItems={menuItems}
                    />
                )}
            </View>
            <View style={styles.gap2}>
                {shouldShowCondition && (
                    <PressableWithFeedback
                        onPress={callIfAuthenticated(openCondition, session)}
                        accessibilityRole={CONST.ROLE.BUTTON}
                        accessibilityLabel={translate('workflowsPage.ifReportIsOver', {amount: convertToDisplayString(step?.overLimitAmount, currency)})}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_CONDITION}
                        style={[styles.renderHTML, styles.flexRow, styles.alignItemsCenter, styles.alignSelfStart, styles.mw100]}
                    >
                        <View style={styles.flexShrink1}>
                            <RenderHTML html={translate('workflowsApprovalPanel.ifReportIsOver', {amount: convertToDisplayString(step?.overLimitAmount, currency)})} />
                        </View>
                        <Icon
                            src={icons.Pencil}
                            width={variables.iconSizeExtraSmall}
                            height={variables.iconSizeExtraSmall}
                            additionalStyles={styles.ml2}
                            fill={theme.icon}
                        />
                    </PressableWithFeedback>
                )}
                {/* The buttons start at their own width, so one that doesn't fit beside the approver moves to the next line instead of being cut off */}
                <View style={[styles.flexRow, styles.flexWrap, styles.gap2]}>
                    {approver ? (
                        <View
                            style={[
                                styles.flexRow,
                                styles.alignItemsCenter,
                                styles.alignSelfStart,
                                styles.userPill,
                                styles.borderRadiusNormal,
                                styles.mw100,
                                styles.h10,
                                styles.pl2,
                                styles.pr3,
                                styles.gap2,
                            ]}
                        >
                            <PressableWithFeedback
                                onPress={callIfAuthenticated(openApproverPicker, session)}
                                accessibilityRole={CONST.ROLE.BUTTON}
                                accessibilityLabel={[approverName, errorText ? Parser.htmlToText(errorText) : undefined].filter(Boolean).join('. ')}
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_APPROVER}
                                style={styles.flexShrink1}
                                wrapperStyle={styles.flexShrink1}
                            >
                                <UserPill
                                    avatar={approver.avatar}
                                    displayName={approver.displayName}
                                    email={approver.email}
                                    avatarSize={CONST.AVATAR_SIZE.X_SMALL}
                                    avatarGapStyle={styles.gap2}
                                    style={[styles.borderNone, styles.p0]}
                                />
                            </PressableWithFeedback>
                            {canRemoveApprover && (
                                <PressableWithFeedback
                                    onPress={removeApprover}
                                    accessibilityRole={CONST.ROLE.BUTTON}
                                    accessibilityLabel={translate('workflowsApprovalPanel.removeApprover', {approverName})}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_REMOVE_APPROVER}
                                >
                                    <Icon
                                        src={icons.Clear}
                                        fill={theme.icon}
                                        width={variables.iconSizeSmall}
                                        height={variables.iconSizeSmall}
                                    />
                                </PressableWithFeedback>
                            )}
                        </View>
                    ) : (
                        <Button
                            onPress={callIfAuthenticated(openApproverPicker, session)}
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_ADD_APPROVER}
                            style={styles.flexGrow1}
                        >
                            <Button.Icon src={icons.Plus} />
                            <Button.Text>{translate('workflowsApprovalPanel.addApprover')}</Button.Text>
                        </Button>
                    )}
                    {shouldShowAddCondition && (
                        <Button
                            onPress={callIfAuthenticated(openCondition, session)}
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_ADD_CONDITION}
                            // Beside an approver it hugs its text. In an empty step it shares the row with Add approver.
                            style={approver ? undefined : styles.flexGrow1}
                        >
                            <Button.Icon src={icons.Filters} />
                            <Button.Text>{translate('workflowsApprovalLimitPage.addCondition')}</Button.Text>
                        </Button>
                    )}
                </View>
            </View>
            {!!errorText && (
                <FormHelpMessage
                    message={errorText}
                    isError
                    shouldShowRedDotIndicator
                    shouldRenderMessageAsHTML
                    // Top alignment keeps the dot on the first line of a message that wraps. The required field message is one short
                    // line, so it's centered with the dot.
                    style={[errorText !== translate('common.error.fieldRequired') && styles.alignItemsStart, styles.mt0, styles.mb0]}
                />
            )}
            {children}
        </View>
    );
}

export default ApprovalWorkflowStepCard;
