import CONST from '@src/CONST';
import type {Connections, PolicyConnectionName} from '@src/types/onyx/Policy';

/**
 * Helpers for Expensify Card continuous reconciliation liability account selection and waiting-settlement checks.
 */
import type {OnyxEntry} from 'react-native-onyx';

type ReconciliationLiabilityAccount = {
    id: string;
    name: string;
};

type LiabilityAccountPickerConnectionName = typeof CONST.POLICY.CONNECTIONS.NAME.QBO | typeof CONST.POLICY.CONNECTIONS.NAME.XERO | typeof CONST.POLICY.CONNECTIONS.NAME.NETSUITE;

function isLiabilityAccountPickerConnection(connectionName: PolicyConnectionName | undefined): connectionName is LiabilityAccountPickerConnectionName {
    return connectionName === CONST.POLICY.CONNECTIONS.NAME.QBO || connectionName === CONST.POLICY.CONNECTIONS.NAME.XERO || connectionName === CONST.POLICY.CONNECTIONS.NAME.NETSUITE;
}

function isUSDAccount(currency?: string): boolean {
    return !currency || currency.toUpperCase() === CONST.CURRENCY.USD;
}

function getConnectionLiabilityAccountsForReconciliation(connections: OnyxEntry<Partial<Connections>>, connectionName: PolicyConnectionName | undefined): ReconciliationLiabilityAccount[] {
    if (!connections || !connectionName) {
        return [];
    }

    switch (connectionName) {
        case CONST.POLICY.CONNECTIONS.NAME.QBO:
            return (connections.quickbooksOnline?.data?.creditCards ?? []).filter((account) => isUSDAccount(account.currency)).map(({id, name}) => ({id, name}));
        case CONST.POLICY.CONNECTIONS.NAME.XERO:
            return (connections.xero?.data?.bankAccounts ?? []).filter((account) => isUSDAccount(account.currency)).map(({id, name}) => ({id, name}));
        case CONST.POLICY.CONNECTIONS.NAME.NETSUITE:
            return (connections.netsuite?.options?.data?.payableList ?? [])
                .filter(
                    (account) =>
                        (account.type === CONST.NETSUITE_ACCOUNT_TYPE.CREDIT_CARD || account.type === CONST.NETSUITE_ACCOUNT_TYPE.OTHER_CURRENT_LIABILITY) && isUSDAccount(account.currency),
                )
                .map(({id, name}) => ({id, name}));
        default:
            return [];
    }
}

function getWaitingSettlementsCount(connections: OnyxEntry<Partial<Connections>>, connectionName: PolicyConnectionName | undefined): number {
    if (!connections || !connectionName) {
        return 0;
    }

    let data: {pendingSettlementCount?: number; pendingSettlementCounts?: Record<string, number>} | undefined;
    switch (connectionName) {
        case CONST.POLICY.CONNECTIONS.NAME.QBO:
            data = connections.quickbooksOnline?.data;
            break;
        case CONST.POLICY.CONNECTIONS.NAME.XERO:
            data = connections.xero?.data;
            break;
        case CONST.POLICY.CONNECTIONS.NAME.NETSUITE:
            data = connections.netsuite?.data ?? connections.netsuite?.options?.data;
            break;
        default:
            return 0;
    }

    const streamCount = data?.pendingSettlementCounts?.card ?? data?.pendingSettlementCounts?.US_USD;
    if (typeof streamCount === 'number' && streamCount > 0) {
        return streamCount;
    }
    return typeof data?.pendingSettlementCount === 'number' && data.pendingSettlementCount > 0 ? data.pendingSettlementCount : 0;
}

function didLastReconciliationSyncFail(connections: OnyxEntry<Partial<Connections>>, connectionName: PolicyConnectionName | undefined): boolean {
    if (!connections || !connectionName) {
        return false;
    }

    let lastSync;
    switch (connectionName) {
        case CONST.POLICY.CONNECTIONS.NAME.QBO:
            lastSync = connections.quickbooksOnline?.lastSync;
            break;
        case CONST.POLICY.CONNECTIONS.NAME.XERO:
            lastSync = connections.xero?.lastSync;
            break;
        case CONST.POLICY.CONNECTIONS.NAME.NETSUITE:
            lastSync = connections.netsuite?.lastSync;
            break;
        default:
            return false;
    }

    return lastSync?.isSuccessful === false || !!lastSync?.errorMessage;
}

function canChangeReconciliationLiabilityAccount(connections: OnyxEntry<Partial<Connections>>, connectionName: PolicyConnectionName | undefined): boolean {
    const waitingCount = getWaitingSettlementsCount(connections, connectionName);
    return waitingCount === 0 || didLastReconciliationSyncFail(connections, connectionName);
}

export {
    isLiabilityAccountPickerConnection,
    getConnectionLiabilityAccountsForReconciliation,
    getWaitingSettlementsCount,
    didLastReconciliationSyncFail,
    canChangeReconciliationLiabilityAccount,
};
export type {ReconciliationLiabilityAccount};
