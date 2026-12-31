import {act, renderHook} from '@testing-library/react-native';

import useReconciledBillTodoSnapshot from '@hooks/useReconciledBillTodoSnapshot';

import {getSearchUnapproveOnyxData} from '@libs/actions/Search';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, SearchResults, Transaction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const CURRENT_USER_ACCOUNT_ID = 100;
const CURRENT_USER_EMAIL = 'payer@example.com';
const NEXT_APPROVER_ACCOUNT_ID = 200;
const SEARCH_HASH = 12345;

const billPolicy: Policy = createMock<Policy>({
    id: 'billPolicy1',
    name: 'Bills Policy',
    type: CONST.POLICY.TYPE.CORPORATE,
    role: CONST.POLICY.ROLE.ADMIN,
    owner: CURRENT_USER_EMAIL,
    ownerAccountID: CURRENT_USER_ACCOUNT_ID,
    approver: CURRENT_USER_EMAIL,
    reimburser: CURRENT_USER_EMAIL,
    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
    outputCurrency: CONST.CURRENCY.USD,
});

const approvedBill: Report = {
    reportID: 'bill1',
    type: CONST.REPORT.TYPE.BILL,
    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
    statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
    total: -5000,
    currency: CONST.CURRENCY.USD,
};

const submittedBill: Report = {
    reportID: 'bill2',
    type: CONST.REPORT.TYPE.BILL,
    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
    managerID: CURRENT_USER_ACCOUNT_ID,
    total: -2500,
    currency: CONST.CURRENCY.USD,
};

const standaloneInvoice: Report = {
    reportID: 'invoice1',
    type: CONST.REPORT.TYPE.INVOICE,
    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
    isBillPayReport: true,
    total: -3000,
    currency: CONST.CURRENCY.USD,
};

const billTransaction: Transaction = createMock<Transaction>({
    transactionID: 'txBill1',
    reportID: approvedBill.reportID,
    groupAmount: -5000,
    groupCurrency: CONST.CURRENCY.USD,
});

const invoiceTransaction: Transaction = createMock<Transaction>({
    transactionID: 'txInvoice1',
    reportID: standaloneInvoice.reportID,
    groupAmount: -3000,
    groupCurrency: CONST.CURRENCY.USD,
});

function buildBillSnapshot(reports: Report[], transactions: Transaction[], overrides: Partial<SearchResults['search']> = {}): SearchResults {
    const data: SearchResults['data'] = {};
    for (const report of reports) {
        data[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`] = report;
    }
    for (const transaction of transactions) {
        data[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`] = transaction;
    }

    const total = transactions.reduce((sum, transaction) => sum - (transaction.groupAmount ?? 0), 0);

    return {
        search: {
            offset: 0,
            hash: SEARCH_HASH,
            type: CONST.SEARCH.DATA_TYPES.BILL,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            hasMoreResults: false,
            hasResults: reports.length > 0,
            isLoading: false,
            count: transactions.length,
            total,
            reportCount: reports.length,
            ...overrides,
        },
        data,
    };
}

describe('useReconciledBillTodoSnapshot', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('removes a bill with a pending offline payment from Ready to pay while keeping standalone received invoices visible', async () => {
        // Given a cached Ready to pay snapshot holding a bill and a standalone received invoice that is not in live Onyx
        const snapshot = buildBillSnapshot([approvedBill, standaloneInvoice], [billTransaction, invoiceTransaction]);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${approvedBill.reportID}`, approvedBill);
        await waitForBatchedUpdatesWithAct();

        const {result} = renderHook(() => useReconciledBillTodoSnapshot(CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, snapshot, undefined));
        await waitForBatchedUpdatesWithAct();
        expect(result.current).toBe(snapshot);

        // When the user marks the bill as paid from its report page while offline
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${approvedBill.reportID}`, {
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                pendingFields: {reimbursed: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            });
            await waitForBatchedUpdatesWithAct();
        });

        // Then Ready to pay drops the paid bill and its transaction while keeping the standalone received invoice
        expect(result.current?.data[`${ONYXKEYS.COLLECTION.REPORT}${approvedBill.reportID}`]).toBeUndefined();
        expect(result.current?.data[`${ONYXKEYS.COLLECTION.TRANSACTION}${billTransaction.transactionID}`]).toBeUndefined();
        expect(result.current?.data[`${ONYXKEYS.COLLECTION.REPORT}${standaloneInvoice.reportID}`]).toEqual(standaloneInvoice);
        expect(result.current?.data[`${ONYXKEYS.COLLECTION.TRANSACTION}${invoiceTransaction.transactionID}`]).toEqual(invoiceTransaction);
        expect(result.current?.search).toMatchObject({
            hasResults: true,
            count: 1,
            total: 3000,
            reportCount: 1,
        });

        // When the offline payment fails and rolls back live report state
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${approvedBill.reportID}`, {
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                pendingFields: {reimbursed: null},
            });
            await waitForBatchedUpdatesWithAct();
        });

        // Then the bill reappears and the original snapshot reference is returned unchanged
        expect(result.current).toBe(snapshot);
    });

    it('empties Ready to pay when the only bill in the snapshot is marked as paid offline', async () => {
        // Given a cached Ready to pay snapshot with one bill and a hidden linked invoice
        const hiddenLinkedInvoice: Report = {...standaloneInvoice, reportID: 'hiddenInv', isHiddenForBillReceiver: true};
        const snapshot = buildBillSnapshot([approvedBill, hiddenLinkedInvoice], [billTransaction], {reportCount: 1});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${approvedBill.reportID}`, {
            ...approvedBill,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            pendingFields: {reimbursed: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        });
        await waitForBatchedUpdatesWithAct();

        // When the hook reconciles the snapshot
        const {result} = renderHook(() => useReconciledBillTodoSnapshot(CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, snapshot, undefined));
        await waitForBatchedUpdatesWithAct();

        // Then the snapshot becomes empty so the No bills to pay empty state shows
        expect(result.current?.data).toEqual({});
        expect(result.current?.search).toMatchObject({
            hasResults: false,
            count: 0,
            total: 0,
            reportCount: 0,
        });
    });

    it('removes a bill approved offline from Needs approval for both final approval and forwarding to the next approver', async () => {
        // Given a cached Needs approval snapshot with two submitted bills awaiting the current user
        const secondSubmittedBill: Report = {...submittedBill, reportID: 'bill3'};
        const snapshot = buildBillSnapshot([submittedBill, secondSubmittedBill], []);
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${submittedBill.reportID}`, submittedBill);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${secondSubmittedBill.reportID}`, secondSubmittedBill);
        await waitForBatchedUpdatesWithAct();

        const {result} = renderHook(() => useReconciledBillTodoSnapshot(CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE, snapshot, undefined));
        await waitForBatchedUpdatesWithAct();
        expect(result.current).toBe(snapshot);

        // When the user gives final approval to the first bill without changing managerID
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${submittedBill.reportID}`, {
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            });
            await waitForBatchedUpdatesWithAct();
        });

        // Then the finally approved bill leaves Needs approval while the second submitted bill stays listed
        expect(result.current?.data[`${ONYXKEYS.COLLECTION.REPORT}${submittedBill.reportID}`]).toBeUndefined();
        expect(result.current?.data[`${ONYXKEYS.COLLECTION.REPORT}${secondSubmittedBill.reportID}`]).toEqual(secondSubmittedBill);
        expect(result.current?.search.hasResults).toBe(true);

        // When the second bill is forwarded to the next approver while staying submitted
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${secondSubmittedBill.reportID}`, {
                managerID: NEXT_APPROVER_ACCOUNT_ID,
            });
            await waitForBatchedUpdatesWithAct();
        });

        // Then both bills have left Needs approval and the snapshot becomes empty
        expect(result.current?.data).toEqual({});
        expect(result.current?.search.hasResults).toBe(false);
    });

    it('only subtracts matching transactions from the footer total breakdown when a bill leaves Ready to pay', async () => {
        // Given a Ready to pay snapshot whose removed bill holds a non-reimbursable transaction while the footer shows reimbursable totals
        const nonReimbursableBillTransaction: Transaction = {...billTransaction, reimbursable: false};
        const snapshot = buildBillSnapshot([approvedBill, standaloneInvoice], [nonReimbursableBillTransaction, invoiceTransaction], {total: 3000});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${approvedBill.reportID}`, {
            ...approvedBill,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            pendingFields: {reimbursed: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        });
        await waitForBatchedUpdatesWithAct();

        // When the snapshot is reconciled with the reimbursable footer breakdown
        const {result} = renderHook(() => useReconciledBillTodoSnapshot(CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, snapshot, CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE));
        await waitForBatchedUpdatesWithAct();

        // Then count and reportCount decrement while the reimbursable footer total stays unchanged
        expect(result.current?.search).toMatchObject({
            hasResults: true,
            count: 1,
            total: 3000,
            reportCount: 1,
        });
    });

    it('preserves hasResults and decrements counts when the last loaded bill is paid on a paginated snapshot', async () => {
        // Given a paginated Ready to pay snapshot with more pages on the server and one loaded bill marked as paid offline
        const snapshot = buildBillSnapshot([approvedBill], [billTransaction], {
            hasMoreResults: true,
            count: 2,
            total: 8000,
            reportCount: 2,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${approvedBill.reportID}`, {
            ...approvedBill,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            pendingFields: {reimbursed: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        });
        await waitForBatchedUpdatesWithAct();

        // When the hook reconciles the paginated snapshot
        const {result} = renderHook(() => useReconciledBillTodoSnapshot(CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, snapshot, undefined));
        await waitForBatchedUpdatesWithAct();

        // Then hasResults stays true for the unloaded page and counts decrement by the removed bill only
        expect(result.current?.data[`${ONYXKEYS.COLLECTION.REPORT}${approvedBill.reportID}`]).toBeUndefined();
        expect(result.current?.search).toMatchObject({
            hasResults: true,
            count: 1,
            total: 3000,
            reportCount: 1,
        });
    });

    it('leaves non-todo bill searches untouched when a bill is marked as paid', async () => {
        // Given a cached Bills search snapshot with a bill that has been marked as paid in live Onyx
        const snapshot = buildBillSnapshot([approvedBill], [billTransaction]);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${approvedBill.reportID}`, {
            ...approvedBill,
            statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            pendingFields: {reimbursed: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        });
        await waitForBatchedUpdatesWithAct();

        // When the hook runs for the general BILLS search key
        const {result} = renderHook(() => useReconciledBillTodoSnapshot(CONST.SEARCH.SEARCH_KEYS.BILLS, snapshot, undefined));
        await waitForBatchedUpdatesWithAct();

        // Then the snapshot stays intact because paid bills still belong in Spend > Bills
        expect(result.current).toBe(snapshot);
    });

    it('includes a bill approved offline in Ready to pay while keeping standalone received invoices from the snapshot', async () => {
        // Given an approver who is also the payer with a cached Ready to pay snapshot holding only a standalone received invoice
        const snapshot = buildBillSnapshot([standaloneInvoice], [invoiceTransaction]);
        const billApprovedOffline: Report = {
            ...submittedBill,
            policyID: billPolicy.id,
        };
        const approvedBillTransaction: Transaction = createMock<Transaction>({
            transactionID: 'txApprovedOffline',
            reportID: billApprovedOffline.reportID,
            groupAmount: -2500,
            groupCurrency: CONST.CURRENCY.USD,
        });
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_EMAIL});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${billPolicy.id}`, billPolicy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${billApprovedOffline.reportID}`, billApprovedOffline);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${approvedBillTransaction.transactionID}`, approvedBillTransaction);
        await waitForBatchedUpdatesWithAct();

        const {result} = renderHook(() => useReconciledBillTodoSnapshot(CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, snapshot, undefined, true));
        await waitForBatchedUpdatesWithAct();
        expect(result.current).toBe(snapshot);

        // When the user gives final approval to the bill while offline
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${billApprovedOffline.reportID}`, {
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                pendingFields: {nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            });
            await waitForBatchedUpdatesWithAct();
        });

        // Then the newly payable bill appears in Ready to pay alongside the snapshot's standalone received invoice
        expect(result.current?.data[`${ONYXKEYS.COLLECTION.REPORT}${billApprovedOffline.reportID}`]).toMatchObject({
            reportID: billApprovedOffline.reportID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        });
        expect(result.current?.data[`${ONYXKEYS.COLLECTION.TRANSACTION}${approvedBillTransaction.transactionID}`]).toEqual(approvedBillTransaction);
        expect(result.current?.data[`${ONYXKEYS.COLLECTION.POLICY}${billPolicy.id}`]).toEqual(billPolicy);
        expect(result.current?.data[`${ONYXKEYS.COLLECTION.REPORT}${standaloneInvoice.reportID}`]).toEqual(standaloneInvoice);
        expect(result.current?.search).toMatchObject({
            hasResults: true,
            count: 2,
            total: 5500,
            reportCount: 2,
        });
    });

    it('turns an empty cached Ready to pay snapshot into a populated list when a bill becomes payable locally', async () => {
        // Given an empty cached Ready to pay snapshot with no currency and a locally approved payable bill
        const emptySnapshot = buildBillSnapshot([], [], {hasResults: false, count: 0, total: 0, reportCount: 0, currency: undefined});
        const newlyApprovedBill: Report = {
            ...approvedBill,
            policyID: billPolicy.id,
            pendingFields: {nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        };
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_EMAIL});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${billPolicy.id}`, billPolicy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${newlyApprovedBill.reportID}`, newlyApprovedBill);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${billTransaction.transactionID}`, billTransaction);
        await waitForBatchedUpdatesWithAct();

        // When the hook reconciles the default Ready to pay query
        const {result} = renderHook(() => useReconciledBillTodoSnapshot(CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, emptySnapshot, undefined, true));
        await waitForBatchedUpdatesWithAct();

        // Then Ready to pay lists the newly payable bill with updated count, total, currency, and hasResults
        expect(result.current?.data[`${ONYXKEYS.COLLECTION.REPORT}${newlyApprovedBill.reportID}`]).toEqual(newlyApprovedBill);
        expect(result.current?.search).toMatchObject({
            hasResults: true,
            count: 1,
            total: 5000,
            reportCount: 1,
            currency: CONST.CURRENCY.USD,
        });
    });

    it('does not add locally payable bills on filtered Ready to pay queries or pull non-pending page 2 bills onto paginated snapshots', async () => {
        // Given a paginated Ready to pay snapshot, a non-pending payable bill on page 2, and a bill approved offline
        const paginatedSnapshot = buildBillSnapshot([standaloneInvoice], [invoiceTransaction], {hasMoreResults: true, count: 2, total: 8000, reportCount: 2});
        const pageTwoBill: Report = {...approvedBill, reportID: 'pageTwoBill', policyID: billPolicy.id};
        const offlineApprovedBill: Report = {
            ...approvedBill,
            reportID: 'offlineApprovedBill',
            policyID: billPolicy.id,
            pendingFields: {nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        };
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_EMAIL});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${billPolicy.id}`, billPolicy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${pageTwoBill.reportID}`, pageTwoBill);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${offlineApprovedBill.reportID}`, offlineApprovedBill);
        await waitForBatchedUpdatesWithAct();

        // When reconciling a filtered query (isDefaultBillTodoQuery = false), neither local bill is added
        const filteredHook = renderHook(() => useReconciledBillTodoSnapshot(CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, paginatedSnapshot, undefined, false));
        await waitForBatchedUpdatesWithAct();
        expect(filteredHook.result.current).toBe(paginatedSnapshot);

        // When reconciling the default paginated query, only the bill with a local pending approval update is added
        const defaultHook = renderHook(() => useReconciledBillTodoSnapshot(CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, paginatedSnapshot, undefined, true));
        await waitForBatchedUpdatesWithAct();
        expect(defaultHook.result.current?.data[`${ONYXKEYS.COLLECTION.REPORT}${offlineApprovedBill.reportID}`]).toEqual(offlineApprovedBill);
        expect(defaultHook.result.current?.data[`${ONYXKEYS.COLLECTION.REPORT}${pageTwoBill.reportID}`]).toBeUndefined();
    });

    it('does not duplicate or double-count a payable bill already present in the default Ready to pay snapshot', async () => {
        // Given a default Ready to pay snapshot and live Onyx both holding the same payable bill
        const payableBill: Report = {...approvedBill, policyID: billPolicy.id};
        const snapshot = buildBillSnapshot([payableBill], [billTransaction]);
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_EMAIL});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${billPolicy.id}`, billPolicy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${payableBill.reportID}`, payableBill);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${billTransaction.transactionID}`, billTransaction);
        await waitForBatchedUpdatesWithAct();

        // When the hook reconciles the default Ready to pay query
        const {result} = renderHook(() => useReconciledBillTodoSnapshot(CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, snapshot, undefined, true));
        await waitForBatchedUpdatesWithAct();

        // Then the original snapshot reference is returned unchanged without double-counting the bill
        expect(result.current).toBe(snapshot);
        expect(result.current?.search).toMatchObject({count: 1, total: 5000, reportCount: 1});
    });

    it('removes an approved bill from Ready to pay when it is unapproved offline while keeping standalone invoices visible', async () => {
        // Given a cached Ready to pay snapshot holding an approved bill on a policy with approvals enabled and a standalone received invoice
        const payableBill: Report = {...approvedBill, policyID: billPolicy.id};
        const snapshot = buildBillSnapshot([payableBill, standaloneInvoice], [billTransaction, invoiceTransaction]);
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_EMAIL});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${billPolicy.id}`, billPolicy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${payableBill.reportID}`, payableBill);
        await waitForBatchedUpdatesWithAct();

        const {result} = renderHook(() => useReconciledBillTodoSnapshot(CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, snapshot, undefined, true));
        await waitForBatchedUpdatesWithAct();
        expect(result.current).toBe(snapshot);

        // When the approved bill is unapproved offline and moves back to SUBMITTED
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${payableBill.reportID}`, {
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            });
            await waitForBatchedUpdatesWithAct();
        });

        // Then the unapproved bill leaves Ready to pay immediately while the standalone received invoice stays visible
        expect(result.current?.data[`${ONYXKEYS.COLLECTION.REPORT}${payableBill.reportID}`]).toBeUndefined();
        expect(result.current?.data[`${ONYXKEYS.COLLECTION.TRANSACTION}${billTransaction.transactionID}`]).toBeUndefined();
        expect(result.current?.data[`${ONYXKEYS.COLLECTION.REPORT}${standaloneInvoice.reportID}`]).toEqual(standaloneInvoice);
        expect(result.current?.search).toMatchObject({hasResults: true, count: 1, total: 3000, reportCount: 1});
    });

    it('removes an unapproved bill from Ready to pay even when policy and login are not hydrated, while keeping optional-approval submitted bills', async () => {
        // Given a cached Ready to pay snapshot with an approved bill and no hydrated session or policy
        const snapshot = buildBillSnapshot([approvedBill], [billTransaction]);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${approvedBill.reportID}`, approvedBill);
        await waitForBatchedUpdatesWithAct();

        const {result} = renderHook(() => useReconciledBillTodoSnapshot(CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, snapshot, undefined));
        await waitForBatchedUpdatesWithAct();
        expect(result.current).toBe(snapshot);

        // When the bill moves back to SUBMITTED offline without hydrated policy or session
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${approvedBill.reportID}`, {
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            });
            await waitForBatchedUpdatesWithAct();
        });

        // Then the unapproved bill is removed from Ready to pay
        expect(result.current?.data).toEqual({});
        expect(result.current?.search.hasResults).toBe(false);

        // When the bill belongs to a policy with optional approval mode and no session is hydrated
        const optionalPolicy: Policy = {...billPolicy, id: 'optionalPolicy', approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL};
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${optionalPolicy.id}`, optionalPolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${approvedBill.reportID}`, {policyID: optionalPolicy.id});
            await waitForBatchedUpdatesWithAct();
        });

        // Then the submitted bill remains payable on the optional-approval policy
        expect(result.current).toBe(snapshot);
    });

    it('removes unapproved bills from the BILLS_PAY snapshot on success via getSearchUnapproveOnyxData', () => {
        // Given a bill row unapproved from the BILLS_PAY search snapshot
        // When getSearchUnapproveOnyxData builds its Onyx updates
        const onyxData = getSearchUnapproveOnyxData(SEARCH_HASH, approvedBill.reportID, approvedBill, CONST.SEARCH.SEARCH_KEYS.BILLS_PAY);

        // Then successData clears the bill from the BILLS_PAY snapshot
        expect(onyxData.successData).toContainEqual({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${SEARCH_HASH}`,
            value: {data: {[`${ONYXKEYS.COLLECTION.REPORT}${approvedBill.reportID}`]: null}},
        });
    });

    it('keeps a loading snapshot without data intact when live Onyx already holds a payable bill', async () => {
        // Given an in-flight Ready to pay loading snapshot with search metadata but no data field yet, and a payable bill in live Onyx
        const payableBill: Report = {...approvedBill, policyID: billPolicy.id};
        const loadingSnapshot = createMock<SearchResults>({
            search: {
                offset: 0,
                hash: SEARCH_HASH,
                type: CONST.SEARCH.DATA_TYPES.BILL,
                sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                hasMoreResults: false,
                hasResults: false,
                isLoading: true,
            },
        });
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_EMAIL});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${billPolicy.id}`, billPolicy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${payableBill.reportID}`, payableBill);
        await waitForBatchedUpdatesWithAct();

        // When the hook reconciles the loading snapshot for the default Ready to pay query
        const {result} = renderHook(() => useReconciledBillTodoSnapshot(CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, loadingSnapshot, undefined, true));
        await waitForBatchedUpdatesWithAct();

        // Then it does not throw and leaves the loading snapshot untouched until server data arrives
        expect(result.current).toBe(loadingSnapshot);
    });

    it('keeps a bill returned by Ready to pay for another policy admin when policy.reimburser defaults to the policy owner', async () => {
        // Given a policy with payments enabled where Auth defaulted policy.reimburser to the owner, viewed by another policy admin
        const ownerEmail = 'owner@example.com';
        const otherAdminEmail = 'otheradmin@example.com';
        const policyWithDefaultedOwnerReimburser: Policy = {
            ...billPolicy,
            id: 'sharedAdminPolicy',
            role: CONST.POLICY.ROLE.ADMIN,
            owner: ownerEmail,
            reimburser: ownerEmail,
        };
        const billOnSharedPolicy: Report = {...approvedBill, policyID: policyWithDefaultedOwnerReimburser.id};
        const snapshot = buildBillSnapshot([billOnSharedPolicy], [billTransaction]);
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: otherAdminEmail});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyWithDefaultedOwnerReimburser.id}`, policyWithDefaultedOwnerReimburser);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${billOnSharedPolicy.reportID}`, billOnSharedPolicy);
        await waitForBatchedUpdatesWithAct();

        // When the other admin opens Ready to pay with the bill returned by Search
        const {result} = renderHook(() => useReconciledBillTodoSnapshot(CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, snapshot, undefined, true));
        await waitForBatchedUpdatesWithAct();

        // Then the bill stays in Ready to pay because Auth already matched the admin under payer:
        expect(result.current).toBe(snapshot);
        expect(result.current?.data[`${ONYXKEYS.COLLECTION.REPORT}${billOnSharedPolicy.reportID}`]).toEqual(billOnSharedPolicy);

        // When the other admin unapproves the bill offline
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${billOnSharedPolicy.reportID}`, {
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            });
            await waitForBatchedUpdatesWithAct();
        });

        // Then the unapproved bill still leaves Ready to pay immediately
        expect(result.current?.data).toEqual({});
        expect(result.current?.search.hasResults).toBe(false);
    });
});
