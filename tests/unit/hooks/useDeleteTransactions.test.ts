import {act, renderHook} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useDeleteTransactions from '@hooks/useDeleteTransactions';

import {updateSplitTransactions} from '@libs/actions/IOU/SplitTransactionUpdate';
import {WRITE_COMMANDS} from '@libs/API/types';
import {buildOptimisticIOUReportAction} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import DateUtils from '@src/libs/DateUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportActions} from '@src/types/onyx';
import type ReportAction from '@src/types/onyx/ReportAction';
import type Transaction from '@src/types/onyx/Transaction';

import Onyx from 'react-native-onyx';

import {createExpenseReport, createSelfDM} from '../../utils/collections/reports';
import getOnyxValue from '../../utils/getOnyxValue';
import {expectAPICommandToHaveBeenCalled, expectAPICommandToHaveBeenCalledWith, getCurrencyDecimalsLocal, getFetchMockCalls, getGlobalFetchMock} from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    dismissModal: jest.fn(),
    goBack: jest.fn(),
    getTopmostReportId: jest.fn(() => '1'),
    setNavigationActionToMicrotaskQueue: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    getReportRouteByID: jest.fn(),
    getActiveRoute: jest.fn(),
    navigationRef: {getRootState: jest.fn(), isReady: jest.fn(() => true)},
}));
jest.mock('@react-navigation/native');
jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => jest.fn());
jest.mock('@libs/Navigation/helpers/isReportTopmostSplitNavigator', () => jest.fn());
jest.mock('@libs/actions/IOU/SplitTransactionUpdate', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/IOU/SplitTransactionUpdate'),
    updateSplitTransactions: jest.fn(),
}));
jest.mock('@src/libs/actions/Report', () => ({
    ...jest.requireActual<Record<string, unknown>>('@src/libs/actions/Report'),
    setDeleteTransactionNavigateBackUrl: jest.fn(),
}));

let mockIsNetworkOffline = false;
jest.mock('@libs/NetworkState', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/NetworkState'),
    getIsOffline: () => mockIsNetworkOffline,
}));

const RORY_EMAIL = 'rory@expensifail.com';
const RORY_ACCOUNT_ID = 3;
const COPILOT_EMAIL = 'copilot@expensifail.com';
const COPILOT_ACCOUNT_ID = 4;

beforeAll(() => {
    Onyx.init({keys: ONYXKEYS});
    return waitForBatchedUpdates();
});

beforeEach(async () => {
    global.fetch = getGlobalFetchMock();
    mockIsNetworkOffline = false;
    await Onyx.clear();
    await Onyx.multiSet({
        [ONYXKEYS.SESSION]: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
        [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
    });
});

describe('useDeleteTransactions', () => {
    it('deletes the self-DM IOU action along with an unreported expense instead of leaving an orphaned preview', async () => {
        // Given an unreported (self-DM) expense whose IOU action lives in the self-DM chat, with no IOU report
        const selfDMReport = createSelfDM(2, RORY_ACCOUNT_ID);
        const transactionID = 'unreported-transaction';
        const transaction: Transaction = {
            transactionID,
            amount: -10000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {comment: 'Test comment'},
            created: DateUtils.getDBTime(),
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
        };
        const iouAction: ReportAction = {
            ...buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                amount: 10000,
                currency: 'USD',
                comment: '',
                participants: [{accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}],
                transactionID,
                isPersonalTrackingExpense: true,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            }),
            reportID: selfDMReport.reportID,
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
        await Onyx.merge(ONYXKEYS.SELF_DM_REPORT_ID, selfDMReport.reportID);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`, {[iouAction.reportActionID]: iouAction});
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useDeleteTransactions({report: selfDMReport, reportActions: [iouAction]}), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdates();

        // When the expense is deleted (e.g. from Search / a bulk selection)
        act(() => {
            result.current.deleteTransactions([transactionID], {}, {});
        });
        await waitForBatchedUpdates();

        // Then the IOU action in the self-DM report is emptied out along with the transaction
        const selfDMActions = (await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`)) as ReportActions | undefined;
        const deletedAction = selfDMActions?.[iouAction.reportActionID];
        expect(Array.isArray(deletedAction?.message) ? deletedAction?.message.at(0)?.html : undefined).toBe('');

        // And the report actions are keyed on the self-DM report, not on a missing IOU report
        await expect(getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}undefined`)).resolves.toBeFalsy();
    });

    it('deletes an expense that has no IOU action instead of silently skipping it', async () => {
        // Given an expense on an expense report whose IOU action was never created
        const expenseReport = createExpenseReport(1);
        const transactionID = 'transaction';
        const transaction: Transaction = {
            transactionID,
            amount: -10000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {comment: 'Test comment'},
            created: DateUtils.getDBTime(),
            reportID: expenseReport.reportID,
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useDeleteTransactions({report: expenseReport, reportActions: []}), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdates();

        // When the expense is bulk-deleted from Search
        act(() => {
            result.current.deleteTransactions([transactionID], {}, {});
        });
        await waitForBatchedUpdates();

        // Then DeleteMoneyRequest is sent with the transaction ID, since the API deletes expenses without an IOU action
        expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.DELETE_MONEY_REQUEST, 1);
        expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.DELETE_MONEY_REQUEST, 0, {transactionID});

        // And the expense is removed from Onyx once the request succeeds
        await expect(getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`)).resolves.toBeFalsy();
    });

    it('finds the IOU action in the Onyx collection when the passed report actions miss it', async () => {
        // Given an expense whose IOU action is in Onyx but not in the paginated report actions passed to the hook
        const expenseReport = createExpenseReport(1);
        const transactionID = 'transaction';
        const transaction: Transaction = {
            transactionID,
            amount: -10000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {comment: 'Test comment'},
            created: DateUtils.getDBTime(),
            reportID: expenseReport.reportID,
        };
        const iouAction: ReportAction = {
            ...buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: 10000,
                currency: 'USD',
                comment: '',
                participants: [{accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}],
                transactionID,
                iouReportID: expenseReport.reportID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            }),
            reportID: expenseReport.reportID,
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, {[iouAction.reportActionID]: iouAction});
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useDeleteTransactions({report: expenseReport, reportActions: []}), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdates();

        // When the expense is deleted
        act(() => {
            result.current.deleteTransactions([transactionID], {}, {});
        });
        await waitForBatchedUpdates();

        // Then DeleteMoneyRequest is sent with the IOU action found in the collection, so its optimistic cleanup runs
        expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.DELETE_MONEY_REQUEST, 0, {transactionID, reportActionID: iouAction.reportActionID});
    });

    it('finds the IOU action of an unreported expense under the self-DM report when the passed report actions miss it', async () => {
        // Given an unreported expense whose IOU action lives in the self-DM chat, and no report actions passed to the hook
        const selfDMReport = createSelfDM(2, RORY_ACCOUNT_ID);
        const transactionID = 'unreported-transaction';
        const transaction: Transaction = {
            transactionID,
            amount: -10000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {comment: 'Test comment'},
            created: DateUtils.getDBTime(),
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
        };
        const iouAction: ReportAction = {
            ...buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                amount: 10000,
                currency: 'USD',
                comment: '',
                participants: [{accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}],
                transactionID,
                isPersonalTrackingExpense: true,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            }),
            reportID: selfDMReport.reportID,
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
        await Onyx.merge(ONYXKEYS.SELF_DM_REPORT_ID, selfDMReport.reportID);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`, {[iouAction.reportActionID]: iouAction});
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useDeleteTransactions({report: selfDMReport, reportActions: []}), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdates();

        // When the expense is deleted
        act(() => {
            result.current.deleteTransactions([transactionID], {}, {});
        });
        await waitForBatchedUpdates();

        // Then the tracked-expense cleanup still empties the self-DM IOU action, because it was found under the self-DM report rather than under reportID '0'
        const selfDMActions = (await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`)) as ReportActions | undefined;
        const deletedAction = selfDMActions?.[iouAction.reportActionID];
        expect(Array.isArray(deletedAction?.message) ? deletedAction?.message.at(0)?.html : undefined).toBe('');
    });

    it('picks each expense its own IOU action when a copilot deletes several expenses of one report, preferring a live action from either source', async () => {
        // Given a copilot and three expenses on one report: the first has a deleted action in Onyx and a live one only in the passed actions,
        // the second has its action only in Onyx, and the third only in the passed actions
        const expenseReport = createExpenseReport(1);
        const buildTransaction = (transactionID: string): Transaction => ({
            transactionID,
            amount: -10000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {comment: 'Test comment'},
            created: DateUtils.getDBTime(),
            reportID: expenseReport.reportID,
        });
        const buildIOUAction = (transactionID: string, reportActionID: string): ReportAction => ({
            ...buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: 10000,
                currency: 'USD',
                comment: '',
                participants: [{accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}],
                transactionID,
                iouReportID: expenseReport.reportID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            }),
            reportActionID,
            reportID: expenseReport.reportID,
            pendingAction: null,
        });
        const deletedAction: ReportAction = {...buildIOUAction('t1', 'deleted-action'), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE};
        const liveAction = buildIOUAction('t1', 'live-action');
        const collectionOnlyAction = buildIOUAction('t2', 'collection-action');
        const passedOnlyAction = buildIOUAction('t3', 'passed-action');

        await Onyx.merge(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: COPILOT_EMAIL}});
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[COPILOT_ACCOUNT_ID]: {accountID: COPILOT_ACCOUNT_ID, login: COPILOT_EMAIL}});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
        for (const transactionID of ['t1', 't2', 't3']) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, buildTransaction(transactionID));
        }
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, {
            [deletedAction.reportActionID]: deletedAction,
            [collectionOnlyAction.reportActionID]: collectionOnlyAction,
        });
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useDeleteTransactions({report: expenseReport, reportActions: [liveAction, passedOnlyAction]}), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdates();

        // When the three expenses are deleted together
        act(() => {
            result.current.deleteTransactions(['t1', 't2', 't3'], {}, {});
        });
        await waitForBatchedUpdates();

        // Then each DeleteMoneyRequest carries the action the single-expense lookup would pick for that expense
        expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.QUEUE_BULK_DELETE_EXPENSES, 0);
        expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.DELETE_MONEY_REQUEST, 3);
        expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.DELETE_MONEY_REQUEST, 0, {transactionID: 't1', reportActionID: liveAction.reportActionID});
        expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.DELETE_MONEY_REQUEST, 1, {transactionID: 't2', reportActionID: collectionOnlyAction.reportActionID});
        expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.DELETE_MONEY_REQUEST, 2, {transactionID: 't3', reportActionID: passedOnlyAction.reportActionID});
    });

    describe('several expenses of one report', () => {
        const expenseReport = createExpenseReport(1);
        const buildTransaction = (transactionID: string, originalTransactionID?: string): Transaction => ({
            transactionID,
            amount: -10000,
            currency: CONST.CURRENCY.USD,
            merchant: 'Test Merchant',
            comment: {comment: 'Test comment', originalTransactionID},
            created: DateUtils.getDBTime(),
            reportID: expenseReport.reportID,
        });
        const iouAction: ReportAction = {
            ...buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: 10000,
                currency: CONST.CURRENCY.USD,
                comment: '',
                participants: [{accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}],
                transactionID: 't1',
                iouReportID: expenseReport.reportID,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            }),
            reportID: expenseReport.reportID,
            childReportID: 'thread1',
        };

        async function deleteExpenses(transactions: Transaction[]) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            for (const transaction of transactions) {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            }
            await waitForBatchedUpdates();

            const {result} = renderHook(() => useDeleteTransactions({report: expenseReport, reportActions: [iouAction]}), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdates();
            const transactionIDs = transactions.map(({transactionID}) => transactionID);
            const deleteResult = result.current.deleteTransactions(transactionIDs, {}, {});
            await waitForBatchedUpdates();
            return deleteResult;
        }

        function getBulkDeletedTransactionIDs() {
            const body = getFetchMockCalls(WRITE_COMMANDS.QUEUE_BULK_DELETE_EXPENSES).at(0)?.[1]?.body;
            return body instanceof FormData ? body.get('transactionIDList') : undefined;
        }

        it('deletes them in one request', async () => {
            // Given two expenses

            // When they are deleted together
            const deleteResult = await deleteExpenses([buildTransaction('t1'), buildTransaction('t2')]);

            // Then one request covers both, and the caller still learns which expense chats are gone
            expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.QUEUE_BULK_DELETE_EXPENSES, 1);
            expect(getBulkDeletedTransactionIDs()).toBe('t1,t2');
            expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.DELETE_MONEY_REQUEST, 0);
            expect(deleteResult).toEqual({action: 'deleted', deletedTransactionThreadReportIDs: ['thread1']});
        });

        it('leaves a split out of the request', async () => {
            // Given two expenses and the last split of another expense

            // When they are deleted together
            await deleteExpenses([buildTransaction('t1'), buildTransaction('t2'), buildTransaction('split', 'original')]);

            // Then the split is deleted on its own
            expect(getBulkDeletedTransactionIDs()).toBe('t1,t2');
            expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.DELETE_MONEY_REQUEST, 1);
            expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.DELETE_MONEY_REQUEST, 0, {transactionID: 'split'});
        });

        it('deletes each expense right away when offline', async () => {
            // Given a user who is offline
            mockIsNetworkOffline = true;

            // When they delete two expenses together
            await deleteExpenses([buildTransaction('t1'), buildTransaction('t2')]);

            // Then both expenses show as deleted before any request goes out
            const transactions = await Promise.all(['t1', 't2'].map((transactionID) => getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`)));
            expect(transactions.map((transaction) => transaction?.pendingAction)).toEqual([CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE]);
            expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.QUEUE_BULK_DELETE_EXPENSES, 0);
        });
    });

    it('keeps only the live split siblings of the deleted split, ignoring deleted siblings and splits of another expense', async () => {
        // Given an expense split in four, where one split is pending deletion, and a split of another expense on the same report
        const expenseReport = {...createExpenseReport(1), statusNum: CONST.REPORT.STATUS_NUM.OPEN};
        const buildSplit = (transactionID: string, originalTransactionID: string, pendingAction?: Transaction['pendingAction']): Transaction => ({
            transactionID,
            amount: -1000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {comment: '', originalTransactionID, source: CONST.IOU.TYPE.SPLIT},
            created: DateUtils.getDBTime(),
            reportID: expenseReport.reportID,
            pendingAction,
        });
        const splits = [
            buildSplit('split-deleted-now', 'original'),
            buildSplit('split-kept-1', 'original'),
            buildSplit('split-kept-2', 'original'),
            buildSplit('split-already-deleted', 'original', CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE),
            buildSplit('split-of-other-expense', 'other-original'),
        ];
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
        for (const split of splits) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${split.transactionID}`, split);
        }
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useDeleteTransactions({report: expenseReport, reportActions: []}), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdates();

        // When one split is deleted
        act(() => {
            result.current.deleteTransactions(['split-deleted-now'], {}, {});
        });
        await waitForBatchedUpdates();

        // Then the split is rebuilt from its two live siblings only
        expect(updateSplitTransactions).toHaveBeenCalledTimes(1);
        const remainingSplitIDs = jest
            .mocked(updateSplitTransactions)
            .mock.calls.at(0)?.[0]
            .transactionData.splitExpenses.map((splitExpense) => splitExpense.transactionID);
        expect(remainingSplitIDs).toEqual(['split-kept-1', 'split-kept-2']);
    });

    describe('shouldOpenSplitExpenseEditFlowOnDelete', () => {
        const expenseReport = {...createExpenseReport(1), statusNum: CONST.REPORT.STATUS_NUM.OPEN};
        const perDiemOriginal: Transaction = {
            transactionID: 'original',
            amount: -2000,
            currency: 'USD',
            merchant: 'Per Diem',
            comment: {comment: ''},
            created: DateUtils.getDBTime(),
            reportID: expenseReport.reportID,
            iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
        };
        const buildSplit = (transactionID: string, pendingAction?: Transaction['pendingAction']): Transaction => ({
            transactionID,
            amount: -1000,
            currency: 'USD',
            merchant: 'Per Diem',
            comment: {comment: '', originalTransactionID: perDiemOriginal.transactionID, source: CONST.IOU.TYPE.SPLIT},
            created: DateUtils.getDBTime(),
            reportID: expenseReport.reportID,
            pendingAction,
        });

        async function renderWithTransactions(transactions: Transaction[]) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            for (const transaction of transactions) {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            }
            await waitForBatchedUpdates();
            const {result} = renderHook(() => useDeleteTransactions({report: expenseReport, reportActions: []}), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdates();
            return result;
        }

        it('opens the split edit flow when deleting one of several live per diem splits', async () => {
            // Given a per diem expense split in two
            const result = await renderWithTransactions([perDiemOriginal, buildSplit('split-1'), buildSplit('split-2')]);

            // When asking whether deleting one split opens the split edit flow
            // Then it does, because the remaining split has to be rebalanced
            expect(result.current.shouldOpenSplitExpenseEditFlowOnDelete(['split-1'])).toBe(true);
        });

        it('does not open the split edit flow when the per diem split has only one live child', async () => {
            // Given a per diem expense whose other split is already pending deletion
            const result = await renderWithTransactions([perDiemOriginal, buildSplit('split-1'), buildSplit('split-2', CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)]);

            // When asking whether deleting the last live split opens the split edit flow
            // Then it does not, because there is nothing left to rebalance
            expect(result.current.shouldOpenSplitExpenseEditFlowOnDelete(['split-1'])).toBe(false);
        });

        it('does not open the split edit flow for an expense that is not a split', async () => {
            // Given a plain per diem expense with no split children
            const result = await renderWithTransactions([perDiemOriginal]);

            // When asking whether deleting it opens the split edit flow
            // Then it does not, because only split children are rebalanced
            expect(result.current.shouldOpenSplitExpenseEditFlowOnDelete([perDiemOriginal.transactionID])).toBe(false);
        });
    });

    describe('with a write barrier', () => {
        const transactionID = 'held-transaction';
        const buildTransaction = (reportID: string): Transaction => ({
            transactionID,
            amount: -10000,
            currency: 'USD',
            merchant: 'Test Merchant',
            comment: {comment: 'Test comment'},
            created: DateUtils.getDBTime(),
            reportID,
        });

        // Deleted through deleteMoneyRequest
        async function setUpRegularExpense() {
            const expenseReport = createExpenseReport(1);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, buildTransaction(expenseReport.reportID));
            return {report: expenseReport, reportActions: []};
        }

        // Deleted through deleteTrackExpense
        async function setUpTrackedExpense() {
            const selfDMReport = createSelfDM(2, RORY_ACCOUNT_ID);
            const iouAction: ReportAction = {
                ...buildOptimisticIOUReportAction({
                    type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                    amount: 10000,
                    currency: 'USD',
                    comment: '',
                    participants: [{accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}],
                    transactionID,
                    isPersonalTrackingExpense: true,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                }),
                reportID: selfDMReport.reportID,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`, selfDMReport);
            await Onyx.merge(ONYXKEYS.SELF_DM_REPORT_ID, selfDMReport.reportID);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, buildTransaction(CONST.REPORT.UNREPORTED_REPORT_ID));
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`, {[iouAction.reportActionID]: iouAction});
            return {report: selfDMReport, reportActions: [iouAction]};
        }

        it.each([
            ['a regular expense', setUpRegularExpense],
            ['a tracked expense', setUpTrackedExpense],
        ])('sends the delete of %s only after the barrier settles', async (_expenseType, setUpExpense) => {
            // Given an expense and a caller that builds the delete before the expense may leave the screen
            const hookParams = await setUpExpense();
            await waitForBatchedUpdates();
            const {result} = renderHook(() => useDeleteTransactions(hookParams), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdates();
            const {promise: barrierSettled, resolve: settleBarrier} = Promise.withResolvers<void>();

            // When the expense is deleted with a barrier that has not settled yet
            act(() => {
                result.current.deleteTransactions([transactionID], {}, {}, undefined, undefined, () => barrierSettled);
            });
            await waitForBatchedUpdates();

            // Then no request is sent and the expense is not marked as deleted, because the barrier holds both
            expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.DELETE_MONEY_REQUEST, 0);
            const heldTransaction = (await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`)) as Transaction | undefined;
            expect(heldTransaction?.transactionID).toBe(transactionID);
            expect(heldTransaction?.pendingAction).toBeUndefined();

            // When the barrier settles
            settleBarrier();
            await waitForBatchedUpdates();

            // Then the delete is sent once
            expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.DELETE_MONEY_REQUEST, 1);
            expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.DELETE_MONEY_REQUEST, 0, {transactionID});
        });

        it('hands the barrier to the split update when deleting one split of an expense', async () => {
            // Given an expense split in three, where deleting one split rewrites the split instead of deleting an expense
            const expenseReport = {...createExpenseReport(1), statusNum: CONST.REPORT.STATUS_NUM.OPEN};
            for (const splitID of ['split-deleted-now', 'split-kept-1', 'split-kept-2']) {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${splitID}`, {
                    ...buildTransaction(expenseReport.reportID),
                    transactionID: splitID,
                    comment: {comment: '', originalTransactionID: 'original', source: CONST.IOU.TYPE.SPLIT},
                });
            }
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await waitForBatchedUpdates();
            const {result} = renderHook(() => useDeleteTransactions({report: expenseReport, reportActions: []}), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdates();
            const writeBarrier = () => Promise.resolve();

            // When one split is deleted with a barrier
            act(() => {
                result.current.deleteTransactions(['split-deleted-now'], {}, {}, undefined, undefined, writeBarrier);
            });
            await waitForBatchedUpdates();

            // Then the split update gets the same barrier, since it is the write this delete turns into
            expect(updateSplitTransactions).toHaveBeenLastCalledWith(expect.objectContaining({writeBarrier}));
        });
    });
});
