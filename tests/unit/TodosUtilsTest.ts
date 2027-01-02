import {getReportPrimaryAction} from '@libs/ReportPrimaryActionUtils';
import {getSuggestedSearchesVisibility} from '@libs/SearchUIUtils';
import createTodosReportsAndTransactions, {
    buildTransactionsByReportID,
    filterReportIDsNeedingTodoAction,
    getTodoReportsForSearchKey,
    getTodosReportsAndTransactions,
    peekTodosReportsAndTransactions,
} from '@libs/TodosUtils';

import CONST from '@src/CONST';
import * as ReportPrimaryActionUtils from '@src/libs/ReportPrimaryActionUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction, Transaction} from '@src/types/onyx';
import type {Connections} from '@src/types/onyx/Policy';

import {CONST as COMMON_CONST} from 'expensify-common';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const CURRENT_USER_ACCOUNT_ID = 1;
const CURRENT_USER_EMAIL = 'tester@mail.com';
const OTHER_USER_ACCOUNT_ID = 2;

const POLICY_ID = 'policy123';
const POLICY_WITH_CONNECTION_ID = 'policy_with_connection';

const createMockReport = (reportID: string, overrides: Partial<Report> = {}): Report => ({
    reportID,
    chatReportID: `chat_${reportID}`,
    policyID: POLICY_ID,
    ownerAccountID: CURRENT_USER_ACCOUNT_ID,
    managerID: OTHER_USER_ACCOUNT_ID,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
    type: CONST.REPORT.TYPE.EXPENSE,
    parentReportID: '123',
    parentReportActionID: '456',
    reportName: 'Test Report',
    currency: 'USD',
    isOwnPolicyExpenseChat: false,
    isPinned: false,
    isWaitingOnBankAccount: false,
    ...overrides,
});

const createMockPolicy = (policyID: string, overrides: Partial<Policy> = {}): Policy => ({
    id: policyID,
    name: 'Test Policy',
    role: CONST.POLICY.ROLE.USER,
    type: CONST.POLICY.TYPE.TEAM,
    owner: CURRENT_USER_EMAIL,
    outputCurrency: 'USD',
    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
    ...overrides,
});

// Admin policy with a QBO connection whose auto-sync is disabled, so a report on it is manually exportable.
// The literal sets only the QBO config fields this test needs; `createMock` deep-partials the rest.
const createPolicyWithQBOConnection = (policyID: string, {policyExporter, connectionExporter}: {policyExporter: string; connectionExporter: string}): Policy =>
    createMock<Policy>({
        ...createMockPolicy(policyID, {role: CONST.POLICY.ROLE.ADMIN, exporter: policyExporter}),
        connections: {
            [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                lastSync: {
                    isConnected: true,
                    isSuccessful: true,
                    isAuthenticationError: false,
                    source: 'DIRECT',
                },
                config: {
                    autoSync: {
                        jobID: 'job123',
                        enabled: false, // Auto-sync disabled so manual export is available
                    },
                    export: {
                        exporter: connectionExporter,
                    },
                },
            },
        },
    });

const createMockTransaction = (transactionID: string, reportID: string, overrides: Partial<Transaction> = {}): Transaction =>
    ({
        transactionID,
        reportID,
        amount: 100,
        modifiedAmount: 0,
        reimbursable: true,
        status: CONST.TRANSACTION.STATUS.POSTED,
        currency: 'USD',
        merchant: 'Test Merchant',
        created: '2024-01-01',
        ...overrides,
    }) as Transaction;

const HOLD_ACTION_ID = 'HOLD_ACTION_ID';

// A money-request (IOU) action whose child report is the transaction thread that carries the HOLD action.
const createMoneyRequestAction = (reportActionID: string, transactionID: string, transactionThreadReportID: string): ReportAction => ({
    reportActionID,
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    created: '2024-01-01 00:00:00.000',
    actorAccountID: OTHER_USER_ACCOUNT_ID,
    childReportID: transactionThreadReportID,
    originalMessage: {
        IOUTransactionID: transactionID,
        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
        amount: 100,
        currency: 'USD',
    },
});

// The HOLD action lives on the transaction thread; its actor is whoever placed the hold.
const createHoldAction = (holderAccountID: number): ReportAction => ({
    reportActionID: HOLD_ACTION_ID,
    actionName: CONST.REPORT.ACTIONS.TYPE.HOLD,
    created: '2024-01-01 00:00:00.000',
    actorAccountID: holderAccountID,
});

// The utils take Onyx collections (keyed by full Onyx key) directly as arguments, so the tests build those keyed
// maps in-memory and call the utils without going through a hook or the live Onyx store.
const toReportsCollection = (reports: Report[]) => Object.fromEntries(reports.map((report) => [`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report]));
const toTransactionsCollection = (transactions: Transaction[]) =>
    Object.fromEntries(transactions.map((transaction) => [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction]));
const toPoliciesCollection = (policies: Policy[]) => Object.fromEntries(policies.map((policy) => [`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy]));

const baseParams = {
    allReportNameValuePairs: undefined,
    allReportActions: undefined,
    allReportMetadata: undefined,
    personalDetailsList: undefined,
    bankAccountList: undefined,
    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
    login: CURRENT_USER_EMAIL,
    areTransactionsLoaded: true,
    approvalRulesByPolicyID: undefined,
};

describe('TodosUtils', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        // Some role checks read the current session, so keep it set for every test.
        await Onyx.set(ONYXKEYS.SESSION, {email: CURRENT_USER_EMAIL, accountID: CURRENT_USER_ACCOUNT_ID});
        await waitForBatchedUpdates();
    });

    describe('buildTransactionsByReportID', () => {
        it('returns an empty map when there are no transactions', () => {
            expect(buildTransactionsByReportID(undefined)).toEqual({});
            expect(buildTransactionsByReportID({})).toEqual({});
        });

        it('groups transactions by their report ID', () => {
            const transactions = [createMockTransaction('t1', 'r1'), createMockTransaction('t2', 'r1'), createMockTransaction('t3', 'r2')];

            const result = buildTransactionsByReportID(toTransactionsCollection(transactions));

            expect(Object.keys(result)).toEqual(['r1', 'r2']);
            expect(result.r1).toHaveLength(2);
            expect(result.r2).toHaveLength(1);
            expect(result.r1.map((transaction) => transaction.transactionID)).toEqual(['t1', 't2']);
        });

        it('skips transactions that have no report ID', () => {
            const transactions = [createMockTransaction('t1', 'r1'), createMockTransaction('t2', '')];

            const result = buildTransactionsByReportID(toTransactionsCollection(transactions));

            expect(Object.keys(result)).toEqual(['r1']);
        });
    });

    describe('filterReportIDsNeedingTodoAction', () => {
        it('skips empty submission-review candidates while preserving nonempty report order', () => {
            // Given a review queue containing an emptied report, a missing report, and two reports with expenses
            const params = {
                ...baseParams,
                allReports: toReportsCollection([createMockReport('empty'), createMockReport('zero_net', {total: 0}), createMockReport('nonempty')]),
                allTransactions: toTransactionsCollection([
                    createMockTransaction('expense', 'zero_net', {amount: -100, modifiedAmount: undefined}),
                    createMockTransaction('refund', 'zero_net', {amount: 100, modifiedAmount: undefined}),
                    createMockTransaction('other', 'nonempty'),
                ]),
                allPolicies: toPoliciesCollection([createMockPolicy(POLICY_ID)]),
            };

            // When Home rechecks the remaining submission targets
            const result = filterReportIDsNeedingTodoAction(CONST.SEARCH.SEARCH_KEYS.SUBMIT, ['nonempty', 'empty', 'missing', 'zero_net'], params);

            // Then empty drafts are skipped even though they remain eligible for Spend's Drafts list
            expect(result).toEqual(['nonempty', 'zero_net']);
            expect(getTodoReportsForSearchKey(CONST.SEARCH.SEARCH_KEYS.SUBMIT, params).reports.map((report) => report.reportID)).toContain('empty');
        });

        it('filters bill report IDs for BILLS_APPROVE and BILLS_PAY while excluding expense reports and ineligible bills', () => {
            // Given eligible bills, ineligible bills, and expense reports on a corporate policy with approvals and payments enabled
            const policy = createMockPolicy(POLICY_ID, {
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.ADMIN,
                approver: CURRENT_USER_EMAIL,
                reimburser: CURRENT_USER_EMAIL,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            });
            const billApproveA = createMockReport('bill_approve_a', {
                type: CONST.REPORT.TYPE.BILL,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: CURRENT_USER_ACCOUNT_ID,
                total: -1200,
            });
            const billApproveB = createMockReport('bill_approve_b', {
                type: CONST.REPORT.TYPE.BILL,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: CURRENT_USER_ACCOUNT_ID,
                total: -1800,
            });
            const billOtherManager = createMockReport('bill_other_manager', {
                type: CONST.REPORT.TYPE.BILL,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: OTHER_USER_ACCOUNT_ID,
                total: -900,
            });
            const billPayA = createMockReport('bill_pay_a', {
                type: CONST.REPORT.TYPE.BILL,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: OTHER_USER_ACCOUNT_ID,
                total: -2000,
            });
            const expenseApprove = createMockReport('expense_approve', {
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: CURRENT_USER_ACCOUNT_ID,
                total: -1500,
            });
            const expensePay = createMockReport('expense_pay', {
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: OTHER_USER_ACCOUNT_ID,
                total: -1500,
            });
            const params = {
                ...baseParams,
                allReports: toReportsCollection([billApproveA, billApproveB, billOtherManager, billPayA, expenseApprove, expensePay]),
                allTransactions: toTransactionsCollection([
                    createMockTransaction('tx_approve_a', 'bill_approve_a'),
                    createMockTransaction('tx_approve_b', 'bill_approve_b'),
                    createMockTransaction('tx_other', 'bill_other_manager'),
                    createMockTransaction('tx_expense_approve', 'expense_approve'),
                    createMockTransaction('tx_expense_pay', 'expense_pay'),
                ]),
                allPolicies: toPoliciesCollection([policy]),
            };

            // When bill report IDs are filtered for BILLS_APPROVE and BILLS_PAY
            const approveResult = filterReportIDsNeedingTodoAction(
                CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE,
                ['bill_approve_b', 'expense_approve', 'bill_other_manager', 'bill_pay_a', 'bill_approve_a'],
                params,
            );
            const payResult = filterReportIDsNeedingTodoAction(CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, ['expense_pay', 'bill_approve_a', 'bill_pay_a', 'missing'], params);

            // Then only eligible bill report IDs remain in their original order
            expect(approveResult).toEqual(['bill_approve_b', 'bill_approve_a']);
            expect(payResult).toEqual(['bill_pay_a']);
        });
    });

    describe('createTodosReportsAndTransactions', () => {
        it.each([false, true])('keeps an amount-corrected failed scan in its to-do bucket after Search changes its type (submitted: %s)', (submitted) => {
            // Given a report with a known amount and no merchant, returned as manual by OpenReport
            const report = createMockReport(
                'failed_scan',
                submitted
                    ? {
                          stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                          statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                          ownerAccountID: OTHER_USER_ACCOUNT_ID,
                          managerID: CURRENT_USER_ACCOUNT_ID,
                      }
                    : {},
            );
            const transaction = createMockTransaction('scan', report.reportID, {
                amount: -1000,
                modifiedAmount: undefined,
                merchant: '',
                iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED, source: 'receipt.jpg'},
            });
            const params = {
                ...baseParams,
                allReports: toReportsCollection([report]),
                allPolicies: toPoliciesCollection([createMockPolicy(POLICY_ID)]),
                allTransactions: toTransactionsCollection([transaction]),
            };
            const bucket = submitted ? 'reportsToApprove' : 'reportsToSubmit';
            const searchKey = submitted ? CONST.SEARCH.SEARCH_KEYS.APPROVE : CONST.SEARCH.SEARCH_KEYS.SUBMIT;

            // When Search returns scan without changing the amount, merchant, or failed receipt state
            const before = createTodosReportsAndTransactions(params);
            const afterParams = {...params, allTransactions: toTransactionsCollection([{...transaction, iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN}])};
            const after = createTodosReportsAndTransactions(afterParams);

            // Then list membership and count inputs remain stable, including a cold search classification
            expect(before[bucket].map((item) => item.reportID)).toEqual([report.reportID]);
            expect(after[bucket].map((item) => item.reportID)).toEqual([report.reportID]);
            expect(getTodoReportsForSearchKey(searchKey, afterParams).reports.map((item) => item.reportID)).toEqual([report.reportID]);
            const withoutAmount = {...afterParams, allTransactions: toTransactionsCollection([{...transaction, amount: 0, iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN}])};
            expect(createTodosReportsAndTransactions(withoutAmount)[bucket]).toEqual([]);
        });

        it('returns empty buckets when there are no reports', () => {
            const result = createTodosReportsAndTransactions({
                ...baseParams,
                allReports: undefined,
                allTransactions: undefined,
                allPolicies: undefined,
            });

            expect(result.reportsToSubmit).toEqual([]);
            expect(result.reportsToApprove).toEqual([]);
            expect(result.reportsToPay).toEqual([]);
            expect(result.reportsToExport).toEqual([]);
            expect(result.transactionsByReportID).toEqual({});
        });

        describe('with a mix of reports across every bucket', () => {
            const SUBMIT_REPORT_IDS = ['submit_1', 'submit_2', 'submit_3', 'submit_4'];
            const APPROVE_REPORT_IDS = ['approve_1', 'approve_2', 'approve_3'];
            const PAY_REPORT_IDS = ['pay_1', 'pay_2'];
            const EXPORT_REPORT_ID = 'export_1';

            const buildScenario = () => {
                const reportsToSubmit = SUBMIT_REPORT_IDS.map((id) =>
                    createMockReport(id, {stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN, ownerAccountID: CURRENT_USER_ACCOUNT_ID}),
                );
                const reportsToApprove = APPROVE_REPORT_IDS.map((id) =>
                    createMockReport(id, {
                        stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                        statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                        ownerAccountID: OTHER_USER_ACCOUNT_ID,
                        managerID: CURRENT_USER_ACCOUNT_ID,
                    }),
                );
                const reportsToPay = PAY_REPORT_IDS.map((id) =>
                    createMockReport(id, {
                        stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                        statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                        ownerAccountID: OTHER_USER_ACCOUNT_ID,
                        managerID: CURRENT_USER_ACCOUNT_ID,
                        total: -100,
                    }),
                );
                const reportToExport = createMockReport(EXPORT_REPORT_ID, {
                    policyID: POLICY_WITH_CONNECTION_ID,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                    ownerAccountID: OTHER_USER_ACCOUNT_ID,
                });
                // A chat report and an unrelated open report that belong in no bucket.
                const excludedReports = [
                    createMockReport('excluded_chat', {type: CONST.REPORT.TYPE.CHAT}),
                    createMockReport('excluded_other', {ownerAccountID: OTHER_USER_ACCOUNT_ID, managerID: OTHER_USER_ACCOUNT_ID}),
                ];

                const policy = createMockPolicy(POLICY_ID, {
                    role: CONST.POLICY.ROLE.ADMIN,
                    ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                });
                const policyWithConnection = createPolicyWithQBOConnection(POLICY_WITH_CONNECTION_ID, {policyExporter: CURRENT_USER_EMAIL, connectionExporter: CURRENT_USER_EMAIL});

                const transactions = [
                    ...SUBMIT_REPORT_IDS.map((reportID) => createMockTransaction(`trans_${reportID}`, reportID)),
                    ...APPROVE_REPORT_IDS.map((reportID) => createMockTransaction(`trans_${reportID}`, reportID)),
                    ...PAY_REPORT_IDS.map((reportID) => createMockTransaction(`trans_${reportID}`, reportID)),
                ];

                return {
                    ...baseParams,
                    allReports: toReportsCollection([...reportsToSubmit, ...reportsToApprove, ...reportsToPay, reportToExport, ...excludedReports]),
                    allTransactions: toTransactionsCollection(transactions),
                    allPolicies: toPoliciesCollection([policy, policyWithConnection]),
                };
            };

            it('classifies every report into its matching bucket', () => {
                const result = createTodosReportsAndTransactions(buildScenario());

                expect(result.reportsToSubmit.map((report) => report.reportID)).toEqual(SUBMIT_REPORT_IDS);
                expect(result.reportsToApprove.map((report) => report.reportID)).toEqual(APPROVE_REPORT_IDS);
                expect(result.reportsToPay.map((report) => report.reportID)).toEqual(PAY_REPORT_IDS);
                expect(result.reportsToExport.map((report) => report.reportID)).toEqual([EXPORT_REPORT_ID]);
            });

            it('indexes transactions by report ID', () => {
                const result = createTodosReportsAndTransactions(buildScenario());

                expect(result.transactionsByReportID[SUBMIT_REPORT_IDS.at(0) ?? '']).toHaveLength(1);
                expect(result.transactionsByReportID[APPROVE_REPORT_IDS.at(0) ?? '']).toHaveLength(1);
            });
        });

        it('excludes a report the current user approves for but does not own from the submit bucket', async () => {
            const OTHER_USER_EMAIL = 'owner@mail.com';
            const personalDetailsList = {
                [CURRENT_USER_ACCOUNT_ID]: {accountID: CURRENT_USER_ACCOUNT_ID, login: CURRENT_USER_EMAIL},
                [OTHER_USER_ACCOUNT_ID]: {accountID: OTHER_USER_ACCOUNT_ID, login: OTHER_USER_EMAIL},
            };
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetailsList);
            await waitForBatchedUpdates();

            const approverSubmitReport = createMockReport('approver_submit', {
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: CURRENT_USER_ACCOUNT_ID,
            });
            const policy = createMockPolicy(POLICY_ID, {approver: CURRENT_USER_EMAIL});

            const result = createTodosReportsAndTransactions({
                ...baseParams,
                personalDetailsList,
                allReports: toReportsCollection([approverSubmitReport]),
                allTransactions: toTransactionsCollection([createMockTransaction('trans_approver_submit', 'approver_submit')]),
                allPolicies: toPoliciesCollection([policy]),
            });

            expect(result.reportsToSubmit).toEqual([]);
        });

        it('excludes a report whose expenses are all on hold', () => {
            const heldOverride: Partial<Transaction> = {comment: {hold: 'HOLD_ACTION_ID'}};
            const submitReport = createMockReport('held_submit', {stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN, ownerAccountID: CURRENT_USER_ACCOUNT_ID});
            const policy = createMockPolicy(POLICY_ID, {role: CONST.POLICY.ROLE.ADMIN, ownerAccountID: CURRENT_USER_ACCOUNT_ID});

            const result = createTodosReportsAndTransactions({
                ...baseParams,
                allReports: toReportsCollection([submitReport]),
                allTransactions: toTransactionsCollection([createMockTransaction('trans_held', 'held_submit', heldOverride)]),
                allPolicies: toPoliciesCollection([policy]),
            });

            expect(result.reportsToSubmit).toEqual([]);
        });

        describe('an all-held report where a specific user placed the hold', () => {
            // Builds params for a single all-held report, wiring its money-request action to a transaction thread so
            // didCurrentUserPlaceHoldOnReportExpense can resolve who placed the hold.
            const buildParams = (report: Report) => {
                const transactionID = `trans_${report.reportID}`;
                const transactionThreadReportID = `thread_${report.reportID}`;
                const moneyRequestActionID = `mr_${report.reportID}`;
                const policy = createMockPolicy(POLICY_ID, {
                    role: CONST.POLICY.ROLE.ADMIN,
                    ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                });
                return {
                    transactionThreadReportID,
                    params: {
                        ...baseParams,
                        allReports: toReportsCollection([report]),
                        allTransactions: toTransactionsCollection([createMockTransaction(transactionID, report.reportID, {comment: {hold: HOLD_ACTION_ID}})]),
                        allPolicies: toPoliciesCollection([policy]),
                        allReportActions: {
                            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`]: {
                                [moneyRequestActionID]: createMoneyRequestAction(moneyRequestActionID, transactionID, transactionThreadReportID),
                            },
                        },
                    },
                };
            };

            // getReportAction/isHoldCreator read the module cache, so the thread's HOLD action must live in Onyx.
            const seedHoldAction = async (transactionThreadReportID: string, holderAccountID: number) => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`, {[HOLD_ACTION_ID]: createHoldAction(holderAccountID)});
                await waitForBatchedUpdates();
            };

            const approveReport = () =>
                createMockReport('held_approve', {
                    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                    ownerAccountID: OTHER_USER_ACCOUNT_ID,
                    managerID: CURRENT_USER_ACCOUNT_ID,
                });

            const payReport = () =>
                createMockReport('held_pay', {
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                    ownerAccountID: OTHER_USER_ACCOUNT_ID,
                    managerID: CURRENT_USER_ACCOUNT_ID,
                    total: -100,
                });

            it('keeps the approve report when the current user placed the hold', async () => {
                const {params, transactionThreadReportID} = buildParams(approveReport());
                await seedHoldAction(transactionThreadReportID, CURRENT_USER_ACCOUNT_ID);

                const result = createTodosReportsAndTransactions(params);

                expect(result.reportsToApprove.map((report) => report.reportID)).toEqual(['held_approve']);
            });

            it('excludes the approve report when another user placed the hold', async () => {
                const {params, transactionThreadReportID} = buildParams(approveReport());
                await seedHoldAction(transactionThreadReportID, OTHER_USER_ACCOUNT_ID);

                const result = createTodosReportsAndTransactions(params);

                expect(result.reportsToApprove).toEqual([]);
            });

            it('keeps the pay report when the current user placed the hold', async () => {
                const {params, transactionThreadReportID} = buildParams(payReport());
                await seedHoldAction(transactionThreadReportID, CURRENT_USER_ACCOUNT_ID);

                const result = createTodosReportsAndTransactions(params);

                expect(result.reportsToPay.map((report) => report.reportID)).toEqual(['held_pay']);
            });

            it('excludes the pay report when another user placed the hold', async () => {
                const {params, transactionThreadReportID} = buildParams(payReport());
                await seedHoldAction(transactionThreadReportID, OTHER_USER_ACCOUNT_ID);

                const result = createTodosReportsAndTransactions(params);

                expect(result.reportsToPay).toEqual([]);
            });

            it('still excludes an all-held submit report even when the current user placed the hold', async () => {
                const submitReport = createMockReport('held_submit_holder', {
                    stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                    ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                });
                const {params, transactionThreadReportID} = buildParams(submitReport);
                await seedHoldAction(transactionThreadReportID, CURRENT_USER_ACCOUNT_ID);

                const result = createTodosReportsAndTransactions(params);

                expect(result.reportsToSubmit).toEqual([]);
            });

            it.each([
                {
                    searchKey: CONST.SEARCH.SEARCH_KEYS.SUBMIT,
                    actionCheck: 'isSubmitAction' as const,
                    buildReport: () => createMockReport('held_submit_other', {ownerAccountID: CURRENT_USER_ACCOUNT_ID}),
                },
                {searchKey: CONST.SEARCH.SEARCH_KEYS.APPROVE, actionCheck: 'isApproveAction' as const, buildReport: approveReport},
                {searchKey: CONST.SEARCH.SEARCH_KEYS.PAY, actionCheck: 'isPrimaryPayAction' as const, buildReport: payReport},
            ])('skips $actionCheck for an all-held report when another user placed the hold', async ({searchKey, actionCheck, buildReport}) => {
                // Given an all-held report whose hold another user placed, so the held check alone keeps it out of the to-do
                const {params, transactionThreadReportID} = buildParams(buildReport());
                await seedHoldAction(transactionThreadReportID, OTHER_USER_ACCOUNT_ID);
                const actionCheckSpy = jest.spyOn(ReportPrimaryActionUtils, actionCheck);

                // When the to-do bucket is classified
                const result = getTodoReportsForSearchKey(searchKey, params);

                // Then the report stays out of the to-do, and the action check, which loops over the expenses, never runs
                expect(result.reports).toEqual([]);
                expect(actionCheckSpy).not.toHaveBeenCalled();
                actionCheckSpy.mockRestore();
            });
        });

        it('keeps a payable report in the pay bucket when its export failed', () => {
            // A failed export only demotes Pay to a secondary action on the report page. The report stays payable,
            // and the server's action:pay search still returns it.
            const payReport = createMockReport('pay_export_failed', {
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: CURRENT_USER_ACCOUNT_ID,
                total: -100,
                hasExportError: true,
            });
            const policy = createMockPolicy(POLICY_ID, {
                role: CONST.POLICY.ROLE.ADMIN,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
            });

            const result = createTodosReportsAndTransactions({
                ...baseParams,
                allReports: toReportsCollection([payReport]),
                allTransactions: toTransactionsCollection([createMockTransaction('trans_pay_export_failed', 'pay_export_failed')]),
                allPolicies: toPoliciesCollection([policy]),
            });

            expect(result.reportsToPay.map((report) => report.reportID)).toEqual(['pay_export_failed']);
        });

        it('excludes a non-reimbursable-only report from the pay bucket before its transactions load', () => {
            // Given an approved report whose totals show only non-reimbursable spend, and whose transactions haven't been fetched yet
            const nonReimbursableReport = createMockReport('pay_non_reimbursable_unloaded', {
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: CURRENT_USER_ACCOUNT_ID,
                total: -100,
                nonReimbursableTotal: -100,
                reimbursableTotal: 0,
            });
            const policy = createMockPolicy(POLICY_ID, {
                role: CONST.POLICY.ROLE.ADMIN,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
            });

            // When building the to-do buckets
            const result = createTodosReportsAndTransactions({
                ...baseParams,
                allReports: toReportsCollection([nonReimbursableReport]),
                allTransactions: undefined,
                allPolicies: toPoliciesCollection([policy]),
            });

            // Then it is kept out of the pay bucket, so it doesn't drop out of Ready to pay only once the report is opened
            expect(result.reportsToPay).toEqual([]);
        });

        it('excludes a report whose expenses are all pending card transactions', () => {
            const pendingOverride: Partial<Transaction> = {status: CONST.TRANSACTION.STATUS.PENDING, bank: CONST.EXPENSIFY_CARD.BANK};
            const submitReport = createMockReport('pending_submit', {
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            });
            const policy = createMockPolicy(POLICY_ID, {role: CONST.POLICY.ROLE.ADMIN, ownerAccountID: CURRENT_USER_ACCOUNT_ID});

            const result = createTodosReportsAndTransactions({
                ...baseParams,
                allReports: toReportsCollection([submitReport]),
                allTransactions: toTransactionsCollection([createMockTransaction('trans_pending', 'pending_submit', pendingOverride)]),
                allPolicies: toPoliciesCollection([policy]),
            });

            expect(result.reportsToSubmit).toEqual([]);
        });

        it('includes an empty open report owned by the current user in the submit bucket', () => {
            const emptyReport = createMockReport('empty_draft', {stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN, ownerAccountID: CURRENT_USER_ACCOUNT_ID});
            const policy = createMockPolicy(POLICY_ID, {role: CONST.POLICY.ROLE.ADMIN, ownerAccountID: CURRENT_USER_ACCOUNT_ID});

            const result = createTodosReportsAndTransactions({
                ...baseParams,
                allReports: toReportsCollection([emptyReport]),
                allTransactions: undefined,
                allPolicies: toPoliciesCollection([policy]),
            });

            expect(result.reportsToSubmit.map((report) => report.reportID)).toEqual(['empty_draft']);
        });

        it('excludes a report from the submit bucket while the transaction collection has not finished loading', () => {
            // Unloaded transactions look identical to zero transactions, so this must not be misclassified as an empty draft.
            const reportWithUnloadedTransactions = createMockReport('unloaded_transactions', {
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            });
            const policy = createMockPolicy(POLICY_ID, {role: CONST.POLICY.ROLE.ADMIN, ownerAccountID: CURRENT_USER_ACCOUNT_ID});

            const result = createTodosReportsAndTransactions({
                ...baseParams,
                areTransactionsLoaded: false,
                allReports: toReportsCollection([reportWithUnloadedTransactions]),
                allTransactions: undefined,
                allPolicies: toPoliciesCollection([policy]),
            });

            expect(result.reportsToSubmit).toEqual([]);
        });

        it('excludes an empty open report owned by another user from the submit bucket', () => {
            const emptyReport = createMockReport('empty_other_owner', {
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
            });
            const policy = createMockPolicy(POLICY_ID, {role: CONST.POLICY.ROLE.ADMIN, ownerAccountID: CURRENT_USER_ACCOUNT_ID});

            const result = createTodosReportsAndTransactions({
                ...baseParams,
                allReports: toReportsCollection([emptyReport]),
                allTransactions: undefined,
                allPolicies: toPoliciesCollection([policy]),
            });

            expect(result.reportsToSubmit).toEqual([]);
        });

        it('excludes an empty open report on a personal policy from the submit bucket', () => {
            const emptyReport = createMockReport('empty_personal', {stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN, ownerAccountID: CURRENT_USER_ACCOUNT_ID});
            const policy = createMockPolicy(POLICY_ID, {type: CONST.POLICY.TYPE.PERSONAL});

            const result = createTodosReportsAndTransactions({
                ...baseParams,
                allReports: toReportsCollection([emptyReport]),
                allTransactions: undefined,
                allPolicies: toPoliciesCollection([policy]),
            });

            expect(result.reportsToSubmit).toEqual([]);
        });

        it('excludes an empty archived report from the submit bucket', () => {
            const emptyReport = createMockReport('empty_archived', {stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN, ownerAccountID: CURRENT_USER_ACCOUNT_ID});
            const policy = createMockPolicy(POLICY_ID, {role: CONST.POLICY.ROLE.ADMIN, ownerAccountID: CURRENT_USER_ACCOUNT_ID});

            const result = createTodosReportsAndTransactions({
                ...baseParams,
                allReportNameValuePairs: {
                    [`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${emptyReport.chatReportID}`]: {private_isArchived: '2024-01-01 00:00:00'},
                },
                allReports: toReportsCollection([emptyReport]),
                allTransactions: undefined,
                allPolicies: toPoliciesCollection([policy]),
            });

            expect(result.reportsToSubmit).toEqual([]);
        });

        it('excludes an empty open report when the owner has the approve-only role on the workspace', () => {
            // Given an empty open report owned by the current user on a workspace where they have the approve-only role
            const emptyReport = createMockReport('empty_approve_only', {
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            });
            const policy = createMockPolicy(POLICY_ID, {
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.APPROVE_ONLY,
            });

            // When the to-do buckets are computed
            const result = createTodosReportsAndTransactions({
                ...baseParams,
                allReports: toReportsCollection([emptyReport]),
                allTransactions: undefined,
                allPolicies: toPoliciesCollection([policy]),
            });

            // Then the report is excluded from the submit bucket because the owner cannot create or submit expenses on that workspace
            expect(result.reportsToSubmit).toEqual([]);
        });

        it('ignores non-expense reports', () => {
            const chatReport = createMockReport('chat_report', {type: CONST.REPORT.TYPE.CHAT, ownerAccountID: CURRENT_USER_ACCOUNT_ID});
            const policy = createMockPolicy(POLICY_ID, {role: CONST.POLICY.ROLE.ADMIN, ownerAccountID: CURRENT_USER_ACCOUNT_ID});

            const result = createTodosReportsAndTransactions({
                ...baseParams,
                allReports: toReportsCollection([chatReport]),
                allTransactions: toTransactionsCollection([createMockTransaction('trans_chat', 'chat_report')]),
                allPolicies: toPoliciesCollection([policy]),
            });

            expect(result.reportsToSubmit).toEqual([]);
            expect(result.reportsToApprove).toEqual([]);
            expect(result.reportsToPay).toEqual([]);
            expect(result.reportsToExport).toEqual([]);
        });
    });

    describe('getTodoReportsForSearchKey', () => {
        const buildParams = () => {
            const submitReport = createMockReport('submit_only', {stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN, ownerAccountID: CURRENT_USER_ACCOUNT_ID});
            const approveReport = createMockReport('approve_only', {
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: CURRENT_USER_ACCOUNT_ID,
            });
            const policy = createMockPolicy(POLICY_ID, {
                role: CONST.POLICY.ROLE.ADMIN,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
            });

            return {
                ...baseParams,
                allReports: toReportsCollection([submitReport, approveReport]),
                allTransactions: toTransactionsCollection([createMockTransaction('trans_submit', 'submit_only'), createMockTransaction('trans_approve', 'approve_only')]),
                allPolicies: toPoliciesCollection([policy]),
            };
        };

        it('returns only the reports for the requested bucket', () => {
            const params = buildParams();

            const submitResult = getTodoReportsForSearchKey(CONST.SEARCH.SEARCH_KEYS.SUBMIT, params);
            expect(submitResult.reports.map((report) => report.reportID)).toEqual(['submit_only']);

            const approveResult = getTodoReportsForSearchKey(CONST.SEARCH.SEARCH_KEYS.APPROVE, params);
            expect(approveResult.reports.map((report) => report.reportID)).toEqual(['approve_only']);
        });

        it('still indexes every transaction by report ID regardless of the requested bucket', () => {
            const result = getTodoReportsForSearchKey(CONST.SEARCH.SEARCH_KEYS.SUBMIT, buildParams());

            expect(Object.keys(result.transactionsByReportID).sort()).toEqual(['approve_only', 'submit_only']);
        });

        it('excludes a report whose expenses are all on hold from its bucket', () => {
            const heldOverride: Partial<Transaction> = {comment: {hold: 'HOLD_ACTION_ID'}};
            const submitReport = createMockReport('held_submit', {stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN, ownerAccountID: CURRENT_USER_ACCOUNT_ID});
            const policy = createMockPolicy(POLICY_ID, {role: CONST.POLICY.ROLE.ADMIN, ownerAccountID: CURRENT_USER_ACCOUNT_ID});

            const result = getTodoReportsForSearchKey(CONST.SEARCH.SEARCH_KEYS.SUBMIT, {
                ...baseParams,
                allReports: toReportsCollection([submitReport]),
                allTransactions: toTransactionsCollection([createMockTransaction('trans_held', 'held_submit', heldOverride)]),
                allPolicies: toPoliciesCollection([policy]),
            });

            expect(result.reports).toEqual([]);
        });

        it('excludes a report whose expenses are all pending card transactions from its bucket', () => {
            const pendingOverride: Partial<Transaction> = {status: CONST.TRANSACTION.STATUS.PENDING, bank: CONST.EXPENSIFY_CARD.BANK};
            const submitReport = createMockReport('pending_submit', {
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            });
            const policy = createMockPolicy(POLICY_ID, {role: CONST.POLICY.ROLE.ADMIN, ownerAccountID: CURRENT_USER_ACCOUNT_ID});

            const result = getTodoReportsForSearchKey(CONST.SEARCH.SEARCH_KEYS.SUBMIT, {
                ...baseParams,
                allReports: toReportsCollection([submitReport]),
                allTransactions: toTransactionsCollection([createMockTransaction('trans_pending', 'pending_submit', pendingOverride)]),
                allPolicies: toPoliciesCollection([policy]),
            });

            expect(result.reports).toEqual([]);
        });

        it('includes an empty open report owned by the current user in the submit bucket', () => {
            const emptyReport = createMockReport('empty_draft', {stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN, ownerAccountID: CURRENT_USER_ACCOUNT_ID});
            const policy = createMockPolicy(POLICY_ID, {role: CONST.POLICY.ROLE.ADMIN, ownerAccountID: CURRENT_USER_ACCOUNT_ID});

            const result = getTodoReportsForSearchKey(CONST.SEARCH.SEARCH_KEYS.SUBMIT, {
                ...baseParams,
                allReports: toReportsCollection([emptyReport]),
                allTransactions: undefined,
                allPolicies: toPoliciesCollection([policy]),
            });

            expect(result.reports.map((report) => report.reportID)).toEqual(['empty_draft']);
        });

        it('excludes an empty open report when the owner has the approve-only role on the workspace', () => {
            // Given an empty open report owned by the current user on a workspace where they have the approve-only role
            const emptyReport = createMockReport('empty_approve_only', {
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            });
            const policy = createMockPolicy(POLICY_ID, {
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.APPROVE_ONLY,
            });

            // When the submit to-do bucket is computed
            const result = getTodoReportsForSearchKey(CONST.SEARCH.SEARCH_KEYS.SUBMIT, {
                ...baseParams,
                allReports: toReportsCollection([emptyReport]),
                allTransactions: undefined,
                allPolicies: toPoliciesCollection([policy]),
            });

            // Then the report is excluded from the submit bucket because the owner cannot create or submit expenses on that workspace
            expect(result.reports).toEqual([]);
        });

        it('excludes a report from the submit bucket while the transaction collection has not finished loading', () => {
            const reportWithUnloadedTransactions = createMockReport('unloaded_transactions', {
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            });
            const policy = createMockPolicy(POLICY_ID, {role: CONST.POLICY.ROLE.ADMIN, ownerAccountID: CURRENT_USER_ACCOUNT_ID});

            const result = getTodoReportsForSearchKey(CONST.SEARCH.SEARCH_KEYS.SUBMIT, {
                ...baseParams,
                areTransactionsLoaded: false,
                allReports: toReportsCollection([reportWithUnloadedTransactions]),
                allTransactions: undefined,
                allPolicies: toPoliciesCollection([policy]),
            });

            expect(result.reports).toEqual([]);
        });

        it('returns only eligible bills for BILLS_APPROVE and BILLS_PAY and excludes expense reports', () => {
            // Given a mix of eligible bills, an ineligible bill, and eligible expense reports
            const policy = createMockPolicy(POLICY_ID, {
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.ADMIN,
                approver: CURRENT_USER_EMAIL,
                reimburser: CURRENT_USER_EMAIL,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            });
            const billToApprove = createMockReport('bill_to_approve', {
                type: CONST.REPORT.TYPE.BILL,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: CURRENT_USER_ACCOUNT_ID,
                total: -1200,
            });
            const billToPay = createMockReport('bill_to_pay', {
                type: CONST.REPORT.TYPE.BILL,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: OTHER_USER_ACCOUNT_ID,
                total: -2000,
            });
            const billForOtherApprover = createMockReport('bill_for_other', {
                type: CONST.REPORT.TYPE.BILL,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: OTHER_USER_ACCOUNT_ID,
                total: -800,
            });
            const expenseToApprove = createMockReport('expense_to_approve', {
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: CURRENT_USER_ACCOUNT_ID,
                total: -1500,
            });
            const expenseToPay = createMockReport('expense_to_pay', {
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: OTHER_USER_ACCOUNT_ID,
                total: -1500,
            });
            const params = {
                ...baseParams,
                allReports: toReportsCollection([billToApprove, billToPay, billForOtherApprover, expenseToApprove, expenseToPay]),
                allTransactions: toTransactionsCollection([
                    createMockTransaction('tx_bill_approve', 'bill_to_approve'),
                    createMockTransaction('tx_bill_other', 'bill_for_other'),
                    createMockTransaction('tx_expense_approve', 'expense_to_approve'),
                    createMockTransaction('tx_expense_pay', 'expense_to_pay'),
                ]),
                allPolicies: toPoliciesCollection([policy]),
            };

            // When single-bucket classification runs for BILLS_APPROVE and BILLS_PAY
            const approveResult = getTodoReportsForSearchKey(CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE, params);
            const payResult = getTodoReportsForSearchKey(CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, params);

            // Then each bucket returns only its eligible bill reports
            expect(approveResult.reports.map((report) => report.reportID)).toEqual(['bill_to_approve']);
            expect(payResult.reports.map((report) => report.reportID)).toEqual(['bill_to_pay']);
        });

        it('includes payable standalone received invoices in BILLS_PAY and excludes linked, sent, or unpayable invoices', () => {
            // Given a mix of payable standalone invoices (by Auth flag, individual receiver, and business admin receiver) and ineligible invoices
            const receiverPolicy = createMockPolicy('receiver_policy', {
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.ADMIN,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
            });
            const memberPolicy = createMockPolicy('member_policy', {
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.USER,
            });
            const businessInvoiceRoom = createMockReport('business_invoice_room', {
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.INVOICE,
                invoiceReceiver: {type: CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS, policyID: receiverPolicy.id},
            });
            const memberInvoiceRoom = createMockReport('member_invoice_room', {
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.INVOICE,
                invoiceReceiver: {type: CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS, policyID: memberPolicy.id},
            });
            const individualInvoiceRoom = createMockReport('individual_invoice_room', {
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.INVOICE,
                invoiceReceiver: {type: CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL, accountID: CURRENT_USER_ACCOUNT_ID},
            });
            const archivedInvoiceRoom = createMockReport('archived_invoice_room', {
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.INVOICE,
                invoiceReceiver: {type: CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL, accountID: CURRENT_USER_ACCOUNT_ID},
            });

            const flaggedStandaloneInvoice = createMockReport('invoice_flagged', {
                type: CONST.REPORT.TYPE.INVOICE,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: OTHER_USER_ACCOUNT_ID,
                isBillPayReport: true,
                total: -1800,
            });
            const individualStandaloneInvoice = createMockReport('invoice_individual', {
                type: CONST.REPORT.TYPE.INVOICE,
                chatReportID: individualInvoiceRoom.reportID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: CURRENT_USER_ACCOUNT_ID,
                total: -1200,
            });
            const businessStandaloneInvoice = createMockReport('invoice_business', {
                type: CONST.REPORT.TYPE.INVOICE,
                chatReportID: businessInvoiceRoom.reportID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: OTHER_USER_ACCOUNT_ID,
                total: -2400,
            });
            const hiddenLinkedInvoice = createMockReport('invoice_linked_hidden', {
                type: CONST.REPORT.TYPE.INVOICE,
                chatReportID: individualInvoiceRoom.reportID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: CURRENT_USER_ACCOUNT_ID,
                isHiddenForBillReceiver: true,
                total: -1000,
            });
            const billIDLinkedInvoice = createMockReport('invoice_linked_bill_id', {
                type: CONST.REPORT.TYPE.INVOICE,
                chatReportID: individualInvoiceRoom.reportID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: CURRENT_USER_ACCOUNT_ID,
                total: -1000,
            });
            const sentInvoice = createMockReport('invoice_sent', {
                type: CONST.REPORT.TYPE.INVOICE,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                managerID: OTHER_USER_ACCOUNT_ID,
                isBillPayReport: false,
                total: -1000,
            });
            const memberBusinessInvoice = createMockReport('invoice_member', {
                type: CONST.REPORT.TYPE.INVOICE,
                chatReportID: memberInvoiceRoom.reportID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: OTHER_USER_ACCOUNT_ID,
                total: -1000,
            });
            const paidStandaloneInvoice = createMockReport('invoice_paid', {
                type: CONST.REPORT.TYPE.INVOICE,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: CURRENT_USER_ACCOUNT_ID,
                isBillPayReport: true,
                total: -1000,
            });
            const waitingOnBankInvoice = createMockReport('invoice_waiting_bank', {
                type: CONST.REPORT.TYPE.INVOICE,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: CURRENT_USER_ACCOUNT_ID,
                isBillPayReport: true,
                isWaitingOnBankAccount: true,
                total: -1000,
            });
            const zeroTotalInvoice = createMockReport('invoice_zero_total', {
                type: CONST.REPORT.TYPE.INVOICE,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: CURRENT_USER_ACCOUNT_ID,
                isBillPayReport: true,
                total: 0,
            });
            const archivedRoomInvoice = createMockReport('invoice_archived_room', {
                type: CONST.REPORT.TYPE.INVOICE,
                chatReportID: archivedInvoiceRoom.reportID,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: CURRENT_USER_ACCOUNT_ID,
                isBillPayReport: true,
                total: -1000,
            });

            const params = {
                ...baseParams,
                allReports: toReportsCollection([
                    businessInvoiceRoom,
                    memberInvoiceRoom,
                    individualInvoiceRoom,
                    archivedInvoiceRoom,
                    flaggedStandaloneInvoice,
                    individualStandaloneInvoice,
                    businessStandaloneInvoice,
                    hiddenLinkedInvoice,
                    billIDLinkedInvoice,
                    sentInvoice,
                    memberBusinessInvoice,
                    paidStandaloneInvoice,
                    waitingOnBankInvoice,
                    zeroTotalInvoice,
                    archivedRoomInvoice,
                ]),
                allTransactions: {},
                allPolicies: toPoliciesCollection([receiverPolicy, memberPolicy]),
                allReportNameValuePairs: {
                    [`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${billIDLinkedInvoice.reportID}`]: {billID: '999'},
                    [`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${archivedInvoiceRoom.reportID}`]: {private_isArchived: '2026-01-01 00:00:00'},
                },
            };

            // When all-buckets, single-bucket, and ID-filtering classification run for BILLS_PAY
            const allBuckets = createTodosReportsAndTransactions(params);
            const singleBucket = getTodoReportsForSearchKey(CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, params);
            const filteredIDs = filterReportIDsNeedingTodoAction(
                CONST.SEARCH.SEARCH_KEYS.BILLS_PAY,
                ['invoice_flagged', 'invoice_individual', 'invoice_business', 'invoice_linked_hidden', 'invoice_sent', 'invoice_paid'],
                params,
            );

            // Then all three paths agree and include only the three payable standalone received invoices
            const expectedIDs = ['invoice_flagged', 'invoice_individual', 'invoice_business'];
            expect(allBuckets.billsToPay.map((report) => report.reportID)).toEqual(expectedIDs);
            expect(allBuckets.billsToApprove).toEqual([]);
            expect(singleBucket.reports.map((report) => report.reportID)).toEqual(expectedIDs);
            expect(filteredIDs).toEqual(expectedIDs);
        });

        it('excludes bills from BILLS_PAY when their linked invoice is draft, unlinked, or archived on an archived policy', () => {
            // Given submitted bills on an optional-approval policy with one valid linked invoice and three ineligible linked invoices
            const optionalApprovalPolicy = createMockPolicy('optional_bill_policy', {
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.ADMIN,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                reimburser: CURRENT_USER_EMAIL,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            });
            const archivedVendorPolicy = createMockPolicy('archived_vendor_policy', {
                type: CONST.POLICY.TYPE.CORPORATE,
                archivedDate: '2026-01-01',
            });
            const createSubmittedBill = (reportID: string) =>
                createMockReport(reportID, {
                    type: CONST.REPORT.TYPE.BILL,
                    policyID: optionalApprovalPolicy.id,
                    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                    ownerAccountID: OTHER_USER_ACCOUNT_ID,
                    managerID: CURRENT_USER_ACCOUNT_ID,
                    total: -2000,
                });

            const validBill = createSubmittedBill('bill_valid');
            const draftInvoiceBill = createSubmittedBill('bill_draft_invoice');
            const unlinkedBill = createSubmittedBill('bill_unlinked');
            const archivedInvoiceBill = createSubmittedBill('bill_archived_invoice');
            const archivedBill = createSubmittedBill('bill_archived');

            const validInvoice = createMockReport('inv_valid', {
                type: CONST.REPORT.TYPE.INVOICE,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                isHiddenForBillReceiver: true,
            });
            const draftInvoice = createMockReport('inv_draft', {
                type: CONST.REPORT.TYPE.INVOICE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                isHiddenForBillReceiver: true,
            });
            const archivedInvoice = createMockReport('inv_archived', {
                type: CONST.REPORT.TYPE.INVOICE,
                policyID: archivedVendorPolicy.id,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                isHiddenForBillReceiver: true,
            });

            const params = {
                ...baseParams,
                allReports: toReportsCollection([validBill, draftInvoiceBill, unlinkedBill, archivedInvoiceBill, archivedBill, validInvoice, draftInvoice, archivedInvoice]),
                allTransactions: {},
                allPolicies: toPoliciesCollection([optionalApprovalPolicy, archivedVendorPolicy]),
                allReportNameValuePairs: {
                    [`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${validBill.reportID}`]: {invoiceID: validInvoice.reportID},
                    [`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${validInvoice.reportID}`]: {billID: validBill.reportID},
                    [`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${draftInvoiceBill.reportID}`]: {invoiceID: draftInvoice.reportID},
                    [`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${draftInvoice.reportID}`]: {billID: draftInvoiceBill.reportID},
                    [`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${unlinkedBill.reportID}`]: {},
                    [`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${archivedInvoiceBill.reportID}`]: {invoiceID: archivedInvoice.reportID},
                    [`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${archivedInvoice.reportID}`]: {billID: archivedInvoiceBill.reportID, private_isArchived: '2026-01-01 00:00:00'},
                    [`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${archivedBill.reportID}`]: {invoiceID: validInvoice.reportID, private_isArchived: '2026-01-01 00:00:00'},
                },
            };

            // When bill to-do classification runs
            const result = createTodosReportsAndTransactions(params);

            // Then only the unarchived bill with an active submitted linked invoice is counted in BILLS_PAY, matching Auth
            expect(result.billsToPay.map((report) => report.reportID)).toEqual(['bill_valid']);
        });

        it('excludes archived submitted bills from BILLS_APPROVE', () => {
            // Given two submitted bills awaiting the current user on an approval-enabled policy, one of which is archived
            const approvalPolicy = createMockPolicy('bill_approve_policy', {
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.ADMIN,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                approver: CURRENT_USER_EMAIL,
            });
            const activeBill = createMockReport('bill_approve_active', {
                type: CONST.REPORT.TYPE.BILL,
                policyID: approvalPolicy.id,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                ownerAccountID: OTHER_USER_ACCOUNT_ID,
                managerID: CURRENT_USER_ACCOUNT_ID,
                total: -1500,
            });
            const archivedBill = createMockReport('bill_approve_archived', {
                ...activeBill,
                reportID: 'bill_approve_archived',
            });
            const activeBillTransaction = createMockTransaction('tx_bill_active', activeBill.reportID, {amount: -1500});
            const archivedBillTransaction = createMockTransaction('tx_bill_archived', archivedBill.reportID, {amount: -1500});

            const params = {
                ...baseParams,
                allReports: toReportsCollection([activeBill, archivedBill]),
                allTransactions: toTransactionsCollection([activeBillTransaction, archivedBillTransaction]),
                allPolicies: toPoliciesCollection([approvalPolicy]),
                allReportNameValuePairs: {
                    [`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${archivedBill.reportID}`]: {private_isArchived: '2026-01-01 00:00:00'},
                },
            };

            // When bill to-do classification runs
            const result = createTodosReportsAndTransactions(params);

            // Then only the unarchived submitted bill is counted in BILLS_APPROVE
            expect(result.billsToApprove.map((report) => report.reportID)).toEqual(['bill_approve_active']);
        });

        it('counts bills in BILLS_PAY only for the designated payer, or for policy admins when no reimburser is configured', () => {
            // Given approved payable bills across policies with another designated reimburser, no reimburser, and the current user as reimburser
            const adminWithOtherReimburserPolicy = createMockPolicy('admin_other_reimburser', {
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.ADMIN,
                reimburser: 'otherpayer@mail.com',
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            });
            const paymentsAdminWithoutReimburserPolicy = createMockPolicy('payments_admin_no_reimburser', {
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.PAYMENTS_ADMIN,
                reimburser: undefined,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            });
            const adminWithoutReimburserPolicy = createMockPolicy('admin_no_reimburser', {
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.ADMIN,
                reimburser: undefined,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            });
            const designatedReimburserPolicy = createMockPolicy('designated_reimburser', {
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.USER,
                reimburser: CURRENT_USER_EMAIL,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            });
            const createApprovedBill = (reportID: string, policyID: string) =>
                createMockReport(reportID, {
                    policyID,
                    type: CONST.REPORT.TYPE.BILL,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                    ownerAccountID: OTHER_USER_ACCOUNT_ID,
                    managerID: OTHER_USER_ACCOUNT_ID,
                    total: -1500,
                });
            const params = {
                ...baseParams,
                allReports: toReportsCollection([
                    createApprovedBill('bill_other_reimburser', adminWithOtherReimburserPolicy.id),
                    createApprovedBill('bill_payments_admin_no_reimburser', paymentsAdminWithoutReimburserPolicy.id),
                    createApprovedBill('bill_admin_no_reimburser', adminWithoutReimburserPolicy.id),
                    createApprovedBill('bill_designated_reimburser', designatedReimburserPolicy.id),
                ]),
                allTransactions: {},
                allPolicies: toPoliciesCollection([adminWithOtherReimburserPolicy, paymentsAdminWithoutReimburserPolicy, adminWithoutReimburserPolicy, designatedReimburserPolicy]),
            };

            // When BILLS_PAY to-do reports are classified
            const {billsToPay} = createTodosReportsAndTransactions(params);

            // Then only the bills matching Auth's payer filter are counted: the policy with no reimburser for an admin and the policy where the user is the reimburser
            expect(billsToPay.map((report) => report.reportID)).toEqual(['bill_admin_no_reimburser', 'bill_designated_reimburser']);
        });
    });
});

describe('TodosUtils export bucket', () => {
    const EXPORT_POLICY_ID = 'policy_export';
    const EXPORT_REPORT_ID = 'report_export';
    const OTHER_USER_EMAIL = 'other@mail.com';

    // Every connection but NetSuite counts as verified only once it has a lastSync
    const LAST_SYNC = {isConnected: true, isSuccessful: true, isAuthenticationError: false, source: 'DIRECT'} as const;

    // Each integration keeps its exporter in a different place, so the rule has to read all of them.
    const EXPORTER_BUILDERS: Array<[string, (exporter: string) => Policy['connections']]> = [
        [CONST.POLICY.CONNECTIONS.NAME.QBO, (exporter) => createMock<Connections>({quickbooksOnline: {lastSync: LAST_SYNC, config: {export: {exporter}}}})],
        [CONST.POLICY.CONNECTIONS.NAME.NETSUITE, (exporter) => createMock<Connections>({netsuite: {options: {config: {exporter}}}})],
        [CONST.POLICY.CONNECTIONS.NAME.XERO, (exporter) => createMock<Connections>({xero: {lastSync: LAST_SYNC, config: {export: {exporter}}}})],
        [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT, (exporter) => createMock<Connections>({intacct: {lastSync: LAST_SYNC, config: {export: {exporter}}}})],
        [CONST.POLICY.CONNECTIONS.NAME.QBD, (exporter) => createMock<Connections>({quickbooksDesktop: {lastSync: LAST_SYNC, config: {export: {exporter}}}})],
        [CONST.POLICY.CONNECTIONS.NAME.RILLET, (exporter) => createMock<Connections>({rillet: {lastSync: LAST_SYNC, config: {export: {exporter}}}})],
        [CONST.POLICY.CONNECTIONS.NAME.DUALENTRY, (exporter) => createMock<Connections>({dualEntry: {lastSync: LAST_SYNC, config: {export: {exporter}}}})],
        [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE, (exporter) => createMock<Connections>({campfire: {lastSync: LAST_SYNC, config: {export: {exporter}}}})],
        [
            CONST.POLICY.CONNECTIONS.NAME.CERTINIA,
            (exporter) => createMock<Connections>({financialforce: {lastSync: LAST_SYNC, config: {credentials: {enterpriseUrl: 'https://example.my.salesforce.com'}, export: {exporter}}}}),
        ],
    ];

    type ExportPolicyOptions = {
        policyExporter?: string;
        connectionExporter?: string;
        isAutoSyncEnabled?: boolean;
        role?: Policy['role'];
    };

    const createExportPolicy = ({
        policyExporter = '',
        connectionExporter = CURRENT_USER_EMAIL,
        isAutoSyncEnabled = false,
        role = CONST.POLICY.ROLE.ADMIN,
    }: ExportPolicyOptions = {}): Policy =>
        createMock<Policy>({
            ...createMockPolicy(EXPORT_POLICY_ID, {role, exporter: policyExporter}),
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                    lastSync: {isConnected: true, isSuccessful: true, isAuthenticationError: false, source: 'DIRECT'},
                    config: {
                        autoSync: {jobID: 'job123', enabled: isAutoSyncEnabled},
                        export: {exporter: connectionExporter},
                    },
                },
            },
        });

    const createApprovedReport = () =>
        createMockReport(EXPORT_REPORT_ID, {
            policyID: EXPORT_POLICY_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            ownerAccountID: OTHER_USER_ACCOUNT_ID,
        });

    const buildParams = (
        policy: Policy,
        report = createApprovedReport(),
        allReportActions?: Record<string, Record<string, ReportAction>>,
        allReportNameValuePairs?: Record<string, {private_isArchived?: string}>,
    ) => ({
        ...baseParams,
        allReports: toReportsCollection([report]),
        allTransactions: toTransactionsCollection([createMockTransaction(`trans_${report.reportID}`, report.reportID)]),
        allPolicies: toPoliciesCollection([policy]),
        allReportActions,
        allReportNameValuePairs,
    });

    const getExportedReportIDs = (
        policy: Policy,
        report = createApprovedReport(),
        allReportActions?: Record<string, Record<string, ReportAction>>,
        allReportNameValuePairs?: Record<string, {private_isArchived?: string}>,
    ) => createTodosReportsAndTransactions(buildParams(policy, report, allReportActions, allReportNameValuePairs)).reportsToExport.map((exportedReport) => exportedReport.reportID);

    describe('exporter', () => {
        it('includes the report when policy.exporter is the current user', () => {
            // Given a policy that names the current user as its exporter
            const policy = createExportPolicy({policyExporter: CURRENT_USER_EMAIL});

            // When the export to-do is built
            const exportedReportIDs = getExportedReportIDs(policy);

            // Then the approved report is listed, because the exporter is the person expected to export it
            expect(exportedReportIDs).toEqual([EXPORT_REPORT_ID]);
        });

        it('excludes the report when both the policy and connection exporters are someone else', () => {
            // Given a policy where both the policy and the connection name another user as the exporter
            const policy = createExportPolicy({policyExporter: OTHER_USER_EMAIL, connectionExporter: OTHER_USER_EMAIL});

            // When the export to-do is built
            const exportedReportIDs = getExportedReportIDs(policy);

            // Then the report is not listed, because exporting it is someone else's job
            expect(exportedReportIDs).toEqual([]);
        });

        it('includes the report when policy.exporter is empty and the connection exporter is the current user', () => {
            // Given a policy with no policy.exporter, whose connection names the current user as its exporter
            const policy = createExportPolicy({policyExporter: ''});

            // When the export to-do is built
            const exportedReportIDs = getExportedReportIDs(policy);

            // Then the report is listed, because the server matches the to-do on the connection exporter
            expect(exportedReportIDs).toEqual([EXPORT_REPORT_ID]);
        });

        it.each(EXPORTER_BUILDERS)('reads the connection exporter for %s while policy.exporter is empty', (_connectionName, buildConnections) => {
            // Given a policy with no policy.exporter, whose connection stores the current user as exporter in that
            // integration's own location
            const policy = createMock<Policy>({
                ...createMockPolicy(EXPORT_POLICY_ID, {role: CONST.POLICY.ROLE.ADMIN, exporter: ''}),
                connections: buildConnections(CURRENT_USER_EMAIL),
            });

            // When the export to-do is built
            const exportedReportIDs = getExportedReportIDs(policy);

            // Then the report is listed, so no integration is missed because of where it keeps its exporter
            expect(exportedReportIDs).toEqual([EXPORT_REPORT_ID]);
        });

        it('excludes the report for an admin who is not an exporter', () => {
            // Given an admin on a policy whose connection names another user as exporter
            const policy = createExportPolicy({connectionExporter: OTHER_USER_EMAIL, role: CONST.POLICY.ROLE.ADMIN});

            // When the export to-do is built
            const exportedReportIDs = getExportedReportIDs(policy);

            // Then the report is not listed, because being an admin alone does not make the export the user's to-do
            expect(exportedReportIDs).toEqual([]);
        });

        it('includes the report for a non-admin who is the exporter', () => {
            // Given a regular member whom the connection names as exporter
            const policy = createExportPolicy({role: CONST.POLICY.ROLE.USER});

            // When the export to-do is built
            const exportedReportIDs = getExportedReportIDs(policy);

            // Then the report is listed, because the exporter role does not depend on being an admin
            expect(exportedReportIDs).toEqual([EXPORT_REPORT_ID]);
        });
    });

    describe('auto-sync', () => {
        it('excludes the report when auto-sync is on, since auto-sync exports it', () => {
            // Given the current user is the exporter on a connection with auto-sync on
            const policy = createExportPolicy({isAutoSyncEnabled: true});

            // When the export to-do is built
            const exportedReportIDs = getExportedReportIDs(policy);

            // Then the report is not listed, since auto-sync exports it without the user's help
            expect(exportedReportIDs).toEqual([]);
        });

        it('includes the report when auto-sync is on but the export failed', () => {
            // Given an approved report whose automatic export failed, on a connection with auto-sync on
            const report = {...createApprovedReport(), hasExportError: true};

            // When the export to-do is built
            const exportedReportIDs = getExportedReportIDs(createExportPolicy({isAutoSyncEnabled: true}), report);

            // Then the report is listed, because auto-sync gave up and the exporter has to export it by hand
            expect(exportedReportIDs).toEqual([EXPORT_REPORT_ID]);
        });

        it('ignores a failure message that predates the last approval reset', () => {
            // Given an approved report on an auto-sync connection that has an integration failure message, and a
            // later version of it that was unapproved after that failure
            const actionsFor = (actions: Record<string, ReportAction>) => ({[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${EXPORT_REPORT_ID}`]: actions});
            const failureMessage = createMock<ReportAction>({
                reportActionID: 'failureMessage',
                actionName: CONST.REPORT.ACTIONS.TYPE.INTEGRATIONS_MESSAGE,
                created: '2024-06-01 00:00:00.000',
            });
            const unapproved = createMock<ReportAction>({
                reportActionID: 'unapproved',
                actionName: CONST.REPORT.ACTIONS.TYPE.UNAPPROVED,
                created: '2024-06-02 00:00:00.000',
            });

            // When the export to-do is built while the failure is the report's latest word on the export
            // Then the report is listed, because the failure means the exporter has to export it by hand
            expect(getExportedReportIDs(createExportPolicy({isAutoSyncEnabled: true}), createApprovedReport(), actionsFor({failureMessage}))).toEqual([EXPORT_REPORT_ID]);

            // When the export to-do is built after the report was unapproved and approved again
            // Then the report is not listed, because the reset moves it past that failure and auto-sync owns it once more
            expect(getExportedReportIDs(createExportPolicy({isAutoSyncEnabled: true}), createApprovedReport(), actionsFor({failureMessage, unapproved}))).toEqual([]);
        });

        it('includes the report when auto-sync is off', () => {
            // Given the current user is the exporter on a connection with auto-sync off
            const policy = createExportPolicy({isAutoSyncEnabled: false});

            // When the export to-do is built
            const exportedReportIDs = getExportedReportIDs(policy);

            // Then the report is listed, because nothing exports it unless the exporter does
            expect(exportedReportIDs).toEqual([EXPORT_REPORT_ID]);
        });
    });

    describe('report state', () => {
        it('excludes a report that was already exported', () => {
            // Given an approved report that was already exported to the integration
            const report = {...createApprovedReport(), isExportedToIntegration: true};

            // When the export to-do is built
            const exportedReportIDs = getExportedReportIDs(createExportPolicy(), report);

            // Then the report is not listed, so the exporter is not asked to export it twice
            expect(exportedReportIDs).toEqual([]);
        });

        it('excludes a report whose export is already queued', () => {
            // Given an approved report with an export already queued
            const queuedAction = createMock<ReportAction>({
                reportActionID: 'queued_action',
                actionName: CONST.REPORT.ACTIONS.TYPE.QUEUED_FOR_EXPORT,
                created: '2024-06-01 00:00:00.000',
            });

            // When the export to-do is built
            const exportedReportIDs = getExportedReportIDs(createExportPolicy(), createApprovedReport(), {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${EXPORT_REPORT_ID}`]: {queuedAction}});

            // Then the report is not listed, because the export is already on its way
            expect(exportedReportIDs).toEqual([]);
        });

        it('excludes an archived report', () => {
            // Given an approved report that is archived. The server reads the archive flag from the expense report
            // itself, not from its chat
            const archivedNVPs = {[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${EXPORT_REPORT_ID}`]: {private_isArchived: '2024-01-01 00:00:00'}};

            // When the export to-do is built
            const exportedReportIDs = getExportedReportIDs(createExportPolicy(), createApprovedReport(), undefined, archivedNVPs);

            // Then the report is not listed, because an archived report can no longer be acted on
            expect(exportedReportIDs).toEqual([]);
        });

        it('excludes a report waiting on a bank account', () => {
            // Given an approved report that is waiting on a bank account
            const waitingReport = {...createApprovedReport(), isWaitingOnBankAccount: true};

            // When the export to-do is built
            const exportedReportIDs = getExportedReportIDs(createExportPolicy(), waitingReport);

            // Then the report is not listed, because it is not ready to export until the bank account is set up
            expect(exportedReportIDs).toEqual([]);
        });

        it('excludes a report whose only connection is unverified', () => {
            // Given a policy whose only connection is an unverified NetSuite connection that names the current user as
            // exporter
            const policy = createMock<Policy>({
                ...createMockPolicy(EXPORT_POLICY_ID, {role: CONST.POLICY.ROLE.ADMIN, exporter: ''}),
                connections: createMock<Connections>({
                    [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {verified: false, options: {config: {exporter: CURRENT_USER_EMAIL}}},
                }),
            });

            // When the export to-do is built
            const exportedReportIDs = getExportedReportIDs(policy);

            // Then the report is not listed. App requires a verified connection while the backend does not, so this
            // is a known and accepted difference
            expect(exportedReportIDs).toEqual([]);
        });

        it('excludes an approved report on a cash-basis connection until it is paid', () => {
            // Given the current user is the exporter on a cash-basis QBO connection
            const policy = createExportPolicy();
            const cashPolicy = createMock<Policy>({
                ...policy,
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                        ...policy.connections?.quickbooksOnline,
                        config: {...policy.connections?.quickbooksOnline?.config, accountingMethod: COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH},
                    },
                },
            });

            // When the export to-do is built while the report is only approved
            // Then the report is not listed, because cash-basis accounting records the report only once it is paid
            expect(getExportedReportIDs(cashPolicy)).toEqual([]);

            // When the export to-do is built after the report is paid
            // Then the report is listed, since it is now ready to export
            const paidReport = {...createApprovedReport(), statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED};
            expect(getExportedReportIDs(cashPolicy, paidReport)).toEqual([EXPORT_REPORT_ID]);
        });
    });
});

describe('export rule across surfaces', () => {
    const SURFACE_POLICY_ID = 'policy_surface';
    const SURFACE_REPORT_ID = 'report_surface';

    const createSurfacePolicy = (
        isAutoSyncEnabled: boolean,
        {connectionExporter = CURRENT_USER_EMAIL, role = CONST.POLICY.ROLE.ADMIN}: {connectionExporter?: string; role?: Policy['role']} = {},
    ): Policy =>
        createMock<Policy>({
            ...createMockPolicy(SURFACE_POLICY_ID, {role, exporter: ''}),
            connections: {
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                    lastSync: {isConnected: true, isSuccessful: true, isAuthenticationError: false, source: 'DIRECT'},
                    config: {
                        autoSync: {jobID: 'job123', enabled: isAutoSyncEnabled},
                        export: {exporter: connectionExporter},
                    },
                },
            },
        });

    const createSurfaceReport = () =>
        createMockReport(SURFACE_REPORT_ID, {
            policyID: SURFACE_POLICY_ID,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            ownerAccountID: OTHER_USER_ACCOUNT_ID,
        });

    const getSurfaceResults = (policy: Policy) => {
        const report = createSurfaceReport();
        const transaction = createMockTransaction(`trans_${SURFACE_REPORT_ID}`, SURFACE_REPORT_ID);

        const isInTodoBucket = createTodosReportsAndTransactions({
            ...baseParams,
            allReports: toReportsCollection([report]),
            allTransactions: toTransactionsCollection([transaction]),
            allPolicies: toPoliciesCollection([policy]),
        }).reportsToExport.some((exportedReport) => exportedReport.reportID === SURFACE_REPORT_ID);

        const isSidebarItemVisible = getSuggestedSearchesVisibility(CURRENT_USER_EMAIL, {}, toPoliciesCollection([policy]), undefined).visibility[CONST.SEARCH.SEARCH_KEYS.EXPORT];

        const primaryAction = getReportPrimaryAction({
            rules: undefined,
            currentUserLogin: CURRENT_USER_EMAIL,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            report,
            ownerLogin: '',
            chatReport: createMockReport(`chat_${SURFACE_REPORT_ID}`, {type: CONST.REPORT.TYPE.CHAT}),
            reportTransactions: [transaction],
            violations: {},
            bankAccountList: {},
            policy,
            isChatReportArchived: false,
        });

        return {isInTodoBucket, isSidebarItemVisible, isPrimaryExportAction: primaryAction === CONST.REPORT.PRIMARY_ACTIONS.EXPORT_TO_ACCOUNTING};
    };

    it('keeps the report page action for an admin who is not the exporter, but not the to-do', () => {
        // Given an admin on a policy whose connection names another user as exporter, with auto-sync off
        const policy = createSurfacePolicy(false, {connectionExporter: 'someoneelse@mail.com'});

        // When the to-do, the sidebar and the report page each decide whether to offer the export
        const results = getSurfaceResults(policy);

        // Then only the report page offers it, because the to-do and the sidebar belong to the exporter while the
        // report page lets any admin export
        expect(results.isInTodoBucket).toBe(false);
        expect(results.isSidebarItemVisible).toBe(false);
        expect(results.isPrimaryExportAction).toBe(true);
    });

    it('offers the report nowhere for a member who is neither the exporter nor an admin', () => {
        // Given a regular member on a policy whose connection names another user as exporter
        const policy = createSurfacePolicy(false, {connectionExporter: 'someoneelse@mail.com', role: CONST.POLICY.ROLE.USER});

        // When the to-do, the sidebar and the report page each decide whether to offer the export
        const results = getSurfaceResults(policy);

        // Then none of them offer it, because the member has no right to export the report
        expect(results).toEqual({isInTodoBucket: false, isSidebarItemVisible: false, isPrimaryExportAction: false});
    });

    it('shows the report in the to-do, the sidebar and the report page when it needs a manual export', () => {
        // Given the current user is the exporter on a connection with auto-sync off
        const policy = createSurfacePolicy(false);

        // When the to-do, the sidebar and the report page each decide whether to offer the export
        const results = getSurfaceResults(policy);

        // Then all three offer it, so the surfaces agree on a report that only the user can export
        expect(results).toEqual({isInTodoBucket: true, isSidebarItemVisible: true, isPrimaryExportAction: true});
    });

    it('drops the report from the to-do and the report page when auto-sync exports it', () => {
        // Given the current user is the exporter on a connection with auto-sync on
        const policy = createSurfacePolicy(true);

        // When the to-do, the sidebar and the report page each decide whether to offer the export
        const results = getSurfaceResults(policy);

        // Then the to-do and the report page drop it, because auto-sync exports it without the user's help
        expect(results.isInTodoBucket).toBe(false);
        expect(results.isPrimaryExportAction).toBe(false);

        // Then the sidebar item stays, since the user is still an exporter and can open an empty list
        expect(results.isSidebarItemVisible).toBe(true);
    });
});

describe('getTodosReportsAndTransactions and peekTodosReportsAndTransactions', () => {
    const buildParams = () => ({
        ...baseParams,
        allReports: toReportsCollection([createMockReport('submit_1')]),
        allTransactions: toTransactionsCollection([createMockTransaction('trans_submit_1', 'submit_1')]),
        allPolicies: toPoliciesCollection([createMockPolicy(POLICY_ID)]),
    });

    it('should return the same result object when every param is the same reference', () => {
        // Given the to-do counts already classified this data
        const params = buildParams();
        const firstResult = getTodosReportsAndTransactions(params);

        // When the same data is classified again, as the live to-do search does in the same update
        const secondResult = getTodosReportsAndTransactions({...params});

        // Then the first pass is reused instead of classifying every report again
        expect(secondResult).toBe(firstResult);
        expect(secondResult.reportsToSubmit.map((report) => report.reportID)).toEqual(['submit_1']);
    });

    it('should classify again when a param changes reference', () => {
        // Given a classification for one set of reports
        const params = buildParams();
        const firstResult = getTodosReportsAndTransactions(params);

        // When an Onyx update hands over a new reports collection
        const updatedParams = {...params, allReports: toReportsCollection([createMockReport('submit_1'), createMockReport('submit_2')])};
        const secondResult = getTodosReportsAndTransactions(updatedParams);

        // Then the stale result is not reused and the new report shows up
        expect(secondResult).not.toBe(firstResult);
        expect(secondResult.reportsToSubmit.map((report) => report.reportID)).toEqual(['submit_1', 'submit_2']);
    });

    it('should peek the last result only for the params it was computed with', () => {
        // Given a classification for one set of params
        const params = buildParams();
        const result = getTodosReportsAndTransactions(params);

        // When the live to-do search peeks with the same and with different data
        const peekedWithSameParams = peekTodosReportsAndTransactions({...params});
        const peekedWithOtherParams = peekTodosReportsAndTransactions(buildParams());

        // Then it gets the shared result for the same data and nothing for other data, so it falls back to its own pass
        expect(peekedWithSameParams).toBe(result);
        expect(peekedWithOtherParams).toBeUndefined();
    });

    it('should keep only the most recent result', () => {
        // Given two classifications in a row for different data
        const firstParams = buildParams();
        getTodosReportsAndTransactions(firstParams);
        const secondParams = buildParams();
        const secondResult = getTodosReportsAndTransactions(secondParams);

        // When peeking with each set of params
        const peekedFirst = peekTodosReportsAndTransactions(firstParams);
        const peekedSecond = peekTodosReportsAndTransactions(secondParams);

        // Then only the latest result is kept, so the cache never holds more than one pass
        expect(peekedFirst).toBeUndefined();
        expect(peekedSecond).toBe(secondResult);
    });
});
