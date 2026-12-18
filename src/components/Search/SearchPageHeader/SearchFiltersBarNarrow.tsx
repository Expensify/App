import useHorizontalSafeAreaBleed from '@components/HorizontalSafeArea/useHorizontalSafeAreaBleed';
import type {SearchQueryJSON} from '@components/Search/types';
import SearchFiltersSkeleton from '@components/Skeletons/SearchFiltersSkeleton';

import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useThemeStyles from '@hooks/useThemeStyles';

import type {SearchFilter} from '@libs/SearchUIUtils';
import shouldAdjustScroll from '@libs/shouldAdjustScroll';

import type {SearchAdvancedFiltersForm} from '@src/types/form';

import React, {useRef} from 'react';
import {FlatList} from 'react-native';

import type {FilterItem} from './useSearchFiltersBar';

import SearchFilterBar from './SearchFilterBar';
import SearchFiltersActionButtons from './SearchFiltersActionButtons';
import useSearchFiltersBar from './useSearchFiltersBar';

type SearchFiltersBarNarrowProps = {
    queryJSON: SearchQueryJSON;

    /** Filters of `queryJSON`, for a search the page is not on */
    filtersForm?: Partial<SearchAdvancedFiltersForm>;
};

function SearchFiltersBarNarrow({queryJSON, filtersForm}: SearchFiltersBarNarrowProps) {
    const styles = useThemeStyles();
    const {pageGutter} = useLayoutSpacing();
    const scrollRef = useRef<FlatList<SearchFilter & FilterItem>>(null);
    const {filters, hasErrors, shouldShowFiltersBarLoading, canReset, canSave, resetFilters} = useSearchFiltersBar(queryJSON, filtersForm);

    const adjustScroll = (info: {distanceFromEnd: number}) => {
        // Workaround for a known React Native bug on Android (https://github.com/facebook/react-native/issues/27504):
        // When the FlatList is scrolled to the end and the last item is deleted, a blank space is left behind.
        // To fix this, we detect when onEndReached is triggered due to an item deletion,
        // and programmatically scroll to the end to fill the space.

        if (!shouldAdjustScroll || info.distanceFromEnd > 0) {
            return;
        }
        scrollRef.current?.scrollToEnd();
    };

    const renderFilterItem = ({item}: {item: SearchFilter & FilterItem}) => <SearchFilterBar item={item} />;

    const data = shouldShowFiltersBarLoading || hasErrors ? [] : filters;
    const {style, contentContainerStyle} = useHorizontalSafeAreaBleed({
        style: [styles.flexRow, styles.overflowScroll, styles.flexGrow0, (!!data.length || canSave || canReset) && styles.mb4],
        contentContainerStyle: [styles.flexRow, styles.flexGrow0, styles.gap2, pageGutter, styles.alignItemsCenter],
        horizontal: true,
    });

    return (
        <FlatList
            horizontal
            keyboardShouldPersistTaps="always"
            style={style}
            contentContainerStyle={contentContainerStyle}
            ref={scrollRef}
            showsHorizontalScrollIndicator={false}
            data={data}
            keyExtractor={(item) => item.id}
            renderItem={renderFilterItem}
            onEndReached={adjustScroll}
            onEndReachedThreshold={0.75}
            ListHeaderComponent={shouldShowFiltersBarLoading ? <SearchFiltersSkeleton shouldAnimate /> : undefined}
            ListFooterComponent={
                <SearchFiltersActionButtons
                    canReset={canReset}
                    canSave={canSave}
                    resetFilters={resetFilters}
                />
            }
        />
    );
}

SearchFiltersBarNarrow.displayName = 'SearchFiltersBarNarrow';

export default SearchFiltersBarNarrow;
export type {SearchFiltersBarNarrowProps};
