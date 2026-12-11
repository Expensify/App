import {act, renderHook} from '@testing-library/react-native';

import useSelectionListSearch from '@hooks/useSelectionListSearch';

import CONST from '@src/CONST';

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string) => key}),
}));

type Item = {value: string; text: string; keyForList: string; isSelected?: boolean};

const buildItem = (value: string): Item => ({value, text: value, keyForList: value});

/** Build `count` items ("Item 01"…) with the one at `selectedIndex` marked selected. */
const buildItems = (count: number, selectedIndex: number): Item[] =>
    Array.from({length: count}, (_, index) => {
        const value = String(index + 1).padStart(2, '0');
        return {value, text: `Item ${value}`, keyForList: value, isSelected: index === selectedIndex};
    });

describe('useSelectionListSearch', () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();
    });

    const searchAndSettle = (setSearchValue: (value: string) => void, value: string) => {
        act(() => {
            setSearchValue(value);
        });
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.SEARCH_OPTION_LIST_DEBOUNCE_TIME);
        });
    };

    it('leaves headerMessage unset when no noResultsMessage is given', () => {
        // Given a list searched without a no-results message, because the caller renders its own empty state
        const data = [buildItem('apple')];
        const {result} = renderHook(() => useSelectionListSearch(data));

        // When a search matches nothing
        searchAndSettle(result.current.textInputOptions.onChangeText, 'zzzz');

        // Then the hook stays silent and leaves the empty list to the caller
        expect(result.current.filteredData).toEqual([]);
        expect(result.current.textInputOptions.headerMessage).toBeUndefined();
    });

    it('shows the no-results message when a search matches nothing', () => {
        // Given a list searched with a no-results message
        const data = [buildItem('apple')];
        const {result} = renderHook(() => useSelectionListSearch(data, 'common.noResultsFound'));

        // When a search matches nothing
        searchAndSettle(result.current.textInputOptions.onChangeText, 'zzzz');

        // Then the message is surfaced, so the list is not left blank with no explanation
        expect(result.current.filteredData).toEqual([]);
        expect(result.current.textInputOptions.headerMessage).toBe('common.noResultsFound');
    });

    it('does not show the no-results message before any search is typed', () => {
        // Given a list searched with a no-results message
        const data = [buildItem('apple')];

        // When the picker is opened and nothing has been typed
        const {result} = renderHook(() => useSelectionListSearch(data, 'common.noResultsFound'));

        // Then nothing is shown, since a full list is not a failed search
        expect(result.current.textInputOptions.headerMessage).toBeUndefined();
    });

    it('pins the selected item to the top of a long list', () => {
        // Given a long list (>= item-limit threshold) whose selected item sits in the middle
        const data = buildItems(13, 6);

        // When the hook orders the list
        const {result} = renderHook(() => useSelectionListSearch(data));

        // Then the selected item is moved to the top (it would otherwise be in its natural 7th position)
        expect(result.current.filteredData.at(0)?.value).toBe('07');
        expect(result.current.filteredData.at(0)?.value).not.toBe('01');
    });

    it('pins the saved selection once the list loads asynchronously', () => {
        // Given the list renders before its data has loaded from Onyx
        const {result, rerender} = renderHook((data: Item[]) => useSelectionListSearch(data), {initialProps: [] as Item[]});
        expect(result.current.filteredData).toEqual([]);

        // When the data arrives with the 7th item already selected
        rerender(buildItems(13, 6));

        // Then the saved selection is pinned to the top, even though the first render was empty
        expect(result.current.filteredData.at(0)?.value).toBe('07');
    });

    it('pins every pre-selected item to the top of a long multi-select list', () => {
        // Given a long list with three pre-selected items scattered through it
        const data = Array.from({length: 13}, (_, index) => {
            const value = String(index + 1).padStart(2, '0');
            return {value, text: `Item ${value}`, keyForList: value, isSelected: index === 2 || index === 6 || index === 10};
        });

        // When the hook orders the list
        const {result} = renderHook(() => useSelectionListSearch(data));

        // Then all three selected items move to the top (not just the first), keeping their relative order
        expect(result.current.filteredData.slice(0, 3).map((item) => item.value)).toEqual(['03', '07', '11']);
    });

    it('keeps the originally selected item pinned when the live selection changes (staged picker)', () => {
        // Given a long list that opened with the 7th item selected
        const {result, rerender} = renderHook((data: Item[]) => useSelectionListSearch(data), {initialProps: buildItems(13, 6)});
        expect(result.current.filteredData.at(0)?.value).toBe('07');

        // When the user stages a different selection without saving (the 3rd item becomes selected)
        rerender(buildItems(13, 2));

        // Then the originally selected item stays pinned at the top instead of the newly tapped one jumping up...
        expect(result.current.filteredData.at(0)?.value).toBe('07');
        // ...and the new pick only gets the checkmark, staying in its natural position
        expect(result.current.filteredData.find((item) => item.value === '03')?.isSelected).toBe(true);
    });

    it('keeps the selected item pinned at the top while searching', () => {
        // Given a long list with a mid-list selection
        const data = buildItems(13, 6);
        const {result} = renderHook(() => useSelectionListSearch(data));

        // When a search matches the selected item along with others
        searchAndSettle(result.current.textInputOptions.onChangeText, 'Item');

        // Then the selected item stays pinned at the top of the filtered results
        expect(result.current.filteredData.at(0)?.value).toBe('07');
    });

    it('does not reorder a list below the item-limit threshold', () => {
        // Given a short list (< item-limit threshold) with a mid-list selection
        const data = buildItems(8, 3);

        // When the hook orders the list
        const {result} = renderHook(() => useSelectionListSearch(data));

        // Then the natural order is kept, so short lists are left untouched
        expect(result.current.filteredData.at(0)?.value).toBe('01');
    });

    it('reports the pinned values so callers share one source of truth', () => {
        // Given a long list that opened with the 7th item selected
        const data = buildItems(13, 6);

        // When the hook orders the list
        const {result} = renderHook(() => useSelectionListSearch(data));

        // Then it reports exactly the value it pinned, so callers do not have to re-derive the pin
        expect(result.current.pinnedValues).toEqual(['07']);
    });

    it('reports no pinned values when nothing was selected when the list opened', () => {
        // Given a long list that opened with nothing selected, then the first row becomes selected (optimistic tap)
        const {result, rerender} = renderHook((data: Item[]) => useSelectionListSearch(data), {initialProps: buildItems(13, -1)});
        expect(result.current.pinnedValues).toEqual([]);

        // When the live selection flips to the first row
        rerender(buildItems(13, 0));

        // Then nothing is reported as pinned, so the caller does not move the clear row under a row that was never pinned
        expect(result.current.pinnedValues).toEqual([]);
    });

    it('reports no pinned values for a list below the item-limit threshold', () => {
        // Given a short list (< item-limit threshold) with a mid-list selection
        const data = buildItems(8, 3);

        // When the hook orders the list
        const {result} = renderHook(() => useSelectionListSearch(data));

        // Then nothing is pinned, matching the fact that short lists keep their natural order
        expect(result.current.pinnedValues).toEqual([]);
    });

    it('clears the no-results message once a search matches again', () => {
        // Given a search that matched nothing
        const data = [buildItem('apple')];
        const {result} = renderHook(() => useSelectionListSearch(data, 'common.noResultsFound'));
        searchAndSettle(result.current.textInputOptions.onChangeText, 'zzzz');
        expect(result.current.textInputOptions.headerMessage).toBe('common.noResultsFound');

        // When the search is changed to one that matches
        searchAndSettle(result.current.textInputOptions.onChangeText, 'apple');

        // Then the message goes away rather than sitting above a list with rows in it
        expect(result.current.filteredData).toEqual(data);
        expect(result.current.textInputOptions.headerMessage).toBeUndefined();
    });

    it('shows the search input on a short list when shouldAlwaysShowSearch is true', () => {
        // Given a short list below the item-limit threshold with shouldAlwaysShowSearch enabled
        const data = [buildItem('apple')];

        // When the hook runs
        const {result} = renderHook(() => useSelectionListSearch(data, 'common.noResultsFound', true));

        // Then the search label is set so the input renders regardless of list length
        expect(result.current.textInputOptions.label).toBe('common.search');
    });

    it('pins the selected item to the top of a short list when shouldAlwaysShowSearch is true', () => {
        // Given a short list with the search always shown, whose selected item sits at the bottom
        const data = buildItems(5, 4);

        // When the hook orders the list
        const {result} = renderHook(() => useSelectionListSearch(data, 'common.noResultsFound', true));

        // Then the selection is pinned to the top, because searchable lists skip the mount-scroll in SelectionScreen
        expect(result.current.filteredData.at(0)?.value).toBe('05');
        expect(result.current.pinnedValues).toEqual(['05']);
    });

    it('hides the search input on an empty list even when shouldAlwaysShowSearch is true', () => {
        // Given an empty list (no items synced yet) with shouldAlwaysShowSearch enabled
        const data: Item[] = [];

        // When the hook runs
        const {result} = renderHook(() => useSelectionListSearch(data, 'common.noResultsFound', true));

        // Then the search label stays undefined so the empty-state view renders without a search input above it
        expect(result.current.textInputOptions.label).toBeUndefined();
    });

    it('matches only the displayed text and ignores internal item values when shouldAlwaysShowSearch is true', () => {
        // Given a vendor row whose value is an internal ID that does not appear in its displayed text
        const data: Item[] = [{value: 'vendor-uuid-9876', text: 'Acme Supplies', keyForList: 'vendor-uuid-9876'}];
        const {result} = renderHook(() => useSelectionListSearch(data, 'common.noResultsFound', true));

        // When the user searches for a substring of the internal ID
        searchAndSettle(result.current.textInputOptions.onChangeText, '9876');

        // Then the row does not match and the no-results message is shown
        expect(result.current.filteredData).toEqual([]);
        expect(result.current.textInputOptions.headerMessage).toBe('common.noResultsFound');
    });

    it('keeps the row threshold independent of displayed-text-only matching', () => {
        // Given a short account list that must not match hidden IDs
        const {result, rerender} = renderHook((data: Item[]) => useSelectionListSearch(data, 'common.noResultsFound', false, true), {
            initialProps: buildItems(CONST.STANDARD_LIST_ITEM_LIMIT - 1, 0),
        });
        expect(result.current.textInputOptions.label).toBeUndefined();

        // When the eligible list reaches the search threshold
        rerender(buildItems(CONST.STANDARD_LIST_ITEM_LIMIT, 0));

        // Then search appears and stays visible even when filtering leaves one row
        expect(result.current.textInputOptions.label).toBe('common.search');
        searchAndSettle(result.current.textInputOptions.onChangeText, 'iTeM 12');
        expect(result.current.filteredData.map((item) => item.value)).toEqual(['12']);
        expect(result.current.textInputOptions.label).toBe('common.search');
    });

    it.each(['9876', 'external-tax-id', 'default'])('excludes the hidden value %s without forcing search visibility', (value) => {
        // Given an account whose hidden identifier differs from its displayed name
        const account: Item = {value, text: 'Acme Supplies', keyForList: value};
        const data = [...buildItems(CONST.STANDARD_LIST_ITEM_LIMIT - 1, -1), account];
        const {result} = renderHook(() => useSelectionListSearch(data, 'common.noResultsFound', false, true));

        // When searching for the identifier instead of the displayed name
        searchAndSettle(result.current.textInputOptions.onChangeText, value);

        // Then no result matches, but a mixed-case substring matches and preserves the original row
        expect(result.current.filteredData).toEqual([]);
        expect(result.current.textInputOptions.headerMessage).toBe('common.noResultsFound');
        searchAndSettle(result.current.textInputOptions.onChangeText, 'Me sUP');
        expect(result.current.filteredData).toEqual([account]);
        expect(result.current.filteredData.at(0)).toBe(account);
        expect(result.current.textInputOptions.headerMessage).toBeUndefined();
    });

    it('preserves value matching for existing callers that omit the new argument', () => {
        // Given an existing account picker using the default matching behavior
        const account: Item = {value: 'hidden-account-id', text: 'Acme Supplies', keyForList: 'account'};
        const data = [...buildItems(CONST.STANDARD_LIST_ITEM_LIMIT - 1, -1), account];
        const {result} = renderHook(() => useSelectionListSearch(data, 'common.noResultsFound'));

        // When the user searches by internal value
        searchAndSettle(result.current.textInputOptions.onChangeText, 'hidden-account-id');

        // Then existing pickers still match values as before
        expect(result.current.filteredData).toEqual([account]);
    });

    it.each([
        {value: '', text: 'None', keyForList: ''},
        {value: 'default', text: 'Default approval account', keyForList: 'default'},
    ])('filters the special row $text like an ordinary row and restores it when clearing search', (specialRow) => {
        // Given a searchable picker with a special row and a saved selection
        const data = [specialRow, ...buildItems(CONST.STANDARD_LIST_ITEM_LIMIT, 3)];
        const {result} = renderHook(() => useSelectionListSearch(data, 'common.noResultsFound', false, true));
        const initialOrder = result.current.filteredData;

        // When searching for a different row, the special row is excluded
        searchAndSettle(result.current.textInputOptions.onChangeText, 'Item 05');
        expect(result.current.filteredData.map((item) => item.value)).toEqual(['05']);

        // Then searching its displayed label finds it, and clearing restores the original order
        searchAndSettle(result.current.textInputOptions.onChangeText, specialRow.text);
        expect(result.current.filteredData).toEqual([specialRow]);
        searchAndSettle(result.current.textInputOptions.onChangeText, '');
        expect(result.current.filteredData).toEqual(initialOrder);
    });

    it('keeps the search query when a list with shouldAlwaysShowSearch shrinks below the item-limit threshold, and clears it only when emptied', () => {
        // Given a list with shouldAlwaysShowSearch enabled and an active search query
        const {result, rerender} = renderHook((data: Item[]) => useSelectionListSearch(data, 'common.noResultsFound', true), {
            initialProps: buildItems(13, 0),
        });
        searchAndSettle(result.current.textInputOptions.onChangeText, 'Item');
        expect(result.current.textInputOptions.value).toBe('Item');

        // When the list shrinks below the 12-item threshold but still has rows
        rerender(buildItems(5, 0));

        // Then the query stays intact because the search input is still visible
        expect(result.current.textInputOptions.value).toBe('Item');

        // When the list becomes completely empty
        rerender([]);

        // Then the query is cleared so the empty-state view is not suppressed by a hidden query
        expect(result.current.textInputOptions.value).toBe('');
    });
});
