import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import {removePolicyConnection} from '@src/libs/actions/connections';
import ONYXKEYS from '@src/ONYXKEYS';
import type Policy from '@src/types/onyx/Policy';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';

jest.mock('@libs/API');

describe('removePolicyConnection for Merge', () => {
    it('brings the connection back with an error when the removal fails', () => {
        // Given a workspace connected to BambooHR, still carrying the unconfirmed marker of a copy
        const connection = {
            config: {
                integration: 'bamboohr',
                accountID: 'account-1',
                approvalMode: null,
                finalApprover: null,
                groups: null,
                pendingFields: {integration: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
            },
            lastSync: {isSuccessful: true, isAuthenticationError: false, source: 'NEWEXPENSIFY'},
        } as const;
        const policy: Policy = {...createRandomPolicy(1), id: '1', connections: {[CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: connection}};

        // When the admin disconnects it
        removePolicyConnection(policy, CONST.POLICY.CONNECTIONS.NAME.MERGE_HR);

        // Then the connection leaves at once, and a failed request, such as Integration Server being down, restores it without that marker, which its own copy settles, and shows an error
        const [command, , onyxData] = jest.mocked(API.write).mock.calls.at(0) ?? [];
        expect(command).toBe(WRITE_COMMANDS.REMOVE_POLICY_CONNECTION);
        expect(onyxData?.optimisticData).toContainEqual({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}1`,
            value: {connections: {[CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: null}},
        });
        const failure = onyxData?.failureData?.at(0);
        expect(onyxData?.optimisticData).toContainEqual({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}1`,
            value: {errorFields: {[CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED]: null}},
        });
        expect(onyxData?.failureData).toHaveLength(1);
        expect(failure).toMatchObject({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}1`,
            value: {connections: {[CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {...connection, config: {...connection.config, pendingFields: null}}}},
        });
        expect(failure?.value).toHaveProperty(['errorFields', CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED]);
    });
});
