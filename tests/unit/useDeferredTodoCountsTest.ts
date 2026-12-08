import {renderHook} from '@testing-library/react-native';

import useDeferredTodoCounts from '@hooks/useDeferredTodoCounts';
import useTodoClassificationParams from '@hooks/useTodoClassificationParams';

import {getTodosReportsAndTransactions} from '@libs/TodosUtils';
import type {CreateTodosReportsAndTransactionsParams} from '@libs/TodosUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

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

function mockTodos(reportsToSubmit: number, reportsToApprove: number) {
    const reports = (count: number) => Array.from({length: count}, (_, index): Report => ({reportID: `${index}`}));
    jest.mocked(getTodosReportsAndTransactions).mockReturnValue({
        reportsToSubmit: reports(reportsToSubmit),
        reportsToApprove: reports(reportsToApprove),
        reportsToPay: [],
        reportsToExport: [],
        transactionsByReportID: {},
    });
}

/** Renders the hook and records how many classification passes each render ran, to tell urgent renders from deferred ones. */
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

describe('useDeferredTodoCounts', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('should count the to-dos of the latest data', () => {
        // Given two reports to submit and one to approve
        jest.mocked(useTodoClassificationParams).mockReturnValue(createParams());
        mockTodos(2, 1);

        // When the hook settles after mounting
        const {result} = renderHook(() => useDeferredTodoCounts());

        // Then it returns their counts, classified from the live data
        expect(result.current).toEqual({
            [SEARCH_KEYS.SUBMIT]: 2,
            [SEARCH_KEYS.APPROVE]: 1,
            [SEARCH_KEYS.PAY]: 0,
            [SEARCH_KEYS.EXPORT]: 0,
        });
    });

    it('should keep the same counts object while a write changes no count', () => {
        // Given counts already classified
        jest.mocked(useTodoClassificationParams).mockReturnValue(createParams());
        mockTodos(2, 1);
        const {result, rerender} = renderHook(() => useDeferredTodoCounts());
        const firstCounts = result.current;

        // When a write replaces the reports without changing any count, such as a chat message
        jest.mocked(useTodoClassificationParams).mockReturnValue(createParams({[`${ONYXKEYS.COLLECTION.REPORT}1`]: {reportID: '1'}}));
        rerender({});

        // Then the counts object is the same, so the rows that read it do not re-render
        expect(result.current).toBe(firstCounts);
    });

    it('should update the counts when the data changes them', () => {
        // Given counts already classified
        jest.mocked(useTodoClassificationParams).mockReturnValue(createParams());
        mockTodos(2, 1);
        const {result, rerender} = renderHook(() => useDeferredTodoCounts());

        // When a report to approve arrives
        jest.mocked(useTodoClassificationParams).mockReturnValue(createParams({[`${ONYXKEYS.COLLECTION.REPORT}2`]: {reportID: '2'}}));
        mockTodos(2, 2);
        rerender({});

        // Then the counts follow
        expect(result.current?.[SEARCH_KEYS.APPROVE]).toBe(2);
    });

    it('should leave the classification out of the mount render', () => {
        // Given reports to submit, on a bar that mounts on every wide screen
        jest.mocked(useTodoClassificationParams).mockReturnValue(createParams());
        mockTodos(2, 1);

        // When the hook mounts
        const {passesPerRender, result} = renderCountingPasses();

        // Then the mount render runs no pass, and a later deferred render does, so app start does not wait for it
        expect(passesPerRender.at(0)).toBe(0);
        expect(passesPerRender.slice(1).some((passes) => passes > 0)).toBe(true);
        expect(result.current?.[SEARCH_KEYS.SUBMIT]).toBe(2);
    });

    it('should leave the classification out of the render that applies a write', () => {
        // Given counts already classified
        jest.mocked(useTodoClassificationParams).mockReturnValue(createParams());
        mockTodos(2, 1);
        const {passesPerRender, rerender} = renderCountingPasses();
        const rendersBeforeWrite = passesPerRender.length;

        // When a write changes the reports
        jest.mocked(useTodoClassificationParams).mockReturnValue(createParams({[`${ONYXKEYS.COLLECTION.REPORT}3`]: {reportID: '3'}}));
        rerender({});

        // Then the urgent render keeps the old counts without a pass, and the deferred render that follows runs it
        expect(passesPerRender.at(rendersBeforeWrite)).toBe(0);
        expect(passesPerRender.slice(rendersBeforeWrite + 1).reduce((sum, passes) => sum + passes, 0)).toBe(1);
    });

    it('should run no pass when the bar re-renders on data it has already classified', () => {
        // Given counts already classified
        const params = createParams();
        jest.mocked(useTodoClassificationParams).mockReturnValue(params);
        mockTodos(2, 1);
        const {passesPerRender, rerender, result} = renderCountingPasses();
        const rendersBeforeRerender = passesPerRender.length;

        // When the bar re-renders for a reason other than data, such as collapsing, while the data is the same
        rerender({});

        // Then no render classifies again, so a cache another consumer has since overwritten cannot cost a synchronous pass
        expect(passesPerRender.slice(rendersBeforeRerender).reduce((sum, passes) => sum + passes, 0)).toBe(0);
        expect(result.current?.[SEARCH_KEYS.SUBMIT]).toBe(2);
    });
});
