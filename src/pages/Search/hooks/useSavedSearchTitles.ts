import {buildSearchQueryJSON, buildUserReadableQueryString} from '@libs/SearchQueryUtils';
import type {BuildUserReadableQueryStringParams} from '@libs/SearchQueryUtils';

import {hasUnnamedSavedSearchSelector, isUnnamedSavedSearch} from '@src/selectors/SavedSearches';
import type {SaveSearchItem} from '@src/types/onyx/SaveSearch';

import {deepEqual} from 'fast-equals';
import {useDeferredValue, useState} from 'react';

type SavedSearchCollection = Record<string, SaveSearchItem>;

type SavedSearchTitlesHookParams = Omit<BuildUserReadableQueryStringParams, 'queryJSON' | 'autoCompleteWithSpace'> & {
    savedSearches: SavedSearchCollection | undefined;
    enabled?: boolean;
};

/** Returns a map of raw query string → human-readable title for saved searches that have no custom name. Heavy resolution is deferred to avoid blocking the UI. */
function useSavedSearchTitles({savedSearches, translate, formatPhoneNumber, enabled = true, ...rest}: SavedSearchTitlesHookParams): Map<string, string> {
    // `savedSearches`, `translate` and `formatPhoneNumber` are intentionally excluded from the deferred object.
    // `savedSearches` drives which items appear in the list — deferring it would cause a flash
    // `translate` and `formatPhoneNumber` are stable function references that never trigger heavy re-computation on their own.
    // Defer only while resolving titles, since otherwise it just renders the caller twice per write. With no deferred value yet, `?? rest` reads current data, so no flash.
    const shouldResolveTitles = enabled && hasUnnamedSavedSearchSelector(savedSearches);
    const deferredRest = useDeferredValue(shouldResolveTitles ? rest : undefined);
    const titleData = deferredRest ?? rest;
    const {PersonalDetails, reports, taxRates, cardList, cardFeeds, policies, currentUserAccountID, feedKeysWithCards, reportAttributes, bankAccountList} = titleData;

    const titles = new Map<string, string>();

    for (const item of savedSearches && enabled ? Object.values(savedSearches) : []) {
        if (!isUnnamedSavedSearch(item) || titles.has(item.query)) {
            continue;
        }

        const itemJsonQuery = buildSearchQueryJSON(item.query);
        if (!itemJsonQuery) {
            continue;
        }

        const title = buildUserReadableQueryString({
            queryJSON: itemJsonQuery,
            PersonalDetails,
            reports,
            taxRates,
            cardList,
            cardFeeds,
            policies,
            currentUserAccountID,
            autoCompleteWithSpace: false,
            translate,
            formatPhoneNumber,
            feedKeysWithCards,
            reportAttributes,
            bankAccountList,
        });
        titles.set(item.query, title);
    }

    // Inputs like report attributes are replaced on every expense write, even when no title changes. Returning the
    // previous map while the titles are the same keeps every tab built from it from rendering again.
    const [previousTitles, setPreviousTitles] = useState(titles);
    if (deepEqual(previousTitles, titles)) {
        return previousTitles;
    }
    setPreviousTitles(titles);
    return titles;
}

export default useSavedSearchTitles;
