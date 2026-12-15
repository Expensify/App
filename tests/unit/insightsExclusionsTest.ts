import type {GroupedItem} from '@components/Search/types';

import {buildExclusionsFilterQuery, getExcludedItemKeys, getExclusionItemKey, getExclusionsByGraph, getExclusionsSearchKey} from '@pages/Insights/insightsExclusions';

import CONST from '@src/CONST';

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- only the fields the exclusion key reads are needed
const spender = (accountID: number) => ({groupedBy: CONST.SEARCH.GROUP_BY.FROM, accountID, keyForList: String(accountID)}) as GroupedItem;

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- only the fields the exclusion key reads are needed
const merchant = (name: string) => ({groupedBy: CONST.SEARCH.GROUP_BY.MERCHANT, merchant: name, keyForList: name}) as GroupedItem;

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- only the fields the exclusion key reads are needed
const violationType = (name: string) => ({groupedBy: CONST.SEARCH.GROUP_BY.VIOLATION, violation: name, keyForList: name}) as GroupedItem;

describe('insightsExclusions', () => {
    it('reads the saved exclusions of one chart only', () => {
        // Given exclusions saved for Top spenders and for Violations by submitter
        const searchFilters = {
            [getExclusionsSearchKey(CONST.INSIGHTS.GRAPH.TOP_SPENDERS)]: {query: '["1","2"]', timestamp: ''},
            [getExclusionsSearchKey(CONST.INSIGHTS.GRAPH.VIOLATIONS_BY_SUBMITTER)]: {query: '["3"]', timestamp: ''},
        };

        // When Top spenders reads its exclusions
        const keys = getExcludedItemKeys(searchFilters, CONST.INSIGHTS.GRAPH.TOP_SPENDERS);

        // Then it gets its own list, since each chart keeps a separate one
        expect(keys).toEqual(['1', '2']);
    });

    it('collects the exclusions of the given charts, leaving out charts with none', () => {
        // Given exclusions saved for Top spenders, an emptied list for Top merchants, and exclusions for a chart of another dashboard
        const searchFilters = {
            [getExclusionsSearchKey(CONST.INSIGHTS.GRAPH.TOP_SPENDERS)]: {query: '["1"]', timestamp: ''},
            [getExclusionsSearchKey(CONST.INSIGHTS.GRAPH.TOP_MERCHANTS)]: {query: '[]', timestamp: ''},
            [getExclusionsSearchKey(CONST.INSIGHTS.GRAPH.VIOLATIONS_BY_SUBMITTER)]: {query: '["3"]', timestamp: ''},
        };

        // When the Spend charts' exclusions are collected
        const exclusions = getExclusionsByGraph(searchFilters, [CONST.INSIGHTS.GRAPH.TOP_SPENDERS, CONST.INSIGHTS.GRAPH.TOP_MERCHANTS]);

        // Then only Top spenders is listed, so a cleared list doesn't change the request
        expect(exclusions).toEqual({[CONST.INSIGHTS.GRAPH.TOP_SPENDERS]: ['1']});
    });

    it("sorts each chart's exclusions, so the same set is requested and cached the same way whatever order it was picked in", () => {
        // Given two spenders saved in the order the user picked them
        const searchFilters = {[getExclusionsSearchKey(CONST.INSIGHTS.GRAPH.TOP_SPENDERS)]: {query: '["2","1"]', timestamp: ''}};

        // When the exclusions are collected
        const exclusions = getExclusionsByGraph(searchFilters, [CONST.INSIGHTS.GRAPH.TOP_SPENDERS]);

        // Then they come out sorted
        expect(exclusions).toEqual({[CONST.INSIGHTS.GRAPH.TOP_SPENDERS]: ['1', '2']});
    });

    it('treats a missing or unreadable entry as nothing excluded', () => {
        // Given a chart with no saved entry and a chart whose entry isn't a JSON list
        const searchFilters = {[getExclusionsSearchKey(CONST.INSIGHTS.GRAPH.TOP_MERCHANTS)]: {query: 'not json', timestamp: ''}};

        // When both read their exclusions
        // Then neither excludes anything, so a bad value never hides data
        expect(getExcludedItemKeys(searchFilters, CONST.INSIGHTS.GRAPH.TOP_SPENDERS)).toEqual([]);
        expect(getExcludedItemKeys(searchFilters, CONST.INSIGHTS.GRAPH.TOP_MERCHANTS)).toEqual([]);
    });

    it('keys people by account ID and merchants by name', () => {
        // Given a spender and a merchant row
        // When their exclusion keys are read
        // Then a person is keyed by an ID that survives a name change, and a merchant by its name
        expect(getExclusionItemKey(spender(42))).toBe('42');
        expect(getExclusionItemKey(merchant('Delta Air Lines'))).toBe('Delta Air Lines');
    });

    it('negates the excluded items on the filter the chart groups by', () => {
        // Given excluded spenders and an excluded merchant whose name has a space
        // When the Spend query fragments are built
        // Then each one uses the chart's own filter with the "is not" prefix, quoting values that need it
        expect(buildExclusionsFilterQuery(CONST.SEARCH.GROUP_BY.FROM, ['1', '2'])).toBe('-from:1,2');
        expect(buildExclusionsFilterQuery(CONST.SEARCH.GROUP_BY.MERCHANT, ['Delta Air Lines'])).toBe('-merchant:"Delta Air Lines"');
        expect(buildExclusionsFilterQuery(CONST.SEARCH.GROUP_BY.FROM, [])).toBe('');
    });

    it('negates uncategorized and merchant-less expenses by their placeholder', () => {
        // Given an excluded category and merchant row whose key is empty
        // When the Spend query fragments are built
        // Then the empty value becomes the placeholder Search matches them by, so the filter isn't dropped
        expect(buildExclusionsFilterQuery(CONST.SEARCH.GROUP_BY.CATEGORY, ['Meals', ''])).toBe(`-category:Meals,${CONST.SEARCH.CATEGORY_EMPTY_VALUE}`);
        expect(buildExclusionsFilterQuery(CONST.SEARCH.GROUP_BY.MERCHANT, [''])).toBe(`-merchant:${CONST.SEARCH.MERCHANT_EMPTY_VALUE}`);
    });

    it('negates the Uncategorized group by the placeholder too', () => {
        // Given the Uncategorized group excluded, which GetInsights returns under that name rather than an empty one
        // When the Spend query fragment is built
        // Then it uses the placeholder, since no category is literally named Uncategorized
        expect(buildExclusionsFilterQuery(CONST.SEARCH.GROUP_BY.CATEGORY, [CONST.SEARCH.CATEGORY_DEFAULT_VALUE])).toBe(`-category:${CONST.SEARCH.CATEGORY_EMPTY_VALUE}`);
    });

    it('excludes violation types by name, apart from the violations by submitter and approver', () => {
        // Given a Top violations row and exclusions saved for Top violations and for Violations by submitter
        const searchFilters = {
            [getExclusionsSearchKey(CONST.INSIGHTS.GRAPH.TOP_VIOLATIONS)]: {query: `["${CONST.VIOLATIONS.TAX_RATE_CHANGED}"]`, timestamp: ''},
            [getExclusionsSearchKey(CONST.INSIGHTS.GRAPH.VIOLATIONS_BY_SUBMITTER)]: {query: '["3"]', timestamp: ''},
        };

        // When the row's key, the table's exclusions and its Spend query fragment are read
        // Then the type is keyed by its violation name, the table keeps its own list, and View on Spend leaves out only the name,
        // so an expense with another violation still shows under it
        expect(getExclusionItemKey(violationType(CONST.VIOLATIONS.TAX_RATE_CHANGED))).toBe(CONST.VIOLATIONS.TAX_RATE_CHANGED);
        expect(getExcludedItemKeys(searchFilters, CONST.INSIGHTS.GRAPH.TOP_VIOLATIONS)).toEqual([CONST.VIOLATIONS.TAX_RATE_CHANGED]);
        expect(buildExclusionsFilterQuery(CONST.SEARCH.GROUP_BY.VIOLATION, [CONST.VIOLATIONS.TAX_RATE_CHANGED, CONST.VIOLATIONS.MISSING_CATEGORY])).toBe(
            `${CONST.SEARCH.SYNTAX_ROOT_KEYS.EXCLUDED_VIOLATIONS}:${CONST.VIOLATIONS.TAX_RATE_CHANGED},${CONST.VIOLATIONS.MISSING_CATEGORY}`,
        );
    });

    it('keeps the quotes of a merchant name that starts and ends with one', () => {
        // Given an excluded merchant named with surrounding quotes
        // When the Spend query fragment is built
        // Then the value is quoted again, so the parser doesn't strip the name's own quotes
        expect(buildExclusionsFilterQuery(CONST.SEARCH.GROUP_BY.MERCHANT, ['"Joe"'])).toBe('-merchant:"\\"Joe\\""');
    });
});
