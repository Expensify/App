import {useCurrencyListActions} from '@hooks/useCurrencyList';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import sortAlphabetically from '@libs/sortAlphabetically';
import {getApproverTitles, getNonMemberApproverError} from '@libs/WorkflowUtils';

import variables from '@styles/variables';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import type ApprovalWorkflow from '@src/types/onyx/ApprovalWorkflow';
import type {Approver} from '@src/types/onyx/ApprovalWorkflow';
import type IconAsset from '@src/types/utils/IconAsset';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import type {PropsWithChildren} from 'react';

import {Str} from 'expensify-common';
import React from 'react';
import {View} from 'react-native';

import type {UserPillData, UserPillDecoration} from './UserPills';

import Button from './Button';
import FormHelpMessage from './FormHelpMessage';
import Icon from './Icon';
import ManualApproverMarker from './ManualApproverMarker';
import OfflineWithFeedback from './OfflineWithFeedback';
import {useSession} from './OnyxListItemProvider';
import PressableWithoutFeedback from './Pressable/PressableWithoutFeedback';
import Text from './Text';
import Tooltip from './Tooltip';
import UserPill from './UserPill';
import UserPills from './UserPills';

type ApprovalWorkflowSectionProps = {
    /** Single workflow displayed in this component */
    approvalWorkflow: ApprovalWorkflow;

    /** A function that is called when the Edit pill is pressed */
    onPress?: () => void;

    /** Called when the "+X more" text inside the members row is pressed — deep-links to the members list (skips the Edit RHP). */
    onShowAllMembersPress?: () => void;

    /** Called when the warning on an approver whose employee settings fork some reports away from the workflow is pressed */
    onForkPress?: () => void;

    /** Currency used for formatting approval limits */
    currency?: string;

    /** Whether the workflow should be shown as read-only */
    isDisabled?: boolean;

    /** Display name of the integration the workflow comes from, used to name that integration in the approver labels, e.g. "Manager (from {provider})" */
    providerName?: string;

    /** When true, uses HR advanced (manager) mode labels: "Manager (from {provider})" then "Final approver" */
    isHRAdvancedMode?: boolean;

    /** When true, uses recruiting (ATS) advanced mode labels: the usual approver labels, with "(from {provider})" appended to the first approver */
    isRecruitingAdvancedMode?: boolean;

    /** Email of the configured final approver in HR advanced (manager) mode, used to correctly label a sole approver who is the final approver */
    hrFinalApproverEmail?: string;
};

type ApprovalWorkflowRowProps = PropsWithChildren &
    WithRequiredSentryLabel & {
        title: string | undefined;
        icon: IconAsset;
        onPress?: () => void;
    };

// A compound MenuItem would group the nested Show all and fork buttons under its press target.
function ApprovalWorkflowRow({title, icon, onPress, sentryLabel, children}: ApprovalWorkflowRowProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const session = useSession();

    return (
        <PressableWithoutFeedback
            onPress={onPress ? callIfAuthenticated(onPress, session) : undefined}
            sentryLabel={sentryLabel}
            accessible={false}
            tabIndex={-1}
            style={[styles.popoverMenuItem, styles.p0, styles.mnh40]}
        >
            <View style={styles.popoverMenuIcon}>
                <Icon
                    src={icon}
                    width={variables.iconSizeNormal}
                    height={variables.iconSizeNormal}
                    fill={theme.icon}
                />
            </View>
            <View style={[styles.flex1, styles.justifyContentCenter, styles.ml3]}>
                <Text
                    style={styles.textLabelSupportingNormal}
                    numberOfLines={1}
                >
                    {title}
                </Text>
                {children}
            </View>
        </PressableWithoutFeedback>
    );
}

function ApprovalWorkflowSection({
    approvalWorkflow,
    onPress,
    onShowAllMembersPress,
    onForkPress,
    currency = CONST.CURRENCY.USD,
    isDisabled = false,
    providerName,
    isHRAdvancedMode = false,
    isRecruitingAdvancedMode = false,
    hrFinalApproverEmail,
}: ApprovalWorkflowSectionProps) {
    const icons = useMemoizedLazyExpensifyIcons(['ArrowRight', 'DotIndicator', 'Exclamation', 'Lightbulb', 'Pencil', 'Users', 'UserCheck']);
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate, toLocaleOrdinalWithWords, localeCompare, formatPhoneNumber} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const fromProviderSuffix = providerName ? ` (${translate('workflowsPage.approverFromProvider', {provider: providerName})})` : '';
    const areAllMembersApproverManual = approvalWorkflow.members.length > 0 && approvalWorkflow.members.every((member) => member.isApproverManual);
    const approverTitles = getApproverTitles({
        approvers: approvalWorkflow.approvers,
        getTitle: (position, count, approver, isLast) => {
            if (isHRAdvancedMode) {
                const isConfiguredFinalApprover = !!hrFinalApproverEmail && approver?.email === hrFinalApproverEmail;
                if (isLast && isConfiguredFinalApprover) {
                    return translate('workflowsPage.finalApprover');
                }
                // Once an admin has set every member's approver by hand, none of them follows their HR manager anymore
                if (count <= 1 || areAllMembersApproverManual) {
                    return translate('workflowsPage.approver');
                }
                return `${translate('workflowsPage.manager')}${fromProviderSuffix}`;
            }

            if (approvalWorkflow.approvers.length <= 1) {
                return translate('workflowsPage.approver');
            }

            const title =
                position > 0 && isLast ? translate('workflowsPage.finalApprover') : `${toLocaleOrdinalWithWords(position + 1)} ${translate('workflowsPage.approver').toLowerCase()}`;
            if (isRecruitingAdvancedMode && position === 0) {
                return `${title}${fromProviderSuffix}`;
            }
            return title;
        },
        currency,
        translate,
        convertToDisplayString,
    });

    // Sort a copy, since the Approvals list keys each workflow by its first member.
    const sortedMembers = approvalWorkflow.isDefault ? [] : sortAlphabetically([...approvalWorkflow.members], 'displayName', localeCompare);

    // Mirror the approver row's pending opacity on the "Expenses from" row so both fade together while
    // the workflow (e.g. a member invited offline) is still pending server confirmation.
    const membersPendingAction = sortedMembers.find((member) => !!member.pendingFields?.submitsTo)?.pendingFields?.submitsTo;

    const members = approvalWorkflow.isDefault
        ? translate('workspace.common.everyone')
        : sortedMembers.map((m) => (Str.isSMSLogin(m.displayName) ? formatPhoneNumber(m.displayName) : m.displayName)).join(', ');

    const memberPills = sortedMembers.map((m) => ({
        avatar: m.avatar,
        displayName: m.displayName,
        email: m.email,
    }));
    const manualApproverMemberEmails = isHRAdvancedMode ? new Set(sortedMembers.filter((member) => member.isApproverManual).map((member) => member.email)) : undefined;

    // The marker sits on the member's pill rather than on the card, because the card's other members still follow their HR manager
    const getPillDecoration = manualApproverMemberEmails
        ? (user: UserPillData): UserPillDecoration | undefined => {
              if (!user.email || !manualApproverMemberEmails.has(user.email)) {
                  return undefined;
              }
              const tooltip = translate('workflowsPage.manualApproverTooltip', {
                  memberName: Str.isSMSLogin(user.displayName) ? formatPhoneNumber(user.displayName) : user.displayName,
                  provider: providerName ?? '',
              });
              return {
                  style: styles.userPillManualApprover,
                  tooltip,
                  accessory: <ManualApproverMarker accessibilityLabel={tooltip} />,
              };
          }
        : undefined;
    // Each manual approver outline draws 3px outside its pill, so a gap of 8 leaves 2px between neighboring outlines
    const memberPillsStyle = manualApproverMemberEmails?.size ? styles.gap2 : undefined;
    const pressAction = isDisabled ? undefined : onPress;
    const forkPressAction = isDisabled ? undefined : onForkPress;
    const forkTooltip = translate('workflowsPage.approvalForkTooltip');

    // Only shown to someone who can fix it, since the copy asks them to pick a new approver
    const getApproverError = (approver: Approver) => {
        const error = isDisabled ? undefined : getNonMemberApproverError(approver, approvalWorkflow.isDefault);
        return error ? translate(error) : undefined;
    };
    const nonMemberApproverError = approvalWorkflow.approvers.map(getApproverError).find(Boolean);
    const editWorkflowText = translate('workflowsPage.editWorkflowAction');

    // The approver rows aren't exposed to screen readers, so the Edit button reads the error out instead
    const editButtonAccessibilityLabel = nonMemberApproverError ? `${editWorkflowText}, ${nonMemberApproverError}` : editWorkflowText;
    const accessibilityLabel = translate('workflowsPage.accessibilityLabel', {
        members,
        approvers: approvalWorkflow?.approvers
            .map((approver) => (Str.isSMSLogin(approver?.displayName ?? '') ? formatPhoneNumber(approver?.displayName ?? '') : (approver?.displayName ?? '')))
            .join(', '),
    });

    return (
        <View
            accessibilityLabel={accessibilityLabel}
            style={[styles.border, shouldUseNarrowLayout ? styles.p3 : styles.p4, styles.mt6, styles.mbn3]}
        >
            <View style={[styles.flex1]}>
                {approvalWorkflow.isDefault && (
                    <View style={[styles.flexRow, styles.mb4, styles.alignItemsCenter, styles.pb1, styles.pt1]}>
                        <Icon
                            src={icons.Lightbulb}
                            fill={theme.icon}
                            additionalStyles={styles.mr2}
                            size={CONST.ICON_SIZE.SMALL}
                        />
                        <Text
                            style={[styles.textLabelSupportingNormal]}
                            suppressHighlighting
                        >
                            {translate('workflowsPage.addApprovalTip')}
                        </Text>
                    </View>
                )}
                <OfflineWithFeedback pendingAction={membersPendingAction}>
                    <ApprovalWorkflowRow
                        title={translate('workflowsExpensesFromPage.title')}
                        icon={icons.Users}
                        onPress={pressAction}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_SECTION_EXPENSES_FROM}
                    >
                        {approvalWorkflow.isDefault ? (
                            <Text
                                style={[styles.textNormalThemeText, styles.lineHeightXLarge, styles.mt1]}
                                numberOfLines={4}
                            >
                                {members}
                            </Text>
                        ) : (
                            <View>
                                {!isDisabled && onShowAllMembersPress ? (
                                    <UserPills
                                        users={memberPills}
                                        onShowAllPress={onShowAllMembersPress}
                                        showAllSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_SECTION_SHOW_ALL_MEMBERS}
                                        getPillDecoration={getPillDecoration}
                                        style={memberPillsStyle}
                                    />
                                ) : (
                                    <UserPills
                                        users={memberPills}
                                        getPillDecoration={getPillDecoration}
                                        style={memberPillsStyle}
                                    />
                                )}
                            </View>
                        )}
                    </ApprovalWorkflowRow>
                </OfflineWithFeedback>

                {approvalWorkflow.approvers.map((approver, index) => (
                    <OfflineWithFeedback
                        // eslint-disable-next-line react/no-array-index-key
                        key={`approver-${approver.email || approver.accountID}-${index}`}
                        pendingAction={approver.pendingAction}
                        errors={approver.errors}
                    >
                        <View>
                            <View style={styles.workflowApprovalVerticalLine} />
                            <ApprovalWorkflowRow
                                title={approverTitles.at(index)}
                                icon={icons.UserCheck}
                                onPress={pressAction}
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_SECTION_APPROVER}
                            >
                                <View style={styles.pr3}>
                                    <UserPill
                                        avatar={approver.avatar}
                                        displayName={approver.displayName}
                                        email={approver.email}
                                        style={styles.userPillStandalone}
                                    >
                                        {!!approver.forkBranches && !!forkPressAction && (
                                            <Tooltip text={forkTooltip}>
                                                <PressableWithoutFeedback
                                                    onPress={forkPressAction}
                                                    accessibilityLabel={forkTooltip}
                                                    role={CONST.ROLE.BUTTON}
                                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_SECTION_FORK}
                                                >
                                                    <Icon
                                                        src={icons.Exclamation}
                                                        fill={theme.icon}
                                                        size={CONST.ICON_SIZE.SMALL}
                                                    />
                                                </PressableWithoutFeedback>
                                            </Tooltip>
                                        )}
                                    </UserPill>
                                </View>
                            </ApprovalWorkflowRow>
                            {!!getApproverError(approver) && (
                                // Uses the approver row's own icon column and title margin, so the dot sits under its icon and the text starts under its title
                                <View style={[styles.flexRow, styles.alignItemsStart, styles.mt1]}>
                                    <View
                                        accessible
                                        role={CONST.ROLE.IMG}
                                        accessibilityLabel={translate('accessibilityHints.error')}
                                        style={styles.popoverMenuIcon}
                                    >
                                        <Icon
                                            src={icons.DotIndicator}
                                            fill={theme.danger}
                                        />
                                    </View>
                                    <FormHelpMessage
                                        message={getApproverError(approver)}
                                        isError
                                        shouldShowRedDotIndicator={false}
                                        style={[styles.flex1, styles.ml3, styles.mt0, styles.mb0]}
                                    />
                                </View>
                            )}
                        </View>
                    </OfflineWithFeedback>
                ))}
            </View>
            {!isDisabled && (
                <View style={[styles.flexRow, styles.alignItemsCenter, styles.mt4, styles.gap2]}>
                    <Button
                        size={CONST.BUTTON_SIZE.SMALL}
                        onPress={onPress}
                        accessibilityLabel={editButtonAccessibilityLabel}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.APPROVAL_WORKFLOW_SECTION}
                    >
                        <Button.Icon src={icons.Pencil} />
                        <Button.Text>{editWorkflowText}</Button.Text>
                    </Button>
                </View>
            )}
        </View>
    );
}

export default ApprovalWorkflowSection;
