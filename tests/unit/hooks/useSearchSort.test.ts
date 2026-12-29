import {act, renderHook} from '@testing-library/react-native';

import useFilterPopupSubmission from '@components/Search/hooks/useFilterPopupSubmission';
import useSearchSort from '@components/Search/hooks/useSearchSort';

import type {AppliedSearchQuery, AppliedSearchResult} from '@libs/AppliedSearch/types';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

const mockApply = jest.fn<Promise<AppliedSearchResult>, [AppliedSearchQuery, (() => boolean)?]>();
const mockClearSelection = jest.fn();
jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => ({appliedSearchScope: '1:expenses', appliedSearchView: 'table'}),
    useSearchQueryActions: () => ({applySearchQuery: mockApply}),
    useSearchSelectionActions: () => ({clearSelectedTransactions: mockClearSelection}),
}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));

function setup() {
    const query = buildSearchQueryJSON('type:expense merchant:Original');
    if (!query) {
        throw new Error('Invalid fixture query');
    }
    const onSort = jest.fn();
    const finish: Array<(status: AppliedSearchResult['status']) => void> = [];
    mockApply.mockImplementation(
        (_query, isCurrent = () => true) =>
            new Promise<AppliedSearchResult>((resolve) => {
                finish.push((status) => resolve({status, isCurrent}));
            }),
    );
    return {
        ...renderHook(() => {
            const {sort} = useSearchSort(query, onSort);
            return useFilterPopupSubmission(sort, 'table-sort');
        }),
        finish,
        onSort,
    };
}

describe('shared persisted sorting', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });
    it.each(['applied', 'failed', 'superseded'] as const)('defers table selection and presentation effects until a current %s completion', async (status) => {
        // Given a table-header sort whose complete query is not yet persisted
        const {result, finish, onSort} = setup();
        let completion: ReturnType<typeof result.current.submit>;
        act(() => {
            completion = result.current.submit({sortBy: 'amount', sortOrder: 'asc'});
        });
        expect(mockApply.mock.calls[0]?.[0].q).toContain('merchant*:Original');
        expect(mockApply.mock.calls[0]?.[0].rawQuery).toBeUndefined();
        expect(mockClearSelection).not.toHaveBeenCalled();
        expect(onSort).not.toHaveBeenCalled();
        // When persistence completes
        await act(async () => {
            finish[0](status);
            await completion;
        });
        // Then only current successful persistence clears selection and starts the sort presentation
        expect(mockClearSelection).toHaveBeenCalledTimes(status === 'applied' ? 1 : 0);
        expect(onSort).toHaveBeenCalledTimes(status === 'applied' ? 1 : 0);
    });

    it('does not run stale table-sort effects after a newer submission', async () => {
        // Given two overlapping header sort requests
        const {result, finish, onSort} = setup();
        let first: ReturnType<typeof result.current.submit>;
        let second: ReturnType<typeof result.current.submit>;
        act(() => {
            first = result.current.submit({sortBy: 'amount', sortOrder: 'asc'});
            second = result.current.submit({sortBy: 'date', sortOrder: 'desc'});
        });
        // When they finish newest-first
        await act(async () => {
            finish[1]('applied');
            await second;
            finish[0]('applied');
            await first;
        });
        // Then only the latest request owns selection/presentation effects
        expect(mockClearSelection).toHaveBeenCalledTimes(1);
        expect(onSort).toHaveBeenCalledTimes(1);
    });
});
