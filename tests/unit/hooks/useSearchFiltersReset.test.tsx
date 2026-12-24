import {act, renderHook} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import type * as SearchContext from '@components/Search/SearchContext';
import {SearchQueryContext, useSearchQueryContext} from '@components/Search/SearchContext';
import useSearchFiltersReset from '@components/Search/SearchPageHeader/useSearchFiltersReset';
import type {SearchQueryActionsValue} from '@components/Search/types';

import {setSearchContext} from '@libs/actions/Search';
import type {AppliedSearchResult} from '@libs/AppliedSearch/types';
import Navigation from '@libs/Navigation/Navigation';
import {buildQueryStringWithResetFilters, buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import {useContext} from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

let mockApplySearchQuery: SearchQueryActionsValue['applySearchQuery'];

jest.mock('@components/Search/SearchContext', () => ({
    ...jest.requireActual<typeof SearchContext>('@components/Search/SearchContext'),
    useSearchQueryContext: jest.fn(),
    useSearchQueryActions: () => ({applySearchQuery: mockApplySearchQuery}),
}));
jest.mock('@libs/actions/Search');
jest.mock('@libs/Navigation/Navigation');

const mockUseSearchQueryContext = jest.mocked(useSearchQueryContext);
const defaultQuery = buildSearchQueryJSON('type:expense status:all');
const filteredQuery = buildSearchQueryJSON('type:expense status:all merchant:zzzz');

describe('useSearchFiltersReset', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        jest.clearAllMocks();
        mockApplySearchQuery = undefined;
        const {result} = renderHook(() => useContext(SearchQueryContext));
        mockUseSearchQueryContext.mockReturnValue({
            ...result.current,
            currentSearchQueryJSON: filteredQuery,
            currentDefaultSearchQueryJSON: defaultQuery,
        });
    });

    afterEach(async () => {
        await act(async () => Onyx.clear());
        await waitForBatchedUpdatesWithAct();
    });

    it.each([
        ['changed filters', filteredQuery, true],
        ['default filters', defaultQuery, false],
        ['a keyword only', buildSearchQueryJSON('type:expense status:all lunch'), false],
    ] as const)('computes reset availability for %s', (_description, queryJSON, expected) => {
        // Given an applied query and a view default
        mockUseSearchQueryContext.mockReturnValue({...mockUseSearchQueryContext(), currentSearchQueryJSON: queryJSON});

        // When reset availability is evaluated
        const {result} = renderHook(() => useSearchFiltersReset(), {wrapper: LocaleContextProvider});

        // Then only resettable filter changes enable the action
        expect(result.current.canReset).toBe(expected);
    });

    it.each([true, false])('uses visible filters without a default query (has filter: %s)', async (hasFilter) => {
        // Given an ad-hoc query with no view default
        mockUseSearchQueryContext.mockReturnValue({...mockUseSearchQueryContext(), currentDefaultSearchQueryJSON: undefined});
        await act(async () => Onyx.set(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM, hasFilter ? {merchant: 'zzzz'} : {}));

        // When the same filter mapping used by the bar is evaluated
        const {result} = renderHook(() => useSearchFiltersReset(), {wrapper: LocaleContextProvider});
        await waitForBatchedUpdatesWithAct();

        // Then reset is available exactly when a visible filter exists
        expect(result.current.canReset).toBe(hasFilter);
    });

    it('restores the default query and leaves the search context', async () => {
        // Given a filtered query with view-specific defaults
        if (!filteredQuery) {
            throw new Error('Invalid test query');
        }
        const {result} = renderHook(() => useSearchFiltersReset());

        // When filters are reset
        await act(async () => {
            await result.current.resetFilters();
        });

        // Then the existing navigation reset contract is preserved
        expect(Navigation.setParams).toHaveBeenCalledWith({q: buildQueryStringWithResetFilters(filteredQuery, defaultQuery), rawQuery: undefined});
        expect(setSearchContext).toHaveBeenCalledWith(false);
    });

    it('does nothing without a current query', async () => {
        // Given no applied query
        mockUseSearchQueryContext.mockReturnValue({...mockUseSearchQueryContext(), currentSearchQueryJSON: undefined});
        const {result} = renderHook(() => useSearchFiltersReset());

        // When reset is requested
        await act(async () => {
            await result.current.resetFilters();
        });

        // Then navigation and search context remain untouched
        expect(Navigation.setParams).not.toHaveBeenCalled();
        expect(setSearchContext).not.toHaveBeenCalled();
    });

    it.each(['applied', 'failed', 'superseded'] as const)('waits for persistence before handling a %s Reset', async (status) => {
        // Given a current Reset that is still being persisted
        let finish!: (result: AppliedSearchResult) => void;
        mockApplySearchQuery = () =>
            new Promise<AppliedSearchResult>((resolve) => {
                finish = resolve;
            });
        const {result} = renderHook(() => useSearchFiltersReset());
        let completion!: Promise<void>;
        act(() => {
            completion = result.current.resetFilters();
        });
        expect(setSearchContext).not.toHaveBeenCalled();
        // When persistence settles
        await act(async () => {
            finish({status, isCurrent: () => true});
            await completion;
        });
        // Then only a successful, current Reset clears the context
        expect(setSearchContext).toHaveBeenCalledTimes(status === 'applied' ? 1 : 0);
    });

    it('ignores Reset completion after changing away from and back to the same view', async () => {
        // Given a Reset pending in the first view
        let finish!: (result: AppliedSearchResult) => void;
        mockApplySearchQuery = () =>
            new Promise<AppliedSearchResult>((resolve) => {
                finish = resolve;
            });
        mockUseSearchQueryContext.mockReturnValue({...mockUseSearchQueryContext(), appliedSearchView: 'a'});
        const {result, rerender} = renderHook(() => useSearchFiltersReset());
        let completion!: Promise<void>;
        act(() => {
            completion = result.current.resetFilters();
        });
        // When another view is opened before returning
        mockUseSearchQueryContext.mockReturnValue({...mockUseSearchQueryContext(), appliedSearchView: 'b'});
        rerender({});
        mockUseSearchQueryContext.mockReturnValue({...mockUseSearchQueryContext(), appliedSearchView: 'a'});
        rerender({});
        await act(async () => {
            finish({status: 'applied', isCurrent: () => true});
            await completion;
        });
        // Then the old completion cannot clear the newer view's context
        expect(setSearchContext).not.toHaveBeenCalled();
    });
});
