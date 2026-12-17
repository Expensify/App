import {useContext} from 'react';

import {
    SearchQueryActionsContext,
    SearchQueryContext,
    SearchResultsActionsContext,
    SearchResultsContext,
    SearchResultsUIContext,
    SearchRowSelectionActionsContext,
    SearchSelectionActionsContext,
    SearchSelectionClearGenerationContext,
    SearchSelectionContext,
    SearchShiftRangeGroupsContext,
    SearchShouldUseLiveDataContext,
} from './SearchContextDefinitions';

// Lightweight public surface for search contexts.
// `useOnyx` imports the context instances from here; pulling in the providers (and their useOnyx
// users like useCardFeedsForDisplay) would create a cycle that breaks jest mock resolution in tests
// like ReportActionItemTest. Providers live in `SearchContextProvider.tsx`.

function useSearchQueryContext() {
    return useContext(SearchQueryContext);
}

function useSearchQueryActions() {
    return useContext(SearchQueryActionsContext);
}

function useSearchResultsContext() {
    return useContext(SearchResultsContext);
}

function useSearchResultsUIContext() {
    return useContext(SearchResultsUIContext);
}

function useSearchResultsActions() {
    return useContext(SearchResultsActionsContext);
}

function useSearchSelectionContext() {
    return useContext(SearchSelectionContext);
}

function useSearchSelectionActions() {
    return useContext(SearchSelectionActionsContext);
}

function useSearchRowSelectionActions() {
    return useContext(SearchRowSelectionActionsContext);
}

function useSearchShiftRangeGroups() {
    return useContext(SearchShiftRangeGroupsContext);
}

function useSelectionClearGeneration() {
    return useContext(SearchSelectionClearGenerationContext);
}

export {
    SearchQueryContext,
    SearchQueryActionsContext,
    SearchResultsContext,
    SearchResultsUIContext,
    SearchResultsActionsContext,
    SearchShouldUseLiveDataContext,
    SearchSelectionContext,
    SearchSelectionActionsContext,
    useSearchQueryContext,
    useSearchQueryActions,
    useSearchResultsContext,
    useSearchResultsUIContext,
    useSearchResultsActions,
    useSearchSelectionContext,
    useSearchSelectionActions,
    useSearchRowSelectionActions,
    useSearchShiftRangeGroups,
    useSelectionClearGeneration,
};
