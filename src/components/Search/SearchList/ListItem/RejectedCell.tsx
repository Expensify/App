/** Cell of the Rejected column. It stays empty while the table shows rows copied from other columns, because the server only sends this value when its column is shown. */
import {useSearchResultsContext} from '@components/Search/SearchContext';

import React from 'react';

import YesNoCell from './YesNoCell';

type RejectedCellProps = {
    declined: boolean | undefined;
};

function RejectedCell({declined}: RejectedCellProps) {
    const {currentSearchResults} = useSearchResultsContext();

    if (declined === undefined && currentSearchResults?.search?.isCopy) {
        return null;
    }

    return <YesNoCell value={!!declined} />;
}

export default RejectedCell;
