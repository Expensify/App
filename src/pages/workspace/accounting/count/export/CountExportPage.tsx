/**
 * The COUNT Export page, where an admin chooses who exports reports and how expenses land in COUNT. Reimbursable
 * expenses always export as one vendor bill per report, so that row has no picker.
 */
import ConnectionLayout from '@components/ConnectionLayout';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import {areSettingsInErrorFields, getCountVendors, settingsPendingAction} from '@libs/PolicyUtils';

import withPolicyConnections from '@pages/workspace/withPolicyConnections';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';
import {View} from 'react-native';

function CountExportPage({policy}: WithPolicyConnectionsProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const policyID = policy?.id;
    const countConfig = policy?.connections?.count?.config;
    const exporter = countConfig?.export?.exporter ?? policy?.owner;
    const exportDate = countConfig?.export?.exportDate ?? CONST.COUNT_EXPORT_DATE.LAST_EXPENSE;
    const defaultCompanyCardVendor = getCountVendors(policy).find((vendor) => vendor.id === countConfig?.export?.defaultVendorID);
    const companyCardAccount = policy?.connections?.count?.data?.accounts?.find((account) => account.id === countConfig?.export?.creditCardAccountID);

    return (
        <ConnectionLayout
            onBackButtonPress={() => Navigation.goBack()}
            displayName="CountExportPage"
            headerTitle="workspace.accounting.export"
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={styles.pb2}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.COUNT}
            shouldBeBlocked
        >
            <View>
                <Text style={[styles.ph5, styles.pb5]}>{translate('workspace.count.exportDescription')}</Text>
            </View>
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.EXPORTER], countConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.PREFERRED_EXPORTER}
                    name={translate('workspace.accounting.preferredExporter')}
                    onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_COUNT_PREFERRED_EXPORTER.getRoute(policyID)) : undefined)}
                    value={exporter}
                >
                    {areSettingsInErrorFields([CONST.COUNT_CONFIG.EXPORTER], countConfig?.errorFields) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                </MenuItemField>
            </OfflineWithFeedback>
            <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
            {/* COUNT only takes reimbursable expenses as one vendor bill per report, so this row shows the method without opening a picker */}
            <MenuItemField
                name={translate('workspace.count.exportReimbursable.label')}
                value={translate('workspace.count.exportReimbursable.value')}
            />
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.EXPORT_DATE], countConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.EXPORT_DATE}
                    name={translate('workspace.count.exportDate.label')}
                    onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_COUNT_VENDOR_BILL_DATE.getRoute(policyID)) : undefined)}
                    value={translate(`workspace.count.exportDate.values.${exportDate}.label`)}
                >
                    {areSettingsInErrorFields([CONST.COUNT_CONFIG.EXPORT_DATE], countConfig?.errorFields) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                </MenuItemField>
            </OfflineWithFeedback>
            <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.DEFAULT_VENDORID], countConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.DEFAULT_COMPANY_CARD_VENDOR}
                    name={translate('workspace.count.defaultCompanyCardVendor.label')}
                    onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_COUNT_DEFAULT_COMPANY_CARD_VENDOR.getRoute(policyID)) : undefined)}
                    value={defaultCompanyCardVendor?.name}
                >
                    {areSettingsInErrorFields([CONST.COUNT_CONFIG.DEFAULT_VENDORID], countConfig?.errorFields) && (
                        <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                    )}
                </MenuItemField>
            </OfflineWithFeedback>
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.CREDIT_CARD_ACCOUNT_ID], countConfig?.pendingFields)}>
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.COUNT.COMPANY_CARD_ACCOUNT}
                    name={translate('workspace.count.companyCardAccount.label')}
                    onPress={() => (policyID ? Navigation.navigate(ROUTES.POLICY_ACCOUNTING_COUNT_COMPANY_CARD_ACCOUNT.getRoute(policyID)) : undefined)}
                    value={companyCardAccount?.name}
                >
                    {areSettingsInErrorFields([CONST.COUNT_CONFIG.CREDIT_CARD_ACCOUNT_ID], countConfig?.errorFields) && (
                        <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                    )}
                </MenuItemField>
            </OfflineWithFeedback>
        </ConnectionLayout>
    );
}

export default withPolicyConnections(CountExportPage);
