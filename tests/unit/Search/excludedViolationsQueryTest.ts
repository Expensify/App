import {buildFilterFormValuesFromQuery, buildQueryStringFromFilterFormValues, buildSearchQueryJSON, buildSearchQueryString, serializeQueryJSONForBackend} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';

const {TAX_RATE_CHANGED, MISSING_CATEGORY} = CONST.VIOLATIONS;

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
});
