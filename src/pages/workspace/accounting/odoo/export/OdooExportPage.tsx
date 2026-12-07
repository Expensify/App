/**
 * Odoo export settings: the preferred exporter, vendor bill date, and the vendor and account company card expenses export with.
 * Reimbursable and company card export types are shown read-only because Odoo supports one type each.
 */
import ConnectionLayout from '@components/ConnectionLayout';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import {areSettingsInErrorFields, settingsPendingAction} from '@libs/PolicyUtils';

import withPolicyConnections from '@pages/workspace/withPolicyConnections';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';
import {View} from 'react-native';

function OdooExportPage({policy}: WithPolicyConnectionsProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const policyID = policy?.id;
    const odooConfig = policy?.connections?.odoo?.config;
    const odooData = policy?.connections?.odoo?.data;
    const exporter = odooConfig?.export?.exporter || policy?.owner;
    const exportReimbursable = odooConfig?.export?.reimbursable ?? CONST.ODOO_EXPORT_REIMBURSABLE.VENDOR_BILL;
    const exportDate = odooConfig?.export?.exportDate ?? CONST.ODOO_EXPORT_DATE.LAST_EXPENSE;
    const exportNonReimbursable = odooConfig?.export?.nonReimbursable ?? CONST.ODOO_EXPORT_NON_REIMBURSABLE.JOURNAL_ENTRY;
    const defaultCompanyCardVendor = odooData?.vendors?.find((vendor) => vendor.id === odooConfig?.export?.defaultVendorID);
    const companyCardAccount = odooData?.accounts?.find((account) => account.id === odooConfig?.export?.creditCardAccountID);

    return (
        <ConnectionLayout
            onBackButtonPress={() => Navigation.goBack(ROUTES.WORKSPACE_CONNECTIONS_ACCOUNTING.getRoute(policyID))}
            displayName="OdooExportPage"
            headerTitle="workspace.accounting.export"
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={styles.pb2}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.ODOO}
            shouldBeBlocked
        >
            <View>
                <Text style={[styles.ph5, styles.pb5]}>{translate('workspace.odoo.exportDescription')}</Text>
            </View>
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.EXPORTER], odooConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.ODOO.PREFERRED_EXPORTER}
                    name={translate('workspace.accounting.preferredExporter')}
                    value={exporter}
                    onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ODOO_PREFERRED_EXPORTER.getRoute(policyID)) : undefined)}
                >
                    {areSettingsInErrorFields([CONST.ODOO_CONFIG.EXPORTER], odooConfig?.errorFields) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                </MenuItemField>
            </OfflineWithFeedback>
            <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.REIMBURSABLE], odooConfig?.pendingFields)}>
                <MenuItemField
                    name={translate('workspace.odoo.exportReimbursable.label')}
                    value={translate(`workspace.odoo.exportReimbursable.values.${exportReimbursable}.label`)}
                >
                    {areSettingsInErrorFields([CONST.ODOO_CONFIG.REIMBURSABLE], odooConfig?.errorFields) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                </MenuItemField>
            </OfflineWithFeedback>
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.EXPORT_DATE], odooConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.ODOO.EXPORT_DATE}
                    name={translate('workspace.odoo.exportDate.label')}
                    value={translate(`workspace.odoo.exportDate.values.${exportDate}.label`)}
                    onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ODOO_VENDOR_BILL_DATE.getRoute(policyID)) : undefined)}
                >
                    {areSettingsInErrorFields([CONST.ODOO_CONFIG.EXPORT_DATE], odooConfig?.errorFields) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                </MenuItemField>
            </OfflineWithFeedback>
            <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.NON_REIMBURSABLE], odooConfig?.pendingFields)}>
                <MenuItemField
                    name={translate('workspace.odoo.exportNonReimbursable.label')}
                    value={translate(`workspace.odoo.exportNonReimbursable.values.${exportNonReimbursable}.label`)}
                >
                    {areSettingsInErrorFields([CONST.ODOO_CONFIG.NON_REIMBURSABLE], odooConfig?.errorFields) && (
                        <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                    )}
                </MenuItemField>
            </OfflineWithFeedback>
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.DEFAULT_VENDOR_ID], odooConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.ODOO.DEFAULT_COMPANY_CARD_VENDOR}
                    name={translate('workspace.odoo.defaultCompanyCardVendor.label')}
                    value={defaultCompanyCardVendor?.displayName}
                    onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ODOO_DEFAULT_COMPANY_CARD_VENDOR.getRoute(policyID)) : undefined)}
                >
                    {areSettingsInErrorFields([CONST.ODOO_CONFIG.DEFAULT_VENDOR_ID], odooConfig?.errorFields) && (
                        <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                    )}
                </MenuItemField>
            </OfflineWithFeedback>
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.CREDIT_CARD_ACCOUNT_ID], odooConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.ODOO.COMPANY_CARD_ACCOUNT}
                    name={translate('workspace.odoo.companyCardAccount.label')}
                    value={companyCardAccount?.displayName}
                    onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ODOO_COMPANY_CARD_ACCOUNT.getRoute(policyID)) : undefined)}
                >
                    {areSettingsInErrorFields([CONST.ODOO_CONFIG.CREDIT_CARD_ACCOUNT_ID], odooConfig?.errorFields) && (
                        <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                    )}
                </MenuItemField>
            </OfflineWithFeedback>
        </ConnectionLayout>
    );
}

export default withPolicyConnections(OdooExportPage);
