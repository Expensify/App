import {getTotalAmountForIOUReportPreviewButton} from '@libs/MoneyRequestReportUtils';
import {isCardOnlyReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import {policy420A as mockPolicy} from '../../__mocks__/reportData/policies';
import {iouReportR14932 as mockReport} from '../../__mocks__/reportData/reports';
import * as TestHelper from '../utils/TestHelper';

const mockedReportID = mockReport.reportID;

jest.mock('@libs/ReportUtils', () => ({
    getNonHeldAndFullAmount: jest.fn().mockReturnValue({nonHeldAmount: `$${50}.00`, hasValidNonHeldAmount: true, fullAmount: `$100.00`, currency: 'USD'}),
    hasOnlyHeldExpenses: jest.fn().mockReturnValue(false),
    hasUpdatedTotal: jest.fn().mockReturnValue(true),
    getMoneyRequestSpendBreakdown: jest.fn().mockReturnValue({
        nonReimbursableSpend: 50,
        reimbursableSpend: 50,
        totalDisplaySpend: 100,
    }),
    isCardOnlyReport: jest.fn().mockReturnValue(false),
    hasHeldExpenses: jest.fn().mockReturnValue(false),
    parseReportRouteParams: jest.fn().mockReturnValue({
        reportID: mockedReportID,
        isSubReportPageRoute: false,
    }),
}));

const convertToDisplayString = jest.fn().mockImplementation((amountInCents: number | undefined = 0): string => `$${amountInCents}.00`);

describe('ReportButtonUtils', () => {
    describe('getTotalAmountForIOUReportPreviewButton', () => {
        beforeAll(async () => {
            Onyx.init({
                keys: ONYXKEYS,
            });

            await TestHelper.signInWithTestUser();
        });

        afterAll(() => {
            jest.clearAllMocks();
        });

        it('returns total reimbursable spend for PAY & total value for other buttons', () => {
            expect(getTotalAmountForIOUReportPreviewButton(mockReport, mockPolicy, CONST.REPORT.REPORT_PREVIEW_ACTIONS.PAY, [], convertToDisplayString)).toBe(`$50.00`);
            expect(getTotalAmountForIOUReportPreviewButton(mockReport, mockPolicy, CONST.REPORT.REPORT_PREVIEW_ACTIONS.APPROVE, [], convertToDisplayString)).toBe(`$100.00`);
            expect(getTotalAmountForIOUReportPreviewButton(mockReport, mockPolicy, CONST.REPORT.REPORT_PREVIEW_ACTIONS.SUBMIT, [], convertToDisplayString)).toBe(`$100.00`);
        });

        it('returns total display spend for PAY when report has only non-reimbursable transactions', () => {
            // Given a card-only report
            jest.mocked(isCardOnlyReport).mockReturnValueOnce(true);

            // When the payer sees the Mark as paid amount
            const amount = getTotalAmountForIOUReportPreviewButton(mockReport, mockPolicy, CONST.REPORT.REPORT_PREVIEW_ACTIONS.PAY, [], convertToDisplayString);

            // Then it includes the full card spend
            expect(amount).toBe('$100.00');
        });
    });
});
