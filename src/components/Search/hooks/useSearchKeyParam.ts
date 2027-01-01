import type {SearchQueryJSON} from '@components/Search/types';

import useBillSearchVisibility from '@hooks/useBillSearchVisibility';
import useCanSendInvoice from '@hooks/useCanSendInvoice';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useOnyx from '@hooks/useOnyx';
import usePreviousDefined from '@hooks/usePreviousDefined';
import useRootNavigationState from '@hooks/useRootNavigationState';

import Navigation, {getDeepestFocusedScreen} from '@libs/Navigation/Navigation';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {BILLS_SEARCH_KEYS, getSearchKeyForDataType, isExistingSearchKey, savedSearchIDToSearchKey, searchKeyToSavedSearchID} from '@libs/SearchKeyUtils';
import {buildSearchQueryJSON, doesQueryMatchSearchContext, haveSameFromFilter, normalizeDatePresetsInQuery} from '@libs/SearchQueryUtils';
import type {SearchTypeMenuItem} from '@libs/SearchUIUtils';
import {getLastSearchQuery} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import ObjectUtils from '@src/types/utils/ObjectUtils';

import type {NavigationState} from '@react-navigation/native';
import type {TupleToUnion} from 'type-fest';

import {useNavigation} from '@react-navigation/native';
import {useEffect} from 'react';

// `usePreviousDefined` keeps the last non-nullish value, so the focused-but-keyless case needs a value of its
// own that isn't `undefined`. An empty string is never a valid search key, so `isExistingSearchKey` rejects it.
const NO_SEARCH_KEY = '';

/** Searches named after their submitter, which only the From filter tells from the search of their whole type */
const OWN_SEARCH_KEYS = [CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES, CONST.SEARCH.SEARCH_KEYS.MY_REPORTS] as const;
type OwnSearchKey = TupleToUnion<typeof OWN_SEARCH_KEYS>;

function isOwnSearchKey(searchKey: SearchKey): searchKey is OwnSearchKey {
    return OWN_SEARCH_KEYS.some((ownSearchKey) => ownSearchKey === searchKey);
}

/**
 * The `searchKey` route param of the focused search screen, or `NO_SEARCH_KEY` when the screen is focused
 * without one (a query that isn't bound to any search key, e.g. a chat type query).
 *
 * Returning `undefined` only when the search screen isn't focused is what lets `usePreviousDefined` keep the
 * last value while something else is focused on top of it (e.g. an RHP), the same way `q` is kept. A plain
 * `usePreviousDefined` can't do that on its own here, because for this param "absent" is a meaningful value.
 */
function selectSearchKeyParam(state: NavigationState | undefined) {
    const focused = getDeepestFocusedScreen(state);
    if (focused?.name !== SCREENS.SEARCH.ROOT) {
        return undefined;
    }
    const searchKey = focused.params?.searchKey;
    return typeof searchKey === 'string' ? searchKey : NO_SEARCH_KEY;
}

/**
 * Resolves search keys from queries. It's kept apart from `useSearchKeyParam` so React Compiler doesn't re-create
 * `getSearchKeyForQuery` with the current query, which would re-render every `useSearchQueryActions` consumer.
 */
function useSearchKeyResolver(suggestedSearches: Partial<Record<SearchKey, SearchTypeMenuItem>>, shouldResolveOwnSearchesFromQuery: boolean, hasBills: boolean) {
    const [searchFilters] = useOnyx(ONYXKEYS.SEARCH_FILTERS);
    const [savedSearches] = useOnyx(ONYXKEYS.SAVED_SEARCHES);

    const canSendInvoices = useCanSendInvoice();

    // The provider already leaves out the searches that exist only for the flatNav beta. Invoices and Bills are also only for
    // users who see those sections. Without them such a search stays keyless, so its last query and column widths are not stored
    // under a search the user doesn't have, and the tab bar doesn't highlight More for a section the More menu doesn't list.
    const suggestedSearchKeys = ObjectUtils.typedKeys(suggestedSearches).filter(
        (searchKey) => (searchKey !== CONST.SEARCH.SEARCH_KEYS.INVOICES || canSendInvoices) && (!BILLS_SEARCH_KEYS.has(searchKey) || hasBills),
    );
    const savedSearchIDs = Object.keys(savedSearches ?? {});

    // Whether the query is the default of the search, or the one the user last left it with, ignoring what its filters hold
    const hasSameSimilarSearchHashAsSearch = (searchKey: SearchKey, queryJSON: SearchQueryJSON | undefined) => {
        const lastSearchFilterQuery = getLastSearchQuery(searchFilters, searchKey);
        const lastSearchFilter = lastSearchFilterQuery ? buildSearchQueryJSON(lastSearchFilterQuery) : undefined;
        return suggestedSearches[searchKey]?.similarSearchHash === queryJSON?.similarSearchHash || lastSearchFilter?.similarSearchHash === queryJSON?.similarSearchHash;
    };

    // Their similarSearchHash ignores whose expenses or reports the From filter holds, so a plain hash match would take another person's for the user's own.
    // They are also tested before the other searches, because an Expenses or Reports last query with a From filter has the same hash.
    // When the caller isn't sure the user has My expenses and My reports, a query is not given its key. An existing `searchKey` param still keeps it, because that is validated against `suggestedSearches` below.
    const isOwnSearchQuery = (searchKey: OwnSearchKey, queryJSON: SearchQueryJSON | undefined) => {
        if (!shouldResolveOwnSearchesFromQuery) {
            return false;
        }
        const ownSearch = suggestedSearches[searchKey];
        if (!ownSearch || !queryJSON) {
            return false;
        }
        return hasSameSimilarSearchHashAsSearch(searchKey, queryJSON) && haveSameFromFilter(queryJSON, ownSearch.searchQueryJSON);
    };

    const doesSuggestedSearchMatchQuery = (searchKey: SearchKey, queryJSON: SearchQueryJSON | undefined) => {
        if (isOwnSearchKey(searchKey) || !hasSameSimilarSearchHashAsSearch(searchKey, queryJSON)) {
            return false;
        }
        // Bill to-do badges count only the current user's bills, so similarSearchHash alone must not match another approver's or payer's query.
        if (searchKey === CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE || searchKey === CONST.SEARCH.SEARCH_KEYS.BILLS_PAY) {
            return doesQueryMatchSearchContext(queryJSON, suggestedSearches[searchKey]?.searchQueryJSON, searchKey);
        }
        return true;
    };

    const getSearchKeyForQuery = (queryJSON: SearchQueryJSON | undefined) => {
        const ownSearchKey = OWN_SEARCH_KEYS.find((searchKey) => isOwnSearchQuery(searchKey, queryJSON));
        if (ownSearchKey) {
            return ownSearchKey;
        }

        const suggestedSearchKey = suggestedSearchKeys.find((searchKey) => doesSuggestedSearchMatchQuery(searchKey, queryJSON));
        if (suggestedSearchKey) {
            return suggestedSearchKey;
        }

        const savedSearchID = savedSearchIDs.find((id) => {
            const savedSearchQuery = savedSearches?.[id].query;
            const lastSavedSearchQuery = getLastSearchQuery(searchFilters, savedSearchIDToSearchKey(id));

            return (
                (savedSearchQuery ? buildSearchQueryJSON(normalizeDatePresetsInQuery(savedSearchQuery))?.hash === queryJSON?.hash : false) ||
                (lastSavedSearchQuery ? buildSearchQueryJSON(lastSavedSearchQuery)?.hash === queryJSON?.hash : false)
            );
        });

        if (savedSearchID) {
            return savedSearchIDToSearchKey(savedSearchID);
        }

        const dataTypeSearchKey = getSearchKeyForDataType(queryJSON?.type);
        return dataTypeSearchKey && suggestedSearchKeys.includes(dataTypeSearchKey) ? dataTypeSearchKey : undefined;
    };

    const getDefaultSearchQueryJSON = (searchKey: SearchKey | undefined) => {
        if (!searchKey) {
            return undefined;
        }

        const savedSearchID = searchKeyToSavedSearchID(searchKey);
        const defaultSearchQueryString = savedSearchID ? savedSearches?.[savedSearchID]?.query : suggestedSearches[searchKey]?.searchQuery;
        return defaultSearchQueryString ? buildSearchQueryJSON(normalizeDatePresetsInQuery(defaultSearchQueryString)) : undefined;
    };

    return {getSearchKeyForQuery, getDefaultSearchQueryJSON, suggestedSearchKeys, savedSearchIDs};
}

/**
 * Owns the search key of the current search: resolves it from the `searchKey` route param (or from the query
 * itself when the param can't be trusted), and writes the resolved key back onto the focused search screen.
 */
function useSearchKeyParam(
    currentSearchQueryJSON: SearchQueryJSON | undefined,
    suggestedSearches: Partial<Record<SearchKey, SearchTypeMenuItem>>,
    {shouldResolveOwnSearchesFromQuery = true}: {shouldResolveOwnSearchesFromQuery?: boolean} = {},
) {
    const navigation = useNavigation();
    const {accountID} = useCurrentUserPersonalDetails();
    const searchKeyParam = useRootNavigationState((state) => selectSearchKeyParam(state ?? navigation.getState()));
    const definedSearchKeyParam = usePreviousDefined(searchKeyParam, accountID);
    const isSearchScreenFocused = searchKeyParam !== undefined;

    // When a bill search renders behind a focused overlay, such as opening a bill in a new tab, compute bill visibility
    // without waiting for Search to gain focus so the background header resolves the Bills search key instead of Spend.
    const isBillSearch = currentSearchQueryJSON?.type === CONST.SEARCH.DATA_TYPES.BILL;
    const {hasBills} = useBillSearchVisibility(isSearchScreenFocused, !isBillSearch);

    const {getSearchKeyForQuery, getDefaultSearchQueryJSON, suggestedSearchKeys, savedSearchIDs} = useSearchKeyResolver(suggestedSearches, shouldResolveOwnSearchesFromQuery, hasBills);

    // The `searchKey` param is sticky: it survives a `Navigation.setParams({q})`, so tweaking a filter keeps the
    // search key. That also means it can outlive the search it names, so it's validated against the query here.
    // For example, the "Card statements" suggested search default filters are Feed and Posted. Once the query drops
    // Posted, it's not a "Card statements" search anymore and the key is ignored in favor of one derived from the
    // query. The same guard covers a stale or hand-written key arriving through a shared link/deeplink.
    const searchKeyFromParam = isExistingSearchKey(definedSearchKeyParam, suggestedSearchKeys, savedSearchIDs) ? definedSearchKeyParam : undefined;
    const paramDefaultSearchQueryJSON = getDefaultSearchQueryJSON(searchKeyFromParam);
    // A saved search is exempt from that validation, because it's the user's own query and they're free to change
    // it however they like without it becoming a different search.
    const isSearchKeyFromParamValid =
        !!searchKeyFromParam && (!!searchKeyToSavedSearchID(searchKeyFromParam) || doesQueryMatchSearchContext(currentSearchQueryJSON, paramDefaultSearchQueryJSON, searchKeyFromParam));

    const currentSearchKey = isSearchKeyFromParamValid ? searchKeyFromParam : getSearchKeyForQuery(currentSearchQueryJSON);
    const currentDefaultSearchQueryJSON = isSearchKeyFromParamValid ? paramDefaultSearchQueryJSON : getDefaultSearchQueryJSON(currentSearchKey);

    useEffect(() => {
        if (!isSearchScreenFocused || isSearchKeyFromParamValid) {
            return;
        }
        Navigation.setParams({searchKey: currentSearchKey});
    }, [isSearchScreenFocused, isSearchKeyFromParamValid, currentSearchKey]);

    return {currentSearchKey, currentDefaultSearchQueryJSON, getSearchKeyForQuery, isSearchKeyConfirmed: isSearchScreenFocused && isSearchKeyFromParamValid};
}

export default useSearchKeyParam;
