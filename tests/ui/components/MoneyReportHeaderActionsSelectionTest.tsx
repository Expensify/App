/** Protects report-level actions and selection when a one-expense report is displayed as a table. */
import {render} from '@testing-library/react-native';

import MoneyReportHeaderActions from '@components/MoneyReportHeaderActions';
import MoneyReportHeaderSecondaryActions from '@components/MoneyReportHeaderActions/MoneyReportHeaderSecondaryActions';
import MoneyReportHeaderSelectionDropdown from '@components/MoneyReportHeaderActions/MoneyReportHeaderSelectionDropdown';
import ReportHeaderPrimaryActionSlot from '@components/MoneyReportHeaderActions/ReportHeaderPrimaryActionSlot';
import MoneyReportHeaderPrimaryAction from '@components/MoneyReportHeaderPrimaryAction';
import {ReportSubmitToPopoverAnchor} from '@components/ReportSubmitToPopoverAnchor';

import type {PaymentAnimation} from '@hooks/usePaymentAnimations';

import CONST from '@src/CONST';

import React from 'react';

const mockClearSelectedTransactions = jest.fn();
let mockIsSingleExpenseTableView = true;
let mockShouldUseNarrowLayout = false;
let mockIsMediumScreenWidth = false;
let mockSelectedTransactionIDs = ['transaction1'];
let mockTransactionThreadReportID: string | undefined = 'thread1';
let mockFeedback: PaymentAnimation | undefined;
const mockFullWidthStyle = {width: '100%'};

jest.mock('@components/MoneyReportTransactionThreadContext', () => ({
    useMoneyReportTransactionThread: () => ({transactionThreadReportID: mockTransactionThreadReportID, isSingleExpenseTableView: mockIsSingleExpenseTableView}),
}));
jest.mock('@components/Search/SearchContext', () => ({
    useSearchSelectionContext: () => ({selectedTransactionIDs: mockSelectedTransactionIDs}),
    useSearchSelectionActions: () => ({clearSelectedTransactions: mockClearSelectedTransactions}),
}));
jest.mock('@components/MoneyReportHeaderPrimaryAction', () => jest.fn(() => null));
jest.mock('@components/MoneyReportHeaderActions/MoneyReportHeaderSecondaryActions', () => jest.fn(() => null));
jest.mock('@components/MoneyReportHeaderActions/MoneyReportHeaderSelectionDropdown', () => jest.fn(() => null));
jest.mock('@components/MoneyReportHeaderActions/ReportHeaderPrimaryActionSlot', () =>
    jest.fn(({feedback, children}: {feedback?: PaymentAnimation; children: React.ReactNode}) => (feedback ? null : children)),
);
jest.mock('@components/PaymentAnimationsContext', () => ({
    usePaymentAnimationsContext: () => ({feedback: mockFeedback}),
}));
jest.mock('@components/ReportSubmitToPopoverAnchor', () => ({
    ReportSubmitToPopoverAnchor: jest.fn(({children}: {children: React.ReactNode}) => children),
}));
jest.mock('@hooks/useThemeStyles', () => () => ({w100: mockFullWidthStyle}));
jest.mock('@hooks/useLayoutSpacing', () => () => ({pageGutter: {}}));
jest.mock('@hooks/useOnyx', () => () => [undefined]);
jest.mock('@hooks/useExportAgainModal', () => () => ({triggerExportOrConfirm: jest.fn()}));
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: mockShouldUseNarrowLayout, isMediumScreenWidth: mockIsMediumScreenWidth}));
jest.mock('@hooks/useResponsiveLayoutOnWideRHP', () => () => ({shouldUseNarrowLayout: mockShouldUseNarrowLayout}));
jest.mock('@hooks/useShouldDisplayButtonsInSeparateLine', () => () => false);

function renderActions() {
    return render(
        <MoneyReportHeaderActions
            reportID="report1"
            primaryAction={CONST.REPORT.PRIMARY_ACTIONS.SUBMIT}
        />,
    );
}

describe('MoneyReportHeaderActions single-expense selection', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockIsSingleExpenseTableView = true;
        mockShouldUseNarrowLayout = false;
        mockIsMediumScreenWidth = false;
        mockSelectedTransactionIDs = ['transaction1'];
        mockTransactionThreadReportID = 'thread1';
        mockFeedback = undefined;
    });

    it('preserves table selection and disables both report action buttons on a wide layout', () => {
        // Given a selected table row whose report still has a transaction thread ID
        // When the normal report header mounts
        renderActions();

        // Then mounting does not clear the selection or leave report actions enabled
        expect(mockClearSelectedTransactions).not.toHaveBeenCalled();
        expect(jest.mocked(MoneyReportHeaderPrimaryAction).mock.calls.at(-1)?.[0].isDisabled).toBe(true);
        expect(jest.mocked(MoneyReportHeaderSecondaryActions).mock.calls.at(-1)?.[0].isDisabled).toBe(true);
    });

    it('shows selection actions instead of report actions in a narrow pane', () => {
        // Given a selected one-row table in a narrow RHP
        mockShouldUseNarrowLayout = true;

        // When its header renders
        renderActions();

        // Then the selected-count dropdown replaces the normal report buttons
        expect(MoneyReportHeaderSelectionDropdown).toHaveBeenCalled();
        expect(MoneyReportHeaderPrimaryAction).not.toHaveBeenCalled();
        expect(MoneyReportHeaderSecondaryActions).not.toHaveBeenCalled();
        expect(mockClearSelectedTransactions).not.toHaveBeenCalled();
    });

    it('enables report actions when no table row is selected', () => {
        // Given a one-row table without a selection
        mockSelectedTransactionIDs = [];

        // When its header renders
        renderActions();

        // Then the normal report actions remain usable
        expect(jest.mocked(MoneyReportHeaderPrimaryAction).mock.calls.at(-1)?.[0].isDisabled).toBe(false);
        expect(jest.mocked(MoneyReportHeaderSecondaryActions).mock.calls.at(-1)?.[0].isDisabled).toBe(false);
    });

    it('preserves selection when deleting down to one table expense creates a thread ID', () => {
        // Given the selected expense is in a multi-expense table without a single thread ID
        mockIsSingleExpenseTableView = false;
        mockTransactionThreadReportID = undefined;
        const {rerender} = renderActions();

        // When deleting another expense exposes the remaining expense thread but keeps the table
        mockIsSingleExpenseTableView = true;
        mockTransactionThreadReportID = 'thread1';
        rerender(
            <MoneyReportHeaderActions
                reportID="report1"
                primaryAction={CONST.REPORT.PRIMARY_ACTIONS.SUBMIT}
            />,
        );

        // Then the header does not clear the surviving selection or enable report-level actions
        expect(mockClearSelectedTransactions).not.toHaveBeenCalled();
        expect(jest.mocked(MoneyReportHeaderPrimaryAction).mock.calls.at(-1)?.[0].isDisabled).toBe(true);
        expect(jest.mocked(MoneyReportHeaderSecondaryActions).mock.calls.at(-1)?.[0].isDisabled).toBe(true);
    });

    it('clears selection when switching from a table to an inline expense without changing thread ID', () => {
        // Given a selected one-row table
        const {rerender} = renderActions();
        expect(mockClearSelectedTransactions).not.toHaveBeenCalled();

        // When the same report returns to inline expense view
        mockIsSingleExpenseTableView = false;
        rerender(
            <MoneyReportHeaderActions
                reportID="report1"
                primaryAction={CONST.REPORT.PRIMARY_ACTIONS.SUBMIT}
            />,
        );

        // Then legacy inline-expense cleanup still runs and its actions are not selection-disabled
        expect(mockClearSelectedTransactions).toHaveBeenCalledWith(true);
        expect(jest.mocked(MoneyReportHeaderPrimaryAction).mock.calls.at(-1)?.[0].isDisabled).toBe(false);
    });

    it.each(['', CONST.REPORT.PRIMARY_ACTIONS.PAY] as const)('keeps feedback mounted without synthesizing the next action (%s)', (primaryAction) => {
        // Given approval feedback on a medium-width layout, where More fills the action row when it is alone
        mockIsMediumScreenWidth = true;
        mockSelectedTransactionIDs = [];
        mockFeedback = {id: 1, type: 'approved'};
        const view = render(
            <MoneyReportHeaderActions
                reportID="report1"
                primaryAction={primaryAction}
            />,
        );
        expect(jest.mocked(ReportHeaderPrimaryActionSlot).mock.calls.at(-1)?.[0].feedback).toBe(mockFeedback);
        expect(MoneyReportHeaderPrimaryAction).not.toHaveBeenCalled();
        expect(jest.mocked(MoneyReportHeaderSecondaryActions).mock.calls.at(-1)?.[0].primaryAction).toBe(primaryAction);
        // More must keep its compact width while feedback occupies the primary slot, even with no next action
        expect(jest.mocked(ReportSubmitToPopoverAnchor).mock.calls.at(-1)?.[0].wrapperStyle).toBeUndefined();

        // When feedback dismisses independently of the action button
        mockFeedback = undefined;
        view.rerender(
            <MoneyReportHeaderActions
                reportID="report1"
                primaryAction={primaryAction}
            />,
        );

        // Then More only fills the row if there is no next primary action
        expect(MoneyReportHeaderPrimaryAction).toHaveBeenCalledTimes(primaryAction ? 1 : 0);
        expect(jest.mocked(ReportSubmitToPopoverAnchor).mock.calls.at(-1)?.[0].wrapperStyle).toBe(primaryAction ? undefined : mockFullWidthStyle);
    });
});
