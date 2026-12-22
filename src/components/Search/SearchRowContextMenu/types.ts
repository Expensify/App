import type {SearchListItem, TransactionListItemType} from '@components/Search/SearchList/ListItem/types';

import type {ReactNode} from 'react';

type SearchRowContextMenuProps = {
    /** The row the menu applies to */
    item: SearchListItem;

    /** Expenses of the row when it is a group */
    itemTransactions?: TransactionListItemType[];

    /** The row itself */
    children: ReactNode;
};

export default SearchRowContextMenuProps;
