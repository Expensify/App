import type {SearchQueryJSON} from '@components/Search/types';
import SearchFiltersSkeleton from '@components/Skeletons/SearchFiltersSkeleton';

import useExpenseTableEditMode from '@hooks/useExpenseTableEditMode';

import React from 'react';

import type {UseSearchFiltersBarResult} from './useSearchFiltersBar';

import SearchFilterBar from './SearchFilterBar';
import SearchFiltersActionButtons from './SearchFiltersActionButtons';
import useSearchFiltersBar from './useSearchFiltersBar';

type SearchFiltersBarWideContentProps = {
    hasErrors: boolean;
    shouldShowFiltersBarLoading: boolean;
    filters: UseSearchFiltersBarResult['filters'];
};

type SearchFiltersBarWideProps = {
    queryJSON: SearchQueryJSON;
};

function SearchFiltersBarWideContent({hasErrors, shouldShowFiltersBarLoading, filters}: SearchFiltersBarWideContentProps) {
    if (hasErrors) {
        return null;
    }

    if (shouldShowFiltersBarLoading) {
        return <SearchFiltersSkeleton shouldAnimate />;
    }

    return filters.map((item) => (
        <SearchFilterBar
            key={item.id}
            item={item}
        />
    ));
}

function SearchFiltersBarWide({queryJSON}: SearchFiltersBarWideProps) {
    const {filters, hasErrors, shouldShowFiltersBarLoading, canReset, canSave, resetFilters} = useSearchFiltersBar(queryJSON);
    const {isActive: isTableEditActive} = useExpenseTableEditMode();

    return (
        <>
            <SearchFiltersBarWideContent
                hasErrors={hasErrors}
                shouldShowFiltersBarLoading={shouldShowFiltersBarLoading}
                filters={filters}
            />
            <SearchFiltersActionButtons
                // Edit mode's toolbar only offers Discard and Save, so a second Save for the search would be confusing.
                canReset={canReset && !isTableEditActive}
                canSave={canSave && !isTableEditActive}
                resetFilters={resetFilters}
            />
        </>
    );
}

SearchFiltersBarWide.displayName = 'SearchFiltersBarWide';

export default SearchFiltersBarWide;
