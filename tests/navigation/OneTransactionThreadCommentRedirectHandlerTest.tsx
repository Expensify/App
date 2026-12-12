import {render} from '@testing-library/react-native';

import OneTransactionThreadCommentRedirectHandler from '@components/MoneyRequestReportView/OneTransactionThreadCommentRedirectHandler';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {ReportAction} from '@src/types/onyx';

import type * as NativeNavigation from '@react-navigation/native';

import React from 'react';

const EXPENSE_REPORT_ID = '54321';
const THREAD_REPORT_ID = '12345';
const THREAD_COMMENT_ID = '777';
const BACK_TO = 'search';
const ANCHOR_TRANSACTION_ID = '888';

const mockNavigate = jest.fn();
const mockMarkReportRHPWidth = jest.fn();

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        navigate: (...args: unknown[]) => {
            mockNavigate(...args);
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

let mockShouldUseSingleExpenseTableView = true;
let mockIsViewPreferenceLoading = false;

jest.mock('@hooks/useSingleExpenseReportView', () => ({
    __esModule: true,
    default: () => ({shouldUseSingleExpenseTableView: mockShouldUseSingleExpenseTableView, isLoading: mockIsViewPreferenceLoading}),
}));

const mockOneTransactionThreadReportIDCalls: Array<string | undefined> = [];

jest.mock('@hooks/useOneTransactionThreadReportID', () => ({
    __esModule: true,
    default: (reportID: string | undefined) => {
        mockOneTransactionThreadReportIDCalls.push(reportID);
        return reportID === EXPENSE_REPORT_ID ? THREAD_REPORT_ID : undefined;
    },
}));

// The comments stored in the expense's transaction thread, by ID
let mockThreadComments: Record<string, ReportAction> = {};

jest.mock('@hooks/useReportAction', () => ({
    __esModule: true,
    default: (reportID: string | undefined, reportActionID: string | undefined) => (reportID === THREAD_REPORT_ID && reportActionID ? mockThreadComments[reportActionID] : undefined),
}));

let mockRouteName: string = SCREENS.RIGHT_MODAL.SEARCH_REPORT;
let mockRouteParams: {reportID: string; backTo: string; anchorTransactionID?: string} = {reportID: EXPENSE_REPORT_ID, backTo: BACK_TO};
let mockIsFocused = true;

jest.mock('@react-navigation/native', () => {
    const actual = jest.requireActual<typeof NativeNavigation>('@react-navigation/native');
    return {
        ...actual,
        useRoute: () => ({name: mockRouteName, params: mockRouteParams}),
        useIsFocused: () => mockIsFocused,
    };
});

function createThreadComment(): ReportAction {
    return {
        reportActionID: THREAD_COMMENT_ID,
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        created: '2026-12-07 10:00:00.000',
    };
}

describe('OneTransactionThreadCommentRedirectHandler', () => {
    beforeEach(() => {
        mockNavigate.mockClear();
        mockMarkReportRHPWidth.mockClear();
        mockOneTransactionThreadReportIDCalls.length = 0;
        mockShouldUseSingleExpenseTableView = true;
        mockIsViewPreferenceLoading = false;
        mockRouteName = SCREENS.RIGHT_MODAL.SEARCH_REPORT;
        mockRouteParams = {reportID: EXPENSE_REPORT_ID, backTo: BACK_TO};
        mockIsFocused = true;
        mockThreadComments = {[THREAD_COMMENT_ID]: createThreadComment()};
    });

    it('opens a thread comment linked on a one-expense report from Spend > Expenses in its thread when the report is a table', () => {
        // Given the table view, which lists only the report's own comments
        // And a Spend > Expenses route of the one-expense report that links a comment of its transaction thread, with the
        // expense as the anchor of the previous/next arrows
        mockRouteParams = {reportID: EXPENSE_REPORT_ID, backTo: BACK_TO, anchorTransactionID: ANCHOR_TRANSACTION_ID};

        // When the table is rendered
        render(
            <OneTransactionThreadCommentRedirectHandler
                reportID={EXPENSE_REPORT_ID}
                reportActionID={THREAD_COMMENT_ID}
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
    });

    it('opens a thread comment linked on a one-expense report from Spend > Reports in its thread when the report is a table', () => {
        // Given the table view and a Spend > Reports route of the one-expense report that links a comment of its transaction thread
        mockRouteName = SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT;

        // When the table is rendered
        render(
            <OneTransactionThreadCommentRedirectHandler
                reportID={EXPENSE_REPORT_ID}
                reportActionID={THREAD_COMMENT_ID}
            />,
        );

        // Then the thread opens in the RHP the report is in, like a table row, rather than as a report in the central pane
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: THREAD_REPORT_ID, reportActionID: THREAD_COMMENT_ID, backTo: BACK_TO}), {forceReplace: true});
    });

    it('opens a thread comment linked on a one-expense report in the right-hand panel opened from a chat in its thread', () => {
        // Given the table view and the report's right-hand panel route that links a comment of its transaction thread
        mockRouteName = SCREENS.RIGHT_MODAL.EXPENSE_REPORT;

        // When the table is rendered
        render(
            <OneTransactionThreadCommentRedirectHandler
                reportID={EXPENSE_REPORT_ID}
                reportActionID={THREAD_COMMENT_ID}
            />,
        );

        // Then the thread replaces the report in the right-hand panel, like a table row opens it
        expect(mockMarkReportRHPWidth).toHaveBeenCalledWith(THREAD_REPORT_ID, 'wide');
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: THREAD_REPORT_ID, reportActionID: THREAD_COMMENT_ID, backTo: BACK_TO}), {forceReplace: true});
    });

    it('keeps a report in the central pane and reads nothing', () => {
        // Given the table view and a report route in the central pane that links a comment of the transaction thread,
        // which pressing a parent comment never creates there
        mockRouteName = SCREENS.REPORT;

        // When the table is rendered
        render(
            <OneTransactionThreadCommentRedirectHandler
                reportID={EXPENSE_REPORT_ID}
                reportActionID={THREAD_COMMENT_ID}
            />,
        );

        // Then the route is kept and the thread isn't looked up
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockOneTransactionThreadReportIDCalls.every((reportID) => reportID === undefined)).toBe(true);
    });

    it('keeps the route and reads nothing in the expense view', () => {
        // Given the expense view, where the one-expense report shows its transaction thread's comments inline
        mockShouldUseSingleExpenseTableView = false;

        // When the report is rendered with a thread comment linked
        render(
            <OneTransactionThreadCommentRedirectHandler
                reportID={EXPENSE_REPORT_ID}
                reportActionID={THREAD_COMMENT_ID}
            />,
        );

        // Then the comment stays on the report, which shows and highlights it, and the thread isn't looked up
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockOneTransactionThreadReportIDCalls.every((reportID) => reportID === undefined)).toBe(true);
    });

    it('waits while the saved view is still loading', () => {
        // Given the saved view hasn't loaded yet, so it isn't known whether the report shows the thread inline
        mockIsViewPreferenceLoading = true;

        // When the report is rendered with a thread comment linked
        render(
            <OneTransactionThreadCommentRedirectHandler
                reportID={EXPENSE_REPORT_ID}
                reportActionID={THREAD_COMMENT_ID}
            />,
        );

        // Then the route is kept, so a report that turns out to show the thread inline isn't sent away
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    it("keeps a link to one of the report's own comments", () => {
        // Given the table view and a link to a comment that isn't in the transaction thread
        mockThreadComments = {};

        // When the table is rendered
        render(
            <OneTransactionThreadCommentRedirectHandler
                reportID={EXPENSE_REPORT_ID}
                reportActionID={THREAD_COMMENT_ID}
            />,
        );

        // Then the route is kept, because the table lists the report's own comments
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('does nothing while the report screen is not focused', () => {
        // Given the table view and a thread comment linked on a report screen that isn't the focused one
        mockIsFocused = false;

        // When the table is rendered
        render(
            <OneTransactionThreadCommentRedirectHandler
                reportID={EXPENSE_REPORT_ID}
                reportActionID={THREAD_COMMENT_ID}
            />,
        );

        // Then nothing navigates, so a screen below the focused one doesn't replace the route on top
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('does nothing when no comment is linked', () => {
        // Given the table view and a report route without a linked comment

        // When the table is rendered
        render(
            <OneTransactionThreadCommentRedirectHandler
                reportID={EXPENSE_REPORT_ID}
                reportActionID={undefined}
            />,
        );

        // Then nothing navigates and the thread isn't looked up
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockOneTransactionThreadReportIDCalls.every((reportID) => reportID === undefined)).toBe(true);
    });
});
