import type {SearchQueryJSON} from '@components/Search/types';

import type {SearchKey} from '@libs/SearchKeyUtils';
/**
 * Represents the parameters from the previous search invocation.
 * This is used to persist search arguments between navigations within reports,
 * and allows loading more search results as the user continues navigating.
 */
type LastSearchParams = {
    /**
     * Indicates whether there are more results available beyond the last search.
     */
    hasMoreResults?: boolean;

    queryJSON?: Readonly<SearchQueryJSON>;
    /**
     * The current offset used in pagination for fetching the previous set of results.
     */
    offset?: number;

    /**
     *Optional witch field contain search key for last search performed
     */
    searchKey?: SearchKey;
};

export default LastSearchParams;
