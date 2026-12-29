import type {TransactionListItemType} from '@components/Search/SearchList/ListItem/types';

import {
    EMPTY_VIOLATIONS,
    canUseSingleExpenseTableView,
    getReportIDForTransaction,
    getReportRowCards,
    getReportRowPolicy,
    getReportRowPolicyCategories,
    getReportRowReport,
    getTransactionRejectError,
    getSelectedReportTransactionCountUpTo,
    getTotalAmountForIOUReportPreviewButton,
    getVisibleReportRowViolations,
    isBillableEnabledOnPolicy,
    isEveryReportTransactionSelected,
    isSelectableReportTransaction,
    shouldWaitForTransactions,
    shouldDisplayReportTableView,
} from '@libs/MoneyRequestReportUtils';

import CONST from '@src/CONST';
import type {Card, CardList, Policy, PolicyCategories, Report, ReportAction, ReportLoadingState, Transaction, TransactionViolations} from '@src/types/onyx';

import createMock from '../utils/createMock';

const policyBaseMock: Policy = {
    id: '123456789A',
    name: 'Policy',
    role: 'admin',
    outputCurrency: 'USD',
    type: 'team',
    owner: 'admin@test.com',
};

const reportBaseMock: Report = {
    chatReportID: '1706144653204915',
    created: '2024-12-21 13:05:20',
    submitted: '2024-12-21 13:05:20',
    approved: undefined,
    currency: 'USD',
    isWaitingOnBankAccount: false,
    managerID: 100,
    nonReimbursableTotal: 0,
    ownerAccountID: 100,
    policyID: policyBaseMock.id,
    reportID: '123',
    reportName: 'Expense Report #123',
    stateNum: 1,
    statusNum: 1,
    total: -5000,
    type: 'expense',
    unheldTotal: -5000,
    transactionCount: 5,
};

const reportActionBaseMock: ReportAction = {
    accountID: 100,
    actorAccountID: 100,
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    created: '2024-12-21 13:05:21',
    message: [{type: 'COMMENT', html: 'IOU', text: 'IOU'}],
    reportActionID: '11111111',
    originalMessage: {
        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
        IOUTransactionID: '555',
    },
    reportID: reportBaseMock.reportID,
};

const transactionItemBaseMock: TransactionListItemType = {
    action: 'submit',
    allActions: ['submit'],
    canPay: false,
    canApprove: false,
    canSubmit: true,
    canChangeApprover: false,
    amount: -5000,
    report: reportBaseMock,
    policy: policyBaseMock,
    reportAction: reportActionBaseMock,
    holdReportAction: undefined,
    cardID: undefined,
    cardName: undefined,
    category: '',
    comment: {comment: ''},
    created: '2024-12-21',
    submitted: '2024-12-21',
    approved: undefined,
    posted: undefined,
    exported: undefined,
    currency: 'USD',
    date: '2024-12-21',
    formattedFrom: 'Admin',
    formattedMerchant: 'Expense',
    formattedTo: '',
    formattedTotal: 5000,
    from: {
        accountID: 18439984,
        avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_3.png',
        displayName: 'Admin',
        login: 'admin@test.com',
    },
    hasEReceipt: false,
    keyForList: '1',
    merchant: 'Expense',
    modifiedAmount: 0,
    modifiedCreated: '',
    modifiedCurrency: '',
    modifiedMerchant: 'Expense',
    parentTransactionID: '',
    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
    reportID: reportBaseMock.reportID,
    shouldShowMerchant: true,
    shouldShowYear: true,
    shouldShowYearSubmitted: true,
    shouldShowYearApproved: false,
    shouldShowYearPosted: false,
    shouldShowYearExported: false,
    isAmountColumnWide: false,
    isTaxAmountColumnWide: false,
    tag: '',
    to: {
        accountID: 0,
        avatar: '',
        displayName: undefined,
        login: undefined,
    },
    reportManagerLogin: undefined,
    reportOwnerLogin: undefined,
    transactionID: '1',
    receipt: undefined,
    taxAmount: undefined,
    mccGroup: undefined,
    modifiedMCCGroup: undefined,
    errors: undefined,
    filename: undefined,
    violations: [],
};

/** Errors the backend records are keyed by when they happened. */
const REJECTED_AT = '1700000000000';

describe('MoneyRequestReportUtils', () => {
    describe('single-expense table view', () => {
        it('switches only an eligible single-expense report while preserving the default', () => {
            // Given an expense attached to its expense report
            const report = {...reportBaseMock, type: CONST.REPORT.TYPE.EXPENSE};
            const transactions = [createMock<Transaction>({reportID: report.reportID})];

            // When the effective table preference is applied or removed
            const tableView = shouldDisplayReportTableView(report, transactions, true);
            const expenseView = shouldDisplayReportTableView(report, transactions, false);

            // Then only the effective table preference changes the single-expense layout
            expect(canUseSingleExpenseTableView(report, transactions, [])).toBe(true);
            expect(tableView).toBe(true);
            expect(expenseView).toBe(false);
            expect(shouldDisplayReportTableView(report, transactions)).toBe(false);
        });

        it('does not apply the table preference to invoices or Pay someone reports', () => {
            // Given a saved table preference and excluded report types
            const transactions = [createMock<Transaction>({reportID: reportBaseMock.reportID})];
            const invoice = {...reportBaseMock, type: CONST.REPORT.TYPE.INVOICE};
            const sentMoneyReport = {...reportBaseMock, type: CONST.REPORT.TYPE.IOU};
            const sentMoneyAction: ReportAction = {
                ...reportActionBaseMock,
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, IOUDetails: {amount: 100, currency: CONST.CURRENCY.USD, comment: ''}},
            };

            // When layout and menu eligibility are calculated
            // Then neither exclusion can inherit the table preference, unlike ordinary money requests
            expect(canUseSingleExpenseTableView(invoice, transactions, [])).toBe(false);
            expect(shouldDisplayReportTableView(invoice, transactions, true)).toBe(false);
            expect(canUseSingleExpenseTableView(sentMoneyReport, transactions, [sentMoneyAction])).toBe(false);
            expect(shouldDisplayReportTableView(sentMoneyReport, transactions, true, [sentMoneyAction])).toBe(false);
            expect(canUseSingleExpenseTableView(sentMoneyReport, transactions, [reportActionBaseMock])).toBe(true);
        });

        it('applies the table preference to a Pay someone report moved to a workspace', () => {
            // Given a Pay someone report moved to a workspace, which is now an expense report but keeps its pay action
            const transactions = [createMock<Transaction>({reportID: reportBaseMock.reportID})];
            const movedReport = {...reportBaseMock, type: CONST.REPORT.TYPE.EXPENSE};
            const sentMoneyAction: ReportAction = {
                ...reportActionBaseMock,
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, IOUDetails: {amount: 100, currency: CONST.CURRENCY.USD, comment: ''}},
            };

            // When layout and menu eligibility are calculated
            // Then it can switch views like any other expense report, so the saved table preference isn't dropped
            expect(canUseSingleExpenseTableView(movedReport, transactions, [sentMoneyAction])).toBe(true);
            expect(shouldDisplayReportTableView(movedReport, transactions, true, [sentMoneyAction])).toBe(true);
        });

        it('preserves table view for multiple expenses without offering the toggle', () => {
            // Given two expenses on a report
            const transactions = [createMock<Transaction>({reportID: reportBaseMock.reportID}), createMock<Transaction>({reportID: reportBaseMock.reportID})];

            // When the single-expense preference is on or off
            // Then the table layout is unchanged and the single-expense menu remains ineligible
            expect(shouldDisplayReportTableView(reportBaseMock, transactions, false)).toBe(true);
            expect(shouldDisplayReportTableView(reportBaseMock, transactions, true)).toBe(true);
            expect(canUseSingleExpenseTableView(reportBaseMock, transactions, [])).toBe(false);
        });
    });
    describe('getReportIDForTransaction', () => {
        it('returns transaction thread ID if its not from one transaction report', () => {
            const transactionItem: TransactionListItemType = {...transactionItemBaseMock};
            const resultID = getReportIDForTransaction(transactionItem, '456');

            expect(resultID).toBe('456');
        });

        it('returns transaction thread ID if its from self DM', () => {
            const transactionItem: TransactionListItemType = {...transactionItemBaseMock, reportID: CONST.REPORT.UNREPORTED_REPORT_ID};
            const resultID = getReportIDForTransaction(transactionItem, '456');

            expect(resultID).toBe('456');
        });

        it('returns expense reportID if its from one transaction report', () => {
            const transactionItem: TransactionListItemType = {...transactionItemBaseMock, report: {...reportBaseMock, transactionCount: 1}};
            const resultID = getReportIDForTransaction(transactionItem);

            expect(resultID).toBe('123');
        });

        it('returns reportID if transaction thread ID is 0 - unreported', () => {
            const transactionItem: TransactionListItemType = {...transactionItemBaseMock};
            const resultID = getReportIDForTransaction(transactionItem);

            expect(resultID).toBe('123');
        });
    });

    describe('isBillableEnabledOnPolicy', () => {
        test('returns false when policy is missing', () => {
            expect(isBillableEnabledOnPolicy(undefined)).toBe(false);
        });

        test('returns true when policy is paid group and defaultBillable is enabled', () => {
            const policy = createMock<Policy>({type: CONST.POLICY.TYPE.TEAM, disabledFields: {defaultBillable: false}});
            expect(isBillableEnabledOnPolicy(policy)).toBe(true);
        });

        test('returns true when policy is paid group and defaultBillable is missing', () => {
            const policy = createMock<Policy>({type: CONST.POLICY.TYPE.CORPORATE, disabledFields: {}});
            expect(isBillableEnabledOnPolicy(policy)).toBe(true);
        });

        test('returns false when policy is paid group and defaultBillable is disabled', () => {
            const policy = createMock<Policy>({type: CONST.POLICY.TYPE.TEAM, disabledFields: {defaultBillable: true}});
            expect(isBillableEnabledOnPolicy(policy)).toBe(false);
        });

        test('returns false when policy is non-paid group', () => {
            const policy = createMock<Policy>({type: CONST.POLICY.TYPE.PERSONAL, disabledFields: {defaultBillable: false}});
            expect(isBillableEnabledOnPolicy(policy)).toBe(false);
        });
    });

    describe('isSelectableReportTransaction', () => {
        test('accepts an ordinary expense, which is what a click, Select All and a range all reach', () => {
            // Given an expense with nothing against it
            const transaction = createMock<Transaction>({transactionID: '1'});

            // When the list asks whether anything may select it
            // Then it counts as selectable
            expect(isSelectableReportTransaction(transaction)).toBe(true);
        });

        test('refuses an expense being deleted, since its checkbox is disabled', () => {
            // Given an expense the user has deleted, still on screen until the server drops it
            const transaction = createMock<Transaction>({transactionID: '1', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});

            // When the list asks whether anything may select it
            // Then nothing may select it
            expect(isSelectableReportTransaction(transaction)).toBe(false);
        });

        test('refuses an expense the backend rejected, whose checkbox is disabled for the same reason', () => {
            // Given an expense carrying a reject the backend recorded against it
            const transaction = createMock<Transaction>({transactionID: '1', errorFields: {reject: {[REJECTED_AT]: 'iou.rejectReport.couldNotRejectExpense'}}});

            // When the list asks whether anything may select it
            // Then nothing may select it, so Select All and a range agree with the checkbox
            expect(isSelectableReportTransaction(transaction)).toBe(false);
        });

        test('refuses an expense with a rejectCorporateCard error, whose checkbox is disabled', () => {
            // Given a corporate card expense the backend refused to reject individually
            const transaction = createMock<Transaction>({
                transactionID: '1',
                errorFields: {rejectCorporateCard: {[REJECTED_AT]: 'iou.rejectReport.couldNotRejectStatementReportedCorporateCardExpense'}},
            });

            // When the list asks whether anything may select it
            // Then nothing may select it
            expect(isSelectableReportTransaction(transaction)).toBe(false);
        });

        test('refuses an expense with a rejectOther error, whose checkbox is disabled', () => {
            // Given an expense the backend rejected with an unexpected error
            const transaction = createMock<Transaction>({
                transactionID: '1',
                errorFields: {rejectOther: {[REJECTED_AT]: 'iou.rejectReport.couldNotRejectExpenseContactConcierge'}},
            });

            // When the list asks whether anything may select it
            // Then nothing may select it
            expect(isSelectableReportTransaction(transaction)).toBe(false);
        });
    });

    describe('isEveryReportTransactionSelected', () => {
        const ordinary = createMock<Transaction>({transactionID: '1'});
        const other = createMock<Transaction>({transactionID: '2'});
        const rejected = createMock<Transaction>({transactionID: '3', errorFields: {reject: {[REJECTED_AT]: 'iou.rejectReport.couldNotRejectExpense'}}});
        const rejectedCorporateCard = createMock<Transaction>({
            transactionID: '4',
            errorFields: {rejectCorporateCard: {[REJECTED_AT]: 'iou.rejectReport.couldNotRejectStatementReportedCorporateCardExpense'}},
        });
        const rejectedOther = createMock<Transaction>({transactionID: '5', errorFields: {rejectOther: {[REJECTED_AT]: 'iou.rejectReport.couldNotRejectExpenseContactConcierge'}}});

        test('counts a report covered once every row Select All can write is selected', () => {
            // Given a report whose third expense the backend refused to reject, so no checkbox can put it in the selection
            // When the other two are selected, which is everything Select All writes
            // Then the report reads covered, or the report-level actions would be unreachable on it for good
            expect(isEveryReportTransactionSelected([ordinary, other, rejected], ['1', '2'])).toBe(true);
        });

        test('does not count a report while a row the user can still check is out', () => {
            // Given the same report
            // When only one of its two selectable rows is selected
            // Then it does not read covered, since a checkbox is left the user has not pressed
            expect(isEveryReportTransactionSelected([ordinary, other, rejected], ['1'])).toBe(false);
        });

        test('does not count an empty selection, whichever rows the report holds', () => {
            // Given a report of two ordinary expenses
            // When nothing is selected
            // Then the report is not covered, so pressing nothing cannot offer an action over everything
            expect(isEveryReportTransactionSelected([ordinary, other], [])).toBe(false);
        });

        test('does not count a report holding no row anything can select', () => {
            // Given a report whose only expense carries a refused reject
            // When a selection is left holding its ID
            // Then it does not read covered: `every` over an empty list is vacuously true, which would offer the actions on nothing
            expect(isEveryReportTransactionSelected([rejected], ['3'])).toBe(false);
        });

        test('treats a rejectCorporateCard error the same as reject — the row cannot be selected', () => {
            // Given a report whose only corporate card expense carries a refused reject
            // When a selection is left holding its ID
            // Then it does not read covered
            expect(isEveryReportTransactionSelected([rejectedCorporateCard], ['4'])).toBe(false);
        });

        test('treats a rejectOther error the same as reject — the row cannot be selected', () => {
            // Given a report whose only expense carries an unexpected rejection error
            // When a selection is left holding its ID
            // Then it does not read covered
            expect(isEveryReportTransactionSelected([rejectedOther], ['5'])).toBe(false);
        });

        test('skips a row nothing can select wherever it sits on the report', () => {
            // Given a report whose refused reject comes before its ordinary expense
            // When the ordinary expense is selected
            // Then the report reads covered, since the unselectable row is passed over rather than ending the check
            expect(isEveryReportTransactionSelected([rejected, ordinary], ['1'])).toBe(true);
        });
    });

    describe('getTransactionRejectError', () => {
        test('returns undefined when the transaction has no reject error', () => {
            // Given an ordinary expense with no error fields
            const transaction = createMock<Transaction>({transactionID: '1'});

            // When the error is read
            // Then nothing is returned
            expect(getTransactionRejectError(transaction)).toBeUndefined();
        });

        test('returns the rejectCorporateCard error when only that field is set', () => {
            // Given a corporate card expense the server refused to reject individually
            const transaction = createMock<Transaction>({transactionID: '1', errorFields: {rejectCorporateCard: {[REJECTED_AT]: 'some message'}}});

            // When the error is read
            // Then the corporate card translation path is returned
            expect(getTransactionRejectError(transaction)?.translationKey).toBe('iou.rejectReport.couldNotRejectStatementReportedCorporateCardExpense');
        });

        test('returns the reject error when only that field is set', () => {
            // Given an expense the server recorded as already moved
            const transaction = createMock<Transaction>({transactionID: '1', errorFields: {reject: {[REJECTED_AT]: 'some message'}}});

            // When the error is read
            // Then the generic translation path is returned
            expect(getTransactionRejectError(transaction)?.translationKey).toBe('iou.rejectReport.couldNotRejectExpense');
        });

        test('returns the rejectOther error when only that field is set', () => {
            // Given an expense the server rejected with an unexpected 4xx
            const transaction = createMock<Transaction>({transactionID: '1', errorFields: {rejectOther: {[REJECTED_AT]: 'some message'}}});

            // When the error is read
            // Then the contact Concierge translation path is returned
            expect(getTransactionRejectError(transaction)?.translationKey).toBe('iou.rejectReport.couldNotRejectExpenseContactConcierge');
        });

        test('rejectCorporateCard takes priority over rejectOther when both are set', () => {
            // Given a corporate card expense where the server set rejectCorporateCard but failureData also set rejectOther
            const transaction = createMock<Transaction>({
                transactionID: '1',
                errorFields: {
                    rejectCorporateCard: {[REJECTED_AT]: 'corporate card message'},
                    rejectOther: {[REJECTED_AT]: 'catch-all message'},
                },
            });

            // When the error is read
            // Then the corporate card error wins, not the generic fallback
            expect(getTransactionRejectError(transaction)?.translationKey).toBe('iou.rejectReport.couldNotRejectStatementReportedCorporateCardExpense');
        });

        test('reject takes priority over rejectOther when both are set', () => {
            // Given an expense where reject and rejectOther are both set
            const transaction = createMock<Transaction>({
                transactionID: '1',
                errorFields: {
                    reject: {[REJECTED_AT]: 'already moved message'},
                    rejectOther: {[REJECTED_AT]: 'catch-all message'},
                },
            });

            // When the error is read
            // Then reject wins because rejectOther is the catch-all fallback
            expect(getTransactionRejectError(transaction)?.translationKey).toBe('iou.rejectReport.couldNotRejectExpense');
        });

        test('rejectCorporateCard takes priority over reject when both are set', () => {
            // Given a corporate card expense where both a server-specific field and the already-moved field are set
            const transaction = createMock<Transaction>({
                transactionID: '1',
                errorFields: {
                    rejectCorporateCard: {[REJECTED_AT]: 'corporate card message'},
                    reject: {[REJECTED_AT]: 'already moved message'},
                },
            });

            // When the error is read
            // Then the corporate card error wins over the already-moved field
            expect(getTransactionRejectError(transaction)?.translationKey).toBe('iou.rejectReport.couldNotRejectStatementReportedCorporateCardExpense');
        });

        test('rejectCorporateCard takes priority over all three fields when all are set', () => {
            // Given an expense with all three reject error fields set simultaneously
            const transaction = createMock<Transaction>({
                transactionID: '1',
                errorFields: {
                    rejectCorporateCard: {[REJECTED_AT]: 'corporate card message'},
                    reject: {[REJECTED_AT]: 'generic message'},
                    rejectOther: {[REJECTED_AT]: 'catch-all message'},
                },
            });

            // When the error is read
            // Then the most specific field wins
            expect(getTransactionRejectError(transaction)?.translationKey).toBe('iou.rejectReport.couldNotRejectStatementReportedCorporateCardExpense');
        });
    });

    describe('getSelectedReportTransactionCountUpTo', () => {
        const first = createMock<Transaction>({transactionID: '1'});
        const second = createMock<Transaction>({transactionID: '2'});
        const third = createMock<Transaction>({transactionID: '3'});

        test('counts the report expenses that are selected', () => {
            // Given a report of three expenses
            // When two of them are selected
            // Then the count is two, which is what blocks Submit on a Submit workspace
            expect(getSelectedReportTransactionCountUpTo([first, second, third], ['3', '1'], 2)).toBe(2);
        });

        test('stops counting at the limit', () => {
            // Given a report of three expenses, all selected
            // When the caller only needs to know whether two are selected
            // Then the count stops at two, since the callers only compare it against the limit
            expect(getSelectedReportTransactionCountUpTo([first, second, third], ['1', '2', '3'], 2)).toBe(2);
        });

        test('leaves out selected IDs that are not on the report', () => {
            // Given a report of two expenses
            // When the selection also holds an expense from somewhere else
            // Then only the report's own expense counts, so Submit isn't blocked by an expense the report doesn't hold
            expect(getSelectedReportTransactionCountUpTo([first, second], ['1', 'elsewhere'], 2)).toBe(1);
        });

        test('counts nothing when nothing is selected', () => {
            // Given a report of two expenses
            // When nothing is selected
            // Then the count is zero, so an empty selection never blocks Submit
            expect(getSelectedReportTransactionCountUpTo([first, second], [], 2)).toBe(0);
        });
    });

    describe('shouldWaitForTransactions', () => {
        const zeroTotalReport = {...reportBaseMock, total: 0};

        test('ignores a stored loading flag when no report load is pending', () => {
            const reportLoadingState: ReportLoadingState = {isLoadingInitialReportActions: true, hasOnceLoadedReportActions: false};

            expect(shouldWaitForTransactions(zeroTotalReport, [], reportLoadingState, false, false)).toBe(false);
        });

        test('waits for transactions when a report load is pending despite a false stored loading flag', () => {
            const reportLoadingState: ReportLoadingState = {isLoadingInitialReportActions: false, hasOnceLoadedReportActions: false};

            expect(shouldWaitForTransactions(zeroTotalReport, [], reportLoadingState, true, false)).toBe(true);
        });

        test('does not wait after report actions have loaded successfully', () => {
            const reportLoadingState: ReportLoadingState = {isLoadingInitialReportActions: false, hasOnceLoadedReportActions: true};

            expect(shouldWaitForTransactions(zeroTotalReport, [], reportLoadingState, true, false)).toBe(false);
        });

        test('still waits for a nonzero report total when no transactions are available', () => {
            const reportLoadingState: ReportLoadingState = {isLoadingInitialReportActions: false, hasOnceLoadedReportActions: false};

            expect(shouldWaitForTransactions(reportBaseMock, [], reportLoadingState, false, false)).toBe(true);
        });
    });

    describe('getVisibleReportRowViolations', () => {
        const CURRENT_USER_ACCOUNT_ID = 1;
        const CURRENT_USER_EMAIL = 'test@test.com';
        const ownReport: Report = {reportID: 'report1', type: CONST.REPORT.TYPE.IOU, currency: CONST.CURRENCY.USD, ownerAccountID: CURRENT_USER_ACCOUNT_ID};
        const missingCategoryViolations: TransactionViolations = [{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true}];

        it('should return the violations the current user can see', () => {
            // Given a transaction on the current user's report with a missing category violation
            const transaction = createMock<Transaction>({transactionID: '1', reportID: ownReport.reportID});

            // When the row asks for its visible violations
            const violations = getVisibleReportRowViolations(transaction, missingCategoryViolations, CURRENT_USER_EMAIL, CURRENT_USER_ACCOUNT_ID, ownReport, CURRENT_USER_EMAIL, undefined);

            // Then the row shows that violation
            expect(violations).toEqual(missingCategoryViolations);
        });

        it('should return the shared empty reference when the transaction has no violations', () => {
            // Given a transaction whose violations key holds an empty list
            const transaction = createMock<Transaction>({transactionID: '1', reportID: ownReport.reportID});

            // When the row asks for its visible violations
            const violations = getVisibleReportRowViolations(transaction, [], CURRENT_USER_EMAIL, CURRENT_USER_ACCOUNT_ID, ownReport, CURRENT_USER_EMAIL, undefined);

            // Then it gets the shared empty array, so its props stay referentially stable across renders
            expect(violations).toBe(EMPTY_VIOLATIONS);
        });

        it('should return the shared empty reference when no violations are loaded', () => {
            // Given a transaction whose violations key is not in Onyx
            const transaction = createMock<Transaction>({transactionID: '1', reportID: ownReport.reportID});

            // When the row asks for its visible violations
            const violations = getVisibleReportRowViolations(transaction, undefined, CURRENT_USER_EMAIL, CURRENT_USER_ACCOUNT_ID, ownReport, CURRENT_USER_EMAIL, undefined);

            // Then it still gets the shared empty array
            expect(violations).toBe(EMPTY_VIOLATIONS);
        });
    });

    describe('getReportRowPolicy', () => {
        const memberEmail = 'a@test.com';

        it('should drop the fields rows never read and keep the rest', () => {
            // Given a policy with members, offline feedback and the fields a row shows
            const policy = createMock<Policy>({
                id: 'P1',
                name: 'Workspace',
                outputCurrency: CONST.CURRENCY.USD,
                employeeList: {[memberEmail]: {email: memberEmail}},
                lastModified: '2026-01-01',
                pendingFields: {name: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                errors: {error: 'error'},
                errorFields: {name: {error: 'error'}},
                isLoading: true,
            });

            // When the row builds its policy
            const rowPolicy = getReportRowPolicy(policy);

            // Then a member or offline feedback write can't change what the row receives, while the fields it shows stay
            expect(rowPolicy).toEqual({id: 'P1', name: 'Workspace', outputCurrency: CONST.CURRENCY.USD});
        });

        it('should return undefined when the policy is not loaded', () => {
            // Given a report whose policy is not in Onyx
            // When the row builds its policy
            // Then it gets undefined, like the full policy read would
            expect(getReportRowPolicy(undefined)).toBeUndefined();
        });
    });

    describe('getReportRowPolicyCategories', () => {
        const glCode = 'GL Code';
        const policyCategories = createMock<PolicyCategories>({
            Food: {name: 'Food', enabled: true, [glCode]: '100'},
            Travel: {name: 'Travel', enabled: true, [glCode]: '200'},
        });

        it('should keep only the category of the transaction', () => {
            // Given policy categories with several entries
            // When a row with the Food category builds its categories
            const rowCategories = getReportRowPolicyCategories(policyCategories, 'Food');

            // Then it keeps only Food, so a write to another category leaves the row's value unchanged
            expect(rowCategories).toEqual({Food: {name: 'Food', enabled: true, [glCode]: '100'}});
        });

        it('should keep one category with a GL code when the transaction category has none', () => {
            // Given a policy where only Travel has a GL code
            const categoriesWithOneGLCode = createMock<PolicyCategories>({
                Food: {name: 'Food', enabled: true},
                Travel: {name: 'Travel', enabled: true, [glCode]: '200'},
            });

            // When rows without a category, with a missing category, and with Food build their categories
            // Then each keeps Travel too, so CategoryGLCodeCell still sees that the workspace has GL codes and stays editable
            expect(getReportRowPolicyCategories(categoriesWithOneGLCode, undefined)).toEqual({Travel: {name: 'Travel', enabled: true, [glCode]: '200'}});
            expect(getReportRowPolicyCategories(categoriesWithOneGLCode, 'Missing')).toEqual({Travel: {name: 'Travel', enabled: true, [glCode]: '200'}});
            expect(getReportRowPolicyCategories(categoriesWithOneGLCode, 'Food')).toEqual({
                Food: {name: 'Food', enabled: true},
                Travel: {name: 'Travel', enabled: true, [glCode]: '200'},
            });
        });

        it('should return undefined when the transaction has no category and no category has a GL code', () => {
            // Given a policy without GL codes
            const categoriesWithoutGLCode = createMock<PolicyCategories>({
                Food: {name: 'Food', enabled: true},
            });

            // When a row without a category builds its categories
            // Then it gets undefined
            expect(getReportRowPolicyCategories(categoriesWithoutGLCode, undefined)).toBeUndefined();
        });
    });

    describe('getReportRowReport', () => {
        it('should drop the unheld totals and last-activity fields and keep the rest', () => {
            // Given a report with totals, last-activity fields and the fields a row reads
            const fullReport = createMock<Report>({
                reportID: '1',
                policyID: 'P1',
                currency: CONST.CURRENCY.USD,
                total: 1000,
                nonReimbursableTotal: 100,
                unheldTotal: 900,
                unheldNonReimbursableTotal: 50,
                lastReadTime: '2026-01-01',
                lastVisibleActionCreated: '2026-01-01',
                lastMessageText: 'Hi',
                lastActorAccountID: 2,
            });

            // When the row builds its report
            const rowReport = getReportRowReport(fullReport);

            // Then a new unheld total or a new message can't change what the row receives, while the totals the action cell and approval chain read stay
            expect(rowReport).toEqual({reportID: '1', policyID: 'P1', currency: CONST.CURRENCY.USD, total: 1000, nonReimbursableTotal: 100});
        });

        it('should return undefined when the report is not loaded', () => {
            // Given a report that is not in Onyx
            // When the row builds its report
            // Then it gets undefined, like the full report read would
            expect(getReportRowReport(undefined)).toBeUndefined();
        });
    });

    describe('getReportRowCards', () => {
        const cardID = 1;
        const otherCardID = 2;
        const card = createMock<Card>({cardID, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA});
        const cards = createMock<CardList>({[cardID]: card, [otherCardID]: createMock<Card>({cardID: otherCardID, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.STRIPE})});

        it('should keep only the card of the transaction', () => {
            // Given a card list with several cards
            // When a row paid with card 1 builds its cards
            const rowCards = getReportRowCards(cards, cardID);

            // Then it keeps only card 1, so a write to another card leaves the row's value unchanged
            expect(rowCards).toEqual({[cardID]: card});
        });

        it('should return the same empty object when the transaction has no card or the card is missing', () => {
            // Given a cash row and a row whose card is not in the list
            // When they build their cards
            // Then both get one shared empty object, so their value never changes with the card list
            expect(getReportRowCards(cards, undefined)).toBe(getReportRowCards(cards, 99));
            expect(getReportRowCards(cards, undefined)).toEqual({});
        });
    });

    describe('getTotalAmountForIOUReportPreviewButton', () => {
        const formatAmount = (amount = 0, currency: string = CONST.CURRENCY.USD) => `${currency} ${(amount / 100).toFixed(2)}`;

        it('returns the reimbursable total for a bill even when all of its expenses are held', () => {
            // Given a bill whose single expense is held and whose reimbursable total differs from total
            const bill = createMock<Report>({
                ...reportBaseMock,
                type: CONST.REPORT.TYPE.BILL,
                currency: CONST.CURRENCY.USD,
                total: -12500,
                reimbursableTotal: -10000,
            });
            const heldTransaction = createMock<Transaction>({
                transactionID: 'held1',
                reportID: bill.reportID,
                comment: {hold: 'holdAction1'},
            });

            // When the Pay button formats the bill amount
            const result = getTotalAmountForIOUReportPreviewButton(bill, policyBaseMock, CONST.REPORT.REPORT_PREVIEW_ACTIONS.PAY, [heldTransaction], formatAmount);

            // Then it formats the bill's reimbursable total instead of returning an empty string for held expenses
            expect(result).toBe('USD 100.00');
        });
    });
});
