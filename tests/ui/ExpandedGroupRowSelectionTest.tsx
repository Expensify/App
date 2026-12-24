import {act, fireEvent, render, screen, within} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScreenWrapperStatusContext from '@components/ScreenWrapper/ScreenWrapperStatusContext';
import ScrollOffsetContextProvider from '@components/ScrollOffsetContextProvider';
import ExpenseGroupedSearchView from '@components/Search/ExpenseGroupedSearchView';
import {useSearchSelectionContext} from '@components/Search/SearchContext';
import {SearchContextProvider} from '@components/Search/SearchContextProvider';
import SearchWriteActionsProvider from '@components/Search/SearchWriteActionsProvider';
import type {SearchColumnType} from '@components/Search/types';
import type * as TransactionItemRowModule from '@components/TransactionItemRow';
import type {TransactionItemRowProps} from '@components/TransactionItemRow/types';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import type * as SearchActions from '@libs/actions/Search';
import getPlatform from '@libs/getPlatform';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type * as ReactNavigation from '@react-navigation/native';
import type {View as RNView} from 'react-native';

import React, {useEffect} from 'react';
import Onyx from 'react-native-onyx';

import type MockBaseSearchListModule from '../utils/mockBaseSearchList';

import {buildCategoryGroup, buildTransactionRow} from '../utils/collections/searchListItems';
import {activateListRow, resetMockBaseSearchList} from '../utils/mockBaseSearchList';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@components/ConfirmedRoute.tsx');
jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
jest.mock('@libs/getPlatform', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@libs/actions/Search', () => ({
    ...jest.requireActual<typeof SearchActions>('@libs/actions/Search'),
    search: jest.fn(),
}));
/** The same objects on every render, as the real hooks return them, because the row press handlers are built from them. */
const mockRoute = {key: 'search-test-route'};
const mockNavigation = {getState: jest.fn(), addListener: jest.fn(() => jest.fn()), navigate: jest.fn()};
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigation>('@react-navigation/native'),
    useIsFocused: () => true,
    useFocusEffect: jest.fn(),
    useRoute: () => mockRoute,
    useNavigation: () => mockNavigation,
}));

// Renders the real list, but lets a test open and close a group.
jest.mock('@components/Search/SearchList/BaseSearchList', () => jest.requireActual<{default: typeof MockBaseSearchListModule}>('../utils/mockBaseSearchList').default);

/** How many selected rows the bar above the list was last given. */
const mockSelectedCount = {current: 0};
jest.mock('@components/Search/primitives/SelectionTopBar', () => ({
    __esModule: true,
    default: ({selectedItemsLength}: {selectedItemsLength: number}) => {
        mockSelectedCount.current = selectedItemsLength;
        return null;
    },
}));

/** The transaction ID of every expense row drawn, one entry per draw. */
const mockDrawnRows: string[] = [];
jest.mock('@components/TransactionItemRow', () => {
    const {View} = jest.requireActual<{View: typeof RNView}>('react-native');
    const {default: TransactionItemRow} = jest.requireActual<typeof TransactionItemRowModule>('@components/TransactionItemRow');
    return {
        __esModule: true,
        default: (props: TransactionItemRowProps) => {
            mockDrawnRows.push(props.transactionItem.transactionID);
            return (
                <View testID={`row-${props.transactionItem.transactionID}`}>
                    <TransactionItemRow {...props} />
                </View>
            );
        },
    };
});

const GROUP_KEY = `${CONST.SEARCH.GROUP_PREFIX}advertising`;
const ROW_IDS = ['1', '2', '3', '4', '5', '6'];
const ROW_AMOUNT = 1000;

const rows = ROW_IDS.map((id, index) =>
    buildTransactionRow(index, id, {currency: CONST.CURRENCY.USD, amount: ROW_AMOUNT, groupAmount: ROW_AMOUNT, groupCurrency: CONST.CURRENCY.USD, reportID: '11', report: {reportID: '11'}}),
);
const groups = [buildCategoryGroup(GROUP_KEY, rows, buildSearchQueryJSON('type:expense category:Advertising'))];
const queryJSON = buildSearchQueryJSON('type:expense group-by:category');
const columns: SearchColumnType[] = [CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY, CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES, CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL];

/** What the selected expenses add up to, which is where the footer total comes from. */
const selectedTotal = {current: 0};
function SelectedTotalProbe() {
    const {selectedTransactions} = useSearchSelectionContext();
    useEffect(() => {
        selectedTotal.current = Object.values(selectedTransactions).reduce((total, transaction) => total + Math.abs(transaction.amount), 0);
    }, [selectedTransactions]);
    return null;
}

const noop = () => {};

async function renderOpenGroup() {
    if (!queryJSON) {
        throw new Error('The query did not parse');
    }
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider, ScrollOffsetContextProvider]}>
            <ScreenWrapperStatusContext value={{didScreenTransitionEnd: true, isSafeAreaTopPaddingApplied: false, isSafeAreaBottomPaddingApplied: false}}>
                <SearchContextProvider>
                    <SelectedTotalProbe />
                    <SearchWriteActionsProvider
                        filteredData={groups}
                        renderedData={groups}
                        totalSelectableItemsCount={ROW_IDS.length}
                        searchResults={undefined}
                        searchHash={queryJSON.hash}
                        transactions={undefined}
                        isMobileSelectionModeEnabled={false}
                        type={CONST.SEARCH.DATA_TYPES.EXPENSE}
                        areItemsGrouped
                        isExpenseReportType={false}
                        doGroupsShareExpenses={false}
                        isSearchResultsEmpty={false}
                    >
                        <ExpenseGroupedSearchView
                            queryJSON={queryJSON}
                            data={groups}
                            columns={columns}
                            canSelectMultiple
                            isActionColumnWide={false}
                            columnSizeOptions={{}}
                            isMobileSelectionModeEnabled={false}
                            tableHeaderVisible
                            hasLoadedAllTransactions
                            newTransactions={[]}
                            onSelectRow={noop}
                            onEndReached={noop}
                            onLayout={noop}
                            contentContainerStyle={undefined}
                            containerStyle={undefined}
                        />
                    </SearchWriteActionsProvider>
                </SearchContextProvider>
            </ScreenWrapperStatusContext>
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
    await toggleGroupOpen();
}

/** Opens the group, or closes it when it is open. */
async function toggleGroupOpen() {
    activateListRow(() => true, 'the group');
    await waitForBatchedUpdatesWithAct();
}

const getRowCheckbox = (id: string) => within(screen.getByTestId(`row-${id}`)).getByRole(CONST.ROLE.CHECKBOX);

/** The group's own checkbox is drawn above its rows. */
const getGroupCheckbox = () => {
    const [groupCheckbox] = screen.getAllByRole(CONST.ROLE.CHECKBOX);
    return groupCheckbox;
};

const getTickedRows = () => ROW_IDS.filter((id) => !!within(screen.getByTestId(`row-${id}`)).queryByRole(CONST.ROLE.CHECKBOX, {checked: true}));

async function pressRow(id: string, shiftKey = false) {
    fireEvent.press(getRowCheckbox(id), {shiftKey});
    await waitForBatchedUpdatesWithAct();
}

async function pressGroupCheckbox() {
    fireEvent.press(getGroupCheckbox());
    await waitForBatchedUpdatesWithAct();
}

/** Everything the selection shows on the page. */
function expectSelection(tickedRows: string[], groupCheckbox: boolean | 'mixed') {
    expect(getTickedRows()).toEqual(tickedRows);
    expect(getGroupCheckbox().props.accessibilityState).toMatchObject({checked: groupCheckbox});
    expect(mockSelectedCount.current).toBe(tickedRows.length);
    expect(selectedTotal.current).toBe(tickedRows.length * ROW_AMOUNT);
}

const baseLayout = {
    isInLandscapeMode: false,
    isMediumScreenWidth: false,
    isExtraSmallScreenWidth: false,
    isExtraSmallScreenHeight: false,
    isExtraLargeScreenWidth: false,
    isInNarrowPaneModal: false,
};
const wideLayout = {...baseLayout, isLargeScreenWidth: true, shouldUseNarrowLayout: false, isSmallScreenWidth: false, isSmallScreen: false, onboardingIsMediumOrLargerScreenWidth: true};
const narrowLayout = {...baseLayout, isLargeScreenWidth: false, shouldUseNarrowLayout: true, isSmallScreenWidth: true, isSmallScreen: true, onboardingIsMediumOrLargerScreenWidth: false};

describe.each([
    {name: 'wide web', layout: wideLayout, platform: CONST.PLATFORM.WEB},
    {name: 'wide native', layout: wideLayout, platform: CONST.PLATFORM.IOS},
    {name: 'narrow', layout: narrowLayout, platform: CONST.PLATFORM.IOS},
])('Selecting expenses inside an expanded group on $name', ({layout, platform}) => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(() => {
        jest.mocked(useResponsiveLayout).mockReturnValue(layout);
        jest.mocked(getPlatform).mockReturnValue(platform);
        resetMockBaseSearchList();
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('redraws only the expense that was ticked or unchecked', async () => {
        // Given an open group with nothing selected
        await renderOpenGroup();

        // When the first expense is ticked, and then another one
        for (const id of ['1', '3']) {
            mockDrawnRows.length = 0;
            await pressRow(id);

            // Then no other row is drawn again, because drawing every loaded row on each click is what froze large groups
            expect(new Set(mockDrawnRows)).toEqual(new Set([id]));
        }

        // When it is unchecked
        mockDrawnRows.length = 0;
        await pressRow('3');

        // Then again only its own row is drawn
        expect(new Set(mockDrawnRows)).toEqual(new Set(['3']));
    });

    it('keeps the rows, the group checkbox and the counts in step when expenses are ticked one by one', async () => {
        // Given an open group with nothing selected
        await renderOpenGroup();
        expectSelection([], false);

        // When one expense is ticked
        await pressRow('2');

        // Then the group reads partly selected, since the rows and the group checkbox answer from the same selection
        expectSelection(['2'], 'mixed');

        // When the rest are ticked too
        for (const id of ['1', '3', '4', '5', '6']) {
            await pressRow(id);
        }

        // Then the group reads selected
        expectSelection(ROW_IDS, true);

        // When every expense is unchecked again
        for (const id of ROW_IDS) {
            await pressRow(id);
        }

        // Then nothing stays selected
        expectSelection([], false);
    });

    it('selects a range with Shift+click, and an expense in it can be unchecked', async () => {
        // Given an open group with its second expense ticked, which is where the range starts
        await renderOpenGroup();
        await pressRow('2');

        // When the fifth expense is clicked with Shift held
        await pressRow('5', true);

        // Then every expense between them is ticked, though those rows were not clicked themselves
        expectSelection(['2', '3', '4', '5'], 'mixed');

        // When one expense inside the range is unchecked
        await pressRow('4');

        // Then only that one leaves the selection
        expectSelection(['2', '3', '5'], 'mixed');
    });

    it('ticks and clears every row from the group checkbox', async () => {
        // Given an open group with nothing selected
        await renderOpenGroup();

        // When the group checkbox is pressed
        await pressGroupCheckbox();

        // Then every row shows as ticked, because the rows follow a change they were not clicked for
        expectSelection(ROW_IDS, true);

        // When it is pressed again
        await pressGroupCheckbox();

        // Then every row is cleared
        expectSelection([], false);
    });

    it('still shows the ticked expenses after the group is closed and opened again', async () => {
        // Given an open group with two expenses ticked
        await renderOpenGroup();
        await pressRow('1');
        await pressRow('4');

        // When the group is closed and opened again
        await toggleGroupOpen();
        expect(screen.queryByLabelText('Collapse')).toBeNull();
        expect(screen.getAllByLabelText('Expand')).not.toHaveLength(0);
        await toggleGroupOpen();

        // Then the same expenses are ticked, because the selection outlives the rows
        expectSelection(['1', '4'], 'mixed');
    });
});
