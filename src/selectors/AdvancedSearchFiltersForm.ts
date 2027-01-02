import {shouldShowFilter, SKIPPED_SEARCH_FILTERS} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type {SearchAdvancedFiltersForm} from '@src/types/form';
import type {SearchAdvancedFiltersKey} from '@src/types/form/SearchAdvancedFiltersForm';
import ObjectUtils from '@src/types/utils/ObjectUtils';

import type {OnyxEntry} from 'react-native-onyx';

const columnsSelector = (form: OnyxEntry<SearchAdvancedFiltersForm>) => form?.columns;

const hasVisibleFilterChipsSelector = (form: OnyxEntry<SearchAdvancedFiltersForm>) => {
    if (!form) {
        return false;
    }
    const type = form.type ?? CONST.SEARCH.DATA_TYPES.EXPENSE;
    return ObjectUtils.typedKeys<SearchAdvancedFiltersKey, SearchAdvancedFiltersForm[SearchAdvancedFiltersKey]>(form).some((key) =>
        shouldShowFilter(SKIPPED_SEARCH_FILTERS, key, form[key], type),
    );
};

export {columnsSelector, hasVisibleFilterChipsSelector};
