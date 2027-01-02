/** Hash of a search without its columns, because other columns keep the rows of a flat list. A grouped list is built again for other columns, so its hash includes them. */
import type {SearchQueryJSON} from '@components/Search/types';

import {getQueryHashes} from './SearchQueryUtils';

function getSearchRowsHash(query: Readonly<SearchQueryJSON>): number {
    return query.groupBy || query.hash < 0 ? query.hash : getQueryHashes({...query, columns: undefined}).primaryHash;
}

export default getSearchRowsHash;
