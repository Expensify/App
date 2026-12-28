/** Choose a shared destination when the rules engine has several workflows with the selected first approver. */
import Header from '@components/Header';
import InlineIcon from '@components/Icon/InlineIcon';
import MenuItem from '@components/MenuItem';
import RadioButton from '@components/RadioButton';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import sortAlphabetically from '@libs/sortAlphabetically';
import {getApproverChainKey} from '@libs/WorkflowUtils';

import CONST from '@src/CONST';
import type ApprovalWorkflow from '@src/types/onyx/ApprovalWorkflow';

import React from 'react';
import {View} from 'react-native';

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
    const icons = useMemoizedLazyExpensifyIcons(['ArrowRight']);
    const theme = useTheme();
    const styles = useThemeStyles();
    const members = workflow.isDefault
        ? translate('workspace.common.everyone')
        : sortAlphabetically([...workflow.members], 'displayName', localeCompare)
              .map((member) => formatPhoneNumber(member.displayName))
              .join(', ');
    const approverLabels = workflow.approvers.map((approver) => {
        const name = formatPhoneNumber(approver.displayName);
        return approver.overLimitAmount === undefined
            ? name
            : `${name} (${translate('workflowsApprovalForkPage.overAmount', {amount: convertToDisplayString(approver.overLimitAmount, currency)})})`;
    });
    const chain = approverLabels.join(' › ');
    const label = [workflow.name, members, chain].filter(Boolean).join(', ');
    const selectWorkflow = () => onSelect(workflow);

    return (
        <MenuItem.Root
            onPress={selectWorkflow}
            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.MEMBER_WORKFLOW_SELECT}
            accessibilityLabel={label}
        >
            <MenuItem.Row>
                <MenuItem.Content>
                    <MenuItem.Title numberOfLines={0}>{workflow.name ?? members}</MenuItem.Title>
                    {!!workflow.name && <Text style={[styles.textLabelSupporting, styles.breakWord, styles.textLineHeightNormal]}>{members}</Text>}
                    <Text style={[styles.textLabelSupporting, styles.breakWord, styles.textLineHeightNormal]}>
                        {approverLabels.map((name, index) => (
                            <React.Fragment key={workflow.approvers.at(index)?.email}>
                                {index > 0 && (
                                    <>
                                        {' '}
                                        <InlineIcon
                                            src={icons.ArrowRight}
                                            size={CONST.ICON_SIZE.SMALL}
                                            fill={theme.icon}
                                        />{' '}
                                    </>
                                )}
                                {name}
                            </React.Fragment>
                        ))}
                    </Text>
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
    const createTitle = translate('workflowsEditApprovalsPage.createNewWorkflow');
    const createDescription = translate('workflowsEditApprovalsPage.createNewWorkflowDescription', {member: formatPhoneNumber(memberName), approver: formatPhoneNumber(approverName)});
    return (
        <ScreenWrapper
            testID="ChooseMemberApprovalWorkflow"
            enableEdgeToEdgeBottomSafeAreaPadding
        >
            <Header>
                <Header.BackButton onPress={onBack} />
                <Header.Title title={translate('workflowsEditApprovalsPage.chooseWorkflow')} />
            </Header>
            <ScrollView>
                <Text style={[styles.textSupporting, styles.mt3, styles.mb3, styles.ph5]}>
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
                <View
                    style={[styles.mh5, styles.mv3, styles.borderTop]}
                    testID="member-workflow-divider"
                />
                <MenuItem.Root
                    onPress={() => onSelect()}
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.MEMBER_WORKFLOW_CREATE}
                    accessibilityLabel={`${createTitle}, ${createDescription}`}
                >
                    <MenuItem.Row>
                        <MenuItem.Leading>
                            <MenuItem.Icon src={icons.Plus} />
                        </MenuItem.Leading>
                        <MenuItem.Content>
                            <MenuItem.Title>{createTitle}</MenuItem.Title>
                            <MenuItem.Description numberOfLines={0}>{createDescription}</MenuItem.Description>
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
