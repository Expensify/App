import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import {copyExistingPolicyConnection} from '@src/libs/actions/connections';
import ONYXKEYS from '@src/ONYXKEYS';
import type Policy from '@src/types/onyx/Policy';

import Onyx from 'react-native-onyx';

jest.mock('@libs/API');

const policyKey = `${ONYXKEYS.COLLECTION.POLICY}2`;
const lastSync = {syncType: CONST.MERGE.SYNC_TYPE.INITIAL, isSuccessful: true, isAuthenticationError: false, source: 'NEWEXPENSIFY'} as const;

const hrSource: Policy['connections'] = {
    [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {
        config: {integration: 'bamboohr', accountID: 'account-1', approvalMode: CONST.MERGE.APPROVAL_MODE.BASIC, finalApprover: 'boss@example.com', groups: ['group-1']},
        lastSync: {...lastSync, syncStatus: CONST.MERGE.SYNC_STATUS.SYNCING, successfulDate: '2026-11-30 10:00:00'},
        data: {groups: [{id: 'group-1', name: 'Engineering', type: 'department'}], allGroupIDs: ['group-1']},
    },
};

const atsSource: Policy['connections'] = {
    [CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS]: {
        config: {
            integration: 'greenhouse',
            accountID: 'account-1',
            approvalMode: CONST.MERGE.APPROVAL_MODE.BASIC,
            finalApprover: 'boss@example.com',
            approverField: CONST.MERGE.ATS_APPROVER_FIELD.RECRUITER,
            filters: {tags: ['remote']},
        },
        lastSync: {...lastSync, syncStatus: CONST.MERGE.SYNC_STATUS.DONE, successfulDate: '2026-11-30 10:00:00'},
        data: {tags: ['remote'], stages: [{id: 'stage-1', name: 'Phone screen'}], offices: [{id: 'office-1', name: 'London'}]},
    },
};

const unlinkedSource: Policy['connections'] = {
    [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {
        config: {integration: 'bamboohr', accountID: '', approvalMode: CONST.MERGE.APPROVAL_MODE.BASIC, finalApprover: null, groups: null},
        lastSync,
    },
};

describe('copyExistingPolicyConnection for Merge', () => {
    it.each([
        {
            title: 'recruiting, with its own approver field and catalogs',
            connectionName: CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS,
            sourceConnections: atsSource,
            copiedConnection: {
                config: {
                    integration: 'greenhouse',
                    accountID: 'account-1',
                    approvalMode: CONST.MERGE.APPROVAL_MODE.BASIC,
                    finalApprover: '',
                    approverField: null,
                    pendingFields: {integration: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
                },
                lastSync: {...lastSync, syncStatus: CONST.MERGE.SYNC_STATUS.DONE, successfulDate: undefined},
                data: {tags: ['remote'], stages: [{id: 'stage-1', name: 'Phone screen'}], offices: [{id: 'office-1', name: 'London'}]},
            },
        },
        {
            title: 'HR, ending a sync that was only running for the source',
            connectionName: CONST.POLICY.CONNECTIONS.NAME.MERGE_HR,
            sourceConnections: hrSource,
            copiedConnection: {
                config: {
                    integration: 'bamboohr',
                    accountID: 'account-1',
                    approvalMode: CONST.MERGE.APPROVAL_MODE.BASIC,
                    finalApprover: '',
                    pendingFields: {integration: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
                },
                lastSync: {...lastSync, syncStatus: CONST.MERGE.SYNC_STATUS.DONE, successfulDate: undefined},
                data: {groups: [{id: 'group-1', name: 'Engineering', type: 'department'}], allGroupIDs: ['group-1']},
            },
        },
        {
            title: 'a source with no Linked Account, which has nothing to share',
            connectionName: CONST.POLICY.CONNECTIONS.NAME.MERGE_HR,
            sourceConnections: unlinkedSource,
            copiedConnection: undefined,
        },
    ])('copies $title', ({connectionName, sourceConnections, copiedConnection}) => {
        // Given workspace 2 copies workspace 1's Merge connection
        // When the copy is sent
        copyExistingPolicyConnection('1', '2', connectionName, sourceConnections);

        // Then workspace 2 gets the connection the way the server builds it, with no chosen setup, marked unconfirmed until the server answers, and loses it with an error if the request fails
        const [command, params, onyxData] = jest.mocked(API.write).mock.calls.at(-1) ?? [];
        expect(command).toBe(WRITE_COMMANDS.COPY_EXISTING_POLICY_CONNECTION);
        expect(params).toEqual({policyID: '1', targetPolicyID: '2', connectionName});

        if (!copiedConnection) {
            // Without a Linked Account the copy still goes out, but nothing is shown early and nothing needs rolling back
            expect(onyxData?.optimisticData).toHaveLength(1);
            expect(onyxData?.optimisticData?.at(0)).toMatchObject({key: `${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}2`});
            expect(onyxData?.failureData).toEqual([]);
            return;
        }

        expect(onyxData?.optimisticData).toEqual([
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    errorFields: {[CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED]: null},
                    connections: {[connectionName]: copiedConnection},
                },
            },
        ]);
        expect(onyxData?.successData).toEqual([
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {connections: {[connectionName]: {config: {pendingFields: {integration: null}}}}},
            },
        ]);
        const failure = onyxData?.failureData?.at(0);
        expect(onyxData?.failureData).toHaveLength(1);
        expect(failure).toMatchObject({onyxMethod: Onyx.METHOD.MERGE, key: policyKey, value: {connections: {[connectionName]: null}}});
        expect(failure?.value).toHaveProperty(['errorFields', CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED]);
    });
});
