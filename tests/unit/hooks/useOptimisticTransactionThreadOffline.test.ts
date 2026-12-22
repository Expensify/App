import {renderHook} from '@testing-library/react-native';

import useOptimisticTransactionThreadOffline from '@hooks/useOptimisticTransactionThreadOffline';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import getOnyxValue from '../../utils/getOnyxValue';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

let mockIsOffline = false;
jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: () => ({isOffline: mockIsOffline}),
}));

const MONEY_REPORT_ID = 'money-report-test-1';
const THREAD_REPORT_ID = 'thread-report-test-1';
const IOU_ACTION_ID = 'iou-action-test-1';
const POLICY_ID = 'policy-test-1';

const moneyReport = createMock<Report>({
    reportID: MONEY_REPORT_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    policyID: POLICY_ID,
});
const reportActions = [
    createMock<ReportAction>({
        reportActionID: IOU_ACTION_ID,
        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
        childReportID: THREAD_REPORT_ID,
    }),
];

describe('useOptimisticTransactionThreadOffline', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockIsOffline = false;
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('writes a minimal thread report when offline and the thread is not in Onyx', async () => {
        // Given an offline single-expense report whose thread report was lost (e.g. after Clear cache)
        mockIsOffline = true;

        // When the report page mounts the hook
        renderHook(() => useOptimisticTransactionThreadOffline(moneyReport, reportActions, THREAD_REPORT_ID));
        await waitForBatchedUpdatesWithAct();

        // Then the thread links back to the report and its IOU action, because the expense view finds the expense through them
        const threadReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`);
        expect(threadReport).toMatchObject({
            reportID: THREAD_REPORT_ID,
            parentReportID: MONEY_REPORT_ID,
            parentReportActionID: IOU_ACTION_ID,
            policyID: POLICY_ID,
            type: CONST.REPORT.TYPE.CHAT,
        });
    });

    it.each([
        ['online, since OpenReport loads the real thread', false, THREAD_REPORT_ID],
        ['for an expense that has no thread yet, since the report page creates it', true, CONST.FAKE_REPORT_ID],
        ['for a report without a single expense thread', true, undefined],
    ] as const)('writes nothing %s', async (_name, isOffline, transactionThreadReportID) => {
        // Given a state where the thread is not missing offline
        mockIsOffline = isOffline;

        // When the report page mounts the hook
        renderHook(() => useOptimisticTransactionThreadOffline(moneyReport, reportActions, transactionThreadReportID));
        await waitForBatchedUpdatesWithAct();

        // Then no thread report is written, because a made-up thread would hide the real loading or creation flow
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`)).toBeUndefined();
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${CONST.FAKE_REPORT_ID}`)).toBeUndefined();
    });

    it('leaves a thread report that is already in Onyx untouched', async () => {
        // Given an offline report whose thread report is still in Onyx
        mockIsOffline = true;
        const existingThread = {
            reportID: THREAD_REPORT_ID,
            parentReportID: MONEY_REPORT_ID,
            lastReadTime: '2024-01-01 10:00:00.000',
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, existingThread);

        // When the report page mounts the hook
        renderHook(() => useOptimisticTransactionThreadOffline(moneyReport, reportActions, THREAD_REPORT_ID));
        await waitForBatchedUpdatesWithAct();

        // Then the thread keeps its data, because the write stamps new read times that would mark the thread as read
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`)).toEqual(existingThread);
    });
});
