import type {TransactionListItemType} from '@components/Search/SearchList/ListItem/types';

import {createTransactionThreadReport, setOptimisticTransactionThread} from '@libs/actions/Report';
import type {TransactionThreadNavigationDescriptor} from '@libs/TransactionThreadNavigationUtils';
import {getMovedSentMoneyThreadReportID, getOrCreateTransactionThreadReportID, getReportIDToOpenForExpense} from '@libs/TransactionThreadNavigationUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction, Transaction} from '@src/types/onyx';

/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-return -- jest factory mocks use CommonJS require() which returns untyped modules */
import Onyx from 'react-native-onyx';

import {actionR14932} from '../../../__mocks__/reportData/actions';
import {transactionR14932} from '../../../__mocks__/reportData/transactions';
import createMock from '../../utils/createMock';
import {getCurrencyDecimalsLocal} from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@libs/actions/Report', () => {
    const actual = jest.requireActual('@libs/actions/Report');
    return {
        ...actual,
        createTransactionThreadReport: jest.fn(() => ({reportID: 'created_thread'})),
        setOptimisticTransactionThread: jest.fn(),
    };
});

const mockCreateTransactionThreadReport = jest.mocked(createTransactionThreadReport);
const mockSetOptimisticTransactionThread = jest.mocked(setOptimisticTransactionThread);

const CONTEXT = {
    introSelected: undefined,
    currentUserEmail: 'me@test.com',
    currentUserAccountID: 1,
    personalDetails: undefined,
    conciergeChat: undefined,
    isSelfTourViewed: undefined,
    hasCompletedGuidedSetupFlow: undefined,
};

function buildTransaction(transactionID: string, reportID: string): Transaction {
    return {transactionID, reportID, amount: 0, created: '', currency: 'USD', merchant: '', comment: {}};
}

function buildIOUAction(reportActionID: string, childReportID?: string): ReportAction {
    return {...actionR14932, reportActionID, childReportID};
}

function buildSentMoneyAction(reportActionID: string, childReportID?: string): ReportAction {
    return {
        ...buildIOUAction(reportActionID, childReportID),
        originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, IOUTransactionID: 'TRANSACTION_ID_R14932', IOUDetails: {amount: 100, currency: 'USD', comment: ''}},
    };
}

describe('getReportIDToOpenForExpense', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockCreateTransactionThreadReport.mockClear();
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('returns the snapshot-resolved thread for an unreported (tracked) expense', () => {
        const expense: TransactionThreadNavigationDescriptor = {
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            transaction: buildTransaction('t1', CONST.REPORT.UNREPORTED_REPORT_ID),
            reportAction: buildIOUAction('a1', 'self_dm_thread'),
        };

        expect(getReportIDToOpenForExpense(expense, CONTEXT)).toBe('self_dm_thread');
        expect(mockCreateTransactionThreadReport).not.toHaveBeenCalled();
    });

    it('returns the snapshot thread (childReportID) without touching the main collection when it is already known', () => {
        const expense: TransactionThreadNavigationDescriptor = {
            reportID: 'parent1',
            transaction: buildTransaction('t1', 'parent1'),
            reportAction: buildIOUAction('a1', 'snapshot_thread'),
        };

        expect(getReportIDToOpenForExpense(expense, CONTEXT)).toBe('snapshot_thread');
        expect(mockCreateTransactionThreadReport).not.toHaveBeenCalled();
    });

    it('returns the parent report (not the pay message thread) for a sent-money (pay) action', () => {
        const expense: TransactionThreadNavigationDescriptor = {
            reportID: 'parentPay',
            transaction: buildTransaction('t1', 'parentPay'),
            // The pay action's childReportID is the "marked as paid" system message thread. Opening the paid
            // expense must land on the report itself, not that thread.
            reportAction: buildSentMoneyAction('a1', 'pay_message_thread'),
        };

        expect(getReportIDToOpenForExpense(expense, CONTEXT)).toBe('parentPay');
        expect(mockCreateTransactionThreadReport).not.toHaveBeenCalled();
    });

    it('returns the parent report when only the live action is a sent-money (pay) action', async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}parentPayLive`, {a1: buildSentMoneyAction('a1', 'pay_message_thread')});
        await waitForBatchedUpdates();

        // An optimistic or offline paid expense is absent from the Search snapshot, so it arrives without a
        // reportAction and the pay action is only reachable through the main reportActions collection.
        const expense: TransactionThreadNavigationDescriptor = {reportID: 'parentPayLive', transaction: buildTransaction(transactionR14932.transactionID, 'parentPayLive')};

        expect(getReportIDToOpenForExpense(expense, CONTEXT)).toBe('parentPayLive');
        expect(mockCreateTransactionThreadReport).not.toHaveBeenCalled();
    });

    it('resolves the thread from the main reportActions collection when the snapshot has no thread', async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}parent2`, {a1: buildIOUAction('a1', 'main_thread')});
        await waitForBatchedUpdates();

        const expense: TransactionThreadNavigationDescriptor = {reportID: 'parent2', transaction: buildTransaction(transactionR14932.transactionID, 'parent2')};

        expect(getReportIDToOpenForExpense(expense, CONTEXT)).toBe('main_thread');
        expect(mockCreateTransactionThreadReport).not.toHaveBeenCalled();
    });

    it('creates the thread from the snapshot action/report when the expense is only in the Search snapshot, not the main Onyx collection', () => {
        const expense: TransactionThreadNavigationDescriptor = {
            reportID: 'parent3',
            transaction: buildTransaction('t3', 'parent3'),
            reportAction: buildIOUAction('a3'),
            report: {reportID: 'parent3'} as Report,
        };

        expect(getReportIDToOpenForExpense(expense, CONTEXT)).toBe('created_thread');
        expect(mockCreateTransactionThreadReport).toHaveBeenCalledTimes(1);
        expect(mockCreateTransactionThreadReport).toHaveBeenCalledWith(
            expect.objectContaining({
                iouReport: expect.objectContaining({reportID: 'parent3'}),
                iouReportAction: expect.objectContaining({reportActionID: 'a3'}),
                transaction: expect.objectContaining({transactionID: 't3'}),
            }),
        );
    });

    it('falls back to the parent report when no IOU action exists anywhere', () => {
        const expense: TransactionThreadNavigationDescriptor = {reportID: 'parent4', transaction: buildTransaction('t4', 'parent4')};

        expect(getReportIDToOpenForExpense(expense, CONTEXT)).toBe('parent4');
        expect(mockCreateTransactionThreadReport).not.toHaveBeenCalled();
    });

    describe('an expense whose thread is known but not stored', () => {
        beforeEach(() => {
            mockSetOptimisticTransactionThread.mockClear();
        });

        it('sets the thread without a read time when its IOU action is stored', async () => {
            // Given an expense whose IOU action is stored with its thread ID, while the thread itself was never opened on this device
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}parent5`, {a1: buildIOUAction('a1', 'main_thread')});
            await waitForBatchedUpdates();
            const expense: TransactionThreadNavigationDescriptor = {
                reportID: 'parent5',
                transaction: buildTransaction(transactionR14932.transactionID, 'parent5'),
                reportAction: buildIOUAction('a1', 'main_thread'),
                report: {reportID: 'parent5', policyID: 'policy5'},
            };

            // When it is opened
            const reportID = getReportIDToOpenForExpense(expense, CONTEXT);

            // Then the thread is set so the page can show the expense, with the time of the expense's action and so without a read time, which only OpenReport knows
            expect(reportID).toBe('main_thread');
            expect(mockSetOptimisticTransactionThread).toHaveBeenCalledTimes(1);
            expect(mockSetOptimisticTransactionThread).toHaveBeenCalledWith('main_thread', 'parent5', 'a1', 'policy5', actionR14932.created);
            expect(mockCreateTransactionThreadReport).not.toHaveBeenCalled();
        });

        it('leaves a stored thread as it is', async () => {
            // Given an expense whose thread is already stored
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}parent5`, {a1: buildIOUAction('a1', 'main_thread')});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}main_thread`, {reportID: 'main_thread', lastReadTime: '2026-01-01 09:00:00.000'});
            await waitForBatchedUpdates();
            const expense: TransactionThreadNavigationDescriptor = {reportID: 'parent5', transaction: buildTransaction(transactionR14932.transactionID, 'parent5')};

            // When it is opened
            const reportID = getReportIDToOpenForExpense(expense, CONTEXT);

            // Then the stored thread is opened and not written again
            expect(reportID).toBe('main_thread');
            expect(mockSetOptimisticTransactionThread).not.toHaveBeenCalled();
        });

        it('sets nothing when only the search results hold the IOU action', () => {
            // Given an expense whose IOU action comes only from the search results
            const expense: TransactionThreadNavigationDescriptor = {
                reportID: 'parent6',
                transaction: buildTransaction('t6', 'parent6'),
                reportAction: buildIOUAction('a6', 'snapshot_thread'),
            };

            // When it is opened
            const reportID = getReportIDToOpenForExpense(expense, CONTEXT);

            // Then it opens the thread as before, without setting it, because the thread could not be tied to a stored action
            expect(reportID).toBe('snapshot_thread');
            expect(mockSetOptimisticTransactionThread).not.toHaveBeenCalled();
        });

        it("opens the stored action's thread when the search results carry an empty thread ID", async () => {
            // Given a stored IOU action with its thread, and search results whose copy of that action has an empty thread ID
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}parent7`, {a1: buildIOUAction('a1', 'main_thread')});
            await waitForBatchedUpdates();
            const expense: TransactionThreadNavigationDescriptor = {
                reportID: 'parent7',
                transaction: buildTransaction(transactionR14932.transactionID, 'parent7'),
                reportAction: buildIOUAction('a1', ''),
            };

            // When it is opened
            const reportID = getReportIDToOpenForExpense(expense, CONTEXT);

            // Then the stored thread is opened and no second thread is created
            expect(reportID).toBe('main_thread');
            expect(mockCreateTransactionThreadReport).not.toHaveBeenCalled();
        });
    });

    /**
     * An unreported (tracked) expense keeps its IOU action in the self-DM, since report "0" is a placeholder rather
     * than a report. Resolving from there is the only way such an expense opens at all.
     */
    describe('unreported (tracked) expenses', () => {
        const buildUnreportedExpense = (transactionID: string, reportAction?: ReportAction): TransactionThreadNavigationDescriptor => ({
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            transaction: buildTransaction(transactionID, CONST.REPORT.UNREPORTED_REPORT_ID),
            reportAction,
        });

        beforeEach(async () => {
            await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, 'selfDM');
            await waitForBatchedUpdates();
        });

        it("resolves the thread from the self-DM's report actions when the snapshot has no thread", async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}selfDM`, {a1: buildIOUAction('a1', 'self_dm_thread')});
            await waitForBatchedUpdates();

            expect(getReportIDToOpenForExpense(buildUnreportedExpense(transactionR14932.transactionID), CONTEXT)).toBe('self_dm_thread');
            expect(mockCreateTransactionThreadReport).not.toHaveBeenCalled();
        });

        /**
         * Regression guard: this used to fall through to report "0", which is not a report that can be opened. The
         * prev/next carousel enabled the arrow from the transaction alone and then had nowhere to navigate, so the
         * press did nothing at all.
         */
        it("creates the thread when the self-DM's IOU action has none yet", async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}selfDM`, {a1: buildIOUAction('a1')});
            await waitForBatchedUpdates();

            expect(getReportIDToOpenForExpense(buildUnreportedExpense(transactionR14932.transactionID), CONTEXT)).toBe('created_thread');
            expect(mockCreateTransactionThreadReport).toHaveBeenCalledWith(
                expect.objectContaining({
                    // Report "0" is a placeholder, so there is no parent expense report to build the thread from;
                    // createTransactionThreadReport parents it to the self-DM off the transaction instead.
                    iouReport: undefined,
                    iouReportAction: expect.objectContaining({reportActionID: 'a1'}),
                    transaction: expect.objectContaining({transactionID: transactionR14932.transactionID}),
                }),
            );
        });

        it('creates the thread from the snapshot action when the self-DM actions were never fetched', () => {
            expect(getReportIDToOpenForExpense(buildUnreportedExpense('t5', buildIOUAction('a5')), CONTEXT)).toBe('created_thread');
            expect(mockCreateTransactionThreadReport).toHaveBeenCalledWith(expect.objectContaining({iouReportAction: expect.objectContaining({reportActionID: 'a5'})}));
        });

        it('falls back to the unreported placeholder when no IOU action exists anywhere', () => {
            expect(getReportIDToOpenForExpense(buildUnreportedExpense('t6'), CONTEXT)).toBe(CONST.REPORT.UNREPORTED_REPORT_ID);
            expect(mockCreateTransactionThreadReport).not.toHaveBeenCalled();
        });

        it('opens an unreported pending card expense from Insights when it has no IOU action', () => {
            // Given a pending expense on a managed card held by another member.
            const reportID = CONST.REPORT.UNREPORTED_REPORT_ID;
            const transaction = createMock<TransactionListItemType>({
                transactionID: 'pending-card-transaction',
                reportID,
                currency: CONST.CURRENCY.USD,
                status: CONST.TRANSACTION.STATUS.PENDING,
                managedCard: true,
                from: {accountID: CONTEXT.currentUserAccountID + 1},
            });
            const searchSnapshotHash = 67890;

            // When its Insights row or carousel entry resolves the expense.
            const targetReportID = getReportIDToOpenForExpense({reportID, transaction, searchSnapshotHash}, {...CONTEXT, getCurrencyDecimals: getCurrencyDecimalsLocal});

            // Then it opens a real thread for the transaction in the cardholder's self-DM.
            expect(targetReportID).toBe('created_thread');
            expect(mockCreateTransactionThreadReport).toHaveBeenCalledWith(
                expect.objectContaining({
                    isOwnedByCurrentUser: false,
                    selfDMReportID: undefined,
                    snapshotHash: searchSnapshotHash,
                    transaction: expect.objectContaining({transactionID: transaction.transactionID, status: CONST.TRANSACTION.STATUS.PENDING}),
                }),
            );
        });
    });
});

describe('getOrCreateTransactionThreadReportID', () => {
    const iouReport = {reportID: 'parent', policyID: 'policy1'} as Report;

    beforeEach(() => {
        mockCreateTransactionThreadReport.mockClear();
        mockSetOptimisticTransactionThread.mockClear();
    });

    it('returns the existing thread without side effects when it is already in Onyx', () => {
        const reportID = getOrCreateTransactionThreadReportID(
            {
                threadReportID: 'existing_thread',
                threadReportExists: true,
                iouReport,
                iouReportAction: buildIOUAction('a1', 'existing_thread'),
                transaction: buildTransaction('t1', 'parent'),
            },
            CONTEXT,
        );

        expect(reportID).toBe('existing_thread');
        expect(mockSetOptimisticTransactionThread).not.toHaveBeenCalled();
        expect(mockCreateTransactionThreadReport).not.toHaveBeenCalled();
    });

    it('optimistically materializes the existing thread when it has not been fetched to Onyx yet', () => {
        const reportID = getOrCreateTransactionThreadReportID(
            {
                threadReportID: 'existing_thread',
                threadReportExists: false,
                iouReport,
                iouReportAction: buildIOUAction('a1', 'existing_thread'),
                transaction: buildTransaction('t1', 'parent'),
            },
            CONTEXT,
        );

        expect(reportID).toBe('existing_thread');
        expect(mockSetOptimisticTransactionThread).toHaveBeenCalledTimes(1);
        expect(mockSetOptimisticTransactionThread).toHaveBeenCalledWith('existing_thread', 'parent', 'a1', 'policy1');
        expect(mockCreateTransactionThreadReport).not.toHaveBeenCalled();
    });

    it('creates a new thread when none exists yet', () => {
        const reportID = getOrCreateTransactionThreadReportID(
            {
                threadReportID: undefined,
                threadReportExists: false,
                iouReport,
                iouReportAction: buildIOUAction('a1'),
                transaction: buildTransaction('t1', 'parent'),
            },
            CONTEXT,
        );

        expect(reportID).toBe('created_thread');
        expect(mockSetOptimisticTransactionThread).not.toHaveBeenCalled();
        expect(mockCreateTransactionThreadReport).toHaveBeenCalledTimes(1);
        expect(mockCreateTransactionThreadReport).toHaveBeenCalledWith(
            expect.objectContaining({
                iouReport: expect.objectContaining({reportID: 'parent'}),
                iouReportAction: expect.objectContaining({reportActionID: 'a1'}),
                transaction: expect.objectContaining({transactionID: 't1'}),
            }),
        );
    });
});

describe('getMovedSentMoneyThreadReportID', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockSetOptimisticTransactionThread.mockClear();
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it("opens the pay action's thread once a Pay someone report is moved to a workspace", async () => {
        // Given a Pay someone report moved to a workspace, which is now an expense report that keeps only the pay action
        // for its money, and whose pay thread hasn't been fetched
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}movedPay`, {reportID: 'movedPay', type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}movedPay`, {a1: buildSentMoneyAction('a1', 'pay_thread')});
        await waitForBatchedUpdates();

        // When the carousel resolves where that money opens
        const reportID = getMovedSentMoneyThreadReportID({reportID: 'movedPay', transaction: buildTransaction(transactionR14932.transactionID, 'movedPay')});

        // Then it is the pay action's thread, set optimistically, since the report itself would show a table
        expect(reportID).toBe('pay_thread');
        expect(mockSetOptimisticTransactionThread).toHaveBeenCalledWith('pay_thread', 'movedPay', 'a1', 'policy1');
    });

    it('uses the pay action from the Search snapshot when the report actions are not loaded', () => {
        // Given a moved Pay someone report known only from the Search snapshot, with its pay action
        const expense: TransactionThreadNavigationDescriptor = {
            reportID: 'movedPaySnapshot',
            transaction: buildTransaction(transactionR14932.transactionID, 'movedPaySnapshot'),
            reportAction: buildSentMoneyAction('a1', 'pay_thread'),
            report: {reportID: 'movedPaySnapshot', type: CONST.REPORT.TYPE.EXPENSE},
        };

        // When the carousel resolves where that money opens
        const reportID = getMovedSentMoneyThreadReportID(expense);

        // Then it is the pay action's thread
        expect(reportID).toBe('pay_thread');
    });

    it('leaves a Pay someone report that is still an IOU report to open itself', async () => {
        // Given a Pay someone report that wasn't moved, which shows the money itself in either view
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}iouPay`, {reportID: 'iouPay', type: CONST.REPORT.TYPE.IOU});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}iouPay`, {a1: buildSentMoneyAction('a1', 'pay_thread')});
        await waitForBatchedUpdates();

        // When the carousel resolves where that money opens
        const reportID = getMovedSentMoneyThreadReportID({reportID: 'iouPay', transaction: buildTransaction(transactionR14932.transactionID, 'iouPay')});

        // Then there is no thread to open instead, so the report keeps opening
        expect(reportID).toBeUndefined();
        expect(mockSetOptimisticTransactionThread).not.toHaveBeenCalled();
    });

    it('does not treat an expense created on the report as sent money', async () => {
        // Given an expense report whose expense has its creation action, not a pay action
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}expenseReport`, {reportID: 'expenseReport', type: CONST.REPORT.TYPE.EXPENSE});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}expenseReport`, {a1: buildIOUAction('a1', 'expense_thread')});
        await waitForBatchedUpdates();

        // When the carousel resolves where that expense opens
        const reportID = getMovedSentMoneyThreadReportID({reportID: 'expenseReport', transaction: buildTransaction(transactionR14932.transactionID, 'expenseReport')});

        // Then this leaves it to the usual resolution
        expect(reportID).toBeUndefined();
    });
});
