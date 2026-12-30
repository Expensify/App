import type {SearchListItem} from '@components/Search/SearchList/ListItem/types';
import type {SearchColumnType} from '@components/Search/types';
import type {ExtendedTargetedEvent} from '@components/SelectionList/ListItem/types';

import type {CardList, Transaction} from '@src/types/onyx';

import type {FlashListProps, FlashListRef} from '@shopify/flash-list';
import type {RefObject} from 'react';
import type {NativeSyntheticEvent} from 'react-native';

type BaseSearchListProps = Pick<
    FlashListProps<SearchListItem>,
    | 'onScroll'
    | 'contentContainerStyle'
    | 'onEndReached'
    | 'onEndReachedThreshold'
    | 'ListFooterComponent'
    | 'onViewableItemsChanged'
    | 'keyExtractor'
    | 'showsVerticalScrollIndicator'
    | 'onLayout'
    | 'stickyHeaderIndices'
    | 'stickyHeaderConfig'
    | 'overrideItemLayout'
> & {
    data: SearchListItem[];

    /** Hash of the displayed results when a flat list is reused across searches. */
    resultsHash?: number;

    /** The select-all bar. Pinned above the list, or scrolled with the rows where the page header scrolls away too. */
    selectionTopBar?: React.JSX.Element;

    renderItem: (item: SearchListItem, index: number, onFocus?: (event: NativeSyntheticEvent<ExtendedTargetedEvent>) => void) => React.JSX.Element;

    /** The columns that might change to trigger re-render via extraData */
    columns: SearchColumnType[];

    /** The transactions that might trigger re-render via extraData */
    newTransactions: Transaction[];

    flattenedItemsLength: number;

    /** The callback, which is run when a row is pressed */
    onSelectRow: (item: SearchListItem) => void;

    ref: RefObject<FlashListRef<SearchListItem> | null>;
    scrollToIndex?: (index: number, animated?: boolean) => void;

    /** Precomputed attendee-tracking boolean (derived from policy-for-moving-expenses) */
    isAttendeesEnabledForMovingPolicy?: boolean;

    /** Non-personal and workspace cards for triggering re-render via extraData */
    nonPersonalAndWorkspaceCards?: CardList;

    /** Function to determine item type for FlashList recycling */
    getItemType?: (item: SearchListItem, index: number) => string | number | undefined;

    /** Indexes to skip during keyboard arrow navigation */
    disabledIndexes?: readonly number[];
};

export default BaseSearchListProps;
