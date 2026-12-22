/**
 * Finds the other workspaces whose Merge connection can be copied, so several workspaces share one Linked Account and
 * Merge bills it once.
 */
import type {MergeConnectionName} from '@libs/merge/MergeUtils';
import {canRoleWriteAccounting, isArchivedOrPendingDeletePolicy} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import type Policy from '@src/types/onyx/Policy';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

type ReusableMergePolicy = {
    policyID: string;
    policyName: string;

    /** The workspace's avatar, so workspaces with the same name or provider can be told apart */
    avatarURL?: string;

    /** The workspace's connection to this provider, which a copy to another workspace starts from */
    connections: Policy['connections'];

    /** When the workspace last synced its Merge connection, if it ever has */
    successfulDate?: string;
};

function isReusableMergeConnection(policy: OnyxEntry<Policy>, currentPolicyID: string, connectionName: MergeConnectionName): policy is Policy {
    if (!policy || policy.id === currentPolicyID || !canRoleWriteAccounting(policy.role) || isArchivedOrPendingDeletePolicy(policy)) {
        return false;
    }

    // A connection with no Linked Account has nothing to share, and a broken or failed one would hand its error to the copy
    const connection = policy.connections?.[connectionName];
    return !!connection?.config?.accountID && !connection.lastSync?.isAuthenticationError && connection.lastSync?.syncStatus !== CONST.MERGE.SYNC_STATUS.FAILED;
}

/** Returns a key that names one Merge provider of one category, such as "merge_hris:bamboohr". */
function getReusableMergeConnectionKey(connectionName: MergeConnectionName, providerSlug: string): string {
    return `${connectionName}:${providerSlug}`;
}

/** Returns the keys of the Merge providers that another workspace the user administers can share with this one. */
function reusableMergeConnectionKeysSelector(policies: OnyxCollection<Policy>, currentPolicyID: string): string[] {
    const keys = new Set<string>();
    for (const policy of Object.values(policies ?? {})) {
        for (const connectionName of [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS] as const) {
            if (!isReusableMergeConnection(policy, currentPolicyID, connectionName)) {
                continue;
            }
            const providerSlug = policy.connections?.[connectionName]?.config?.integration;
            if (providerSlug) {
                keys.add(getReusableMergeConnectionKey(connectionName, providerSlug));
            }
        }
    }
    return [...keys].sort();
}

/** Returns the workspaces the user administers whose connection to the provider can be copied to this one. */
function reusableMergePoliciesSelector(policies: OnyxCollection<Policy>, currentPolicyID: string, connectionName: MergeConnectionName, providerSlug: string): ReusableMergePolicy[] {
    return Object.values(policies ?? {}).flatMap((policy) => {
        const connection = policy?.connections?.[connectionName];
        if (!policy || !isReusableMergeConnection(policy, currentPolicyID, connectionName) || connection?.config?.integration !== providerSlug) {
            return [];
        }
        return [
            {policyID: policy.id, policyName: policy.name, avatarURL: policy.avatarURL, connections: {[connectionName]: connection}, successfulDate: connection.lastSync?.successfulDate},
        ];
    });
}

export {getReusableMergeConnectionKey, reusableMergeConnectionKeysSelector, reusableMergePoliciesSelector};
