import {renderHook} from '@testing-library/react-native';

import useOnyx from '@hooks/useOnyx';
import usePaginatedReportActions from '@hooks/usePaginatedReportActions';
import useReportTransactionsCollection from '@hooks/useReportTransactionsCollection';

import useComposerReportData from '@pages/inbox/report/ReportActionCompose/useComposerReportData';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction, Transaction} from '@src/types/onyx';

import type {OnyxKey} from 'react-native-onyx';

import createMock from '../../utils/createMock';

let mockIsOffline = false;
jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: () => ({isOffline: mockIsOffline}),
}));

jest.mock('@hooks/useSingleExpenseReportView', () => ({
    __esModule: true,
    default: () => ({shouldUseSingleExpenseTableView: false}),
}));

jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: jest.fn(),
}));

jest.mock('@hooks/usePaginatedReportActions', () => ({
    __esModule: true,
    default: jest.fn(),
}));

jest.mock('@hooks/useReportTransactionsCollection', () => ({
    __esModule: true,
    default: jest.fn(),
}));

const mockUseOnyx = jest.mocked(useOnyx);
const mockUsePaginatedReportActions = jest.mocked(usePaginatedReportActions);
const mockUseReportTransactionsCollection = jest.mocked(useReportTransactionsCollection);

const MONEY_REPORT_ID = 'money-report-test-1';
const THREAD_REPORT_ID = 'thread-report-test-1';
const TRANSACTION_ID = 'txn-1';

const moneyReport = {reportID: MONEY_REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE, chatReportID: 'chat-report-test-1'} as Report;

const iouActionData = {
    reportActionID: 'iou-created-1',
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    actorAccountID: 1,
    created: '2024-01-01 10:00:00.000',
    message: [{type: 'TEXT', html: '<muted-text>n</muted-text>', text: 'n', isEdited: false, isDeletedParentAction: false}],
    originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: TRANSACTION_ID},
    childReportID: THREAD_REPORT_ID,
};
const iouAction = iouActionData as ReportAction;

function mockOnyxReports(isThreadLoaded: boolean) {
    mockUseOnyx.mockImplementation((key: OnyxKey) => {
        if (key === `${ONYXKEYS.COLLECTION.REPORT}${MONEY_REPORT_ID}`) {
            return [moneyReport, {status: 'loaded'}];
        }
        if (key === `${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}` && isThreadLoaded) {
            return [{reportID: THREAD_REPORT_ID}, {status: 'loaded'}];
        }
        return [undefined, {status: 'loaded'}];
    });
}

describe('useComposerReportData', () => {
    beforeEach(() => {
        mockIsOffline = false;
        mockUsePaginatedReportActions.mockReturnValue({
            reportActions: [iouAction],
            linkedAction: undefined,
            oldestUnreadReportAction: undefined,
            sortedAllReportActions: [iouAction],
            hasOlderActions: false,
            hasNewerActions: false,
            report: moneyReport,
        });
        mockUseReportTransactionsCollection.mockReturnValue({[TRANSACTION_ID]: createMock<Transaction>({transactionID: TRANSACTION_ID, reportID: MONEY_REPORT_ID})});
    });

    it('sends comments to the expense thread of a single-expense report', () => {
        // Given an online single-expense report whose thread report hasn't arrived yet
        mockOnyxReports(false);

        // When the composer resolves where a comment goes
        const {result} = renderHook(() => useComposerReportData(MONEY_REPORT_ID));

        // Then it keeps the thread, because the single-expense layout shows the thread's comments and OpenReport brings the thread
        expect(result.current.effectiveTransactionThreadReportID).toBe(THREAD_REPORT_ID);
    });

    it('sends comments to the report itself when the expense thread is missing offline', () => {
        // Given an offline single-expense report whose thread report isn't in Onyx, as after clearing the cache
        mockIsOffline = true;
        mockOnyxReports(false);

        // When the composer resolves where a comment goes
        const {result} = renderHook(() => useComposerReportData(MONEY_REPORT_ID));

        // Then it targets the report shown as a table, because a comment sent to a thread that isn't in Onyx is dropped
        expect(result.current.effectiveTransactionThreadReportID).toBeUndefined();
    });

    it('keeps sending comments to the expense thread offline when the thread is loaded', () => {
        // Given an offline single-expense report whose thread report is in Onyx
        mockIsOffline = true;
        mockOnyxReports(true);

        // When the composer resolves where a comment goes
        const {result} = renderHook(() => useComposerReportData(MONEY_REPORT_ID));

        // Then it keeps the thread, since the single-expense layout still works
        expect(result.current.effectiveTransactionThreadReportID).toBe(THREAD_REPORT_ID);
    });
});
