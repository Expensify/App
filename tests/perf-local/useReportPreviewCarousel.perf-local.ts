/**
 * Measures ordering a report preview's expenses, as a chat does each time it shows the preview of a report with many expenses.
 * Some expenses have a violation or are on hold, like a real report, so the carousel puts them first.
 */
import {renderHook} from '@testing-library/react-native';

import type {MoneyRequestReportPreviewStyleType} from '@components/ReportActionItem/MoneyRequestReportPreview/types';
import useReportPreviewCarousel from '@components/ReportActionItem/MoneyRequestReportPreview/useReportPreviewCarousel';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, Transaction, TransactionViolations} from '@src/types/onyx';

import {addDays, format} from 'date-fns';
import Onyx from 'react-native-onyx';
import {measureFunction} from 'reassure';

import createMock from '../utils/createMock';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const EXPENSE_COUNTS = [50, 200, 400];
const RUN_COUNT = 10;
const REPORT_ID = '1';
const POLICY_ID = 'A1';
const CURRENT_USER_ACCOUNT_ID = 1;
const CURRENT_USER_LOGIN = 'carousel@test.com';

const policy = createMock<Policy>({id: POLICY_ID, type: CONST.POLICY.TYPE.TEAM, role: CONST.POLICY.ROLE.ADMIN, requiresCategory: true});
const iouReport = createMock<Report>({
    reportID: REPORT_ID,
    policyID: POLICY_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
    ownerAccountID: CURRENT_USER_ACCOUNT_ID,
});
const reportPreviewStyles = createMock<MoneyRequestReportPreviewStyleType>({transactionPreviewCarouselStyle: {width: 300}});

/** A report's expenses, one per day, where every 10th has no category and every 25th is on hold. */
function buildExpenses(count: number) {
    const transactions: Transaction[] = [];
    const transactionViolations: Record<string, TransactionViolations> = {};
    for (let index = 0; index < count; index++) {
        const transactionID = `${index + 1}`;
        transactions.push(
            createMock<Transaction>({
                transactionID,
                reportID: REPORT_ID,
                amount: -1500,
                currency: CONST.CURRENCY.USD,
                merchant: 'Coffee shop',
                category: index % 10 === 0 ? '' : 'Meals',
                created: format(addDays(new Date(2026, 0, 1), index), CONST.DATE.FNS_FORMAT_STRING),
                comment: index % 25 === 0 ? {hold: 'true'} : {},
            }),
        );
        if (index % 10 === 0) {
            transactionViolations[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`] = [
                {name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true},
            ];
        }
    }
    // Shuffled the same way every run, since a report's expenses don't arrive in date order
    for (let index = transactions.length - 1; index > 0; index--) {
        const swapIndex = (index * 7) % (index + 1);
        [transactions[index], transactions[swapIndex]] = [transactions[swapIndex], transactions[index]];
    }
    return {transactions, transactionViolations};
}

jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 1, login: 'carousel@test.com'}));

// The app's localeCompare, so a revision that sorts with it pays for the collator as it does in the app
jest.mock('@hooks/useLocalize', () => {
    const collator = jest.requireActual<{default: (locale: string) => Intl.Collator}>('@libs/CollatorUtils').default('en');
    return () => ({translate: (key: string) => key, localeCompare: (first: string, second: string) => collator.compare(first, second)});
});

describe('useReportPreviewCarousel', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_LOGIN});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, iouReport);
        await waitForBatchedUpdates();
    });

    for (const expenseCount of EXPENSE_COUNTS) {
        test(`[useReportPreviewCarousel] report preview with ${expenseCount} expenses`, async () => {
            // Given a report with many expenses, some of them with an RBR
            const {transactions, transactionViolations} = buildExpenses(expenseCount);

            // When a chat shows the report's preview
            await measureFunction(
                () => {
                    const {result, unmount} = renderHook(() =>
                        useReportPreviewCarousel({
                            transactions,
                            transactionViolations,
                            iouReport,
                            policy,
                            shouldShowAccessPlaceHolder: false,
                            reportPreviewStyles,
                            currentWidth: 400,
                            renderTransactionItem: () => null,
                        }),
                    );
                    expect(result.current.carouselTransactions.slice(0, 2).map(({transactionID}) => transactionID)).toEqual(['1', '11']);
                    unmount();
                },
                {runs: RUN_COUNT, warmupRuns: 1},
            );

            // Then reassure measures ordering the expenses for the carousel
        });
    }
});
