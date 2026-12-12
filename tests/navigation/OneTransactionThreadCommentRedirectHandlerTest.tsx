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

// Whether the linked comment is stored under the expense's transaction thread rather than the report itself
let mockIsThreadComment = true;
const mockThreadLookups: Array<string | undefined> = [];

jest.mock('@hooks/useLinkedCommentTransactionThreadReportID', () => ({
    __esModule: true,
    default: (reportID: string | undefined, reportActionID: string | undefined) => {
        mockThreadLookups.push(reportActionID);
        return mockIsThreadComment && reportID === EXPENSE_REPORT_ID && reportActionID === THREAD_COMMENT_ID ? THREAD_REPORT_ID : undefined;
    },
}));

let mockRouteName: string = SCREENS.RIGHT_MODAL.SEARCH_REPORT;
let mockRouteParams: {reportID: string; reportActionID?: string; backTo: string; anchorTransactionID?: string} = {
    reportID: EXPENSE_REPORT_ID,
    reportActionID: THREAD_COMMENT_ID,
    backTo: BACK_TO,
};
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
        mockThreadLookups.length = 0;
        mockIsViewPreferenceLoading = false;
        mockIsThreadComment = true;
        mockRouteName = SCREENS.RIGHT_MODAL.SEARCH_REPORT;
        mockRouteParams = {reportID: EXPENSE_REPORT_ID, reportActionID: THREAD_COMMENT_ID, backTo: BACK_TO};
        mockIsFocused = true;
    });

    it('opens a thread comment linked on a one-expense report from Spend > Expenses in its thread when the report is a table', () => {
        // Given a Spend > Expenses route of the one-expense report that links a comment of its transaction thread, with the
        // expense as the anchor of the previous/next arrows
        mockRouteParams = {...mockRouteParams, anchorTransactionID: ANCHOR_TRANSACTION_ID};

        // When the report is shown as a table, which lists only the report's own comments
        render(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable
                hasOneExpense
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
            />,
        );

        // Then the thread replaces the report in the right-hand panel, like a table row opens it
        expect(mockMarkReportRHPWidth).toHaveBeenCalledWith(THREAD_REPORT_ID, 'wide');
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: THREAD_REPORT_ID, reportActionID: THREAD_COMMENT_ID, backTo: BACK_TO}), {forceReplace: true});
    });

    it('opens a thread comment linked on the report in its thread when the link is opened after more expenses joined the report', () => {
        // Given a link made while the report had one expense, which pairs the report with a comment of that expense's thread

        // When it is opened after another expense joined the report, so the report lists its expenses in a table
        render(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable
                hasOneExpense={false}
            />,
        );

        // Then the thread's route replaces the report's, so the comment is still shown and highlighted
        expect(mockMarkReportRHPWidth).toHaveBeenCalledWith(THREAD_REPORT_ID, 'wide');
        expect(mockNavigate).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: THREAD_REPORT_ID, reportActionID: THREAD_COMMENT_ID, backTo: BACK_TO}), {forceReplace: true});
        expect(mockSetParams).not.toHaveBeenCalled();
    });

    it('keeps the user on the report and drops the link when an expense is added while the report shows the comment inline', () => {
        // Given a one-expense report that shows the linked comment of its transaction thread inline
        const {rerender} = render(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable={false}
                hasOneExpense
            />,
        );

        // When an expense is added from this screen, so the report lists its expenses in a table
        rerender(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable
                hasOneExpense={false}
            />,
        );

        // Then the user stays on the report they added to, and the link is dropped so the report's pages aren't anchored
        // on a comment they can't hold
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockSetParams).toHaveBeenCalledTimes(1);
        expect(mockSetParams).toHaveBeenCalledWith({reportActionID: undefined}, ROUTE_KEY, NAVIGATOR_KEY);
    });

    it('opens the thread when the table is chosen after the report showed the comment inline', () => {
        // Given a one-expense report that shows the linked comment of its transaction thread inline
        const {rerender} = render(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable={false}
                hasOneExpense
            />,
        );

        // When the user switches the report to the table, which lists only the report's own comments
        rerender(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable
                hasOneExpense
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
            />,
        );

        // Then the comment stays on the report, which shows and highlights it
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockSetParams).not.toHaveBeenCalled();
    });

    it('keeps a report in the central pane and reads nothing', () => {
        // Given a report route in the central pane that links a comment of the transaction thread, which pressing a parent
        // comment never creates there
        mockRouteName = SCREENS.REPORT;

        // When the report is shown as a table
        render(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable
                hasOneExpense
            />,
        );

        // Then the route is kept and the thread isn't looked up
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockThreadLookups.every((reportActionID) => reportActionID === undefined)).toBe(true);
    });

    it('waits while the saved view is still loading', () => {
        // Given the saved view hasn't loaded yet, so it isn't known whether the report shows the thread inline
        mockIsViewPreferenceLoading = true;

        // When the report is rendered with a thread comment linked
        render(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable
                hasOneExpense
            />,
        );

        // Then the route is kept and the thread isn't looked up, so a report that turns out to show the thread inline isn't sent away
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockThreadLookups.every((reportActionID) => reportActionID === undefined)).toBe(true);
    });

    it("keeps a link to one of the report's own comments", () => {
        // Given a link to a comment that isn't in one of the report's expense threads
        mockIsThreadComment = false;

        // When the report is shown as a table
        render(
            <OneTransactionThreadCommentRedirectHandler
                isReportShownAsTable
                hasOneExpense={false}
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
            />,
        );

        // Then nothing navigates and the thread isn't looked up, because no thread comment has to be shown elsewhere
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockSetParams).not.toHaveBeenCalled();
        expect(mockThreadLookups.every((reportActionID) => reportActionID === undefined)).toBe(true);
    });
});
