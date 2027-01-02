import ConnectToBusinessCentralFlow from '@components/ConnectToBusinessCentralFlow';
import ConnectToCampfireFlow from '@components/ConnectToCampfireFlow';
import ConnectToCertiniaFlow from '@components/ConnectToCertiniaFlow';
import ConnectToCountFlow from '@components/ConnectToCountFlow';
import ConnectToDigitsFlow from '@components/ConnectToDigitsFlow';
import ConnectToDualEntryFlow from '@components/ConnectToDualEntry';
import ConnectToNetSuiteFlow from '@components/ConnectToNetSuiteFlow';
import ConnectToOdooFlow from '@components/ConnectToOdooFlow';
import ConnectToQuickbooksDesktopFlow from '@components/ConnectToQuickbooksDesktopFlow';
import ConnectToQuickbooksOnlineFlow from '@components/ConnectToQuickbooksOnlineFlow';
import ConnectToRilletFlow from '@components/ConnectToRilletFlow';
import ConnectToSageIntacctFlow from '@components/ConnectToSageIntacctFlow';
import ConnectToXeroFlow from '@components/ConnectToXeroFlow';
import ConnectToZohoBooksFlow from '@components/ConnectToZohoBooksFlow';
import type {LocaleContextProps} from '@components/LocaleContextProvider';
import Text from '@components/Text';
import TextLink from '@components/TextLink';

import type {accountingConnectionIconNames} from '@libs/accountingIntegrationIconNames';
import accountingIntegrationIconNames from '@libs/accountingIntegrationIconNames';
import {getSettlementStreamFeedbackKey, getSettlementStreamKey} from '@libs/AccountingSettlementStreamUtils';
import {getAccountingIntegrationDisplayName, getQuickbooksOnlineIntegrationName, isAccountingConnectionAvailable, isIntuitEnterpriseSuiteConnection} from '@libs/AccountingUtils';
import {isAuthenticationError} from '@libs/actions/connections';
import {getCardsCustomExportPendingAction, areCardsCustomExportInErrorFields} from '@libs/CardFeedUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import {canUseTaxNetSuite} from '@libs/NetSuiteUtils';
import {hasKey} from '@libs/ObjectUtils';
import {getConnectedIntegration, getCurrentConnectionName} from '@libs/PolicyUtils';
import {getRilletSettlementStreamFeedbackKey, getRilletSettlementStreamKey} from '@libs/RilletUtils';

import Navigation from '@navigation/Navigation';

import type {ThemeStyles} from '@styles/index';

import {getTrackingCategories} from '@userActions/connections/Xero';

import CONST from '@src/CONST';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {CombinedCardFeeds, Policy, PolicyConnectionSyncProgress, WorkspaceCardsList} from '@src/types/onyx';
import type Beta from '@src/types/onyx/Beta';
import type {Account, ConnectionName, Connections, PolicyConnectionName, QBDNonReimbursableExportAccountType, QBDReimbursableExportAccountType} from '@src/types/onyx/Policy';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import type IconAsset from '@src/types/utils/IconAsset';

import type {OnyxEntry} from 'react-native-onyx';
import type {TupleToUnion} from 'type-fest';

import React from 'react';

import type {ActiveIntegration} from './AccountingContext/types';
import type {AccountingIntegration} from './types';

import {getCertiniaSetupRoute, isCertiniaFFAConnection} from './certinia/utils';
import {
    getImportCustomFieldsSettings,
    getInitialSubPageForNetsuiteTokenInput,
    shouldHideCustomFormIDOptions,
    shouldHideExportForeignCurrencyAmount,
    shouldHideExportJournalsTo,
    shouldHideExportVendorBillsTo,
    shouldHideJournalPostingPreference,
    shouldHideNonReimbursableCreditCardAccount,
    shouldHideNonReimbursableJournalPostingAccount,
    shouldHideProvincialTaxPostingAccountSelect,
    shouldHideReimbursableDefaultVendor,
    shouldHideReimbursableJournalPostingAccount,
    shouldHideReimbursedReportsSection,
    shouldHideReportsExportTo,
    shouldHideTaxPostingAccountSelect,
    shouldShowInvoiceItemMenuItem,
} from './netsuite/utils';
import getQuickbooksDesktopSetupEntryRoute, {isQBDExportingOnPayment} from './qbd/utils';

function getCurrentAccountingIntegrationName(policy: OnyxEntry<Policy>, translate: LocaleContextProps['translate']): string | undefined {
    const currentConnectionName = getCurrentConnectionName(policy);
    return currentConnectionName === CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.quickbooksOnline ? getQuickbooksOnlineIntegrationName(policy, translate) : currentConnectionName;
}

type AccountingIntegrationIcons = Record<TupleToUnion<typeof accountingConnectionIconNames>, IconAsset>;

type GetAccountingIntegrationDataOptions = {
    policy?: Policy;
    key?: number;
    integrationToDisconnect?: ConnectionName;
    shouldDisconnectIntegrationBeforeConnecting?: boolean;
    canUseNetSuiteUSATax?: boolean;
    expensifyIcons?: AccountingIntegrationIcons;
    cardFeeds?: CombinedCardFeeds;
    cardList?: Record<string, WorkspaceCardsList | undefined>;

    /** Picks QBO or Intuit Enterprise Suite explicitly instead of following the existing connection */
    isIntuitEnterpriseSuiteOverride?: boolean;

    /** Connects to the sandbox when true and the live account when false. When undefined, the flow asks the user. */
    isSandbox?: boolean;
};

function getAccountingIntegrationData(
    connectionName: PolicyConnectionName,
    policyID: string,
    translate: LocaleContextProps['translate'],
    existingConnections: {sageIntacct: boolean; qbd: boolean; certinia: boolean; rillet: boolean; dualEntry: boolean; campfire: boolean},
    {
        policy,
        key,
        integrationToDisconnect,
        shouldDisconnectIntegrationBeforeConnecting,
        canUseNetSuiteUSATax,
        expensifyIcons,
        cardFeeds,
        cardList,
        isIntuitEnterpriseSuiteOverride,
        isSandbox,
    }: GetAccountingIntegrationDataOptions = {},
): AccountingIntegration | undefined {
    const qboConfig = policy?.connections?.quickbooksOnline?.config;
    const qbdConfig = policy?.connections?.quickbooksDesktop?.config;
    // An explicit QBO or IES selection must take precedence over the existing connection identity.
    const shouldUseIntuitEnterpriseSuite = isIntuitEnterpriseSuiteOverride ?? isIntuitEnterpriseSuiteConnection(policy);
    const netsuiteConfig = policy?.connections?.netsuite?.options?.config;
    const netsuiteSelectedSubsidiary = (policy?.connections?.netsuite?.options?.data?.subsidiaryList ?? []).find((subsidiary) => subsidiary.internalID === netsuiteConfig?.subsidiaryID);
    const getBackToAfterWorkspaceUpgradeRouteForIntacct = () => {
        if (integrationToDisconnect) {
            return ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID, connectionName, integrationToDisconnect, shouldDisconnectIntegrationBeforeConnecting);
        }
        if (existingConnections.sageIntacct) {
            return ROUTES.POLICY_ACCOUNTING_SAGE_INTACCT_EXISTING_CONNECTIONS.getRoute(policyID);
        }
        return createDynamicRoute(DYNAMIC_ROUTES.SAGE_INTACCT_PREREQUISITES.path, ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID));
    };
    const getBackToAfterWorkspaceUpgradeRouteForQBD = () => {
        if (integrationToDisconnect) {
            return ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID, connectionName, integrationToDisconnect, shouldDisconnectIntegrationBeforeConnecting);
        }
        if (existingConnections.qbd) {
            return ROUTES.POLICY_ACCOUNTING_QUICKBOOKS_DESKTOP_EXISTING_CONNECTIONS.getRoute(policyID);
        }
        return getQuickbooksDesktopSetupEntryRoute(policyID);
    };
    const getBackToAfterWorkspaceUpgradeRouteForCertinia = () => {
        if (integrationToDisconnect) {
            return ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID, connectionName, integrationToDisconnect, shouldDisconnectIntegrationBeforeConnecting, undefined, undefined, isSandbox);
        }
        return getCertiniaSetupRoute(policyID, !!isSandbox, existingConnections.certinia);
    };
    const getBackToAfterWorkspaceUpgradeRouteForRillet = () => {
        if (integrationToDisconnect) {
            return ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID, connectionName, integrationToDisconnect, shouldDisconnectIntegrationBeforeConnecting);
        }
        if (existingConnections.rillet) {
            return ROUTES.POLICY_ACCOUNTING_RILLET_EXISTING_CONNECTIONS.getRoute(policyID);
        }
        return ROUTES.POLICY_ACCOUNTING_RILLET_SETUP.getRoute(policyID);
    };
    const getBackToAfterWorkspaceUpgradeRouteForDualEntry = () => {
        if (integrationToDisconnect) {
            return ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID, connectionName, integrationToDisconnect, shouldDisconnectIntegrationBeforeConnecting);
        }
        if (existingConnections.dualEntry) {
            return ROUTES.POLICY_ACCOUNTING_DUALENTRY_EXISTING_CONNECTIONS.getRoute(policyID);
        }
        return ROUTES.POLICY_ACCOUNTING_DUALENTRY_SETUP.getRoute(policyID);
    };
    const getBackToAfterWorkspaceUpgradeRouteForCampfire = () => {
        if (integrationToDisconnect) {
            return ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID, connectionName, integrationToDisconnect, shouldDisconnectIntegrationBeforeConnecting);
        }
        if (existingConnections.campfire) {
            return ROUTES.POLICY_ACCOUNTING_CAMPFIRE_EXISTING_CONNECTIONS.getRoute(policyID);
        }
        return ROUTES.POLICY_ACCOUNTING_CAMPFIRE_SETUP.getRoute(policyID);
    };
    const getBackToAfterWorkspaceUpgradeRouteForDigits = () => {
        if (integrationToDisconnect) {
            return ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID, connectionName, integrationToDisconnect, shouldDisconnectIntegrationBeforeConnecting);
        }
        // The sign-in only opens in a new tab from a press, so the admin presses Connect again, which also reruns the
        // currency check and offers the existing connections.
        return ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID);
    };

    switch (connectionName) {
        case CONST.POLICY.CONNECTIONS.NAME.QBO:
            return {
                title: translate(shouldUseIntuitEnterpriseSuite ? 'workspace.accounting.intuitEnterpriseSuite' : 'workspace.accounting.qbo'),
                icon: expensifyIcons?.[
                    accountingIntegrationIconNames[shouldUseIntuitEnterpriseSuite ? CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE : connectionName]
                ],
                setupConnectionFlow: (
                    <ConnectToQuickbooksOnlineFlow
                        policyID={policyID}
                        isIntuitEnterpriseSuite={shouldUseIntuitEnterpriseSuite}
                        isSandbox={isSandbox}
                        key={key}
                    />
                ),
                onImportPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_QUICKBOOKS_ONLINE_IMPORT.getRoute(policyID)),
                subscribedImportSettings: [
                    CONST.QUICKBOOKS_CONFIG.ENABLE_NEW_CATEGORIES,
                    CONST.QUICKBOOKS_CONFIG.SYNC_CLASSES,
                    CONST.QUICKBOOKS_CONFIG.SYNC_CUSTOMERS,
                    CONST.QUICKBOOKS_CONFIG.SYNC_LOCATIONS,
                    CONST.QUICKBOOKS_CONFIG.SYNC_TAX,
                    CONST.QUICKBOOKS_CONFIG.SYNC_ITEMS,
                ],
                onExportPagePress: () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.POLICY_ACCOUNTING_QUICKBOOKS_ONLINE_EXPORT.path)),
                subscribedExportSettings: [
                    CONST.QUICKBOOKS_CONFIG.EXPORT,
                    CONST.QUICKBOOKS_CONFIG.EXPORT_DATE,
                    CONST.QUICKBOOKS_CONFIG.REIMBURSABLE_EXPENSES_EXPORT_DESTINATION,
                    CONST.QUICKBOOKS_CONFIG.REIMBURSABLE_EXPENSES_ACCOUNT,
                    CONST.QUICKBOOKS_CONFIG.RECEIVABLE_ACCOUNT,
                    CONST.QUICKBOOKS_CONFIG.NON_REIMBURSABLE_EXPENSES_EXPORT_DESTINATION,
                    CONST.QUICKBOOKS_CONFIG.NON_REIMBURSABLE_EXPENSE_ACCOUNT,
                    CONST.QUICKBOOKS_CONFIG.TRAVEL_BILLING_VENDOR,
                    CONST.QUICKBOOKS_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT,
                    // Both non-reimbursable export destinations now expose an always-visible Default vendor row, so surface the matching vendor key here regardless of `autoCreateVendor` (which is an Advanced setting and is subscribed under subscribedAdvancedSettings below).
                    ...(qboConfig?.nonReimbursableExpensesExportDestination === CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.VENDOR_BILL
                        ? [CONST.QUICKBOOKS_CONFIG.NON_REIMBURSABLE_BILL_DEFAULT_VENDOR]
                        : []),
                    ...(qboConfig?.nonReimbursableExpensesExportDestination === CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD ||
                    qboConfig?.nonReimbursableExpensesExportDestination === CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD
                        ? [CONST.QUICKBOOKS_CONFIG.NON_REIMBURSABLE_CREDIT_CARD_DEFAULT_VENDOR]
                        : []),
                ],
                onCardReconciliationPagePress: () => Navigation.navigate(ROUTES.WORKSPACE_ACCOUNTING_CARD_RECONCILIATION.getRoute(policyID, CONST.POLICY.CONNECTIONS.ROUTE.QBO)),
                onAdvancedPagePress: () => Navigation.navigate(ROUTES.WORKSPACE_ACCOUNTING_QUICKBOOKS_ONLINE_ADVANCED.getRoute(policyID)),
                subscribedAdvancedSettings: [
                    CONST.QUICKBOOKS_CONFIG.COLLECTION_ACCOUNT_ID,
                    CONST.QUICKBOOKS_CONFIG.AUTO_SYNC,
                    CONST.QUICKBOOKS_CONFIG.SYNC_PEOPLE,
                    CONST.QUICKBOOKS_CONFIG.AUTO_CREATE_VENDOR,
                    CONST.QUICKBOOKS_CONFIG.FX_EXPENSE_ACCOUNT,
                    ...(qboConfig?.collectionAccountID ? [CONST.QUICKBOOKS_CONFIG.REIMBURSEMENT_ACCOUNT_ID, CONST.QUICKBOOKS_CONFIG.COLLECTION_ACCOUNT_ID] : []),
                ],
                pendingFields: {...qboConfig?.pendingFields, ...policy?.connections?.quickbooksOnline?.config?.pendingFields},
                errorFields: {...qboConfig?.errorFields, ...policy?.connections?.quickbooksOnline?.config?.errorFields},
                ...(shouldUseIntuitEnterpriseSuite
                    ? {
                          workspaceUpgradeNavigationDetails: {
                              integrationAlias: CONST.UPGRADE_FEATURE_INTRO_MAPPING.intuitEnterpriseSuite.alias,
                              backToAfterWorkspaceUpgradeRoute: ROUTES.WORKSPACE_CONNECTIONS.getRoute(
                                  policyID,
                                  connectionName,
                                  integrationToDisconnect,
                                  shouldDisconnectIntegrationBeforeConnecting,
                                  true,
                                  undefined,
                                  isSandbox,
                              ),
                          },
                      }
                    : {}),
            };
        case CONST.POLICY.CONNECTIONS.NAME.XERO:
            return {
                title: translate('workspace.accounting.xero'),
                icon: expensifyIcons?.[accountingIntegrationIconNames[connectionName]],
                setupConnectionFlow: (
                    <ConnectToXeroFlow
                        policyID={policyID}
                        key={key}
                    />
                ),
                onImportPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_XERO_IMPORT.getRoute(policyID)),
                subscribedImportSettings: [
                    CONST.XERO_CONFIG.ENABLE_NEW_CATEGORIES,
                    CONST.XERO_CONFIG.IMPORT_TRACKING_CATEGORIES,
                    CONST.XERO_CONFIG.IMPORT_CUSTOMERS,
                    CONST.XERO_CONFIG.IMPORT_TAX_RATES,
                    ...getTrackingCategories(policy).map((category) => `${CONST.XERO_CONFIG.TRACKING_CATEGORY_PREFIX}${category.id}`),
                ],
                onExportPagePress: () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.POLICY_ACCOUNTING_XERO_EXPORT.path)),
                subscribedExportSettings: [
                    CONST.XERO_CONFIG.EXPORTER,
                    CONST.XERO_CONFIG.BILL_DATE,
                    CONST.XERO_CONFIG.BILL_STATUS,
                    CONST.XERO_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT,
                    CONST.XERO_CONFIG.NON_REIMBURSABLE_ACCOUNT,
                    CONST.XERO_CONFIG.DEFAULT_VENDOR,
                ],
                onCardReconciliationPagePress: () => Navigation.navigate(ROUTES.WORKSPACE_ACCOUNTING_CARD_RECONCILIATION.getRoute(policyID, CONST.POLICY.CONNECTIONS.ROUTE.XERO)),
                onAdvancedPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_XERO_ADVANCED.getRoute(policyID)),
                subscribedAdvancedSettings: [
                    CONST.XERO_CONFIG.ENABLED,
                    CONST.XERO_CONFIG.SYNC_REIMBURSED_REPORTS,
                    CONST.XERO_CONFIG.REIMBURSEMENT_ACCOUNT_ID,
                    CONST.XERO_CONFIG.INVOICE_COLLECTIONS_ACCOUNT_ID,
                    CONST.XERO_CONFIG.FX_EXPENSE_ACCOUNT,
                ],
                pendingFields: policy?.connections?.xero?.config?.pendingFields,
                errorFields: policy?.connections?.xero?.config?.errorFields,
            };
        case CONST.POLICY.CONNECTIONS.NAME.NETSUITE:
            return {
                title: translate('workspace.accounting.netsuite'),
                icon: expensifyIcons?.[accountingIntegrationIconNames[connectionName]],
                setupConnectionFlow: (
                    <ConnectToNetSuiteFlow
                        policyID={policyID}
                        key={key}
                    />
                ),
                onImportPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_NETSUITE_IMPORT.getRoute(policyID)),
                subscribedImportSettings: [
                    ...CONST.NETSUITE_CONFIG.IMPORT_FIELDS,
                    CONST.NETSUITE_CONFIG.SYNC_OPTIONS.CUSTOMER_MAPPINGS.CUSTOMERS,
                    CONST.NETSUITE_CONFIG.SYNC_OPTIONS.CUSTOMER_MAPPINGS.JOBS,
                    CONST.NETSUITE_CONFIG.SYNC_OPTIONS.CROSS_SUBSIDIARY_CUSTOMERS,
                    ...(canUseTaxNetSuite(canUseNetSuiteUSATax, netsuiteSelectedSubsidiary?.country) ? [CONST.NETSUITE_CONFIG.SYNC_OPTIONS.SYNC_TAX] : []),
                    ...getImportCustomFieldsSettings(CONST.NETSUITE_CONFIG.IMPORT_CUSTOM_FIELDS.CUSTOM_SEGMENTS, netsuiteConfig),
                    ...getImportCustomFieldsSettings(CONST.NETSUITE_CONFIG.IMPORT_CUSTOM_FIELDS.CUSTOM_LISTS, netsuiteConfig),
                ],
                onExportPagePress: () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.POLICY_ACCOUNTING_NETSUITE_EXPORT.path)),
                subscribedExportSettings: [
                    CONST.NETSUITE_CONFIG.EXPORTER,
                    CONST.NETSUITE_CONFIG.EXPORT_DATE,
                    CONST.NETSUITE_CONFIG.REIMBURSABLE_EXPENSES_EXPORT_DESTINATION,
                    ...(!shouldHideReimbursableDefaultVendor(true, netsuiteConfig) ? [CONST.NETSUITE_CONFIG.DEFAULT_VENDOR] : []),
                    ...(!shouldHideNonReimbursableJournalPostingAccount(true, netsuiteConfig) ? [CONST.NETSUITE_CONFIG.PAYABLE_ACCT] : []),
                    ...(!shouldHideReimbursableJournalPostingAccount(true, netsuiteConfig) ? [CONST.NETSUITE_CONFIG.REIMBURSABLE_PAYABLE_ACCOUNT] : []),
                    ...(!shouldHideJournalPostingPreference(true, netsuiteConfig) ? [CONST.NETSUITE_CONFIG.JOURNAL_POSTING_PREFERENCE] : []),
                    CONST.NETSUITE_CONFIG.NON_REIMBURSABLE_EXPENSES_EXPORT_DESTINATION,
                    ...(!shouldHideReimbursableDefaultVendor(false, netsuiteConfig) ? [CONST.NETSUITE_CONFIG.DEFAULT_VENDOR] : []),
                    ...(!shouldHideNonReimbursableCreditCardAccount(false, netsuiteConfig) ? [CONST.NETSUITE_CONFIG.CREDIT_CARD_ACCOUNT] : []),
                    ...(!shouldHideNonReimbursableJournalPostingAccount(false, netsuiteConfig) ? [CONST.NETSUITE_CONFIG.PAYABLE_ACCT] : []),
                    ...(!shouldHideReimbursableJournalPostingAccount(false, netsuiteConfig) ? [CONST.NETSUITE_CONFIG.REIMBURSABLE_PAYABLE_ACCOUNT] : []),
                    ...(!shouldHideJournalPostingPreference(false, netsuiteConfig) ? [CONST.NETSUITE_CONFIG.JOURNAL_POSTING_PREFERENCE] : []),
                    CONST.NETSUITE_CONFIG.RECEIVABLE_ACCOUNT,
                    CONST.NETSUITE_CONFIG.INVOICE_ITEM_PREFERENCE,
                    ...(shouldShowInvoiceItemMenuItem(netsuiteConfig) ? [CONST.NETSUITE_CONFIG.INVOICE_ITEM] : []),
                    ...(!shouldHideProvincialTaxPostingAccountSelect(netsuiteSelectedSubsidiary, netsuiteConfig) ? [CONST.NETSUITE_CONFIG.PROVINCIAL_TAX_POSTING_ACCOUNT] : []),
                    ...(!shouldHideTaxPostingAccountSelect(canUseNetSuiteUSATax, netsuiteSelectedSubsidiary, netsuiteConfig) ? [CONST.NETSUITE_CONFIG.TAX_POSTING_ACCOUNT] : []),
                    ...(!shouldHideExportForeignCurrencyAmount(netsuiteConfig) ? [CONST.NETSUITE_CONFIG.ALLOW_FOREIGN_CURRENCY] : []),
                    CONST.NETSUITE_CONFIG.EXPORT_TO_NEXT_OPEN_PERIOD,
                    CONST.NETSUITE_CONFIG.SPLIT_EXPORTS_BY_POSTING_PERIOD,
                ],
                onCardReconciliationPagePress: () => Navigation.navigate(ROUTES.WORKSPACE_ACCOUNTING_CARD_RECONCILIATION.getRoute(policyID, CONST.POLICY.CONNECTIONS.ROUTE.NETSUITE)),
                onAdvancedPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_NETSUITE_ADVANCED.getRoute(policyID)),
                subscribedAdvancedSettings: [
                    CONST.NETSUITE_CONFIG.AUTO_SYNC,
                    CONST.NETSUITE_CONFIG.ACCOUNTING_METHOD,
                    ...(!shouldHideReimbursedReportsSection(netsuiteConfig)
                        ? [CONST.NETSUITE_CONFIG.SYNC_OPTIONS.SYNC_REIMBURSED_REPORTS, CONST.NETSUITE_CONFIG.REIMBURSEMENT_ACCOUNT_ID, CONST.NETSUITE_CONFIG.COLLECTION_ACCOUNT]
                        : []),
                    CONST.NETSUITE_CONFIG.SYNC_OPTIONS.SYNC_PEOPLE,
                    CONST.NETSUITE_CONFIG.AUTO_CREATE_ENTITIES,
                    CONST.NETSUITE_CONFIG.CAN_CREATE_VENDORS,
                    CONST.NETSUITE_CONFIG.SYNC_OPTIONS.ENABLE_NEW_CATEGORIES,
                    ...(!shouldHideReportsExportTo(netsuiteConfig) ? [CONST.NETSUITE_CONFIG.SYNC_OPTIONS.EXPORT_REPORTS_TO] : []),
                    ...(!shouldHideExportVendorBillsTo(netsuiteConfig) ? [CONST.NETSUITE_CONFIG.SYNC_OPTIONS.EXPORT_VENDOR_BILLS_TO] : []),
                    ...(!shouldHideExportJournalsTo(netsuiteConfig) ? [CONST.NETSUITE_CONFIG.SYNC_OPTIONS.EXPORT_JOURNALS_TO] : []),
                    CONST.NETSUITE_CONFIG.APPROVAL_ACCOUNT,
                    CONST.NETSUITE_CONFIG.FX_EXPENSE_ACCOUNT,
                    CONST.NETSUITE_CONFIG.CUSTOM_FORM_ID_ENABLED,
                    ...(!shouldHideCustomFormIDOptions(netsuiteConfig)
                        ? [CONST.NETSUITE_CONFIG.CUSTOM_FORM_ID_TYPE.REIMBURSABLE, CONST.NETSUITE_CONFIG.CUSTOM_FORM_ID_TYPE.NON_REIMBURSABLE]
                        : []),
                ],
                workspaceUpgradeNavigationDetails: {
                    integrationAlias: CONST.UPGRADE_FEATURE_INTRO_MAPPING.netsuite.alias,
                    backToAfterWorkspaceUpgradeRoute: integrationToDisconnect
                        ? ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID, connectionName, integrationToDisconnect, shouldDisconnectIntegrationBeforeConnecting)
                        : ROUTES.POLICY_ACCOUNTING_NETSUITE_TOKEN_INPUT.getRoute(policyID, getInitialSubPageForNetsuiteTokenInput(policy)),
                },
                pendingFields: {...netsuiteConfig?.pendingFields, ...policy?.connections?.netsuite?.config?.pendingFields, ...policy?.connections?.netsuite?.options?.config?.pendingFields},
                errorFields: {...netsuiteConfig?.errorFields, ...policy?.connections?.netsuite?.config?.errorFields, ...policy?.connections?.netsuite?.options?.config?.errorFields},
            };
        case CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT:
            return {
                title: translate('workspace.accounting.intacct'),
                icon: expensifyIcons?.[accountingIntegrationIconNames[connectionName]],
                setupConnectionFlow: (
                    <ConnectToSageIntacctFlow
                        policyID={policyID}
                        key={key}
                    />
                ),
                onImportPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_SAGE_INTACCT_IMPORT.getRoute(policyID)),
                subscribedImportSettings: [
                    CONST.SAGE_INTACCT_CONFIG.SYNC_ITEMS,
                    ...Object.values(CONST.SAGE_INTACCT_CONFIG.MAPPINGS),
                    CONST.SAGE_INTACCT_CONFIG.TAX,
                    ...(policy?.connections?.intacct?.config?.mappings?.dimensions ?? []).map((dimension) => `${CONST.SAGE_INTACCT_CONFIG.DIMENSION_PREFIX}${dimension.dimension}`),
                ],
                onExportPagePress: () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.POLICY_ACCOUNTING_SAGE_INTACCT_EXPORT.path)),
                subscribedExportSettings: [
                    CONST.SAGE_INTACCT_CONFIG.EXPORTER,
                    CONST.SAGE_INTACCT_CONFIG.EXPORT_DATE,
                    CONST.SAGE_INTACCT_CONFIG.REIMBURSABLE,
                    CONST.SAGE_INTACCT_CONFIG.REIMBURSABLE_VENDOR,
                    CONST.SAGE_INTACCT_CONFIG.NON_REIMBURSABLE,
                    CONST.SAGE_INTACCT_CONFIG.NON_REIMBURSABLE_ACCOUNT,
                    policy?.connections?.intacct?.config?.export?.nonReimbursable === CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL
                        ? CONST.SAGE_INTACCT_CONFIG.NON_REIMBURSABLE_VENDOR
                        : CONST.SAGE_INTACCT_CONFIG.NON_REIMBURSABLE_CREDIT_CARD_VENDOR,
                ],
                onCardReconciliationPagePress: () => Navigation.navigate(ROUTES.WORKSPACE_ACCOUNTING_CARD_RECONCILIATION.getRoute(policyID, CONST.POLICY.CONNECTIONS.ROUTE.SAGE_INTACCT)),
                onAdvancedPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_SAGE_INTACCT_ADVANCED.getRoute(policyID)),
                subscribedAdvancedSettings: [
                    CONST.SAGE_INTACCT_CONFIG.AUTO_SYNC_ENABLED,
                    CONST.SAGE_INTACCT_CONFIG.IMPORT_EMPLOYEES,
                    CONST.SAGE_INTACCT_CONFIG.APPROVAL_MODE,
                    CONST.SAGE_INTACCT_CONFIG.SYNC_REIMBURSED_REPORTS,
                    CONST.SAGE_INTACCT_CONFIG.REIMBURSEMENT_ACCOUNT_ID,
                    CONST.SAGE_INTACCT_CONFIG.FX_EXPENSE_ACCOUNT,
                ],
                workspaceUpgradeNavigationDetails: {
                    integrationAlias: CONST.UPGRADE_FEATURE_INTRO_MAPPING.intacct.alias,
                    backToAfterWorkspaceUpgradeRoute: getBackToAfterWorkspaceUpgradeRouteForIntacct(),
                },
                pendingFields: policy?.connections?.intacct?.config?.pendingFields,
                errorFields: policy?.connections?.intacct?.config?.errorFields,
            };
        case CONST.POLICY.CONNECTIONS.NAME.QBD:
            return {
                title: translate('workspace.accounting.qbd'),
                icon: expensifyIcons?.[accountingIntegrationIconNames[connectionName]],
                setupConnectionFlow: (
                    <ConnectToQuickbooksDesktopFlow
                        policyID={policyID}
                        key={key}
                    />
                ),
                onImportPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_QUICKBOOKS_DESKTOP_IMPORT.getRoute(policyID)),
                onExportPagePress: () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.POLICY_ACCOUNTING_QUICKBOOKS_DESKTOP_EXPORT.path)),
                onAdvancedPagePress: () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_ACCOUNTING_QUICKBOOKS_DESKTOP_ADVANCED.path)),
                subscribedImportSettings: [
                    CONST.QUICKBOOKS_DESKTOP_CONFIG.ENABLE_NEW_CATEGORIES,
                    CONST.QUICKBOOKS_DESKTOP_CONFIG.MAPPINGS.CLASSES,
                    CONST.QUICKBOOKS_DESKTOP_CONFIG.MAPPINGS.CUSTOMERS,
                    CONST.QUICKBOOKS_DESKTOP_CONFIG.IMPORT_ITEMS,
                ],
                subscribedExportSettings: [
                    CONST.QUICKBOOKS_DESKTOP_CONFIG.EXPORT_DATE,
                    CONST.QUICKBOOKS_DESKTOP_CONFIG.EXPORTER,
                    CONST.QUICKBOOKS_DESKTOP_CONFIG.REIMBURSABLE,
                    CONST.QUICKBOOKS_DESKTOP_CONFIG.REIMBURSABLE_ACCOUNT,
                    CONST.QUICKBOOKS_DESKTOP_CONFIG.MARK_CHECKS_TO_BE_PRINTED,
                    CONST.QUICKBOOKS_DESKTOP_CONFIG.NON_REIMBURSABLE,
                    CONST.QUICKBOOKS_DESKTOP_CONFIG.NON_REIMBURSABLE_ACCOUNT,
                    // Matching the Export page, which only counts these while company cards export as a vendor bill,
                    // or a failed save leaves a dot on a row the app can no longer reach
                    ...(qbdConfig?.export?.nonReimbursable === CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.VENDOR_BILL
                        ? [
                              CONST.QUICKBOOKS_DESKTOP_CONFIG.SHOULD_AUTO_CREATE_VENDOR,
                              ...(qbdConfig?.shouldAutoCreateVendor ? [CONST.QUICKBOOKS_DESKTOP_CONFIG.NON_REIMBURSABLE_BILL_DEFAULT_VENDOR] : []),
                          ]
                        : []),
                ],
                subscribedAdvancedSettings: [
                    CONST.QUICKBOOKS_DESKTOP_CONFIG.SHOULD_AUTO_CREATE_VENDOR,
                    CONST.QUICKBOOKS_DESKTOP_CONFIG.AUTO_SYNC,
                    // Only where the Advanced page shows the row, or a failed save would leave a dot nothing can clear
                    ...(isQBDExportingOnPayment(qbdConfig) ? [CONST.QUICKBOOKS_DESKTOP_CONFIG.FX_EXPENSE_ACCOUNT] : []),
                ],
                workspaceUpgradeNavigationDetails: {
                    integrationAlias: CONST.UPGRADE_FEATURE_INTRO_MAPPING.quickbooksDesktop.alias,
                    backToAfterWorkspaceUpgradeRoute: getBackToAfterWorkspaceUpgradeRouteForQBD(),
                },
                pendingFields: qbdConfig?.pendingFields,
                errorFields: qbdConfig?.errorFields,
            };
        case CONST.POLICY.CONNECTIONS.NAME.CERTINIA: {
            const certiniaConnection = policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.CERTINIA];
            const certiniaConfig = policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.CERTINIA]?.config;
            const certiniaSubscribedExportSettings = certiniaConfig?.hasPSA
                ? [CONST.CERTINIA_CONFIG.EXPORTER, CONST.CERTINIA_CONFIG.EXPORT_STATUS, CONST.CERTINIA_CONFIG.REIMBURSABLE, CONST.CERTINIA_CONFIG.NON_REIMBURSABLE]
                : [
                      CONST.CERTINIA_CONFIG.EXPORTER,
                      CONST.CERTINIA_CONFIG.EXPORT_STATUS,
                      CONST.CERTINIA_CONFIG.EXPORT_DATE,
                      CONST.CERTINIA_CONFIG.VENDOR_ACCOUNT,
                      CONST.CERTINIA_CONFIG.REIMBURSABLE,
                      CONST.CERTINIA_CONFIG.NON_REIMBURSABLE,
                  ];
            const certiniaSubscribedImportSettings = certiniaConfig?.hasPSA
                ? [CONST.CERTINIA_CONFIG.PARENT_TAG_MAPPING, CONST.CERTINIA_CONFIG.SYNC_MILESTONES]
                : [
                      CONST.CERTINIA_CONFIG.CODING_DIMENSION1,
                      CONST.CERTINIA_CONFIG.CODING_DIMENSION2,
                      CONST.CERTINIA_CONFIG.CODING_DIMENSION3,
                      CONST.CERTINIA_CONFIG.CODING_DIMENSION4,
                      CONST.CERTINIA_CONFIG.SYNC_TAX,
                  ];
            const certiniaSubscribedAdvancedSettings = [
                ...(certiniaConfig?.hasPSA
                    ? [CONST.CERTINIA_CONFIG.AUTO_SYNC_ENABLED, CONST.CERTINIA_CONFIG.TAX_NON_BILLABLE, CONST.CERTINIA_CONFIG.EXPORT_FOREIGN_CURRENCY]
                    : [CONST.CERTINIA_CONFIG.AUTO_SYNC_ENABLED, CONST.CERTINIA_CONFIG.SYNC_REIMBURSED_REPORTS]),
                ...(isCertiniaFFAConnection(certiniaConfig) ? [CONST.CERTINIA_CONFIG.FX_EXPENSE_ACCOUNT] : []),
            ];
            let certiniaTitle = translate('workspace.certinia.title');
            if (certiniaConnection && certiniaConfig?.hasPSA) {
                certiniaTitle = translate('workspace.certinia.titlePSA');
            } else if (certiniaConnection) {
                certiniaTitle = translate('workspace.certinia.titleFFA');
            }
            return {
                title: certiniaTitle,
                icon: expensifyIcons?.[accountingIntegrationIconNames[connectionName]],
                setupConnectionFlow: (
                    <ConnectToCertiniaFlow
                        policyID={policyID}
                        isSandbox={isSandbox}
                        key={key}
                    />
                ),
                onImportPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_CERTINIA_IMPORT.getRoute(policyID)),
                subscribedImportSettings: certiniaSubscribedImportSettings,
                onExportPagePress: () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.POLICY_ACCOUNTING_CERTINIA_EXPORT.path)),
                subscribedExportSettings: certiniaSubscribedExportSettings,
                onAdvancedPagePress: () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.POLICY_ACCOUNTING_CERTINIA_ADVANCED.path)),
                subscribedAdvancedSettings: certiniaSubscribedAdvancedSettings,
                onCardReconciliationPagePress: () => Navigation.navigate(ROUTES.WORKSPACE_ACCOUNTING_CARD_RECONCILIATION.getRoute(policyID, CONST.POLICY.CONNECTIONS.ROUTE.CERTINIA)),
                pendingFields: certiniaConfig?.pendingFields,
                errorFields: certiniaConfig?.errorFields,
                workspaceUpgradeNavigationDetails: {
                    integrationAlias: CONST.UPGRADE_FEATURE_INTRO_MAPPING[CONST.POLICY.CONNECTIONS.NAME.CERTINIA].alias,
                    backToAfterWorkspaceUpgradeRoute: getBackToAfterWorkspaceUpgradeRouteForCertinia(),
                },
            } as AccountingIntegration;
        }
        case CONST.POLICY.CONNECTIONS.NAME.RILLET: {
            return {
                title: translate('workspace.accounting.rillet'),
                icon: expensifyIcons?.[accountingIntegrationIconNames[connectionName]],
                setupConnectionFlow: (
                    <ConnectToRilletFlow
                        policyID={policyID}
                        key={key}
                    />
                ),
                onImportPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_RILLET_IMPORT.getRoute(policyID)),
                subscribedImportSettings: [
                    CONST.RILLET_CONFIG.ENABLE_NEW_CATEGORIES,
                    CONST.RILLET_CONFIG.SYNC_TAX_RATES,
                    ...(policy?.connections?.rillet?.data?.fields?.map((field) => `${CONST.RILLET_CONFIG.FIELD_MAPPING_PREFIX}${field.id}`) ?? []),
                ],
                onExportPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_RILLET_EXPORT.getRoute(policyID)),
                subscribedExportSettings: [
                    CONST.RILLET_CONFIG.EXPORTER,
                    CONST.RILLET_CONFIG.EXPORT_DATE,
                    CONST.RILLET_CONFIG.REIMBURSABLE,
                    CONST.RILLET_CONFIG.NON_REIMBURSABLE,
                    ...(policy?.connections?.rillet?.config.export?.reimbursable === CONST.RILLET_EXPORT_REIMBURSABLE.REIMBURSEMENT ? [CONST.RILLET_CONFIG.REIMBURSEMENT_ACCOUNT_CODE] : []),
                    CONST.RILLET_CONFIG.DEFAULT_VENDORID,
                    CONST.RILLET_CONFIG.CREDIT_CARD_ACCOUNTCODE,
                    CONST.RILLET_CONFIG.EXPORT_TO_MULTIPLE_ACCOUNTS,
                    ...Object.values(cardFeeds ?? {}).map((program) => `${CONST.RILLET_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${program.feed}`),
                ],
                externalSubscribedExportSettingsPendingAction: getCardsCustomExportPendingAction(
                    cardFeeds ?? {},
                    cardList ?? {},
                    CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_RILLET_EXPORT_ACCOUNT,
                ),
                externalSubscribedExportSettingsHasErrorFields: areCardsCustomExportInErrorFields(
                    cardFeeds ?? {},
                    cardList ?? {},
                    CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_RILLET_EXPORT_ACCOUNT,
                ),
                onAdvancedPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_RILLET_ADVANCED.getRoute(policyID)),
                subscribedAdvancedSettings: [
                    CONST.RILLET_CONFIG.ACCOUNTING_METHOD,
                    CONST.RILLET_CONFIG.AUTO_CREATE_VENDOR,
                    CONST.RILLET_CONFIG.AUTO_SYNC,
                    CONST.RILLET_CONFIG.SYNC_REIMBURSED_REPORTS,
                    CONST.RILLET_CONFIG.BILL_PAYMENT_ACCOUNT_CODE,
                    CONST.RILLET_CONFIG.FX_EXPENSE_ACCOUNT_CODE,
                    CONST.RILLET_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS,
                    CONST.RILLET_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID,
                    getRilletSettlementStreamFeedbackKey(getRilletSettlementStreamKey(CONST.CURRENCY.GBP), CONST.RILLET_SETTLEMENT_STREAM_SETTING.ENABLED),
                    getRilletSettlementStreamFeedbackKey(getRilletSettlementStreamKey(CONST.CURRENCY.GBP), CONST.RILLET_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID),
                    getRilletSettlementStreamFeedbackKey(getRilletSettlementStreamKey(CONST.CURRENCY.EUR), CONST.RILLET_SETTLEMENT_STREAM_SETTING.ENABLED),
                    getRilletSettlementStreamFeedbackKey(getRilletSettlementStreamKey(CONST.CURRENCY.EUR), CONST.RILLET_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID),
                    CONST.RILLET_CONFIG.SYNC_TRAVEL_BILLING_SETTLEMENTS,
                    CONST.RILLET_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID,
                ],
                workspaceUpgradeNavigationDetails: {
                    integrationAlias: CONST.UPGRADE_FEATURE_INTRO_MAPPING.rillet.alias,
                    backToAfterWorkspaceUpgradeRoute: getBackToAfterWorkspaceUpgradeRouteForRillet(),
                },
                pendingFields: policy?.connections?.rillet?.config?.pendingFields,
                errorFields: policy?.connections?.rillet?.config?.errorFields,
            };
        }
        case CONST.POLICY.CONNECTIONS.NAME.DUALENTRY: {
            return {
                title: translate('workspace.accounting.dualEntry'),
                icon: expensifyIcons?.[accountingIntegrationIconNames[connectionName]],
                setupConnectionFlow: (
                    <ConnectToDualEntryFlow
                        policyID={policyID}
                        key={key}
                    />
                ),
                onImportPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_DUALENTRY_IMPORT.getRoute(policyID)),
                subscribedImportSettings: [
                    CONST.DUALENTRY_CONFIG.ENABLE_NEW_CATEGORIES,
                    CONST.DUALENTRY_CONFIG.SYNC_TAX_RATES,
                    ...(policy?.connections?.dualEntry?.data?.classifications?.map((classification) => `${CONST.DUALENTRY_CONFIG.FIELD_MAPPING_PREFIX}${classification.id}`) ?? []),
                ],
                onExportPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_DUALENTRY_EXPORT.getRoute(policyID)),
                subscribedExportSettings: [
                    CONST.DUALENTRY_CONFIG.EXPORTER,
                    CONST.DUALENTRY_CONFIG.EXPORT_DATE,
                    CONST.DUALENTRY_CONFIG.REIMBURSABLE,
                    CONST.DUALENTRY_CONFIG.NON_REIMBURSABLE,
                    CONST.DUALENTRY_CONFIG.DEFAULT_VENDORID,
                    CONST.DUALENTRY_CONFIG.CREDIT_CARD_ACCOUNT_ID,
                    CONST.DUALENTRY_CONFIG.EXPORT_TO_MULTIPLE_ACCOUNTS,
                    ...Object.values(cardFeeds ?? {}).map((program) => `${CONST.DUALENTRY_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${program.feed}`),
                ],
                externalSubscribedExportSettingsPendingAction: getCardsCustomExportPendingAction(
                    cardFeeds ?? {},
                    cardList ?? {},
                    CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DUALENTRY_EXPORT_ACCOUNT,
                ),
                externalSubscribedExportSettingsHasErrorFields: areCardsCustomExportInErrorFields(
                    cardFeeds ?? {},
                    cardList ?? {},
                    CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DUALENTRY_EXPORT_ACCOUNT,
                ),
                onAdvancedPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_DUALENTRY_ADVANCED.getRoute(policyID)),
                subscribedAdvancedSettings: [
                    CONST.DUALENTRY_CONFIG.ACCOUNTING_METHOD,
                    CONST.DUALENTRY_CONFIG.AUTO_CREATE_VENDOR,
                    CONST.DUALENTRY_CONFIG.AUTO_SYNC,
                    CONST.DUALENTRY_CONFIG.SYNC_REIMBURSED_REPORTS,
                    CONST.DUALENTRY_CONFIG.BILL_PAYMENT_ACCOUNT_ID,
                    CONST.DUALENTRY_CONFIG.FX_EXPENSE_ACCOUNT_ID,
                    CONST.DUALENTRY_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS,
                    CONST.DUALENTRY_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID,
                    CONST.DUALENTRY_CONFIG.SYNC_TRAVEL_BILLING_SETTLEMENTS,
                    CONST.DUALENTRY_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID,
                    CONST.DUALENTRY_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT_ID,
                ],
                workspaceUpgradeNavigationDetails: {
                    integrationAlias: CONST.UPGRADE_FEATURE_INTRO_MAPPING.dualEntry.alias,
                    backToAfterWorkspaceUpgradeRoute: getBackToAfterWorkspaceUpgradeRouteForDualEntry(),
                },
                pendingFields: policy?.connections?.dualEntry?.config?.pendingFields,
                errorFields: policy?.connections?.dualEntry?.config?.errorFields,
            };
        }
        case CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE: {
            return {
                title: translate('workspace.accounting.campfire'),
                icon: expensifyIcons?.[accountingIntegrationIconNames[connectionName]],
                setupConnectionFlow: (
                    <ConnectToCampfireFlow
                        policyID={policyID}
                        key={key}
                    />
                ),
                onImportPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_CAMPFIRE_IMPORT.getRoute(policyID)),
                subscribedImportSettings: [
                    CONST.CAMPFIRE_CONFIG.ENABLE_NEW_CATEGORIES,
                    CONST.CAMPFIRE_CONFIG.SYNC_TAX_RATES,
                    ...(policy?.connections?.campfire?.data?.fields?.map((field) => `${CONST.CAMPFIRE_CONFIG.FIELD_MAPPING_PREFIX}${field.id}`) ?? []),
                ],
                onExportPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_CAMPFIRE_EXPORT.getRoute(policyID)),
                subscribedExportSettings: [
                    CONST.CAMPFIRE_CONFIG.EXPORTER,
                    CONST.CAMPFIRE_CONFIG.EXPORT_DATE,
                    CONST.CAMPFIRE_CONFIG.REIMBURSABLE,
                    CONST.CAMPFIRE_CONFIG.NON_REIMBURSABLE,
                    CONST.CAMPFIRE_CONFIG.DEFAULT_VENDORID,
                    CONST.CAMPFIRE_CONFIG.CREDIT_CARD_ACCOUNT_ID,
                    CONST.CAMPFIRE_CONFIG.EXPORT_TO_MULTIPLE_ACCOUNTS,
                    ...Object.values(cardFeeds ?? {}).map((program) => `${CONST.CAMPFIRE_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${program.feed}`),
                ],
                externalSubscribedExportSettingsPendingAction: getCardsCustomExportPendingAction(
                    cardFeeds ?? {},
                    cardList ?? {},
                    CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_CAMPFIRE_EXPORT_ACCOUNT,
                ),
                externalSubscribedExportSettingsHasErrorFields: areCardsCustomExportInErrorFields(
                    cardFeeds ?? {},
                    cardList ?? {},
                    CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_CAMPFIRE_EXPORT_ACCOUNT,
                ),
                onAdvancedPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_CAMPFIRE_ADVANCED.getRoute(policyID)),
                subscribedAdvancedSettings: [
                    CONST.CAMPFIRE_CONFIG.ACCOUNTING_METHOD,
                    CONST.CAMPFIRE_CONFIG.AUTO_CREATE_VENDOR,
                    CONST.CAMPFIRE_CONFIG.AUTO_SYNC,
                    CONST.CAMPFIRE_CONFIG.SYNC_REIMBURSED_REPORTS,
                    CONST.CAMPFIRE_CONFIG.BILL_PAYMENT_ACCOUNT_ID,
                    CONST.CAMPFIRE_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS,
                    CONST.CAMPFIRE_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID,
                    getSettlementStreamFeedbackKey(getSettlementStreamKey(CONST.CURRENCY.GBP), CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.ENABLED),
                    getSettlementStreamFeedbackKey(getSettlementStreamKey(CONST.CURRENCY.GBP), CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID),
                    getSettlementStreamFeedbackKey(getSettlementStreamKey(CONST.CURRENCY.GBP), CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.CARD_ACCOUNT_ID),
                    getSettlementStreamFeedbackKey(getSettlementStreamKey(CONST.CURRENCY.EUR), CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.ENABLED),
                    getSettlementStreamFeedbackKey(getSettlementStreamKey(CONST.CURRENCY.EUR), CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID),
                    getSettlementStreamFeedbackKey(getSettlementStreamKey(CONST.CURRENCY.EUR), CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.CARD_ACCOUNT_ID),
                    CONST.CAMPFIRE_CONFIG.SYNC_TRAVEL_BILLING_SETTLEMENTS,
                    CONST.CAMPFIRE_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID,
                    CONST.CAMPFIRE_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT_ID,
                ],
                workspaceUpgradeNavigationDetails: {
                    integrationAlias: CONST.UPGRADE_FEATURE_INTRO_MAPPING.campfire.alias,
                    backToAfterWorkspaceUpgradeRoute: getBackToAfterWorkspaceUpgradeRouteForCampfire(),
                },
                pendingFields: policy?.connections?.campfire?.config?.pendingFields,
                errorFields: policy?.connections?.campfire?.config?.errorFields,
            };
        }
        case CONST.POLICY.CONNECTIONS.NAME.DIGITS:
            return {
                title: translate('workspace.accounting.digits'),
                icon: expensifyIcons?.[accountingIntegrationIconNames[connectionName]],
                setupConnectionFlow: (
                    <ConnectToDigitsFlow
                        policyID={policyID}
                        key={key}
                    />
                ),
                onImportPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_DIGITS_IMPORT.getRoute(policyID)),
                subscribedImportSettings: [CONST.DIGITS_CONFIG.ENABLE_NEW_CATEGORIES, `${CONST.DIGITS_CONFIG.FIELD_MAPPING_PREFIX}${CONST.DIGITS_FIELD.DEPARTMENTS}`],
                onExportPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_DIGITS_EXPORT.getRoute(policyID)),
                subscribedExportSettings: [
                    CONST.DIGITS_CONFIG.EXPORTER,
                    CONST.DIGITS_CONFIG.EXPORT_DATE,
                    CONST.DIGITS_CONFIG.REIMBURSABLE,
                    CONST.DIGITS_CONFIG.NON_REIMBURSABLE,
                    CONST.DIGITS_CONFIG.DEFAULT_VENDORID,
                    CONST.DIGITS_CONFIG.CREDIT_CARD_ACCOUNT_ID,
                    CONST.DIGITS_CONFIG.EXPORT_TO_MULTIPLE_ACCOUNTS,
                    ...Object.values(cardFeeds ?? {}).map((program) => `${CONST.DIGITS_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${program.feed}`),
                ],
                externalSubscribedExportSettingsPendingAction: getCardsCustomExportPendingAction(
                    cardFeeds ?? {},
                    cardList ?? {},
                    CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DIGITS_EXPORT_ACCOUNT,
                ),
                externalSubscribedExportSettingsHasErrorFields: areCardsCustomExportInErrorFields(
                    cardFeeds ?? {},
                    cardList ?? {},
                    CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DIGITS_EXPORT_ACCOUNT,
                ),
                onAdvancedPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_DIGITS_ADVANCED.getRoute(policyID)),
                subscribedAdvancedSettings: [
                    CONST.DIGITS_CONFIG.ACCOUNTING_METHOD,
                    CONST.DIGITS_CONFIG.AUTO_SYNC,
                    CONST.DIGITS_CONFIG.SYNC_REIMBURSED_REPORTS,
                    CONST.DIGITS_CONFIG.BILL_PAYMENT_ACCOUNT_ID,
                    CONST.DIGITS_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS,
                    CONST.DIGITS_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID,
                    CONST.DIGITS_CONFIG.SYNC_TRAVEL_BILLING_SETTLEMENTS,
                    CONST.DIGITS_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID,
                    CONST.DIGITS_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT_ID,
                ],
                workspaceUpgradeNavigationDetails: {
                    integrationAlias: CONST.UPGRADE_FEATURE_INTRO_MAPPING.digits.alias,
                    backToAfterWorkspaceUpgradeRoute: getBackToAfterWorkspaceUpgradeRouteForDigits(),
                },
                // Digits only connects to USD workspaces, and ConnectToDigitsFlow asks for the currency change before anything else
                hasUnmetConnectPrerequisite: !!policy && policy.outputCurrency !== CONST.CURRENCY.USD,
                pendingFields: policy?.connections?.digits?.config?.pendingFields,
                errorFields: policy?.connections?.digits?.config?.errorFields,
            };
        case CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS:
            return {
                title: translate('workspace.accounting.zohoBooks'),
                icon: expensifyIcons?.[accountingIntegrationIconNames[connectionName]],
                setupConnectionFlow: (
                    <ConnectToZohoBooksFlow
                        policyID={policyID}
                        key={key}
                    />
                ),
                onImportPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ZOHO_BOOKS_IMPORT.getRoute(policyID)),
                subscribedImportSettings: [
                    CONST.ZOHO_BOOKS_CONFIG.ENABLE_NEW_CATEGORIES,
                    CONST.ZOHO_BOOKS_CONFIG.SYNC_TAX_RATES,
                    ...(policy?.connections?.zohoBooks?.data?.reportingTags?.map((reportingTag) => `${CONST.ZOHO_BOOKS_CONFIG.FIELD_MAPPING_PREFIX}${reportingTag.id}`) ?? []),
                ],
                onExportPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ZOHO_BOOKS_EXPORT.getRoute(policyID)),
                subscribedExportSettings: [
                    CONST.ZOHO_BOOKS_CONFIG.EXPORTER,
                    CONST.ZOHO_BOOKS_CONFIG.EXPORT_DATE,
                    CONST.ZOHO_BOOKS_CONFIG.REIMBURSABLE,
                    CONST.ZOHO_BOOKS_CONFIG.NON_REIMBURSABLE,
                    CONST.ZOHO_BOOKS_CONFIG.DEFAULT_VENDORID,
                    CONST.ZOHO_BOOKS_CONFIG.CREDIT_CARD_ACCOUNT_ID,
                    CONST.ZOHO_BOOKS_CONFIG.EXPORT_TO_MULTIPLE_ACCOUNTS,
                    ...Object.values(cardFeeds ?? {}).map((program) => `${CONST.ZOHO_BOOKS_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${program.feed}`),
                ],
                externalSubscribedExportSettingsPendingAction: getCardsCustomExportPendingAction(
                    cardFeeds ?? {},
                    cardList ?? {},
                    CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_ZOHO_BOOKS_EXPORT_ACCOUNT,
                ),
                externalSubscribedExportSettingsHasErrorFields: areCardsCustomExportInErrorFields(
                    cardFeeds ?? {},
                    cardList ?? {},
                    CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_ZOHO_BOOKS_EXPORT_ACCOUNT,
                ),
                onAdvancedPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ZOHO_BOOKS_ADVANCED.getRoute(policyID)),
                subscribedAdvancedSettings: [
                    CONST.ZOHO_BOOKS_CONFIG.AUTO_SYNC,
                    CONST.ZOHO_BOOKS_CONFIG.ACCOUNTING_METHOD,
                    CONST.ZOHO_BOOKS_CONFIG.AUTO_CREATE_VENDOR,
                    CONST.ZOHO_BOOKS_CONFIG.SYNC_REIMBURSED_REPORTS,
                    CONST.ZOHO_BOOKS_CONFIG.BILL_PAYMENT_ACCOUNT_ID,
                    CONST.ZOHO_BOOKS_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS,
                    CONST.ZOHO_BOOKS_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID,
                    CONST.ZOHO_BOOKS_CONFIG.SYNC_TRAVEL_BILLING_SETTLEMENTS,
                    CONST.ZOHO_BOOKS_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID,
                    CONST.ZOHO_BOOKS_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT_ID,
                ],
                pendingFields: policy?.connections?.zohoBooks?.config?.pendingFields,
                errorFields: policy?.connections?.zohoBooks?.config?.errorFields,
            };
        case CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL: {
            return {
                title: translate('workspace.accounting.businessCentral'),
                icon: expensifyIcons?.[accountingIntegrationIconNames[connectionName]],
                setupConnectionFlow: (
                    <ConnectToBusinessCentralFlow
                        policyID={policyID}
                        key={key}
                    />
                ),
                onImportPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_BUSINESS_CENTRAL_IMPORT.getRoute(policyID)),
                subscribedImportSettings: [
                    CONST.BUSINESS_CENTRAL_CONFIG.ENABLE_NEW_CATEGORIES,
                    CONST.BUSINESS_CENTRAL_CONFIG.SYNC_ITEMS,
                    CONST.BUSINESS_CENTRAL_CONFIG.SYNC_TAX_RATES,
                    CONST.BUSINESS_CENTRAL_FIELD_MAPPING.CUSTOMERS,
                    CONST.BUSINESS_CENTRAL_FIELD_MAPPING.PROJECTS,
                    ...(policy?.connections?.businessCentral?.data?.dimensions?.map((dimension) => `${CONST.BUSINESS_CENTRAL_CONFIG.FIELD_MAPPING_PREFIX}${dimension.id}`) ?? []),
                ],
                onExportPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_BUSINESS_CENTRAL_EXPORT.getRoute(policyID)),
                subscribedExportSettings: [
                    CONST.BUSINESS_CENTRAL_CONFIG.EXPORTER,
                    CONST.BUSINESS_CENTRAL_CONFIG.EXPORT_DATE,
                    CONST.BUSINESS_CENTRAL_CONFIG.REIMBURSABLE,
                    CONST.BUSINESS_CENTRAL_CONFIG.REIMBURSABLE_ACCOUNT,
                    CONST.BUSINESS_CENTRAL_CONFIG.NON_REIMBURSABLE,
                    CONST.BUSINESS_CENTRAL_CONFIG.DEFAULT_VENDOR_ID,
                    CONST.BUSINESS_CENTRAL_CONFIG.NON_REIMBURSABLE_ACCOUNT,
                    CONST.BUSINESS_CENTRAL_CONFIG.PAYMENT_METHOD_CODE,
                    CONST.BUSINESS_CENTRAL_CONFIG.EXPORT_TO_MULTIPLE_ACCOUNTS,
                    ...Object.values(cardFeeds ?? {}).map((program) => `${CONST.BUSINESS_CENTRAL_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${program.feed}`),
                ],
                externalSubscribedExportSettingsPendingAction: getCardsCustomExportPendingAction(
                    cardFeeds ?? {},
                    cardList ?? {},
                    CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_BUSINESS_CENTRAL_EXPORT_ACCOUNT,
                ),
                externalSubscribedExportSettingsHasErrorFields: areCardsCustomExportInErrorFields(
                    cardFeeds ?? {},
                    cardList ?? {},
                    CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_BUSINESS_CENTRAL_EXPORT_ACCOUNT,
                ),
                onAdvancedPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_BUSINESS_CENTRAL_ADVANCED.getRoute(policyID)),
                subscribedAdvancedSettings: [
                    CONST.BUSINESS_CENTRAL_CONFIG.AUTO_SYNC,
                    CONST.BUSINESS_CENTRAL_CONFIG.ACCOUNTING_METHOD,
                    CONST.BUSINESS_CENTRAL_CONFIG.POSTING_MODE,
                    CONST.BUSINESS_CENTRAL_CONFIG.AUTO_CREATE_ENTITIES,
                    CONST.BUSINESS_CENTRAL_CONFIG.EXPORT_TO_NEXT_OPEN_PERIOD,
                    CONST.BUSINESS_CENTRAL_CONFIG.SYNC_REIMBURSED_REPORTS,
                    CONST.BUSINESS_CENTRAL_CONFIG.REIMBURSEMENT_BANK_ACCOUNT_ID,
                    CONST.BUSINESS_CENTRAL_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS,
                    CONST.BUSINESS_CENTRAL_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID,
                ],
                workspaceUpgradeNavigationDetails: {
                    integrationAlias: CONST.UPGRADE_FEATURE_INTRO_MAPPING.businessCentral.alias,
                    backToAfterWorkspaceUpgradeRoute: integrationToDisconnect
                        ? ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID, connectionName, integrationToDisconnect, shouldDisconnectIntegrationBeforeConnecting)
                        : ROUTES.POLICY_ACCOUNTING_BUSINESS_CENTRAL_PREREQUISITES.getRoute(policyID),
                },
                pendingFields: policy?.connections?.businessCentral?.config?.pendingFields,
                errorFields: policy?.connections?.businessCentral?.config?.errorFields,
            };
        }
        case CONST.POLICY.CONNECTIONS.NAME.ODOO:
            return {
                title: translate('workspace.accounting.odoo'),
                icon: expensifyIcons?.[accountingIntegrationIconNames[connectionName]],
                setupConnectionFlow: (
                    <ConnectToOdooFlow
                        policyID={policyID}
                        key={key}
                    />
                ),
                onImportPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ODOO_IMPORT.getRoute(policyID)),
                subscribedImportSettings: [
                    CONST.ODOO_CONFIG.ENABLE_NEW_CATEGORIES,
                    CONST.ODOO_CONFIG.SYNC_TAX_RATES,
                    ...(policy?.connections?.odoo?.data?.analyticPlans?.map((analyticPlan) => `${CONST.ODOO_CONFIG.FIELD_MAPPING_PREFIX}${analyticPlan.id}`) ?? []),
                ],
                onExportPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ODOO_EXPORT.getRoute(policyID)),
                subscribedExportSettings: [
                    CONST.ODOO_CONFIG.EXPORTER,
                    CONST.ODOO_CONFIG.EXPORT_DATE,
                    CONST.ODOO_CONFIG.REIMBURSABLE,
                    CONST.ODOO_CONFIG.NON_REIMBURSABLE,
                    CONST.ODOO_CONFIG.DEFAULT_VENDOR_ID,
                    CONST.ODOO_CONFIG.CREDIT_CARD_ACCOUNT_ID,
                ],
                onAdvancedPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ODOO_ADVANCED.getRoute(policyID)),
                subscribedAdvancedSettings: [
                    CONST.ODOO_CONFIG.AUTO_SYNC,
                    CONST.ODOO_CONFIG.ACCOUNTING_METHOD,
                    CONST.ODOO_CONFIG.SYNC_REIMBURSED_REPORTS,
                    CONST.ODOO_CONFIG.BILL_PAYMENT_JOURNAL_ID,
                    CONST.ODOO_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS,
                    CONST.ODOO_CONFIG.SETTLEMENTS_JOURNAL_ID,
                    CONST.ODOO_CONFIG.SYNC_TRAVEL_INVOICING_SETTLEMENTS,
                    CONST.ODOO_CONFIG.TRAVEL_INVOICING_SETTLEMENTS_JOURNAL_ID,
                    CONST.ODOO_CONFIG.TRAVEL_INVOICING_PAYABLE_ACCOUNT_ID,
                ],
                pendingFields: policy?.connections?.odoo?.config?.pendingFields,
                errorFields: policy?.connections?.odoo?.config?.errorFields,
            };
        case CONST.POLICY.CONNECTIONS.NAME.COUNT:
            return {
                title: translate('workspace.accounting.count'),
                icon: expensifyIcons?.[accountingIntegrationIconNames[connectionName]],
                setupConnectionFlow: (
                    <ConnectToCountFlow
                        policyID={policyID}
                        key={key}
                    />
                ),
                onImportPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_COUNT_IMPORT.getRoute(policyID)),
                subscribedImportSettings: [
                    CONST.COUNT_CONFIG.ENABLE_NEW_CATEGORIES,
                    ...(policy?.connections?.count?.data?.tagGroups?.map((tagGroup) => `${CONST.COUNT_CONFIG.FIELD_MAPPING_PREFIX}${tagGroup.id}`) ?? []),
                ],
                onExportPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_COUNT_EXPORT.getRoute(policyID)),
                subscribedExportSettings: [
                    CONST.COUNT_CONFIG.EXPORTER,
                    CONST.COUNT_CONFIG.EXPORT_DATE,
                    CONST.COUNT_CONFIG.DEFAULT_VENDORID,
                    CONST.COUNT_CONFIG.CREDIT_CARD_ACCOUNT_ID,
                    CONST.COUNT_CONFIG.EXPORT_TO_MULTIPLE_ACCOUNTS,
                    // A feed's bank feed toggle only has a pending or error state after it changes, so those keys cover every toggle that needs one
                    ...Object.keys({...policy?.connections?.count?.config?.pendingFields, ...policy?.connections?.count?.config?.errorFields}).filter((settingName) =>
                        settingName.startsWith(CONST.COUNT_CONFIG.CARD_HAS_FEED_PREFIX),
                    ),
                    ...Object.values(cardFeeds ?? {}).map((program) => `${CONST.COUNT_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${program.feed}`),
                ],
                externalSubscribedExportSettingsPendingAction: getCardsCustomExportPendingAction(
                    cardFeeds ?? {},
                    cardList ?? {},
                    CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_COUNT_EXPORT_ACCOUNT,
                ),
                externalSubscribedExportSettingsHasErrorFields: areCardsCustomExportInErrorFields(
                    cardFeeds ?? {},
                    cardList ?? {},
                    CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_COUNT_EXPORT_ACCOUNT,
                ),
                onAdvancedPagePress: () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_COUNT_ADVANCED.getRoute(policyID)),
                subscribedAdvancedSettings: [
                    CONST.COUNT_CONFIG.ACCOUNTING_METHOD,
                    CONST.COUNT_CONFIG.AUTO_SYNC,
                    CONST.COUNT_CONFIG.SYNC_REIMBURSED_REPORTS,
                    CONST.COUNT_CONFIG.BILL_PAYMENT_ACCOUNT_ID,
                    CONST.COUNT_CONFIG.BILL_PAYMENT_ACCOUNT_HAS_FEED,
                    CONST.COUNT_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS,
                    CONST.COUNT_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID,
                    CONST.COUNT_CONFIG.SYNC_TRAVEL_BILLING_SETTLEMENTS,
                    CONST.COUNT_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID,
                    CONST.COUNT_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT_ID,
                ],
                pendingFields: policy?.connections?.count?.config?.pendingFields,
                errorFields: policy?.connections?.count?.config?.errorFields,
            };
        default:
            return undefined;
    }
}

function getSynchronizationErrorMessage(
    policy: OnyxEntry<Policy>,
    connectionName: PolicyConnectionName,
    isSyncInProgress: boolean,
    translate: LocaleContextProps['translate'],
    styles?: ThemeStyles,
): React.ReactNode | undefined {
    const connectionDisplayName = getAccountingIntegrationDisplayName(policy, connectionName, translate);
    if (isAuthenticationError(policy, connectionName)) {
        return (
            <Text style={[styles?.formError]}>
                <Text style={[styles?.formError]}>{translate('workspace.common.authenticationError', connectionDisplayName)} </Text>
                {hasKey(CONST.POLICY.CONNECTIONS.AUTH_HELP_LINKS, connectionName) && (
                    <>
                        <TextLink
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.AUTHENTICATION_ERROR_LEARN_MORE_LINK}
                            style={[styles?.link, styles?.fontSizeLabel]}
                            href={CONST.POLICY.CONNECTIONS.AUTH_HELP_LINKS[connectionName]}
                        >
                            {translate('workspace.common.learnMore')}
                        </TextLink>
                        .
                    </>
                )}
            </Text>
        );
    }

    const syncError = translate('workspace.accounting.syncError', connectionDisplayName);

    const connection = policy?.connections?.[connectionName];
    if (isSyncInProgress || isEmptyObject(connection?.lastSync) || connection?.lastSync?.isSuccessful !== false || !connection?.lastSync?.errorDate) {
        return;
    }

    return `${syncError} ("${connection?.lastSync?.errorMessage}")`;
}

function getQBDReimbursableAccounts(
    quickbooksDesktop?: Connections[typeof CONST.POLICY.CONNECTIONS.NAME.QBD],
    reimbursable?: QBDReimbursableExportAccountType | QBDNonReimbursableExportAccountType,
) {
    const {bankAccounts, journalEntryAccounts, payableAccounts, creditCardAccounts} = quickbooksDesktop?.data ?? {};

    let accounts: Account[];
    switch (reimbursable ?? quickbooksDesktop?.config?.export.reimbursable) {
        case CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK:
            accounts = bankAccounts ?? [];
            break;
        case CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY:
            // Journal entry accounts include payable accounts, other current liabilities, and other current assets
            accounts = [...(payableAccounts ?? []), ...(journalEntryAccounts ?? [])];
            break;
        case CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL:
            accounts = payableAccounts ?? [];
            break;
        case CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD:
            accounts = creditCardAccounts ?? [];
            break;
        default:
            accounts = [];
    }
    return accounts;
}

/** Accounting integrations still behind a beta are left out unless the workspace is already connected to them */
function getAvailableAccountingIntegrations(policy: OnyxEntry<Policy>, isBetaEnabled: (beta: Beta) => boolean) {
    return CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES.filter((name) => isAccountingConnectionAvailable(name, policy, isBetaEnabled));
}

/** A first sync runs before the connection is saved on the policy, so the integration being synced also counts as connected */
function getConnectedAndSyncingIntegrations(policy: OnyxEntry<Policy>, connectionSyncProgress: OnyxEntry<PolicyConnectionSyncProgress>, accountingIntegrations: readonly ConnectionName[]) {
    // HR providers write to the same sync progress key, so only an accounting sync counts here
    const syncingIntegration = accountingIntegrations.find((integration) => integration === connectionSyncProgress?.connectionName);
    const connectedIntegration = getConnectedIntegration(policy, accountingIntegrations) ?? syncingIntegration;
    return {connectedIntegration, syncingIntegration};
}

/** Adds the replace prompt details when the workspace already has another accounting integration connected */
function getActiveIntegrationToConnect(activeIntegration: ActiveIntegration, connectedIntegration: ConnectionName | undefined): ActiveIntegration {
    if (!connectedIntegration) {
        return activeIntegration;
    }
    return {...activeIntegration, integrationToDisconnect: connectedIntegration, shouldDisconnectIntegrationBeforeConnecting: true};
}

/** The saved QBO connection gets the Intuit Enterprise Suite scope some time after the first sync starts, so a sync started for Intuit Enterprise Suite counts too */
function isIntuitEnterpriseSuiteConnectionOrSync(policy: OnyxEntry<Policy>, isSyncInProgress: boolean, activeIntegration: ActiveIntegration | undefined): boolean {
    if (isIntuitEnterpriseSuiteConnection(policy)) {
        return true;
    }
    return isSyncInProgress && activeIntegration?.name === CONST.POLICY.CONNECTIONS.NAME.QBO && activeIntegration.isIntuitEnterpriseSuite === true;
}

export {
    getActiveIntegrationToConnect,
    getAvailableAccountingIntegrations,
    getConnectedAndSyncingIntegrations,
    getAccountingIntegrationData,
    getCurrentAccountingIntegrationName,
    getSynchronizationErrorMessage,
    getAccountingIntegrationDisplayName,
    getQBDReimbursableAccounts,
    getQuickbooksOnlineIntegrationName,
    isIntuitEnterpriseSuiteConnection,
    isIntuitEnterpriseSuiteConnectionOrSync,
};
