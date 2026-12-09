/** Import settings for Odoo: the chart of accounts always imports as categories, and analytic plans and taxes import only when turned on. */
import ConnectionLayout from '@components/ConnectionLayout';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearOdooErrorField, updateOdooEnableNewCategories, updateOdooFieldMapping, updateOdooSyncTaxRates} from '@libs/actions/connections/Odoo';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {settingsPendingAction} from '@libs/PolicyUtils';

import withPolicyConnections from '@pages/workspace/withPolicyConnections';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';
import {View} from 'react-native';

function OdooImportPage({policy}: WithPolicyConnectionsProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const policyID = policy?.id;
    const odooConfig = policy?.connections?.odoo?.config;
    const odooData = policy?.connections?.odoo?.data;
    const enableNewCategories = odooConfig?.enableNewCategories ?? false;
    const syncTaxRates = odooConfig?.coding?.syncTaxRates ?? false;

    return (
        <ConnectionLayout
            onBackButtonPress={() => Navigation.goBack(ROUTES.WORKSPACE_CONNECTIONS_ACCOUNTING.getRoute(policyID))}
            displayName="OdooImportPage"
            headerTitle="workspace.accounting.import"
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={styles.pb2}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.ODOO}
            shouldBeBlocked
        >
            <View>
                <Text style={[styles.ph5, styles.pb5]}>{translate('workspace.odoo.importDescription')}</Text>
            </View>
            <ToggleSettingOptionRow
                title={translate('workspace.accounting.accounts')}
                subtitle={translate('workspace.odoo.accountTypesDescription')}
                switchAccessibilityLabel={translate('workspace.accounting.accounts')}
                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.ODOO.ACCOUNTS_SWITCH}
                shouldPlaceSubtitleBelowSwitch
                wrapperStyle={[styles.mv3, styles.mh5]}
                isActive
                onToggle={() => {}}
                disabled
            />
            <ToggleSettingOptionRow
                title={translate('workspace.odoo.enableNewAccountsTitle')}
                subtitle={translate('workspace.odoo.enableNewAccountsDescription')}
                switchAccessibilityLabel={translate('workspace.odoo.enableNewAccountsTitle')}
                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.ODOO.ENABLE_NEW_ACCOUNTS_SWITCH}
                shouldPlaceSubtitleBelowSwitch
                wrapperStyle={[styles.mv3, styles.mh5]}
                isActive={enableNewCategories}
                onToggle={() => policyID && updateOdooEnableNewCategories(policyID, !enableNewCategories, enableNewCategories)}
                pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.ENABLE_NEW_CATEGORIES], odooConfig?.pendingFields)}
                errors={getLatestErrorField(odooConfig ?? {}, CONST.ODOO_CONFIG.ENABLE_NEW_CATEGORIES)}
                onCloseError={() => policyID && clearOdooErrorField(policyID, CONST.ODOO_CONFIG.ENABLE_NEW_CATEGORIES)}
            />
            {!!odooData?.analyticPlans?.length && (
                <>
                    <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
                    <View style={[styles.mv3, styles.mh5]}>
                        <Text>{translate('workspace.odoo.analyticPlansImport')}</Text>
                    </View>
                    {odooData.analyticPlans.map((analyticPlan) => {
                        const mapping = odooConfig?.coding?.fieldMappings?.[analyticPlan.id];
                        const isImported = mapping === CONST.ODOO_MAPPING_VALUE.TAG;
                        const offlineFeedbackKey = `${CONST.ODOO_CONFIG.FIELD_MAPPING_PREFIX}${analyticPlan.id}`;
                        return (
                            <ToggleSettingOptionRow
                                key={analyticPlan.id}
                                title={analyticPlan.name}
                                switchAccessibilityLabel={analyticPlan.name}
                                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.ODOO.ANALYTIC_PLAN_SWITCH}
                                shouldPlaceSubtitleBelowSwitch
                                wrapperStyle={[styles.mv3, styles.mh5]}
                                isActive={isImported}
                                onToggle={() =>
                                    policyID && updateOdooFieldMapping(policyID, analyticPlan.id, isImported ? CONST.ODOO_MAPPING_VALUE.NONE : CONST.ODOO_MAPPING_VALUE.TAG, mapping)
                                }
                                pendingAction={settingsPendingAction([offlineFeedbackKey], odooConfig?.pendingFields)}
                                errors={getLatestErrorField(odooConfig ?? {}, offlineFeedbackKey)}
                                onCloseError={() => policyID && clearOdooErrorField(policyID, offlineFeedbackKey)}
                            />
                        );
                    })}
                </>
            )}
            {!!odooData?.taxRates?.length && (
                <>
                    <View style={[styles.mv3, styles.mh5, styles.borderTop]} />
                    <ToggleSettingOptionRow
                        title={translate('workspace.accounting.taxes')}
                        switchAccessibilityLabel={translate('workspace.accounting.taxes')}
                        switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.ODOO.TAX_RATES_SWITCH}
                        shouldPlaceSubtitleBelowSwitch
                        wrapperStyle={[styles.mv3, styles.mh5]}
                        isActive={syncTaxRates}
                        onToggle={() => policyID && updateOdooSyncTaxRates(policyID, !syncTaxRates, syncTaxRates)}
                        pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.SYNC_TAX_RATES], odooConfig?.pendingFields)}
                        errors={getLatestErrorField(odooConfig ?? {}, CONST.ODOO_CONFIG.SYNC_TAX_RATES)}
                        onCloseError={() => policyID && clearOdooErrorField(policyID, CONST.ODOO_CONFIG.SYNC_TAX_RATES)}
                    />
                </>
            )}
        </ConnectionLayout>
    );
}

export default withPolicyConnections(OdooImportPage);
