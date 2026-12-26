import {renderHook} from '@testing-library/react-native';

import useTodoSearchResults from '@hooks/useTodoSearchResults';

import type {SearchKey} from '@libs/SearchKeyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportNameValuePairs, SearchResults} from '@src/types/onyx';

import createMock from '../../utils/createMock';

const mockReportCollectionKey = ONYXKEYS.COLLECTION.REPORT;
const mockRulesByPolicyIDKey = ONYXKEYS.DERIVED.RAM_ONLY_APPROVAL_RULES_BY_POLICY_ID;
const mockRuleCollectionKey = ONYXKEYS.COLLECTION.RULE;
const mockReportNameValuePairsCollectionKey = ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS;
let mockReports: Record<string, {reportID: string}> = {};
let mockReportNameValuePairs: Record<string, ReportNameValuePairs> = {};
let mockHasRules = true;
let mockAreApprovalRulesComputed = true;

function mockOnyxValue(key: string) {
    if (key === mockReportCollectionKey) {
        return mockReports;
    }
    if (key === mockRuleCollectionKey) {
        return mockHasRules ? {[`${mockRuleCollectionKey}1`]: {}} : {};
    }
    if (key === mockRulesByPolicyIDKey) {
        return mockAreApprovalRulesComputed ? {} : undefined;
    }
    if (key === mockReportNameValuePairsCollectionKey) {
        return mockReportNameValuePairs;
    }
    return undefined;
}
jest.mock('react-native-onyx', () => ({
    __esModule: true,
    ...jest.requireActual<Record<string, unknown>>('react-native-onyx'),
    useOnyx: (key: string) => [mockOnyxValue(key), {status: 'loaded'}],
}));

jest.mock('@hooks/usePersonalDetails', () => ({
    useAllPersonalDetailsWithoutSnapshots: () => [undefined, {status: 'loaded'}],
}));

// Every report in the collection counts as a to-do, standing in for the device's classification rules
jest.mock('@libs/TodosUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/TodosUtils'),
    getTodoReportsForSearchKey: (_searchKey: string, {allReports}: {allReports?: Record<string, {reportID: string}>}) => ({
        reports: Object.values(allReports ?? {}),
        transactionsByReportID: {},
    }),
}));

/** Puts the given reports in the device's to-do list */
function listReports(reportIDs: string[]) {
    mockReports = Object.fromEntries(reportIDs.map((reportID) => [`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {reportID}]));
}

const SERVER_REPORT_COUNT = 120;

// The server counted 120 drafts. Its responses held A, B and C.
const serverSearch = createMock<SearchResults['search']>({reportCount: SERVER_REPORT_COUNT, countedReportIDs: {A: true, B: true, C: true}});

type RenderProps = {searchKey: SearchKey; search: SearchResults['search']};
const DRAFTS: RenderProps = {searchKey: CONST.SEARCH.SEARCH_KEYS.SUBMIT, search: serverSearch};

function renderDrafts() {
    return renderHook(({searchKey, search}: RenderProps) => useTodoSearchResults(searchKey, undefined, search), {initialProps: DRAFTS});
}

describe('useTodoSearchResults', () => {
    beforeEach(() => {
        mockHasRules = true;
        mockAreApprovalRulesComputed = true;
        mockReportNameValuePairs = {};
        listReports([]);
    });

    it('counts deferred expenses and uses the available report breakdowns for Pay', () => {
        // Given a mixed report whose expense rows have not been fetched
        mockReports = {
            [`${mockReportCollectionKey}A`]: createMock<Report>({
                reportID: 'A',
                hasDeferredTransactions: true,
                transactionCount: 2,
                currency: CONST.CURRENCY.USD,
                total: -3000,
                reimbursableTotal: -1000,
                nonReimbursableTotal: -2000,
            }),
        };

        // When viewing the reimbursable amount and a breakdown that requires expense details
        const {result} = renderHook(() => useTodoSearchResults(CONST.SEARCH.SEARCH_KEYS.PAY, CONST.SEARCH.FOOTER_TOTAL.REIMBURSABLE, undefined));
        const billable = renderHook(() => useTodoSearchResults(CONST.SEARCH.SEARCH_KEYS.PAY, CONST.SEARCH.FOOTER_TOTAL.BILLABLE, undefined));

        // Then the count includes both expenses and the unknown amount is not shown as zero
        expect(result.current?.metadata).toMatchObject({count: 2, total: 1000, currency: CONST.CURRENCY.USD});
        expect(billable.result.current?.metadata).toMatchObject({count: 2, total: undefined});
    });

    it('counts deferred expenses across currencies without adding unlike amounts', () => {
        // Given two payment reports whose summaries use different currencies
        const summary = {hasDeferredTransactions: true, transactionCount: 2, total: -3000};
        mockReports = {
            [`${mockReportCollectionKey}A`]: createMock<Report>({...summary, reportID: 'A', currency: CONST.CURRENCY.USD}),
            [`${mockReportCollectionKey}B`]: createMock<Report>({...summary, reportID: 'B', currency: CONST.CURRENCY.EUR}),
        };

        // When viewing the Pay list before conversion amounts arrive
        const {result} = renderHook(() => useTodoSearchResults(CONST.SEARCH.SEARCH_KEYS.PAY, undefined, undefined));

        // Then the expense count is available but there is no single currency total
        expect(result.current?.metadata).toMatchObject({count: 4, total: undefined});
    });

    it('takes a counted report off once this device has listed it and it leaves', () => {
        // Given Drafts listing all three counted reports
        listReports(['A', 'B', 'C']);
        const {result, rerender} = renderDrafts();
        expect(result.current?.metadata.reportCount).toBe(SERVER_REPORT_COUNT);

        // When report A leaves the list
        listReports(['B', 'C']);
        rerender(DRAFTS);

        // Then it comes off the server's count
        expect(result.current?.metadata.reportCount).toBe(SERVER_REPORT_COUNT - 1);
    });

    it('keeps a counted report this device never listed on the count, since its own rules hide it', () => {
        // Given Drafts listing only A and B, as when the device's rules hide C while the server still counts it
        listReports(['A', 'B']);
        const {result, rerender} = renderDrafts();

        // When report A then leaves the list
        listReports(['B']);
        rerender(DRAFTS);

        // Then only A comes off. C was never listed here, so it never counts as having left
        expect(result.current?.metadata.reportCount).toBe(SERVER_REPORT_COUNT - 1);
    });

    it('only remembers reports listed once the grouped approval rules are computed', () => {
        // Given Drafts listing A while the grouped approval rules are still being computed, before the rules that could hide it are known
        mockAreApprovalRulesComputed = false;
        listReports(['A', 'B', 'C']);
        const {result, rerender} = renderDrafts();

        // When the grouped approval rules are computed and A turns out not to be a to-do here
        mockAreApprovalRulesComputed = true;
        listReports(['B', 'C']);
        rerender(DRAFTS);

        // Then A doesn't come off, since it was only listed before the device could tell
        expect(result.current?.metadata.reportCount).toBe(SERVER_REPORT_COUNT);
    });

    it('remembers the listed reports per to-do list', () => {
        // Given Drafts listing A, B and C
        listReports(['A', 'B', 'C']);
        const {result, rerender} = renderDrafts();

        // When Needs approval opens with the same counted reports, without A in its list
        listReports(['B', 'C']);
        rerender({searchKey: CONST.SEARCH.SEARCH_KEYS.APPROVE, search: serverSearch});

        // Then A doesn't come off there, since this device never listed it for that list
        expect(result.current?.metadata.reportCount).toBe(SERVER_REPORT_COUNT);

        // When Drafts opens again, still without A
        rerender(DRAFTS);

        // Then A comes off, since Drafts listed it before the switch
        expect(result.current?.metadata.reportCount).toBe(SERVER_REPORT_COUNT - 1);
    });

    it("keeps the server's count while the grouped approval rules are still being computed", () => {
        // Given Drafts that listed all three counted reports
        listReports(['A', 'B', 'C']);
        const {result, rerender} = renderDrafts();

        // When the grouped approval rules are being computed again, and A is missing from the list meanwhile
        mockAreApprovalRulesComputed = false;
        listReports(['B', 'C']);
        rerender(DRAFTS);

        // Then nothing comes off, because reports that still match can be missing from the list until they are computed
        expect(result.current?.metadata.reportCount).toBe(SERVER_REPORT_COUNT);
    });

    it('takes reports off when there are no rules, even though the grouped rules were never computed', () => {
        // Given an account with no rules, where a sign-out cleared the grouped rules and nothing recomputes them
        mockHasRules = false;
        mockAreApprovalRulesComputed = false;
        listReports(['A', 'B', 'C']);
        const {result, rerender} = renderDrafts();

        // When report A leaves the list
        listReports(['B', 'C']);
        rerender(DRAFTS);

        // Then it comes off the count, because with no rules there is nothing left to wait for
        expect(result.current?.metadata.reportCount).toBe(SERVER_REPORT_COUNT - 1);
    });

    it("includes each listed report's own name value pairs, so Submit can tell a card statement report", () => {
        // Given Drafts listing report A, which is a card statement report
        listReports(['A']);
        const reportNameValuePairsKey = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}A` as const;
        // eslint-disable-next-line @typescript-eslint/naming-convention -- The backend names this name value pair
        mockReportNameValuePairs = {[reportNameValuePairsKey]: {expensify_statementCardID: 1}};

        // When the list builds its live data
        const {result} = renderDrafts();

        // Then the data carries A's statement flag, which Submit reads to block held company card expenses
        expect(result.current?.data[reportNameValuePairsKey]?.expensify_statementCardID).toBe(1);
    });
});
