import {renderHook, waitFor} from '@testing-library/react-native';

import usePaginatedReportActions from '@hooks/usePaginatedReportActions';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const REPORT_ID = '1';
const CREATED_ACTION: ReportAction = {
    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
    created: '2026-08-21 10:00:00.000',
    reportActionID: '1',
};
const DEW_FORWARDED_ACTION: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.FORWARDED> = {
    actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED,
    created: '2026-08-21 11:00:00.000',
    reportActionID: '2',
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the DEW forward is detected from the stored originalMessage
    originalMessage: {
        amount: 100,
        currency: CONST.CURRENCY.USD,
        expenseReportID: REPORT_ID,
        to: 'approver@example.com',
        workflow: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
    },
};
const APPROVED_ACTION: ReportAction = {
    actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
    created: '2026-08-21 12:00:00.000',
    reportActionID: '3',
};

describe('usePaginatedReportActions', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('keeps the DEW routed row when a linked page starts at its forward action', async () => {
        // Given a linked page whose newest action is a DEW forward, with a newer approval outside the page.
        // The page includes its routed row so the linked slice starts at that row, not at the forward action.
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
            [CREATED_ACTION.reportActionID]: CREATED_ACTION,
            [DEW_FORWARDED_ACTION.reportActionID]: DEW_FORWARDED_ACTION,
            [APPROVED_ACTION.reportActionID]: APPROVED_ACTION,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${REPORT_ID}`, [
            [CONST.PAGINATION_START_ID, APPROVED_ACTION.reportActionID],
            [`${DEW_FORWARDED_ACTION.reportActionID}DEW`, DEW_FORWARDED_ACTION.reportActionID, CREATED_ACTION.reportActionID, CONST.PAGINATION_END_ID],
        ]);
        await waitForBatchedUpdates();

        // When the report is opened through a link to an action in that page
        const {result} = renderHook(() => usePaginatedReportActions(REPORT_ID, CREATED_ACTION.reportActionID));

        // Then the routed row still renders before its forward action, so the routed message is not lost
        await waitFor(() => {
            expect(result.current.reportActions.map((reportAction) => reportAction.reportActionID)).toEqual([
                `${DEW_FORWARDED_ACTION.reportActionID}DEW`,
                DEW_FORWARDED_ACTION.reportActionID,
                CREATED_ACTION.reportActionID,
            ]);
        });
        expect(result.current.hasNewerActions).toBe(true);
    });

    describe('a link to a comment of the one-transaction thread shown inside the report', () => {
        const EXPENSE_REPORT_ID = 'one-expense-report';
        const THREAD_REPORT_ID = 'one-transaction-thread';
        const IOU_ACTION: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            created: '2026-11-27 10:00:00.000',
            reportActionID: 'iou-action',
            childReportID: THREAD_REPORT_ID,
            message: [{type: 'COMMENT', html: 'USD 12.34 expense', text: 'USD 12.34 expense'}],
            // eslint-disable-next-line @typescript-eslint/no-deprecated -- the one-transaction thread is found from the stored originalMessage
            originalMessage: {IOUTransactionID: 'transaction-1', IOUReportID: EXPENSE_REPORT_ID, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 1234, currency: CONST.CURRENCY.USD},
        };
        const THREAD_COMMENT: ReportAction = {
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            created: '2026-11-27 10:05:00.000',
            reportActionID: 'thread-comment',
            reportID: THREAD_REPORT_ID,
            message: [{type: 'COMMENT', html: 'A comment', text: 'A comment'}],
        };

        beforeEach(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${EXPENSE_REPORT_ID}`, {
                reportID: EXPENSE_REPORT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                chatReportID: 'workspace-chat',
                transactionCount: 1,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, {
                reportID: THREAD_REPORT_ID,
                parentReportID: EXPENSE_REPORT_ID,
                parentReportActionID: IOU_ACTION.reportActionID,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${EXPENSE_REPORT_ID}`, {[IOU_ACTION.reportActionID]: IOU_ACTION});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${THREAD_REPORT_ID}`, {[THREAD_COMMENT.reportActionID]: THREAD_COMMENT});
            await waitForBatchedUpdates();
        });

        it("keeps the report's own actions instead of anchoring them on the thread's comment", async () => {
            // Given a one-expense report whose route links a comment stored under its transaction thread
            // When its actions are paginated with that link
            const {result} = renderHook(() => usePaginatedReportActions(EXPENSE_REPORT_ID, THREAD_COMMENT.reportActionID));

            // Then the expense action is still returned, so the list and the receipt panel can find the thread and show the linked comment
            await waitFor(() => {
                expect(result.current.reportActions.map((reportAction) => reportAction.reportActionID)).toEqual([IOU_ACTION.reportActionID]);
            });
            expect(result.current.linkedAction).toBeUndefined();
        });

        describe('when the report has pages', () => {
            const CREATED_REPORT_ACTION: ReportAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                created: '2026-11-27 09:00:00.000',
                reportActionID: 'created-action',
            };
            const createReportComment = (reportActionID: string, created: string): ReportAction => ({
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                created,
                reportActionID,
                reportID: EXPENSE_REPORT_ID,
                message: [{type: 'COMMENT', html: reportActionID, text: reportActionID}],
            });
            const OLDER_REPORT_COMMENT = createReportComment('older-report-comment', '2026-11-27 11:00:00.000');
            const NEWER_REPORT_COMMENT = createReportComment('newer-report-comment', '2026-11-27 12:00:00.000');
            const NEWEST_REPORT_COMMENT = createReportComment('newest-report-comment', '2026-11-27 13:00:00.000');

            beforeEach(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${EXPENSE_REPORT_ID}`, {
                    [CREATED_REPORT_ACTION.reportActionID]: CREATED_REPORT_ACTION,
                    [IOU_ACTION.reportActionID]: IOU_ACTION,
                    [OLDER_REPORT_COMMENT.reportActionID]: OLDER_REPORT_COMMENT,
                    [NEWER_REPORT_COMMENT.reportActionID]: NEWER_REPORT_COMMENT,
                    [NEWEST_REPORT_COMMENT.reportActionID]: NEWEST_REPORT_COMMENT,
                });
                await waitForBatchedUpdates();
            });

            it("shows the pages around the expense's IOU action when the newest pages don't reach it", async () => {
                // Given the report's newest page and an older page holding the expense's IOU action, with a comment between
                // them that no page holds yet, as when the IOU action was loaded through an earlier link and the device is offline
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${EXPENSE_REPORT_ID}`, [
                    [CONST.PAGINATION_START_ID, NEWEST_REPORT_COMMENT.reportActionID, NEWER_REPORT_COMMENT.reportActionID],
                    [IOU_ACTION.reportActionID, CREATED_REPORT_ACTION.reportActionID, CONST.PAGINATION_END_ID],
                ]);
                await waitForBatchedUpdates();

                // When its actions are paginated with a link to a comment of its transaction thread
                const {result} = renderHook(() => usePaginatedReportActions(EXPENSE_REPORT_ID, THREAD_COMMENT.reportActionID));

                // Then the IOU action is returned, because the thread and its linked comment are found through it,
                // And the newer comments can still be loaded
                await waitFor(() => {
                    expect(result.current.reportActions.map((reportAction) => reportAction.reportActionID)).toEqual([IOU_ACTION.reportActionID, CREATED_REPORT_ACTION.reportActionID]);
                });
                expect(result.current.hasNewerActions).toBe(true);
                expect(result.current.hasOlderActions).toBe(false);
                expect(result.current.linkedAction).toBeUndefined();
            });

            it('keeps the newest pages when they hold the IOU action', async () => {
                // Given newest pages that already reach the expense's IOU action, and an older page that isn't connected to them
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${EXPENSE_REPORT_ID}`, [
                    [CONST.PAGINATION_START_ID, NEWEST_REPORT_COMMENT.reportActionID, NEWER_REPORT_COMMENT.reportActionID, OLDER_REPORT_COMMENT.reportActionID, IOU_ACTION.reportActionID],
                    [CREATED_REPORT_ACTION.reportActionID, CONST.PAGINATION_END_ID],
                ]);
                await waitForBatchedUpdates();

                // When its actions are paginated with a link to a comment of its transaction thread
                const {result} = renderHook(() => usePaginatedReportActions(EXPENSE_REPORT_ID, THREAD_COMMENT.reportActionID));

                // Then the newest pages are shown as for any report opened without a link
                await waitFor(() => {
                    expect(result.current.reportActions.map((reportAction) => reportAction.reportActionID)).toEqual([
                        NEWEST_REPORT_COMMENT.reportActionID,
                        NEWER_REPORT_COMMENT.reportActionID,
                        OLDER_REPORT_COMMENT.reportActionID,
                        IOU_ACTION.reportActionID,
                    ]);
                });
                expect(result.current.hasNewerActions).toBe(false);
                expect(result.current.hasOlderActions).toBe(true);
            });
        });

        it('still returns no page for a linked ID that is in neither the report nor its thread', async () => {
            // Given a link to an action that is not loaded anywhere
            // When the actions are paginated with that link
            const {result} = renderHook(() => usePaginatedReportActions(EXPENSE_REPORT_ID, 'missing-action'));
            await waitForBatchedUpdates();

            // Then nothing changes from today: the page stays empty until the action is fetched or the link is cleared
            expect(result.current.reportActions).toEqual([]);
        });
    });
});
