/**
 * Which accounting integration is connected, whether it is syncing, and who exports.
 * Extracted from PolicyUtils/index.ts to keep that file smaller.
 */

import type {LocaleContextProps} from '@components/LocaleContextProvider';

import {isAuthenticationError, isConnectionUnverified} from '@libs/actions/connections';

import CONST from '@src/CONST';
import type {OnyxInputOrEntry, Policy} from '@src/types/onyx';
import type {ConnectionName, Connections, PolicyConnectionsFields, PolicyConnectionSyncProgress} from '@src/types/onyx/Policy';

import type {OnyxEntry} from 'react-native-onyx';
import type {TupleToUnion, ValueOf} from 'type-fest';

import {CONST as COMMON_CONST} from 'expensify-common';

type AccountingConnectionName = TupleToUnion<typeof CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES>;

// Auth can choose legacy connections too, even when the manual export API cannot retry them.
const NETSUITE_QUICK_START = 'netsuiteQuickStart';
const autoExportConnectionNames = new Set<string>([
    CONST.POLICY.CONNECTIONS.NAME.NETSUITE,
    NETSUITE_QUICK_START,
    CONST.POLICY.CONNECTIONS.NAME.QBD,
    CONST.POLICY.CONNECTIONS.NAME.QBO,
    CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT,
    CONST.POLICY.CONNECTIONS.NAME.DUALENTRY,
    CONST.POLICY.CONNECTIONS.NAME.RILLET,
    CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE,
    CONST.POLICY.CONNECTIONS.NAME.ODOO,
    CONST.POLICY.CONNECTIONS.NAME.DIGITS,
    CONST.POLICY.CONNECTIONS.NAME.COUNT,
    CONST.POLICY.CONNECTIONS.NAME.XERO,
    CONST.POLICY.CONNECTIONS.NAME.CERTINIA,
    CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS,
]);

function getUberConnectionErrorDirectlyFromPolicy(policy: OnyxEntry<Policy>) {
    const receiptUber = policy?.receiptPartners?.uber;

    return !!receiptUber?.error;
}

/**
 * Whether the policy has active accounting integration connections.
 * `getCurrentConnectionName` only returns connections supported in NewDot.
 * `hasSupportedOnlyOnOldDotIntegration` detects connections that are supported only on OldDot.
 */
function hasAccountingConnections(policy: OnyxEntry<Policy>) {
    return !!getCurrentConnectionName(policy) || hasSupportedOnlyOnOldDotIntegration(policy);
}

function hasAccountingFeatureConnection(policy: OnyxEntry<Policy>) {
    return hasAccountingConnections(policy) || hasUnsupportedIntegration(policy);
}

function getIntegrationLastSuccessfulDate(
    getLocalDateFromDatetime: LocaleContextProps['getLocalDateFromDatetime'],
    connection?: Connections[keyof Connections],
    connectionSyncProgress?: PolicyConnectionSyncProgress,
) {
    let syncSuccessfulDate;
    if (!connection) {
        return undefined;
    }
    // Only NetSuite stores its last successful sync as lastSyncDate; the other integrations keep it in lastSync
    if ('lastSyncDate' in connection && connection.lastSyncDate) {
        syncSuccessfulDate = connection.lastSyncDate;
    } else {
        syncSuccessfulDate = connection.lastSync?.successfulDate;
    }

    const connectionSyncTimeStamp = getLocalDateFromDatetime(connectionSyncProgress?.timestamp).toISOString();

    if (
        connectionSyncProgress?.stageInProgress === CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.JOB_DONE &&
        syncSuccessfulDate &&
        connectionSyncTimeStamp > getLocalDateFromDatetime(syncSuccessfulDate).toISOString()
    ) {
        syncSuccessfulDate = connectionSyncTimeStamp;
    }
    return syncSuccessfulDate;
}

function getAccountingConnectionNames(): AccountingConnectionName[] {
    return [...CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES];
}

function isAccountingConnectionName(connectionName?: string): connectionName is AccountingConnectionName {
    return connectionName !== undefined && getAccountingConnectionNames().some((accountingConnectionName) => accountingConnectionName === connectionName);
}

function getConnectedIntegration(policy: Policy | undefined, connectionNames: readonly ConnectionName[] = getAccountingConnectionNames()) {
    return connectionNames.find((integration) => !!policy?.connections?.[integration]);
}

function getValidConnectedIntegration(policy: PolicyConnectionsFields | undefined, connectionNames: readonly ConnectionName[] = getAccountingConnectionNames()) {
    return connectionNames.find((integration) => !!policy?.connections?.[integration] && !isConnectionUnverified(policy, integration));
}

function getAutoExportCompanyID(connectionName: string, connection: Connections[ConnectionName]): unknown {
    const {config} = connection;
    switch (connectionName) {
        case CONST.POLICY.CONNECTIONS.NAME.NETSUITE:
            return 'accountID' in connection ? connection.accountID : undefined;
        case CONST.POLICY.CONNECTIONS.NAME.QBO:
            return 'realmId' in config ? config.realmId : undefined;
        case CONST.POLICY.CONNECTIONS.NAME.DUALENTRY:
        case CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE:
        case CONST.POLICY.CONNECTIONS.NAME.ODOO:
            return 'subsidiaryID' in config ? config.subsidiaryID : undefined;
        case CONST.POLICY.CONNECTIONS.NAME.DIGITS: {
            const data = 'data' in connection ? connection.data : undefined;
            const company = data && typeof data === 'object' && 'company' in data ? data.company : undefined;
            return company && typeof company === 'object' && 'id' in company ? company.id : undefined;
        }
        case CONST.POLICY.CONNECTIONS.NAME.COUNT: {
            const data = 'data' in connection ? connection.data : undefined;
            const workspace: unknown = data && typeof data === 'object' && 'workspace' in data ? data.workspace : undefined;
            return workspace && typeof workspace === 'object' && 'id' in workspace ? workspace.id : undefined;
        }
        default: {
            const credentials = 'credentials' in config ? config.credentials : undefined;
            return credentials && typeof credentials === 'object' && 'companyID' in credentials ? credentials.companyID : undefined;
        }
    }
}

function isAutoExportEnabled(autoSync: unknown): boolean {
    if (!autoSync || typeof autoSync !== 'object' || !('enabled' in autoSync) || (autoSync.enabled !== true && autoSync.enabled !== 1)) {
        return false;
    }
    const syncOnly = 'syncOnly' in autoSync ? autoSync.syncOnly : undefined;
    return syncOnly == null || syncOnly === false || syncOnly === 0;
}

function getExportReadyIntegration(policy: OnyxEntry<Policy>): AccountingConnectionName | undefined {
    const eligibleConnectionNames = Object.entries<Connections[ConnectionName]>(policy?.connections ?? {})
        .filter(([name, connection]) => {
            const config = connection?.config;
            if (!autoExportConnectionNames.has(name) || !config || typeof config !== 'object' || !('autoSync' in config) || !isAutoExportEnabled(config.autoSync)) {
                return false;
            }
            if (name === CONST.POLICY.CONNECTIONS.NAME.QBD && (!('apiProvider' in config) || config.apiProvider !== CONST.QUICKBOOKS_DESKTOP_CONFIG.API_PROVIDER.CODAT)) {
                return false;
            }
            const companyID = getAutoExportCompanyID(name, connection);
            return typeof companyID === 'string' && companyID.length > 0;
        })
        .map(([name]) => name);

    // Auth selects the first eligible connection in lexical order. A broken or unsupported destination must not fall through to a different ledger.
    const [connectionName] = eligibleConnectionNames.sort();
    if (!isAccountingConnectionName(connectionName) || isConnectionUnverified(policy, connectionName) || isAuthenticationError(policy, connectionName)) {
        return undefined;
    }
    return connectionName;
}

function hasIntegrationAutoSync(policy: Policy | undefined, connectedIntegration?: ConnectionName) {
    if (!isAccountingConnectionName(connectedIntegration)) {
        return false;
    }

    return policy?.connections?.[connectedIntegration]?.config?.autoSync?.enabled ?? false;
}

function hasUnsupportedIntegration(policy: Policy | undefined) {
    // Unsupported integrations are not part of the Connections type, so connections are looked up by any name here.
    // Adding generic_indirect_connection to Policy.connections reaches 6 files, including the Home time-sensitive selector and the copy-policy flow, so it is a separate change.
    const connections: Record<string, unknown> | undefined = policy?.connections;
    return Object.values(CONST.POLICY.CONNECTIONS.UNSUPPORTED_NAMES).some((integration) => !!connections?.[integration]);
}

function hasSupportedOnlyOnOldDotIntegration(policy: Policy | undefined) {
    // OldDot-only integrations are not part of the Connections type, so connections are looked up by any name here
    const connections: Record<string, unknown> | undefined = policy?.connections;
    return Object.values(CONST.POLICY.CONNECTIONS.SUPPORTED_ONLY_ON_OLDDOT as Record<string, string>).some((integration) => !!connections?.[integration]);
}

function getCurrentConnectionName(policy: Policy | undefined): string | undefined {
    const accountingIntegrations = getAccountingConnectionNames();
    const connectionKey = accountingIntegrations.find((integration) => !!policy?.connections?.[integration]);
    return connectionKey ? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionKey] : undefined;
}

function isPreferredExporter(policy: Policy, currentUserLogin: string) {
    const exporters = getConnectionExporters(policy);

    return exporters.some((exporter) => exporter && exporter === currentUserLogin);
}

/**
 * Returns an array of connection exporters from the policy's accounting integrations
 */
function getConnectionExporters(policy: OnyxInputOrEntry<Policy>): Array<string | undefined> {
    return [
        policy?.connections?.intacct?.config?.export?.exporter,
        policy?.connections?.quickbooksDesktop?.config?.export?.exporter,
        policy?.connections?.quickbooksOnline?.config?.export?.exporter,
        policy?.connections?.xero?.config?.export?.exporter,
        policy?.connections?.netsuite?.options?.config?.exporter,
        policy?.connections?.rillet?.config?.export?.exporter,
        policy?.connections?.dualEntry?.config?.export?.exporter,
        policy?.connections?.campfire?.config?.export?.exporter,
        policy?.connections?.digits?.config?.export?.exporter,
        policy?.connections?.financialforce?.config?.export?.exporter,
        policy?.connections?.businessCentral?.config?.export?.exporter,
        policy?.connections?.zohoBooks?.config?.export?.exporter,
        policy?.connections?.odoo?.config?.export?.exporter,
        policy?.connections?.count?.config?.export?.exporter,
    ];
}

/**
 * The accounting method configured on a connection. Each integration keeps it somewhere different, and a connection
 * without one reads as accrual, the same default the backend's export rules use.
 */
function getIntegrationAccountingMethod(policy: Policy | undefined, connectedIntegration?: ConnectionName): ValueOf<typeof COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD> {
    const connections = policy?.connections;
    const accrual = COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL;

    switch (connectedIntegration) {
        case CONST.POLICY.CONNECTIONS.NAME.NETSUITE:
            return connections?.netsuite?.options?.config?.accountingMethod ?? accrual;
        case CONST.POLICY.CONNECTIONS.NAME.QBO:
            return connections?.quickbooksOnline?.config?.accountingMethod ?? accrual;
        case CONST.POLICY.CONNECTIONS.NAME.QBD:
            return connections?.quickbooksDesktop?.config?.export?.accountingMethod ?? accrual;
        case CONST.POLICY.CONNECTIONS.NAME.XERO:
            return connections?.xero?.config?.export?.accountingMethod ?? accrual;
        case CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT:
            return connections?.intacct?.config?.export?.accountingMethod ?? accrual;
        case CONST.POLICY.CONNECTIONS.NAME.RILLET:
            return connections?.rillet?.config?.export?.accountingMethod ?? accrual;
        case CONST.POLICY.CONNECTIONS.NAME.DUALENTRY:
            return connections?.dualEntry?.config?.export?.accountingMethod ?? accrual;
        case CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE:
            return connections?.campfire?.config?.export?.accountingMethod ?? accrual;
        case CONST.POLICY.CONNECTIONS.NAME.COUNT:
            return connections?.count?.config?.export?.accountingMethod ?? accrual;
        case CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL:
            return connections?.businessCentral?.config?.export?.accountingMethod ?? accrual;
        case CONST.POLICY.CONNECTIONS.NAME.ODOO:
            return connections?.odoo?.config?.export?.accountingMethod ?? accrual;
        default:
            return accrual;
    }
}

type ConnectPageConnectionName = TupleToUnion<typeof CONST.POLICY.CONNECTIONS.CONNECT_PAGE_CONNECTION_NAMES>;

/** Whether connecting this integration starts on the connect page instead of its setup flow */
function isConnectPageConnectionName(connectionName: string | undefined): connectionName is ConnectPageConnectionName {
    return (CONST.POLICY.CONNECTIONS.CONNECT_PAGE_CONNECTION_NAMES as readonly string[]).includes(connectionName ?? '');
}

export {
    getAccountingConnectionNames,
    isConnectPageConnectionName,
    getUberConnectionErrorDirectlyFromPolicy,
    hasAccountingConnections,
    hasAccountingFeatureConnection,
    getIntegrationLastSuccessfulDate,
    getConnectedIntegration,
    getValidConnectedIntegration,
    getExportReadyIntegration,
    hasIntegrationAutoSync,
    hasSupportedOnlyOnOldDotIntegration,
    getCurrentConnectionName,
    isPreferredExporter,
    getConnectionExporters,
    getIntegrationAccountingMethod,
};
export type {ConnectPageConnectionName};
