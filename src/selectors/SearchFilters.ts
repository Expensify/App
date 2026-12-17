import {getLastSearchQuery} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type SearchFilters from '@src/types/onyx/SearchFilters';

import type {OnyxEntry} from 'react-native-onyx';

const lastExpensesSearchQuerySelector = (searchFilters: OnyxEntry<SearchFilters>): string | undefined => getLastSearchQuery(searchFilters, CONST.SEARCH.SEARCH_KEYS.EXPENSES);

const lastReportsSearchQuerySelector = (searchFilters: OnyxEntry<SearchFilters>): string | undefined => getLastSearchQuery(searchFilters, CONST.SEARCH.SEARCH_KEYS.REPORTS);

const lastMyReportsSearchQuerySelector = (searchFilters: OnyxEntry<SearchFilters>): string | undefined => getLastSearchQuery(searchFilters, CONST.SEARCH.SEARCH_KEYS.MY_REPORTS);

export {lastExpensesSearchQuerySelector, lastReportsSearchQuerySelector, lastMyReportsSearchQuerySelector};
