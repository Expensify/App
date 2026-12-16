import {shouldShowFilter, SKIPPED_SEARCH_FILTERS} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type {SearchAdvancedFiltersForm} from '@src/types/form';
import type {SearchAdvancedFiltersKey} from '@src/types/form/SearchAdvancedFiltersForm';

import type {OnyxEntry} from 'react-native-onyx';

const columnsSelector = (form: OnyxEntry<SearchAdvancedFiltersForm>) => form?.columns;

const hasVisibleFilterChipsSelector = (form: OnyxEntry<Partial<SearchAdvancedFiltersForm>>) => {
    const type = form?.type ?? CONST.SEARCH.DATA_TYPES.EXPENSE;
    return Object.entries(form ?? {}).some(([key, value]) => shouldShowFilter(SKIPPED_SEARCH_FILTERS, key as SearchAdvancedFiltersKey, value, type));
};

export {columnsSelector, hasVisibleFilterChipsSelector};
