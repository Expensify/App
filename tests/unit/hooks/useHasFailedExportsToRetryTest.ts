import {act, renderHook} from '@testing-library/react-native';

import useHasFailedExportsToRetry from '@hooks/useHasFailedExportsToRetry';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';
import type {ConnectionLastSync} from '@src/types/onyx/Policy';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'ABC123';
const ADMINS_REPORT_ID = '900';
const ADMINS_REPORT_KEY = `${ONYXKEYS.COLLECTION.REPORT}${ADMINS_REPORT_ID}` as const;
// The server keys each failed export by its time in epoch microseconds
const EXPORT_FAILED_KEY = '1765000000000000';

function buildPolicy(lastSync: Partial<ConnectionLastSync> = {}): Policy {
    return createMock<Policy>({
        id: POLICY_ID,
        name: 'Acme',
        role: CONST.POLICY.ROLE.ADMIN,
        chatReportIDAdmins: Number(ADMINS_REPORT_ID),
        connections: {
            quickbooksOnline: {
                config: {},
                data: {},
                lastSync: {isSuccessful: true, isAuthenticationError: false, isConnected: true, source: 'AUTOSYNC', ...lastSync},
            },
        },
    });
}

async function setOnyxData(policy: Policy, exportFailed: Record<string, string | null> | undefined) {
    await act(async () => {
        await Onyx.multiSet({
            [`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}` as const]: policy,
            [ADMINS_REPORT_KEY]: {reportID: ADMINS_REPORT_ID, errorFields: exportFailed ? {exportFailed} : undefined},
        });
    });
    await waitForBatchedUpdatesWithAct();
}

describe('useHasFailedExportsToRetry', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('follows the exportFailed error field of the #admins room', async () => {
        // Given a working connection and an #admins room that reports a failed export
        await setOnyxData(buildPolicy(), {[EXPORT_FAILED_KEY]: 'Export failed'});

        // When the workspace badge reads the signal
        const {result} = renderHook(() => useHasFailedExportsToRetry(POLICY_ID));
        await waitForBatchedUpdatesWithAct();

        // Then the workspace has failed exports to retry, without a Search request
        expect(result.current).toBe(true);

        // When the server clears the failure in the #admins room
        await act(async () => {
            await Onyx.merge(ADMINS_REPORT_KEY, {errorFields: {exportFailed: {[EXPORT_FAILED_KEY]: null}}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the signal goes away
        expect(result.current).toBe(false);
    });

    it('stays off while the connection fails', async () => {
        // Given an #admins room with a failed export, and a connection that failed to authenticate
        await setOnyxData(buildPolicy({isSuccessful: false, isAuthenticationError: true}), {[EXPORT_FAILED_KEY]: 'Export failed'});

        // When the workspace badge reads the signal
        const {result} = renderHook(() => useHasFailedExportsToRetry(POLICY_ID));
        await waitForBatchedUpdatesWithAct();

        // Then there is no signal, because an export would fail again until the admin fixes the connection
        expect(result.current).toBe(false);

        // When the connection syncs successfully again
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {connections: {quickbooksOnline: {lastSync: {isSuccessful: true, isAuthenticationError: false}}}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the signal shows the failed exports
        expect(result.current).toBe(true);
    });

    it('stays off without a policy ID', async () => {
        // Given an #admins room with a failed export
        await setOnyxData(buildPolicy(), {[EXPORT_FAILED_KEY]: 'Export failed'});

        // When a screen without a policy reads the signal
        const {result} = renderHook(() => useHasFailedExportsToRetry(undefined));
        await waitForBatchedUpdatesWithAct();

        // Then there is no signal
        expect(result.current).toBe(false);
    });
});
