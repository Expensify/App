/** Covers leaving a report that is deleted together with its last expense, so the user never lands on the "Not here" page. */
import getCentralPaneReportID from '@libs/Navigation/helpers/getCentralPaneReportID';
import Navigation from '@libs/Navigation/Navigation';
import {navigateBackOnDeleteTransaction} from '@libs/ReportUtils';

import {navigateAwayFromDeletedLastExpenseReport} from '@userActions/IOU/DeleteMoneyRequest';
import {setDeleteTransactionNavigateBackUrl} from '@userActions/Report';

import ROUTES from '@src/ROUTES';
import type {Report, Transaction} from '@src/types/onyx';

import createMock from '../../utils/createMock';

jest.mock('@libs/Navigation/helpers/getCentralPaneReportID', () => jest.fn());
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

describe('navigateAwayFromDeletedLastExpenseReport', () => {
    let dismissModalSpy: jest.SpyInstance;
    let superWideRHPReportIDSpy: jest.SpyInstance;

    beforeEach(() => {
        jest.clearAllMocks();
        dismissModalSpy = jest.spyOn(Navigation, 'dismissModal').mockImplementation(() => {});
        superWideRHPReportIDSpy = jest.spyOn(Navigation, 'getTopmostSuperWideRHPReportID').mockReturnValue(undefined);
        jest.mocked(getCentralPaneReportID).mockReturnValue(undefined);
    });
    afterEach(() => jest.restoreAllMocks());

    it('closes the RHP when the super wide RHP shows the deleted report', () => {
        // Given the report losing its last expense is shown in the super wide RHP under the expense
        superWideRHPReportIDSpy.mockReturnValue(report.reportID);

        // When deleting its only expense
        const didNavigate = navigateAwayFromDeletedLastExpenseReport(report, [transaction]);

        // Then the RHP closes so the deleted report is never shown again
        expect(didNavigate).toBe(true);
        expect(dismissModalSpy).toHaveBeenCalledTimes(1);
        expect(navigateBackOnDeleteTransaction).not.toHaveBeenCalled();
    });

    it('goes to the chat when the active Inbox tab shows the deleted report', () => {
        // Given the report losing its last expense is the central pane report of the active Inbox tab
        jest.mocked(getCentralPaneReportID).mockReturnValue(report.reportID);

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
        superWideRHPReportIDSpy.mockReturnValue(report.reportID);
        jest.mocked(getCentralPaneReportID).mockReturnValue(report.reportID);

        // When deleting an expense
        const didNavigate = navigateAwayFromDeletedLastExpenseReport(report, transactions);

        // Then the caller keeps its own navigation
        expect(didNavigate).toBe(false);
        expect(dismissModalSpy).not.toHaveBeenCalled();
        expect(navigateBackOnDeleteTransaction).not.toHaveBeenCalled();
    });

    it.each([undefined, {reportID: '10'}, report])('keeps the normal navigation when the report is missing data or not shown', (iouReport) => {
        // Given the report has no chat to go to, or neither the super wide RHP nor the active Inbox tab shows it
        superWideRHPReportIDSpy.mockReturnValue('99');
        jest.mocked(getCentralPaneReportID).mockReturnValue('98');

        // When deleting its only expense
        const didNavigate = navigateAwayFromDeletedLastExpenseReport(iouReport, [transaction]);

        // Then the caller keeps its own navigation
        expect(didNavigate).toBe(false);
        expect(dismissModalSpy).not.toHaveBeenCalled();
        expect(navigateBackOnDeleteTransaction).not.toHaveBeenCalled();
    });
});
