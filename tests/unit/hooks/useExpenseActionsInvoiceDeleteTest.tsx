import {act, renderHook, waitFor} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {useMoneyReportTransactionThread} from '@components/MoneyReportTransactionThreadContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useExpenseActions from '@hooks/useExpenseActions';

import initOnyxDerivedValues from '@libs/actions/OnyxDerived';
import type * as ReportActions from '@libs/actions/Report';
import initSplitExpense from '@libs/actions/SplitExpenses';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Report, ReportAction, Transaction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomReportAction from '../../utils/collections/reportActions';
import {createRandomReport} from '../../utils/collections/reports';
import createRandomTransaction from '../../utils/collections/transaction';
import getOnyxValue from '../../utils/getOnyxValue';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

// The confirm modal is dismissed then confirmed; short-circuit it to a CONFIRM result so the delete proceeds.
// 'CONFIRM' is the literal value of ModalActions.CONFIRM (@components/Modal/Global/ModalContext).
jest.mock('@libs/showConfirmModalAfterMoreMenuDismiss', () => ({__esModule: true, default: jest.fn(() => Promise.resolve({action: 'CONFIRM'}))}));

// useConfirmModal reaches into the global ModalContext which isn't mounted here; stub it (the confirm result is
// provided by the showConfirmModalAfterMoreMenuDismiss mock above).
jest.mock('@hooks/useConfirmModal', () => ({__esModule: true, default: () => ({showConfirmModal: jest.fn(), closeModal: jest.fn()})}));

// The actual server delete is out of scope; assert on the navigate-back URL the delete writes, not the deletion itself.
const mockDeleteTransactions = jest.fn(() => ({action: 'deleted', deletedTransactionThreadReportIDs: []}));
const mockShouldOpenSplitExpenseEditFlowOnDelete = jest.fn(() => false);

jest.mock('@hooks/useDeleteTransactions', () => ({
    __esModule: true,
    default: () => ({deleteTransactions: mockDeleteTransactions, shouldOpenSplitExpenseEditFlowOnDelete: mockShouldOpenSplitExpenseEditFlowOnDelete}),
}));

// Keep all of ReportUtils real (we rely on the real isInvoiceReport) except navigateOnDeleteExpense, which we no-op so
// the delete stops right after writing the back URL (its afterTransition callback and real navigation don't run).
jest.mock('@libs/ReportUtils', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actualReportUtils = jest.requireActual('@libs/ReportUtils');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {...actualReportUtils, __esModule: true, navigateOnDeleteExpense: jest.fn()};
});

// Mock deleteAppReport so the test checks what the hook passes to it, not the report deletion itself.
const mockDeleteAppReport = jest.fn<void, Parameters<typeof ReportActions.deleteAppReport>>();
jest.mock('@libs/actions/Report', () => ({
    ...jest.requireActual<typeof ReportActions>('@libs/actions/Report'),
    __esModule: true,
    deleteAppReport: (...args: Parameters<typeof ReportActions.deleteAppReport>) => mockDeleteAppReport(...args),
}));

jest.mock('@libs/actions/SplitExpenses', () => ({__esModule: true, default: jest.fn()}));

// The transaction-thread data normally comes from a context provider fed by Onyx; supply it directly.
jest.mock('@components/MoneyReportTransactionThreadContext', () => ({__esModule: true, useMoneyReportTransactionThread: jest.fn()}));

const invoiceRoomID = '30';
const invoiceReportID = '31';
const transactionID = '32';
const iouActionID = '33';
const transactionThreadReportID = '34';
const expenseReportID = '40';
const STORED_BANK_ACCOUNT_ID = 12345;
const STORED_BANK_ACCOUNT_LIST = {
    [STORED_BANK_ACCOUNT_ID]: {methodID: STORED_BANK_ACCOUNT_ID, bankCurrency: CONST.CURRENCY.USD},
};

const wrapper = ({children}: {children: React.ReactNode}) => (
    <OnyxListItemProvider>
        <LocaleContextProvider>{children}</LocaleContextProvider>
    </OnyxListItemProvider>
);

describe('useExpenseActions - invoice delete on the /e/:reportID (expense report) page', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS, evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS]});
        initOnyxDerivedValues();
        return waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        jest.clearAllMocks();
        mockShouldOpenSplitExpenseEditFlowOnDelete.mockReturnValue(false);
        await act(async () => {
            await Onyx.clear();
        });
    });

    // Regression test for issue #97399. Opening an invoice from the invoice room lands on `/e/:reportID`
    // (SearchMoneyRequestReportPage). Its header "More → Delete" runs useExpenseActions' DELETE action, which calls
    // getNavigationUrlOnMoneyRequestDelete to build the navigate-back URL and stores it in
    // RAM_ONLY_PENDING_TRANSACTION_DELETE_URL. Invoice reports are excluded by useGetIOUReportFromReportAction, so
    // before the fallback iouReport was undefined, the URL was undefined, no navigation happened, and the RHP was
    // left on "Not here". With the fallback the URL must resolve to the invoice room.
    it('writes the invoice-room back URL when deleting the only expense of an invoice', async () => {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        const iouAction = {
            ...createRandomReportAction(Number(iouActionID)),
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            actorAccountID: 0,
            childReportID: transactionThreadReportID,
            originalMessage: {
                IOUReportID: invoiceReportID,
                IOUTransactionID: transactionID,
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: 100,
                currency: CONST.CURRENCY.USD,
            },
            pendingAction: null,
        } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>;

        const transactionThreadReport: Report = {
            ...createRandomReport(Number(transactionThreadReportID), undefined),
            parentReportID: invoiceReportID,
            parentReportActionID: iouActionID,
        };

        jest.mocked(useMoneyReportTransactionThread).mockReturnValue({
            isSingleExpenseTableView: false,
            iouTransactionID: transactionID,
            requestParentReportAction: iouAction,
            transactionThreadReportID,
            transactionThreadReport,
            reportActions: [iouAction],
        });

        const invoiceRoom: Report = createRandomReport(Number(invoiceRoomID), CONST.REPORT.CHAT_TYPE.INVOICE);
        const invoiceReport: Report = {
            ...createRandomReport(Number(invoiceReportID), undefined),
            type: CONST.REPORT.TYPE.INVOICE,
            chatReportID: invoiceRoomID,
            // Owned by the test's default current user (accountID 0) and open, so the expense is deletable.
            ownerAccountID: 0,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };
        // The invoice's only transaction, so deleting it deletes the whole invoice report -> navigate back to the room.
        const transaction = {...createRandomTransaction(Number(transactionID)), transactionID, reportID: invoiceReportID, comment: {}};

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${invoiceRoomID}`, invoiceRoom);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${invoiceReportID}`, invoiceReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, transactionThreadReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${invoiceReportID}`, {[iouActionID]: iouAction});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
        });
        await waitForBatchedUpdatesWithAct();

        const {result} = renderHook(() => useExpenseActions({reportID: invoiceReportID, isReportInSearch: false, backTo: undefined}), {wrapper});

        // The derived transactions-by-report value must resolve to this invoice's single transaction before the
        // DELETE handler's `transactionCount === 1` branch runs.
        await waitFor(() => {
            expect(result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.DELETE]).toBeDefined();
        });

        await act(async () => {
            await result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.DELETE]?.onSelected?.();
        });
        await waitForBatchedUpdatesWithAct();

        const backUrl = await getOnyxValue(ONYXKEYS.RAM_ONLY_PENDING_TRANSACTION_DELETE_URL);
        expect(backUrl).toBe(ROUTES.REPORT_WITH_ID.getRoute(invoiceRoomID));
    });

    it("labels a non-owner's report-level action as Delete when the expense can be edited as a split", async () => {
        const memberAccountID = 1;
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        const iouAction = {
            ...createRandomReportAction(Number(iouActionID)),
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            actorAccountID: memberAccountID,
            originalMessage: {
                IOUReportID: invoiceReportID,
                IOUTransactionID: transactionID,
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: 100,
                currency: CONST.CURRENCY.USD,
            },
        } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>;
        const report: Report = {
            ...createRandomReport(Number(invoiceReportID), undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: memberAccountID,
            stateNum: undefined,
            statusNum: undefined,
        };
        const transaction = {...createRandomTransaction(Number(transactionID)), transactionID, reportID: invoiceReportID, comment: {originalTransactionID: '35'}};

        jest.mocked(useMoneyReportTransactionThread).mockReturnValue({
            isSingleExpenseTableView: false,
            iouTransactionID: transactionID,
            requestParentReportAction: iouAction,
            transactionThreadReportID: undefined,
            transactionThreadReport: undefined,
            reportActions: [iouAction],
        });
        mockShouldOpenSplitExpenseEditFlowOnDelete.mockReturnValue(true);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${invoiceReportID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${invoiceReportID}`, {[iouActionID]: iouAction});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
        });
        await waitForBatchedUpdatesWithAct();

        const {result} = renderHook(() => useExpenseActions({reportID: invoiceReportID, isReportInSearch: false, backTo: undefined}), {wrapper});

        await waitFor(() => {
            expect(result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.DELETE]?.text).toBe('Delete');
        });
    });

    it("opens the split's own page from Edit splits when Delete deletes a per diem split directly", async () => {
        // Given a report with a per diem split that still has another split, but Delete doesn't open Edit splits because that other split is locked
        const buildSplit = (splitTransactionID: string, reportID: string): Transaction => ({
            ...createRandomTransaction(Number(splitTransactionID)),
            transactionID: splitTransactionID,
            reportID,
            iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
            comment: {originalTransactionID: '35', source: CONST.IOU.TYPE.SPLIT},
        });
        jest.mocked(useMoneyReportTransactionThread).mockReturnValue({
            isSingleExpenseTableView: false,
            iouTransactionID: transactionID,
            requestParentReportAction: null,
            transactionThreadReportID: undefined,
            transactionThreadReport: undefined,
            reportActions: [],
        });
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, {...createRandomReport(Number(expenseReportID), undefined), type: CONST.REPORT.TYPE.EXPENSE});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, buildSplit(transactionID, expenseReportID));
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}36`, buildSplit('36', '41'));
        });
        await waitForBatchedUpdatesWithAct();
        const {result} = renderHook(() => useExpenseActions({reportID: expenseReportID, isReportInSearch: false, backTo: undefined}), {wrapper});

        // When Edit splits is selected from the report More menu
        act(() => {
            result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.SPLIT]?.onSelected?.();
        });

        // Then it opens the split's own page, the same page Delete opens while another split can be edited
        expect(result.current.isDeleteRedirectedToEditSplits).toBe(false);
        expect(jest.mocked(initSplitExpense).mock.calls.at(0)?.at(-1)).toEqual({navigateToEditSplitExpense: true});
    });

    it.each([
        {isSingleExpenseTableView: false, isSplit: false},
        {isSingleExpenseTableView: true, isSplit: false},
        {isSingleExpenseTableView: true, isSplit: true},
    ])('should preserve report deletion and split editing with $isSingleExpenseTableView table view and $isSplit split expense', async ({isSingleExpenseTableView, isSplit}) => {
        // Given an owned report with either no expenses or one expense in table view, and stored bank account data
        jest.mocked(useMoneyReportTransactionThread).mockReturnValue({
            iouTransactionID: isSingleExpenseTableView ? transactionID : undefined,
            requestParentReportAction: isSingleExpenseTableView
                ? {
                      ...createRandomReportAction(33),
                      actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                      originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE},
                      message: [],
                      previousMessage: [],
                      actorAccountID: 0,
                  }
                : null,
            transactionThreadReportID: undefined,
            transactionThreadReport: undefined,
            isSingleExpenseTableView,
            reportActions: [],
        });
        const report: Report = {
            ...createRandomReport(Number(expenseReportID), undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: 0,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };
        mockShouldOpenSplitExpenseEditFlowOnDelete.mockReturnValue(isSplit);
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, report);
            await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, STORED_BANK_ACCOUNT_LIST);
            if (isSingleExpenseTableView) {
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                    ...createRandomTransaction(Number(transactionID)),
                    transactionID,
                    reportID: expenseReportID,
                    comment: {},
                });
            }
        });
        await waitForBatchedUpdatesWithAct();

        // The delete runs after the screen closes, so let the navigation and its transition finish right away
        const microtaskQueueSpy = jest.spyOn(Navigation, 'setNavigationActionToMicrotaskQueue').mockImplementation((callback) => callback?.());
        const goBackSpy = jest.spyOn(Navigation, 'goBack').mockImplementation((_route, options) => {
            options?.afterTransition?.();
        });

        const {result} = renderHook(() => useExpenseActions({reportID: expenseReportID, isReportInSearch: false, backTo: undefined}), {wrapper});
        await waitFor(() => {
            expect(result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.DELETE]).toBeDefined();
        });

        // When the user confirms Delete on the report
        await act(async () => {
            await result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.DELETE]?.onSelected?.();
        });

        // Then split expenses keep the edit-splits path, while other report deletions retain the bank account data
        if (isSplit) {
            expect(mockDeleteTransactions).toHaveBeenCalledWith([transactionID], expect.anything(), expect.anything(), expect.anything(), false);
            expect(mockDeleteAppReport).not.toHaveBeenCalled();
            expect(goBackSpy).not.toHaveBeenCalled();
        } else {
            await waitFor(() => {
                expect(mockDeleteAppReport).toHaveBeenCalledWith(expect.objectContaining({bankAccountList: STORED_BANK_ACCOUNT_LIST}));
            });
            expect(mockDeleteTransactions).not.toHaveBeenCalled();
        }

        microtaskQueueSpy.mockRestore();
        goBackSpy.mockRestore();
    });

    it('should keep deleting the expense of a single-expense IOU report in table view', async () => {
        // Given a single-expense IOU report shown as a table, which can't be deleted as a whole
        jest.mocked(useMoneyReportTransactionThread).mockReturnValue({
            iouTransactionID: transactionID,
            requestParentReportAction: {
                ...createRandomReportAction(34),
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE},
                message: [],
                previousMessage: [],
                actorAccountID: 0,
            },
            transactionThreadReportID: undefined,
            transactionThreadReport: undefined,
            isSingleExpenseTableView: true,
            reportActions: [],
        });
        const report: Report = {
            ...createRandomReport(Number(expenseReportID), undefined),
            type: CONST.REPORT.TYPE.IOU,
            ownerAccountID: 0,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };
        mockShouldOpenSplitExpenseEditFlowOnDelete.mockReturnValue(false);
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, report);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                ...createRandomTransaction(Number(transactionID)),
                transactionID,
                reportID: expenseReportID,
                comment: {},
            });
        });
        await waitForBatchedUpdatesWithAct();
        const microtaskQueueSpy = jest.spyOn(Navigation, 'setNavigationActionToMicrotaskQueue').mockImplementation((callback) => callback?.());
        const goBackSpy = jest.spyOn(Navigation, 'goBack').mockImplementation((_route, options) => {
            options?.afterTransition?.();
        });

        const {result} = renderHook(() => useExpenseActions({reportID: expenseReportID, isReportInSearch: false, backTo: undefined}), {wrapper});
        await waitFor(() => {
            expect(result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.DELETE]).toBeDefined();
        });

        // When the user confirms Delete on the report
        await act(async () => {
            await result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.DELETE]?.onSelected?.();
        });

        // Then the report isn't deleted, so its expense isn't moved out of the IOU
        expect(mockDeleteAppReport).not.toHaveBeenCalled();
        expect(goBackSpy).not.toHaveBeenCalled();

        microtaskQueueSpy.mockRestore();
        goBackSpy.mockRestore();
    });
});
