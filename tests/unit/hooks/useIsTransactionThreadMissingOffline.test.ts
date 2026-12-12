import {renderHook} from '@testing-library/react-native';

import useIsTransactionThreadMissingOffline from '@hooks/useIsTransactionThreadMissingOffline';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

let mockIsOffline = false;
jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: () => ({isOffline: mockIsOffline}),
}));

const THREAD_REPORT_ID = 'thread-report-test-1';

describe('useIsTransactionThreadMissingOffline', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockIsOffline = false;
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it.each([
        ['offline with the thread report absent', true, THREAD_REPORT_ID, false, true],
        ['offline with the thread report in Onyx', true, THREAD_REPORT_ID, true, false],
        ['online with the thread report absent', false, THREAD_REPORT_ID, false, false],
        ['offline for an expense that has no thread yet', true, CONST.FAKE_REPORT_ID, false, false],
        ['offline for a report without a single expense thread', true, undefined, false, false],
    ] as const)('%s', async (_name, isOffline, transactionThreadReportID, isThreadReportInOnyx, expected) => {
        // Given a network state and a thread report that Onyx may or may not hold
        mockIsOffline = isOffline;
        if (isThreadReportInOnyx) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, {reportID: THREAD_REPORT_ID});
        }

        // When the hook checks the thread
        const {result} = renderHook(() => useIsTransactionThreadMissingOffline(transactionThreadReportID));
        await waitForBatchedUpdatesWithAct();

        // Then only a real thread ID that Onyx doesn't hold counts as missing offline, since every other case resolves by itself
        expect(result.current).toBe(expected);
    });

    it('stops reporting the thread as missing once its report arrives', async () => {
        // Given an offline report whose thread report isn't in Onyx
        mockIsOffline = true;
        const {result} = renderHook(() => useIsTransactionThreadMissingOffline(THREAD_REPORT_ID));
        await waitForBatchedUpdatesWithAct();
        expect(result.current).toBe(true);

        // When the thread report lands in Onyx
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, {reportID: THREAD_REPORT_ID});
        await waitForBatchedUpdatesWithAct();

        // Then the report can go back to the single-expense layout, which reads that thread
        expect(result.current).toBe(false);
    });
});
