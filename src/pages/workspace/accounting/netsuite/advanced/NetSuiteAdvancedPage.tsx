import Accordion from '@components/Accordion';
import ConnectionLayout from '@components/ConnectionLayout';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import RenderHTML from '@components/RenderHTML';

import useCanConfigureCurrencyConversionFees from '@hooks/useCanConfigureCurrencyConversionFees';
import useConfirmModal from '@hooks/useConfirmModal';
import useHasApprovalWorkflowRules from '@hooks/useHasApprovalWorkflowRules';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useThemeStyles from '@hooks/useThemeStyles';

import {
    updateNetSuiteAutoCreateEntities,
    updateNetSuiteCanCreateVendors,
    updateNetSuiteCustomFormIDOptionsEnabled,
    updateNetSuiteEnableNewCategories,
    updateNetSuiteSyncPeople,
    updateNetSuiteSyncReimbursedReports,
} from '@libs/actions/connections/NetSuiteCommands';
import {clearNetSuiteErrorField} from '@libs/actions/Policy/Policy';
import {getLatestErrorField} from '@libs/ErrorUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {doesNetSuiteApprovalModeSetApprovers, getFilteredApprovalAccountOptions, getFilteredCollectionAccountOptions, getFilteredReimbursableAccountOptions} from '@libs/NetSuiteUtils';
import {areSettingsInErrorFields, isNetSuiteVendorMatchingActive, settingsPendingAction} from '@libs/PolicyUtils';
import {filterRulesForPolicy} from '@libs/RuleUtils';
import {hasApprovalWorkflowRules} from '@libs/WorkflowUtils';

import type {ExtendedMenuItemWithSubscribedSettings, MenuItemToRender} from '@pages/workspace/accounting/netsuite/types';
import {
    shouldHideCustomFormIDOptions,
    shouldHideExportJournalsTo,
    shouldHideExportVendorBillsTo,
    shouldHideReimbursedReportsSection,
    shouldHideReportsExportTo,
} from '@pages/workspace/accounting/netsuite/utils';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';

import {authTokenTypeSelector} from '@selectors/Session';
import {CONST as COMMON_CONST} from 'expensify-common';
import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';
import {useSharedValue} from 'react-native-reanimated';

function NetSuiteAdvancedPage({policy}: WithPolicyConnectionsProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabled(CONST.BETAS.VENDOR_MATCHING);
    const styles = useThemeStyles();
    const {showConfirmModal} = useConfirmModal();
    const canConfigureCurrencyConversionFees = useCanConfigureCurrencyConversionFees(policy);
    const policyID = policy?.id ?? CONST.DEFAULT_NUMBER_ID.toString();
    const hasPolicyApprovalWorkflowRules = useHasApprovalWorkflowRules(policyID);

    const toggleSyncPeople = async (isEnabled: boolean) => {
        const rules = filterRulesForPolicy(await Onyx.get(ONYXKEYS.COLLECTION.RULE), policyID);

        // Importing employees in every approval mode but Configure manually has NetSuite set the approvers, so the
        // backend deletes the workspace's approval workflow rules
        const shouldDeleteApprovalWorkflowRules = isEnabled && doesNetSuiteApprovalModeSetApprovers(policy) && hasApprovalWorkflowRules(rules, policyID);
        if (!shouldDeleteApprovalWorkflowRules) {
            updateNetSuiteSyncPeople(policyID, isEnabled);
            return;
        }
        const result = await showConfirmModal({
            title: translate('workspace.merge.approvalModeWarningTitle'),
            prompt: (
                <View style={[styles.renderHTML, styles.flexRow]}>
                    <RenderHTML
                        html={translate(
                            'workspace.merge.approvalModeDeleteWorkflowsWarningPrompt',
                            CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite,
                            CONST.CONFIGURE_APPROVAL_WORKFLOWS_HELP_URL,
                        )}
                    />
                </View>
            ),
            confirmText: translate('workspace.merge.approvalModeWarningConfirm'),
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        });
        if (result?.action !== ModalActions.CONFIRM) {
            return;
        }
        updateNetSuiteSyncPeople(policyID, true, rules);
    };

    const config = policy?.connections?.netsuite?.options?.config;

    // In every approval mode but Configure manually, NetSuite sets the imported employees' approvers, which locks the workspace's workflows.
    // Turning the import on deletes the workspace's approval workflow rules, but rules that remain while it's on keep routing the reports
    // and keep the workflows editable.
    const isNetSuiteManagingApprovalWorkflows = doesNetSuiteApprovalModeSetApprovers(policy) && !(!!config?.syncOptions?.syncPeople && hasPolicyApprovalWorkflowRules);
    const inviteEmployeesDescriptionKey = isNetSuiteManagingApprovalWorkflows
        ? 'workspace.netsuite.advancedConfig.inviteEmployeesWithApproversDescription'
        : 'workspace.netsuite.advancedConfig.inviteEmployeesDescription';
    const autoSyncConfig = policy?.connections?.netsuite?.config;
    const autoSync = !!autoSyncConfig?.autoSync?.enabled;
    const accountingMethod = policy?.connections?.netsuite?.options?.config?.accountingMethod;
    const {payableList, expenseAccounts} = policy?.connections?.netsuite?.options?.data ?? {};

    const shouldShowCustomFormIDOptions = useSharedValue(!shouldHideCustomFormIDOptions(config));
    const shouldAnimateAccordionSection = useSharedValue(false);

    const selectedReimbursementAccount = getFilteredReimbursableAccountOptions(payableList).find(({id}) => id === config?.reimbursementAccountID);
    const selectedCollectionAccount = getFilteredCollectionAccountOptions(payableList).find(({id}) => id === config?.collectionAccount);
    const selectedFxExpenseAccount = expenseAccounts?.find(({id}) => id === config?.fxExpenseAccount);
    const approvalAccount = config?.approvalAccount;
    // NetSuite uses a synthesized "default approval account" when nothing is explicitly set.
    const selectedApprovalAccount =
        !approvalAccount || approvalAccount === CONST.NETSUITE_APPROVAL_ACCOUNT_DEFAULT
            ? {
                  id: CONST.NETSUITE_APPROVAL_ACCOUNT_DEFAULT,
                  name: translate('workspace.netsuite.advancedConfig.defaultApprovalAccount'),
              }
            : getFilteredApprovalAccountOptions(payableList).find(({id}) => id === approvalAccount);

    const renderDefaultMenuItem = (item: MenuItemToRender) => {
        return (
            <OfflineWithFeedback
                key={item.description}
                pendingAction={settingsPendingAction(item.subscribedSettings, config?.pendingFields) ?? settingsPendingAction(item.subscribedSettings, autoSyncConfig?.pendingFields)}
            >
                <MenuItem.Root
                    onPress={item?.onPress ? callIfAuthenticated(item.onPress, session) : undefined}
                    sentryLabel={item.sentryLabel}
                >
                    <MenuItemField.Row
                        name={item.description ?? ''}
                        value={item.title}
                    >
                        {areSettingsInErrorFields(item.subscribedSettings, config?.errorFields) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                        <MenuItem.Chevron />
                    </MenuItemField.Row>
                    {!!item.hintText && <MenuItem.HelpText message={item.hintText} />}
                </MenuItem.Root>
            </OfflineWithFeedback>
        );
    };

    const menuItems: ExtendedMenuItemWithSubscribedSettings[] = [
        {
            type: 'menuitem',
            title: autoSync ? translate('common.enabled') : translate('common.disabled'),
            description: translate('workspace.accounting.autoSync'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.ADVANCED_ROW.AUTO_SYNC,
            onPress: () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.NETSUITE_AUTO_SYNC.path)),
            hintText: (() => {
                if (!autoSync) {
                    return undefined;
                }
                return translate(
                    `workspace.netsuite.advancedConfig.accountingMethods.alternateText.${accountingMethod ?? COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH}` as TranslationPaths,
                );
            })(),
            subscribedSettings: [CONST.NETSUITE_CONFIG.AUTO_SYNC, CONST.NETSUITE_CONFIG.ACCOUNTING_METHOD],
        },
        {
            type: 'divider',
            key: 'divider1',
        },
        {
            type: 'toggle',
            title: translate('workspace.accounting.reimbursedReports'),
            subtitle: translate('workspace.netsuite.advancedConfig.reimbursedReportsDescription'),
            isActive: !!config?.syncOptions.syncReimbursedReports,
            switchAccessibilityLabel: translate('workspace.netsuite.advancedConfig.reimbursedReportsDescription'),
            switchSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.SYNC_REIMBURSED_REPORTS_SWITCH,
            shouldPlaceSubtitleBelowSwitch: true,
            onCloseError: () => clearNetSuiteErrorField(policyID, CONST.NETSUITE_CONFIG.SYNC_OPTIONS.SYNC_REIMBURSED_REPORTS),
            onToggle: (isEnabled) => updateNetSuiteSyncReimbursedReports(policyID, isEnabled),
            pendingAction: settingsPendingAction([CONST.NETSUITE_CONFIG.SYNC_OPTIONS.SYNC_REIMBURSED_REPORTS], config?.pendingFields),
            errors: getLatestErrorField(config, CONST.NETSUITE_CONFIG.SYNC_OPTIONS.SYNC_REIMBURSED_REPORTS),
            shouldHide: shouldHideReimbursedReportsSection(config),
        },
        {
            type: 'menuitem',
            description: translate('workspace.netsuite.advancedConfig.reimbursementsAccount'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.ADVANCED_ROW.REIMBURSEMENTS_ACCOUNT,
            onPress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_NETSUITE_REIMBURSEMENT_ACCOUNT_SELECT.getRoute(policyID)),
            title: selectedReimbursementAccount ? selectedReimbursementAccount.name : undefined,
            subscribedSettings: [CONST.NETSUITE_CONFIG.REIMBURSEMENT_ACCOUNT_ID],
            shouldHide: shouldHideReimbursedReportsSection(config),
        },
        {
            type: 'menuitem',
            description: translate('workspace.netsuite.advancedConfig.collectionsAccount'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.ADVANCED_ROW.COLLECTIONS_ACCOUNT,
            onPress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_NETSUITE_COLLECTION_ACCOUNT_SELECT.getRoute(policyID)),
            title: selectedCollectionAccount ? selectedCollectionAccount.name : undefined,
            subscribedSettings: [CONST.NETSUITE_CONFIG.COLLECTION_ACCOUNT],
            shouldHide: shouldHideReimbursedReportsSection(config),
        },
        {
            type: 'menuitem',
            description: translate('workspace.netsuite.advancedConfig.fxExpenseAccount'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.ADVANCED_ROW.FX_EXPENSE_ACCOUNT,
            onPress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_NETSUITE_FX_EXPENSE_ACCOUNT_SELECT.getRoute(policyID)),
            title: selectedFxExpenseAccount ? selectedFxExpenseAccount.name : undefined,
            subscribedSettings: [CONST.NETSUITE_CONFIG.FX_EXPENSE_ACCOUNT],
            // The fee only posts alongside a bill payment, so unlike the rows above this needs the toggle on too.
            shouldHide: shouldHideReimbursedReportsSection(config) || !config?.syncOptions.syncReimbursedReports || !canConfigureCurrencyConversionFees,
        },
        {
            type: 'divider',
            key: 'divider2',
            shouldHide: shouldHideReimbursedReportsSection(config),
        },
        {
            type: 'toggle',
            title: translate('workspace.netsuite.advancedConfig.inviteEmployees'),
            subtitle: translate(inviteEmployeesDescriptionKey),
            isActive: !!config?.syncOptions.syncPeople,
            switchAccessibilityLabel: translate(inviteEmployeesDescriptionKey),
            switchSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.INVITE_EMPLOYEES_SWITCH,
            shouldPlaceSubtitleBelowSwitch: true,
            shouldParseSubtitle: true,
            onCloseError: () => clearNetSuiteErrorField(policyID, CONST.NETSUITE_CONFIG.SYNC_OPTIONS.SYNC_PEOPLE),
            onToggle: toggleSyncPeople,
            pendingAction: settingsPendingAction([CONST.NETSUITE_CONFIG.SYNC_OPTIONS.SYNC_PEOPLE], config?.pendingFields),
            errors: getLatestErrorField(config, CONST.NETSUITE_CONFIG.SYNC_OPTIONS.SYNC_PEOPLE),
        },
        {
            type: 'toggle',
            title: translate('workspace.netsuite.advancedConfig.autoCreateEntities'),
            subtitle: translate('workspace.qbo.advancedConfig.createEntitiesDescription', CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite),
            isActive: !!config?.autoCreateEntities,
            switchAccessibilityLabel: translate('workspace.qbo.advancedConfig.createEntitiesDescription', CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite),
            switchSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.AUTO_CREATE_ENTITIES_SWITCH,
            shouldPlaceSubtitleBelowSwitch: true,
            onCloseError: () => clearNetSuiteErrorField(policyID, CONST.NETSUITE_CONFIG.AUTO_CREATE_ENTITIES),
            onToggle: (isEnabled) => updateNetSuiteAutoCreateEntities(policyID, isEnabled),
            pendingAction: settingsPendingAction([CONST.NETSUITE_CONFIG.AUTO_CREATE_ENTITIES], config?.pendingFields),
            errors: getLatestErrorField(config, CONST.NETSUITE_CONFIG.AUTO_CREATE_ENTITIES),
        },
        {
            type: 'toggle',
            title: translate('workspace.qbo.advancedConfig.createVendors', CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite),
            subtitle: translate('workspace.qbo.advancedConfig.createVendorsDescription', CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite),
            isActive: !!config?.canCreateVendors,
            switchAccessibilityLabel: translate('workspace.qbo.advancedConfig.createVendorsDescription', CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite),
            switchSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.CAN_CREATE_VENDORS_SWITCH,
            shouldPlaceSubtitleBelowSwitch: true,
            onCloseError: () => clearNetSuiteErrorField(policyID, CONST.NETSUITE_CONFIG.CAN_CREATE_VENDORS),
            onToggle: (isEnabled) => updateNetSuiteCanCreateVendors(policyID, isEnabled),
            pendingAction: settingsPendingAction([CONST.NETSUITE_CONFIG.CAN_CREATE_VENDORS], config?.pendingFields),
            errors: getLatestErrorField(config, CONST.NETSUITE_CONFIG.CAN_CREATE_VENDORS),
            shouldHide: !isVendorMatchingBetaEnabled || !isNetSuiteVendorMatchingActive(policy),
        },
        {
            type: 'divider',
            key: 'divider3',
        },
        {
            type: 'toggle',
            title: translate('workspace.netsuite.advancedConfig.enableCategories'),
            isActive: !!config?.syncOptions.enableNewCategories,
            switchAccessibilityLabel: translate('workspace.netsuite.advancedConfig.enableCategories'),
            switchSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.ENABLE_NEW_CATEGORIES_SWITCH,
            onCloseError: () => clearNetSuiteErrorField(policyID, CONST.NETSUITE_CONFIG.SYNC_OPTIONS.ENABLE_NEW_CATEGORIES),
            onToggle: (isEnabled) => updateNetSuiteEnableNewCategories(policyID, isEnabled),
            pendingAction: settingsPendingAction([CONST.NETSUITE_CONFIG.SYNC_OPTIONS.ENABLE_NEW_CATEGORIES], config?.pendingFields),
            errors: getLatestErrorField(config, CONST.NETSUITE_CONFIG.SYNC_OPTIONS.ENABLE_NEW_CATEGORIES),
        },
        {
            type: 'divider',
            key: 'divider4',
        },
        {
            type: 'menuitem',
            description: translate('workspace.netsuite.advancedConfig.exportReportsTo.label'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.ADVANCED_ROW.EXPORT_REPORTS_TO,
            onPress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_NETSUITE_EXPENSE_REPORT_APPROVAL_LEVEL_SELECT.getRoute(policyID)),
            title: config?.syncOptions.exportReportsTo ? translate(`workspace.netsuite.advancedConfig.exportReportsTo.values.${config.syncOptions.exportReportsTo}`) : undefined,
            subscribedSettings: [CONST.NETSUITE_CONFIG.SYNC_OPTIONS.EXPORT_REPORTS_TO],
            shouldHide: shouldHideReportsExportTo(config),
        },
        {
            type: 'menuitem',
            description: translate('workspace.netsuite.advancedConfig.exportVendorBillsTo.label'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.ADVANCED_ROW.EXPORT_VENDOR_BILLS_TO,
            onPress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_NETSUITE_VENDOR_BILL_APPROVAL_LEVEL_SELECT.getRoute(policyID)),
            title: config?.syncOptions.exportVendorBillsTo ? translate(`workspace.netsuite.advancedConfig.exportVendorBillsTo.values.${config.syncOptions.exportVendorBillsTo}`) : undefined,
            subscribedSettings: [CONST.NETSUITE_CONFIG.SYNC_OPTIONS.EXPORT_VENDOR_BILLS_TO],
            shouldHide: shouldHideExportVendorBillsTo(config),
        },
        {
            type: 'menuitem',
            description: translate('workspace.netsuite.advancedConfig.exportJournalsTo.label'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.ADVANCED_ROW.EXPORT_JOURNALS_TO,
            onPress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_NETSUITE_JOURNAL_ENTRY_APPROVAL_LEVEL_SELECT.getRoute(policyID)),
            title: config?.syncOptions.exportJournalsTo ? translate(`workspace.netsuite.advancedConfig.exportJournalsTo.values.${config.syncOptions.exportJournalsTo}`) : undefined,
            subscribedSettings: [CONST.NETSUITE_CONFIG.SYNC_OPTIONS.EXPORT_JOURNALS_TO],
            shouldHide: shouldHideExportJournalsTo(config),
        },
        {
            type: 'menuitem',
            description: translate('workspace.netsuite.advancedConfig.approvalAccount'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.ADVANCED_ROW.APPROVAL_ACCOUNT,
            onPress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_NETSUITE_APPROVAL_ACCOUNT_SELECT.getRoute(policyID)),
            title: selectedApprovalAccount ? selectedApprovalAccount.name : undefined,
            subscribedSettings: [CONST.NETSUITE_CONFIG.APPROVAL_ACCOUNT],
        },
        {
            type: 'divider',
            key: 'divider5',
        },
        {
            type: 'toggle',
            title: translate('workspace.netsuite.advancedConfig.customFormID'),
            subtitle: translate('workspace.netsuite.advancedConfig.customFormIDDescription'),
            isActive: !!config?.customFormIDOptions?.enabled,
            switchAccessibilityLabel: translate('workspace.netsuite.advancedConfig.customFormIDDescription'),
            switchSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.CUSTOM_FORM_ID_SWITCH,
            shouldPlaceSubtitleBelowSwitch: true,
            onCloseError: () => clearNetSuiteErrorField(policyID, CONST.NETSUITE_CONFIG.CUSTOM_FORM_ID_ENABLED),
            onToggle: (isEnabled) => {
                updateNetSuiteCustomFormIDOptionsEnabled(policyID, isEnabled);
                shouldShowCustomFormIDOptions.set(isEnabled);
                shouldAnimateAccordionSection.set(true);
            },
            pendingAction: settingsPendingAction([CONST.NETSUITE_CONFIG.CUSTOM_FORM_ID_ENABLED], config?.pendingFields),
            errors: getLatestErrorField(config, CONST.NETSUITE_CONFIG.CUSTOM_FORM_ID_ENABLED),
        },
        {
            type: 'accordion',
            children: [
                {
                    type: 'menuitem',
                    description: translate('workspace.netsuite.advancedConfig.customFormIDReimbursable'),
                    sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.ADVANCED_ROW.CUSTOM_FORM_ID_REIMBURSABLE,
                    onPress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_NETSUITE_CUSTOM_FORM_ID.getRoute(policyID, CONST.NETSUITE_EXPENSE_TYPE.REIMBURSABLE)),
                    title: config?.customFormIDOptions?.reimbursable?.[CONST.NETSUITE_MAP_EXPORT_DESTINATION[config.reimbursableExpensesExportDestination]],
                    subscribedSettings: [CONST.NETSUITE_CONFIG.CUSTOM_FORM_ID_TYPE.REIMBURSABLE],
                    shouldHide: shouldHideCustomFormIDOptions(config),
                },
                {
                    type: 'menuitem',
                    description: translate('workspace.netsuite.advancedConfig.customFormIDNonReimbursable'),
                    sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.ADVANCED_ROW.CUSTOM_FORM_ID_NON_REIMBURSABLE,
                    onPress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_NETSUITE_CUSTOM_FORM_ID.getRoute(policyID, CONST.NETSUITE_EXPENSE_TYPE.NON_REIMBURSABLE)),
                    title: config?.customFormIDOptions?.nonReimbursable?.[CONST.NETSUITE_MAP_EXPORT_DESTINATION[config.nonreimbursableExpensesExportDestination]],
                    subscribedSettings: [CONST.NETSUITE_CONFIG.CUSTOM_FORM_ID_TYPE.NON_REIMBURSABLE],
                    shouldHide: shouldHideCustomFormIDOptions(config),
                },
            ],
            shouldHide: false,
            shouldExpand: shouldShowCustomFormIDOptions,
            shouldAnimateSection: shouldAnimateAccordionSection,
        },
    ];

    return (
        <ConnectionLayout
            onBackButtonPress={() => Navigation.goBack(ROUTES.WORKSPACE_CONNECTIONS_ACCOUNTING.getRoute(policyID))}
            displayName="NetSuiteAdvancedPage"
            headerTitle="workspace.accounting.advanced"
            headerSubtitle={config?.subsidiary ?? ''}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={styles.pb2}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.NETSUITE}
        >
            {menuItems
                .filter((item) => !item?.shouldHide)
                .map((item) => {
                    switch (item.type) {
                        case 'divider':
                            return (
                                <View
                                    key={item.key}
                                    style={styles.dividerLine}
                                />
                            );
                        case 'toggle':
                            // eslint-disable-next-line no-case-declarations
                            const {type, shouldHide, ...rest} = item;
                            return (
                                <ToggleSettingOptionRow
                                    key={rest.title}
                                    {...rest}
                                    wrapperStyle={[styles.mv3, styles.ph5]}
                                />
                            );
                        case 'accordion':
                            return (
                                <Accordion
                                    isExpanded={item.shouldExpand}
                                    isToggleTriggered={item.shouldAnimateSection}
                                >
                                    {item.children.map((child) => {
                                        return renderDefaultMenuItem(child);
                                    })}
                                </Accordion>
                            );
                        default:
                            return renderDefaultMenuItem(item);
                    }
                })}
        </ConnectionLayout>
    );
}

export default withPolicyConnections(NetSuiteAdvancedPage);
