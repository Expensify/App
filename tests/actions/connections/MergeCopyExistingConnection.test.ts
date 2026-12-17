import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import {copyExistingPolicyConnection} from '@src/libs/actions/connections';
import ONYXKEYS from '@src/ONYXKEYS';
import type Policy from '@src/types/onyx/Policy';

import Onyx from 'react-native-onyx';

jest.mock('@libs/API');

const policyKey = `${ONYXKEYS.COLLECTION.POLICY}2`;

describe('copyExistingPolicyConnection for Merge', () => {
    it('gives the target the source connection the way the server copies it, and removes it if the copy fails', () => {
        // Given workspace 1 connected to BambooHR, with its setup chosen and a sync that was still running
        const sourceConnections: Policy['connections'] = {
            [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {
                config: {integration: 'bamboohr', accountID: 'account-1', approvalMode: CONST.MERGE.APPROVAL_MODE.BASIC, finalApprover: 'boss@example.com', groups: ['group-1']},
                lastSync: {
                    syncStatus: CONST.MERGE.SYNC_STATUS.SYNCING,
                    syncType: CONST.MERGE.SYNC_TYPE.INITIAL,
                    successfulDate: '2026-11-30 10:00:00',
                    isSuccessful: true,
                    isAuthenticationError: false,
                    source: 'NEWEXPENSIFY',
                },
                data: {groups: [{id: 'group-1', name: 'Engineering', type: 'department'}], allGroupIDs: ['group-1']},
            },
        };

        // When workspace 2 copies it
        copyExistingPolicyConnection('1', '2', CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, sourceConnections);

        // Then workspace 2 gets the shared account and catalogs at once, with no chosen setup, no last sync date, no running sync and no earlier copy error, and loses it with an error if the request fails
        const [command, params, onyxData] = jest.mocked(API.write).mock.calls.at(0) ?? [];
        expect(command).toBe(WRITE_COMMANDS.COPY_EXISTING_POLICY_CONNECTION);
        expect(params).toEqual({policyID: '1', targetPolicyID: '2', connectionName: CONST.POLICY.CONNECTIONS.NAME.MERGE_HR});
        expect(onyxData?.optimisticData).toEqual([
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    errorFields: {[CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED]: null},
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {
                            config: {integration: 'bamboohr', accountID: 'account-1', approvalMode: CONST.MERGE.APPROVAL_MODE.BASIC, finalApprover: ''},
                            lastSync: {
                                syncStatus: CONST.MERGE.SYNC_STATUS.DONE,
                                syncType: CONST.MERGE.SYNC_TYPE.INITIAL,
                                successfulDate: undefined,
                                isSuccessful: true,
                                isAuthenticationError: false,
                                source: 'NEWEXPENSIFY',
                            },
                            data: {groups: [{id: 'group-1', name: 'Engineering', type: 'department'}], allGroupIDs: ['group-1']},
                        },
                    },
                },
            },
        ]);
        const failure = onyxData?.failureData?.at(0);
        expect(onyxData?.failureData).toHaveLength(1);
        expect(failure).toMatchObject({onyxMethod: Onyx.METHOD.MERGE, key: policyKey, value: {connections: {[CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: null}}});
        expect(failure?.value).toHaveProperty(['errorFields', CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED]);
    });
});
