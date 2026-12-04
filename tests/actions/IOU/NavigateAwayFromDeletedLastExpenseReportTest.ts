/** Covers leaving a report that is deleted together with its last expense, so the user never lands on the "Not here" page. */
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import {navigateBackOnDeleteTransaction} from '@libs/ReportUtils';

import {navigateAwayFromDeletedLastExpenseReport} from '@userActions/IOU/DeleteMoneyRequest';
import {setDeleteTransactionNavigateBackUrl} from '@userActions/Report';

import NAVIGATORS from '@src/NAVIGATORS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Report, Transaction} from '@src/types/onyx';

import createMock from '../../utils/createMock';

jest.mock('@libs/ReportUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/ReportUtils'),
    navigateBackOnDeleteTransaction: jest.fn(),
}));
jest.mock('@userActions/Report', () => ({
    ...jest.requireActual<Record<string, unknown>>('@userActions/Report'),
    setDeleteTransactionNavigateBackUrl: jest.fn(),
}));

const report: Report = {reportID: '10', chatReportID: '20'};
const transaction = createMock<Transaction>({transactionID: '30', reportID: '10'});
const CHAT_ROUTE = ROUTES.REPORT_WITH_ID.getRoute('20');

function setReportScreens(superWideReportID?: string, centralReportID?: string, superWideScreen: string = SCREENS.RIGHT_MODAL.EXPENSE_REPORT) {
    jest.spyOn(navigationRef, 'getRootState').mockReturnValue(
        createMock<ReturnType<typeof navigationRef.getRootState>>({
            routes: [
                {name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR, state: {routes: [{name: SCREENS.REPORT, params: {reportID: centralReportID}}]}},
                {
                    name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR,
                    state: {
                        routes: [
                            ...(superWideReportID ? [{name: superWideScreen, params: {reportID: superWideReportID}}] : []),
                            {name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, params: {reportID: '30'}},
                        ],
                    },
                },
            ],
        }),
    );
}

describe('navigateAwayFromDeletedLastExpenseReport', () => {
    let dismissModalSpy: jest.SpyInstance;

    beforeEach(() => {
        jest.clearAllMocks();
        dismissModalSpy = jest.spyOn(Navigation, 'dismissModal').mockImplementation(() => {});
    });
    afterEach(() => jest.restoreAllMocks());

    it.each([SCREENS.RIGHT_MODAL.EXPENSE_REPORT, SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT])('closes the RHP when %s shows the deleted report', (superWideScreen) => {
        // Given the report losing its last expense is shown in the super wide RHP under the expense
        setReportScreens(report.reportID, '99', superWideScreen);

        // When deleting its only expense
        const didNavigate = navigateAwayFromDeletedLastExpenseReport(report, [transaction]);

        // Then the RHP closes so the deleted report is never shown again
        expect(didNavigate).toBe(true);
        expect(dismissModalSpy).toHaveBeenCalledTimes(1);
        expect(navigateBackOnDeleteTransaction).not.toHaveBeenCalled();
    });

    it('goes to the chat when the central pane shows the deleted report', () => {
        // Given the report losing its last expense is the central pane report under the expense
        setReportScreens(undefined, report.reportID);

        // When deleting its only expense
        const didNavigate = navigateAwayFromDeletedLastExpenseReport(report, [transaction]);

        // Then the app goes to the report's chat instead of back to the deleted report
        expect(didNavigate).toBe(true);
        expect(setDeleteTransactionNavigateBackUrl).toHaveBeenCalledWith(CHAT_ROUTE);
        expect(navigateBackOnDeleteTransaction).toHaveBeenCalledWith(CHAT_ROUTE);
        expect(dismissModalSpy).not.toHaveBeenCalled();
    });

    it.each([{transactions: []}, {transactions: [transaction, {...transaction, transactionID: '31'}]}])('keeps the normal navigation when the report keeps existing', ({transactions}) => {
        // Given the report is shown but does not lose its last expense
        setReportScreens(report.reportID);

        // When deleting an expense
        const didNavigate = navigateAwayFromDeletedLastExpenseReport(report, transactions);

        // Then the caller keeps its own navigation
        expect(didNavigate).toBe(false);
        expect(dismissModalSpy).not.toHaveBeenCalled();
        expect(navigateBackOnDeleteTransaction).not.toHaveBeenCalled();
    });

    it.each([undefined, {reportID: '10'}, report])('keeps the normal navigation when the report is missing data or not shown', (iouReport) => {
        // Given the report has no chat to go to, or neither screen shows it
        setReportScreens('99', '98');

        // When deleting its only expense
        const didNavigate = navigateAwayFromDeletedLastExpenseReport(iouReport, [transaction]);

        // Then the caller keeps its own navigation
        expect(didNavigate).toBe(false);
        expect(dismissModalSpy).not.toHaveBeenCalled();
        expect(navigateBackOnDeleteTransaction).not.toHaveBeenCalled();
    });
});
