/**
 * @jest-environment ./jest/TimezoneEnvironment.ts
 * @jest-environment-options {"timezone": "Asia/Tokyo"}
 */
import {getFailedExportsSearchQuery, getRetryWindow} from '@libs/FailedExportRetryUtils';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import createMock from '../utils/createMock';

const POLICY_ID = 'ABC123';
const NOW = new Date('2026-10-15T12:00:00Z');

describe('FailedExportRetryUtils east of UTC', () => {
    it('starts the Search query on the UTC date of the lookback start', () => {
        // Given an admin in Tokyo, where the 30-day lookback starts at local midnight on 2026-09-15, which is 15:00 UTC on 2026-09-14
        const policy = createMock<Policy>({
            id: POLICY_ID,
            connections: {
                quickbooksOnline: {
                    config: {},
                    data: {},
                    lastSync: {
                        isSuccessful: true,
                        isAuthenticationError: false,
                        isConnected: true,
                        source: 'AUTOSYNC',
                        successfulDate: new Date(NOW.getTime() - 60 * 60 * 1000).toISOString(),
                    },
                },
            },
        });
        const retryWindow = getRetryWindow(policy, 30, NOW);
        if (!retryWindow) {
            throw new Error('Expected a retry window');
        }

        // When we build the Search query for the failed exports of the policy
        const query = getFailedExportsSearchQuery(POLICY_ID, retryWindow);

        // Then the query starts on 2026-09-14, because Search compares the UTC date of the failure.
        // A failure at 20:00 UTC on 2026-09-14 is inside the lookback, therefore the query must match it too.
        expect(retryWindow.fromTime).toBe(Date.parse('2026-09-14T15:00:00Z'));
        expect(query).toBe(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT} policyID:${POLICY_ID} ${CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED}>=2026-09-14`);
    });
});
