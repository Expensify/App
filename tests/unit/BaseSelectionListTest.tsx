import {fireEvent, render, screen} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';
import BaseSelectionList from '@components/SelectionList/BaseSelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import {ListItemOptionRoleContext} from '@components/SelectionList/ListItemContext';
import type {ListItem} from '@components/SelectionList/types';
import canLabelRowWithoutRole from '@components/SelectionList/utils/canLabelRowWithoutRole';

import type useArrowKeyFocusManager from '@hooks/useArrowKeyFocusManager';

import type Navigation from '@libs/Navigation/Navigation';
import type * as NavigationFocusReturnModule from '@libs/NavigationFocusReturn';

import CONST from '@src/CONST';

import type ReactNative from 'react-native';

import * as NativeNavigation from '@react-navigation/native';
import React, {useState} from 'react';

// Captures scrollToIndex and scrollToOffset calls so tests can assert on scroll behaviour
const mockScrollToIndex = jest.fn();
const mockScrollToOffset = jest.fn();

// Mock FlashList
jest.mock('@shopify/flash-list', () => {
    const ReactLocal = jest.requireActual<typeof React>('react');
    const RN = jest.requireActual<typeof ReactNative>('react-native');

    const FlashList = ReactLocal.forwardRef<
        {scrollToIndex: (params: {index: number}) => void; scrollToOffset: (params: {offset: number; animated?: boolean}) => void},
        Omit<React.ComponentProps<typeof RN.ScrollView>, 'children'> & {
            data?: unknown[];
            renderItem?: (info: {item: unknown; index: number; target: string}) => React.ReactNode;
            keyExtractor?: (item: unknown, index: number) => string;
            ListHeaderComponent?: React.ReactNode;
            ListFooterComponent?: React.ReactNode;
            getItemType?: unknown;
            extraData?: unknown;
            initialScrollIndex?: number;
            onEndReached?: unknown;
            onEndReachedThreshold?: unknown;
            ListFooterComponentStyle?: unknown;
        }
    >(
        (
            {
                data,
                renderItem,
                keyExtractor,
                ListHeaderComponent,
                ListFooterComponent,
                getItemType: _getItemType,
                extraData: _extraData,
                initialScrollIndex: _initialScrollIndex,
                onEndReached: _onEndReached,
                onEndReachedThreshold: _onEndReachedThreshold,
                ListFooterComponentStyle: _ListFooterComponentStyle,
                ...scrollViewProps
            },
            ref,
        ) => {
            ReactLocal.useImperativeHandle(ref, () => ({scrollToIndex: mockScrollToIndex, scrollToOffset: mockScrollToOffset}));

            return ReactLocal.createElement(
                RN.ScrollView,
                scrollViewProps,
                ListHeaderComponent ?? null,
                ...(data ?? []).map((item, index) =>
                    ReactLocal.createElement(ReactLocal.Fragment, {key: keyExtractor?.(item, index) ?? String(index)}, renderItem?.({item, index, target: 'Cell'})),
                ),
                ListFooterComponent ?? null,
            );
        },
    );

    return {FlashList};
});

// Only web lists are listboxes, so the list's own role is checked with the web helper
jest.mock('@components/SelectionList/utils/getListboxRole', () => jest.requireActual<Record<string, unknown>>('@components/SelectionList/utils/getListboxRole/index.web'));

// Lets a test switch to web, where a row without a role gets no label
jest.mock('@components/SelectionList/utils/canLabelRowWithoutRole', () => jest.fn(() => true));
const mockCanLabelRowWithoutRole = jest.mocked(canLabelRowWithoutRole);

// Records the indexes the arrow keys skip, while keeping the real arrow-key handling
const mockArrowKeyDisabledIndexes = jest.fn<void, [readonly number[] | undefined]>();
jest.mock('@hooks/useArrowKeyFocusManager', () => {
    const actual = jest.requireActual<{default: typeof useArrowKeyFocusManager}>('@hooks/useArrowKeyFocusManager');
    return {
        __esModule: true,
        default: (config: Parameters<typeof useArrowKeyFocusManager>[0]) => {
            mockArrowKeyDisabledIndexes(config.disabledIndexes);
            return actual.default(config);
        },
    };
});

type BaseSelectionListTestProps<TItem extends ListItem> = {
    data: TItem[];
    canSelectMultiple?: boolean;
    searchText?: string;
    setSearchText?: (searchText: string) => void;
    isDisabled?: boolean;
    isSearchInsideList?: boolean;
};

const mockItems = Array.from({length: 10}, (_, index) => ({
    text: `Item ${index}`,
    keyForList: `${index}`,
    isSelected: index === 1,
}));

const largeMockItems = Array.from({length: 100}, (_, index) => ({
    text: `Item ${index}`,
    keyForList: `${index}`,
    isSelected: index === 1,
}));

const largeMockItemsWithSelectedFromSecondPage = Array.from({length: 100}, (_, index) => ({
    text: `Item ${index}`,
    keyForList: `${index}`,
    isSelected: index === 70,
}));

jest.mock('@src/components/ConfirmedRoute.tsx');
jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof Navigation>('@react-navigation/native');
    return {
        ...actualNav,
        useIsFocused: jest.fn(),
        useFocusEffect: jest.fn(),
    };
});

jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: jest.fn((key: string) => key),
        numberFormat: jest.fn((num: number) => num.toString()),
    })),
);

jest.mock('@hooks/useKeyboardShortcut', () => jest.fn());

const mockIsFocusRestoreInProgress = jest.fn<boolean, []>(() => false);
jest.mock('@libs/NavigationFocusReturn', () => ({
    ...jest.requireActual<typeof NavigationFocusReturnModule>('@libs/NavigationFocusReturn'),
    isFocusRestoreInProgress: () => mockIsFocusRestoreInProgress(),
}));

describe('BaseSelectionList', () => {
    const onSelectRowMock = jest.fn();

    beforeEach(() => {
        onSelectRowMock.mockClear();
        mockScrollToIndex.mockClear();
        mockScrollToOffset.mockClear();
        mockIsFocusRestoreInProgress.mockReturnValue(false);
        mockCanLabelRowWithoutRole.mockReturnValue(true);
    });

    function SelectionListRenderer<TItem extends ListItem>(props: BaseSelectionListTestProps<TItem>) {
        const {data, canSelectMultiple, setSearchText, searchText, isDisabled, isSearchInsideList} = props;
        const focusedKey = data.find((item) => item.isSelected)?.keyForList;
        return (
            <OnyxListItemProvider>
                <BaseSelectionList
                    data={data}
                    textInputOptions={{
                        label: 'common.search',
                        onChangeText: setSearchText,
                        value: searchText,
                        shouldBeInsideList: isSearchInsideList,
                    }}
                    ListItem={SingleSelectListItem}
                    onSelectRow={onSelectRowMock}
                    shouldSingleExecuteRowSelect
                    shouldShowTextInput={!!setSearchText}
                    canSelectMultiple={canSelectMultiple}
                    initiallyFocusedItemKey={focusedKey}
                    isDisabled={isDisabled}
                />
            </OnyxListItemProvider>
        );
    }

    it('should not trigger item press if screen is not focused', () => {
        jest.mocked(NativeNavigation.useIsFocused).mockReturnValue(false);
        render(<SelectionListRenderer data={mockItems} />);
        fireEvent.press(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}1`));
        expect(onSelectRowMock).toHaveBeenCalledTimes(0);
    });

    it('should handle item press correctly', () => {
        jest.mocked(NativeNavigation.useIsFocused).mockReturnValue(true);
        render(<SelectionListRenderer data={mockItems} />);

        fireEvent.press(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}1`));
        expect(onSelectRowMock).toHaveBeenCalledWith(
            expect.objectContaining({
                ...mockItems.at(1),
            }),
        );
    });

    it('should update selected item on rerender', () => {
        jest.mocked(NativeNavigation.useIsFocused).mockReturnValue(true);
        const updatedMockItems = mockItems.map((item) => ({
            ...item,
            isSelected: item.keyForList === '2',
        }));
        const {rerender} = render(<SelectionListRenderer data={mockItems} />);
        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}1`)).toBeSelected();
        rerender(<SelectionListRenderer data={updatedMockItems} />);
        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}2`)).toBeSelected();
    });

    it('should render all items', () => {
        render(
            <SelectionListRenderer
                data={largeMockItems}
                canSelectMultiple={false}
            />,
        );

        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}0`)).toBeTruthy();
        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}99`)).toBeTruthy();
    });

    it('should render all items when they fit within initial render limit', () => {
        render(
            <SelectionListRenderer
                data={mockItems}
                canSelectMultiple={false}
            />,
        );

        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}0`)).toBeTruthy();
        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}9`)).toBeTruthy();
    });

    it('does not lose items when only selection changes', () => {
        const {rerender} = render(
            <SelectionListRenderer
                data={largeMockItems}
                canSelectMultiple={false}
            />,
        );

        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}0`)).toBeTruthy();
        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}99`)).toBeTruthy();

        rerender(
            <SelectionListRenderer
                data={largeMockItems.map((item, index) => ({...item, isSelected: index === 3}))}
                canSelectMultiple={false}
            />,
        );

        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}0`)).toBeTruthy();
        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}99`)).toBeTruthy();
        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}3`)).toBeSelected();
    });

    it('should still render items when text input changes', () => {
        const {rerender} = render(
            <SelectionListRenderer
                data={largeMockItems}
                canSelectMultiple={false}
            />,
        );

        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}0`)).toBeTruthy();

        rerender(
            <SelectionListRenderer
                data={largeMockItems.map((item, index) => ({...item, isSelected: index === 3}))}
                canSelectMultiple={false}
                searchText="Item"
            />,
        );

        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}0`)).toBeTruthy();
        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}3`)).toBeTruthy();
    });

    it('should search for an item then scroll back to preselected item when search is cleared', () => {
        function SearchableListWrapper() {
            const [searchText, setSearchText] = useState('');

            const filteredItems = searchText
                ? largeMockItemsWithSelectedFromSecondPage.filter((item) => item.text.toLowerCase().includes(searchText.toLowerCase()))
                : largeMockItemsWithSelectedFromSecondPage;

            return (
                <SelectionListRenderer
                    data={filteredItems}
                    searchText={searchText}
                    setSearchText={setSearchText}
                    canSelectMultiple={false}
                />
            );
        }

        render(<SearchableListWrapper />);

        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}70`)).toBeTruthy();
        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}70`)).toBeSelected();

        fireEvent.changeText(screen.getByTestId('selection-list-text-input'), 'Item 0');

        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}0`)).toBeTruthy();
        expect(screen.queryByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}70`)).toBeFalsy();
        expect(screen.queryByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}1`)).toBeFalsy();

        fireEvent.changeText(screen.getByTestId('selection-list-text-input'), '');

        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}70`)).toBeTruthy();
        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}70`)).toBeSelected();
    });

    it('should show a clear button once the search field has text and clear the search when it is pressed', () => {
        function SearchableListWrapper() {
            const [searchText, setSearchText] = useState('');

            const filteredItems = searchText ? mockItems.filter((item) => item.text.toLowerCase().includes(searchText.toLowerCase())) : mockItems;

            return (
                <SelectionListRenderer
                    data={filteredItems}
                    searchText={searchText}
                    setSearchText={setSearchText}
                    canSelectMultiple={false}
                />
            );
        }

        render(<SearchableListWrapper />);

        // The clear button is only rendered once the field has text
        expect(screen.queryByLabelText('common.clear')).toBeFalsy();

        fireEvent.changeText(screen.getByTestId('selection-list-text-input'), 'Item 0');

        expect(screen.queryByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}1`)).toBeFalsy();

        fireEvent.press(screen.getByLabelText('common.clear'));

        expect(screen.getByTestId('selection-list-text-input')).toHaveProp('value', '');
        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}1`)).toBeTruthy();
        expect(screen.queryByLabelText('common.clear')).toBeFalsy();
    });

    it('keeps a search input that sits inside the list in view while typing and clearing', () => {
        function SearchableListWrapper() {
            const [searchText, setSearchText] = useState('');

            const filteredItems = searchText ? mockItems.filter((item) => item.text.toLowerCase().includes(searchText.toLowerCase())) : mockItems;

            return (
                <SelectionListRenderer
                    data={filteredItems}
                    searchText={searchText}
                    setSearchText={setSearchText}
                    isSearchInsideList
                    canSelectMultiple
                />
            );
        }

        // Given a multi-select list whose search input is rendered in the list header, above the first row
        render(<SearchableListWrapper />);

        // When the user types a search
        fireEvent.changeText(screen.getByTestId('selection-list-text-input'), 'Item 2');

        // Then the list scrolls to its very top, since scrolling to the first row would push the input being typed in off screen
        expect(mockScrollToOffset).toHaveBeenLastCalledWith({offset: 0, animated: false});
        expect(mockScrollToIndex).not.toHaveBeenCalled();

        // When the user clears the search
        mockScrollToOffset.mockClear();
        fireEvent.changeText(screen.getByTestId('selection-list-text-input'), '');

        // Then the list stays at its very top too, because a multi-select list doesn't scroll back to a selected row
        expect(mockScrollToOffset).toHaveBeenLastCalledWith({offset: 0, animated: false});
        expect(mockScrollToIndex).not.toHaveBeenCalled();
    });

    it('scrolls to the first row while typing when the search input sits above the list', () => {
        function SearchableListWrapper() {
            const [searchText, setSearchText] = useState('');

            const filteredItems = searchText ? mockItems.filter((item) => item.text.toLowerCase().includes(searchText.toLowerCase())) : mockItems;

            return (
                <SelectionListRenderer
                    data={filteredItems}
                    searchText={searchText}
                    setSearchText={setSearchText}
                    canSelectMultiple
                />
            );
        }

        // Given a list whose search input is rendered outside the list, so scrolling the list never moves it
        render(<SearchableListWrapper />);

        // When the user types a search
        fireEvent.changeText(screen.getByTestId('selection-list-text-input'), 'Item 2');

        // Then the list keeps scrolling to the first row, as it did before the input could sit inside the list
        expect(mockScrollToIndex).toHaveBeenLastCalledWith({index: 0, animated: false});
        expect(mockScrollToOffset).not.toHaveBeenCalled();
    });

    it('should render the selection-list testID', () => {
        render(
            <SelectionListRenderer
                data={mockItems}
                canSelectMultiple={false}
            />,
        );

        expect(screen.getByTestId('selection-list')).toBeTruthy();
    });

    it('should mark all items as not selected when none are selected', () => {
        const noSelectionItems = mockItems.map((item) => ({...item, isSelected: false}));

        render(
            <SelectionListRenderer
                data={noSelectionItems}
                canSelectMultiple={false}
            />,
        );

        for (const item of noSelectionItems) {
            expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}${item.keyForList}`)).not.toBeSelected();
        }
    });

    it('should render empty list without crashing when data is empty', () => {
        render(
            <SelectionListRenderer
                data={[]}
                canSelectMultiple={false}
            />,
        );

        expect(screen.queryByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}0`)).toBeNull();
    });

    it('suppresses the scroll on a focus-return restore', () => {
        jest.mocked(NativeNavigation.useIsFocused).mockReturnValue(true);
        mockIsFocusRestoreInProgress.mockReturnValue(true);
        render(<SelectionListRenderer data={mockItems} />);
        mockScrollToIndex.mockClear();

        const row = screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}5`);
        fireEvent(row, 'focus', {nativeEvent: {sourceCapabilities: null}});

        expect(mockScrollToIndex).not.toHaveBeenCalled();
    });

    it('does not auto-scroll on genuine keyboard Tab focus (programmatic focus is non-scrolling)', () => {
        jest.mocked(NativeNavigation.useIsFocused).mockReturnValue(true);
        mockIsFocusRestoreInProgress.mockReturnValue(false);
        render(<SelectionListRenderer data={mockItems} />);
        mockScrollToIndex.mockClear();

        const row = screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}5`);
        fireEvent(row, 'focus', {nativeEvent: {sourceCapabilities: null}});

        expect(mockScrollToIndex).not.toHaveBeenCalled();
    });

    it('does not auto-scroll on genuine pointer focus (jump-on-click prevented)', () => {
        jest.mocked(NativeNavigation.useIsFocused).mockReturnValue(true);
        mockIsFocusRestoreInProgress.mockReturnValue(false);
        render(<SelectionListRenderer data={mockItems} />);
        mockScrollToIndex.mockClear();

        const row = screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}5`);
        fireEvent(row, 'focus', {nativeEvent: {sourceCapabilities: {firesTouchEvents: false}}});

        expect(mockScrollToIndex).not.toHaveBeenCalled();
    });

    it('restore-mode suppression does not leak into the next focus event', () => {
        jest.mocked(NativeNavigation.useIsFocused).mockReturnValue(true);
        mockIsFocusRestoreInProgress.mockReturnValue(true);
        render(<SelectionListRenderer data={mockItems} />);

        fireEvent(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}5`), 'focus', {nativeEvent: {sourceCapabilities: null}});

        mockScrollToIndex.mockClear();
        mockIsFocusRestoreInProgress.mockReturnValue(false);

        fireEvent(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}7`), 'focus', {nativeEvent: {sourceCapabilities: {firesTouchEvents: false}}});

        expect(mockScrollToIndex).not.toHaveBeenCalled();
    });

    describe('row roles', () => {
        function renderList(shouldUseOptionRole?: boolean) {
            render(
                <OnyxListItemProvider>
                    <BaseSelectionList
                        data={mockItems}
                        ListItem={SingleSelectListItem}
                        onSelectRow={onSelectRowMock}
                        shouldUseOptionRole={shouldUseOptionRole}
                    />
                </OnyxListItemProvider>,
            );
        }

        function getListboxes() {
            return screen.UNSAFE_queryAllByProps({accessibilityRole: CONST.ROLE.LISTBOX}).filter((element) => typeof element.type === 'string');
        }

        function getRowRoles() {
            return mockItems.map((item) => screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}${item.keyForList}`).props.role as unknown);
        }

        it('makes the list a listbox of options by default', () => {
            // Given a single-select list that does not set shouldUseOptionRole, like most lists
            // When it renders
            renderList();

            // Then the list is a listbox and every row is one of its options
            expect(getListboxes()).toHaveLength(1);
            expect(getRowRoles()).toEqual(mockItems.map(() => CONST.ROLE.OPTION));
        });

        it('keeps the rows as buttons outside a listbox when they are not choices', () => {
            // Given a list whose rows are not choices
            // When it renders
            renderList(false);

            // Then the list is not a listbox and its rows stay buttons, including the selected one
            expect(getListboxes()).toHaveLength(0);
            expect(getRowRoles()).toEqual(mockItems.map(() => CONST.ROLE.BUTTON));
        });

        it("does not take the role of a list it's rendered inside", () => {
            // Given a list of choices rendered inside a row of a list whose rows are not choices
            // When it renders
            render(
                <OnyxListItemProvider>
                    <ListItemOptionRoleContext.Provider value={false}>
                        <BaseSelectionList
                            data={mockItems}
                            ListItem={SingleSelectListItem}
                            onSelectRow={onSelectRowMock}
                        />
                    </ListItemOptionRoleContext.Provider>
                </OnyxListItemProvider>,
            );

            // Then its rows are still options, because each list gives its own rows their role
            expect(getListboxes()).toHaveLength(1);
            expect(getRowRoles()).toEqual(mockItems.map(() => CONST.ROLE.OPTION));
        });

        it('gives a row that does nothing on press no role and no label on web', () => {
            // Given web and a list whose rows are not choices, with a read-only row like a participant in a read-only split
            mockCanLabelRowWithoutRole.mockReturnValue(false);
            const readOnlyItem = {text: 'Read-only', keyForList: 'read-only', isInteractive: false};

            // When it renders
            render(
                <OnyxListItemProvider>
                    <BaseSelectionList
                        data={[readOnlyItem]}
                        ListItem={SingleSelectListItem}
                        onSelectRow={onSelectRowMock}
                        shouldUseOptionRole={false}
                    />
                </OnyxListItemProvider>,
            );

            // Then the row has no role and an empty label, so screen readers read its text instead
            const row = screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}${readOnlyItem.keyForList}`);
            expect(row.props.role).toBeUndefined();
            expect(row.props.accessibilityLabel).toBe('');
        });

        it('skips a row that does nothing on press with the arrow keys', () => {
            // Given a list with a read-only row
            const items = [...mockItems.slice(0, 2), {text: 'Read-only', keyForList: 'read-only', isInteractive: false}];

            // When it renders
            render(
                <OnyxListItemProvider>
                    <BaseSelectionList
                        data={items}
                        ListItem={SingleSelectListItem}
                        onSelectRow={onSelectRowMock}
                    />
                </OnyxListItemProvider>,
            );

            // Then the arrow keys skip it, since focusing it would land on a row with no action
            expect(mockArrowKeyDisabledIndexes).toHaveBeenLastCalledWith([2]);
        });
    });
});
