import {act, renderHook} from '@testing-library/react-native';

import type {TodoCardData} from '@pages/TodoStack/useTodoCardData';
import {VIOLATION_FIX_TYPE} from '@pages/ViolationFixer/getViolationFixes';
import useViolationFixerCardData from '@pages/ViolationFixer/useViolationFixerCardData';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction, TransactionViolation} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const TRANSACTION_ID = '1';
const REPORT_ID = '10';
const MOCK_THREAD_REPORT_ID = '20';
const HOLD_REPORT_ACTION_ID = 'holdAction';

const mockTransaction = {
    transactionID: TRANSACTION_ID,
    reportID: REPORT_ID,
    amount: 100,
    currency: 'USD',
    created: '2026-01-01',
    merchant: 'Cafe',
    comment: {hold: HOLD_REPORT_ACTION_ID},
} as Transaction;
const mockExpenseReport = {reportID: REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID: 1} as Report;
const mockHoldViolation: TransactionViolation = {type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.HOLD};

// The card's expense on hold, with no field the user can edit, so the hold row is the only fix.
let mockIsIOUActionLoading = false;
jest.mock('@pages/TodoStack/useTodoCardData', () => ({
    __esModule: true,
    default: (): Partial<TodoCardData> => ({
        transaction: mockTransaction,
        expenseReport: mockExpenseReport,
        isIOUActionLoading: mockIsIOUActionLoading,
        transactionThreadReportID: mockIsIOUActionLoading ? undefined : MOCK_THREAD_REPORT_ID,
        canEditField: () => false,
    }),
}));

jest.mock('@pages/home/ForYouSection/useReviewFlaggedExpenses', () => ({
    ...jest.requireActual<Record<string, unknown>>('@pages/home/ForYouSection/useReviewFlaggedExpenses'),
    __esModule: true,
    getSubmitterReviewableViolations: () => [mockHoldViolation],
}));

let mockIsOffline = false;
jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: () => ({isOffline: mockIsOffline}),
}));

describe('useViolationFixerCardData', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockIsOffline = false;
        mockIsIOUActionLoading = false;
        await act(async () => {
            await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, email: 'submitter@example.com'});
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it.each([
        {name: 'offers to remove the hold while the hold action loads', isOffline: false, hasLoadedThreadActions: false, expectedFixType: VIOLATION_FIX_TYPE.REMOVE_HOLD},
        // Offline the thread's actions can't load, so the row doesn't wait for them
        {name: "shows as read-only offline, where the hold action can't load", isOffline: true, hasLoadedThreadActions: false, expectedFixType: VIOLATION_FIX_TYPE.READ_ONLY},
        {name: 'shows as read-only once the thread loaded without the hold action', isOffline: false, hasLoadedThreadActions: true, expectedFixType: VIOLATION_FIX_TYPE.READ_ONLY},
    ])('hold row $name', async ({isOffline, hasLoadedThreadActions, expectedFixType}) => {
        // Given an expense on hold whose hold action isn't in Onyx, online or offline, with the thread's actions loaded or not
        mockIsOffline = isOffline;
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${MOCK_THREAD_REPORT_ID}`, {hasOnceLoadedReportActions: hasLoadedThreadActions});
        });
        await waitForBatchedUpdatesWithAct();

        // When the card reads its data
        const {result} = renderHook(() => useViolationFixerCardData(TRANSACTION_ID, REPORT_ID));
        await waitForBatchedUpdatesWithAct();

        // Then the hold row offers to remove the hold only while the action that says who placed the hold can still arrive
        expect(result.current.fixes.map((fix) => fix.type)).toEqual([expectedFixType]);
    });

    it("offers to remove the hold, still loading, while the expense report's actions load", async () => {
        // Given an expense on hold whose IOU action, which leads to the thread and the hold action, isn't loaded yet
        mockIsIOUActionLoading = true;

        // When the card reads its data
        const {result} = renderHook(() => useViolationFixerCardData(TRANSACTION_ID, REPORT_ID));
        await waitForBatchedUpdatesWithAct();

        // Then the hold row waits for it, rather than showing a hold the user placed as one only an admin can remove
        expect(result.current.fixes.map((fix) => fix.type)).toEqual([VIOLATION_FIX_TYPE.REMOVE_HOLD]);
        expect(result.current.isHoldActionLoading).toBe(true);
    });

    it("doesn't re-render when its thread finishes loading but its fixes stay the same", async () => {
        // Given an expense on hold whose hold action is already stored, while its thread is still loading
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${MOCK_THREAD_REPORT_ID}`, {
                [HOLD_REPORT_ACTION_ID]: {reportActionID: HOLD_REPORT_ACTION_ID, actionName: CONST.REPORT.ACTIONS.TYPE.HOLD, created: '2026-01-01 00:00:00.000'},
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${MOCK_THREAD_REPORT_ID}`, {hasOnceLoadedReportActions: false});
        });
        let renderCount = 0;
        const {result} = renderHook(() => {
            renderCount++;
            return useViolationFixerCardData(TRANSACTION_ID, REPORT_ID);
        });
        await waitForBatchedUpdatesWithAct();
        const fixTypes = result.current.fixes.map((fix) => fix.type);
        const renderCountBeforeLoad = renderCount;

        // When the thread finishes loading
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${MOCK_THREAD_REPORT_ID}`, {hasOnceLoadedReportActions: true});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the card keeps its fixes without drawing again, since the stored hold action already decided them
        expect(renderCount).toBe(renderCountBeforeLoad);
        expect(result.current.fixes.map((fix) => fix.type)).toEqual(fixTypes);
    });
});
