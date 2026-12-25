import {renderHook} from '@testing-library/react-native';

import useOptimisticTransactionThread from '@hooks/useOptimisticTransactionThread';

import getPlatform from '@libs/getPlatform';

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

jest.mock('@libs/getPlatform', () => ({
    __esModule: true,
    default: jest.fn(() => 'web'),
}));

const mockGetPlatform = jest.mocked(getPlatform);

const MONEY_REPORT_ID = 'money-report-test-1';
const THREAD_REPORT_ID = 'thread-report-test-1';
const IOU_ACTION_ID = 'iou-action-test-1';
const IOU_ACTION_CREATED = '2024-01-01 09:00:00.000';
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
        created: IOU_ACTION_CREATED,
    }),
];

describe('useOptimisticTransactionThread', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
        mockIsOffline = false;
        mockGetPlatform.mockReturnValue(CONST.PLATFORM.WEB);
    });

    it('writes a minimal thread report when the thread is not in Onyx', async () => {
        // Given a single-expense report whose thread report was never loaded here (or was lost, e.g. after Clear cache)

        // When the report page mounts the hook
        renderHook(() => useOptimisticTransactionThread(moneyReport, reportActions, THREAD_REPORT_ID));
        await waitForBatchedUpdatesWithAct();

        // Then the thread links back to the report and its IOU action, because the expense view finds the expense through them
        const threadReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`);
        expect(threadReport).toMatchObject({
            reportID: THREAD_REPORT_ID,
            parentReportID: MONEY_REPORT_ID,
            parentReportActionID: IOU_ACTION_ID,
            policyID: POLICY_ID,
            type: CONST.REPORT.TYPE.CHAT,
            lastVisibleActionCreated: IOU_ACTION_CREATED,
        });

        // And it has no read time, because the server takes over the read time that OpenReport sends and unread comments would become read
        expect(threadReport?.lastReadTime).toBeUndefined();
    });

    it.each([
        ['for an expense that has no thread yet, since the report page creates it', CONST.FAKE_REPORT_ID],
        ['for a report without a single expense thread', undefined],
    ] as const)('writes nothing %s', async (_name, transactionThreadReportID) => {
        // Given a report without a thread to load

        // When the report page mounts the hook
        renderHook(() => useOptimisticTransactionThread(moneyReport, reportActions, transactionThreadReportID));
        await waitForBatchedUpdatesWithAct();

        // Then no thread report is written, because a made-up thread would hide the real loading or creation flow
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`)).toBeUndefined();
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${CONST.FAKE_REPORT_ID}`)).toBeUndefined();
    });

    it('writes nothing when the action of the expense is not stored', async () => {
        // Given a report whose stored actions do not hold the expense's action that links to the thread
        const otherActions = [createMock<ReportAction>({reportActionID: 'other-action', actionName: CONST.REPORT.ACTIONS.TYPE.IOU, childReportID: 'other-thread'})];

        // When the report page mounts the hook
        renderHook(() => useOptimisticTransactionThread(moneyReport, otherActions, THREAD_REPORT_ID));
        await waitForBatchedUpdatesWithAct();

        // Then no thread report is written, because the expense view could not find the expense through a thread without its parent action
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`)).toBeUndefined();
    });

    it.each([CONST.PLATFORM.WEB, CONST.PLATFORM.MOBILE_WEB])('writes the thread online on %s', async (platform) => {
        // Given a web browser, wide or on a phone, online, and a single-expense report whose thread report is not in Onyx
        mockGetPlatform.mockReturnValue(platform);

        // When the report page mounts the hook
        renderHook(() => useOptimisticTransactionThread(moneyReport, reportActions, THREAD_REPORT_ID));
        await waitForBatchedUpdatesWithAct();

        // Then the thread is written, so the stored expense shows before the answer
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`)).toMatchObject({reportID: THREAD_REPORT_ID, parentReportActionID: IOU_ACTION_ID});
    });

    it.each([CONST.PLATFORM.ANDROID, CONST.PLATFORM.IOS])('writes nothing online on %s', async (platform) => {
        // Given a native app online and a single-expense report whose thread report is not in Onyx
        mockGetPlatform.mockReturnValue(platform);

        // When the report page mounts the hook
        renderHook(() => useOptimisticTransactionThread(moneyReport, reportActions, THREAD_REPORT_ID));
        await waitForBatchedUpdatesWithAct();

        // Then no thread is written and the page waits for OpenReport as before
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`)).toBeUndefined();
    });

    it.each([CONST.PLATFORM.ANDROID, CONST.PLATFORM.IOS])('writes the thread offline on %s', async (platform) => {
        // Given a native app offline and a single-expense report whose thread report is not in Onyx
        mockGetPlatform.mockReturnValue(platform);
        mockIsOffline = true;

        // When the report page mounts the hook
        renderHook(() => useOptimisticTransactionThread(moneyReport, reportActions, THREAD_REPORT_ID));
        await waitForBatchedUpdatesWithAct();

        // Then the thread is written as before, because offline no answer comes to fill the page
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`)).toMatchObject({reportID: THREAD_REPORT_ID, parentReportActionID: IOU_ACTION_ID});
    });

    it('leaves a thread report that is already in Onyx untouched', async () => {
        // Given a report whose thread report is in Onyx
        const existingThread = {
            reportID: THREAD_REPORT_ID,
            parentReportID: MONEY_REPORT_ID,
            lastReadTime: '2024-01-01 10:00:00.000',
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, existingThread);

        // When the report page mounts the hook
        renderHook(() => useOptimisticTransactionThread(moneyReport, reportActions, THREAD_REPORT_ID));
        await waitForBatchedUpdatesWithAct();

        // Then the thread keeps its data, because the write would replace its last action time with an older one
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`)).toEqual(existingThread);
    });
});
