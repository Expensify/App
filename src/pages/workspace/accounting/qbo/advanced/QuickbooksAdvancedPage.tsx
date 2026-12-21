import Accordion from '@components/Accordion';
import ConnectionLayout from '@components/ConnectionLayout';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import MenuItemSectionRoot from '@components/MenuItem/presets/MenuItemSectionRoot';
import OfflineWithFeedback from '@components/OfflineWithFeedback';

import useAccordionAnimation from '@hooks/useAccordionAnimation';
import useCanConfigureCurrencyConversionFees from '@hooks/useCanConfigureCurrencyConversionFees';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';
import useWaitForNavigation from '@hooks/useWaitForNavigation';

import {updateManyPolicyConnectionConfigs} from '@libs/actions/connections';
import {updateQuickbooksOnlineAutoCreateVendor, updateQuickbooksOnlineSyncPeople, updateQuickbooksOnlineSyncReimbursedReports} from '@libs/actions/connections/QuickbooksOnline';
import {getLatestErrorField} from '@libs/ErrorUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {areSettingsInErrorFields, isQBOVendorMatchingActive, settingsPendingAction} from '@libs/PolicyUtils';

import {getQuickbooksOnlineIntegrationName} from '@pages/workspace/accounting/utils';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {clearQBOErrorField} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';

import {CONST as COMMON_CONST} from 'expensify-common';
import React from 'react';
import {View} from 'react-native';

const reimbursementAccountIDs = [CONST.QUICKBOOKS_CONFIG.REIMBURSEMENT_ACCOUNT_ID];
const collectionAccountIDs = [CONST.QUICKBOOKS_CONFIG.COLLECTION_ACCOUNT_ID];
const fxExpenseAccounts = [CONST.QUICKBOOKS_CONFIG.FX_EXPENSE_ACCOUNT];

function QuickbooksAdvancedPage({policy}: WithPolicyConnectionsProps) {
    const styles = useThemeStyles();
    const waitForNavigate = useWaitForNavigation();
    const {translate} = useLocalize();
    const canConfigureCurrencyConversionFees = useCanConfigureCurrencyConversionFees(policy);
    const integrationName = getQuickbooksOnlineIntegrationName(policy, translate);

    const policyID = policy?.id;
    const qboConfig = policy?.connections?.quickbooksOnline?.config;
    const accountingMethod = policy?.connections?.quickbooksOnline?.config?.accountingMethod;
    const {bankAccounts, creditCards, expenseAccounts, otherCurrentAssetAccounts, vendors} = policy?.connections?.quickbooksOnline?.data ?? {};
    const nonReimbursableBillDefaultVendorObject = vendors?.find((vendor) => vendor.id === qboConfig?.nonReimbursableBillDefaultVendor);

    const qboAccountOptions = [...(bankAccounts ?? []), ...(creditCards ?? [])];
    const invoiceAccountCollectionOptions = [...(bankAccounts ?? []), ...(otherCurrentAssetAccounts ?? [])];

    const isSyncReimbursedSwitchOn = !!qboConfig?.collectionAccountID || !!qboConfig?.reimbursementAccountID;

    const reimbursementAccountID = qboConfig?.reimbursementAccountID;
    const selectedQboAccountName = qboAccountOptions?.find(({id}) => id === reimbursementAccountID)?.name;
    const collectionAccountID = qboConfig?.collectionAccountID;

    const selectedInvoiceCollectionAccountName = invoiceAccountCollectionOptions?.find(({id}) => id === collectionAccountID)?.name;

    const fxExpenseAccount = qboConfig?.fxExpenseAccount;
    const selectedFxExpenseAccountName = expenseAccounts?.find(({id}) => id === fxExpenseAccount)?.name;
    const autoCreateVendorConst = CONST.QUICKBOOKS_CONFIG.AUTO_CREATE_VENDOR;
    const defaultVendorConst = CONST.QUICKBOOKS_CONFIG.NON_REIMBURSABLE_BILL_DEFAULT_VENDOR;

    const {isAccordionExpanded, shouldAnimateAccordionSection} = useAccordionAnimation(isSyncReimbursedSwitchOn);

    const AccordionMenuItems = [
        {
            key: 'qboBillPaymentAccount',
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.QBO.ADVANCED_ROW.BILL_PAYMENT_ACCOUNT,
            title: selectedQboAccountName,
            description: translate('workspace.qbo.advancedConfig.qboBillPaymentAccount', integrationName),
            onPress: waitForNavigate(() => Navigation.navigate(ROUTES.WORKSPACE_ACCOUNTING_QUICKBOOKS_ONLINE_ACCOUNT_SELECTOR.getRoute(policyID))),
            subscribedSettings: reimbursementAccountIDs,
            brickRoadIndicator: areSettingsInErrorFields(reimbursementAccountIDs, qboConfig?.errorFields) ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined,
            pendingAction: settingsPendingAction(reimbursementAccountIDs, qboConfig?.pendingFields),
        },
        {
            key: 'qboInvoiceCollectionAccount',
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.QBO.ADVANCED_ROW.INVOICE_COLLECTION_ACCOUNT,
            title: selectedInvoiceCollectionAccountName,
            description: translate('workspace.qbo.advancedConfig.qboInvoiceCollectionAccount', integrationName),
            onPress: waitForNavigate(() => Navigation.navigate(ROUTES.WORKSPACE_ACCOUNTING_QUICKBOOKS_ONLINE_INVOICE_ACCOUNT_SELECTOR.getRoute(policyID))),
            subscribedSettings: collectionAccountIDs,
            brickRoadIndicator: areSettingsInErrorFields(collectionAccountIDs, qboConfig?.errorFields) ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined,
            pendingAction: settingsPendingAction(collectionAccountIDs, qboConfig?.pendingFields),
        },
        ...(canConfigureCurrencyConversionFees
            ? [
                  {
                      key: 'qboFxExpenseAccount',
                      sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.QBO.ADVANCED_ROW.FX_EXPENSE_ACCOUNT,
                      title: selectedFxExpenseAccountName,
                      description: translate('workspace.qbo.advancedConfig.qboFxExpenseAccount', integrationName),
                      onPress: waitForNavigate(() => Navigation.navigate(ROUTES.WORKSPACE_ACCOUNTING_QUICKBOOKS_ONLINE_FX_EXPENSE_ACCOUNT_SELECTOR.getRoute(policyID))),
                      subscribedSettings: fxExpenseAccounts,
                      brickRoadIndicator: areSettingsInErrorFields(fxExpenseAccounts, qboConfig?.errorFields) ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined,
                      pendingAction: settingsPendingAction(fxExpenseAccounts, qboConfig?.pendingFields),
                  },
              ]
            : []),
    ];

    const syncReimbursedSubMenuItems = () => (
        <View style={[styles.mt3]}>
            {AccordionMenuItems.map((item) => (
                <OfflineWithFeedback
                    key={item.key}
                    pendingAction={item.pendingAction}
                >
                    <MenuItemSectionRoot
                        onPress={item.onPress}
                        sentryLabel={item.sentryLabel}
                    >
                        <MenuItemField.Row
                            name={item.description}
                            value={item.title}
                        >
                            {!!item.brickRoadIndicator && <MenuItem.BrickRoadIndicator status={item.brickRoadIndicator} />}
                            <MenuItem.Chevron />
                        </MenuItemField.Row>
                    </MenuItemSectionRoot>
                </OfflineWithFeedback>
            ))}
        </View>
    );

    const qboToggleSettingItems = [
        {
            title: translate('workspace.qbo.advancedConfig.inviteEmployees'),
            subtitle: translate('workspace.qbo.advancedConfig.inviteEmployeesDescription', integrationName),
            switchAccessibilityLabel: translate('workspace.qbo.advancedConfig.inviteEmployeesDescription', integrationName),
            switchSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.QBO.INVITE_EMPLOYEES_SWITCH,
            isActive: !!qboConfig?.syncPeople,
            onToggle: () => updateQuickbooksOnlineSyncPeople(policyID, !qboConfig?.syncPeople),
            subscribedSetting: CONST.QUICKBOOKS_CONFIG.SYNC_PEOPLE,
            errors: getLatestErrorField(qboConfig, CONST.QUICKBOOKS_CONFIG.SYNC_PEOPLE),
            pendingAction: settingsPendingAction([CONST.QUICKBOOKS_CONFIG.SYNC_PEOPLE], qboConfig?.pendingFields),
        },
        {
            title: translate('workspace.qbo.advancedConfig.createEntities'),
            subtitle: translate('workspace.qbo.advancedConfig.createEntitiesDescription', integrationName),
            switchAccessibilityLabel: translate('workspace.qbo.advancedConfig.createEntitiesDescription', integrationName),
            switchSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.QBO.AUTO_CREATE_VENDOR_SWITCH,
            isActive: !!qboConfig?.autoCreateVendor,
            onToggle: (isOn: boolean) => {
                const nonReimbursableVendorCurrentValue = nonReimbursableBillDefaultVendorObject?.id ?? CONST.INTEGRATION_ENTITY_MAP_TYPES.NONE;

                updateQuickbooksOnlineAutoCreateVendor(
                    policyID,
                    {
                        [autoCreateVendorConst]: isOn,
                        [defaultVendorConst]: nonReimbursableVendorCurrentValue,
                    },
                    {
                        [autoCreateVendorConst]: !!qboConfig?.autoCreateVendor,
                        [defaultVendorConst]: nonReimbursableVendorCurrentValue,
                    },
                );
            },
            subscribedSetting: CONST.QUICKBOOKS_CONFIG.AUTO_CREATE_VENDOR,
            errors: getLatestErrorField(qboConfig, CONST.QUICKBOOKS_CONFIG.AUTO_CREATE_VENDOR),
            pendingAction: settingsPendingAction([CONST.QUICKBOOKS_CONFIG.AUTO_CREATE_VENDOR], qboConfig?.pendingFields),
        },
        ...(isQBOVendorMatchingActive(policy)
            ? [
                  {
                      title: translate('workspace.qbo.advancedConfig.createVendors', integrationName),
                      subtitle: translate('workspace.qbo.advancedConfig.createVendorsDescription', integrationName),
                      switchAccessibilityLabel: translate('workspace.qbo.advancedConfig.createVendorsDescription', integrationName),
                      switchSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.QBO.CAN_CREATE_VENDORS_SWITCH,
                      isActive: !!qboConfig?.canCreateVendors,
                      onToggle: (isOn: boolean) => {
                          if (!policyID) {
                              return;
                          }
                          updateManyPolicyConnectionConfigs(
                              policyID,
                              CONST.POLICY.CONNECTIONS.NAME.QBO,
                              {[CONST.QUICKBOOKS_CONFIG.CAN_CREATE_VENDORS]: isOn},
                              {[CONST.QUICKBOOKS_CONFIG.CAN_CREATE_VENDORS]: !!qboConfig?.canCreateVendors},
                          );
                      },
                      subscribedSetting: CONST.QUICKBOOKS_CONFIG.CAN_CREATE_VENDORS,
                      errors: getLatestErrorField(qboConfig, CONST.QUICKBOOKS_CONFIG.CAN_CREATE_VENDORS),
                      pendingAction: settingsPendingAction([CONST.QUICKBOOKS_CONFIG.CAN_CREATE_VENDORS], qboConfig?.pendingFields),
                  },
              ]
            : []),
        {
            title: translate('workspace.accounting.reimbursedReports'),
            subtitle: translate('workspace.qbo.advancedConfig.reimbursedReportsDescription', integrationName),
            switchAccessibilityLabel: translate('workspace.qbo.advancedConfig.reimbursedReportsDescription', integrationName),
            switchSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.QBO.SYNC_REIMBURSED_REPORTS_SWITCH,
            isActive: isSyncReimbursedSwitchOn,
            onToggle: () => {
                updateQuickbooksOnlineSyncReimbursedReports(
                    policyID,
                    isSyncReimbursedSwitchOn ? '' : [...qboAccountOptions, ...invoiceAccountCollectionOptions].at(0)?.id,
                    qboConfig?.collectionAccountID,
                    qboConfig?.reimbursementAccountID,
                );
            },
            subscribedSetting: CONST.QUICKBOOKS_CONFIG.COLLECTION_ACCOUNT_ID,
            errors: getLatestErrorField(qboConfig, CONST.QUICKBOOKS_CONFIG.COLLECTION_ACCOUNT_ID),
            pendingAction: settingsPendingAction([CONST.QUICKBOOKS_CONFIG.COLLECTION_ACCOUNT_ID], qboConfig?.pendingFields),
        },
    ];

    return (
        <ConnectionLayout
            onBackButtonPress={() => Navigation.goBack(ROUTES.WORKSPACE_CONNECTIONS_ACCOUNTING.getRoute(policyID))}
            displayName="QuickbooksAdvancedPage"
            headerTitle="workspace.accounting.advanced"
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={[styles.pb2, styles.ph5]}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.QBO}
        >
            <OfflineWithFeedback pendingAction={settingsPendingAction([CONST.QUICKBOOKS_CONFIG.AUTO_SYNC, CONST.QUICKBOOKS_CONFIG.ACCOUNTING_METHOD], qboConfig?.pendingFields)}>
                <MenuItemSectionRoot
                    onPress={() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_ACCOUNTING_QUICKBOOKS_ONLINE_AUTO_SYNC.path))}
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.QBO.AUTO_SYNC}
                >
                    <MenuItemField.Row
                        name={translate('workspace.accounting.autoSync')}
                        value={qboConfig?.autoSync?.enabled ? translate('common.enabled') : translate('common.disabled')}
                    >
                        {areSettingsInErrorFields([CONST.QUICKBOOKS_CONFIG.AUTO_SYNC, CONST.QUICKBOOKS_CONFIG.ACCOUNTING_METHOD], qboConfig?.errorFields) && (
                            <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                        )}
                        <MenuItem.Chevron />
                    </MenuItemField.Row>
                    {!!qboConfig?.autoSync?.enabled && (
                        <MenuItem.HelpText
                            message={translate(`workspace.qbo.accountingMethods.alternateText.${accountingMethod ?? COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH}` as TranslationPaths)}
                        />
                    )}
                </MenuItemSectionRoot>
            </OfflineWithFeedback>
            {qboToggleSettingItems.map((item) => (
                <ToggleSettingOptionRow
                    key={item.title}
                    title={item.title}
                    subtitle={item.subtitle}
                    switchAccessibilityLabel={item.switchAccessibilityLabel}
                    switchSentryLabel={item.switchSentryLabel}
                    shouldPlaceSubtitleBelowSwitch
                    wrapperStyle={styles.mv3}
                    isActive={item.isActive}
                    onToggle={item.onToggle}
                    pendingAction={item.pendingAction}
                    errors={item.errors}
                    onCloseError={() => clearQBOErrorField(policyID, item.subscribedSetting)}
                />
            ))}
            <Accordion
                isExpanded={isAccordionExpanded}
                isToggleTriggered={shouldAnimateAccordionSection}
            >
                {syncReimbursedSubMenuItems()}
            </Accordion>
        </ConnectionLayout>
    );
}

export default withPolicyConnections(QuickbooksAdvancedPage);
