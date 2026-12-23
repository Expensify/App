import {act, renderHook} from '@testing-library/react-native';

import useTodoCardData from '@pages/TodoStack/useTodoCardData';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction, Transaction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const TRANSACTION_ID = '1';
const QUEUED_REPORT_ID = '10';
const NEW_REPORT_ID = '11';
const QUEUED_POLICY_ID = 'A';
const NEW_POLICY_ID = 'B';
const EXPENSE_THREAD_REPORT_ID = '30';
const REJECTION_THREAD_REPORT_ID = '31';

async function setQueuedExpense() {
    await act(async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, createMock<Transaction>({transactionID: TRANSACTION_ID, reportID: QUEUED_REPORT_ID}));
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${QUEUED_REPORT_ID}`, createMock<Report>({reportID: QUEUED_REPORT_ID, policyID: QUEUED_POLICY_ID, type: CONST.REPORT.TYPE.EXPENSE}));
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${QUEUED_POLICY_ID}`, createMock<Policy>({id: QUEUED_POLICY_ID}));
    });
}

describe('useTodoCardData', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('follows an expense that moved to another report after its card was queued', async () => {
        // Given an expense queued on a report in one workspace, and a report in another workspace
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, createMock<Transaction>({transactionID: TRANSACTION_ID, reportID: QUEUED_REPORT_ID}));
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${QUEUED_REPORT_ID}`, createMock<Report>({reportID: QUEUED_REPORT_ID, policyID: QUEUED_POLICY_ID, type: CONST.REPORT.TYPE.EXPENSE}));
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${NEW_REPORT_ID}`, createMock<Report>({reportID: NEW_REPORT_ID, policyID: NEW_POLICY_ID, type: CONST.REPORT.TYPE.EXPENSE}));
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${QUEUED_POLICY_ID}`, createMock<Policy>({id: QUEUED_POLICY_ID}));
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${NEW_POLICY_ID}`, createMock<Policy>({id: NEW_POLICY_ID}));
        });
        const {result} = renderHook(() => useTodoCardData(TRANSACTION_ID, QUEUED_REPORT_ID));
        await waitForBatchedUpdatesWithAct();
        expect(result.current.policy?.id).toBe(QUEUED_POLICY_ID);

        // When the expense moves to the other report while its card is still queued
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, {reportID: NEW_REPORT_ID});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the card reads the report and workspace the expense is on now, so it offers that workspace's categories
        expect(result.current.expenseReport?.reportID).toBe(NEW_REPORT_ID);
        expect(result.current.policy?.id).toBe(NEW_POLICY_ID);
    });

    it('reads the thread of the action that created the expense, not of a rejection listed before it', async () => {
        // Given an expense whose report holds a rejection action for it before the action that created it
        await setQueuedExpense();
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${QUEUED_REPORT_ID}`, {
                rejection: createMock<ReportAction>({
                    reportActionID: 'rejection',
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    childReportID: REJECTION_THREAD_REPORT_ID,
                    originalMessage: {IOUTransactionID: TRANSACTION_ID, type: CONST.IOU.REPORT_ACTION_TYPE.REJECT},
                }),
                creation: createMock<ReportAction>({
                    reportActionID: 'creation',
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    childReportID: EXPENSE_THREAD_REPORT_ID,
                    originalMessage: {IOUTransactionID: TRANSACTION_ID, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE},
                }),
            });
        });

        // When the card reads its data
        const {result} = renderHook(() => useTodoCardData(TRANSACTION_ID, QUEUED_REPORT_ID));
        await waitForBatchedUpdatesWithAct();

        // Then its comments, composer and link go to the expense's own thread
        expect(result.current.iouAction?.reportActionID).toBe('creation');
        expect(result.current.transactionThreadReportID).toBe(EXPENSE_THREAD_REPORT_ID);
    });

    it.each([
        {name: 'lets a user comment', blockedUntil: undefined, expectedCanComment: true},
        {name: "doesn't let a user blocked from chat comment", blockedUntil: '2999-01-01 00:00:00', expectedCanComment: false},
    ])('$name', async ({blockedUntil, expectedCanComment}) => {
        // Given an expense the user can write to, and a chat block or none
        await setQueuedExpense();
        if (blockedUntil) {
            await act(async () => {
                await Onyx.set(ONYXKEYS.NVP_BLOCKED_FROM_CHAT, blockedUntil);
            });
        }

        // When the card reads its data
        const {result} = renderHook(() => useTodoCardData(TRANSACTION_ID, QUEUED_REPORT_ID));
        await waitForBatchedUpdatesWithAct();

        // Then the card offers the composer only when the full expense would
        expect(result.current.canComment).toBe(expectedCanComment);
    });
});
