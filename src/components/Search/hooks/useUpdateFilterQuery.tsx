import {useSearchQueryActions, useSearchQueryContext} from '@components/Search/SearchContext';
import type {SearchQueryJSON} from '@components/Search/types';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import type {AppliedSearchResult} from '@libs/AppliedSearch/types';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import {markQueryAsRefinement} from '@libs/SearchQueryRefinement';
import {
    buildFilterQueryWithSortDefaults,
    buildSearchQueryJSON,
    getSearchRootDestinationFromRootState,
    hasValuesIncludeViolationFilter,
    isFilterSupported,
    VIOLATION_HAS_VALUES,
} from '@libs/SearchQueryUtils';
import {filterValidHasValues} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchAdvancedFiltersForm} from '@src/types/form';
import {getEmptyObject} from '@src/types/utils/EmptyObject';

function useUpdateFilterQuery(queryJSON: SearchQueryJSON | undefined, draftBaseline?: Partial<SearchAdvancedFiltersForm>) {
    const {translate} = useLocalize();
    const {getSearchKeyForQuery, applySearchQuery} = useSearchQueryActions();
    const {currentSearchKey} = useSearchQueryContext();
    const [appliedFiltersForm = getEmptyObject<Partial<SearchAdvancedFiltersForm>>()] = useOnyx(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM);
    const searchAdvancedFiltersForm = draftBaseline ?? appliedFiltersForm;
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);

    function getUpdatedFilterFormValues(currentValues: Partial<SearchAdvancedFiltersForm>, newValues: Partial<SearchAdvancedFiltersForm>) {
        const updatedFilterFormValues: Partial<SearchAdvancedFiltersForm> = {
            ...currentValues,
            ...newValues,
        };

        if (updatedFilterFormValues.type !== currentValues.type) {
            updatedFilterFormValues.columns = [];
            updatedFilterFormValues.status = undefined;
            updatedFilterFormValues.statusNot = undefined;
            updatedFilterFormValues.has = filterValidHasValues(updatedFilterFormValues.has, updatedFilterFormValues.type, translate);
            updatedFilterFormValues.hasNot = filterValidHasValues(updatedFilterFormValues.hasNot, updatedFilterFormValues.type, translate);
        }

        const hasViolationStages = hasValuesIncludeViolationFilter(updatedFilterFormValues.has);

        // Positive violation filters and grouping depend on explicit Has stages once selected. Clearing those stages,
        // including through a Type change, clears their dependents; typed queries without explicit stages stay implicit.
        if (hasValuesIncludeViolationFilter(currentValues.has) && !hasViolationStages) {
            updatedFilterFormValues.violationName = undefined;
            if (updatedFilterFormValues.groupBy === CONST.SEARCH.GROUP_BY.VIOLATION) {
                updatedFilterFormValues.groupBy = undefined;
            }
        }

        const isViolationGroupingAdded = updatedFilterFormValues.groupBy === CONST.SEARCH.GROUP_BY.VIOLATION && currentValues.groupBy !== CONST.SEARCH.GROUP_BY.VIOLATION;
        const isPositiveViolationEdited =
            CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION in newValues &&
            !!updatedFilterFormValues.violationName?.length &&
            isFilterSupported(CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION, updatedFilterFormValues.type ?? CONST.SEARCH.DATA_TYPES.EXPENSE);

        // Only explicit Violation or grouping edits add stages. Negated Has must remain a single filter, not gain a conflicting positive Has.
        if (!hasViolationStages && !updatedFilterFormValues.hasNot?.length && (isViolationGroupingAdded || isPositiveViolationEdited)) {
            updatedFilterFormValues.has = [...(updatedFilterFormValues.has ?? []), ...VIOLATION_HAS_VALUES];
        }

        // The group currency only sets the currency of the group totals, so it goes with the grouping, whether the grouping was cleared
        // or the new type can't be grouped and building the query drops it.
        const isGrouped = !!updatedFilterFormValues.groupBy && isFilterSupported(CONST.SEARCH.SYNTAX_ROOT_KEYS.GROUP_BY, updatedFilterFormValues.type ?? CONST.SEARCH.DATA_TYPES.EXPENSE);
        if (!!currentValues.groupBy && !isGrouped) {
            updatedFilterFormValues.groupCurrency = undefined;
        }

        if (updatedFilterFormValues.groupBy !== currentValues.groupBy) {
            updatedFilterFormValues.columns = [];
        }

        // Excluded violation types only leave rows out of the violation grouping, so they go with it
        if (updatedFilterFormValues.groupBy !== CONST.SEARCH.GROUP_BY.VIOLATION) {
            updatedFilterFormValues.excludedViolations = undefined;
        }

        return updatedFilterFormValues;
    }

    function setFilterQueryParams(values: Partial<SearchAdvancedFiltersForm>, isCurrent: () => boolean = () => true): Promise<AppliedSearchResult> | void {
        const queryString = buildFilterQueryWithSortDefaults(values, {view: searchAdvancedFiltersForm.view, groupBy: searchAdvancedFiltersForm.groupBy}, queryJSON ?? {}, policies) ?? '';
        if (!queryString) {
            return Promise.resolve({status: 'superseded', isCurrent: () => false});
        }

        const shouldResetSearchKey = !!values.type && values.type !== searchAdvancedFiltersForm.type;

        if (applySearchQuery) {
            const searchKey = shouldResetSearchKey ? getSearchKeyForQuery(buildSearchQueryJSON(queryString)) : currentSearchKey;
            return applySearchQuery({q: queryString, rawQuery: undefined, searchKey}, isCurrent);
        }

        // Legacy entry points remain local until their explicit scope transitions are migrated.
        markQueryAsRefinement(queryString);

        const params = {q: queryString, rawQuery: undefined, ...(shouldResetSearchKey && {searchKey: getSearchKeyForQuery(buildSearchQueryJSON(queryString))})};
        const target = getSearchRootDestinationFromRootState(navigationRef.getRootState());
        if (target?.routeKey && target.navigatorKey) {
            Navigation.setParams(params, target.routeKey, target.navigatorKey);
        } else {
            Navigation.setParams(params);
        }
    }

    function updateFilterQueryParams(values: Partial<SearchAdvancedFiltersForm>, isCurrent?: () => boolean) {
        return setFilterQueryParams(getUpdatedFilterFormValues(searchAdvancedFiltersForm, values), isCurrent);
    }

    return {getUpdatedFilterFormValues, setFilterQueryParams, updateFilterQueryParams};
}

export default useUpdateFilterQuery;
