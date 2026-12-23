/** A single-expense table must expose bulk actions even when its expense has a thread report. */
import {render} from '@testing-library/react-native';

import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import MoneyReportHeaderSelectionDropdown from '@components/MoneyReportHeaderActions/MoneyReportHeaderSelectionDropdown';
import type {PopoverMenuItem} from '@components/PopoverMenu';

import CONST from '@src/CONST';
import type ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction} from '@src/types/onyx';

import React from 'react';

import createMock from '../../utils/createMock';

let mockIsSingleExpenseTableView = true;
let mockHasOptions = true;
let mockReport: Report | undefined;
let mockTransactions: Record<string, Transaction> = {};
let mockPaymentSubMenuItems: PopoverMenuItem[] = [];

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useRoute: () => ({params: {}}),
}));
jest.mock('@components/ButtonWithDropdownMenu', () => jest.fn(() => null));
jest.mock('@components/DelegateNoAccessModalProvider', () => ({useDelegateNoAccessState: () => ({}), useDelegateNoAccessActions: () => ({})}));
jest.mock('@components/PaymentAnimationsContext', () => ({usePaymentAnimationsContext: () => ({})}));
jest.mock('@components/MoneyReportHeaderModalsContext', () => ({useMoneyReportHeaderModals: () => ({})}));
jest.mock('@components/Search/SearchContext', () => ({
    useSearchSelectionContext: () => ({selectedTransactionIDs: ['transaction1']}),
    useSearchSelectionActions: () => ({clearSelectedTransactions: jest.fn()}),
}));
jest.mock('@hooks/useStrictPolicyRules', () => () => ({}));
jest.mock('@hooks/useConfirmModal', () => () => ({}));
jest.mock('@hooks/useCurrencyList', () => {
    const {CURRENCY} = jest.requireActual<{default: typeof CONST}>('@src/CONST').default;
    return {useCurrencyListActions: () => ({convertToDisplayString: (amount: number, currency?: string) => `${currency ?? CURRENCY.USD} ${(amount / 100).toFixed(2)}`})};
});
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 1}));
jest.mock('@hooks/useExportActions', () => () => ({}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/useLifecycleActions', () => () => ({}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string, amount?: unknown) => (typeof amount === 'string' && amount ? `${key}:${amount}` : key)}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: false}));
jest.mock('@hooks/useOnyx', () => {
    const onyxKeys = jest.requireActual<{default: typeof ONYXKEYS}>('@src/ONYXKEYS').default;
    return (key: string) => [key === `${onyxKeys.COLLECTION.REPORT}report1` ? mockReport : undefined];
});
jest.mock('@hooks/usePersonalDetails', () => ({usePersonalDetail: () => [undefined]}));
jest.mock('@hooks/useReportIsArchived', () => () => false);
jest.mock('@hooks/useSelectedTransactionsActions', () => () => ({options: mockHasOptions ? [{value: 'export', text: 'Export'}] : []}));
jest.mock('@hooks/useSelectionModePayment', () => () => ({paymentSubMenuItems: mockPaymentSubMenuItems, hasPayInSelectionMode: false}));
jest.mock('@hooks/useTransactionsAndViolationsForReport', () => () => ({transactions: mockTransactions, violations: {}}));
jest.mock('@hooks/useTransactionThreadReport', () => () => ({
    transactionThreadReportID: 'thread1',
    isSingleExpenseTableView: mockIsSingleExpenseTableView,
    reportActions: [],
}));

describe('MoneyReportHeaderSelectionDropdown single-expense tables', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockIsSingleExpenseTableView = true;
        mockHasOptions = true;
        mockReport = undefined;
        mockTransactions = {};
        mockPaymentSubMenuItems = [];
    });

    it.each([true, false])('renders selection actions only for table presentation=%s when a thread ID exists', (isTable) => {
        // Given an expense thread ID and a selected row with an available bulk action
        mockIsSingleExpenseTableView = isTable;

        // When the narrow-pane selection dropdown renders
        render(
            <MoneyReportHeaderSelectionDropdown
                reportID="report1"
                primaryAction=""
            />,
        );

        // Then the underlying thread does not hide table selection actions
        expect(jest.mocked(ButtonWithDropdownMenu).mock.calls.length > 0).toBe(isTable);
        if (isTable) {
            expect(jest.mocked(ButtonWithDropdownMenu).mock.calls.at(-1)?.[0].customText).toBe('workspace.common.selected');
        }
    });

    it('still hides the dropdown when there are no available actions', () => {
        // Given a table selection without any applicable bulk actions
        mockHasOptions = false;

        // When the dropdown renders
        render(
            <MoneyReportHeaderSelectionDropdown
                reportID="report1"
                primaryAction=""
            />,
        );

        // Then it does not expose an empty menu
        expect(ButtonWithDropdownMenu).not.toHaveBeenCalled();
    });

    it('includes Pay with bill payment submenu options when a payable bill is selected', () => {
        // Given an approved bill with one selected expense and bill payment submenu options
        mockReport = createMock<Report>({
            reportID: 'report1',
            type: CONST.REPORT.TYPE.BILL,
            currency: CONST.CURRENCY.USD,
            total: -12500,
        });
        mockTransactions = {
            transaction1: createMock<Transaction>({transactionID: 'transaction1', reportID: 'report1'}),
        };
        mockPaymentSubMenuItems = [{text: 'Mark as paid', sentryLabel: CONST.SENTRY_LABEL.BILL_PAYMENT_BUTTON.PAYMENT_MENU.MARK_AS_PAID}];

        // When the narrow-pane selection dropdown renders with PAY as the primary action
        render(
            <MoneyReportHeaderSelectionDropdown
                reportID="report1"
                primaryAction={CONST.REPORT.PRIMARY_ACTIONS.PAY}
            />,
        );

        // Then ButtonWithDropdownMenu includes Pay with the bill amount and submenu items
        const options = jest.mocked(ButtonWithDropdownMenu).mock.calls.at(-1)?.[0].options ?? [];
        const payOption = options.find((option) => option.value === CONST.REPORT.PRIMARY_ACTIONS.PAY);
        expect(payOption).toBeDefined();
        expect(payOption?.text).toBe('iou.settlePayment:USD 125.00');
        expect(payOption?.subMenuItems).toEqual(mockPaymentSubMenuItems);
        expect(payOption?.disabled).toBeUndefined();
    });

    it('disables Pay for a bill while a reimbursement change is pending', () => {
        // Given a bill with a pending reimbursement change and its single expense selected
        mockReport = createMock<Report>({
            reportID: 'report1',
            type: CONST.REPORT.TYPE.BILL,
            currency: CONST.CURRENCY.USD,
            total: -12500,
            pendingFields: {reimbursed: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        });
        mockTransactions = {
            transaction1: createMock<Transaction>({transactionID: 'transaction1', reportID: 'report1'}),
        };

        // When the narrow-pane selection dropdown renders with PAY as the primary action
        render(
            <MoneyReportHeaderSelectionDropdown
                reportID="report1"
                primaryAction={CONST.REPORT.PRIMARY_ACTIONS.PAY}
            />,
        );

        // Then Pay is disabled with no submenu until the pending change finishes
        const options = jest.mocked(ButtonWithDropdownMenu).mock.calls.at(-1)?.[0].options ?? [];
        const payOption = options.find((option) => option.value === CONST.REPORT.PRIMARY_ACTIONS.PAY);
        expect(payOption?.disabled).toBe(true);
        expect(payOption?.subMenuItems).toBeUndefined();
    });
});
