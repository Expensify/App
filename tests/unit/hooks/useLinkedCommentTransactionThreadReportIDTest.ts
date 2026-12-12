import {renderHook, waitFor} from '@testing-library/react-native';

import useLinkedCommentTransactionThreadReportID from '@hooks/useLinkedCommentTransactionThreadReportID';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const EXPENSE_REPORT_ID = 'expense-report';
const FIRST_THREAD_REPORT_ID = 'first-expense-thread';
const SECOND_THREAD_REPORT_ID = 'second-expense-thread';

function createIOUAction(reportActionID: string, transactionID: string, childReportID: string, created: string): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> {
    return {
        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
        created,
        reportActionID,
        childReportID,
        message: [{type: 'COMMENT', html: 'USD 12.34 expense', text: 'USD 12.34 expense'}],
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- IOU actions are stored with their originalMessage
        originalMessage: {IOUTransactionID: transactionID, IOUReportID: EXPENSE_REPORT_ID, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 1234, currency: CONST.CURRENCY.USD},
    };
}

function createComment(reportActionID: string, reportID: string): ReportAction {
    return {
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        created: '2026-12-07 10:00:00.000',
        reportActionID,
        reportID,
        message: [{type: 'COMMENT', html: 'A comment', text: 'A comment'}],
    };
}

const FIRST_IOU_ACTION = createIOUAction('first-iou-action', 'first-transaction', FIRST_THREAD_REPORT_ID, '2026-12-07 09:00:00.000');
const SECOND_IOU_ACTION = createIOUAction('second-iou-action', 'second-transaction', SECOND_THREAD_REPORT_ID, '2026-12-07 09:30:00.000');
const REPORT_COMMENT = createComment('report-comment', EXPENSE_REPORT_ID);
const FIRST_THREAD_COMMENT = createComment('first-thread-comment', FIRST_THREAD_REPORT_ID);
const SECOND_THREAD_COMMENT = createComment('second-thread-comment', SECOND_THREAD_REPORT_ID);

describe('useLinkedCommentTransactionThreadReportID', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${EXPENSE_REPORT_ID}`, {
            [FIRST_IOU_ACTION.reportActionID]: FIRST_IOU_ACTION,
            [SECOND_IOU_ACTION.reportActionID]: SECOND_IOU_ACTION,
            [REPORT_COMMENT.reportActionID]: REPORT_COMMENT,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${FIRST_THREAD_REPORT_ID}`, {[FIRST_THREAD_COMMENT.reportActionID]: FIRST_THREAD_COMMENT});
        await waitForBatchedUpdates();
    });

    it('finds the expense thread that holds the linked comment in a report with several expenses', async () => {
        // Given a report with two expenses and a comment linked on its route that is stored under the first expense's thread,
        // as when a link made while the report had one expense is reopened after another expense joined it

        // When the thread of the comment is looked up
        const {result} = renderHook(() => useLinkedCommentTransactionThreadReportID(EXPENSE_REPORT_ID, FIRST_THREAD_COMMENT.reportActionID));

        // Then it is the first expense's thread, the one the comment's own route shows it in
        await waitFor(() => {
            expect(result.current).toBe(FIRST_THREAD_REPORT_ID);
        });
    });

    it('finds the thread once its comments load', async () => {
        // Given a comment linked on the report's route whose expense thread isn't loaded yet
        const {result} = renderHook(() => useLinkedCommentTransactionThreadReportID(EXPENSE_REPORT_ID, SECOND_THREAD_COMMENT.reportActionID));
        await waitForBatchedUpdates();
        expect(result.current).toBeUndefined();

        // When the thread's comments load
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${SECOND_THREAD_REPORT_ID}`, {[SECOND_THREAD_COMMENT.reportActionID]: SECOND_THREAD_COMMENT});

        // Then the thread is found, because the comments of each expense thread read are watched
        await waitFor(() => {
            expect(result.current).toBe(SECOND_THREAD_REPORT_ID);
        });
    });

    it("finds no thread for one of the report's own comments", async () => {
        // Given a link to a comment of the report itself

        // When the thread of the comment is looked up
        const {result} = renderHook(() => useLinkedCommentTransactionThreadReportID(EXPENSE_REPORT_ID, REPORT_COMMENT.reportActionID));
        await waitForBatchedUpdates();

        // Then there is none, so the report keeps showing its own comment
        expect(result.current).toBeUndefined();
    });

    it('finds no thread when nothing is linked', async () => {
        // Given a report route without a linked comment, which is how reports are usually opened

        // When the thread is looked up, as each report screen does while it renders
        const {result} = renderHook(() => useLinkedCommentTransactionThreadReportID(EXPENSE_REPORT_ID, undefined));
        await waitForBatchedUpdates();

        // Then there is none, so a report opened without a link is never sent to one of its expense threads
        expect(result.current).toBeUndefined();
    });
});
