import {act, render} from '@testing-library/react-native';

import MultiSelect from '@components/Search/FilterComponents/MultiSelect';
import type {MultiSelectItem} from '@components/Search/FilterComponents/MultiSelect';
import SelectionList from '@components/SelectionList';
import MultiSelectListItem from '@components/SelectionList/ListItem/MultiSelectListItem';
import type {ListItem} from '@components/SelectionList/ListItem/types';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

jest.mock('@components/SelectionList', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItem/MultiSelectListItem', () => jest.fn(() => null));
jest.mock('@components/ActivityIndicator', () => jest.fn(() => null));
jest.mock(
    '@components/Tooltip',
    () =>
        ({children}: React.PropsWithChildren) =>
            children,
);
jest.mock(
    '@components/Search/FilterComponents/ListFilterViewWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@hooks/useTheme', () => jest.fn(() => ({})));
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => ({pb0: {}})));
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string) => key,
    })),
);

describe('MultiSelect', () => {
    const mockedSelectionList = jest.mocked(SelectionList);

    // Pre-selected rows are only floated to the top once the list reaches STANDARD_LIST_ITEM_LIMIT, so build
    // enough options to exceed that threshold (see moveInitialSelectionToTop in SelectionListOrderUtils).
    const OPTION_COUNT = CONST.STANDARD_LIST_ITEM_LIMIT + 2;
    const buildItem = (index: number): MultiSelectItem<string> => ({
        text: `Item ${index}`,
        value: `item-${index}`,
    });
    const buildItems = (count: number): Array<MultiSelectItem<string>> => Array.from({length: count}, (_, index) => buildItem(index));
    const items = buildItems(OPTION_COUNT);
    const keysOf = (data: ListItem[]) => data.map((item) => item.keyForList);

    beforeEach(() => {
        mockedSelectionList.mockClear();
        jest.mocked(MultiSelectListItem).mockClear();
    });

    describe('filter search timing', () => {
        beforeEach(() => {
            jest.useFakeTimers();
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        const search = (term: string) => {
            act(() => {
                mockedSelectionList.mock.lastCall?.[0].textInputOptions?.onChangeText?.(term);
            });
        };

        it('filters and clears a local list without waiting for the server delay', () => {
            // Given a list that already has all its options
            render(
                <MultiSelect
                    isSearchable
                    items={items}
                    value={[]}
                    onChange={jest.fn()}
                />,
            );

            // When the query changes without advancing the timer
            search('ITEM 2');

            // Then only the matching row remains and clearing the query restores the full list
            expect(keysOf(mockedSelectionList.mock.lastCall?.[0].data ?? [])).toEqual(['item-2']);
            search('');
            expect(mockedSelectionList.mock.lastCall?.[0].data).toHaveLength(items.length);
        });

        it('still batches server queries and leaves the results to the parent', () => {
            // Given a filter that searches on the server
            const onSearchChange = jest.fn();
            render(
                <MultiSelect
                    isSearchable
                    items={items}
                    value={[]}
                    onSearchChange={onSearchChange}
                    onChange={jest.fn()}
                />,
            );

            // When a user types several characters in a burst
            search('a');
            search('ab');

            // Then the server receives only the final query after the pause
            expect(onSearchChange).not.toHaveBeenCalled();
            act(() => {
                jest.advanceTimersByTime(CONST.TIMING.USE_DEBOUNCED_STATE_DELAY);
            });
            expect(onSearchChange).toHaveBeenCalledTimes(1);
            expect(onSearchChange).toHaveBeenCalledWith('ab');
            expect(mockedSelectionList.mock.lastCall?.[0].data).toHaveLength(items.length);
        });

        it('waits for typing to pause on a large local list', () => {
            // Given a workspace with many options
            const largeList = buildItems(1000);
            render(
                <MultiSelect
                    isSearchable
                    items={largeList}
                    value={[]}
                    onChange={jest.fn()}
                />,
            );

            // When a query is entered
            search('Item 999');

            // Then the large list changes only after the debounce delay
            expect(mockedSelectionList.mock.lastCall?.[0].data).toHaveLength(largeList.length);
            act(() => {
                jest.advanceTimersByTime(CONST.TIMING.USE_DEBOUNCED_STATE_DELAY);
            });
            expect(keysOf(mockedSelectionList.mock.lastCall?.[0].data ?? [])).toEqual(['item-999']);
        });
    });

    it.each([
        {listDisabled: false, itemDisabled: true, expectedDisabled: true},
        {listDisabled: true, itemDisabled: false, expectedDisabled: true},
        {listDisabled: false, itemDisabled: false, expectedDisabled: false},
    ])('preserves disabled state when rendering a selected row (%j)', ({listDisabled, itemDisabled, expectedDisabled}) => {
        // Given a selected row that may be disabled by the list or by its required-item metadata
        const item: MultiSelectItem<string> = {text: 'Approved violation', value: CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION, isDisabled: itemDisabled};
        render(
            <MultiSelect
                value={[item]}
                items={[item]}
                onChange={jest.fn()}
            />,
        );
        const props = mockedSelectionList.mock.lastCall?.[0];
        const Row = props?.ListItem;
        const row = props?.data.at(0);
        if (!Row || !row) {
            throw new Error('Missing selected row');
        }
        expect(row.isSelected).toBe(true);

        // When SelectionList renders the selection, it may pass false to allow selected rows to be removed
        render(
            <Row
                item={row}
                isDisabled={listDisabled}
                showTooltip={false}
                onSelectRow={jest.fn()}
            />,
        );

        // Then the actual checkbox row still receives either source of disabling, without disabling ordinary selections
        expect(jest.mocked(MultiSelectListItem).mock.lastCall?.[0].isDisabled).toBe(expectedDisabled);
    });

    it('uses the latest item metadata for disabling and tooltips without changing the row renderer', () => {
        // Given a selected item whose parent marks it required
        const item: MultiSelectItem<string> = {text: 'Required item', value: 'required', isDisabled: true, tooltipText: 'Required'};
        const onChange = jest.fn();
        const {rerender} = render(
            <MultiSelect
                value={[item]}
                items={[item]}
                onChange={onChange}
            />,
        );
        const initialProps = mockedSelectionList.mock.lastCall?.[0];
        const row = initialProps?.data.at(0);
        if (!row) {
            throw new Error('Missing selected row');
        }

        // When the disabled row is selected, then its metadata blocks the change
        expect(row).toEqual(expect.objectContaining({isDisabled: true, tooltipText: 'Required'}));
        act(() => initialProps?.onSelectRow?.(row));
        expect(onChange).not.toHaveBeenCalled();

        // When the parent removes the restriction, even though the selected item still holds the old metadata
        rerender(
            <MultiSelect
                value={[item]}
                items={[{...item, isDisabled: false, tooltipText: undefined}]}
                onChange={onChange}
            />,
        );
        const updatedProps = mockedSelectionList.mock.lastCall?.[0];
        const updatedRow = updatedProps?.data.at(0);
        if (!updatedRow) {
            throw new Error('Missing updated row');
        }

        // Then the latest items control availability and the stable renderer can remove the row normally
        expect(updatedProps?.ListItem).toBe(initialProps?.ListItem);
        expect(updatedRow).toEqual(expect.objectContaining({isDisabled: false, tooltipText: undefined}));
        act(() => updatedProps?.onSelectRow?.(updatedRow));
        expect(onChange).toHaveBeenCalledWith([]);
    });

    it('forwards distinct screen reader labels without changing the visible names', () => {
        // Given two destinations with the same visible name and different spoken labels.
        const integration = {text: 'NetSuite', value: 'NetSuite', accessibilityLabel: 'exported-to:NetSuite'};
        const template = {text: 'NetSuite', value: 'template:NetSuite', accessibilityLabel: 'exported-to-template:NetSuite'};
        const destinations = [integration, template];

        // When the template is selected in the existing multi-select list.
        render(
            <MultiSelect
                items={destinations}
                value={[template]}
                onChange={jest.fn()}
            />,
        );

        // Then labels distinguish the choices and the list retains their selection states.
        expect(mockedSelectionList.mock.lastCall?.[0].data).toEqual([
            expect.objectContaining({text: 'NetSuite', accessibilityLabel: 'exported-to:NetSuite', isSelected: false}),
            expect.objectContaining({text: 'NetSuite', accessibilityLabel: 'exported-to-template:NetSuite', isSelected: true}),
        ]);
    });

    it('floats pre-selected items to the top on first render', () => {
        const preselected = buildItem(10);

        render(
            <MultiSelect
                value={[preselected]}
                items={items}
                onChange={jest.fn()}
            />,
        );

        const props = mockedSelectionList.mock.lastCall?.[0];
        expect(props?.data.at(0)).toEqual(expect.objectContaining({keyForList: preselected.value, isSelected: true}));
        const expectedOrder = [preselected.value, ...items.map((item) => item.value).filter((value) => value !== preselected.value)];
        expect(keysOf(props?.data ?? [])).toEqual(expectedOrder);
    });

    it('does not reorder the list when a row is toggled after first render (no jump to the top)', () => {
        const preselected = buildItem(10);
        const toggled = buildItem(3);

        render(
            <MultiSelect
                value={[preselected]}
                items={items}
                onChange={jest.fn()}
            />,
        );

        const expectedOrder = [preselected.value, ...items.map((item) => item.value).filter((value) => value !== preselected.value)];

        // Simulate the user toggling another row on. The ordering keys off the snapshot of the selection taken on
        // first render (useInitialValue), so the newly selected row must stay in its natural position.
        const onSelectRow = mockedSelectionList.mock.lastCall?.[0].onSelectRow;
        act(() => {
            onSelectRow?.({text: toggled.text, keyForList: toggled.value, isSelected: false});
        });

        const props = mockedSelectionList.mock.lastCall?.[0];
        expect(props?.data.at(0)?.keyForList).toBe(preselected.value);
        expect(keysOf(props?.data ?? [])).toEqual(expectedOrder);
        expect(props?.data.find((item) => item.keyForList === toggled.value)).toEqual(expect.objectContaining({isSelected: true}));
    });

    it('leaves a short list in its natural order even with a selection', () => {
        const shortItems = buildItems(CONST.STANDARD_LIST_ITEM_LIMIT - 1);

        render(
            <MultiSelect
                value={[buildItem(5)]}
                items={shortItems}
                onChange={jest.fn()}
            />,
        );

        const props = mockedSelectionList.mock.lastCall?.[0];
        expect(keysOf(props?.data ?? [])).toEqual(shortItems.map((item) => item.value));
    });

    it('passes shouldUpdateFocusedIndex so the focused index follows a row that reorders on selection', () => {
        render(
            <MultiSelect
                value={[buildItem(10)]}
                items={items}
                onChange={jest.fn()}
            />,
        );

        const props = mockedSelectionList.mock.lastCall?.[0];
        expect(props?.shouldUpdateFocusedIndex).toBe(true);
    });

    it('passes undefined footerContent when neither isLoadingMore nor footer is provided', () => {
        render(
            <MultiSelect
                value={[]}
                items={items}
                onChange={jest.fn()}
            />,
        );

        const props = mockedSelectionList.mock.lastCall?.[0];
        expect(props?.footerContent).toBeUndefined();
    });

    it('passes footerContent when footer is provided', () => {
        render(
            <MultiSelect
                value={[]}
                items={items}
                onChange={jest.fn()}
                footer={<View />}
            />,
        );

        const props = mockedSelectionList.mock.lastCall?.[0];
        expect(props?.footerContent).toBeDefined();
    });

    it('passes footerContent when isLoadingMore is true', () => {
        render(
            <MultiSelect
                value={[]}
                items={items}
                onChange={jest.fn()}
                isLoadingMore
            />,
        );

        const props = mockedSelectionList.mock.lastCall?.[0];
        expect(props?.footerContent).toBeDefined();
    });
});
