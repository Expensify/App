import {renderHook} from '@testing-library/react-native';

import useSaveSortedReportIDs from '@hooks/useSaveSortedReportIDs';

import CONST from '@src/CONST';

const mockSetSortedReportIDs = jest.fn<void, [ReadonlyArray<string | undefined>, string, number]>();
const mockClearSortedReportIDs = jest.fn<void, [string]>();
type SearchResultItem = Parameters<typeof useSaveSortedReportIDs>[1][number];

const makeSearchItems = (...reportIDs: string[]): SearchResultItem[] => reportIDs.map((reportID) => ({reportID}));

jest.mock('@components/Search/SearchContext', () => ({
    useSearchResultsActions: () => ({setSortedReportIDs: mockSetSortedReportIDs, clearSortedReportIDs: mockClearSortedReportIDs}),
}));

describe('useSaveSortedReportIDs', () => {
    beforeEach(() => {
        mockSetSortedReportIDs.mockClear();
        mockClearSortedReportIDs.mockClear();
    });

    describe('saving report IDs to context', () => {
        it('stores empty array in context when sorted list is empty', () => {
            renderHook(() => useSaveSortedReportIDs(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, [], 0));

            expect(mockSetSortedReportIDs).toHaveBeenCalledWith([], expect.any(String), 0);
        });

        it('stores only the provided report IDs in context', () => {
            renderHook(() => useSaveSortedReportIDs(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, makeSearchItems('1', '3'), 0));

            expect(mockSetSortedReportIDs).toHaveBeenCalledWith(['1', '3'], expect.any(String), 0);
        });

        it('stores all IDs in context', () => {
            renderHook(() => useSaveSortedReportIDs(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, makeSearchItems('1', '2', '3'), 0));

            expect(mockSetSortedReportIDs).toHaveBeenCalledWith(['1', '2', '3'], expect.any(String), 0);
        });

        it('stores the IDs again when a page lands without changing them', () => {
            // Given a list that stored its report IDs for the first page
            const items = makeSearchItems('1', '2');
            const {rerender} = renderHook(({answeredOffset}: {answeredOffset: number}) => useSaveSortedReportIDs(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, items, answeredOffset), {
                initialProps: {answeredOffset: 0},
            });
            mockSetSortedReportIDs.mockClear();

            // When the next page lands with no rows
            rerender({answeredOffset: CONST.SEARCH.RESULTS_PAGE_SIZE});

            // Then the same IDs are stored for that page, so the report navigation knows the list holds it
            expect(mockSetSortedReportIDs).toHaveBeenCalledWith(['1', '2'], expect.any(String), CONST.SEARCH.RESULTS_PAGE_SIZE);
        });

        it('clears the IDs it stored when the list unmounts', () => {
            // Given a mounted list that stored its report IDs
            const {unmount} = renderHook(() => useSaveSortedReportIDs(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, makeSearchItems('1', '2'), 0));
            const owner = mockSetSortedReportIDs.mock.lastCall?.[1];

            // When the list unmounts
            unmount();

            // Then only the IDs this list stored are cleared, so the report navigation stops reading a list nothing keeps up to date
            expect(mockClearSortedReportIDs).toHaveBeenCalledWith(owner);
        });

        it('clears context when type is not expense-report', () => {
            renderHook(() => useSaveSortedReportIDs(CONST.SEARCH.DATA_TYPES.EXPENSE, makeSearchItems('1', '2'), 0));

            expect(mockSetSortedReportIDs).toHaveBeenCalledWith([], expect.any(String), 0);
        });
    });
});
