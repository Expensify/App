import {fireEvent, render, screen} from '@testing-library/react-native';

import ExpenseHeaderApprovalButton from '@components/ExpenseHeaderApprovalButton';
import type {PopoverMenuItem} from '@components/PopoverMenu';

import CONST from '@src/CONST';
import type {Report, Transaction} from '@src/types/onyx';

import React from 'react';

import createRandomTransaction from '../../utils/collections/transaction';

const mockPopoverMenu = jest.fn<null, [{menuItems: PopoverMenuItem[]}]>();

jest.mock('@components/PopoverMenu', () => ({
    __esModule: true,
    default: (props: {menuItems: PopoverMenuItem[]}) => {
        mockPopoverMenu(props);
        return null;
    },
}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListActions: () => ({convertToDisplayString: (amount: number) => `$${amount}`}),
}));

const REPORT_ID = '1';
// A report with one held and one compliant expense, so the menu offers both "Approve only" and the full approval
const report = {reportID: REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE, total: -300, unheldTotal: -100} as Report;
const transactions: Transaction[] = [
    {...createRandomTransaction(1), transactionID: 'unheld', reportID: REPORT_ID, amount: -100, comment: {}},
    {...createRandomTransaction(2), transactionID: 'held', reportID: REPORT_ID, amount: -200, comment: {hold: 'holdReportActionID'}},
];

function openApprovalMenu(shouldPassMenuHidden: boolean) {
    const approveExpenseReport = jest.fn();
    render(
        <ExpenseHeaderApprovalButton
            isAnyTransactionOnHold
            isDelegateAccessRestricted={false}
            onApprove={approveExpenseReport}
            shouldPassMenuHidden={shouldPassMenuHidden}
            moneyRequestReport={report}
            transactions={transactions}
            shouldShowPayButton={false}
        />,
    );
    fireEvent.press(screen.getByText('iou.approve'));
    const menuItems = mockPopoverMenu.mock.lastCall?.at(0)?.menuItems ?? [];
    return {approveExpenseReport, menuItems};
}

describe('ExpenseHeaderApprovalButton', () => {
    beforeEach(() => {
        mockPopoverMenu.mockClear();
    });

    it.each([
        ['the compliant expenses', CONST.SENTRY_LABEL.APPROVE_MENU.OPTION.PARTIAL, false],
        ['the entire report', CONST.SENTRY_LABEL.APPROVE_MENU.OPTION.FULL, true],
    ])("hands the held expenses menu's hide promise to an approval of %s that reads Onyx", (_case, sentryLabel, isFullApproval) => {
        // Given an approval handler that reads Onyx, so it asks for the menu's hide promise
        const {approveExpenseReport, menuItems} = openApprovalMenu(true);
        const option = menuItems.find((item) => item.sentryLabel === sentryLabel);

        // When the menu runs the option with its hide promise
        const menuHidden = Promise.resolve();
        option?.onSelected?.(menuHidden);

        // Then the menu runs the option at the press
        expect(option?.shouldPassMenuHidden).toBe(true);
        // And the handler approves the right amount and gets the hide promise to wait on
        expect(approveExpenseReport).toHaveBeenCalledWith(isFullApproval, menuHidden);
    });

    it('lets the menu hide first for an approval that reads nothing', () => {
        // Given an approval handler that reads nothing

        // When the held expenses menu opens
        const {menuItems} = openApprovalMenu(false);

        // Then it offers both approvals
        expect(menuItems).toHaveLength(2);
        // And runs neither of them before the menu has hidden
        expect(menuItems.filter((item) => item.shouldPassMenuHidden)).toHaveLength(0);
    });
});
