import {renderHook} from '@testing-library/react-native';

import type {CurrencyListActionsContextType} from '@components/CurrencyListContextProvider/types';
import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';
import type {SearchQueryJSON, SearchSortBy, SortOrder} from '@components/Search/types';

import useSearchSections from '@hooks/useSearchSections';

import {toIndexMap} from '@libs/RuleUtils';
import {buildSearchQueryJSON, getEffectiveSortBy} from '@libs/SearchQueryUtils';
import type * as SearchUIUtils from '@libs/SearchUIUtils';
import {getSections, getSortedSections} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type {TranslationParameters, TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Rule, SearchResults} from '@src/types/onyx';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';

import type {OnyxCollection} from 'react-native-onyx';

import {approvalWorkflowRulesSelector} from '@selectors/Rule';

import createMock from '../../utils/createMock';

const CURRENT_USER_ACCOUNT_ID = 1;
const CURRENT_USER_EMAIL = 'approver@test.com';
const SNAPSHOT_HASH = 123;

const onyxData: Record<string, unknown> = {};

jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: string, options?: {selector?: (value: unknown) => unknown}) => {
        const value = onyxData[key];
        return [options?.selector ? options.selector(value) : value];
    },
}));

const mockTranslate: LocalizedTranslate = <TPath extends TranslationPaths>(path: TPath, ...parameters: TranslationParameters<TPath>) =>
    parameters.length ? `${path}:${String(parameters.at(0))}` : path;
const mockFormatPhoneNumber: LocaleContextProps['formatPhoneNumber'] = (phoneNumber) => phoneNumber;
const mockLocalize = {
    localeCompare: (a: string, b: string) => a.localeCompare(b),
    formatPhoneNumber: mockFormatPhoneNumber,
    translate: mockTranslate,
    dateFnsLocale: undefined,
};
jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => mockLocalize,
}));

const mockCurrentUser = {accountID: 1, email: 'approver@test.com'};
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: () => mockCurrentUser,
}));

const mockActionLoadingSet = new Set<string>();
jest.mock('@hooks/useActionLoadingReportIDs', () => ({
    __esModule: true,
    default: () => mockActionLoadingSet,
}));

const mockConvertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'] = (amount) => String(amount);
const mockCurrencyListActions = {convertToDisplayString: mockConvertToDisplayString};
jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListActions: () => mockCurrencyListActions,
}));

let mockApprovalWorkflowRules: OnyxCollection<Rule>;
jest.mock('@components/Search/SearchContext', () => ({
    useSearchResultsContext: () => ({approvalWorkflowRules: mockApprovalWorkflowRules}),
}));

jest.mock('@libs/SearchUIUtils', () => {
    const actual = jest.requireActual<typeof SearchUIUtils>('@libs/SearchUIUtils');
    return {...actual, getSections: jest.fn(actual.getSections)};
});
const mockedGetSections = jest.mocked(getSections);

function buildApprovalRulesAmongExpenseRules(): NonNullable<OnyxCollection<Rule>> {
    const rules: NonNullable<OnyxCollection<Rule>> = {};
    for (let index = 0; index < 4; index++) {
        rules[`${ONYXKEYS.COLLECTION.RULE}approval${index}`] = {
            scope: CONST.RULES.SCOPE.POLICY,
            scopeID: `policy${index}`,
            triggers: toIndexMap([CONST.RULES.TRIGGERS.REPORT_SUBMIT]),
            filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: [`user${index}@test.com`]},
            actions: toIndexMap([{name: CONST.RULES.ACTIONS.FORWARD_TO, approver: index % 2 === 0 ? `user${index}@test.com` : CURRENT_USER_EMAIL}]),
        };
    }
    for (let index = 0; index < 200; index++) {
        rules[`${ONYXKEYS.COLLECTION.RULE}expense${index}`] = {
            scope: CONST.RULES.SCOPE.POLICY,
            scopeID: `policy${index % 4}`,
            triggers: toIndexMap([CONST.RULES.TRIGGERS.CREATE_TRANSACTION]),
            filters: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.CATEGORY, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: ['Travel']},
            actions: toIndexMap([{name: CONST.RULES.ACTIONS.SET, field: CONST.RULES.EXPENSE_DEFAULT.FIELD.CATEGORY, value: 'Travel'}]),
        };
    }
    return rules;
}

function buildSnapshotData(): SearchResults['data'] {
    const data = createMock<SearchResults['data']>({});
    const personalDetailsList: Record<string, unknown> = {[CURRENT_USER_ACCOUNT_ID]: {accountID: CURRENT_USER_ACCOUNT_ID, login: CURRENT_USER_EMAIL, displayName: 'Zed Approver'}};
    const entries = data as Record<string, unknown>;
    const states = [
        {stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN},
        {stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED},
        {stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED},
        {stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED},
    ];
    for (let index = 0; index < 4; index++) {
        const ownerEmail = `user${index}@test.com`;
        personalDetailsList[10 + index] = {accountID: 10 + index, login: ownerEmail, displayName: `Owner ${String.fromCodePoint(68 - index)}`};
        entries[`${ONYXKEYS.COLLECTION.POLICY}policy${index}`] = {
            id: `policy${index}`,
            name: `Workspace ${String.fromCodePoint(65 + ((index * 3) % 4))}`,
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.ADMIN,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            preventSelfApproval: true,
            approver: CURRENT_USER_EMAIL,
            owner: CURRENT_USER_EMAIL,
            employeeList: {
                [CURRENT_USER_EMAIL]: {email: CURRENT_USER_EMAIL, role: CONST.POLICY.ROLE.ADMIN, submitsTo: CURRENT_USER_EMAIL},
                [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.USER, submitsTo: CURRENT_USER_EMAIL},
            },
        };
    }
    for (let index = 0; index < 24; index++) {
        const reportID = String(1000 + ((index * 7) % 24));
        const policyIndex = index % 4;
        const ownerAccountID = index % 5 === 0 ? CURRENT_USER_ACCOUNT_ID : 10 + policyIndex;
        entries[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] = {
            reportID,
            reportName: `Report ${String.fromCodePoint(65 + ((index * 5) % 24))}`,
            type: index % 6 === 0 ? CONST.REPORT.TYPE.IOU : CONST.REPORT.TYPE.EXPENSE,
            policyID: `policy${policyIndex}`,
            ownerAccountID,
            accountID: ownerAccountID,
            managerID: CURRENT_USER_ACCOUNT_ID,
            chatReportID: `chat${reportID}`,
            ...states.at(index % states.length),
            total: (index % 2 === 0 ? -1 : 1) * (100 + ((index * 37) % 500)),
            nonReimbursableTotal: -((index * 13) % 90),
            currency: CONST.CURRENCY.USD,
            created: `2026-${String(1 + ((index * 5) % 12)).padStart(2, '0')}-${String(1 + ((index * 11) % 27)).padStart(2, '0')} 10:00:00`,
            submitted: index % 3 === 0 ? '' : `2026-11-${String(1 + ((index * 3) % 27)).padStart(2, '0')} 10:00:00`,
            approved: index % 4 < 2 ? '' : `2026-12-${String(1 + ((index * 9) % 27)).padStart(2, '0')} 10:00:00`,
        };
        for (let transactionIndex = 0; transactionIndex < 2; transactionIndex++) {
            const transactionID = `${reportID}${transactionIndex}`;
            entries[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`] = {
                transactionID,
                reportID,
                policyID: `policy${policyIndex}`,
                amount: -(50 + ((index * 17 + transactionIndex) % 300)),
                currency: CONST.CURRENCY.USD,
                merchant: `Merchant ${String.fromCodePoint(65 + ((index * 11 + transactionIndex) % 26))}`,
                created: `2026-${String(1 + ((index * 7 + transactionIndex) % 12)).padStart(2, '0')}-15`,
                category: index % 2 === 0 ? 'Travel' : 'Meals',
                tag: '',
                comment: {comment: ''},
                accountID: ownerAccountID,
                managerID: CURRENT_USER_ACCOUNT_ID,
            };
        }
    }
    entries.personalDetailsList = personalDetailsList;
    return data;
}

type QueryShape = {type: SearchDataTypes; sortBy?: SearchSortBy; sortOrder?: SortOrder};

function buildQueryJSON({type, sortBy, sortOrder}: QueryShape): SearchQueryJSON {
    const queryJSON = buildSearchQueryJSON(sortBy && sortOrder ? `type:${type} sortBy:${sortBy} sortOrder:${sortOrder}` : `type:${type}`);
    if (!queryJSON) {
        throw new Error('Expected the query to parse');
    }
    return {...queryJSON, hash: SNAPSHOT_HASH};
}

function setOnyxData(queryJSON: SearchQueryJSON, data: SearchResults['data'], rules: OnyxCollection<Rule>) {
    onyxData[ONYXKEYS.REPORT_NAVIGATION_LAST_SEARCH_QUERY] = {queryJSON, searchKey: CONST.SEARCH.SEARCH_KEYS.REPORTS};
    onyxData[`${ONYXKEYS.COLLECTION.SNAPSHOT}${SNAPSHOT_HASH}`] = {data, search: {isLoading: false}};
    onyxData[ONYXKEYS.COLLECTION.RULE] = rules;
    onyxData[ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS] = {};
    onyxData[ONYXKEYS.DERIVED.REPORT_ATTRIBUTES] = {reports: {}};
}

function getReportIDsOrderedWithAllRules(queryJSON: SearchQueryJSON, data: SearchResults['data'], rules: OnyxCollection<Rule>) {
    const actual = jest.requireActual<typeof SearchUIUtils>('@libs/SearchUIUtils');
    const [sections] = actual.getSections({
        dateFnsLocale: undefined,
        type: queryJSON.type,
        data,
        currentAccountID: CURRENT_USER_ACCOUNT_ID,
        currentUserEmail: CURRENT_USER_EMAIL,
        translate: mockTranslate,
        formatPhoneNumber: mockFormatPhoneNumber,
        bankAccountList: undefined,
        rules,
        groupBy: undefined,
        queryJSON,
        currentSearch: CONST.SEARCH.SEARCH_KEYS.REPORTS,
        reportNameValuePairs: {},
        isActionLoadingSet: mockActionLoadingSet,
        cardFeeds: undefined,
        cardList: undefined,
        nonPersonalAndWorkspaceCardList: undefined,
        conciergeReportID: undefined,
        convertToDisplayString: mockConvertToDisplayString,
        reportAttributesDerivedValue: {},
    });
    return getSortedSections(queryJSON.type, sections, mockLocalize.localeCompare, mockTranslate, getEffectiveSortBy(queryJSON), queryJSON.sortOrder).map((row) => row.reportID);
}

const SORT_COLUMNS = [
    CONST.SEARCH.TABLE_COLUMNS.DATE,
    CONST.SEARCH.TABLE_COLUMNS.SUBMITTED,
    CONST.SEARCH.TABLE_COLUMNS.APPROVED,
    CONST.SEARCH.TABLE_COLUMNS.STATUS,
    CONST.SEARCH.TABLE_COLUMNS.TITLE,
    CONST.SEARCH.TABLE_COLUMNS.FROM,
    CONST.SEARCH.TABLE_COLUMNS.TO,
    CONST.SEARCH.TABLE_COLUMNS.TOTAL,
    CONST.SEARCH.TABLE_COLUMNS.ACTION,
    CONST.SEARCH.TABLE_COLUMNS.POLICY_NAME,
    CONST.SEARCH.TABLE_COLUMNS.REPORT_ID,
    CONST.SEARCH.TABLE_COLUMNS.NON_REIMBURSABLE_TOTAL,
    CONST.SEARCH.TABLE_COLUMNS.MERCHANT,
    CONST.SEARCH.TABLE_COLUMNS.CATEGORY,
];

const ORDERING_CASES = [CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, CONST.SEARCH.DATA_TYPES.EXPENSE, CONST.SEARCH.DATA_TYPES.INVOICE].flatMap((type) => [
    {type, sortBy: undefined, sortOrder: undefined},
    ...SORT_COLUMNS.flatMap((sortBy) => Object.values(CONST.SEARCH.SORT_ORDER).map((sortOrder) => ({type, sortBy, sortOrder}))),
]);

describe('useSearchSections ordering', () => {
    beforeEach(() => {
        for (const key of Object.keys(onyxData)) {
            delete onyxData[key];
        }
        mockedGetSections.mockClear();
    });

    it.each(ORDERING_CASES)('orders $type reports by $sortBy $sortOrder like the full rule collection does', (queryShape) => {
        // Given a search whose rows route through approval rules, with the Search context holding only those rules
        // while Onyx holds them among many expense rules
        const rules = buildApprovalRulesAmongExpenseRules();
        const data = buildSnapshotData();
        mockApprovalWorkflowRules = approvalWorkflowRulesSelector(rules);
        const queryJSON = buildQueryJSON(queryShape);
        setOnyxData(queryJSON, data, rules);
        const expectedReportIDs = getReportIDsOrderedWithAllRules(queryJSON, data, rules);

        // When the report navigation asks for the ordered reports
        const {result} = renderHook(() => useSearchSections());

        // Then they come in the order the full rule collection gave, because the next and previous arrows must
        // walk the reports in the order the Search list shows them
        expect(expectedReportIDs.length).toBeGreaterThan(1);
        expect(result.current.allReports).toEqual(expectedReportIDs);
    });

    it('keeps the row actions that the full rule collection gives', () => {
        // Given approval rules that change which reports the current user can approve
        const rules = buildApprovalRulesAmongExpenseRules();
        const data = buildSnapshotData();
        mockApprovalWorkflowRules = approvalWorkflowRulesSelector(rules);
        setOnyxData(buildQueryJSON({type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT}), data, rules);
        const actual = jest.requireActual<typeof SearchUIUtils>('@libs/SearchUIUtils');

        // When the hook builds its sections from the narrowed rules
        renderHook(() => useSearchSections());
        const hookOptions = mockedGetSections.mock.calls.at(0)?.[0];
        if (!hookOptions) {
            throw new Error('Expected the hook to build sections');
        }
        const [narrowedRows] = actual.getSections(hookOptions);
        const [fullRows] = actual.getSections({...hookOptions, rules});
        const [rowsWithoutRules] = actual.getSections({...hookOptions, rules: undefined});
        const getRowActions = (rows: typeof fullRows) => rows.map((row) => ('allActions' in row ? row.allActions : undefined));

        // Then every row gets the same actions, because sorting by the action column reads them, and the narrowed
        // collection is a small share of the full one, which is what makes the lookup cheap
        expect(getRowActions(narrowedRows)).toEqual(getRowActions(fullRows));
        expect(getRowActions(fullRows)).not.toEqual(getRowActions(rowsWithoutRules));
        expect(Object.keys(hookOptions.rules ?? {})).toHaveLength(4);
        expect(Object.keys(rules).length).toBeGreaterThan(200);
    });

    it('does not rebuild the sections when unrelated Onyx data changes', () => {
        // Given an expense report search whose sections were built once
        const rules = buildApprovalRulesAmongExpenseRules();
        const data = buildSnapshotData();
        mockApprovalWorkflowRules = approvalWorkflowRulesSelector(rules);
        setOnyxData(buildQueryJSON({type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT}), data, rules);
        const {result, rerender} = renderHook(() => useSearchSections());
        const firstReports = result.current.allReports;
        expect(mockedGetSections).toHaveBeenCalledTimes(1);

        // When data that expense report sections never read gets new references: any report write replaces the report
        // attributes and name-value pairs, any rule write replaces the rule collection, and paging flips the loading flag
        onyxData[ONYXKEYS.DERIVED.REPORT_ATTRIBUTES] = {reports: {}};
        onyxData[ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS] = {};
        onyxData[ONYXKEYS.COLLECTION.RULE] = {...rules};
        onyxData[`${ONYXKEYS.COLLECTION.SNAPSHOT}${SNAPSHOT_HASH}`] = {data, search: {isLoading: true}};
        rerender({});

        // Then the sections are not built again, because rebuilding every row on each of those writes is what froze
        // the report page on accounts where other people keep writing
        expect(mockedGetSections).toHaveBeenCalledTimes(1);
        expect(result.current.allReports).toEqual(firstReports);
        expect(result.current.isSearchLoading).toBe(true);
    });

    it('rebuilds the sections when the snapshot data changes', () => {
        // Given an expense report search whose sections were built once
        const rules = buildApprovalRulesAmongExpenseRules();
        mockApprovalWorkflowRules = approvalWorkflowRulesSelector(rules);
        setOnyxData(buildQueryJSON({type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT}), buildSnapshotData(), rules);
        const {rerender} = renderHook(() => useSearchSections());

        // When the next page of results lands in the snapshot
        onyxData[`${ONYXKEYS.COLLECTION.SNAPSHOT}${SNAPSHOT_HASH}`] = {data: buildSnapshotData(), search: {isLoading: false}};
        rerender({});

        // Then the sections are built again, because the arrows must include the newly loaded reports
        expect(mockedGetSections).toHaveBeenCalledTimes(2);
    });
});
