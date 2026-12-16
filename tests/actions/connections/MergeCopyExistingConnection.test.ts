import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import {copyExistingPolicyConnection} from '@src/libs/actions/connections';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

jest.mock('@libs/API');

const policyKey = `${ONYXKEYS.COLLECTION.POLICY}2`;

describe('copyExistingPolicyConnection for Merge', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('gives the target the shared Linked Account up front and removes it if the copy fails', () => {
        // Given workspace 2 copies workspace 1's BambooHR connection
        // When the copy is sent
        copyExistingPolicyConnection('1', '2', CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, {integration: 'bamboohr', accountID: 'account-1'});

        // Then workspace 2 shows the shared Linked Account syncing at once, and loses it if the request fails
        const [command, params, onyxData] = jest.mocked(API.write).mock.calls.at(0) ?? [];
        expect(command).toBe(WRITE_COMMANDS.COPY_EXISTING_POLICY_CONNECTION);
        expect(params).toEqual({policyID: '1', targetPolicyID: '2', connectionName: CONST.POLICY.CONNECTIONS.NAME.MERGE_HR});
        expect(onyxData?.optimisticData).toContainEqual({
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {
                        config: {integration: 'bamboohr', accountID: 'account-1'},
                        lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.SYNCING, syncType: CONST.MERGE.SYNC_TYPE.INITIAL},
                    },
                },
            },
        });
        expect(onyxData?.failureData).toEqual([{onyxMethod: Onyx.METHOD.MERGE, key: policyKey, value: {connections: {[CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: null}}}]);
    });
});
