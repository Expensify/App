/** Regression coverage for locating reports removed with their last expense. */
import {navigationRef} from '@libs/Navigation/Navigation';
import {getLastExpenseReportLocation} from '@libs/ReportUtils';

import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';
import type {Report, Transaction} from '@src/types/onyx';

import createMock from '../utils/createMock';

const report: Report = {reportID: '10', chatReportID: '20'};
const transaction = createMock<Transaction>({transactionID: '30', reportID: '10'});

function setReportPanes(superWideReportID?: string, centralReportID?: string, screen: string = SCREENS.RIGHT_MODAL.EXPENSE_REPORT) {
    jest.spyOn(navigationRef, 'getRootState').mockReturnValue(
        createMock<ReturnType<typeof navigationRef.getRootState>>({
            routes: [
                {name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR, state: {routes: [{name: SCREENS.REPORT, params: {reportID: centralReportID}}]}},
                {
                    name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR,
                    state: {
                        routes: [
                            {name: screen, params: {reportID: superWideReportID}},
                            {name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, params: {reportID: '30'}},
                            {name: SCREENS.RIGHT_MODAL.REPORT_DETAILS},
                        ],
                    },
                },
            ],
        }),
    );
}

describe('getLastExpenseReportLocation', () => {
    beforeEach(() => setReportPanes());
    afterEach(() => jest.restoreAllMocks());

    it.each([
        {location: 'superWideRHP', screen: SCREENS.RIGHT_MODAL.EXPENSE_REPORT},
        {location: 'superWideRHP', screen: SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT},
        {location: 'centralPane', screen: SCREENS.RIGHT_MODAL.EXPENSE_REPORT},
    ])('locates the disappearing report in $location with $screen', ({location, screen}) => {
        // Given the report under the expense is visible in one of the two report panes
        if (location === 'superWideRHP') {
            setReportPanes(report.reportID, '99', screen);
        } else {
            setReportPanes('99', report.reportID, screen);
        }

        // When deleting its only transaction
        const result = getLastExpenseReportLocation(report, [transaction]);

        // Then only the pane displaying the deleted report is selected for navigation
        expect(result).toEqual({isReportInSuperWideRHP: location === 'superWideRHP', isReportInCentralPane: location === 'centralPane'});
    });

    it.each([{transactions: []}, {transactions: [transaction, {...transaction, transactionID: '31'}]}])(
        'does not redirect away from a report that is not losing its last expense',
        ({transactions}) => {
            // Given the current report is visible but has zero or multiple transactions
            setReportPanes(report.reportID);

            // When calculating navigation for an expense deletion
            const result = getLastExpenseReportLocation(report, transactions);

            // Then the surviving report keeps its normal navigation
            expect(result).toEqual({isReportInSuperWideRHP: false, isReportInCentralPane: false});
        },
    );

    it.each([undefined, {reportID: '10'}, report])('ignores missing report data and unrelated visible reports', (iouReport) => {
        // Given neither pane contains this report, or its chat destination is missing
        setReportPanes('99', '98');

        // When deleting an expense
        const result = getLastExpenseReportLocation(iouReport, [transaction]);

        // Then existing navigation is preserved
        expect(result).toEqual({isReportInSuperWideRHP: false, isReportInCentralPane: false});
    });
});
