/** Choose a shared destination when the rules engine has several workflows with the selected first approver. */
import Header from '@components/Header';
import MenuItem from '@components/MenuItem';
import RadioButton from '@components/RadioButton';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import sortAlphabetically from '@libs/sortAlphabetically';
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

type MemberApprovalWorkflowRowProps = {
    workflow: ApprovalWorkflow;
    currency: string;
    onSelect: (workflow: ApprovalWorkflow) => void;
};

function MemberApprovalWorkflowRow({workflow, currency, onSelect}: MemberApprovalWorkflowRowProps) {
    const {translate, formatPhoneNumber, localeCompare} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const styles = useThemeStyles();
    const members = workflow.isDefault
        ? translate('workspace.common.everyone')
        : sortAlphabetically([...workflow.members], 'displayName', localeCompare)
              .map((member) => formatPhoneNumber(member.displayName))
              .join(', ');
    const chain = workflow.approvers
        .map((approver) => {
            const name = formatPhoneNumber(approver.displayName);
            return approver.overLimitAmount === undefined
                ? name
                : `${name} (${translate('workflowsPage.ifReportIsOver', {amount: convertToDisplayString(approver.overLimitAmount, currency)})})`;
        })
        .join(' › ');
    const label = `${members}, ${chain}`;
    const selectWorkflow = () => onSelect(workflow);

    return (
        <MenuItem.Root
            onPress={selectWorkflow}
            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.MEMBER_WORKFLOW_SELECT}
            style={styles.ph0}
            accessibilityLabel={label}
            accessibilityState={{checked: false}}
        >
            <MenuItem.Row>
                <MenuItem.Content>
                    <MenuItem.Title numberOfLines={0}>{members}</MenuItem.Title>
                    <MenuItem.Description numberOfLines={0}>{chain}</MenuItem.Description>
                </MenuItem.Content>
                <MenuItem.Trailing>
                    <RadioButton
                        isChecked={false}
                        onPress={selectWorkflow}
                        accessibilityLabel={label}
                        accessible={false}
                        tabIndex={-1}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.MEMBER_WORKFLOW_SELECT}
                    />
                </MenuItem.Trailing>
            </MenuItem.Row>
        </MenuItem.Root>
    );
}

function ChooseMemberApprovalWorkflow({matches, currency = CONST.CURRENCY.USD, approverName, memberName, onSelect, onBack}: ChooseMemberApprovalWorkflowProps) {
    const {translate, formatPhoneNumber} = useLocalize();
    const styles = useThemeStyles();
    const icons = useMemoizedLazyExpensifyIcons(['Plus']);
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
                    <MemberApprovalWorkflowRow
                        key={`${getApproverChainKey(workflow.approvers)}-${workflow.isDefault}-${workflow.members.at(0)?.email}`}
                        workflow={workflow}
                        currency={currency}
                        onSelect={onSelect}
                    />
                ))}
                <MenuItem.Root
                    onPress={() => onSelect()}
                    style={[styles.ph0, styles.mv3]}
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.MEMBER_WORKFLOW_CREATE}
                >
                    <MenuItem.Row>
                        <MenuItem.Leading>
                            <MenuItem.Icon src={icons.Plus} />
                        </MenuItem.Leading>
                        <MenuItem.Content>
                            <MenuItem.Title>{translate('workflowsEditApprovalsPage.createNewWorkflow')}</MenuItem.Title>
                            <MenuItem.Description numberOfLines={0}>
                                {translate('workflowsEditApprovalsPage.createNewWorkflowDescription', {member: formatPhoneNumber(memberName), approver: formatPhoneNumber(approverName)})}
                            </MenuItem.Description>
                        </MenuItem.Content>
                        <MenuItem.Trailing>
                            <MenuItem.Chevron />
                        </MenuItem.Trailing>
                    </MenuItem.Row>
                </MenuItem.Root>
            </ScrollView>
        </ScreenWrapper>
    );
}

export default ChooseMemberApprovalWorkflow;
