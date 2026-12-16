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
    isDisabled: boolean;
};

type SearchFiltersBarWideProps = {
    queryJSON: SearchQueryJSON;
};

function SearchFiltersBarWideContent({hasErrors, shouldShowFiltersBarLoading, filters, isDisabled}: SearchFiltersBarWideContentProps) {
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
            isDisabled={isDisabled}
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
                // Edit mode keeps the filters in view but doesn't let them change the results under the drafts.
                isDisabled={isTableEditActive}
            />
            <SearchFiltersActionButtons
                // Edit mode's toolbar only offers Discard and Save.
                canReset={canReset && !isTableEditActive}
                canSave={canSave && !isTableEditActive}
                resetFilters={resetFilters}
            />
        </>
    );
}

SearchFiltersBarWide.displayName = 'SearchFiltersBarWide';

export default SearchFiltersBarWide;
