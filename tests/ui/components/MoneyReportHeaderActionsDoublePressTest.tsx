/** Protects the button that takes the place of a pressed report button from the second press of a double press. */
import {act, fireEvent, render, screen} from '@testing-library/react-native';

import MoneyReportHeaderActions from '@components/MoneyReportHeaderActions';
import type {MoneyReportHeaderPrimaryActionProps} from '@components/MoneyReportHeaderPrimaryAction/types';
import MockText from '@components/Text';

import CONST from '@src/CONST';

import React from 'react';

const mockOnPress = jest.fn<void, [string]>();

jest.mock('@components/MoneyReportTransactionThreadContext', () => ({
    useMoneyReportTransactionThread: () => ({transactionThreadReportID: 'thread1', isSingleExpenseTableView: false}),
}));
jest.mock('@components/Search/SearchContext', () => ({
    useSearchSelectionContext: () => ({selectedTransactionIDs: []}),
    useSearchSelectionActions: () => ({clearSelectedTransactions: jest.fn()}),
}));
jest.mock('@components/MoneyReportHeaderPrimaryAction', () => ({primaryAction}: MoneyReportHeaderPrimaryActionProps) => (
    <MockText
        sentryLabel="Account-Rules"
        onPress={() => mockOnPress(primaryAction)}
    >
        {primaryAction}
    </MockText>
));
jest.mock('@components/MoneyReportHeaderActions/MoneyReportHeaderSecondaryActions', () => () => null);
jest.mock('@components/PaymentAnimationsContext', () => ({usePaymentAnimationsContext: () => ({feedback: undefined})}));
jest.mock('@components/ReportSubmitToPopoverAnchor', () => ({
    ReportSubmitToPopoverAnchor: ({children}: {children: React.ReactNode}) => children,
}));
jest.mock('@hooks/useExportAgainModal', () => () => ({triggerExportOrConfirm: jest.fn()}));
jest.mock('@hooks/useOnyx', () => () => [undefined]);
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: false, isMediumScreenWidth: false}));
jest.mock('@hooks/useResponsiveLayoutOnWideRHP', () => () => ({shouldUseNarrowLayout: false}));
jest.mock('@hooks/useShouldDisplayButtonsInSeparateLine', () => () => false);

const {REMOVE_HOLD, SUBMIT} = CONST.REPORT.PRIMARY_ACTIONS;

const getHeader = (primaryAction: typeof REMOVE_HOLD | typeof SUBMIT) => (
    <MoneyReportHeaderActions
        reportID="report1"
        primaryAction={primaryAction}
    />
);

describe('MoneyReportHeaderActions double press', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        mockOnPress.mockClear();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('does not submit the report when the second press of a double press on Remove hold lands on Submit', () => {
        // Given a report whose only expense is on hold, so its main button is Remove hold
        const {rerender} = render(getHeader(REMOVE_HOLD));

        // When the user presses it, Submit takes its place, and the second press comes 300 ms later
        fireEvent.press(screen.getByText(REMOVE_HOLD));
        rerender(getHeader(SUBMIT));
        act(() => {
            jest.advanceTimersByTime(300);
        });
        fireEvent.press(screen.getByText(SUBMIT));

        // Then only the hold is removed, because the user never meant to submit
        expect(mockOnPress.mock.calls).toEqual([[REMOVE_HOLD]]);
    });

    it('submits the report once the user has had time to see the new button', () => {
        // Given a report whose Remove hold button was just replaced by Submit
        const {rerender} = render(getHeader(REMOVE_HOLD));
        rerender(getHeader(SUBMIT));

        // When the user presses Submit after the double press time has passed
        act(() => {
            jest.advanceTimersByTime(CONST.DOUBLE_PRESS_GUARD_MS);
        });
        fireEvent.press(screen.getByText(SUBMIT));

        // Then the press works, because it was meant for Submit
        expect(mockOnPress.mock.calls).toEqual([[SUBMIT]]);
    });

    it('accepts a press right after the report opens', () => {
        // Given a report that opens with Submit as its first main button
        render(getHeader(SUBMIT));

        // When the user presses it right away
        fireEvent.press(screen.getByText(SUBMIT));

        // Then the press works, because no other button was there before
        expect(mockOnPress.mock.calls).toEqual([[SUBMIT]]);
    });
});
