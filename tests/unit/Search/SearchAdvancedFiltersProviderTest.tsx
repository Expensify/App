import {act, renderHook} from '@testing-library/react-native';

import type {SearchQueryJSON} from '@components/Search/types';

import type {AppliedSearchResult} from '@libs/AppliedSearch/types';
import Navigation from '@libs/Navigation/Navigation';
import {buildQueryStringWithResetFilters, buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import SearchAdvancedFiltersProvider, {SearchAdvancedFiltersActionContext, SearchAdvancedFiltersContext} from '@pages/Search/SearchAdvancedFiltersProvider';

import CONST from '@src/CONST';
import type {SearchAdvancedFiltersForm} from '@src/types/form';

import {useContext} from 'react';

const mockUseOnyx = jest.fn<[Partial<SearchAdvancedFiltersForm> | undefined], []>();

jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: () => mockUseOnyx(),
}));

const mockGetUpdatedFilterFormValues = jest.fn((current: Record<string, unknown>, next: Record<string, unknown>) => ({...current, ...next}));
const mockSetFilterQueryParams = jest.fn();
let mockApplySearchQuery: jest.Mock | undefined;

jest.mock('@components/Search/hooks/useUpdateFilterQuery', () => ({
    __esModule: true,
    default: () => ({getUpdatedFilterFormValues: mockGetUpdatedFilterFormValues, setFilterQueryParams: mockSetFilterQueryParams}),
}));

const mockUseSearchQueryContext = jest.fn<QueryContext, []>();

jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => mockUseSearchQueryContext(),
    useSearchQueryActions: () => ({applySearchQuery: mockApplySearchQuery}),
}));

const mockSetSearchContext = jest.fn<void, unknown[]>();

jest.mock('@libs/actions/Search', () => ({
    setSearchContext: (...args: unknown[]) => mockSetSearchContext(...args),
}));

jest.mock('@libs/Navigation/Navigation');

function useFilters() {
    return {...useContext(SearchAdvancedFiltersContext), ...useContext(SearchAdvancedFiltersActionContext)};
}

function renderProvider() {
    return renderHook(useFilters, {wrapper: SearchAdvancedFiltersProvider});
}

type QueryContext = {
    currentSearchQueryJSON: SearchQueryJSON | undefined;
    currentDefaultSearchQueryJSON: SearchQueryJSON | undefined;
    appliedSearchScope?: string;
    appliedSearchView?: string;
};

function mockOnyxForm(form: Partial<SearchAdvancedFiltersForm> | undefined) {
    mockUseOnyx.mockReturnValue([form]);
}

function mockQueryContext(context: Partial<QueryContext>) {
    mockUseSearchQueryContext.mockReturnValue({
        currentSearchQueryJSON: undefined,
        currentDefaultSearchQueryJSON: undefined,
        ...context,
    });
}

describe('SearchAdvancedFiltersProvider', () => {
    beforeEach(() => {
        mockUseOnyx.mockReset();
        mockUseSearchQueryContext.mockReset();
        mockGetUpdatedFilterFormValues.mockClear();
        mockSetFilterQueryParams.mockClear();
        mockSetFilterQueryParams.mockReset();
        mockApplySearchQuery = undefined;
        mockSetSearchContext.mockClear();
        jest.mocked(Navigation.setParams).mockClear();
        jest.mocked(Navigation.dismissModal).mockClear();
        // Make dismissModal run the afterTransition callback synchronously so resetFilters/applyFilters take effect.
        jest.mocked(Navigation.dismissModal).mockImplementation((options?: {afterTransition?: () => void}) => options?.afterTransition?.());
    });

    describe.each(['applyFilters', 'resetFilters'] as const)('%s persistence', (action) => {
        function prepare() {
            const query = buildSearchQueryJSON('type:expense merchant:Original');
            mockOnyxForm({type: CONST.SEARCH.DATA_TYPES.EXPENSE, merchant: 'Original'});
            mockQueryContext({currentSearchQueryJSON: query, appliedSearchScope: '1:expenses', appliedSearchView: 'view-a'});
            const resolvers: Array<(status: AppliedSearchResult['status']) => void> = [];
            const submit = jest.fn(
                (_query: unknown, isCurrent: () => boolean) =>
                    new Promise<AppliedSearchResult>((resolve) => {
                        resolvers.push((status) => resolve({status, isCurrent}));
                    }),
            );
            if (action === 'applyFilters') {
                mockSetFilterQueryParams.mockImplementation(submit);
            } else {
                mockApplySearchQuery = submit;
            }
            return {...renderProvider(), resolvers, query};
        }

        it('waits for successful persistence before closing or clearing context', async () => {
            // Given a draft whose submission is still being persisted
            const {result, resolvers} = prepare();
            let completion: Promise<void>;
            act(() => {
                completion = result.current[action]();
            });
            expect(Navigation.dismissModal).not.toHaveBeenCalled();
            expect(mockSetSearchContext).not.toHaveBeenCalled();
            // When the current submission succeeds
            await act(async () => {
                resolvers[0]('applied');
                await completion;
            });
            // Then it closes exactly once, and only Reset clears search context
            expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);
            expect(mockSetSearchContext).toHaveBeenCalledTimes(action === 'resetFilters' ? 1 : 0);
        });

        it('retains the full draft after failure and allows retry', async () => {
            // Given an edited panel and a pending persistence request
            const {result, resolvers} = prepare();
            act(() => {
                result.current.setDraftFilters({merchant: 'Draft'});
            });
            let first: Promise<void>;
            act(() => {
                first = result.current[action]();
            });
            // When persistence fails
            await act(async () => {
                resolvers[0]('failed');
                await first;
            });
            // Then the panel and draft survive, and the same draft can be retried successfully
            expect(result.current.currentDraftFilters.merchant).toBe('Draft');
            expect(Navigation.dismissModal).not.toHaveBeenCalled();
            expect(mockSetSearchContext).not.toHaveBeenCalled();
            let retry: Promise<void>;
            act(() => {
                retry = result.current[action]();
            });
            await act(async () => {
                resolvers[1]('applied');
                await retry;
            });
            expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);
        });

        it.each(['edit', 'view', 'round-trip', 'unmount'] as const)('ignores completion after %s', async (change) => {
            // Given a pending submission
            const {result, resolvers, query, rerender, unmount} = prepare();
            let completion: Promise<void>;
            act(() => {
                completion = result.current[action]();
            });
            // When a newer edit, view change or unmount makes its callbacks obsolete
            if (change === 'edit') {
                act(() => {
                    result.current.setDraftFilters({merchant: 'New'});
                    result.current.setDraftFilters({merchant: 'Original'});
                });
            } else if (change === 'unmount') {
                unmount();
            } else {
                mockQueryContext({currentSearchQueryJSON: query, appliedSearchScope: '1:expenses', appliedSearchView: 'view-b'});
                rerender({});
                if (change === 'round-trip') {
                    mockQueryContext({currentSearchQueryJSON: query, appliedSearchScope: '1:expenses', appliedSearchView: 'view-a'});
                    rerender({});
                }
            }
            await act(async () => {
                resolvers[0]('applied');
                await completion;
            });
            // Then it cannot dismiss another editor or clear context even if values/view match again
            expect(Navigation.dismissModal).not.toHaveBeenCalled();
            expect(mockSetSearchContext).not.toHaveBeenCalled();
        });

        it('ignores an older completion after a newer submission', async () => {
            // Given two pending attempts, including identical query/draft values
            const {result, resolvers} = prepare();
            let first: Promise<void>;
            let second: Promise<void>;
            act(() => {
                first = result.current[action]();
                second = result.current[action]();
            });
            // When the newer attempt succeeds before the older attempt
            await act(async () => {
                resolvers[1]('applied');
                await second;
            });
            await act(async () => {
                resolvers[0]('applied');
                await first;
            });
            // Then completion side effects belong only to the newer submission
            expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);
            expect(mockSetSearchContext).toHaveBeenCalledTimes(action === 'resetFilters' ? 1 : 0);
        });
    });

    describe('shouldShowResetFilters', () => {
        it('is true when the default query filters differ from the current query filters', () => {
            mockOnyxForm({type: CONST.SEARCH.DATA_TYPES.EXPENSE});
            mockQueryContext({
                currentDefaultSearchQueryJSON: buildSearchQueryJSON(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon`),
                currentSearchQueryJSON: buildSearchQueryJSON(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon category:Food`),
            });

            const {result} = renderProvider();

            expect(result.current.shouldShowResetFilters).toBe(true);
        });

        it('is false when the default query filters equal the current query filters', () => {
            mockOnyxForm({type: CONST.SEARCH.DATA_TYPES.EXPENSE});
            mockQueryContext({
                currentDefaultSearchQueryJSON: buildSearchQueryJSON(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon`),
                currentSearchQueryJSON: buildSearchQueryJSON(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon`),
            });

            const {result} = renderProvider();

            expect(result.current.shouldShowResetFilters).toBe(false);
        });

        it('is false when the queries differ only by the keyword', () => {
            mockOnyxForm({type: CONST.SEARCH.DATA_TYPES.EXPENSE});
            mockQueryContext({
                currentDefaultSearchQueryJSON: buildSearchQueryJSON(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon`),
                currentSearchQueryJSON: buildSearchQueryJSON(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon coffee`),
            });

            const {result} = renderProvider();

            expect(result.current.shouldShowResetFilters).toBe(false);
        });

        it('is true when there is no default query JSON and non-type filter is applied', () => {
            mockOnyxForm({type: CONST.SEARCH.DATA_TYPES.EXPENSE, merchant: 'Amazon'});
            mockQueryContext({currentDefaultSearchQueryJSON: undefined});

            const {result} = renderProvider();

            expect(result.current.shouldShowResetFilters).toBe(true);
        });

        it('is false when there is no default query JSON and only the type filter is applied', () => {
            mockOnyxForm({type: CONST.SEARCH.DATA_TYPES.EXPENSE});
            mockQueryContext({currentDefaultSearchQueryJSON: undefined});

            const {result} = renderProvider();

            expect(result.current.shouldShowResetFilters).toBe(false);
        });

        it('is false when there is no default query JSON and no filters', () => {
            mockOnyxForm(undefined);
            mockQueryContext({currentDefaultSearchQueryJSON: undefined});

            const {result} = renderProvider();

            expect(result.current.shouldShowResetFilters).toBe(false);
        });
    });

    describe('resetFilters', () => {
        function parseQuery(query: string) {
            const queryJSON = buildSearchQueryJSON(query);
            if (!queryJSON) {
                throw new Error('Failed to parse query string');
            }
            return queryJSON;
        }

        const currentSearchQueryJSON = parseQuery(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon category:Food`);

        it('navigates to the query the filters reset to', () => {
            mockOnyxForm({type: CONST.SEARCH.DATA_TYPES.EXPENSE});
            const currentDefaultSearchQueryJSON = parseQuery(`type:${CONST.SEARCH.DATA_TYPES.EXPENSE} merchant:Amazon`);
            mockQueryContext({currentDefaultSearchQueryJSON, currentSearchQueryJSON});

            const {result} = renderProvider();
            result.current.resetFilters();

            expect(Navigation.setParams).toHaveBeenCalledWith({q: buildQueryStringWithResetFilters(currentSearchQueryJSON, currentDefaultSearchQueryJSON), rawQuery: undefined});
            expect(mockSetSearchContext).toHaveBeenCalledWith(false);
        });

        it('navigates to the query the filters reset to when there is no default query', () => {
            mockOnyxForm({type: CONST.SEARCH.DATA_TYPES.EXPENSE});
            mockQueryContext({currentDefaultSearchQueryJSON: undefined, currentSearchQueryJSON});

            const {result} = renderProvider();
            result.current.resetFilters();

            expect(Navigation.setParams).toHaveBeenCalledWith({q: buildQueryStringWithResetFilters(currentSearchQueryJSON, undefined), rawQuery: undefined});
            expect(mockSetSearchContext).toHaveBeenCalledWith(false);
        });

        it('does nothing when there is no current query', () => {
            mockOnyxForm({type: CONST.SEARCH.DATA_TYPES.INVOICE});
            mockQueryContext({currentSearchQueryJSON: undefined});

            const {result} = renderProvider();
            result.current.resetFilters();

            expect(Navigation.setParams).not.toHaveBeenCalled();
            expect(mockSetSearchContext).not.toHaveBeenCalled();
        });
    });
});
