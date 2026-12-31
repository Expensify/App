/** Cell of the Rejected column. It stays empty until the server has answered for the columns on screen, because it only sends this value when its column is shown. */
import {SearchIsWaitingForColumnValuesContext} from '@components/Search/SearchContextDefinitions';

import React, {use} from 'react';

import YesNoCell from './YesNoCell';

type RejectedCellProps = {
    declined: boolean | undefined;
};

function RejectedCell({declined}: RejectedCellProps) {
    const isWaitingForColumnValues = use(SearchIsWaitingForColumnValuesContext);

    if (declined === undefined && isWaitingForColumnValues) {
        return null;
    }

    return <YesNoCell value={!!declined} />;
}

export default RejectedCell;
