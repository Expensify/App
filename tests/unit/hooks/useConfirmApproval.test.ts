import {act, renderHook} from '@testing-library/react-native';

import {ModalActions} from '@components/Modal/Global/ModalContext';
import useConfirmApproval from '@components/MoneyReportHeaderPrimaryAction/useConfirmApproval';

import useTransactionsAndViolationsForReport from '@hooks/useTransactionsAndViolationsForReport';

import {toIndexMap} from '@libs/RuleUtils';
import showConfirmModalAfterMoreMenuDismiss from '@libs/showConfirmModalAfterMoreMenuDismiss';

import {approveMoneyRequest} from '@userActions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Rule, Transaction, TransactionViolations} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createRandomTransaction from '../../utils/collections/transaction';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@userActions/IOU/ReportWorkflow', () => ({
    __esModule: true,
    approveMoneyRequest: jest.fn(),
}));
let mockIsDelegateAccessRestricted = false;
const mockShowDelegateNoAccessModal = jest.fn();
jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    __esModule: true,
    useDelegateNoAccessState: () => ({isDelegateAccessRestricted: mockIsDelegateAccessRestricted}),
    useDelegateNoAccessActions: () => ({showDelegateNoAccessModal: mockShowDelegateNoAccessModal}),
}));
let mockIsAccountLocked = false;
const mockShowLockedAccountModal = jest.fn();
jest.mock('@components/LockedAccountModalProvider', () => ({
    __esModule: true,
    useLockedAccountState: () => ({isAccountLocked: mockIsAccountLocked}),
    useLockedAccountActions: () => ({showLockedAccountModal: mockShowLockedAccountModal}),
}));
jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListActions: () => ({getCurrencyDecimals: () => 2}),
}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: () => ({accountID: 1, email: 'approver@test.com'}),
}));
jest.mock('@hooks/usePermissions', () => ({
    __esModule: true,
    default: () => ({isBetaEnabled: () => false}),
}));
jest.mock('@hooks/useDelegateAccountID', () => ({
    __esModule: true,
    default: () => undefined,
}));
jest.mock('@hooks/useTransactionsAndViolationsForReport', () => ({
    __esModule: true,
    default: jest.fn(() => ({transactions: {}, violations: {}, isLoaded: true})),
}));

const REPORT_ID = '1001';

const snapshotReport = {
    reportID: REPORT_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    policyID: 'policy1',
} as Report;

const unheldTransaction: Transaction = {...createRandomTransaction(1), transactionID: 'A', reportID: REPORT_ID, amount: -100, comment: {}};
const heldTransaction: Transaction = {...createRandomTransaction(2), transactionID: 'B', reportID: REPORT_ID, amount: -200, comment: {hold: 'holdReportActionID'}};

const RULE_KEY = `${ONYXKEYS.COLLECTION.RULE}1` as const;
const RULE: Rule = {
    scope: CONST.RULES.SCOPE.POLICY,
    scopeID: 'policy1',
    triggers: toIndexMap([CONST.RULES.TRIGGERS.REPORT_SUBMIT]),
    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, right: 1000},
    actions: toIndexMap([{name: CONST.RULES.ACTIONS.FORWARD_TO, approver: 'second.approver@test.com'}]),
};
const USER_BILLING_GRACE_PERIOD_END_KEY = `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}1` as const;
const USER_BILLING_GRACE_PERIOD_END = {value: 1700000001};
const OWNER_BILLING_GRACE_PERIOD_END = 1700000000;
const AMOUNT_OWED = 1500;
const REJECTED_VIOLATIONS_KEY = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}sibling` as const;
const REJECTED_VIOLATIONS: TransactionViolations = [{name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE, type: CONST.VIOLATION_TYPES.VIOLATION}];
const OTHER_VIOLATIONS_KEY = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}other` as const;
const OTHER_VIOLATIONS: TransactionViolations = [{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION}];

const mockedUseTransactionsAndViolationsForReport = jest.mocked(useTransactionsAndViolationsForReport);
const mockedApproveMoneyRequest = jest.mocked(approveMoneyRequest);
const mockShowConfirmModal = jest.fn();
jest.mock('@hooks/useConfirmModal', () => ({__esModule: true, default: () => ({showConfirmModal: mockShowConfirmModal})}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@libs/showConfirmModalAfterMoreMenuDismiss', () => ({
    __esModule: true,
    default: jest.fn((showConfirmModal: (options: unknown) => Promise<unknown>, options: unknown) => showConfirmModal(options)),
}));

function mockLiveTransactions(transactions: Transaction[]) {
    mockedUseTransactionsAndViolationsForReport.mockReturnValue({
        transactions: Object.fromEntries(transactions.map((transaction) => [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction])),
        violations: {},
        isLoaded: true,
    });
}

describe('useConfirmApproval', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return waitForBatchedUpdates();
    });

    beforeEach(() => {
        jest.clearAllMocks();
        mockShowConfirmModal.mockReset().mockResolvedValue({action: ModalActions.CLOSE});
        mockIsAccountLocked = false;
        mockIsDelegateAccessRestricted = false;
        mockLiveTransactions([]);
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    it('merges snapshot and live transactions, preferring the live copy of a transaction present in both', async () => {
        // Given a Search row whose held expense B only exists in the snapshot, while expense A is in both the snapshot and live Onyx with a newer amount
        const liveUnheldTransaction = {...unheldTransaction, amount: -150};
        mockLiveTransactions([liveUnheldTransaction]);

        // When the hook resolves the report's transactions with the snapshot transactions as the fallback
        const {result} = renderHook(() => useConfirmApproval(REPORT_ID, () => {}, false, {fallbackReport: snapshotReport, fallbackTransactions: [unheldTransaction, heldTransaction]}));
        await act(waitForBatchedUpdates);

        // Then both expenses are kept so the held one is still detected, and the live copy of A replaces the snapshot copy
        expect(result.current.transactions).toEqual([liveUnheldTransaction, heldTransaction]);
        expect(result.current.isAnyTransactionOnHold).toBe(true);
    });

    it('uses only the live transactions when there is no snapshot fallback', async () => {
        // Given the report header, which has no snapshot, and a report with only an unheld expense in live Onyx
        mockLiveTransactions([unheldTransaction]);

        // When the hook resolves the report's transactions without fallback transactions
        const {result} = renderHook(() => useConfirmApproval(REPORT_ID, () => {}, false));
        await act(waitForBatchedUpdates);

        // Then the live transactions are returned as is and nothing is reported as held
        expect(result.current.transactions).toEqual([unheldTransaction]);
        expect(result.current.isAnyTransactionOnHold).toBe(false);
    });

    it('returns and approves the snapshot report when the report is not in live Onyx yet', async () => {
        // Given a Search row whose report has not been loaded into live Onyx
        const {result} = renderHook(() => useConfirmApproval(REPORT_ID, () => {}, false, {fallbackReport: snapshotReport, fallbackTransactions: [heldTransaction]}));
        await act(waitForBatchedUpdates);

        // When the user approves only the unheld expenses
        await act(async () => {
            await result.current.approveExpenseReport(false);
        });

        // Then the button and the approval both use the snapshot report, so the shown options match what gets approved
        expect(result.current.moneyRequestReport).toEqual(snapshotReport);
        expect(mockedApproveMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({expenseReport: snapshotReport, full: false}));
    });

    it('approves with the same transactions it used to offer a partial approval', async () => {
        // Given a Search row whose held expense only exists in the snapshot, so live Onyx only has the unheld one
        mockLiveTransactions([unheldTransaction]);
        const {result} = renderHook(() => useConfirmApproval(REPORT_ID, () => {}, false, {fallbackReport: snapshotReport, fallbackTransactions: [unheldTransaction, heldTransaction]}));
        await act(waitForBatchedUpdates);

        // When the user approves only the unheld expenses, an option offered because of the held snapshot expense
        await act(async () => {
            await result.current.approveExpenseReport(false);
        });

        // Then approveMoneyRequest also sees the held expense, so it computes the partial total instead of treating the approval as full
        expect(result.current.isAnyTransactionOnHold).toBe(true);
        expect(mockedApproveMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({expenseReportTransactions: [unheldTransaction, heldTransaction], full: false}));
    });

    it('shows the locked account modal and does not approve when the account is locked', async () => {
        // Given a locked account viewing a report it can approve
        mockIsAccountLocked = true;
        const startApprovedAnimation = jest.fn();
        const {result} = renderHook(() => useConfirmApproval(REPORT_ID, startApprovedAnimation, false, {fallbackReport: snapshotReport}));
        await act(waitForBatchedUpdates);

        // When the user approves the report
        await act(async () => {
            await result.current.approveExpenseReport(true);
        });

        // Then the locked account modal explains why, instead of the server rejecting the approval with a generic error
        expect(mockShowLockedAccountModal).toHaveBeenCalledTimes(1);
        expect(startApprovedAnimation).not.toHaveBeenCalled();
        expect(mockedApproveMoneyRequest).not.toHaveBeenCalled();
    });

    it.each([ModalActions.CLOSE, ModalActions.CONFIRM])('requires confirmation for snapshot-only violations and handles %s', async (action) => {
        // Given an unopened Search report whose transaction and warning exist only in its snapshot
        const violationKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${unheldTransaction.transactionID}` as const;
        const {promise: modalAnswer, resolve: answerModal} = Promise.withResolvers<{action: typeof action}>();
        mockShowConfirmModal.mockReturnValue(modalAnswer);
        const startApprovedAnimation = jest.fn();
        const {result} = renderHook(() =>
            useConfirmApproval(REPORT_ID, startApprovedAnimation, false, {
                fallbackReport: snapshotReport,
                fallbackTransactions: [unheldTransaction],
                fallbackViolations: {[violationKey]: [{name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: CONST.VIOLATION_TYPES.WARNING}]},
            }),
        );
        await act(waitForBatchedUpdates);

        // When approval is requested
        await act(async () => {
            await result.current.approveExpenseReport(true);
        });

        // Then the snapshot warning asks for confirmation
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        // And nothing is approved while it is open
        expect(mockedApproveMoneyRequest).not.toHaveBeenCalled();
        // And no approval animation plays
        expect(startApprovedAnimation).not.toHaveBeenCalled();

        // When the user answers the warning
        await act(async () => {
            answerModal({action});
            await waitForBatchedUpdates();
        });

        // Then only an explicit confirmation approves the report
        expect(mockedApproveMoneyRequest).toHaveBeenCalledTimes(action === ModalActions.CONFIRM ? 1 : 0);
    });

    it.each([
        ['when the plain Approve button is pressed', false],
        ['once the approve menu has closed', true],
    ])('opens the warning directly %s', async (_case, isFromMenu) => {
        // Given a report with a violation that asks for confirmation
        const violationKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${unheldTransaction.transactionID}` as const;
        const {result} = renderHook(() =>
            useConfirmApproval(REPORT_ID, () => {}, false, {
                fallbackReport: snapshotReport,
                fallbackTransactions: [unheldTransaction],
                fallbackViolations: {[violationKey]: [{name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: CONST.VIOLATION_TYPES.WARNING}]},
            }),
        );
        await act(waitForBatchedUpdates);

        // When approval is requested, with a hide promise only if it comes from a menu
        const {promise: menuHidden, resolve: finishHidingMenu} = Promise.withResolvers<void>();
        act(() => {
            result.current.approveExpenseReport(true, isFromMenu ? menuHidden : undefined);
        });
        await act(waitForBatchedUpdates);

        // Then the warning stays closed while the menu is still on screen
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(isFromMenu ? 0 : 1);

        // When the menu has hidden
        await act(async () => {
            finishHidingMenu();
            await waitForBatchedUpdates();
        });

        // Then the warning is open, without another wait for a menu to close
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        expect(showConfirmModalAfterMoreMenuDismiss).not.toHaveBeenCalled();
    });

    it('prefers a live empty violation array over an old snapshot warning', async () => {
        // Given an unopened transaction whose warning has already been cleared in live Onyx
        const violationKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${unheldTransaction.transactionID}` as const;
        await Onyx.set(violationKey, []);
        const {result} = renderHook(() =>
            useConfirmApproval(REPORT_ID, jest.fn(), false, {
                fallbackReport: snapshotReport,
                fallbackTransactions: [unheldTransaction],
                fallbackViolations: {[violationKey]: [{name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: CONST.VIOLATION_TYPES.WARNING}]},
            }),
        );
        await act(waitForBatchedUpdates);

        // When the report is approved
        await act(async () => {
            await result.current.approveExpenseReport(true);
        });

        // Then stale Search data cannot resurrect the cleared warning
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        expect(mockedApproveMoneyRequest).toHaveBeenCalledTimes(1);
    });

    it('approves with the stored rules, billing state and rejected sibling expenses', async () => {
        // Given stored approval rules, an unpaid bill in its grace period, a sibling
        // expense rejected as auto-reported, which the chat's outstanding request flag reads, and an unrelated violation it ignores
        await Onyx.multiSet({
            [RULE_KEY]: RULE,
            [USER_BILLING_GRACE_PERIOD_END_KEY]: USER_BILLING_GRACE_PERIOD_END,
            [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: AMOUNT_OWED,
            [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: OWNER_BILLING_GRACE_PERIOD_END,
            [REJECTED_VIOLATIONS_KEY]: REJECTED_VIOLATIONS,
            [OTHER_VIOLATIONS_KEY]: OTHER_VIOLATIONS,
        });
        const {result} = renderHook(() => useConfirmApproval(REPORT_ID, () => {}, false, {fallbackReport: snapshotReport}));
        await act(waitForBatchedUpdates);

        // When the user approves the report
        await act(async () => {
            await result.current.approveExpenseReport(true);
        });

        // Then the approval gets the stored rules, billing state and rejected sibling expense
        expect(mockedApproveMoneyRequest).toHaveBeenCalledWith(
            expect.objectContaining({
                rules: {[RULE_KEY]: RULE},
                userBillingGracePeriodEnds: {[USER_BILLING_GRACE_PERIOD_END_KEY]: USER_BILLING_GRACE_PERIOD_END},
                amountOwed: AMOUNT_OWED,
                ownerBillingGracePeriodEnd: OWNER_BILLING_GRACE_PERIOD_END,
                allTransactionViolations: {[REJECTED_VIOLATIONS_KEY]: REJECTED_VIOLATIONS},
            }),
        );
    });

    it('shows the copilot no access modal and does not approve when the copilot has limited access', async () => {
        // Given a copilot whose access doesn't allow approving
        mockIsDelegateAccessRestricted = true;
        const {result} = renderHook(() => useConfirmApproval(REPORT_ID, () => {}, false, {fallbackReport: snapshotReport}));
        await act(waitForBatchedUpdates);

        // When they approve the report
        await act(async () => {
            await result.current.approveExpenseReport(true);
        });

        // Then the no access modal explains why
        expect(mockShowDelegateNoAccessModal).toHaveBeenCalledTimes(1);
        // And nothing is approved
        expect(mockedApproveMoneyRequest).not.toHaveBeenCalled();
    });

    it('reads the billing state at the press and approves once the approve menu has hidden', async () => {
        // Given an unpaid bill, and an approval picked from the held expenses menu, which is still hiding
        await Onyx.set(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED, AMOUNT_OWED);
        const {result} = renderHook(() => useConfirmApproval(REPORT_ID, () => {}, false, {fallbackReport: snapshotReport}));
        await act(waitForBatchedUpdates);
        const menuHidden = Promise.withResolvers<void>();
        let approval: Promise<void> | undefined;

        // When the user picks the approval and the amount owed changes before the menu has hidden
        await act(async () => {
            approval = result.current.approveExpenseReport(false, menuHidden.promise);
            await waitForBatchedUpdates();
        });
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED, 0);
        });

        // Then nothing is approved while the menu is on screen
        expect(mockedApproveMoneyRequest).not.toHaveBeenCalled();

        // When the menu has hidden
        await act(async () => {
            menuHidden.resolve();
            await approval;
        });

        // Then the approval uses the amount owed from the press
        expect(mockedApproveMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({amountOwed: AMOUNT_OWED, full: false}));
    });

    it('waits for the approve menu to hide before showing the locked account modal', async () => {
        // Given a locked account, and an approval picked from the held expenses menu, which is still hiding
        mockIsAccountLocked = true;
        const {result} = renderHook(() => useConfirmApproval(REPORT_ID, () => {}, false, {fallbackReport: snapshotReport}));
        await act(waitForBatchedUpdates);
        const menuHidden = Promise.withResolvers<void>();
        let approval: Promise<void> | undefined;

        // When the user picks the approval
        await act(async () => {
            approval = result.current.approveExpenseReport(false, menuHidden.promise);
            await waitForBatchedUpdates();
        });

        // Then the locked account modal doesn't open over the hiding menu
        expect(mockShowLockedAccountModal).not.toHaveBeenCalled();

        // When the menu has hidden
        await act(async () => {
            menuHidden.resolve();
            await approval;
        });

        // Then the locked account modal opens
        expect(mockShowLockedAccountModal).toHaveBeenCalledTimes(1);
    });
});
