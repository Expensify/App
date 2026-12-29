import {act, renderHook} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useShouldAddOrReplaceReceipt from '@pages/inbox/report/ReportActionCompose/useShouldAddOrReplaceReceipt';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction, Transaction} from '@src/types/onyx';
import type {Receipt} from '@src/types/onyx/Transaction';

import Onyx from 'react-native-onyx';

import createRandomReportAction from '../../utils/collections/reportActions';
import {mergePersonalDetailsList} from '../../utils/PersonalDetailsTestUtils';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const ACCOUNT_ID = 1;
const MANAGER_ACCOUNT_ID = 2;
const POLICY_ID = 'policy1';
const REPORT_ID = '100';
const TRANSACTION_ID = 'txn1';

const policy: Policy = {
    id: POLICY_ID,
    name: 'Policy',
    type: CONST.POLICY.TYPE.TEAM,
    role: CONST.POLICY.ROLE.USER,
    owner: 'owner@test.com',
    outputCurrency: CONST.CURRENCY.USD,
};

const expenseReport: Report = {
    reportID: REPORT_ID,
    policyID: POLICY_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    ownerAccountID: ACCOUNT_ID,
    managerID: MANAGER_ACCOUNT_ID,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
    participants: {
        [ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
        [MANAGER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
    },
};

const iouAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
    reportActionID: 'action1',
    reportID: REPORT_ID,
    actorAccountID: ACCOUNT_ID,
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    originalMessage: {
        IOUReportID: REPORT_ID,
        IOUTransactionID: TRANSACTION_ID,
        amount: 1000,
        currency: CONST.CURRENCY.USD,
        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
    },
    message: [{type: 'COMMENT', html: 'USD 10.00 expense', text: 'USD 10.00 expense', isEdited: false, whisperedTo: [], isDeletedParentAction: false, deleted: ''}],
    created: '2025-01-01 12:00:00',
};

function buildTransaction(state: Receipt['state'], iouRequestType?: Transaction['iouRequestType']): Transaction {
    return {
        transactionID: TRANSACTION_ID,
        reportID: REPORT_ID,
        amount: 1000,
        currency: CONST.CURRENCY.USD,
        comment: {},
        created: '2025-01-01',
        merchant: 'Merchant',
        iouRequestType,
        receipt: {source: 'https://example.com/receipt.jpg', filename: 'receipt.jpg', state},
    };
}

async function renderForTransaction(transaction: Transaction) {
    await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, transaction);
    const {result} = renderHook(() => useShouldAddOrReplaceReceipt(REPORT_ID), {wrapper: OnyxListItemProvider});
    await waitForBatchedUpdatesWithAct();
    return result;
}

describe('useShouldAddOrReplaceReceipt', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        initOnyxDerivedValues();
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.BETAS, []);
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID, email: 'submitter@test.com'});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, expenseReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[iouAction.reportActionID]: iouAction});
        await waitForBatchedUpdatesWithAct();
    });

    it.each([
        {beta: true, view: CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE, shouldReplace: false},
        {beta: true, view: CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.EXPENSE, shouldReplace: true},
        {beta: false, view: CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE, shouldReplace: true},
    ])('routes a receipt drop with beta=$beta and view=$view', async ({beta, view, shouldReplace}) => {
        // Given one editable expense and a saved presentation preference
        await Onyx.set(ONYXKEYS.BETAS, beta ? [CONST.BETAS.SINGLE_EXPENSE_TABLE_VIEW] : []);
        await Onyx.set(ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW, view);

        // When the composer decides how to handle a dropped receipt
        const result = await renderForTransaction(buildTransaction(CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE, CONST.IOU.REQUEST_TYPE.MANUAL));

        // Then only the beta-gated table scans a new expense instead of replacing this expense's receipt
        expect(result.current.shouldAddOrReplaceReceipt).toBe(shouldReplace);
        expect(result.current.transactionID).toBe(shouldReplace ? TRANSACTION_ID : undefined);
    });

    it.each([
        {beta: true, view: CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.EXPENSE, shouldReplace: true},
        {beta: false, view: CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.EXPENSE, shouldReplace: true},
        {beta: false, view: CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE, shouldReplace: true},
        {beta: true, view: CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE, shouldReplace: false},
    ])('targets the surviving expense after deletion with beta=$beta and view=$view', async ({beta, view, shouldReplace}) => {
        // Given a deleted expense's action is first, but only the second expense's transaction remains
        const deletedAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
            ...iouAction,
            reportActionID: 'deleted-action',
            message: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: 'deleted-transaction', html: '', text: ''},
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
            [deletedAction.reportActionID]: deletedAction,
            [iouAction.reportActionID]: iouAction,
        });
        await Onyx.set(ONYXKEYS.BETAS, beta ? [CONST.BETAS.SINGLE_EXPENSE_TABLE_VIEW] : []);
        await Onyx.set(ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW, view);

        // When receipt-drop behavior is resolved from the remaining expense
        const result = await renderForTransaction(buildTransaction(CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE, CONST.IOU.REQUEST_TYPE.MANUAL));

        // Then expense view targets the surviving receipt, while an eligible table still scans a new expense
        expect(result.current.transactionID).toBe(shouldReplace ? TRANSACTION_ID : undefined);
        expect(result.current.shouldAddOrReplaceReceipt).toBe(shouldReplace);
    });

    it('updates receipt-drop behavior when the same report switches between table and expense view', async () => {
        // Given a single editable expense initially displayed inline
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.SINGLE_EXPENSE_TABLE_VIEW]);
        await Onyx.set(ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW, CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.EXPENSE);
        const result = await renderForTransaction(buildTransaction(CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE, CONST.IOU.REQUEST_TYPE.MANUAL));
        expect(result.current.shouldAddOrReplaceReceipt).toBe(true);

        // When the report switches to table view without remounting the composer
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW, CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE);
            await waitForBatchedUpdatesWithAct();
        });

        // Then the existing expense is no longer targeted by receipt drops
        expect(result.current.shouldAddOrReplaceReceipt).toBe(false);
        expect(result.current.transactionID).toBeUndefined();
    });

    it('keeps receipt replacement in an expense thread while the parent report uses table view', async () => {
        // Given an eligible parent table and its editable expense thread
        const threadID = '101';
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.SINGLE_EXPENSE_TABLE_VIEW]);
        await Onyx.set(ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW, CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, buildTransaction(CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE, CONST.IOU.REQUEST_TYPE.MANUAL));
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${threadID}`, {
            reportID: threadID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: REPORT_ID,
            parentReportActionID: iouAction.reportActionID,
        });

        // When dropping a file inside the expense itself instead of its report table
        const {result} = renderHook(() => useShouldAddOrReplaceReceipt(threadID), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then the thread still targets its own expense receipt
        expect(result.current.transactionID).toBe(TRANSACTION_ID);
        expect(result.current.shouldAddOrReplaceReceipt).toBe(true);
    });

    it.each([CONST.REPORT.TYPE.INVOICE, CONST.REPORT.TYPE.IOU])('preserves receipt-drop permissions for an excluded %s report with a table preference', async (type) => {
        // Given an invoice or Pay someone report, which cannot use the single-expense table
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.SINGLE_EXPENSE_TABLE_VIEW]);
        await Onyx.set(ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW, CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.EXPENSE);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {type});
        if (type === CONST.REPORT.TYPE.IOU) {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [iouAction.reportActionID]: {
                    ...iouAction,
                    message: {
                        type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                        IOUReportID: REPORT_ID,
                        IOUTransactionID: TRANSACTION_ID,
                        amount: 1000,
                        currency: CONST.CURRENCY.USD,
                        IOUDetails: {amount: 1000, currency: CONST.CURRENCY.USD},
                    },
                },
            });
        }

        const result = await renderForTransaction(buildTransaction(CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE, CONST.IOU.REQUEST_TYPE.MANUAL));
        const shouldAddOrReplaceReceipt = result.current.shouldAddOrReplaceReceipt;

        // When an ineligible table preference is saved for the same report
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW, CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE);
            await waitForBatchedUpdatesWithAct();
        });

        // Then an ineligible saved preference does not turn the drop into a new expense
        expect(result.current.transactionID).toBe(TRANSACTION_ID);
        expect(result.current.shouldAddOrReplaceReceipt).toBe(shouldAddOrReplaceReceipt);
    });

    it('allows replacing the receipt of a manual expense while its receipt is SCAN_READY', async () => {
        // Given a manual expense whose receipt was just replaced, which starts a backend scan the user never sees
        const transaction = buildTransaction(CONST.IOU.RECEIPT_STATE.SCAN_READY, CONST.IOU.REQUEST_TYPE.MANUAL);

        // When the composer checks whether a dropped file should go to the expense's receipt
        const result = await renderForTransaction(transaction);

        // Then a dropped file replaces the receipt instead of falling back to a new expense or an attachment
        expect(result.current.transactionID).toBe(TRANSACTION_ID);
        expect(result.current.shouldAddOrReplaceReceipt).toBe(true);
    });

    it('blocks replacing the receipt of a scan expense while its receipt is SCAN_READY', async () => {
        // Given a scan expense whose receipt is waiting to be scanned, so the user sees a scan in progress
        const transaction = buildTransaction(CONST.IOU.RECEIPT_STATE.SCAN_READY, CONST.IOU.REQUEST_TYPE.SCAN);

        // When the composer checks whether a dropped file should go to the expense's receipt
        const result = await renderForTransaction(transaction);

        // Then the receipt can't be replaced until the scan finishes
        expect(result.current.shouldAddOrReplaceReceipt).toBe(false);
    });

    it('blocks replacing the receipt while it is SCAN_READY when the expense has no iouRequestType', async () => {
        // Given an expense with no iouRequestType, which getRequestType would treat as manual
        const transaction = buildTransaction(CONST.IOU.RECEIPT_STATE.SCAN_READY);

        // When the composer checks whether a dropped file should go to the expense's receipt
        const result = await renderForTransaction(transaction);

        // Then the scan still blocks the replace, because only an explicit manual type is exempt
        expect(result.current.shouldAddOrReplaceReceipt).toBe(false);
    });

    it('allows replacing the receipt of a scan expense once its receipt is SCAN_COMPLETE', async () => {
        // Given a scan expense whose scan has finished
        const transaction = buildTransaction(CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE, CONST.IOU.REQUEST_TYPE.SCAN);

        // When the composer checks whether a dropped file should go to the expense's receipt
        const result = await renderForTransaction(transaction);

        // Then a dropped file replaces the receipt
        expect(result.current.shouldAddOrReplaceReceipt).toBe(true);
    });

    it('stops offering to replace the receipt once the parent report actions show the report was forwarded since the last submit', async () => {
        // Given a corporate workspace where the submitter reports to the manager, a submitted expense report, and its transaction thread open in the composer
        const SUBMITTER_EMAIL = 'submitter@test.com';
        const MANAGER_EMAIL = 'manager@test.com';
        const THREAD_REPORT_ID = '101';
        const submittedAction: ReportAction = {...createRandomReportAction(2), actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED, created: '2025-01-02 12:00:00'};
        const forwardedAction: ReportAction = {...createRandomReportAction(3), actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED, created: '2025-01-03 12:00:00'};
        await mergePersonalDetailsList({
            [ACCOUNT_ID]: {accountID: ACCOUNT_ID, login: SUBMITTER_EMAIL},
            [MANAGER_ACCOUNT_ID]: {accountID: MANAGER_ACCOUNT_ID, login: MANAGER_EMAIL},
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            type: CONST.POLICY.TYPE.CORPORATE,
            employeeList: {[SUBMITTER_EMAIL]: {email: SUBMITTER_EMAIL, role: CONST.POLICY.ROLE.USER, submitsTo: MANAGER_EMAIL}},
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, {
            reportID: THREAD_REPORT_ID,
            policyID: POLICY_ID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: REPORT_ID,
            parentReportActionID: iouAction.reportActionID,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[submittedAction.reportActionID]: submittedAction});
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, buildTransaction(CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE, CONST.IOU.REQUEST_TYPE.MANUAL));
        await waitForBatchedUpdatesWithAct();

        // When the composer checks the transaction thread while the report has only been submitted
        const {result} = renderHook(() => useShouldAddOrReplaceReceipt(THREAD_REPORT_ID));
        await waitForBatchedUpdatesWithAct();

        // Then the submitter can still replace the receipt, judged from the parent report's actions the hook subscribes to
        expect(result.current.transactionID).toBe(TRANSACTION_ID);
        expect(result.current.shouldAddOrReplaceReceipt).toBe(true);

        // When the manager forwards the report after that submit
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[forwardedAction.reportActionID]: forwardedAction});
        await waitForBatchedUpdatesWithAct();

        // Then the hook picks the forward up from those actions and stops offering to replace the receipt
        expect(result.current.shouldAddOrReplaceReceipt).toBe(false);
    });

    it('rejects a receipt drop in an expense thread whose parent expense report is archived', async () => {
        // Given an editable expense thread whose parent expense report is archived
        const threadID = '101';
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, buildTransaction(CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE, CONST.IOU.REQUEST_TYPE.MANUAL));
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${threadID}`, {
            reportID: threadID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: REPORT_ID,
            parentReportActionID: iouAction.reportActionID,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${REPORT_ID}`, {private_isArchived: '2025-01-05 12:00:00'});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {archivedDate: '2025-01-05 12:00:00'});

        // When a file is dropped in the thread
        const {result} = renderHook(() => useShouldAddOrReplaceReceipt(threadID), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // Then the drop is rejected, because the receipt modal is also disabled for archived reports
        expect(result.current.shouldAddOrReplaceReceipt).toBe(false);
    });
});
