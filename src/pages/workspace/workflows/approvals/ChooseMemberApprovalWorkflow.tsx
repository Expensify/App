/** Choose a shared destination when the rules engine has several workflows with the selected first approver. */
import ApprovalWorkflowSection from '@components/ApprovalWorkflowSection';
import Button from '@components/Button';
import Header from '@components/Header';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {getApproverChainKey} from '@libs/WorkflowUtils';

import CONST from '@src/CONST';
import type ApprovalWorkflow from '@src/types/onyx/ApprovalWorkflow';

import React from 'react';

type ChooseMemberApprovalWorkflowProps = {
    matches: ApprovalWorkflow[];
    currency?: string;
    approverName: string;
    memberName: string;
    onSelect: (workflow?: ApprovalWorkflow) => void;
    onBack: () => void;
};

function ChooseMemberApprovalWorkflow({matches, currency, approverName, memberName, onSelect, onBack}: ChooseMemberApprovalWorkflowProps) {
    const {translate, formatPhoneNumber} = useLocalize();
    const styles = useThemeStyles();
    return (
        <ScreenWrapper
            testID="ChooseMemberApprovalWorkflow"
            enableEdgeToEdgeBottomSafeAreaPadding
        >
            <Header>
                <Header.BackButton onPress={onBack} />
                <Header.Title title={translate('workflowsEditApprovalsPage.chooseWorkflow')} />
            </Header>
            <ScrollView contentContainerStyle={styles.ph5}>
                <Text style={[styles.textSupporting, styles.mt3]}>
                    {translate('workflowsEditApprovalsPage.chooseWorkflowDescription', {approver: formatPhoneNumber(approverName), member: formatPhoneNumber(memberName)})}
                </Text>
                {matches.map((workflow) => (
                    <ApprovalWorkflowSection
                        key={`${getApproverChainKey(workflow.approvers)}-${workflow.isDefault}-${workflow.members.at(0)?.email}`}
                        approvalWorkflow={workflow}
                        currency={currency}
                        onPress={() => onSelect(workflow)}
                    />
                ))}
                <Button
                    onPress={() => onSelect()}
                    style={styles.mv6}
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.MEMBER_WORKFLOW_CREATE}
                >
                    <Button.Text>{translate('workflowsEditApprovalsPage.createNewWorkflow')}</Button.Text>
                </Button>
            </ScrollView>
        </ScreenWrapper>
    );
}

export default ChooseMemberApprovalWorkflow;
