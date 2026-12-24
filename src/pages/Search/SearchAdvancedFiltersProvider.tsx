import useSearchSubmission from '@components/Search/hooks/useSearchSubmission';
import useUpdateFilterQuery from '@components/Search/hooks/useUpdateFilterQuery';
import {useSearchQueryActions, useSearchQueryContext} from '@components/Search/SearchContext';

import useOnyx from '@hooks/useOnyx';

import {setSearchContext} from '@libs/actions/Search';
import Navigation from '@libs/Navigation/Navigation';
import {buildQueryStringWithResetFilters, hasFiltersChangedFromDefault} from '@libs/SearchQueryUtils';
import {shouldShowFilter, SKIPPED_SEARCH_FILTERS} from '@libs/SearchUIUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchAdvancedFiltersForm} from '@src/types/form';
import type {SearchAdvancedFiltersKey} from '@src/types/form/SearchAdvancedFiltersForm';
import ObjectUtils from '@src/types/utils/ObjectUtils';

import React, {useState} from 'react';

type SearchAdvancedFiltersValue = {
    currentDraftFilters: Partial<SearchAdvancedFiltersForm>;
    shouldShowResetFilters: boolean;
    isDraftStale?: boolean;
};

type SearchAdvancedFiltersActionValue = {
    invalidateSubmission: () => void;
    setDraftFilters: (values: Partial<SearchAdvancedFiltersForm>) => void;
    applyFilters: () => Promise<void>;
    resetFilters: () => Promise<void>;
};

const SearchAdvancedFiltersContext = React.createContext<SearchAdvancedFiltersValue>({
    currentDraftFilters: {},
    shouldShowResetFilters: false,
});

const SearchAdvancedFiltersActionContext = React.createContext<SearchAdvancedFiltersActionValue>({
    invalidateSubmission: () => {},
    setDraftFilters: () => {},
    applyFilters: async () => {},
    resetFilters: async () => {},
});

type SearchAdvancedFiltersProviderProps = {
    children: React.ReactNode;
};

function SearchAdvancedFiltersProvider({children}: SearchAdvancedFiltersProviderProps) {
    const [searchAdvancedFiltersForm] = useOnyx(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM);
    const {currentDefaultSearchQueryJSON, currentSearchQueryJSON, appliedSearchScope, appliedSearchView} = useSearchQueryContext();
    const {startSubmission, invalidateSubmission} = useSearchSubmission(appliedSearchView ?? appliedSearchScope);
    const {applySearchQuery} = useSearchQueryActions();
    // Pin the complete query as well as the form. Remote commits may update the applied form while
    // a nested editor owns unconfirmed text that has not reached setDraftFilters yet.
    const [baseline] = useState(() => ({query: currentSearchQueryJSON, form: searchAdvancedFiltersForm ?? {}, scope: appliedSearchScope}));
    const {getUpdatedFilterFormValues, setFilterQueryParams} = useUpdateFilterQuery(baseline.query, baseline.form);

    const [values, setValues] = useState<Partial<SearchAdvancedFiltersForm>>(searchAdvancedFiltersForm ?? {});

    const applyFilters = async () => {
        if (baseline.scope !== appliedSearchScope) {
            return;
        }
        const isCurrent = startSubmission();
        const result = await setFilterQueryParams(values, isCurrent);
        if (isCurrent() && (!result || (result.status === 'applied' && result.isCurrent()))) {
            Navigation.dismissModal();
        }
    };

    const resetFilters = async () => {
        if (!currentSearchQueryJSON || baseline.scope !== appliedSearchScope) {
            return;
        }

        const isCurrent = startSubmission();
        if (applySearchQuery) {
            const result = await applySearchQuery({q: buildQueryStringWithResetFilters(currentSearchQueryJSON, currentDefaultSearchQueryJSON), rawQuery: undefined}, isCurrent);
            if (!isCurrent() || result.status !== 'applied' || !result.isCurrent()) {
                return;
            }
            setSearchContext(false);
            Navigation.dismissModal();
            return;
        }
        Navigation.dismissModal({
            afterTransition: () => {
                if (!isCurrent()) {
                    return;
                }
                Navigation.setParams({q: buildQueryStringWithResetFilters(currentSearchQueryJSON, currentDefaultSearchQueryJSON), rawQuery: undefined});
                setSearchContext(false);
            },
        });
    };

    const setDraftFilters = (newValues: Partial<SearchAdvancedFiltersForm>) => {
        invalidateSubmission();
        setValues((prevValues) => getUpdatedFilterFormValues(prevValues, newValues));
    };

    const searchAdvancedFiltersValue: SearchAdvancedFiltersValue = {
        currentDraftFilters: values,
        isDraftStale: baseline.query?.inputQuery !== currentSearchQueryJSON?.inputQuery,
        shouldShowResetFilters:
            currentDefaultSearchQueryJSON && currentSearchQueryJSON
                ? hasFiltersChangedFromDefault(currentSearchQueryJSON, currentDefaultSearchQueryJSON)
                : !!searchAdvancedFiltersForm &&
                  ObjectUtils.typedKeys<SearchAdvancedFiltersKey, SearchAdvancedFiltersForm[SearchAdvancedFiltersKey]>(searchAdvancedFiltersForm).some((key) =>
                      shouldShowFilter(SKIPPED_SEARCH_FILTERS, key, searchAdvancedFiltersForm?.[key], searchAdvancedFiltersForm?.type),
                  ),
    };

    const searchAdvancedFiltersActionValue: SearchAdvancedFiltersActionValue = {
        invalidateSubmission,
        applyFilters,
        resetFilters,
        setDraftFilters,
    };

    return (
        <SearchAdvancedFiltersContext.Provider value={searchAdvancedFiltersValue}>
            <SearchAdvancedFiltersActionContext.Provider value={searchAdvancedFiltersActionValue}>{children}</SearchAdvancedFiltersActionContext.Provider>
        </SearchAdvancedFiltersContext.Provider>
    );
}

export default SearchAdvancedFiltersProvider;
export {SearchAdvancedFiltersContext, SearchAdvancedFiltersActionContext};
