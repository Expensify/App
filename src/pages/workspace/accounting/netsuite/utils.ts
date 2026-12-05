import {isAuthenticationError} from '@libs/actions/connections';
import {canUseProvincialTaxNetSuite, canUseTaxNetSuite} from '@libs/NetSuiteUtils';
import {isArchivedPolicy} from '@libs/PolicyUtils/policyType';

import CONST from '@src/CONST';
import type {NetSuiteConnection, NetSuiteConnectionConfig, NetSuiteSubsidiary} from '@src/types/onyx/Policy';
import type Policy from '@src/types/onyx/Policy';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

function shouldHideReimbursedReportsSection(config?: NetSuiteConnectionConfig) {
    return config?.reimbursableExpensesExportDestination === CONST.NETSUITE_EXPORT_DESTINATION.JOURNAL_ENTRY;
}

function shouldHideReportsExportTo(config?: NetSuiteConnectionConfig) {
    return config?.reimbursableExpensesExportDestination !== CONST.NETSUITE_EXPORT_DESTINATION.EXPENSE_REPORT;
}

function shouldHideExportVendorBillsTo(config?: NetSuiteConnectionConfig) {
    return (
        config?.reimbursableExpensesExportDestination !== CONST.NETSUITE_EXPORT_DESTINATION.VENDOR_BILL &&
        config?.nonreimbursableExpensesExportDestination !== CONST.NETSUITE_EXPORT_DESTINATION.VENDOR_BILL
    );
}

function shouldHideExportJournalsTo(config?: NetSuiteConnectionConfig) {
    return (
        config?.reimbursableExpensesExportDestination !== CONST.NETSUITE_EXPORT_DESTINATION.JOURNAL_ENTRY &&
        config?.nonreimbursableExpensesExportDestination !== CONST.NETSUITE_EXPORT_DESTINATION.JOURNAL_ENTRY
    );
}

function shouldHideCustomFormIDOptions(config?: NetSuiteConnectionConfig) {
    return !config?.customFormIDOptions?.enabled;
}

function exportExpensesDestinationSettingName(isReimbursable: boolean) {
    return isReimbursable ? CONST.NETSUITE_CONFIG.REIMBURSABLE_EXPENSES_EXPORT_DESTINATION : CONST.NETSUITE_CONFIG.NON_REIMBURSABLE_EXPENSES_EXPORT_DESTINATION;
}

function getNetSuiteConnectionAuthType(config?: Pick<NetSuiteConnectionConfig, 'authType'>, connection?: {config?: Pick<NetSuiteConnection['config'], 'authType'>}) {
    return config?.authType ?? connection?.config?.authType;
}

function isNetSuiteRestConnection(config?: Pick<NetSuiteConnectionConfig, 'authType'>, connection?: {config?: Pick<NetSuiteConnection['config'], 'authType'>}) {
    return getNetSuiteConnectionAuthType(config, connection) === CONST.NETSUITE_CONFIG.AUTH_TYPE.OAUTH2;
}

function hasNetSuiteOAuthConnection(policy: OnyxEntry<Policy>) {
    const netSuiteConnection = policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.NETSUITE];
    return isNetSuiteRestConnection(netSuiteConnection?.options?.config, netSuiteConnection);
}

function isNonReimbursableCreditCardChargeExport(config?: NetSuiteConnectionConfig) {
    return config?.nonreimbursableExpensesExportDestination === CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE;
}

function shouldHideReimbursableDefaultVendor(isReimbursable: boolean, config?: NetSuiteConnectionConfig) {
    if (isReimbursable) {
        return true;
    }
    const destination = config?.nonreimbursableExpensesExportDestination;
    return destination !== CONST.NETSUITE_EXPORT_DESTINATION.VENDOR_BILL && destination !== CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE;
}

function shouldHideGuestReportExportEntity(isReimbursable: boolean, config?: NetSuiteConnectionConfig) {
    const destination = config?.[exportExpensesDestinationSettingName(isReimbursable)];
    if (!destination) {
        return true;
    }
    if (isReimbursable) {
        return (
            destination !== CONST.NETSUITE_EXPORT_DESTINATION.EXPENSE_REPORT &&
            destination !== CONST.NETSUITE_EXPORT_DESTINATION.VENDOR_BILL &&
            destination !== CONST.NETSUITE_EXPORT_DESTINATION.JOURNAL_ENTRY
        );
    }
    return destination !== CONST.NETSUITE_EXPORT_DESTINATION.EXPENSE_REPORT && destination !== CONST.NETSUITE_EXPORT_DESTINATION.JOURNAL_ENTRY;
}

function isGuestVendorExport(isReimbursable: boolean, config?: NetSuiteConnectionConfig) {
    return isReimbursable && config?.reimbursableExpensesExportDestination === CONST.NETSUITE_EXPORT_DESTINATION.VENDOR_BILL;
}

function getGuestReportExportSettingName(isReimbursable: boolean, config?: NetSuiteConnectionConfig) {
    return isGuestVendorExport(isReimbursable, config) ? CONST.NETSUITE_CONFIG.GUEST_EXPORT_POOL_VENDOR : CONST.NETSUITE_CONFIG.GUEST_EXPORT_POOL_EMPLOYEE;
}

function isGuestReportExportEntityInactive(isReimbursable: boolean, policy?: OnyxEntry<Policy>) {
    const config = policy?.connections?.netsuite?.options?.config;
    const data = policy?.connections?.netsuite?.options?.data;
    if (shouldHideGuestReportExportEntity(isReimbursable, config)) {
        return false;
    }
    if (isGuestVendorExport(isReimbursable, config)) {
        const guestExportPoolVendor = config?.guestExportPoolVendor;
        return !!guestExportPoolVendor && Array.isArray(data?.vendors) && !data.vendors.some(({id}) => id === guestExportPoolVendor);
    }
    const guestExportPoolEmployee = config?.guestExportPoolEmployee;
    return !!guestExportPoolEmployee && Array.isArray(data?.employees) && !data.employees.some(({id}) => id === guestExportPoolEmployee);
}

function shouldHideNonReimbursableCreditCardAccount(isReimbursable: boolean, config?: NetSuiteConnectionConfig) {
    return isReimbursable || !isNonReimbursableCreditCardChargeExport(config);
}

function shouldHideNonReimbursableJournalPostingAccount(isReimbursable: boolean, config?: NetSuiteConnectionConfig) {
    return isReimbursable || config?.nonreimbursableExpensesExportDestination !== CONST.NETSUITE_EXPORT_DESTINATION.JOURNAL_ENTRY;
}

function shouldHideReimbursableJournalPostingAccount(isReimbursable: boolean, config?: NetSuiteConnectionConfig) {
    return !isReimbursable || config?.reimbursableExpensesExportDestination !== CONST.NETSUITE_EXPORT_DESTINATION.JOURNAL_ENTRY;
}

function shouldHideJournalPostingPreference(isReimbursable: boolean, config?: NetSuiteConnectionConfig) {
    return config?.[exportExpensesDestinationSettingName(isReimbursable)] !== CONST.NETSUITE_EXPORT_DESTINATION.JOURNAL_ENTRY;
}

function shouldShowInvoiceItemMenuItem(config?: NetSuiteConnectionConfig) {
    return config?.invoiceItemPreference === CONST.NETSUITE_INVOICE_ITEM_PREFERENCE.SELECT;
}

function shouldHideProvincialTaxPostingAccountSelect(selectedSubsidiary?: NetSuiteSubsidiary, config?: NetSuiteConnectionConfig) {
    return !!config?.suiteTaxEnabled || !config?.syncOptions.syncTax || !canUseProvincialTaxNetSuite(selectedSubsidiary?.country);
}

function shouldHideTaxPostingAccountSelect(canUseNetSuiteUSATax?: boolean, selectedSubsidiary?: NetSuiteSubsidiary, config?: NetSuiteConnectionConfig) {
    return !!config?.suiteTaxEnabled || !config?.syncOptions.syncTax || !canUseTaxNetSuite(canUseNetSuiteUSATax, selectedSubsidiary?.country);
}

function shouldHideExportForeignCurrencyAmount(config?: NetSuiteConnectionConfig) {
    return (
        config?.reimbursableExpensesExportDestination !== CONST.NETSUITE_EXPORT_DESTINATION.EXPENSE_REPORT &&
        config?.nonreimbursableExpensesExportDestination !== CONST.NETSUITE_EXPORT_DESTINATION.EXPENSE_REPORT
    );
}

function getImportCustomFieldsSettings(importField: ValueOf<typeof CONST.NETSUITE_CONFIG.IMPORT_CUSTOM_FIELDS>, config?: NetSuiteConnectionConfig) {
    const data = config?.syncOptions?.[importField] ?? [];
    return data.map((_, index) => `${importField}_${index}`);
}

function getInitialSubPageForNetsuiteTokenInput(policy: OnyxEntry<Policy>) {
    const netSuiteConnection = policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.NETSUITE];
    const isTBAConnection = !!netSuiteConnection?.tokenID;
    const hasAuthError = isAuthenticationError(policy, CONST.POLICY.CONNECTIONS.NAME.NETSUITE);
    const isOAuthConnection = hasNetSuiteOAuthConnection(policy);

    // TBA connections (with or without auth error) migrate through the OAuth wizard starting at INSTALL.
    // OAuth connections jump straight to CREDENTIALS, where the admin can authenticate again or switch to TBA.
    if (!isTBAConnection && (hasAuthError || isOAuthConnection)) {
        return CONST.NETSUITE_CONFIG.TOKEN_INPUT.PAGE_NAME.CREDENTIALS;
    }
    return CONST.NETSUITE_CONFIG.TOKEN_INPUT.PAGE_NAME.INSTALL;
}

function getNonReimbursableNetSuiteExportDestinations(config?: Pick<NetSuiteConnectionConfig, 'authType'>, connection?: {config?: Pick<NetSuiteConnection['config'], 'authType'>}) {
    // Credit card charges must render first in the list, which relies on CREDIT_CARD_CHARGE being the first key in NETSUITE_EXPORT_DESTINATION
    const destinations = Object.values(CONST.NETSUITE_EXPORT_DESTINATION);
    if (isNetSuiteRestConnection(config, connection)) {
        return destinations;
    }
    return destinations.filter((destination) => destination !== CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE);
}

type NetSuiteOAuthMigrationSeverity = 'info' | 'warning' | 'danger';

const NETSUITE_OAUTH_DEADLINE = new Date('2027-02-01');
const NETSUITE_OAUTH_DANGER_THRESHOLD_DAYS = 30;
const NETSUITE_OAUTH_WARNING_THRESHOLD_DAYS = 90;

function hasSimpleNetSuiteSyncConfiguration(policy?: Policy): boolean {
    const syncOptions = policy?.connections?.netsuite?.options?.config?.syncOptions;
    return (
        !!syncOptions &&
        !syncOptions.syncTax &&
        !syncOptions.syncReimbursedReports &&
        !syncOptions.syncCustomSegments &&
        !syncOptions.customSegments?.length &&
        !syncOptions.syncCustomLists &&
        !syncOptions.customLists?.length
    );
}

function shouldShowNetSuiteOAuthMigrationOption(policy: Policy | undefined): boolean {
    const netsuite = policy?.connections?.netsuite;
    return (
        !!netsuite &&
        netsuite.verified !== false &&
        netsuite.config?.authType !== CONST.NETSUITE_CONFIG.TOKEN_INPUT.AUTH_TYPE.OAUTH2 &&
        !!netsuite.accountID &&
        !!netsuite.tokenID &&
        !!netsuite.tokenSecret
    );
}

function shouldShowNetSuiteOAuthMigrationNudge(policy: Policy | undefined, allPolicies: OnyxCollection<Policy> | undefined): boolean {
    const netsuite = policy?.connections?.netsuite;
    if (!netsuite || !shouldShowNetSuiteOAuthMigrationOption(policy) || !hasSimpleNetSuiteSyncConfiguration(policy) || !allPolicies) {
        return false;
    }

    // OAuth updates all policies that share a NetSuite account.
    // Therefore each policy must have a simple configuration before we show the nudge.
    return !Object.values(allPolicies).some((sharedPolicy) => {
        const sharedNetSuite = sharedPolicy?.connections?.netsuite;
        return (
            !!sharedPolicy &&
            sharedPolicy.role === CONST.POLICY.ROLE.ADMIN &&
            !isArchivedPolicy(sharedPolicy) &&
            sharedNetSuite?.accountID === netsuite.accountID &&
            sharedNetSuite.config?.authType !== CONST.NETSUITE_CONFIG.TOKEN_INPUT.AUTH_TYPE.OAUTH2 &&
            !hasSimpleNetSuiteSyncConfiguration(sharedPolicy)
        );
    });
}

function getNetSuiteOAuthMigrationSeverity(): NetSuiteOAuthMigrationSeverity {
    const now = new Date();
    const daysRemaining = (NETSUITE_OAUTH_DEADLINE.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
    if (daysRemaining <= NETSUITE_OAUTH_DANGER_THRESHOLD_DAYS) {
        return 'danger';
    }
    if (daysRemaining <= NETSUITE_OAUTH_WARNING_THRESHOLD_DAYS) {
        return 'warning';
    }
    return 'info';
}

export {
    shouldHideReimbursedReportsSection,
    shouldHideReportsExportTo,
    shouldHideExportVendorBillsTo,
    shouldHideExportJournalsTo,
    shouldHideCustomFormIDOptions,
    exportExpensesDestinationSettingName,
    isNetSuiteRestConnection,
    hasNetSuiteOAuthConnection,
    isNonReimbursableCreditCardChargeExport,
    shouldHideReimbursableDefaultVendor,
    shouldHideNonReimbursableCreditCardAccount,
    shouldHideNonReimbursableJournalPostingAccount,
    shouldHideReimbursableJournalPostingAccount,
    shouldHideJournalPostingPreference,
    shouldHideGuestReportExportEntity,
    isGuestVendorExport,
    getGuestReportExportSettingName,
    isGuestReportExportEntityInactive,
    shouldShowInvoiceItemMenuItem,
    shouldHideProvincialTaxPostingAccountSelect,
    shouldHideTaxPostingAccountSelect,
    shouldHideExportForeignCurrencyAmount,
    getNonReimbursableNetSuiteExportDestinations,
    getImportCustomFieldsSettings,
    getInitialSubPageForNetsuiteTokenInput,
    shouldShowNetSuiteOAuthMigrationOption,
    shouldShowNetSuiteOAuthMigrationNudge,
    getNetSuiteOAuthMigrationSeverity,
};
