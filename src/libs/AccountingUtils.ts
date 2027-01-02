import type {LocaleContextProps} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type Beta from '@src/types/onyx/Beta';
import type {OnboardingAccountingConnector} from '@src/types/onyx/OnboardingAccountingDraft';
import type {ConnectionName, PolicyConnectionName, PolicyConnectionsFields} from '@src/types/onyx/Policy';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {differenceInCalendarDays, fromUnixTime} from 'date-fns';

import {hasKey, hasOwnKey} from './ObjectUtils';

const ROUTE_NAME_MAPPING = {
    [CONST.POLICY.CONNECTIONS.ROUTE.QBO]: CONST.POLICY.CONNECTIONS.NAME.QBO,
    [CONST.POLICY.CONNECTIONS.ROUTE.XERO]: CONST.POLICY.CONNECTIONS.NAME.XERO,
    [CONST.POLICY.CONNECTIONS.ROUTE.SAGE_INTACCT]: CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT,
    [CONST.POLICY.CONNECTIONS.ROUTE.NETSUITE]: CONST.POLICY.CONNECTIONS.NAME.NETSUITE,
    [CONST.POLICY.CONNECTIONS.ROUTE.QBD]: CONST.POLICY.CONNECTIONS.NAME.QBD,
    [CONST.POLICY.CONNECTIONS.ROUTE.CERTINIA]: CONST.POLICY.CONNECTIONS.NAME.CERTINIA,
    [CONST.POLICY.CONNECTIONS.ROUTE.RILLET]: CONST.POLICY.CONNECTIONS.NAME.RILLET,
    [CONST.POLICY.CONNECTIONS.ROUTE.GUSTO]: CONST.POLICY.CONNECTIONS.NAME.GUSTO,
    [CONST.POLICY.CONNECTIONS.ROUTE.ZENEFITS]: CONST.POLICY.CONNECTIONS.NAME.ZENEFITS,
    [CONST.POLICY.CONNECTIONS.ROUTE.MERGE_HR]: CONST.POLICY.CONNECTIONS.NAME.MERGE_HR,
    [CONST.POLICY.CONNECTIONS.ROUTE.MERGE_ATS]: CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS,
    [CONST.POLICY.CONNECTIONS.ROUTE.DUALENTRY]: CONST.POLICY.CONNECTIONS.NAME.DUALENTRY,
    [CONST.POLICY.CONNECTIONS.ROUTE.CAMPFIRE]: CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE,
    [CONST.POLICY.CONNECTIONS.ROUTE.DIGITS]: CONST.POLICY.CONNECTIONS.NAME.DIGITS,
    [CONST.POLICY.CONNECTIONS.ROUTE.ZOHO_BOOKS]: CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS,
    [CONST.POLICY.CONNECTIONS.ROUTE.BUSINESS_CENTRAL]: CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL,
    [CONST.POLICY.CONNECTIONS.ROUTE.ODOO]: CONST.POLICY.CONNECTIONS.NAME.ODOO,
    [CONST.POLICY.CONNECTIONS.ROUTE.COUNT]: CONST.POLICY.CONNECTIONS.NAME.COUNT,
    [CONST.POLICY.CONNECTIONS.ROUTE.FRESHBOOKS]: CONST.POLICY.CONNECTIONS.NAME.FRESHBOOKS,
};

const NAME_ROUTE_MAPPING = {
    [CONST.POLICY.CONNECTIONS.NAME.QBO]: CONST.POLICY.CONNECTIONS.ROUTE.QBO,
    [CONST.POLICY.CONNECTIONS.NAME.XERO]: CONST.POLICY.CONNECTIONS.ROUTE.XERO,
    [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: CONST.POLICY.CONNECTIONS.ROUTE.SAGE_INTACCT,
    [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: CONST.POLICY.CONNECTIONS.ROUTE.NETSUITE,
    [CONST.POLICY.CONNECTIONS.NAME.QBD]: CONST.POLICY.CONNECTIONS.ROUTE.QBD,
    [CONST.POLICY.CONNECTIONS.NAME.CERTINIA]: CONST.POLICY.CONNECTIONS.ROUTE.CERTINIA,
    [CONST.POLICY.CONNECTIONS.NAME.RILLET]: CONST.POLICY.CONNECTIONS.ROUTE.RILLET,
    [CONST.POLICY.CONNECTIONS.NAME.GUSTO]: CONST.POLICY.CONNECTIONS.ROUTE.GUSTO,
    [CONST.POLICY.CONNECTIONS.NAME.ZENEFITS]: CONST.POLICY.CONNECTIONS.ROUTE.ZENEFITS,
    [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: CONST.POLICY.CONNECTIONS.ROUTE.MERGE_HR,
    [CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS]: CONST.POLICY.CONNECTIONS.ROUTE.MERGE_ATS,
    [CONST.POLICY.CONNECTIONS.NAME.DUALENTRY]: CONST.POLICY.CONNECTIONS.ROUTE.DUALENTRY,
    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: CONST.POLICY.CONNECTIONS.ROUTE.CAMPFIRE,
    [CONST.POLICY.CONNECTIONS.NAME.DIGITS]: CONST.POLICY.CONNECTIONS.ROUTE.DIGITS,
    [CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS]: CONST.POLICY.CONNECTIONS.ROUTE.ZOHO_BOOKS,
    [CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]: CONST.POLICY.CONNECTIONS.ROUTE.BUSINESS_CENTRAL,
    [CONST.POLICY.CONNECTIONS.NAME.ODOO]: CONST.POLICY.CONNECTIONS.ROUTE.ODOO,
    [CONST.POLICY.CONNECTIONS.NAME.COUNT]: CONST.POLICY.CONNECTIONS.ROUTE.COUNT,
    [CONST.POLICY.CONNECTIONS.NAME.FRESHBOOKS]: CONST.POLICY.CONNECTIONS.ROUTE.FRESHBOOKS,
};

const STANDARD_EXPORT_TEMPLATE_NAME_MAPPING = {
    [CONST.REPORT.EXPORT_OPTIONS.EXPENSE_LEVEL_EXPORT]: CONST.REPORT.EXPORT_OPTION_LABELS.EXPENSE_LEVEL_EXPORT,
    [CONST.REPORT.EXPORT_OPTIONS.REPORT_LEVEL_EXPORT]: CONST.REPORT.EXPORT_OPTION_LABELS.REPORT_LEVEL_EXPORT,
    [CONST.REPORT.EXPORT_OPTIONS.MULTIPLE_TAX_EXPORT]: CONST.REPORT.EXPORT_OPTION_LABELS.MULTIPLE_TAX_EXPORT,
    [CONST.REPORT.EXPORT_OPTIONS.RECONCILIATION_ALL_EXPENSES]: CONST.REPORT.EXPORT_OPTION_LABELS.RECONCILIATION_ALL_EXPENSES,
};

const STANDARD_EXPORT_TEMPLATE_LABELS = new Set<string>(Object.values(STANDARD_EXPORT_TEMPLATE_NAME_MAPPING));

const CONNECTION_NAME_BY_EXPORT_LABEL = new Map<string, ConnectionName>([
    ...CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES.map((name) => [getExportLabelForConnection(name).toLowerCase(), name] as const),
    [CONST.EXPORT_LABELS.NETSUITE_QUICKSTART.toLowerCase(), CONST.POLICY.CONNECTIONS.NAME.NETSUITE],
    [CONST.EXPORT_LABELS.INTACCT.toLowerCase(), CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT],
    [CONST.EXPORT_LABELS.CERTINIA.toLowerCase(), CONST.POLICY.CONNECTIONS.NAME.CERTINIA],
    [CONST.EXPORT_LABELS.INTUIT_ENTERPRISE_SUITE.toLowerCase(), CONST.POLICY.CONNECTIONS.NAME.QBO],
]);

const EXPORT_TEMPLATE_SEARCH_PREFIX = 'template:';
const ACCOUNTING_EXPORT_SEARCH_VALUES = new Set(
    [...Object.values(CONST.EXPORT_LABELS), ...CONST.POLICY.CONNECTIONS.EXPORTED_TO_INTEGRATION_DISPLAY_NAMES].map((label) => label.toLowerCase()),
);

/** Returns a picker ID distinct from accounting destinations, even for identical names. */
function getExportTemplateSearchValue(label: string): string {
    return `${EXPORT_TEMPLATE_SEARCH_PREFIX}${label}`;
}

/** Maps a query destination to its picker ID, preserving literal names in existing searches. */
function getExportedToPickerValue(label: string, isTemplate: boolean): string {
    return !isTemplate && ACCOUNTING_EXPORT_SEARCH_VALUES.has(label.toLowerCase()) ? label : getExportTemplateSearchValue(label);
}

/** Returns the recorded template name without its Search discriminator. */
function getExportedToDisplayName(value: string): string {
    return value.startsWith(EXPORT_TEMPLATE_SEARCH_PREFIX) ? value.slice(EXPORT_TEMPLATE_SEARCH_PREFIX.length) : value;
}

const ACCOUNTING_CONNECTION_BETAS = {
    [CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]: CONST.BETAS.BUSINESS_CENTRAL,
    [CONST.POLICY.CONNECTIONS.NAME.ODOO]: CONST.BETAS.ODOO,
    [CONST.POLICY.CONNECTIONS.NAME.COUNT]: CONST.BETAS.COUNT,
    [CONST.POLICY.CONNECTIONS.NAME.FRESHBOOKS]: CONST.BETAS.FRESHBOOKS,
} as const satisfies Partial<Record<ConnectionName, Beta>>;

// Connectors whose setup flow isn't built yet. Their beta alone can't make them available, or onboarding would offer a
// connector that the Connections page can't connect yet.
const ACCOUNTING_CONNECTIONS_WITHOUT_SETUP_FLOW = new Set<string>([CONST.POLICY.CONNECTIONS.NAME.FRESHBOOKS]);

function isOnboardingAccountingConnector(name: string): name is OnboardingAccountingConnector {
    return (
        CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES.some((connectionName) => connectionName === name) ||
        name === CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE
    );
}

/** Whether a connector can be set up: Connections hides it otherwise, and onboarding lists it as Soon. */
function isAccountingConnectionAvailable(connectionName: string, policy: OnyxEntry<Policy>, isBetaEnabled: (beta: Beta) => boolean): boolean {
    if (ACCOUNTING_CONNECTIONS_WITHOUT_SETUP_FLOW.has(connectionName)) {
        return false;
    }
    if (!hasKey(ACCOUNTING_CONNECTION_BETAS, connectionName)) {
        return true;
    }
    return isBetaEnabled(ACCOUNTING_CONNECTION_BETAS[connectionName]) || !!policy?.connections?.[connectionName];
}

function getConnectionNameFromRouteParam(routeParam: ValueOf<typeof CONST.POLICY.CONNECTIONS.ROUTE>) {
    return ROUTE_NAME_MAPPING[routeParam];
}

function getRouteParamForConnection(connectionName: ConnectionName) {
    return NAME_ROUTE_MAPPING[connectionName];
}

function getExportLabelForConnection(connectionName: ConnectionName, policy?: OnyxEntry<PolicyConnectionsFields>): string {
    if (connectionName === CONST.POLICY.CONNECTIONS.NAME.QBO && isIntuitEnterpriseSuiteConnection(policy)) {
        return CONST.EXPORT_LABELS.INTUIT_ENTERPRISE_SUITE;
    }
    return CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName];
}

function getConnectionNameFromExportLabel(label: string): ConnectionName | undefined {
    return CONNECTION_NAME_BY_EXPORT_LABEL.get(label.toLowerCase());
}

function getExportLabelsForConnection(connectionName: ConnectionName, policies: Array<OnyxEntry<PolicyConnectionsFields>>): string[] {
    const connectionPolicies = policies.filter((policy) => !!policy?.connections?.[connectionName]);
    if (connectionPolicies.length === 0) {
        return [getExportLabelForConnection(connectionName)];
    }
    return [...new Set(connectionPolicies.map((policy) => getExportLabelForConnection(connectionName, policy)))];
}

function isIntuitEnterpriseSuiteConnection(policy: OnyxEntry<PolicyConnectionsFields>): boolean {
    return !!policy?.connections?.quickbooksOnline?.config?.credentials?.scope?.includes(CONST.POLICY.CONNECTIONS.INTUIT_ENTERPRISE_SUITE_SCOPE);
}

/** The moment the QuickBooks Online refresh token stops working. Intuit restarts its 100-day lifetime on every refresh, so this only gets close on idle connections. */
function getQBORefreshTokenExpiryDate(policy: OnyxEntry<Policy>): Date | undefined {
    const refreshTokenExpiresAt = policy?.connections?.quickbooksOnline?.config?.credentials?.refreshTokenExpiresAt;
    if (!refreshTokenExpiresAt) {
        return undefined;
    }
    return fromUnixTime(refreshTokenExpiresAt);
}

/**
 * Whether the QuickBooks Online refresh token expires within the warning window or already has, so the workspace should ask its admins to reconnect
 * before exports start failing. A connection that already reports an authentication error is excluded since it shows the reconnect error state instead.
 */
function getQBORefreshTokenExpiryStatus(policy: OnyxEntry<Policy>, now: Date = new Date()): ValueOf<typeof CONST.POLICY.CONNECTIONS.QBO_REFRESH_TOKEN_EXPIRY_STATUS> | undefined {
    const expiryDate = getQBORefreshTokenExpiryDate(policy);
    if (!expiryDate || policy?.connections?.quickbooksOnline?.lastSync?.isAuthenticationError === true) {
        return undefined;
    }
    if (expiryDate.getTime() <= now.getTime()) {
        return CONST.POLICY.CONNECTIONS.QBO_REFRESH_TOKEN_EXPIRY_STATUS.EXPIRED;
    }
    if (differenceInCalendarDays(expiryDate, now) <= CONST.POLICY.CONNECTIONS.QBO_REFRESH_TOKEN_EXPIRY_WARNING_DAYS) {
        return CONST.POLICY.CONNECTIONS.QBO_REFRESH_TOKEN_EXPIRY_STATUS.EXPIRING_SOON;
    }
    return undefined;
}

function isQBORefreshTokenExpiringSoon(policy: OnyxEntry<Policy>, now: Date = new Date()): boolean {
    return !!getQBORefreshTokenExpiryStatus(policy, now);
}

function getQuickbooksOnlineIntegrationName(policy: OnyxEntry<Policy>, translate: LocaleContextProps['translate']): string {
    return translate(isIntuitEnterpriseSuiteConnection(policy) ? 'workspace.accounting.intuitEnterpriseSuite' : 'workspace.accounting.qbo');
}

function getAccountingIntegrationDisplayName(policy: OnyxEntry<Policy>, connectionName: PolicyConnectionName, translate: LocaleContextProps['translate']): string {
    if (connectionName === CONST.POLICY.CONNECTIONS.NAME.QBO) {
        return getQuickbooksOnlineIntegrationName(policy, translate);
    }
    return CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName];
}

function getStandardExportTemplateDisplayName(templateName: string): string {
    return isStandardExportTemplate(templateName) ? STANDARD_EXPORT_TEMPLATE_NAME_MAPPING[templateName] : templateName;
}

/** Whether the given template ID belongs to one of the standard (i.e. not user-defined) export templates */
function isStandardExportTemplate(templateName: string): templateName is keyof typeof STANDARD_EXPORT_TEMPLATE_NAME_MAPPING {
    return hasOwnKey(STANDARD_EXPORT_TEMPLATE_NAME_MAPPING, templateName);
}

/** Whether the given export label, as sent by the backend on an export report action, belongs to one of the standard (i.e. not user-defined) export templates */
function isStandardExportTemplateLabel(label: string): boolean {
    return STANDARD_EXPORT_TEMPLATE_LABELS.has(label);
}

export {
    EXPORT_TEMPLATE_SEARCH_PREFIX,
    getExportTemplateSearchValue,
    getExportedToDisplayName,
    getExportedToPickerValue,
    isAccountingConnectionAvailable,
    isOnboardingAccountingConnector,
    getAccountingIntegrationDisplayName,
    getConnectionNameFromExportLabel,
    getConnectionNameFromRouteParam,
    getExportLabelForConnection,
    getExportLabelsForConnection,
    getQBORefreshTokenExpiryDate,
    getQBORefreshTokenExpiryStatus,
    getQuickbooksOnlineIntegrationName,
    getRouteParamForConnection,
    getStandardExportTemplateDisplayName,
    isStandardExportTemplate,
    isStandardExportTemplateLabel,
    isIntuitEnterpriseSuiteConnection,
    isQBORefreshTokenExpiringSoon,
};
