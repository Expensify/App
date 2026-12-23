import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import MenuItemSectionRoot from '@components/MenuItem/presets/MenuItemSectionRoot';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import Section from '@components/Section';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useEnvironment from '@hooks/useEnvironment';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import {arePaymentsEnabled, getWorkflowApprovalsUnavailable, isAutoApproveCompliantReportsEnabled, isAutoPayApprovedReportsAvailable, isControlPolicy} from '@libs/PolicyUtils';

import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {
    clearPolicyErrorField,
    enableAutoApprovalOptions,
    enablePolicyAutoReimbursementLimit,
    setPolicyAllowAutoSubmitWithViolationsAndComments,
    setPolicyPreventPayoutNonReimbursableReports,
    setPolicyPreventSelfApproval,
} from '@userActions/Policy/Policy';
import {callIfAuthenticated, getLinkRouteIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import {authTokenTypeSelector} from '@selectors/Session';
import React from 'react';
import {View} from 'react-native';

type ExpenseReportRulesSectionProps = {
    policyID: string;
    canWriteApprovals: boolean;
    canWritePayments: boolean;
    withApprovalsReadOnlyFallback: (disabledAction?: () => void | Promise<void>) => (() => void | Promise<void>) | undefined;
    withPaymentsReadOnlyFallback: (disabledAction?: () => void | Promise<void>) => (() => void | Promise<void>) | undefined;

    /** Opens the Payments tab of the page this section is on */
    onPaymentsLinkPress: () => void;
};

function ExpenseReportRulesSection({
    policyID,
    canWriteApprovals,
    canWritePayments,
    withApprovalsReadOnlyFallback,
    withPaymentsReadOnlyFallback,
    onPaymentsLinkPress,
}: ExpenseReportRulesSectionProps) {
    const {convertToDisplayString} = useCurrencyListActions();
    const {translate} = useLocalize();
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();
    const styles = useThemeStyles();
    const policy = usePolicy(policyID);
    const {environmentURL} = useEnvironment();
    const workflowApprovalsUnavailable = getWorkflowApprovalsUnavailable(policy);
    const isAutoApprovalEnabled = isAutoApproveCompliantReportsEnabled(policy);
    const shouldAllowAutoSubmitWithViolationsAndComments = policy?.shouldAllowAutoSubmitWithViolationsAndComments ?? true;
    const allowAutoSubmitWithViolationsAndCommentsTitle = translate('workspace.rules.expenseReportRules.allowAutoSubmitWithViolationsAndCommentsTitle');
    const autoPayApprovedReportsUnavailable = !isAutoPayApprovedReportsAvailable(policy);
    const paymentsUnavailable = !arePaymentsEnabled(policy);
    // Write access implies read access, so this also keeps the link away from members who can't open the Payments tab.
    const shouldLinkToPayments = paymentsUnavailable && canWritePayments;
    // Auto-pay that is already on (e.g. kept after a downgrade) stays usable so admins can still turn it off.
    // Users who can't write payments (e.g. on an archived workspace) can't upgrade either, so they don't get the upgrade link.
    const autoPayApprovedReportsRequiresUpgrade = canWritePayments && !isControlPolicy(policy) && !policy?.shouldShowAutoReimbursementLimitOption;
    const autoPayApprovedReportsUpgradeRoute = ROUTES.WORKSPACE_UPGRADE.getRoute(
        policyID,
        CONST.UPGRADE_FEATURE_INTRO_MAPPING.autoPayApprovedReports.alias,
        ROUTES.WORKSPACE_WORKFLOWS.getRoute(policyID),
    );

    const renderFallbackSubtitle = ({featureName, variant = 'unlock'}: {featureName: string; variant?: 'unlock' | 'enable'}) => {
        const moreFeaturesLink = `${environmentURL}/${ROUTES.WORKSPACE_MORE_FEATURES.getRoute(policyID)}`;
        if (variant === 'unlock') {
            return translate('workspace.rules.expenseReportRules.unlockFeatureEnableWorkflowsSubtitle', featureName);
        }
        return translate('workspace.rules.expenseReportRules.enableFeatureSubtitle', featureName, moreFeaturesLink);
    };

    const getAutoPayApprovedReportsSubtitle = () => {
        if (autoPayApprovedReportsRequiresUpgrade) {
            return translate('workspace.rules.expenseReportRules.autoPayApprovedReportsControlPlanSubtitle', `${environmentURL}/${autoPayApprovedReportsUpgradeRoute}`);
        }
        if (autoPayApprovedReportsUnavailable) {
            return renderFallbackSubtitle({featureName: translate('common.payments').toLowerCase()});
        }
        return translate('workspace.rules.expenseReportRules.autoPayApprovedReportsSubtitle');
    };

    const optionItems = [
        {
            title: translate('workspace.rules.expenseReportRules.preventSelfApprovalsTitle'),
            switchSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.PREVENT_SELF_APPROVALS_SWITCH,
            subtitle: workflowApprovalsUnavailable
                ? renderFallbackSubtitle({featureName: translate('common.approvals').toLowerCase()})
                : translate('workspace.rules.expenseReportRules.preventSelfApprovalsSubtitle'),
            shouldParseSubtitle: workflowApprovalsUnavailable,
            switchAccessibilityLabel: translate('workspace.rules.expenseReportRules.preventSelfApprovalsTitle'),
            isActive: policy?.preventSelfApproval,
            disabled: workflowApprovalsUnavailable || !canWriteApprovals,
            disabledAction: withApprovalsReadOnlyFallback(),
            showLockIcon: workflowApprovalsUnavailable || !canWriteApprovals,
            pendingAction: policy?.pendingFields?.preventSelfApproval ?? policy?.pendingAction,
            onToggle: (isEnabled: boolean) => {
                if (isEnabled && !isControlPolicy(policy)) {
                    Navigation.navigate(
                        ROUTES.WORKSPACE_UPGRADE.getRoute(policyID, CONST.UPGRADE_FEATURE_INTRO_MAPPING.preventSelfApproval.alias, ROUTES.WORKSPACE_WORKFLOWS.getRoute(policyID)),
                    );
                    return;
                }

                setPolicyPreventSelfApproval(policyID, isEnabled, policy?.preventSelfApproval, getReviewWorkspaceSettingsTaskCompletion());
            },
        },
        {
            title: translate('workspace.rules.expenseReportRules.preventPayoutNonReimbursableReportsTitle'),
            switchSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.PREVENT_PAYOUT_NON_REIMBURSABLE_REPORTS_SWITCH,
            subtitle: shouldLinkToPayments
                ? translate(
                      'workspace.rules.expenseReportRules.preventPayoutNonReimbursableReportsPaymentsDisabledSubtitle',
                      `${environmentURL}/${ROUTES.WORKSPACE_WORKFLOWS.getRoute(policyID, CONST.TAB.WORKFLOWS.PAYMENTS)}`,
                  )
                : translate('workspace.rules.expenseReportRules.preventPayoutNonReimbursableReportsSubtitle'),
            shouldParseSubtitle: shouldLinkToPayments,
            // The link points at the tab bar above this section, so switch tabs in place instead of pushing another Workflows page.
            onSubtitleLinkPress: shouldLinkToPayments ? onPaymentsLinkPress : undefined,
            switchAccessibilityLabel: translate('workspace.rules.expenseReportRules.preventPayoutNonReimbursableReportsTitle'),
            isActive: policy?.preventPayoutNonReimbursableReports && !paymentsUnavailable,
            disabled: paymentsUnavailable || !canWritePayments,
            disabledAction: withPaymentsReadOnlyFallback(),
            showLockIcon: paymentsUnavailable || !canWritePayments,
            pendingAction: policy?.pendingFields?.preventPayoutNonReimbursableReports ?? policy?.pendingAction,
            onToggle: (isEnabled: boolean) => setPolicyPreventPayoutNonReimbursableReports(policyID, isEnabled, policy?.preventPayoutNonReimbursableReports),
        },
        {
            title: translate('workspace.rules.expenseReportRules.autoApproveCompliantReportsTitle'),
            switchSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.AUTO_APPROVE_COMPLIANT_REPORTS_SWITCH,
            subtitle: workflowApprovalsUnavailable
                ? renderFallbackSubtitle({featureName: translate('common.approvals').toLowerCase()})
                : translate('workspace.rules.expenseReportRules.autoApproveCompliantReportsSubtitle'),
            shouldParseSubtitle: workflowApprovalsUnavailable,
            switchAccessibilityLabel: translate('workspace.rules.expenseReportRules.autoApproveCompliantReportsTitle'),
            isActive: isAutoApprovalEnabled,
            disabled: workflowApprovalsUnavailable || !canWriteApprovals,
            disabledAction: withApprovalsReadOnlyFallback(),
            showLockIcon: workflowApprovalsUnavailable || !canWriteApprovals,
            pendingAction: policy?.pendingFields?.shouldShowAutoApprovalOptions ?? policy?.pendingAction,
            onToggle: (isEnabled: boolean) => {
                if (isEnabled && !isControlPolicy(policy)) {
                    Navigation.navigate(
                        ROUTES.WORKSPACE_UPGRADE.getRoute(policyID, CONST.UPGRADE_FEATURE_INTRO_MAPPING.autoApproveCompliantReports.alias, ROUTES.WORKSPACE_WORKFLOWS.getRoute(policyID)),
                    );
                    return;
                }

                const effectiveIsActive = !!policy?.shouldShowAutoApprovalOptions || (policy?.autoApproval?.limit ?? 0) > 0;
                enableAutoApprovalOptions(policyID, isEnabled, effectiveIsActive, policy?.autoApproval?.limit, policy?.autoApproval?.auditRate, getReviewWorkspaceSettingsTaskCompletion());
            },
            subMenuItems: [
                <OfflineWithFeedback
                    pendingAction={!policy?.pendingFields?.shouldShowAutoApprovalOptions && policy?.autoApproval?.pendingFields?.limit ? policy?.autoApproval?.pendingFields?.limit : null}
                    key="autoApproveReportsUnder"
                >
                    <View style={[styles.mt6, styles.mbn3]}>
                        <MenuItemSectionRoot
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.AUTO_APPROVE_REPORTS_UNDER}
                            onPress={canWriteApprovals ? callIfAuthenticated(() => Navigation.navigate(ROUTES.RULES_AUTO_APPROVE_REPORTS_UNDER.getRoute(policyID)), session) : undefined}
                            linkRoute={getLinkRouteIfAuthenticated(ROUTES.RULES_AUTO_APPROVE_REPORTS_UNDER.getRoute(policyID), session)}
                        >
                            <MenuItemField.Row
                                name={translate('workspace.rules.expenseReportRules.autoApproveReportsUnderTitle')}
                                value={convertToDisplayString(
                                    policy?.autoApproval?.limit ?? CONST.POLICY.AUTO_APPROVE_REPORTS_UNDER_DEFAULT_CENTS,
                                    policy?.outputCurrency ?? CONST.CURRENCY.USD,
                                )}
                            >
                                {canWriteApprovals && <MenuItem.Chevron />}
                            </MenuItemField.Row>
                        </MenuItemSectionRoot>
                    </View>
                </OfflineWithFeedback>,
                <OfflineWithFeedback
                    pendingAction={
                        !policy?.pendingFields?.shouldShowAutoApprovalOptions && policy?.autoApproval?.pendingFields?.auditRate ? policy?.autoApproval?.pendingFields?.auditRate : null
                    }
                    key="randomReportAuditTitle"
                >
                    <View style={[styles.mt6, styles.mbn3]}>
                        <MenuItemSectionRoot
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.RANDOM_REPORT_AUDIT}
                            onPress={canWriteApprovals ? callIfAuthenticated(() => Navigation.navigate(ROUTES.RULES_RANDOM_REPORT_AUDIT.getRoute(policyID)), session) : undefined}
                            linkRoute={getLinkRouteIfAuthenticated(ROUTES.RULES_RANDOM_REPORT_AUDIT.getRoute(policyID), session)}
                        >
                            <MenuItemField.Row
                                name={translate('workspace.rules.expenseReportRules.randomReportAuditTitle')}
                                value={`${Math.round((policy?.autoApproval?.auditRate ?? CONST.POLICY.RANDOM_AUDIT_DEFAULT_PERCENTAGE) * 100)}%`}
                            >
                                {canWriteApprovals && <MenuItem.Chevron />}
                            </MenuItemField.Row>
                        </MenuItemSectionRoot>
                    </View>
                </OfflineWithFeedback>,
                isAutoApprovalEnabled && (
                    <ToggleSettingOptionRow
                        key="shouldAllowAutoSubmitWithViolationsAndComments"
                        title={allowAutoSubmitWithViolationsAndCommentsTitle}
                        switchAccessibilityLabel={allowAutoSubmitWithViolationsAndCommentsTitle}
                        switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.ALLOW_AUTO_SUBMIT_WITH_VIOLATIONS_AND_COMMENTS_SWITCH}
                        wrapperStyle={styles.pt6}
                        isActive={shouldAllowAutoSubmitWithViolationsAndComments}
                        disabled={!canWriteApprovals}
                        disabledAction={withApprovalsReadOnlyFallback()}
                        showLockIcon={!canWriteApprovals}
                        onToggle={(isEnabled) => setPolicyAllowAutoSubmitWithViolationsAndComments(policyID, isEnabled, shouldAllowAutoSubmitWithViolationsAndComments)}
                        pendingAction={policy?.pendingFields?.shouldAllowAutoSubmitWithViolationsAndComments}
                        errors={policy?.errorFields?.shouldAllowAutoSubmitWithViolationsAndComments ?? undefined}
                        onCloseError={() => clearPolicyErrorField(policyID, 'shouldAllowAutoSubmitWithViolationsAndComments')}
                    />
                ),
            ],
        },
        {
            title: translate('workspace.rules.expenseReportRules.autoPayApprovedReportsTitle'),
            switchSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.AUTO_PAY_APPROVED_REPORTS_SWITCH,
            subtitle: getAutoPayApprovedReportsSubtitle(),
            shouldParseSubtitle: autoPayApprovedReportsRequiresUpgrade || autoPayApprovedReportsUnavailable,
            switchAccessibilityLabel: translate('workspace.rules.expenseReportRules.autoPayApprovedReportsTitle'),
            onToggle: (isEnabled: boolean) => {
                if (isEnabled && autoPayApprovedReportsRequiresUpgrade) {
                    Navigation.navigate(autoPayApprovedReportsUpgradeRoute);
                    return;
                }

                enablePolicyAutoReimbursementLimit(
                    policyID,
                    isEnabled,
                    policy?.shouldShowAutoReimbursementLimitOption,
                    policy?.autoReimbursement?.limit,
                    getReviewWorkspaceSettingsTaskCompletion(),
                );
            },
            // Leave the switch pressable on non-Control workspaces so it can route to the upgrade page.
            disabled: (!autoPayApprovedReportsRequiresUpgrade && autoPayApprovedReportsUnavailable) || !canWritePayments,
            disabledAction: withPaymentsReadOnlyFallback(),
            showLockIcon: autoPayApprovedReportsRequiresUpgrade || autoPayApprovedReportsUnavailable || !canWritePayments,
            isActive: policy?.shouldShowAutoReimbursementLimitOption && !autoPayApprovedReportsUnavailable,
            pendingAction: policy?.pendingFields?.shouldShowAutoReimbursementLimitOption ?? policy?.pendingAction,
            subMenuItems: [
                <OfflineWithFeedback
                    pendingAction={
                        !policy?.pendingFields?.shouldShowAutoReimbursementLimitOption && policy?.autoReimbursement?.pendingFields?.limit
                            ? policy?.autoReimbursement?.pendingFields?.limit
                            : null
                    }
                    key="autoPayReportsUnder"
                >
                    <View style={[styles.mt6, styles.mbn3]}>
                        <MenuItemSectionRoot
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.AUTO_PAY_REPORTS_UNDER}
                            onPress={canWritePayments ? callIfAuthenticated(() => Navigation.navigate(ROUTES.RULES_AUTO_PAY_REPORTS_UNDER.getRoute(policyID)), session) : undefined}
                            linkRoute={getLinkRouteIfAuthenticated(ROUTES.RULES_AUTO_PAY_REPORTS_UNDER.getRoute(policyID), session)}
                        >
                            <MenuItemField.Row
                                name={translate('workspace.rules.expenseReportRules.autoPayReportsUnderTitle')}
                                value={convertToDisplayString(
                                    policy?.autoReimbursement?.limit ?? CONST.POLICY.AUTO_REIMBURSEMENT_LIMIT_DEFAULT_CENTS,
                                    policy?.outputCurrency ?? CONST.CURRENCY.USD,
                                )}
                            >
                                {canWritePayments && <MenuItem.Chevron />}
                            </MenuItemField.Row>
                        </MenuItemSectionRoot>
                    </View>
                </OfflineWithFeedback>,
            ],
        },
    ];

    return (
        <Section
            isCentralPane
            title={translate('workspace.rules.expenseReportRules.title')}
            subtitle={translate('workspace.rules.expenseReportRules.subtitle')}
            titleStyles={[styles.accountSettingsSectionTitle, policy?.pendingAction && styles.opacitySemiTransparent]}
            subtitleTextStyles={policy?.pendingAction ? styles.opacitySemiTransparent : undefined}
            subtitleMuted
        >
            {optionItems.map(
                (
                    {title, switchSentryLabel, subtitle, shouldParseSubtitle, onSubtitleLinkPress, isActive, subMenuItems, showLockIcon, disabled, disabledAction, onToggle, pendingAction},
                    index,
                ) => {
                    const showBorderBottom = index !== optionItems.length - 1;

                    return (
                        <ToggleSettingOptionRow
                            key={title}
                            title={title}
                            subtitle={subtitle}
                            switchAccessibilityLabel={title}
                            switchSentryLabel={switchSentryLabel}
                            wrapperStyle={[styles.pv6, showBorderBottom && styles.borderBottom]}
                            shouldPlaceSubtitleBelowSwitch
                            titleStyle={styles.pv2}
                            subtitleStyle={styles.pt1}
                            parsedSubtitleContainerStyle={styles.pt1}
                            isActive={!!isActive}
                            showLockIcon={showLockIcon}
                            disabled={disabled}
                            disabledAction={disabledAction}
                            subMenuItems={subMenuItems}
                            onToggle={onToggle}
                            pendingAction={pendingAction}
                            shouldParseSubtitle={shouldParseSubtitle}
                            onSubtitleLinkPress={onSubtitleLinkPress}
                        />
                    );
                },
            )}
        </Section>
    );
}

export default ExpenseReportRulesSection;
