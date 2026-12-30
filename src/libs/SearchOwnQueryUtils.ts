/** Detects the bare "own" Search query (e.g. My reports, My expenses): one type, filtered only by From the current user. */
import type {SearchQueryJSON} from '@components/Search/types';

import CONST from '@src/CONST';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';

import {FOOTER_FILTER_KEYS} from './SearchQueryUtils';

/** Whether the query is only the given type filtered by From the current user, like My reports or My expenses. Footer filters are ignored. */
function isDefaultOwnQuery(queryJSON: SearchQueryJSON | Readonly<SearchQueryJSON>, type: SearchDataTypes, accountID: number) {
    const nonFooterFilters = queryJSON.flatFilters.filter((filter) => !FOOTER_FILTER_KEYS.has(filter.key));

    // Every From clause is a separate filter, so a repeated one (e.g. `from:me -from:me`) must not pass as the bare own query.
    const fromFilter = nonFooterFilters.length === 1 ? nonFooterFilters.at(0) : undefined;
    if (queryJSON.type !== type || queryJSON.groupBy || fromFilter?.key !== CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM || fromFilter.filters.length !== 1) {
        return false;
    }

    const [{operator, value}] = fromFilter.filters;
    return operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO && `${value}` === `${accountID}`;
}

export default isDefaultOwnQuery;
