import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {reusableMergeConnectionKeysSelector, reusableMergePoliciesSelector} from '@src/selectors/Merge';
import type Policy from '@src/types/onyx/Policy';

import type {OnyxCollection} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import createRandomPolicy from '../utils/collections/policies';

type MergePolicyOptions = {
    connectionName?: typeof CONST.POLICY.CONNECTIONS.NAME.MERGE_HR | typeof CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS;
    integration?: string;
    role?: Policy['role'];
    accountID?: string;
    isAuthenticationError?: boolean;
    syncStatus?: ValueOf<typeof CONST.MERGE.SYNC_STATUS>;
};

function makeMergePolicy(
    id: number,
    {
        connectionName = CONST.POLICY.CONNECTIONS.NAME.MERGE_HR,
        integration = 'bamboohr',
        role = CONST.POLICY.ROLE.ADMIN,
        accountID = `account-${id}`,
        isAuthenticationError = false,
        syncStatus,
    }: MergePolicyOptions = {},
): Policy {
    return {
        ...createRandomPolicy(id),
        id: `${id}`,
        name: `Workspace ${id}`,
        role,
        pendingAction: undefined,
        connections: {
            [connectionName]: {
                config: {integration, accountID, approvalMode: null, finalApprover: null},
                lastSync: {isAuthenticationError, isSuccessful: !isAuthenticationError, source: 'NEWEXPENSIFY', successfulDate: '2026-11-30 10:00:00', syncStatus},
            },
        },
    };
}

function toCollection(policies: Policy[]): OnyxCollection<Policy> {
    return Object.fromEntries(policies.map((policy) => [`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy]));
}

describe('Merge selectors', () => {
    it('offers only other healthy workspaces the user administers that use the same provider', () => {
        // Given the current workspace and others that differ in one way each
        const policies = toCollection([
            makeMergePolicy(1),
            makeMergePolicy(2),
            makeMergePolicy(3, {integration: 'workday'}),
            makeMergePolicy(4, {role: CONST.POLICY.ROLE.USER}),
            makeMergePolicy(5, {accountID: ''}),
            makeMergePolicy(6, {isAuthenticationError: true}),
            makeMergePolicy(7, {syncStatus: CONST.MERGE.SYNC_STATUS.FAILED}),
            makeMergePolicy(8, {role: CONST.POLICY.ROLE.INTEGRATION_ADMIN}),
        ]);

        // When the BambooHR connections that can be copied to workspace 1 are listed
        const reusablePolicies = reusableMergePoliciesSelector(policies, '1', CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, 'bamboohr');

        // Then workspaces 2 and 8 qualify, since the rest are the current one, another provider, a member without accounting access, unlinked, broken or failed
        const expectedPolicy = (policyID: string) => ({
            policyID,
            policyName: `Workspace ${policyID}`,
            avatarURL: policies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`]?.avatarURL,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: policies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`]?.connections?.[CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]},
            successfulDate: '2026-11-30 10:00:00',
        });
        expect(reusablePolicies).toEqual([expectedPolicy('2'), expectedPolicy('8')]);
    });

    it('keeps HR and recruiting connections apart', () => {
        // Given one workspace connected to Greenhouse for recruiting
        const policies = toCollection([makeMergePolicy(2, {connectionName: CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS, integration: 'greenhouse'})]);

        // Then it is offered for recruiting only, and its key names the recruiting connection
        expect(reusableMergePoliciesSelector(policies, '1', CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS, 'greenhouse')).toHaveLength(1);
        expect(reusableMergePoliciesSelector(policies, '1', CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, 'greenhouse')).toHaveLength(0);
        expect(reusableMergeConnectionKeysSelector(policies, '1')).toEqual(['merge_ats:greenhouse']);
    });

    it('returns each shareable provider once and ignores the current workspace', () => {
        // Given the current workspace on Workday and two others, both on BambooHR
        const policies = toCollection([makeMergePolicy(1, {integration: 'workday'}), makeMergePolicy(2), makeMergePolicy(3)]);

        // Then BambooHR is listed once and the current workspace's own provider is left out
        expect(reusableMergeConnectionKeysSelector(policies, '1')).toEqual(['merge_hris:bamboohr']);
        expect(reusableMergeConnectionKeysSelector(undefined, '1')).toEqual([]);
    });
});
