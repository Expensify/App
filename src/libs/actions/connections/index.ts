import * as API from '@libs/API';
import type {RemovePolicyConnectionParams, SyncPolicyToQuickbooksDesktopParams, UpdateManyPolicyConnectionConfigurationsParams} from '@libs/API/parameters';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import * as ErrorUtils from '@libs/ErrorUtils';
import {isMergeConnectionName} from '@libs/merge/MergeUtils';
import type {MergeConnectionName} from '@libs/merge/MergeUtils';
import {isCollectPolicy} from '@libs/PolicyUtils/policyType';

import type {OnboardingTaskCompletionOnyxData} from '@userActions/withReviewWorkspaceSettingsTaskData';
import withReviewWorkspaceSettingsTaskData from '@userActions/withReviewWorkspaceSettingsTaskData';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ConnectionName, Connections, MergeConnectionLastSync, PolicyConnectionName, PolicyConnectionsFields, PolicyConnectionSyncProgress} from '@src/types/onyx/Policy';
import type Policy from '@src/types/onyx/Policy';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {NullishDeep, OnyxEntry, OnyxUpdate} from 'react-native-onyx';

import {differenceInMinutes, isValid, parseISO} from 'date-fns';
import Onyx from 'react-native-onyx';

import {MERGE_INITIAL_SYNC_MODAL_SHOWN_KEYS, syncMerge} from './merge';

type ConnectionNameExceptNetSuite = Exclude<ConnectionName, typeof CONST.POLICY.CONNECTIONS.NAME.NETSUITE>;

function removePolicyConnection(policy: Policy, connectionName: PolicyConnectionName, reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {}) {
    const policyID = policy.id;
    const workspaceAccountID = policy?.policyAccountID ?? CONST.DEFAULT_NUMBER_ID;

    const optimisticData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.POLICY
            | typeof ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS
            | typeof ONYXKEYS.COLLECTION.EXPENSIFY_CARD_CONTINUOUS_RECONCILIATION_CONNECTION
            | typeof ONYXKEYS.COLLECTION.EXPENSIFY_CARD_USE_CONTINUOUS_RECONCILIATION
            | typeof ONYXKEYS.COLLECTION.TRAVEL_BILLING_CONTINUOUS_RECONCILIATION_CONNECTION
            | typeof ONYXKEYS.COLLECTION.TRAVEL_BILLING_USE_CONTINUOUS_RECONCILIATION
            | typeof ONYXKEYS.COLLECTION.POLICY_MERGE_HR_INITIAL_SYNC_MODAL_SHOWN
            | typeof ONYXKEYS.COLLECTION.POLICY_MERGE_ATS_INITIAL_SYNC_MODAL_SHOWN
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [connectionName]: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${policyID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_CONTINUOUS_RECONCILIATION_CONNECTION}${workspaceAccountID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.EXPENSIFY_CARD_USE_CONTINUOUS_RECONCILIATION}${workspaceAccountID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRAVEL_BILLING_CONTINUOUS_RECONCILIATION_CONNECTION}${workspaceAccountID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRAVEL_BILLING_USE_CONTINUOUS_RECONCILIATION}${workspaceAccountID}`,
            value: null,
        },
    ];

    if (isMergeConnectionName(connectionName)) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${MERGE_INITIAL_SYNC_MODAL_SHOWN_KEYS[connectionName]}${policyID}`,
            value: null,
        });

        // A retry clears the error an earlier failed removal left behind
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {errorFields: {[CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED]: null}},
        });
    }

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [];
    const supportedConnections: PolicyConnectionName[] = [CONST.POLICY.CONNECTIONS.NAME.QBO, CONST.POLICY.CONNECTIONS.NAME.XERO];

    if (isCollectPolicy(policy) && supportedConnections.includes(connectionName)) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                areReportFieldsEnabled: false,
                pendingFields: {
                    areReportFieldsEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        });

        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                pendingFields: {
                    areReportFieldsEnabled: null,
                },
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                areReportFieldsEnabled: policy?.areReportFieldsEnabled,
                pendingFields: {
                    areReportFieldsEnabled: null,
                },
            },
        });
    }

    // Web-E keeps a Merge connection when it can't delete the Linked Account, so a failed removal must bring it back and say so.
    // A pending marker belongs to the copy that set it, whose own success or failure data settles it, so the restore leaves it out.
    const previousConnection = policy.connections?.[connectionName];
    if (isMergeConnectionName(connectionName) && previousConnection) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {[connectionName]: {...previousConnection, config: {...previousConnection.config, pendingFields: null}}},
                errorFields: {[CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED]: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
            },
        });
    }

    const parameters: RemovePolicyConnectionParams = {
        policyID,
        connectionName,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };
    API.write(WRITE_COMMANDS.REMOVE_POLICY_CONNECTION, parameters, withReviewWorkspaceSettingsTaskData({optimisticData, successData, failureData}, reviewWorkspaceSettingsTaskData));
}

/**
 * This method returns read command and stage in progress for a given policy connection.
 */
function getSyncConnectionParameters(connectionName: PolicyConnectionName) {
    switch (connectionName) {
        case CONST.POLICY.CONNECTIONS.NAME.QBO: {
            return {readCommand: READ_COMMANDS.SYNC_POLICY_TO_QUICKBOOKS_ONLINE, stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.STARTING_IMPORT_QBO};
        }
        case CONST.POLICY.CONNECTIONS.NAME.XERO: {
            return {readCommand: READ_COMMANDS.SYNC_POLICY_TO_XERO, stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.STARTING_IMPORT_XERO};
        }
        case CONST.POLICY.CONNECTIONS.NAME.NETSUITE: {
            return {readCommand: READ_COMMANDS.SYNC_POLICY_TO_NETSUITE, stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.NETSUITE_SYNC_CONNECTION};
        }
        case CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT: {
            return {readCommand: READ_COMMANDS.SYNC_POLICY_TO_SAGE_INTACCT, stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.SAGE_INTACCT_SYNC_CHECK_CONNECTION};
        }
        case CONST.POLICY.CONNECTIONS.NAME.QBD: {
            return {readCommand: READ_COMMANDS.SYNC_POLICY_TO_QUICKBOOKS_DESKTOP, stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.STARTING_IMPORT_QBD};
        }
        case CONST.POLICY.CONNECTIONS.NAME.GUSTO: {
            return {readCommand: READ_COMMANDS.SYNC_POLICY_TO_GUSTO, stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.GUSTO_SYNC_TITLE};
        }
        case CONST.POLICY.CONNECTIONS.NAME.ZENEFITS: {
            return {readCommand: READ_COMMANDS.SYNC_POLICY_TO_ZENEFITS, stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.ZENEFITS_SYNC_TITLE};
        }
        case CONST.POLICY.CONNECTIONS.NAME.CERTINIA: {
            return {readCommand: READ_COMMANDS.SYNC_POLICY_TO_FINANCIAL_FORCE, stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.FINANCIAL_FORCE_SYNC_TITLE};
        }
        case CONST.POLICY.CONNECTIONS.NAME.RILLET: {
            return {readCommand: READ_COMMANDS.SYNC_POLICY_TO_RILLET, stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.RILLET_SYNC_CONNECTION};
        }
        case CONST.POLICY.CONNECTIONS.NAME.DUALENTRY: {
            return {readCommand: READ_COMMANDS.SYNC_POLICY_TO_DUALENTRY, stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.DUALENTRY_SYNC_CONNECTION};
        }
        case CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE: {
            return {readCommand: READ_COMMANDS.SYNC_POLICY_TO_CAMPFIRE, stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.CAMPFIRE_SYNC_CONNECTION};
        }
        case CONST.POLICY.CONNECTIONS.NAME.DIGITS: {
            return {readCommand: READ_COMMANDS.SYNC_POLICY_TO_DIGITS, stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.DIGITS_SYNC_CONNECTION};
        }
        case CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS: {
            return {readCommand: READ_COMMANDS.SYNC_POLICY_TO_ZOHO_BOOKS, stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.ZOHO_BOOKS_SYNC_CONNECTION};
        }
        case CONST.POLICY.CONNECTIONS.NAME.ODOO: {
            return {readCommand: READ_COMMANDS.SYNC_POLICY_TO_ODOO, stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.ODOO_SYNC_CONNECTION};
        }
        case CONST.POLICY.CONNECTIONS.NAME.COUNT: {
            return {readCommand: READ_COMMANDS.SYNC_POLICY_TO_COUNT, stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.COUNT_SYNC_CONNECTION};
        }
        case CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL: {
            return {
                readCommand: READ_COMMANDS.SYNC_POLICY_TO_BUSINESS_CENTRAL,
                stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.BUSINESS_CENTRAL_SYNC_CONNECTION,
            };
        }
        default:
            return undefined;
    }
}

/**
 * This method helps in syncing policy to the connected integration.
 *
 * @param policy - Policy for which the sync is needed
 * @param connectionName - Name of the connection
 * @param forceDataRefresh - If true, it will trigger a full data refresh
 */
function syncConnection(policy: Policy | undefined, connectionName: PolicyConnectionName | undefined, forceDataRefresh = false) {
    if (!connectionName || !policy) {
        return;
    }
    const policyID = policy.id;

    if (isMergeConnectionName(connectionName)) {
        syncMerge(policy, connectionName);
        return;
    }

    const syncConnectionData = getSyncConnectionParameters(connectionName);

    if (!syncConnectionData) {
        return;
    }
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${policyID}`,
            value: {
                stageInProgress: syncConnectionData?.stageInProgress,
                connectionName,
                timestamp: new Date().toISOString(),
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${policyID}`,
            value: null,
        },
    ];

    const parameters: SyncPolicyToQuickbooksDesktopParams = {
        policyID,
        idempotencyKey: policyID,
    };

    if (connectionName === CONST.POLICY.CONNECTIONS.NAME.QBD) {
        parameters.forceDataRefresh = forceDataRefresh;
    }

    API.read(syncConnectionData.readCommand, parameters, {
        optimisticData,
        failureData,
    });
}

function updateManyPolicyConnectionConfigs<TConnectionName extends ConnectionNameExceptNetSuite, TConfigUpdate extends Partial<Connections[TConnectionName]['config']>>(
    policyID: string | undefined,
    connectionName: TConnectionName,
    configUpdate: TConfigUpdate,
    configCurrentData: TConfigUpdate,
) {
    if (!policyID) {
        return;
    }
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [connectionName]: {
                        config: {
                            ...configUpdate,
                            pendingFields: Object.fromEntries(Object.keys(configUpdate).map((settingName) => [settingName, CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE])),
                            errorFields: Object.fromEntries(Object.keys(configUpdate).map((settingName) => [settingName, null])),
                        },
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [connectionName]: {
                        config: {
                            ...configCurrentData,
                            pendingFields: Object.fromEntries(Object.keys(configUpdate).map((settingName) => [settingName, null])),
                            errorFields: Object.fromEntries(
                                Object.keys(configUpdate).map((settingName) => [settingName, ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')]),
                            ),
                        },
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [connectionName]: {
                        config: {
                            pendingFields: Object.fromEntries(Object.keys(configUpdate).map((settingName) => [settingName, null])),
                            errorFields: Object.fromEntries(Object.keys(configUpdate).map((settingName) => [settingName, null])),
                        },
                    },
                },
            },
        },
    ];

    const parameters: UpdateManyPolicyConnectionConfigurationsParams = {
        policyID,
        connectionName,
        configUpdate: JSON.stringify(configUpdate),
        idempotencyKey: Object.keys(configUpdate).join(','),
    };
    API.write(WRITE_COMMANDS.UPDATE_MANY_POLICY_CONNECTION_CONFIGS, parameters, {optimisticData, failureData, successData});
}

function hasSynchronizationErrorMessage(policy: OnyxEntry<Policy>, connectionName: PolicyConnectionName, isSyncInProgress: boolean): boolean {
    const connection = policy?.connections?.[connectionName];

    if (isSyncInProgress || isEmptyObject(connection?.lastSync) || connection?.lastSync?.isSuccessful !== false || !connection?.lastSync?.errorDate) {
        return false;
    }
    return true;
}

function isAuthenticationError(policy: OnyxEntry<Policy>, connectionName: PolicyConnectionName) {
    const connection = policy?.connections?.[connectionName];
    return connection?.lastSync?.isAuthenticationError === true;
}

function isConnectionUnverified(policy: OnyxEntry<PolicyConnectionsFields>, connectionName: PolicyConnectionName): boolean {
    // A verified connection is one that has been successfully synced at least once
    // We'll always err on the side of considering a connection as verified connected even if we can't find a lastSync property saying as such
    // i.e. this is a property that is explicitly set to false, not just missing
    if (connectionName === CONST.POLICY.CONNECTIONS.NAME.NETSUITE) {
        return !(policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]?.verified ?? true);
    }

    // Certinia is considered verified once the Salesforce instance is linked (same signal we persist client-side post-OAuth)
    if (connectionName === CONST.POLICY.CONNECTIONS.NAME.CERTINIA) {
        return !policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.CERTINIA]?.config?.credentials?.enterpriseUrl;
    }

    // If the connection has no lastSync property, we'll consider it unverified
    if (isEmptyObject(policy?.connections?.[connectionName]?.lastSync)) {
        return true;
    }

    return !(policy?.connections?.[connectionName]?.lastSync?.isConnected ?? true);
}

/**
 * Determines whether to use updateNetSuiteTokens (preserves config) or connectPolicyToNetSuite (full init)
 * based on the connection's authentication and verification state.
 */
function shouldUseUpdateNetSuiteTokens(policy: OnyxEntry<Policy>): boolean {
    return isAuthenticationError(policy, CONST.POLICY.CONNECTIONS.NAME.NETSUITE) && !isConnectionUnverified(policy, CONST.POLICY.CONNECTIONS.NAME.NETSUITE);
}

function setConnectionError(policyID: string, connectionName: PolicyConnectionName, errorMessage?: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        connections: {
            [connectionName]: {
                lastSync: {
                    isSuccessful: false,
                    isConnected: false,
                    errorDate: new Date().toISOString(),
                    errorMessage,
                },
            },
        },
    });
}

/** Returns the sync state a Merge copy starts with: the source's, without its last sync date and without a sync that is only running for the source. */
function getCopiedMergeLastSync(lastSync: MergeConnectionLastSync | undefined): MergeConnectionLastSync | undefined {
    if (!lastSync) {
        return undefined;
    }
    return {
        ...lastSync,
        successfulDate: undefined,
        syncStatus: lastSync.syncStatus === CONST.MERGE.SYNC_STATUS.SYNCING ? CONST.MERGE.SYNC_STATUS.DONE : lastSync.syncStatus,
    };
}

/**
 * Marks a copied connection as unconfirmed. The Connections page keeps it busy, with no setup link or config rows, so no setup write can be queued behind a copy that may still fail.
 */
const COPY_PENDING_FIELDS = {integration: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD} as const;

/**
 * Returns the connection a copy gives the target, the way the server builds it: the shared Linked Account and its provider catalogs, with no setup
 * chosen yet, so the Connections page shows it as needing setup.
 */
function getCopiedMergeSetup<TIntegration extends string>(source: {config?: {integration: TIntegration; accountID?: string}; lastSync?: MergeConnectionLastSync} | undefined) {
    if (!source?.config?.accountID) {
        return undefined;
    }
    return {
        config: {
            integration: source.config.integration,
            accountID: source.config.accountID,
            approvalMode: CONST.MERGE.APPROVAL_MODE.BASIC,
            finalApprover: '',
            pendingFields: COPY_PENDING_FIELDS,
        },
        lastSync: getCopiedMergeLastSync(source.lastSync),
    };
}

function getCopiedMergeConnections(connectionName: MergeConnectionName, sourceConnections: Policy['connections']): NullishDeep<Connections> | undefined {
    if (connectionName === CONST.POLICY.CONNECTIONS.NAME.MERGE_HR) {
        const source = sourceConnections?.[connectionName];
        const setup = getCopiedMergeSetup(source);
        if (!setup) {
            return undefined;
        }
        return {[connectionName]: {...setup, data: {groups: source?.data?.groups, allGroupIDs: source?.data?.allGroupIDs}}};
    }
    const source = sourceConnections?.[connectionName];
    const setup = getCopiedMergeSetup(source);
    if (!setup) {
        return undefined;
    }
    return {[connectionName]: {...setup, config: {...setup.config, approverField: null}, data: {tags: source?.data?.tags, stages: source?.data?.stages, offices: source?.data?.offices}}};
}

function copyExistingPolicyConnection(connectedPolicyID: string, targetPolicyID: string, connectionName: ConnectionName, sourceConnections?: Policy['connections']) {
    let stageInProgress;
    switch (connectionName) {
        case CONST.POLICY.CONNECTIONS.NAME.NETSUITE:
            stageInProgress = CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.NETSUITE_SYNC_CONNECTION;
            break;
        case CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT:
            stageInProgress = CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.SAGE_INTACCT_SYNC_CHECK_CONNECTION;
            break;
        case CONST.POLICY.CONNECTIONS.NAME.QBD:
            stageInProgress = CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.STARTING_IMPORT_QBD;
            break;
        case CONST.POLICY.CONNECTIONS.NAME.CERTINIA:
            stageInProgress = CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.FINANCIAL_FORCE_SYNC_TITLE;
            break;
        case CONST.POLICY.CONNECTIONS.NAME.RILLET:
            stageInProgress = CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.RILLET_SYNC_CONNECTION;
            break;
        case CONST.POLICY.CONNECTIONS.NAME.DUALENTRY:
            stageInProgress = CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.DUALENTRY_SYNC_CONNECTION;
            break;
        case CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE:
            stageInProgress = CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.CAMPFIRE_SYNC_CONNECTION;
            break;
        case CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS:
            stageInProgress = CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.ZOHO_BOOKS_SYNC_CONNECTION;
            break;
        case CONST.POLICY.CONNECTIONS.NAME.DIGITS:
            stageInProgress = CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.DIGITS_SYNC_CONNECTION;
            break;
        case CONST.POLICY.CONNECTIONS.NAME.ODOO:
            stageInProgress = CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.ODOO_SYNC_CONNECTION;
            break;
        case CONST.POLICY.CONNECTIONS.NAME.COUNT:
            stageInProgress = CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.COUNT_SYNC_CONNECTION;
            break;
        default:
            stageInProgress = null;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS> | OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [];

    // A Merge copy has no sync to show progress for. The target gets its copied connection up front, which keeps the provider from being offered again before the server answers.
    const copiedMergeConnections = isMergeConnectionName(connectionName) ? getCopiedMergeConnections(connectionName, sourceConnections) : undefined;
    if (isMergeConnectionName(connectionName) && copiedMergeConnections) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${targetPolicyID}`,
            value: {
                connections: copiedMergeConnections,
                errorFields: {[CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED]: null},
            },
        });
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${targetPolicyID}`,
            value: {connections: {[connectionName]: {config: {pendingFields: {integration: null}}}}},
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${targetPolicyID}`,
            value: {
                connections: {[connectionName]: null},
                errorFields: {[CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED]: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
            },
        });
    } else {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${targetPolicyID}`,
            value: {
                stageInProgress,
                connectionName,
                timestamp: new Date().toISOString(),
            },
        });
    }

    API.write(
        WRITE_COMMANDS.COPY_EXISTING_POLICY_CONNECTION,
        {
            policyID: connectedPolicyID,
            targetPolicyID,
            connectionName,
        },
        {optimisticData, successData, failureData},
    );
}

function isConnectionInProgress(connectionSyncProgress: OnyxEntry<PolicyConnectionSyncProgress>, policy?: OnyxEntry<Policy>, connectionName?: PolicyConnectionName): boolean {
    if (!policy || !connectionSyncProgress) {
        return false;
    }

    const qboConnection = policy?.connections?.quickbooksOnline;

    const lastSyncProgressDate = parseISO(connectionSyncProgress?.timestamp ?? '');
    return (
        ((!connectionName || connectionSyncProgress.connectionName === connectionName) &&
            !!connectionSyncProgress?.stageInProgress &&
            (connectionSyncProgress.stageInProgress !== CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.JOB_DONE || !policy?.connections?.[connectionSyncProgress.connectionName]) &&
            isValid(lastSyncProgressDate) &&
            differenceInMinutes(new Date(), lastSyncProgressDate) < CONST.POLICY.CONNECTIONS.SYNC_STAGE_TIMEOUT_MINUTES) ||
        // QBO can be in its initial sync even when the progress record belongs to another connection.
        ((!connectionName || connectionName === CONST.POLICY.CONNECTIONS.NAME.QBO) && !!qboConnection && !qboConnection?.data && !!qboConnection?.config?.credentials)
    );
}

export type {ConnectionNameExceptNetSuite};

export {
    removePolicyConnection,
    updateManyPolicyConnectionConfigs,
    isAuthenticationError,
    syncConnection,
    copyExistingPolicyConnection,
    isConnectionUnverified,
    isConnectionInProgress,
    hasSynchronizationErrorMessage,
    setConnectionError,
    shouldUseUpdateNetSuiteTokens,
};
