import {act, renderHook} from '@testing-library/react-native';

import {ModalActions} from '@components/Modal/Global/ModalContext';

import useHoldMenuSubmit from '@hooks/useHoldMenuSubmit';
import useLifecycleActions from '@hooks/useLifecycleActions';
import useReportTransactions from '@hooks/useReportTransactions';
import useTransactionsAndViolationsForReport from '@hooks/useTransactionsAndViolationsForReport';

import {approveMoneyRequest, submitReport} from '@userActions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Rule, Transaction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createRandomTransaction from '../../utils/collections/transaction';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@userActions/IOU/ReportWorkflow', () => ({approveMoneyRequest: jest.fn(), submitReport: jest.fn()}));
jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    useDelegateNoAccessState: () => ({isDelegateAccessRestricted: false}),
    useDelegateNoAccessActions: () => ({showDelegateNoAccessModal: jest.fn()}),
}));
jest.mock('@components/LockedAccountModalProvider', () => ({
    useLockedAccountState: () => ({isAccountLocked: false}),
    useLockedAccountActions: () => ({showLockedAccountModal: jest.fn()}),
}));
jest.mock('@components/ReportSubmitToPopoverAnchor', () => ({useOpenReportSubmitToPopover: () => jest.fn()}));
const mockClearSelectedTransactions = jest.fn();
jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => ({}),
    useSearchResultsContext: () => ({}),
    useSearchSelectionContext: () => ({selectedTransactionIDs: []}),
    useSearchSelectionActions: () => ({clearSelectedTransactions: mockClearSelectedTransactions}),
}));
jest.mock('@hooks/useCurrencyList', () => ({useCurrencyListActions: () => ({getCurrencyDecimals: () => 2})}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({__esModule: true, default: () => ({accountID: 1, email: 'approver@test.com'})}));
jest.mock('@hooks/usePermissions', () => ({__esModule: true, default: () => ({isBetaEnabled: () => false})}));
jest.mock('@hooks/useDelegateAccountID', () => ({__esModule: true, default: () => undefined}));
jest.mock('@hooks/useTransactionsAndViolationsForReport', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/useReportTransactions', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/usePersonalDetailByLogin', () => ({useGetPersonalDetailsByLogin: () => () => ({}), usePersonalDetailsByLogins: () => ({})}));
jest.mock('@hooks/usePersonalDetails', () => ({usePersonalDetail: () => [undefined]}));
jest.mock('@hooks/usePaginatedReportActions', () => ({__esModule: true, default: () => ({reportActions: []})}));
jest.mock('@hooks/useStrictPolicyRules', () => ({__esModule: true, default: () => ({areStrictPolicyRulesEnabled: false})}));
jest.mock('@hooks/useReportIsArchived', () => ({__esModule: true, default: () => false}));
jest.mock('@hooks/useSearchShouldCalculateTotals', () => ({__esModule: true, default: () => false}));
jest.mock('@hooks/useShouldReturnTripRooms', () => ({__esModule: true, default: () => false}));
jest.mock('@hooks/useNetwork', () => ({__esModule: true, default: () => ({isOffline: false})}));
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: () => ({})}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/usePayChatReportActions', () => ({__esModule: true, default: () => jest.fn()}));
jest.mock('@hooks/usePayWithWiseQuote', () => ({__esModule: true, default: () => ({payWithWiseQuote: jest.fn()})}));
const mockShowConfirmModal = jest.fn();
jest.mock('@hooks/useConfirmModal', () => ({__esModule: true, default: () => ({showConfirmModal: mockShowConfirmModal})}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@libs/showConfirmModalAfterMoreMenuDismiss', () => ({
    __esModule: true,
    default: (showConfirmModal: (options: unknown) => Promise<unknown>, options: unknown) => showConfirmModal(options),
}));

const REPORT_ID = '1001';
const report: Report = {reportID: REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE, policyID: 'policy1'};
// Posted, because a random pending status makes submission stop at the pending card block
const unheldTransaction: Transaction = {...createRandomTransaction(1), transactionID: 'A', reportID: REPORT_ID, amount: -100, comment: {}, status: CONST.TRANSACTION.STATUS.POSTED};
const heldTransaction: Transaction = {...createRandomTransaction(2), transactionID: 'B', reportID: REPORT_ID, amount: -200, comment: {hold: 'holdReportActionID'}};
const violation = {name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: CONST.VIOLATION_TYPES.WARNING};
const violations = {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${unheldTransaction.transactionID}`]: [violation]};
const mockedApproveMoneyRequest = jest.mocked(approveMoneyRequest);
const STORED_OWNER_BILLING_GRACE_PERIOD_END = 1700000000;
const STORED_AMOUNT_OWED = 1500;
const STORED_USER_BILLING_GRACE_PERIOD_END_KEY = `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}42` as const;
const STORED_USER_BILLING_GRACE_PERIOD_END = {value: 1700000001};
const STORED_DELEGATE_EMAIL = 'copilot@test.com';
const STORED_INTRO_SELECTED = {choice: CONST.ONBOARDING_CHOICES.TRACK_PERSONAL};
const STORED_RULE_KEY = `${ONYXKEYS.COLLECTION.RULE}storedRule` as const;
const STORED_RULE: Rule = {
    scope: CONST.RULES.SCOPE.POLICY,
    scopeID: 'policy1',
    triggers: Object.fromEntries([['1', CONST.RULES.TRIGGERS.REPORT_SUBMIT]]),
    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: ['submitter@test.com']},
    actions: Object.fromEntries([['1', {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: 'approver@test.com'}]]),
};

beforeAll(() => {
    Onyx.init({keys: ONYXKEYS});
    return waitForBatchedUpdates();
});

beforeEach(async () => {
    jest.clearAllMocks();
    mockShowConfirmModal.mockReset().mockResolvedValue({action: ModalActions.CLOSE});
    jest.mocked(useTransactionsAndViolationsForReport).mockReturnValue({
        transactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${unheldTransaction.transactionID}`]: unheldTransaction},
        violations,
        isLoaded: true,
    });
    jest.mocked(useReportTransactions).mockReturnValue([unheldTransaction, heldTransaction]);
    await Onyx.clear();
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
    await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${unheldTransaction.transactionID}`, [violation]);
    await waitForBatchedUpdates();
});

describe('useLifecycleActions', () => {
    describe.each([false, true])('skipAnimation=%s', (skipAnimation) => {
        it.each([ModalActions.CLOSE, ModalActions.CONFIRM])('gates approval, animation, and selection cleanup on %s', async (action) => {
            // Given a selected report with a warning, using the real approval confirmation hook
            const {promise: modalAnswer, resolve: answerModal} = Promise.withResolvers<{action: typeof action}>();
            mockShowConfirmModal.mockReturnValue(modalAnswer);
            const startApprovedAnimation = jest.fn();
            const startPaidAnimation = jest.fn();
            const startSubmittedAnimation = jest.fn();
            const onCleanup = jest.fn();
            const {result} = renderHook(() =>
                useLifecycleActions({reportID: REPORT_ID, startApprovedAnimation, startPaidAnimation, startSubmittedAnimation, onHoldMenuOpen: jest.fn(), onCleanup}),
            );
            await act(waitForBatchedUpdates);

            // When approval is requested, all side effects must wait for the warning modal
            await act(async () => {
                result.current.confirmApproval(skipAnimation);
                await waitForBatchedUpdates();
            });
            expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
            expect(mockedApproveMoneyRequest).not.toHaveBeenCalled();
            expect(startApprovedAnimation).not.toHaveBeenCalled();
            expect(mockClearSelectedTransactions).not.toHaveBeenCalled();
            expect(onCleanup).not.toHaveBeenCalled();
            // When the user answers the warning
            await act(async () => {
                answerModal({action});
                await waitForBatchedUpdates();
            });

            // Then cancellation preserves selection, while confirmation retains each caller's animation and cleanup behavior
            const isConfirmed = action === ModalActions.CONFIRM;
            expect(mockedApproveMoneyRequest).toHaveBeenCalledTimes(isConfirmed ? 1 : 0);
            expect(startApprovedAnimation).not.toHaveBeenCalled();
            expect(mockClearSelectedTransactions).toHaveBeenCalledTimes(isConfirmed && skipAnimation ? 1 : 0);
            expect(onCleanup).toHaveBeenCalledTimes(isConfirmed && skipAnimation ? 1 : 0);
            expect(startPaidAnimation).not.toHaveBeenCalled();
            expect(startSubmittedAnimation).not.toHaveBeenCalled();
            if (!isConfirmed) {
                return;
            }
            expect(mockedApproveMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({expenseReport: report, full: true}));
            if (skipAnimation) {
                expect(mockClearSelectedTransactions).toHaveBeenCalledWith(true);
            }
            act(() =>
                mockedApproveMoneyRequest.mock.calls
                    .at(0)
                    ?.at(0)
                    ?.onApproved?.({reportID: report.reportID, reportActionID: 'attempt', requiresServerValidation: false, previousFailureActionIDs: []}),
            );
            expect(startApprovedAnimation).toHaveBeenCalledTimes(skipAnimation ? 0 : 1);
            expect(mockClearSelectedTransactions).toHaveBeenCalledTimes(skipAnimation ? 1 : 0);
            expect(onCleanup).toHaveBeenCalledTimes(skipAnimation ? 1 : 0);
        });
    });

    it.each([
        {handler: 'confirmApproval', action: approveMoneyRequest, actionName: 'approval'},
        {handler: 'handleSubmitReport', action: submitReport, actionName: 'submission'},
    ] as const)('passes the stored billing data and delegate email to the $actionName', async ({handler, action}) => {
        // Given an open report with no warnings, and stored billing data and a copilot's delegate email with non-default values
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${unheldTransaction.transactionID}`, []);
        await Onyx.multiSet({
            [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: STORED_OWNER_BILLING_GRACE_PERIOD_END,
            [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: STORED_AMOUNT_OWED,
            [STORED_USER_BILLING_GRACE_PERIOD_END_KEY]: STORED_USER_BILLING_GRACE_PERIOD_END,
            [ONYXKEYS.ACCOUNT]: {delegatedAccess: {delegate: STORED_DELEGATE_EMAIL}},
        });
        jest.mocked(useTransactionsAndViolationsForReport).mockReturnValue({
            transactions: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${unheldTransaction.transactionID}`]: unheldTransaction},
            violations: {},
            isLoaded: true,
        });
        const {result} = renderHook(() =>
            useLifecycleActions({
                reportID: REPORT_ID,
                startApprovedAnimation: jest.fn(),
                startPaidAnimation: jest.fn(),
                startSubmittedAnimation: jest.fn(),
                onHoldMenuOpen: jest.fn(),
            }),
        );
        await act(waitForBatchedUpdates);

        // When the user approves or submits the report
        await act(async () => {
            result.current[handler]();
            await waitForBatchedUpdates();
        });

        // Then the stored billing data and delegate email still reach the action
        expect(action).toHaveBeenCalledWith(
            expect.objectContaining({
                delegateEmail: STORED_DELEGATE_EMAIL,
                ownerBillingGracePeriodEnd: STORED_OWNER_BILLING_GRACE_PERIOD_END,
                amountOwed: STORED_AMOUNT_OWED,
                userBillingGracePeriodEnds: {[STORED_USER_BILLING_GRACE_PERIOD_END_KEY]: STORED_USER_BILLING_GRACE_PERIOD_END},
            }),
        );
    });
});

/** Picks an option on the hold menu, then runs the chosen action, as the hold menu does once it has hidden */
async function chooseAndRun(holdMenuSubmit: ReturnType<typeof useHoldMenuSubmit>, full: boolean) {
    const runChosenAction = await holdMenuSubmit.onSubmit(full);
    runChosenAction();
    await waitForBatchedUpdates();
}

describe('useHoldMenuSubmit', () => {
    describe.each([false, true])('full=%s', (full) => {
        it.each([ModalActions.CLOSE, ModalActions.CONFIRM])('gates approval and its completion callback on %s', async (action) => {
            // Given a hold menu with an unheld expense warning, so both partial and full approval require confirmation
            const {promise: modalAnswer, resolve: answerModal} = Promise.withResolvers<{action: typeof action}>();
            mockShowConfirmModal.mockReturnValue(modalAnswer);
            const onConfirm = jest.fn();
            const {result} = renderHook(() => useHoldMenuSubmit({moneyRequestReport: report, chatReport: undefined, requestType: CONST.IOU.REPORT_ACTION_TYPE.APPROVE, onConfirm}));
            await act(waitForBatchedUpdates);

            // When the user chooses the scope and the hold menu has hidden, approval must still wait for the warning
            await act(async () => chooseAndRun(result.current, full));
            expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
            expect(mockedApproveMoneyRequest).not.toHaveBeenCalled();
            expect(onConfirm).not.toHaveBeenCalled();
            // When the user answers the warning
            await act(async () => {
                answerModal({action});
                await waitForBatchedUpdates();
            });

            // Then only confirmation approves, and the animation callback runs only when approval completes
            expect(mockedApproveMoneyRequest).toHaveBeenCalledTimes(action === ModalActions.CONFIRM ? 1 : 0);
            expect(onConfirm).not.toHaveBeenCalled();
            if (action !== ModalActions.CONFIRM) {
                return;
            }
            expect(mockedApproveMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({expenseReport: report, full}));
            act(() =>
                mockedApproveMoneyRequest.mock.calls
                    .at(0)
                    ?.at(0)
                    ?.onApproved?.({reportID: report.reportID, reportActionID: 'attempt', requiresServerValidation: false, previousFailureActionIDs: []}),
            );
            expect(onConfirm).toHaveBeenCalledTimes(1);
            expect(onConfirm).toHaveBeenCalledWith(full);
        });

        it('excludes held expense warnings only for partial approval', async () => {
            // Given a report whose only warning belongs to a held expense
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${unheldTransaction.transactionID}`, []);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${heldTransaction.transactionID}`, [violation]);
            const {result} = renderHook(() => useHoldMenuSubmit({moneyRequestReport: report, chatReport: undefined, requestType: CONST.IOU.REPORT_ACTION_TYPE.APPROVE}));
            await act(waitForBatchedUpdates);

            // When approval is requested, held warnings must not block approval of only the unheld expenses
            await act(async () => chooseAndRun(result.current, full));

            // Then full approval still warns, while partial approval proceeds without a warning and forwards its scope
            expect(mockShowConfirmModal).toHaveBeenCalledTimes(full ? 1 : 0);
            expect(mockedApproveMoneyRequest).toHaveBeenCalledTimes(full ? 0 : 1);
            if (!full) {
                expect(mockedApproveMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({full: false}));
            }
        });
    });

    it('passes the stored delegate email, billing data, intent and rules to the approval', async () => {
        // Given a report with no warnings, approved by a copilot whose stored account holds the delegate email the approval records, and stored billing data, intent and rules with non-default values
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${unheldTransaction.transactionID}`, []);
        await Onyx.multiSet({
            [ONYXKEYS.ACCOUNT]: {delegatedAccess: {delegate: STORED_DELEGATE_EMAIL}},
            [ONYXKEYS.NVP_INTRO_SELECTED]: STORED_INTRO_SELECTED,
            [STORED_RULE_KEY]: STORED_RULE,
            [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: STORED_OWNER_BILLING_GRACE_PERIOD_END,
            [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: STORED_AMOUNT_OWED,
            [STORED_USER_BILLING_GRACE_PERIOD_END_KEY]: STORED_USER_BILLING_GRACE_PERIOD_END,
        });
        const {result} = renderHook(() => useHoldMenuSubmit({moneyRequestReport: report, chatReport: undefined, requestType: CONST.IOU.REPORT_ACTION_TYPE.APPROVE}));
        await act(waitForBatchedUpdates);

        // When the user approves only the expenses that aren't on hold
        await act(async () => chooseAndRun(result.current, false));

        // Then the stored delegate email, billing data, intent and rules still reach the approval
        expect(mockedApproveMoneyRequest).toHaveBeenCalledWith(
            expect.objectContaining({
                delegateEmail: STORED_DELEGATE_EMAIL,
                isTrackIntentUser: true,
                rules: {[STORED_RULE_KEY]: STORED_RULE},
                ownerBillingGracePeriodEnd: STORED_OWNER_BILLING_GRACE_PERIOD_END,
                amountOwed: STORED_AMOUNT_OWED,
                userBillingGracePeriodEnds: {[STORED_USER_BILLING_GRACE_PERIOD_END_KEY]: STORED_USER_BILLING_GRACE_PERIOD_END},
            }),
        );
    });
});
