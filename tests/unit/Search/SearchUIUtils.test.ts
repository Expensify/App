import type {CurrencyListActionsContextType} from '@components/CurrencyListContextProvider/types';
import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';
import type {TransactionCategoryGroupListItemType, TransactionMonthGroupListItemType} from '@components/Search/SearchList/ListItem/types';
import type {SearchQueryJSON} from '@components/Search/types';

import {convertToDisplayStringWithoutCurrencyForLocale} from '@libs/CurrencyUtils';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';
import {
    getChatReportForBulkPay,
    getDateDisplayValue,
    getSections,
    getSortedTransactionData,
    isTransactionCategoryGroupListItemType,
    isTransactionMonthGroupListItemType,
    mapFiltersFormToLabelValueList,
} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type {TranslationParameters, TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchAdvancedFiltersForm} from '@src/types/form';
import type {Report} from '@src/types/onyx';
import type SearchResults from '@src/types/onyx/SearchResults';

import Onyx from 'react-native-onyx';

import {buildTransactionRow} from '../../utils/collections/searchListItems';
import createMock from '../../utils/createMock';
import {getCurrencyDecimalsLocal} from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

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

    describe('getChatReportForBulkPay', () => {
        beforeAll(() => {
            Onyx.init({keys: ONYXKEYS});
            return waitForBatchedUpdates();
        });

        afterAll(() => Onyx.clear());

        it('ignores the REPORT_DRAFT collection when resolving the chat of a report being paid', async () => {
            // Given a chat that exists only in REPORT_DRAFT, and an expense report that points at it. Only the chats of
            // a workspace still being created and the share flow's optimistic chats are ever written to REPORT_DRAFT,
            // and a search row comes from the server, so the chat behind one is never still a draft.
            const draftOnlyChatReportID = '66414';
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${draftOnlyChatReportID}`, {
                reportID: draftOnlyChatReportID,
                type: CONST.REPORT.TYPE.CHAT,
            });
            await waitForBatchedUpdates();

            // When bulk pay resolves that chat with neither a search snapshot nor a loaded report to read it from
            const iouReport = {reportID: '66415', chatReportID: draftOnlyChatReportID} as Report;
            const chatReport = getChatReportForBulkPay(iouReport, undefined, undefined, undefined);

            // Then nothing resolves, because the lookup no longer falls back to the REPORT_DRAFT collection
            // (https://github.com/Expensify/App/issues/66414)
            expect(chatReport).toBeUndefined();
        });
    });

    it('sorts grouped transactions newest first', () => {
        const olderTransaction = buildTransactionRow(1, 'older', {date: '2024-01-01', created: '2024-01-01'});
        const newerTransaction = buildTransactionRow(2, 'newer', {date: '2024-02-01', created: '2024-02-01'});
        const transactions = [olderTransaction, newerTransaction];

        const sortedTransactions = getSortedTransactionData(transactions, localeCompare, translate, CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.SORT_ORDER.DESC);

        expect(sortedTransactions.map((transaction) => transaction.keyForList)).toEqual(['newer', 'older']);
    });
});
