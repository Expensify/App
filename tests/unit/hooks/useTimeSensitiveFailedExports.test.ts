import {act, renderHook} from '@testing-library/react-native';

import useTimeSensitiveFailedExports from '@pages/home/TimeSensitiveSection/hooks/useTimeSensitiveFailedExports';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';
import type {ConnectionLastSync} from '@src/types/onyx/Policy';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const ADMIN_EMAIL = 'admin@example.com';
// The server keys each failed export by its time in epoch microseconds
const EXPORT_FAILED_KEY = '1765000000000000';

function buildPolicy(policyID: string, adminsReportID: string, overrides: {role?: Policy['role']; lastSync?: Partial<ConnectionLastSync>} = {}): Policy {
    return createMock<Policy>({
        id: policyID,
        name: `Workspace ${policyID}`,
        role: overrides.role ?? CONST.POLICY.ROLE.ADMIN,
        chatReportIDAdmins: Number(adminsReportID),
        connections: {
            quickbooksOnline: {
                config: {},
                data: {},
                lastSync: {isSuccessful: true, isAuthenticationError: false, isConnected: true, source: 'AUTOSYNC', ...overrides.lastSync},
            },
        },
    });
}

describe('useTimeSensitiveFailedExports', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ADMIN_EMAIL, accountID: 1});
        });
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('lists one item for each admin workspace whose #admins room reports a failed export', async () => {
        // Given three admin workspaces with a working connection, where the #admins rooms of two report a failed export
        await act(async () => {
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.POLICY}A` as const]: buildPolicy('A', '901'),
                [`${ONYXKEYS.COLLECTION.POLICY}B` as const]: buildPolicy('B', '902'),
                [`${ONYXKEYS.COLLECTION.POLICY}C` as const]: buildPolicy('C', '903'),
                [`${ONYXKEYS.COLLECTION.REPORT}901` as const]: {reportID: '901', errorFields: {exportFailed: {[EXPORT_FAILED_KEY]: 'Export failed'}}},
                [`${ONYXKEYS.COLLECTION.REPORT}902` as const]: {reportID: '902', errorFields: {exportFailed: {[EXPORT_FAILED_KEY]: 'Export failed'}}},
                [`${ONYXKEYS.COLLECTION.REPORT}903` as const]: {reportID: '903'},
            });
        });

        // When Home reads the failed exports
        const {result} = renderHook(() => useTimeSensitiveFailedExports());
        await waitForBatchedUpdatesWithAct();

        // Then Home shows one item for each of the two workspaces, with the integration name
        expect(result.current).toEqual([
            {policyID: 'A', policyName: 'Workspace A', integrationName: CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.quickbooksOnline},
            {policyID: 'B', policyName: 'Workspace B', integrationName: CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.quickbooksOnline},
        ]);
    });

    it('leaves out a workspace whose connection fails or where the user is not an admin', async () => {
        // Given failed exports in a workspace with a failed sync, and in a workspace where the user is an employee
        await act(async () => {
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.POLICY}A` as const]: buildPolicy('A', '901', {lastSync: {isSuccessful: false}}),
                [`${ONYXKEYS.COLLECTION.POLICY}B` as const]: buildPolicy('B', '902', {role: CONST.POLICY.ROLE.USER}),
                [`${ONYXKEYS.COLLECTION.REPORT}901` as const]: {reportID: '901', errorFields: {exportFailed: {[EXPORT_FAILED_KEY]: 'Export failed'}}},
                [`${ONYXKEYS.COLLECTION.REPORT}902` as const]: {reportID: '902', errorFields: {exportFailed: {[EXPORT_FAILED_KEY]: 'Export failed'}}},
            });
        });

        // When Home reads the failed exports
        const {result} = renderHook(() => useTimeSensitiveFailedExports());
        await waitForBatchedUpdatesWithAct();

        // Then Home shows nothing, because the admin must fix the connection first and an employee cannot export
        expect(result.current).toEqual([]);
    });
});
