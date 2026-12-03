/** A single-expense table must expose bulk actions even when its expense has a thread report. */
import {render} from '@testing-library/react-native';

import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import MoneyReportHeaderSelectionDropdown from '@components/MoneyReportHeaderActions/MoneyReportHeaderSelectionDropdown';

import React from 'react';

let mockIsSingleExpenseTableView = true;
let mockHasOptions = true;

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
jest.mock('@hooks/useCurrencyList', () => ({useCurrencyListActions: () => ({convertToDisplayString: () => '0'})}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 1}));
jest.mock('@hooks/useExportActions', () => () => ({}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/useLifecycleActions', () => () => ({}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: false}));
jest.mock('@hooks/useOnyx', () => () => [undefined]);
jest.mock('@hooks/usePersonalDetails', () => ({usePersonalDetail: () => [undefined]}));
jest.mock('@hooks/useReportIsArchived', () => () => false);
jest.mock('@hooks/useSelectedTransactionsActions', () => () => ({options: mockHasOptions ? [{value: 'export', text: 'Export'}] : []}));
jest.mock('@hooks/useSelectionModePayment', () => () => ({}));
jest.mock('@hooks/useTransactionsAndViolationsForReport', () => () => ({transactions: {}, violations: {}}));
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
});
