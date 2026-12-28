import {render} from '@testing-library/react-native';

import OneTransactionThreadCommentRedirectHandler from '@components/MoneyRequestReportView/OneTransactionThreadCommentRedirectHandler';

import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type * as NativeNavigation from '@react-navigation/native';

import React from 'react';

const EXPENSE_REPORT_ID = '54321';
const THREAD_REPORT_ID = '12345';
const THREAD_COMMENT_ID = '777';
const BACK_TO = 'search';
const ANCHOR_TRANSACTION_ID = '888';
const ROUTE_KEY = 'report-route-key';
const NAVIGATOR_KEY = 'right-modal-navigator-key';

const mockNavigate = jest.fn();
const mockSetParams = jest.fn();
const mockMarkReportRHPWidth = jest.fn();

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        navigate: (...args: unknown[]) => {
            mockNavigate(...args);
        },
        setParams: (...args: unknown[]) => {
            mockSetParams(...args);
        },
    },
}));

jest.mock('@components/WideRHPContextProvider', () => ({
    useWideRHPActions: () => ({
        markReportRHPWidth: (...args: unknown[]) => {
            mockMarkReportRHPWidth(...args);
        },
    }),
}));

let mockIsViewPreferenceLoading = false;

jest.mock('@hooks/useSingleExpenseReportView', () => ({
    __esModule: true,
    default: () => ({isLoading: mockIsViewPreferenceLoading}),
}));

let mockRouteName: string = SCREENS.RIGHT_MODAL.SEARCH_REPORT;
// The route navigateToLinkedReportAction leaves on a one-expense report: the comment and the expense thread holding it
const THREAD_COMMENT_ROUTE_PARAMS = {reportID: EXPENSE_REPORT_ID, reportActionID: THREAD_COMMENT_ID, transactionThreadReportID: THREAD_REPORT_ID, backTo: BACK_TO};
let mockRouteParams: {reportID: string; reportActionID?: string; transactionThreadReportID?: string; backTo: string; anchorTransactionID?: string} = THREAD_COMMENT_ROUTE_PARAMS;
let mockIsFocused = true;

jest.mock('@react-navigation/native', () => {
    const actual = jest.requireActual<typeof NativeNavigation>('@react-navigation/native');
    return {
        ...actual,
        useRoute: () => ({key: ROUTE_KEY, name: mockRouteName, params: mockRouteParams}),
        useIsFocused: () => mockIsFocused,
        useNavigation: () => ({getState: () => ({key: NAVIGATOR_KEY})}),
    };
});

describe('OneTransactionThreadCommentRedirectHandler', () => {
    beforeEach(() => {
        mockNavigate.mockClear();
        mockSetParams.mockClear();
        mockMarkReportRHPWidth.mockClear();
        mockIsViewPreferenceLoading = false;
        mockRouteName = SCREENS.RIGHT_MODAL.SEARCH_REPORT;
        mockRouteParams = THREAD_COMMENT_ROUTE_PARAMS;
        mockIsFocused = true;
    });

    it('opens a thread comment linked on a one-expense report from Spend > Expenses in its thread when the report is a table', () => {
        // Given a Spend > Expenses route linking a thread comment, with the expense anchoring the previous/next arrows
        mockRouteParams = {...mockRouteParams, anchorTransactionID: ANCHOR_TRANSACTION_ID};

        // When the report is shown as a table, which lists only the report's own comments
        render(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable
                hasOneExpense
                hasPendingAddedExpense={false}
            />,
        );

        // Then the route is replaced with the thread's route, the same one a table row opens, so the comment is shown there
        // And the thread keeps the anchor, so it shows the same previous/next arrows
        expect(mockMarkReportRHPWidth).toHaveBeenCalledWith(THREAD_REPORT_ID, 'wide');
        expect(mockNavigate).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith(
            ROUTES.SEARCH_REPORT.getRoute({reportID: THREAD_REPORT_ID, reportActionID: THREAD_COMMENT_ID, backTo: BACK_TO, anchorTransactionID: ANCHOR_TRANSACTION_ID}),
            {forceReplace: true},
        );
        expect(mockSetParams).not.toHaveBeenCalled();
    });

    it('opens a thread comment linked on a one-expense report from Spend > Reports in its thread when the report is a table', () => {
        // Given a Spend > Reports route of the one-expense report that links a comment of its transaction thread
        mockRouteName = SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT;

        // When the report is shown as a table
        render(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable
                hasOneExpense
                hasPendingAddedExpense={false}
            />,
        );

        // Then the thread opens in the RHP the report is in, like a table row, rather than as a report in the central pane
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: THREAD_REPORT_ID, reportActionID: THREAD_COMMENT_ID, backTo: BACK_TO}), {forceReplace: true});
    });

    it('opens a thread comment linked on a one-expense report in the right-hand panel opened from a chat in its thread', () => {
        // Given the report's right-hand panel route that links a comment of its transaction thread
        mockRouteName = SCREENS.RIGHT_MODAL.EXPENSE_REPORT;

        // When the report is shown as a table
        render(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable
                hasOneExpense
                hasPendingAddedExpense={false}
            />,
        );

        // Then the thread replaces the report in the right-hand panel, like a table row opens it
        expect(mockMarkReportRHPWidth).toHaveBeenCalledWith(THREAD_REPORT_ID, 'wide');
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: THREAD_REPORT_ID, reportActionID: THREAD_COMMENT_ID, backTo: BACK_TO}), {forceReplace: true});
    });

    it('opens a thread comment linked on the report in its thread when the link is opened after more expenses joined the report', () => {
        // Given a link made while the report had one expense, which names the comment and the expense thread holding it,
        // so nothing about the thread has to be loaded, as in a browser that never opened it

        // When it is opened after another expense joined the report, so the report lists its expenses in a table
        render(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable
                hasOneExpense={false}
                hasPendingAddedExpense={false}
            />,
        );

        // Then the thread's route replaces the report's, so the comment is still shown and highlighted
        expect(mockMarkReportRHPWidth).toHaveBeenCalledWith(THREAD_REPORT_ID, 'wide');
        expect(mockNavigate).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: THREAD_REPORT_ID, reportActionID: THREAD_COMMENT_ID, backTo: BACK_TO}), {forceReplace: true});
        expect(mockSetParams).not.toHaveBeenCalled();
    });

    it('keeps the user on the report and drops the link when the user leaves it to add an expense', () => {
        // Given a one-expense report that shows the linked comment of its transaction thread inline
        const {rerender} = render(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable={false}
                hasOneExpense
                hasPendingAddedExpense={false}
            />,
        );

        // When the user leaves it to add an expense, so the report lists its expenses in a table when they come back
        mockIsFocused = false;
        rerender(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable={false}
                hasOneExpense
                hasPendingAddedExpense={false}
            />,
        );
        rerender(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable
                hasOneExpense={false}
                hasPendingAddedExpense={false}
            />,
        );
        mockIsFocused = true;
        rerender(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable
                hasOneExpense={false}
                hasPendingAddedExpense={false}
            />,
        );

        // Then the user stays on the report and the link is dropped, since a thread comment can't anchor the report's pages
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockSetParams).toHaveBeenCalledTimes(1);
        expect(mockSetParams).toHaveBeenCalledWith({reportActionID: undefined, transactionThreadReportID: undefined}, ROUTE_KEY, NAVIGATOR_KEY);
    });

    it('keeps the user on the report and drops the link when an expense is duplicated on it', () => {
        // Given a one-expense report that shows the linked comment of its transaction thread inline
        const {rerender} = render(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable={false}
                hasOneExpense
                hasPendingAddedExpense={false}
            />,
        );

        // When the user duplicates the expense from the report, so it lists both in a table while the copy is being added
        rerender(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable
                hasOneExpense={false}
                hasPendingAddedExpense
            />,
        );

        // Then the user stays on the report and the link is dropped, because the expense was added here
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockSetParams).toHaveBeenCalledWith({reportActionID: undefined, transactionThreadReportID: undefined}, ROUTE_KEY, NAVIGATOR_KEY);
    });

    it('opens the thread when the link is opened on a report whose expense added on this device is still pending', () => {
        // Given an expense added to the report earlier on this device that the server hasn't confirmed yet, as when it was
        // created offline

        // When the link is opened, so the report lists its expenses in a table without having shown the comment inline
        render(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable
                hasOneExpense={false}
                hasPendingAddedExpense
            />,
        );

        // Then the thread's route replaces the report's, because the expense wasn't added while this screen showed the comment
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: THREAD_REPORT_ID, reportActionID: THREAD_COMMENT_ID, backTo: BACK_TO}), {forceReplace: true});
        expect(mockSetParams).not.toHaveBeenCalled();
    });

    it('opens the thread when a report cached with one expense loads with more', () => {
        // Given the link is opened in a browser that cached the report while it had one expense, so before the report
        // loads it shows that expense and the comment inline
        const {rerender} = render(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable={false}
                hasOneExpense
                hasPendingAddedExpense={false}
            />,
        );

        // When the report loads with the expense that joined it since, while the user stays on it, so it lists its expenses in a table
        rerender(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable
                hasOneExpense={false}
                hasPendingAddedExpense={false}
            />,
        );

        // Then the thread's route replaces the report's, because the user didn't leave the report to add an expense
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: THREAD_REPORT_ID, reportActionID: THREAD_COMMENT_ID, backTo: BACK_TO}), {forceReplace: true});
        expect(mockSetParams).not.toHaveBeenCalled();
    });

    it('opens the thread when the table is chosen after the report showed the comment inline', () => {
        // Given a one-expense report that shows the linked comment of its transaction thread inline
        const {rerender} = render(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable={false}
                hasOneExpense
                hasPendingAddedExpense={false}
            />,
        );

        // When the user switches the report to the table, which lists only the report's own comments
        rerender(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable
                hasOneExpense
                hasPendingAddedExpense={false}
            />,
        );

        // Then the thread's route replaces the report's, so the comment stays visible
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: THREAD_REPORT_ID, reportActionID: THREAD_COMMENT_ID, backTo: BACK_TO}), {forceReplace: true});
        expect(mockSetParams).not.toHaveBeenCalled();
    });

    it('keeps the route while the report shows the comment inline', () => {
        // Given a one-expense report that shows its transaction thread's comments inline

        // When it is rendered with a comment of that thread linked
        render(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable={false}
                hasOneExpense
                hasPendingAddedExpense={false}
            />,
        );

        // Then the comment stays on the report, which shows and highlights it
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockSetParams).not.toHaveBeenCalled();
    });

    it('keeps a report in the central pane', () => {
        // Given a central pane report route linking a thread comment, which only the RHP creates
        mockRouteName = SCREENS.REPORT;

        // When the report is shown as a table
        render(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable
                hasOneExpense
                hasPendingAddedExpense={false}
            />,
        );

        // Then the route is kept
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockSetParams).not.toHaveBeenCalled();
    });

    it('waits while the saved view is still loading', () => {
        // Given the saved view hasn't loaded yet, so it isn't known whether the report shows the thread inline
        mockIsViewPreferenceLoading = true;

        // When the report is rendered with a thread comment linked
        render(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable
                hasOneExpense
                hasPendingAddedExpense={false}
            />,
        );

        // Then the route is kept, so a report that turns out to show the thread inline isn't sent away
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockSetParams).not.toHaveBeenCalled();
    });

    it("keeps a link to one of the report's own comments", () => {
        // Given a link to a comment that isn't in one of the report's expense threads, so the route names no thread
        mockRouteParams = {reportID: EXPENSE_REPORT_ID, reportActionID: THREAD_COMMENT_ID, backTo: BACK_TO};

        // When the report is shown as a table
        render(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable
                hasOneExpense={false}
                hasPendingAddedExpense={false}
            />,
        );

        // Then the route is kept, because the table lists the report's own comments
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockSetParams).not.toHaveBeenCalled();
    });

    it('does nothing while the report screen is not focused', () => {
        // Given a thread comment linked on a report screen that isn't the focused one
        mockIsFocused = false;

        // When the report is shown as a table
        render(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable
                hasOneExpense
                hasPendingAddedExpense={false}
            />,
        );

        // Then nothing navigates, so a screen below the focused one doesn't replace the route on top
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('does nothing when no comment is linked', () => {
        // Given a report route without a linked comment, as when the report is opened from Spend or a chat
        mockRouteParams = {reportID: EXPENSE_REPORT_ID, backTo: BACK_TO};

        // When the report is shown as a table
        render(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable
                hasOneExpense
                hasPendingAddedExpense={false}
            />,
        );

        // Then nothing navigates, because no thread comment has to be shown elsewhere
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockSetParams).not.toHaveBeenCalled();
    });
});
