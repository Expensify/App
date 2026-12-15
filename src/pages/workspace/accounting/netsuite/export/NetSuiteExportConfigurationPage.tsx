import ConnectionLayout from '@components/ConnectionLayout';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useThemeStyles from '@hooks/useThemeStyles';
import useTravelBillingFundID from '@hooks/useTravelBillingFundID';

import {updateNetSuiteAllowForeignCurrency, updateNetSuiteExportToNextOpenPeriod, updateNetSuiteSplitExportsByPostingPeriod} from '@libs/actions/connections/NetSuiteCommands';
import {getCardSettings} from '@libs/CardUtils';
import {getLatestErrorField} from '@libs/ErrorUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {areSettingsInErrorFields, settingsPendingAction} from '@libs/PolicyUtils';
import {getIsTravelBillingEnabled, getTravelBillingCardSettingsKey} from '@libs/TravelBillingUtils';

import goBackFromExportConnection from '@navigation/helpers/goBackFromExportConnection';

import type {DividerLineItem, MenuItem as MenuItemProps, ToggleItem} from '@pages/workspace/accounting/netsuite/types';
import {
    getGuestReportExportSettingName,
    isGuestReportExportEntityInactive,
    shouldHideExportForeignCurrencyAmount,
    shouldHideGuestReportExportEntity,
    shouldHideJournalPostingPreference,
    shouldHideNonReimbursableCreditCardAccount,
    shouldHideNonReimbursableJournalPostingAccount,
    shouldHideProvincialTaxPostingAccountSelect,
    shouldHideReimbursableDefaultVendor,
    shouldHideReimbursableJournalPostingAccount,
    shouldHideTaxPostingAccountSelect,
    shouldShowInvoiceItemMenuItem,
} from '@pages/workspace/accounting/netsuite/utils';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {clearNetSuiteErrorField} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import React from 'react';
import {View} from 'react-native';

type MenuItemWithSubscribedSettings = WithRequiredSentryLabel &
    Pick<MenuItemProps, 'type' | 'description' | 'title' | 'onPress' | 'shouldHide'> & {subscribedSettings?: string[]; hasError?: boolean};

function NetSuiteExportConfigurationPage({policy}: WithPolicyConnectionsProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const policyID = policy?.id;
    const policyOwner = policy?.owner ?? '';
    const {isBetaEnabled} = usePermissions();

    const config = policy?.connections?.netsuite?.options.config;
    const netSuiteConfig = config?.nonreimbursableExpensesExportDestination ?? config?.reimbursableExpensesExportDestination;
    // Only skip the per-card account page when the effective company card destination has no account mapping.
    const shouldGoBackToSpecificRoute =
        netSuiteConfig !== CONST.NETSUITE_EXPORT_DESTINATION.VENDOR_BILL &&
        netSuiteConfig !== CONST.NETSUITE_EXPORT_DESTINATION.JOURNAL_ENTRY &&
        netSuiteConfig !== CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE;
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.POLICY_ACCOUNTING_NETSUITE_EXPORT.path);

    const goBack = () => {
        return goBackFromExportConnection(shouldGoBackToSpecificRoute, backPath);
    };

    const {subsidiaryList, receivableList, taxAccountsList, items} = policy?.connections?.netsuite?.options?.data ?? {};
    const selectedSubsidiary = (subsidiaryList ?? []).find((subsidiary) => subsidiary.internalID === config?.subsidiaryID);
    const selectedReceivable = receivableList?.find((account) => account.id === config?.receivableAccount);
    const selectedItem = items?.find((item) => item.id === config?.invoiceItem);

    const travelBillingFundID = useTravelBillingFundID(policyID);
    const [cardSettings] = useOnyx(getTravelBillingCardSettingsKey(travelBillingFundID));
    const travelSettings = getCardSettings(cardSettings, CONST.TRAVEL.PROGRAM_TRAVEL_US);
    const isTravelBillingEnabled = getIsTravelBillingEnabled(travelSettings);

    let invoiceItemValue = translate('workspace.netsuite.invoiceItem.values.create.label');
    if (config?.invoiceItemPreference === CONST.NETSUITE_INVOICE_ITEM_PREFERENCE.CREATE) {
        invoiceItemValue = translate('workspace.netsuite.invoiceItem.values.create.label');
    } else if (selectedItem) {
        invoiceItemValue = selectedItem.name;
    } else if (config?.invoiceItemPreference) {
        invoiceItemValue = translate('workspace.netsuite.invoiceItem.values.select.label');
    }

    const filteredTaxAccountsList = (taxAccountsList ?? []).filter(({country}) => country === selectedSubsidiary?.country);
    const selectedTaxPostingAccount = filteredTaxAccountsList.find(({externalID}) => externalID === config?.taxPostingAccount);
    const selectedProvTaxPostingAccount = filteredTaxAccountsList.find(({externalID}) => externalID === config?.provincialTaxPostingAccount);

    const menuItems: Array<MenuItemWithSubscribedSettings | ToggleItem | DividerLineItem> = [
        {
            type: 'menuitem',
            title: config?.exporter ?? policyOwner,
            description: translate('workspace.accounting.preferredExporter'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.EXPORT_ROW.PREFERRED_EXPORTER,
            onPress: !policyID
                ? undefined
                : () => {
                      Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.POLICY_ACCOUNTING_NETSUITE_PREFERRED_EXPORTER_SELECT.path));
                  },
            subscribedSettings: [CONST.NETSUITE_CONFIG.EXPORTER],
        },
        {
            type: 'divider',
            key: 'divider1',
        },
        {
            type: 'menuitem',
            title: config?.exportDate
                ? translate(`workspace.netsuite.exportDate.values.${config.exportDate}.label`)
                : translate(`workspace.netsuite.exportDate.values.${CONST.NETSUITE_EXPORT_DATE.LAST_EXPENSE}.label`),
            description: translate('workspace.accounting.exportDate'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.EXPORT_ROW.EXPORT_DATE,
            onPress: () => (!policyID ? undefined : Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.POLICY_ACCOUNTING_NETSUITE_DATE_SELECT.path))),
            subscribedSettings: [CONST.NETSUITE_CONFIG.EXPORT_DATE],
        },
        {
            type: 'menuitem',
            title: config?.reimbursableExpensesExportDestination ? translate(`workspace.netsuite.exportDestination.values.${config.reimbursableExpensesExportDestination}.label`) : undefined,
            description: translate('workspace.accounting.exportOutOfPocket'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.EXPORT_ROW.OUT_OF_POCKET,
            onPress: !policyID
                ? undefined
                : () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.POLICY_ACCOUNTING_NETSUITE_EXPORT_EXPENSES.getRoute(CONST.NETSUITE_EXPENSE_TYPE.REIMBURSABLE))),
            subscribedSettings: [
                CONST.NETSUITE_CONFIG.REIMBURSABLE_EXPENSES_EXPORT_DESTINATION,
                ...(!shouldHideReimbursableDefaultVendor(true, config) ? [CONST.NETSUITE_CONFIG.DEFAULT_VENDOR] : []),
                ...(!shouldHideNonReimbursableJournalPostingAccount(true, config) ? [CONST.NETSUITE_CONFIG.PAYABLE_ACCT] : []),
                ...(!shouldHideReimbursableJournalPostingAccount(true, config) ? [CONST.NETSUITE_CONFIG.REIMBURSABLE_PAYABLE_ACCOUNT] : []),
                ...(!shouldHideJournalPostingPreference(true, config) ? [CONST.NETSUITE_CONFIG.JOURNAL_POSTING_PREFERENCE] : []),
                ...(!shouldHideGuestReportExportEntity(true, config) ? [getGuestReportExportSettingName(true, config)] : []),
            ],
            hasError: isGuestReportExportEntityInactive(true, policy),
        },
        {
            type: 'menuitem',
            title: config?.nonreimbursableExpensesExportDestination
                ? translate(`workspace.netsuite.exportDestination.values.${config.nonreimbursableExpensesExportDestination}.label`)
                : undefined,
            description: translate('workspace.accounting.exportCompanyCard'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.EXPORT_ROW.COMPANY_CARD,
            onPress: !policyID
                ? undefined
                : () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.POLICY_ACCOUNTING_NETSUITE_EXPORT_EXPENSES.getRoute(CONST.NETSUITE_EXPENSE_TYPE.NON_REIMBURSABLE))),
            subscribedSettings: [
                CONST.NETSUITE_CONFIG.NON_REIMBURSABLE_EXPENSES_EXPORT_DESTINATION,
                ...(!shouldHideReimbursableDefaultVendor(false, config) ? [CONST.NETSUITE_CONFIG.DEFAULT_VENDOR] : []),
                ...(!shouldHideNonReimbursableCreditCardAccount(false, config) ? [CONST.NETSUITE_CONFIG.CREDIT_CARD_ACCOUNT] : []),
                ...(!shouldHideNonReimbursableJournalPostingAccount(false, config) ? [CONST.NETSUITE_CONFIG.PAYABLE_ACCT] : []),
                ...(!shouldHideReimbursableJournalPostingAccount(false, config) ? [CONST.NETSUITE_CONFIG.REIMBURSABLE_PAYABLE_ACCOUNT] : []),
                ...(!shouldHideJournalPostingPreference(false, config) ? [CONST.NETSUITE_CONFIG.JOURNAL_POSTING_PREFERENCE] : []),
                ...(!shouldHideGuestReportExportEntity(false, config) ? [getGuestReportExportSettingName(false, config)] : []),
            ],
            hasError: isGuestReportExportEntityInactive(false, policy),
        },
        {
            type: 'menuitem',
            title: translate(`workspace.netsuite.exportDestination.values.${CONST.NETSUITE_EXPORT_DESTINATION.JOURNAL_ENTRY}.label`),
            description: translate('workspace.common.travelBilling'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.EXPORT_ROW.TRAVEL_BILLING,
            onPress: !policyID ? undefined : () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_NETSUITE_TRAVEL_BILLING_CONFIGURATION.getRoute(policyID)),
            subscribedSettings: [CONST.NETSUITE_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT, CONST.NETSUITE_CONFIG.TRAVEL_BILLING_JOURNAL_POSTING_PREFERENCE],
            shouldHide: !isTravelBillingEnabled,
        },
        {
            type: 'divider',
            key: 'divider2',
        },
        {
            type: 'menuitem',
            title: selectedReceivable ? selectedReceivable.name : undefined,
            description: translate('workspace.netsuite.exportInvoices'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.EXPORT_ROW.INVOICES,
            onPress: !policyID ? undefined : () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.POLICY_ACCOUNTING_NETSUITE_RECEIVABLE_ACCOUNT_SELECT.path)),
            subscribedSettings: [CONST.NETSUITE_CONFIG.RECEIVABLE_ACCOUNT],
        },
        {
            type: 'menuitem',
            title: invoiceItemValue,
            description: translate('workspace.netsuite.invoiceItem.label'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.EXPORT_ROW.INVOICE_ITEM,
            onPress: !policyID ? undefined : () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.POLICY_ACCOUNTING_NETSUITE_INVOICE_ITEM_PREFERENCE_SELECT.path)),
            subscribedSettings: [CONST.NETSUITE_CONFIG.INVOICE_ITEM_PREFERENCE, ...(shouldShowInvoiceItemMenuItem(config) ? [CONST.NETSUITE_CONFIG.INVOICE_ITEM] : [])],
        },
        {
            type: 'divider',
            key: 'divider3',
        },
        {
            type: 'menuitem',
            title: selectedProvTaxPostingAccount ? selectedProvTaxPostingAccount.name : undefined,
            description: translate('workspace.netsuite.journalEntriesProvTaxPostingAccount'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.EXPORT_ROW.PROV_TAX_POSTING_ACCOUNT,
            onPress: !policyID ? undefined : () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_NETSUITE_PROVINCIAL_TAX_POSTING_ACCOUNT_SELECT.getRoute(policyID)),
            subscribedSettings: [CONST.NETSUITE_CONFIG.PROVINCIAL_TAX_POSTING_ACCOUNT],
            shouldHide: shouldHideProvincialTaxPostingAccountSelect(selectedSubsidiary, config),
        },
        {
            type: 'menuitem',
            title: selectedTaxPostingAccount ? selectedTaxPostingAccount.name : undefined,
            description: translate('workspace.netsuite.journalEntriesTaxPostingAccount'),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.EXPORT_ROW.TAX_POSTING_ACCOUNT,
            onPress: !policyID ? undefined : () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_NETSUITE_TAX_POSTING_ACCOUNT_SELECT.getRoute(policyID)),
            subscribedSettings: [CONST.NETSUITE_CONFIG.TAX_POSTING_ACCOUNT],
            shouldHide: shouldHideTaxPostingAccountSelect(isBetaEnabled(CONST.BETAS.NETSUITE_USA_TAX), selectedSubsidiary, config),
        },
        {
            type: 'toggle',
            title: translate('workspace.netsuite.foreignCurrencyAmount'),
            isActive: !!config?.allowForeignCurrency,
            switchAccessibilityLabel: translate('workspace.netsuite.foreignCurrencyAmount'),
            switchSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.FOREIGN_CURRENCY_AMOUNT_SWITCH,
            onToggle: () => (!policyID ? null : updateNetSuiteAllowForeignCurrency(policyID, !config?.allowForeignCurrency, config?.allowForeignCurrency)),
            onCloseError: !policyID ? undefined : () => clearNetSuiteErrorField(policyID, CONST.NETSUITE_CONFIG.ALLOW_FOREIGN_CURRENCY),
            pendingAction: settingsPendingAction([CONST.NETSUITE_CONFIG.ALLOW_FOREIGN_CURRENCY], config?.pendingFields),
            errors: getLatestErrorField(config, CONST.NETSUITE_CONFIG.ALLOW_FOREIGN_CURRENCY),
            shouldHide: shouldHideExportForeignCurrencyAmount(config),
        },
        {
            type: 'toggle',
            title: translate('workspace.netsuite.exportToNextOpenPeriod'),
            isActive: !!config?.exportToNextOpenPeriod,
            switchAccessibilityLabel: translate('workspace.netsuite.exportToNextOpenPeriod'),
            switchSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.EXPORT_TO_NEXT_OPEN_PERIOD_SWITCH,
            onCloseError: !policyID ? undefined : () => clearNetSuiteErrorField(policyID, CONST.NETSUITE_CONFIG.EXPORT_TO_NEXT_OPEN_PERIOD),
            onToggle: () => (!policyID ? null : updateNetSuiteExportToNextOpenPeriod(policyID, !config?.exportToNextOpenPeriod, config?.exportToNextOpenPeriod ?? false)),
            pendingAction: settingsPendingAction([CONST.NETSUITE_CONFIG.EXPORT_TO_NEXT_OPEN_PERIOD], config?.pendingFields),
            errors: getLatestErrorField(config, CONST.NETSUITE_CONFIG.EXPORT_TO_NEXT_OPEN_PERIOD),
            // Split exports need the next-open-period fallback for closed periods, so this stays locked while split is on
            disabled: !!config?.splitExportsByPostingPeriod,
            showLockIcon: !!config?.splitExportsByPostingPeriod,
            subtitle: config?.splitExportsByPostingPeriod ? translate('workspace.netsuite.exportToNextOpenPeriodLockedSubtitle') : undefined,
        },
        {
            type: 'toggle',
            title: translate('workspace.netsuite.splitExportsByPostingPeriod'),
            isActive: !!config?.splitExportsByPostingPeriod,
            switchAccessibilityLabel: translate('workspace.netsuite.splitExportsByPostingPeriod'),
            switchSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.SPLIT_EXPORTS_BY_POSTING_PERIOD_SWITCH,
            subtitle: !config?.exportToNextOpenPeriod && !config?.splitExportsByPostingPeriod ? translate('workspace.netsuite.splitExportsByPostingPeriodSubtitle') : undefined,
            onCloseError: !policyID ? undefined : () => clearNetSuiteErrorField(policyID, CONST.NETSUITE_CONFIG.SPLIT_EXPORTS_BY_POSTING_PERIOD),
            onToggle: () => (!policyID ? null : updateNetSuiteSplitExportsByPostingPeriod(policyID, !config?.splitExportsByPostingPeriod, config?.splitExportsByPostingPeriod ?? false)),
            pendingAction: settingsPendingAction([CONST.NETSUITE_CONFIG.SPLIT_EXPORTS_BY_POSTING_PERIOD], config?.pendingFields),
            errors: getLatestErrorField(config, CONST.NETSUITE_CONFIG.SPLIT_EXPORTS_BY_POSTING_PERIOD),
            // Splitting moves expenses to earlier dates which can land in closed periods, so it needs the next-open-period fallback. An active split stays editable so a bad config state can always be undone.
            disabled: !config?.exportToNextOpenPeriod && !config?.splitExportsByPostingPeriod,
            showLockIcon: !config?.exportToNextOpenPeriod && !config?.splitExportsByPostingPeriod,
        },
    ];

    return (
        <ConnectionLayout
            displayName="NetSuiteExportConfigurationPage"
            headerTitle="workspace.accounting.export"
            headerSubtitle={config?.subsidiary ?? ''}
            title="workspace.netsuite.exportDescription"
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN]}
            policyID={policyID}
            onBackButtonPress={goBack}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={styles.pb2}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.NETSUITE}
        >
            {menuItems
                .filter((item) => !item.shouldHide)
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
                        default:
                            return (
                                <OfflineWithFeedback
                                    key={item.description}
                                    pendingAction={settingsPendingAction(item.subscribedSettings, config?.pendingFields)}
                                >
                                    <MenuItemField
                                        sentryLabel={item.sentryLabel}
                                        name={item.description ?? ''}
                                        onPress={item?.onPress}
                                        value={item.title}
                                    >
                                        {(areSettingsInErrorFields(item.subscribedSettings, config?.errorFields) || item.hasError) && (
                                            <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                                        )}
                                    </MenuItemField>
                                </OfflineWithFeedback>
                            );
                    }
                })}
        </ConnectionLayout>
    );
}

export default withPolicyConnections(NetSuiteExportConfigurationPage);
