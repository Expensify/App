import type {CurrencyListActionsContextType} from '@components/CurrencyListContextProvider/types';
import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';
import type {TransactionCategoryGroupListItemType, TransactionMonthGroupListItemType} from '@components/Search/SearchList/ListItem/types';
import type {SearchQueryJSON} from '@components/Search/types';

import {convertToDisplayStringWithoutCurrencyForLocale} from '@libs/CurrencyUtils';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';
import {
    getDateDisplayValue,
    getSections,
    getSortedTransactionData,
    isTransactionCategoryGroupListItemType,
    isTransactionMonthGroupListItemType,
    mapFiltersFormToLabelValueList,
} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type {TranslationParameters, TranslationPaths} from '@src/languages/types';
import type {SearchAdvancedFiltersForm} from '@src/types/form';
import type {Card, Policy, Report} from '@src/types/onyx';
import type SearchResults from '@src/types/onyx/SearchResults';

import {buildTransactionRow} from '../../utils/collections/searchListItems';
import createMock from '../../utils/createMock';
import {getCurrencyDecimalsLocal} from '../../utils/TestHelper';

const localeCompare = (a: string, b: string) => a.localeCompare(b);
const translate: LocalizedTranslate = <TPath extends TranslationPaths>(path: TPath, ...parameters: TranslationParameters<TPath>) => {
    return parameters.length ? `${path}:${String(parameters.at(0))}` : path;
};
const formatPhoneNumber: LocaleContextProps['formatPhoneNumber'] = (phoneNumber) => phoneNumber;
const convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'] = (amount) => String(amount);

const baseGetSectionsParams = {
    currentAccountID: 1,
    currentUserEmail: '',
    bankAccountList: undefined,
    approvalRulesByPolicyID: undefined,
    conciergeReportID: undefined,
    convertToDisplayString,
    reportAttributes: undefined,
};

const buildGroupedQueryJSON = (groupBy: SearchQueryJSON['groupBy'], sortBy: SearchQueryJSON['sortBy']): SearchQueryJSON => {
    const queryJSON = buildSearchQueryJSON('type:expense');
    if (!queryJSON) {
        throw new Error('Expected expense query to parse');
    }
    return {...queryJSON, groupBy, sortBy, sortOrder: CONST.SEARCH.SORT_ORDER.ASC};
};

describe('SearchUIUtils', () => {
    describe('getDateDisplayValue', () => {
        it.each(['unknown-preset', '2026-02-30'])('omits an invalid On date %s without leaving a label prefix', (on) => {
            // Given a malformed literal date in the single-date field
            const form: Partial<SearchAdvancedFiltersForm> = {dateOn: on};

            // When the date label is built during render
            const label = getDateDisplayValue(CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE, form, translate, undefined);

            // Then no dangling On fragment is produced
            expect(label).toBe('');
        });

        it.each(Object.values(CONST.SEARCH.DATE_PRESETS))('translates the recognized preset %s', (preset) => {
            // Given a known preset, regardless of whether the Insights picker offers it
            const form: Partial<SearchAdvancedFiltersForm> = {dateOn: preset};

            // When the date label is built
            const label = getDateDisplayValue(CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE, form, translate, undefined);

            // Then the preset uses its translated label rather than calendar-date formatting
            expect(label).toBe(`search.filters.date.presets.${preset}`);
        });

        it('continues to display a valid custom day', () => {
            // Given a valid calendar day
            const form: Partial<SearchAdvancedFiltersForm> = {dateOn: '2026-11-08'};

            // When the date label is built
            const label = getDateDisplayValue(CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE, form, translate, undefined);

            // Then the existing localized day label is preserved
            expect(label).toBe('common.on November 8, 2026');
        });
    });

    describe.each([CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_AMOUNT])('%s filter chip', (key) => {
        it.each([
            {operand: '1200.00 JPY', expected: '1,200 JPY'},
            {operand: '-12.00 JPY', expected: '-12 JPY'},
            {operand: '0.00 VND', expected: '0 VND'},
            {operand: '12.00 USD', expected: '12.00 USD'},
            {operand: '1250', expected: '12.50'},
        ])('displays $operand as $expected', ({operand, expected}) => {
            // Given a saved amount whose comparison currency determines its display precision.
            const form: Partial<SearchAdvancedFiltersForm> = {type: CONST.SEARCH.DATA_TYPES.EXPENSE, [`${key}EqualTo`]: operand};
            const formatAmount = (amount: number, currency?: string) => convertToDisplayStringWithoutCurrencyForLocale(CONST.LOCALES.EN, amount, currency, getCurrencyDecimalsLocal);

            // When the chip uses the same localized formatter as the currency context.
            const filters = mapFiltersFormToLabelValueList(form, new Set(), undefined, translate, undefined, localeCompare, formatAmount);

            // Then zero-decimal currencies omit fractions while USD and Any currency keep their precision.
            expect(filters).toContainEqual(expect.objectContaining({key, value: `search.filters.amount.equalTo:${expected}`}));
        });
    });

    it('resets grouped child queries to date-desc sorting', () => {
        const queryJSON = buildGroupedQueryJSON(CONST.SEARCH.GROUP_BY.CATEGORY, CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY);
        const data = createMock<SearchResults['data']>({});
        data[`${CONST.SEARCH.GROUP_PREFIX}food`] = {category: 'Food', count: 1, currency: CONST.CURRENCY.USD, total: 100};

        const [sections] = getSections({
            ...baseGetSectionsParams,
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            data,
            queryJSON,
            groupBy: queryJSON.groupBy,
            dateFnsLocale: undefined,
            translate,
            formatPhoneNumber,
        });

        if (!isTransactionCategoryGroupListItemType(sections[0])) {
            throw new Error('Expected category group section');
        }
        const categorySection: TransactionCategoryGroupListItemType = sections[0];
        expect(categorySection.transactionsQueryJSON?.groupBy).toBeUndefined();
        expect(categorySection.transactionsQueryJSON).toMatchObject({
            sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
        });
    });

    it('resets date-range grouped child queries to date-desc sorting', () => {
        const queryJSON = buildGroupedQueryJSON(CONST.SEARCH.GROUP_BY.MONTH, CONST.SEARCH.TABLE_COLUMNS.GROUP_MONTH);
        const data = createMock<SearchResults['data']>({});
        data[`${CONST.SEARCH.GROUP_PREFIX}january`] = {month: 1, year: 2024, count: 1, total: 100, currency: CONST.CURRENCY.USD};

        const [sections] = getSections({
            ...baseGetSectionsParams,
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            data,
            queryJSON,
            groupBy: queryJSON.groupBy,
            dateFnsLocale: undefined,
            translate,
            formatPhoneNumber,
        });

        if (!isTransactionMonthGroupListItemType(sections[0])) {
            throw new Error('Expected month group section');
        }
        const monthSection: TransactionMonthGroupListItemType = sections[0];
        expect(monthSection.transactionsQueryJSON?.groupBy).toBeUndefined();
        expect(monthSection.transactionsQueryJSON).toMatchObject({
            sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
        });
    });

    it('sorts tax names using the workspace of each expense', () => {
        // Given two workspaces that use the same code for different taxes and an expense without a tax
        const localPolicy = createMock<Policy>({taxRates: {taxes: {sales: {name: 'Local', value: '5%'}}}});
        const cityPolicy = createMock<Policy>({taxRates: {taxes: {sales: {name: 'City', value: '2%'}}}});
        const local = buildTransactionRow(1, 'local', {taxCode: 'sales', policy: localPolicy});
        const city = buildTransactionRow(2, 'city', {taxCode: 'sales', policy: cityPolicy});
        const exempt = buildTransactionRow(3, 'exempt');

        // When the user changes the sort direction
        const rows = [local, city, exempt];
        const sort = (order: 'asc' | 'desc') => getSortedTransactionData([...rows], localeCompare, translate, CONST.SEARCH.TABLE_COLUMNS.TAX_RATE, order);

        // Then the displayed tax names determine order and the blank moves to the opposite end
        expect(sort(CONST.SEARCH.SORT_ORDER.ASC)).toEqual([exempt, city, local]);
        expect(sort(CONST.SEARCH.SORT_ORDER.DESC)).toEqual([local, city, exempt]);
    });

    it('computes each row status rank once and retains the order of tied rows', () => {
        // Given mixed statuses and two rows with the same status in a non-ID order
        let statusReads = 0;
        const draft = createMock<Report>({
            get stateNum() {
                statusReads += 1;
                return CONST.REPORT.STATE_NUM.OPEN;
            },
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        const outstanding = createMock<Report>({
            get stateNum() {
                statusReads += 1;
                return CONST.REPORT.STATE_NUM.SUBMITTED;
            },
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        });
        const first = buildTransactionRow(1, 'first', {report: outstanding});
        const second = buildTransactionRow(2, 'second', {report: draft});
        const third = buildTransactionRow(3, 'third', {report: outstanding});

        // When sorting the flat table by status
        const sorted = getSortedTransactionData([third, second, first], localeCompare, translate, CONST.SEARCH.TABLE_COLUMNS.STATUS, CONST.SEARCH.SORT_ORDER.ASC);

        // Then the server's status order is preserved, each rank is computed once, and equal statuses stay in input order
        expect(sorted).toEqual([second, third, first]);
        expect(statusReads).toBe(3);
    });

    it('sorts grouped transactions newest first', () => {
        const olderTransaction = buildTransactionRow(1, 'older', {date: '2024-01-01', created: '2024-01-01'});
        const newerTransaction = buildTransactionRow(2, 'newer', {date: '2024-02-01', created: '2024-02-01'});
        const transactions = [olderTransaction, newerTransaction];

        const sortedTransactions = getSortedTransactionData(transactions, localeCompare, translate, CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.SORT_ORDER.DESC);

        expect(sortedTransactions.map((transaction) => transaction.keyForList)).toEqual(['newer', 'older']);
    });

    it('sorts the Card column by the displayed card title, not the raw card name', () => {
        // Given three transactions: one whose card has a cardTitle, one whose card is absent from the list (falls back
        // to cardName), and one that is a cash expense (sorts as empty).
        const titledCardID = 111;
        const unlistedCardID = 222;
        const titled = buildTransactionRow(1, 'titled', {cardID: titledCardID, cardName: 'Old backend name', feedCountry: undefined});
        const unlisted = buildTransactionRow(2, 'unlisted', {cardID: unlistedCardID, cardName: 'Zeta card', feedCountry: undefined});
        const cash = buildTransactionRow(3, 'cash', {cardID: undefined, cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME, feedCountry: undefined});

        // When the titled card's cardTitle is "Alpha" and the card list only contains the titled card
        const nonPersonalAndWorkspaceCards = {[titledCardID]: createMock<Card>({cardID: titledCardID, nameValuePairs: {cardTitle: 'Alpha'}})};
        const rows = [titled, unlisted, cash];
        const sort = (order: 'asc' | 'desc') => getSortedTransactionData([...rows], localeCompare, translate, CONST.SEARCH.TABLE_COLUMNS.CARD, order, {nonPersonalAndWorkspaceCards});

        // Then ascending order is: cash (empty → first), "Alpha" (titled), "Zeta card" (unlisted by cardName)
        expect(sort(CONST.SEARCH.SORT_ORDER.ASC).map((t) => t.keyForList)).toEqual(['cash', 'titled', 'unlisted']);
        // And descending is the reverse, with cash last
        expect(sort(CONST.SEARCH.SORT_ORDER.DESC).map((t) => t.keyForList)).toEqual(['unlisted', 'titled', 'cash']);
    });
});
