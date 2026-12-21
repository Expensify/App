import {
    buildFilterFormValuesFromQuery,
    buildQueryStringFromFilterFormValues,
    buildQueryStringWithResetDisplay,
    buildQueryStringWithResetFilters,
    buildSearchQueryJSON,
    buildSearchQueryString,
    hasFiltersChangedFromDefault,
    serializeQueryJSONForBackend,
} from '@libs/SearchQueryUtils';
import {mapFiltersFormToLabelValueList, SKIPPED_SEARCH_FILTERS} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import FILTER_KEYS from '@src/types/form/SearchAdvancedFiltersForm';

import {localeCompare, translateLocal} from '../../utils/TestHelper';

const {TAX_RATE_CHANGED, MISSING_CATEGORY, DUPLICATED_TRANSACTION} = CONST.VIOLATIONS;

describe('excluded violations in Search queries', () => {
    it('reads one or several excluded violations as a list and keeps them through URLs and advanced filters', () => {
        // Given Spend queries with one and with two excluded violation types
        const single = buildSearchQueryJSON(`type:expense excludedViolations:${TAX_RATE_CHANGED}`);
        const several = buildSearchQueryJSON(`type:expense excludedViolations:${TAX_RATE_CHANGED},${MISSING_CATEGORY}`);

        // When Search serializes the query or rebuilds it from the advanced-filter form
        const fromURL = buildSearchQueryJSON(buildSearchQueryString(several));
        const fromForm = several && buildSearchQueryJSON(buildQueryStringFromFilterFormValues(buildFilterFormValuesFromQuery(several, {}, {}, undefined, undefined, {}, {})));

        // Then the parser's single value is still a list, and neither path loses the names or the query identity
        expect(single?.excludedViolations).toEqual([TAX_RATE_CHANGED]);
        expect(several?.excludedViolations).toEqual([TAX_RATE_CHANGED, MISSING_CATEGORY]);
        expect(fromURL).toMatchObject({excludedViolations: [TAX_RATE_CHANGED, MISSING_CATEGORY], hash: several?.hash});
        expect(fromForm).toMatchObject({excludedViolations: [TAX_RATE_CHANGED, MISSING_CATEGORY], hash: several?.hash});
    });

    it.each(['ExcludedViolations', 'excluded-violations'])('reads the %s spelling of the key too', (key) => {
        // Given a typed query that spells the key in another case or in kebab case
        const query = `type:expense ${key}:${TAX_RATE_CHANGED}`;

        // When the query is parsed
        const queryJSON = buildSearchQueryJSON(query);

        // Then the excluded violation isn't dropped
        expect(queryJSON?.excludedViolations).toEqual([TAX_RATE_CHANGED]);
    });

    it('keys a separate snapshot for each set of excluded violations, whatever order they were picked in', () => {
        // Given the same search without exclusions, with one, and with two in either order
        const base = 'type:expense groupBy:violation';
        const queries = [
            base,
            `${base} excludedViolations:${TAX_RATE_CHANGED}`,
            `${base} excludedViolations:${TAX_RATE_CHANGED},${MISSING_CATEGORY}`,
            `${base} excludedViolations:${MISSING_CATEGORY},${TAX_RATE_CHANGED}`,
        ];

        // When each query is parsed, which computes the hash that keys its snapshot
        const [none, one, two, twoReordered] = queries.map((query) => buildSearchQueryJSON(query));

        // Then the results of each set are stored apart, and the order doesn't make a new search
        expect(new Set([none?.hash, one?.hash, two?.hash]).size).toBe(3);
        expect(twoReordered?.hash).toBe(two?.hash);
    });

    it('sends the excluded violations under the name the Search command reads', () => {
        // Given a query that excludes a violation type
        const queryJSON = buildSearchQueryJSON(`type:expense groupBy:violation excludedViolations:${TAX_RATE_CHANGED}`);

        // When it is serialized for the backend
        const serialized: unknown = queryJSON && JSON.parse(serializeQueryJSONForBackend(queryJSON));

        // Then the backend gets insightsExcludedViolationNames, which keeps an expense in through its other violations
        expect(serialized).toMatchObject({insightsExcludedViolationNames: [TAX_RATE_CHANGED]});
        expect(serialized).not.toHaveProperty('excludedViolations');
    });

    it('sends nothing extra for a query without excluded violations', () => {
        // Given an ordinary Spend query
        const queryJSON = buildSearchQueryJSON('type:expense groupBy:violation');

        // When it is serialized for the backend
        const serialized: unknown = queryJSON && JSON.parse(serializeQueryJSONForBackend(queryJSON));

        // Then the request is unchanged
        expect(serialized).not.toHaveProperty('insightsExcludedViolationNames');
    });

    describe('filters bar', () => {
        beforeAll(() => IntlStore.load('en'));

        it('shows the excluded violations as a chip so they can be seen and removed on Spend', () => {
            // Given the filter form of a Spend search opened from Top violations with two excluded types
            const queryJSON = buildSearchQueryJSON(`type:expense groupBy:violation excludedViolations:${DUPLICATED_TRANSACTION},${TAX_RATE_CHANGED}`);
            const form = queryJSON ? buildFilterFormValuesFromQuery(queryJSON, {}, {}, undefined, undefined, {}, {}) : {};

            // When the filters bar builds its chips
            const chips = mapFiltersFormToLabelValueList(form, new Set(), SKIPPED_SEARCH_FILTERS, translateLocal, undefined, localeCompare, (amount) => `${amount}`);

            // Then one chip names the excluded types the way the Violation filter does
            const chip = chips.find((filter) => filter.key === CONST.SEARCH.SYNTAX_ROOT_KEYS.EXCLUDED_VIOLATIONS);
            expect(chip).toMatchObject({
                label: translateLocal('search.filters.excludedViolations'),
                value: `${translateLocal('violations.shortName.duplicatedTransaction')}, ${translateLocal('violations.shortName.taxRateChanged')}`,
            });
        });

        it('drops the exclusion from the query when its chip is cleared', () => {
            // Given a Spend search that excludes a violation type
            const queryJSON = buildSearchQueryJSON(`type:expense groupBy:violation excludedViolations:${DUPLICATED_TRANSACTION}`);
            const form = queryJSON ? buildFilterFormValuesFromQuery(queryJSON, {}, {}, undefined, undefined, {}, {}) : {};

            // When the chip's close button clears the form value
            const query = buildQueryStringFromFilterFormValues({...form, [FILTER_KEYS.EXCLUDED_VIOLATIONS]: undefined});

            // Then the rebuilt query no longer excludes anything
            expect(buildSearchQueryJSON(query)?.excludedViolations).toBeUndefined();
        });

        it('lets Reset clear the exclusion, since it is now a visible filter', () => {
            // Given a Spend search that only differs from its default by an excluded violation type
            const defaultQueryJSON = buildSearchQueryJSON('type:expense groupBy:violation');
            const currentQueryJSON = buildSearchQueryJSON(`type:expense groupBy:violation excludedViolations:${DUPLICATED_TRANSACTION}`);
            if (!defaultQueryJSON || !currentQueryJSON) {
                throw new Error('Failed to parse the queries');
            }

            // When the filters bar checks for changes and the user presses Reset
            const canReset = hasFiltersChangedFromDefault(currentQueryJSON, defaultQueryJSON);
            const resetQueryJSON = buildSearchQueryJSON(buildQueryStringWithResetFilters(currentQueryJSON, defaultQueryJSON));

            // Then Reset is offered and brings back the default search without the exclusion
            expect(canReset).toBe(true);
            expect(resetQueryJSON?.excludedViolations).toBeUndefined();
            expect(resetQueryJSON?.hash).toBe(defaultQueryJSON.hash);
        });
    });

    it('drops the exclusion when the Display Reset removes the violation grouping', () => {
        // Given a violation-grouped Spend search with an exclusion, whose default search isn't grouped
        const defaultQueryJSON = buildSearchQueryJSON('type:expense');
        const currentQueryJSON = buildSearchQueryJSON(`type:expense groupBy:violation excludedViolations:${DUPLICATED_TRANSACTION}`);
        if (!defaultQueryJSON || !currentQueryJSON) {
            throw new Error('Failed to parse the queries');
        }

        // When the user presses Reset in the Display menu
        const resetQueryJSON = buildSearchQueryJSON(buildQueryStringWithResetDisplay(currentQueryJSON, defaultQueryJSON));

        // Then the exclusion goes with the grouping, so expenses that only have the excluded violation are listed again
        expect(resetQueryJSON?.groupBy).toBeUndefined();
        expect(resetQueryJSON?.excludedViolations).toBeUndefined();
    });

    it('keeps the exclusion when the Display Reset keeps the violation grouping', () => {
        // Given a violation-grouped Spend search with an exclusion, whose default search is grouped by violation too
        const defaultQueryJSON = buildSearchQueryJSON('type:expense groupBy:violation');
        const currentQueryJSON = buildSearchQueryJSON(`type:expense groupBy:violation sortOrder:asc excludedViolations:${DUPLICATED_TRANSACTION}`);
        if (!defaultQueryJSON || !currentQueryJSON) {
            throw new Error('Failed to parse the queries');
        }

        // When the user presses Reset in the Display menu
        const resetQueryJSON = buildSearchQueryJSON(buildQueryStringWithResetDisplay(currentQueryJSON, defaultQueryJSON));

        // Then only display options reset, because the exclusion is a filter the grouping still uses
        expect(resetQueryJSON?.excludedViolations).toEqual([DUPLICATED_TRANSACTION]);
    });

    it('drops the default exclusion when the filter Reset removes the violation grouping with its Has pill', () => {
        // Given a saved violation-grouped search with an exclusion, where the user added the violation Has pill that pairs with the grouping
        const defaultQueryJSON = buildSearchQueryJSON(`type:expense groupBy:violation excludedViolations:${DUPLICATED_TRANSACTION}`);
        const currentQueryJSON = buildSearchQueryJSON(`type:expense groupBy:violation has:${CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION} excludedViolations:${DUPLICATED_TRANSACTION}`);
        if (!defaultQueryJSON || !currentQueryJSON) {
            throw new Error('Failed to parse the queries');
        }

        // When the user presses Reset in the filters bar
        const resetQueryJSON = buildSearchQueryJSON(buildQueryStringWithResetFilters(currentQueryJSON, defaultQueryJSON));

        // Then the exclusion goes with the grouping, so expenses that only have the excluded violation are listed again
        expect(resetQueryJSON?.groupBy).toBeUndefined();
        expect(resetQueryJSON?.excludedViolations).toBeUndefined();
    });
});
