import Accordion from '@components/Accordion';
import ConnectionLayout from '@components/ConnectionLayout';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';

import useAccordionAnimation from '@hooks/useAccordionAnimation';
import useCanConfigureCurrencyConversionFees from '@hooks/useCanConfigureCurrencyConversionFees';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {getLatestErrorField} from '@libs/ErrorUtils';
import {areSettingsInErrorFields, getCurrentSageIntacctEntityName, isIntacctVendorMatchingActive, settingsPendingAction} from '@libs/PolicyUtils';

import createDynamicRoute from '@navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@navigation/Navigation';

import type {WithPolicyProps} from '@pages/workspace/withPolicy';
import withPolicy from '@pages/workspace/withPolicy';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {
    updateSageIntacctApprovalMode,
    updateSageIntacctCanCreateVendors,
    updateSageIntacctImportEmployees,
    updateSageIntacctSyncReimbursedReports,
    updateSageIntacctSyncReimbursementAccountID,
} from '@userActions/connections/SageIntacct';
import {clearSageIntacctErrorField} from '@userActions/Policy/Policy';
import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {SageIntacctDataElement} from '@src/types/onyx/Policy';

import {authTokenTypeSelector} from '@selectors/Session';
import {CONST as COMMON_CONST} from 'expensify-common';
import React from 'react';

function getReimbursedAccountName(bankAccounts: SageIntacctDataElement[], reimbursementAccountID?: string): string | undefined {
    return bankAccounts.find((bankAccount) => bankAccount.id === reimbursementAccountID)?.name ?? reimbursementAccountID;
}

function SageIntacctAdvancedPage({policy}: WithPolicyProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {translate} = useLocalize();
    const canConfigureCurrencyConversionFees = useCanConfigureCurrencyConversionFees(policy);
    const policyID = policy?.id;
    const styles = useThemeStyles();

    const {importEmployees, canCreateVendors, sync, pendingFields, errorFields} = policy?.connections?.intacct?.config ?? {};
    const {data, config} = policy?.connections?.intacct ?? {};
    const accountingMethod = config?.export?.accountingMethod ?? COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH;
    const shouldShowCreateVendorsToggle = isIntacctVendorMatchingActive(policy);

    const createVendorsLabel = translate('workspace.qbo.advancedConfig.createVendors', CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.intacct);
    const createVendorsDescription = translate('workspace.qbo.advancedConfig.createVendorsDescription', CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.intacct);

    const {isAccordionExpanded, shouldAnimateAccordionSection} = useAccordionAnimation(!!sync?.syncReimbursedReports);

    return (
        <ConnectionLayout
            displayName="SageIntacctAdvancedPage"
            headerTitle="workspace.accounting.advanced"
            headerSubtitle={getCurrentSageIntacctEntityName(policy, translate('workspace.common.topLevel'))}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={styles.pb2}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT}
            onBackButtonPress={() => Navigation.goBack(ROUTES.WORKSPACE_CONNECTIONS_ACCOUNTING.getRoute(policyID))}
        >
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.SAGE_INTACCT_CONFIG.AUTO_SYNC_ENABLED, CONST.SAGE_INTACCT_CONFIG.ACCOUNTING_METHOD], config?.pendingFields)}>
                <MenuItem.Root
                    onPress={callIfAuthenticated(() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.POLICY_ACCOUNTING_SAGE_INTACCT_AUTO_SYNC.path)), session)}
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.SAGE_INTACCT.AUTO_SYNC}
                >
                    <MenuItemField.Row
                        name={translate('workspace.accounting.autoSync')}
                        value={config?.autoSync?.enabled ? translate('common.enabled') : translate('common.disabled')}
                    >
                        {areSettingsInErrorFields([CONST.SAGE_INTACCT_CONFIG.AUTO_SYNC, CONST.SAGE_INTACCT_CONFIG.ACCOUNTING_METHOD], config?.errorFields) && (
                            <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                        )}
                        <MenuItem.Chevron />
                    </MenuItemField.Row>
                    {!!config?.autoSync?.enabled && (
                        <MenuItem.HelpText message={translate(`workspace.sageIntacct.accountingMethods.alternateText.${accountingMethod}` as TranslationPaths)} />
                    )}
                </MenuItem.Root>
            </OfflineWithFeedback>
            <ToggleSettingOptionRow
                title={translate('workspace.sageIntacct.inviteEmployees')}
                subtitle={translate('workspace.sageIntacct.inviteEmployeesDescription')}
                shouldPlaceSubtitleBelowSwitch
                switchAccessibilityLabel={translate('workspace.sageIntacct.inviteEmployees')}
                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.SAGE_INTACCT.INVITE_EMPLOYEES_SWITCH}
                isActive={!!importEmployees}
                onToggle={(enabled: boolean) => {
                    if (!policyID) {
                        return;
                    }
                    updateSageIntacctImportEmployees(policyID, enabled);
                    updateSageIntacctApprovalMode(policyID, enabled);
                }}
                wrapperStyle={[styles.ph5, styles.pv3]}
                pendingAction={settingsPendingAction([CONST.SAGE_INTACCT_CONFIG.IMPORT_EMPLOYEES, CONST.SAGE_INTACCT_CONFIG.APPROVAL_MODE], pendingFields)}
                errors={getLatestErrorField(config ?? {}, CONST.SAGE_INTACCT_CONFIG.IMPORT_EMPLOYEES) ?? getLatestErrorField(config ?? {}, CONST.SAGE_INTACCT_CONFIG.APPROVAL_MODE)}
                onCloseError={() => {
                    clearSageIntacctErrorField(policyID, CONST.SAGE_INTACCT_CONFIG.IMPORT_EMPLOYEES);
                    clearSageIntacctErrorField(policyID, CONST.SAGE_INTACCT_CONFIG.APPROVAL_MODE);
                }}
            />
            {shouldShowCreateVendorsToggle && (
                <ToggleSettingOptionRow
                    title={createVendorsLabel}
                    subtitle={createVendorsDescription}
                    shouldPlaceSubtitleBelowSwitch
                    switchAccessibilityLabel={createVendorsLabel}
                    switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.SAGE_INTACCT.CAN_CREATE_VENDORS_SWITCH}
                    isActive={!!canCreateVendors}
                    onToggle={(enabled: boolean) => {
                        if (!policyID) {
                            return;
                        }
                        updateSageIntacctCanCreateVendors(policyID, enabled);
                    }}
                    wrapperStyle={[styles.ph5, styles.pv3]}
                    pendingAction={settingsPendingAction([CONST.SAGE_INTACCT_CONFIG.CAN_CREATE_VENDORS], pendingFields)}
                    errors={getLatestErrorField(config ?? {}, CONST.SAGE_INTACCT_CONFIG.CAN_CREATE_VENDORS)}
                    onCloseError={() => {
                        clearSageIntacctErrorField(policyID, CONST.SAGE_INTACCT_CONFIG.CAN_CREATE_VENDORS);
                    }}
                />
            )}
            <ToggleSettingOptionRow
                title={translate('workspace.sageIntacct.syncReimbursedReports')}
                subtitle={translate('workspace.sageIntacct.syncReimbursedReportsDescription')}
                shouldPlaceSubtitleBelowSwitch
                switchAccessibilityLabel={translate('workspace.sageIntacct.syncReimbursedReports')}
                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.SAGE_INTACCT.SYNC_REIMBURSED_REPORTS_SWITCH}
                isActive={!!sync?.syncReimbursedReports}
                onToggle={(enabled: boolean) => {
                    if (!policyID) {
                        return;
                    }
                    updateSageIntacctSyncReimbursedReports(policyID, enabled);

                    if (enabled && !sync?.reimbursementAccountID) {
                        const reimbursementAccountID = data?.bankAccounts[0]?.id;
                        updateSageIntacctSyncReimbursementAccountID(policyID, reimbursementAccountID);
                    }
                }}
                wrapperStyle={[styles.ph5, styles.pv3]}
                pendingAction={settingsPendingAction([CONST.SAGE_INTACCT_CONFIG.SYNC_REIMBURSED_REPORTS], pendingFields)}
                errors={getLatestErrorField(config ?? {}, CONST.SAGE_INTACCT_CONFIG.SYNC_REIMBURSED_REPORTS)}
                onCloseError={() => {
                    clearSageIntacctErrorField(policyID, CONST.SAGE_INTACCT_CONFIG.SYNC_REIMBURSED_REPORTS);
                }}
            />
            <Accordion
                isExpanded={isAccordionExpanded}
                isToggleTriggered={shouldAnimateAccordionSection}
            >
                <OfflineWithFeedback
                    key={translate('workspace.sageIntacct.paymentAccount')}
                    pendingAction={settingsPendingAction([CONST.SAGE_INTACCT_CONFIG.REIMBURSEMENT_ACCOUNT_ID], pendingFields)}
                >
                    <MenuItemField
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.SAGE_INTACCT.PAYMENT_ACCOUNT}
                        name={translate('workspace.sageIntacct.paymentAccount')}
                        onPress={() => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_SAGE_INTACCT_PAYMENT_ACCOUNT.getRoute(policyID))}
                        value={getReimbursedAccountName(data?.bankAccounts ?? [], sync?.reimbursementAccountID)}
                    >
                        {areSettingsInErrorFields([CONST.SAGE_INTACCT_CONFIG.REIMBURSEMENT_ACCOUNT_ID], errorFields) && (
                            <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                        )}
                    </MenuItemField>
                </OfflineWithFeedback>
                {canConfigureCurrencyConversionFees && (
                    <OfflineWithFeedback
                        key={translate('workspace.sageIntacct.fxExpenseAccount')}
                        pendingAction={settingsPendingAction([CONST.SAGE_INTACCT_CONFIG.FX_EXPENSE_ACCOUNT], pendingFields)}
                    >
                        <MenuItemField
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.SAGE_INTACCT.FX_EXPENSE_ACCOUNT}
                            name={translate('workspace.sageIntacct.fxExpenseAccount')}
                            onPress={() => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_SAGE_INTACCT_FX_EXPENSE_ACCOUNT.getRoute(policyID))}
                            value={data?.expenseAccounts?.find((account) => account.id === config?.fxExpenseAccount)?.name}
                        >
                            {areSettingsInErrorFields([CONST.SAGE_INTACCT_CONFIG.FX_EXPENSE_ACCOUNT], errorFields) && (
                                <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                            )}
                        </MenuItemField>
                    </OfflineWithFeedback>
                )}
            </Accordion>
        </ConnectionLayout>
    );
}

export default withPolicy(SageIntacctAdvancedPage);
