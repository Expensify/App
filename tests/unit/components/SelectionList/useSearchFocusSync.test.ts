import {renderHook} from '@testing-library/react-native';

import useSearchFocusSync from '@components/SelectionList/hooks/useSearchFocusSync';

type MockItem = {
    keyForList: string;
    isSelected?: boolean;
};

describe('useSearchFocusSync', () => {
    it('focuses the selected row when the debounced search is cleared and the full list returns', () => {
        const scrollToIndex = jest.fn();
        const setFocusedIndex = jest.fn();
        const filteredData: MockItem[] = [{keyForList: 'match'}];
        const fullData: MockItem[] = [{keyForList: 'a'}, {keyForList: 'b'}, {keyForList: 'selected', isSelected: true}, {keyForList: 'c'}];

        const {rerender} = renderHook(
            ({searchValue, data}: {searchValue: string; data: MockItem[]}) =>
                useSearchFocusSync({
                    searchValue,
                    data,
                    selectedOptionsCount: data.filter((item) => item.isSelected).length,
                    isItemSelected: (item) => !!item.isSelected,
                    canSelectMultiple: false,
                    shouldUpdateFocusedIndex: false,
                    scrollToIndex,
                    setFocusedIndex,
                }),
            {
                initialProps: {
                    searchValue: 'uni',
                    data: filteredData,
                },
            },
        );

        rerender({
            searchValue: '',
            data: fullData,
        });

        expect(scrollToIndex).toHaveBeenCalledWith(2, false);
        expect(setFocusedIndex).toHaveBeenCalledWith(2);
    });

    it('scrolls with scrollToTop instead of to the first row when the search changes and one is given', () => {
        const scrollToIndex = jest.fn();
        const scrollToTop = jest.fn();
        const setFocusedIndex = jest.fn();
        const fullData: MockItem[] = [{keyForList: 'a', isSelected: true}, {keyForList: 'b'}, {keyForList: 'c'}];
        const filteredData: MockItem[] = [{keyForList: 'b'}];

        // Given a multi-select list that passes scrollToTop, as a list with its search input in the list header does
        const {rerender} = renderHook(
            ({searchValue, data}: {searchValue: string; data: MockItem[]}) =>
                useSearchFocusSync({
                    searchValue,
                    data,
                    selectedOptionsCount: data.filter((item) => item.isSelected).length,
                    isItemSelected: (item) => !!item.isSelected,
                    canSelectMultiple: true,
                    shouldUpdateFocusedIndex: true,
                    scrollToIndex,
                    setFocusedIndex,
                    scrollToTop,
                }),
            {
                initialProps: {
                    searchValue: '',
                    data: fullData,
                },
            },
        );

        // When the search filters the list
        rerender({
            searchValue: 'b',
            data: filteredData,
        });

        // Then the list scrolls with scrollToTop, so the header holding the input stays in view, and the first row is focused
        expect(scrollToTop).toHaveBeenCalledTimes(1);
        expect(scrollToIndex).not.toHaveBeenCalled();
        expect(setFocusedIndex).toHaveBeenLastCalledWith(0);

        // When the search is cleared
        rerender({
            searchValue: '',
            data: fullData,
        });

        // Then it scrolls with scrollToTop again, since a multi-select list doesn't scroll back to a selected row
        expect(scrollToTop).toHaveBeenCalledTimes(2);
        expect(scrollToIndex).not.toHaveBeenCalled();
    });
});
