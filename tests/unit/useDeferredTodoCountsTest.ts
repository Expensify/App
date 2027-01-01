import {act, renderHook} from '@testing-library/react-native';

import useDeferredTodoCounts from '@hooks/useDeferredTodoCounts';
import useTodoClassificationParams from '@hooks/useTodoClassificationParams';

import {getTodosReportsAndTransactions} from '@libs/TodosUtils';
import type {CreateTodosReportsAndTransactionsParams} from '@libs/TodosUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@hooks/useTodoClassificationParams', () => jest.fn());
jest.mock('@libs/TodosUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/TodosUtils'),
    getTodosReportsAndTransactions: jest.fn(),
}));

const {SEARCH_KEYS} = CONST.SEARCH;

function createParams(allReports: CreateTodosReportsAndTransactionsParams['allReports'] = {}): CreateTodosReportsAndTransactionsParams {
    return {
        allReports,
        allTransactions: {},
        allPolicies: {},
        allReportNameValuePairs: {},
        allReportActions: {},
        allReportMetadata: {},
        personalDetailsList: {},
        bankAccountList: {},
        currentUserAccountID: 1,
        login: 'tester@mail.com',
        areTransactionsLoaded: true,
        approvalRulesByPolicyID: undefined,
    };
}

function mockTodos(reportsToSubmit: number, reportsToApprove: number, billsToApprove = 0, billsToPay = 0) {
    const reports = (count: number) => Array.from({length: count}, (_, index): Report => ({reportID: `${index}`}));
    jest.mocked(getTodosReportsAndTransactions).mockReturnValue({
        reportsToSubmit: reports(reportsToSubmit),
        reportsToApprove: reports(reportsToApprove),
        reportsToPay: [],
        reportsToExport: [],
        billsToApprove: reports(billsToApprove),
        billsToPay: reports(billsToPay),
        transactionsByReportID: {},
    });
}

/** Renders the hook and records how many classification passes each render ran, to tell urgent renders from the settled ones. */
function renderCountingPasses() {
    const passesPerRender: number[] = [];
    const rendered = renderHook(() => {
        const callsBefore = jest.mocked(getTodosReportsAndTransactions).mock.calls.length;
        const counts = useDeferredTodoCounts();
        passesPerRender.push(jest.mocked(getTodosReportsAndTransactions).mock.calls.length - callsBefore);
        return counts;
    });
    return {...rendered, passesPerRender};
}

/** Lets the data settle, which is when the hook classifies. */
function settle() {
    act(() => {
        jest.advanceTimersByTime(CONST.TIMING.TODO_COUNTS_SETTLE_WAIT);
    });
}

function countPasses() {
    return jest.mocked(getTodosReportsAndTransactions).mock.calls.length;
}

describe('useDeferredTodoCounts', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        jest.useFakeTimers();
        jest.clearAllMocks();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('should count the to-dos of the latest data', () => {
        // Given two reports to submit and one to approve
        jest.mocked(useTodoClassificationParams).mockReturnValue(createParams());
        mockTodos(2, 1);

        // When the hook settles after mounting
        const {result} = renderHook(() => useDeferredTodoCounts());
        settle();

        // Then it returns their counts, classified from the live data
        expect(result.current).toEqual({
            [SEARCH_KEYS.SUBMIT]: 2,
            [SEARCH_KEYS.APPROVE]: 1,
            [SEARCH_KEYS.PAY]: 0,
            [SEARCH_KEYS.EXPORT]: 0,
            [SEARCH_KEYS.BILLS_APPROVE]: 0,
            [SEARCH_KEYS.BILLS_PAY]: 0,
        });
    });

    it('should keep the same counts object while a write changes no count', () => {
        // Given counts already classified
        jest.mocked(useTodoClassificationParams).mockReturnValue(createParams());
        mockTodos(2, 1);
        const {result, rerender} = renderHook(() => useDeferredTodoCounts());
        settle();
        const firstCounts = result.current;

        // When a write replaces the reports without changing any count, such as a chat message
        jest.mocked(useTodoClassificationParams).mockReturnValue(createParams({[`${ONYXKEYS.COLLECTION.REPORT}1`]: {reportID: '1'}}));
        rerender({});
        settle();

        // Then the counts object is the same, so the rows that read it do not re-render
        expect(result.current).toBe(firstCounts);
    });

    it('should update the counts when the data changes them', () => {
        // Given counts already classified
        jest.mocked(useTodoClassificationParams).mockReturnValue(createParams());
        mockTodos(2, 1);
        const {result, rerender} = renderHook(() => useDeferredTodoCounts());
        settle();

        // When a report to approve arrives
        jest.mocked(useTodoClassificationParams).mockReturnValue(createParams({[`${ONYXKEYS.COLLECTION.REPORT}2`]: {reportID: '2'}}));
        mockTodos(2, 2);
        rerender({});
        settle();

        // Then the counts follow
        expect(result.current?.[SEARCH_KEYS.APPROVE]).toBe(2);
    });

    it('should leave the classification out of the mount render', () => {
        // Given reports to submit, on a bar that mounts on every wide screen
        jest.mocked(useTodoClassificationParams).mockReturnValue(createParams());
        mockTodos(2, 1);

        // When the hook mounts
        const {passesPerRender, result} = renderCountingPasses();

        // Then no render runs a pass until the data settles, so app start does not wait for it
        expect(countPasses()).toBe(0);
        expect(result.current).toBeUndefined();
        settle();
        expect(passesPerRender.reduce((sum, passes) => sum + passes, 0)).toBe(1);
        expect(result.current?.[SEARCH_KEYS.SUBMIT]).toBe(2);
    });

    it('should leave the classification out of the render that applies a write', () => {
        // Given counts already classified
        jest.mocked(useTodoClassificationParams).mockReturnValue(createParams());
        mockTodos(2, 1);
        const {passesPerRender, rerender} = renderCountingPasses();
        settle();
        const rendersBeforeWrite = passesPerRender.length;

        // When a write changes the reports
        jest.mocked(useTodoClassificationParams).mockReturnValue(createParams({[`${ONYXKEYS.COLLECTION.REPORT}3`]: {reportID: '3'}}));
        rerender({});

        // Then the render that applies it keeps the old counts without a pass, and one pass follows once it settles
        expect(passesPerRender.at(rendersBeforeWrite)).toBe(0);
        settle();
        expect(passesPerRender.slice(rendersBeforeWrite).reduce((sum, passes) => sum + passes, 0)).toBe(1);
    });

    it('should classify a burst of writes once', () => {
        // Given counts already classified
        jest.mocked(useTodoClassificationParams).mockReturnValue(createParams());
        mockTodos(2, 1);
        const {rerender} = renderHook(() => useDeferredTodoCounts());
        settle();
        const passesBeforeBurst = countPasses();

        // When five writes land closer together than the settle wait, as on reconnecting or opening a chat
        for (let index = 0; index < 5; index++) {
            jest.mocked(useTodoClassificationParams).mockReturnValue(createParams({[`${ONYXKEYS.COLLECTION.REPORT}${index}`]: {reportID: `${index}`}}));
            rerender({});
            act(() => {
                jest.advanceTimersByTime(CONST.TIMING.TODO_COUNTS_SETTLE_WAIT / 3);
            });
        }
        settle();

        // Then the burst costs one pass
        expect(countPasses() - passesBeforeBurst).toBe(1);
    });

    it('should not hold the counts back for longer than the max wait while writes keep landing', () => {
        // Given counts already classified
        jest.mocked(useTodoClassificationParams).mockReturnValue(createParams());
        mockTodos(2, 1);
        const {rerender} = renderHook(() => useDeferredTodoCounts());
        settle();
        const passesBeforeStream = countPasses();

        // When writes keep landing closer together than the settle wait for longer than the max wait, and then stop
        const writeInterval = CONST.TIMING.TODO_COUNTS_SETTLE_WAIT / 3;
        for (let elapsed = 0, index = 0; elapsed <= CONST.TIMING.TODO_COUNTS_SETTLE_MAX_WAIT; elapsed += writeInterval, index++) {
            jest.mocked(useTodoClassificationParams).mockReturnValue(createParams({[`${ONYXKEYS.COLLECTION.REPORT}${index}`]: {reportID: `${index}`}}));
            rerender({});
            act(() => {
                jest.advanceTimersByTime(writeInterval);
            });
        }
        settle();

        // Then a pass ran during the stream as well as after it, so the counts never wait for the stream to end
        expect(countPasses() - passesBeforeStream).toBeGreaterThanOrEqual(2);
    });

    it('should run no pass when the bar re-renders on data it has already classified', () => {
        // Given counts already classified
        jest.mocked(useTodoClassificationParams).mockReturnValue(createParams());
        mockTodos(2, 1);
        const {passesPerRender, rerender, result} = renderCountingPasses();
        settle();
        const rendersBeforeRerender = passesPerRender.length;

        // When the bar re-renders for a reason other than data, such as collapsing, while the data is the same
        rerender({});
        settle();

        // Then no render classifies again, so a cache another consumer has since overwritten cannot cost a pass
        expect(passesPerRender.slice(rendersBeforeRerender).reduce((sum, passes) => sum + passes, 0)).toBe(0);
        expect(result.current?.[SEARCH_KEYS.SUBMIT]).toBe(2);
    });

    it('should stop rendering once live Onyx data has settled', async () => {
        // Given the hook reading live Onyx data, whose params object is rebuilt on every render
        jest.useRealTimers();
        const actualParamsHook = jest.requireActual<{default: typeof useTodoClassificationParams}>('@hooks/useTodoClassificationParams').default;
        jest.mocked(useTodoClassificationParams).mockImplementation(actualParamsHook);
        mockTodos(2, 1);
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, email: 'tester@mail.com'});
        await waitForBatchedUpdates();
        let renderCount = 0;
        const {result} = renderHook(() => {
            renderCount++;
            return useDeferredTodoCounts();
        });
        const waitLongerThanSettle = () =>
            act(async () => {
                await new Promise<void>((resolve) => {
                    setTimeout(resolve, CONST.TIMING.TODO_COUNTS_SETTLE_WAIT * 3);
                });
            });

        // When a write lands and the data settles
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {reportID: '1'});
        });
        await waitLongerThanSettle();
        const passesAfterSettle = countPasses();
        const rendersAfterSettle = renderCount;
        await waitLongerThanSettle();

        // Then the write cost one pass and nothing renders or classifies afterwards, since settling on unchanged data must not schedule another settle
        expect(result.current?.[SEARCH_KEYS.SUBMIT]).toBe(2);
        expect(passesAfterSettle).toBeGreaterThanOrEqual(1);
        expect(countPasses()).toBe(passesAfterSettle);
        expect(renderCount).toBe(rendersAfterSettle);
    });
});
