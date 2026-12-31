import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScreenWrapperStatusContext from '@components/ScreenWrapper/ScreenWrapperStatusContext';
import GroupHeader from '@components/Search/SearchList/ListItem/GroupHeader';
import type {GroupHeaderItemType, TransactionListItemType} from '@components/Search/SearchList/ListItem/types';
import {GROUP_ITEM_TYPES} from '@components/Search/SearchList/ListItem/types';
import {mapEmptyReportToSelectedEntry} from '@components/Search/selectionBuilders';
import type {SearchActionsContextValue, SearchQueryJSON, SearchStateContextValue, SelectedTransactions} from '@components/Search/types';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SearchResults from '@src/types/onyx/SearchResults';
import {getEmptyObject} from '@src/types/utils/EmptyObject';

import React from 'react';
import Onyx from 'react-native-onyx';

import {buildCategoryGroup, buildTransactionRow} from '../utils/collections/searchListItems';
import createMock from '../utils/createMock';
import {makeSettlementGroup} from '../utils/ExpensifyCardStatementTestUtils';
import MockSearchContextProvider from '../utils/MockSearchContextProvider';

jest.mock('@components/ConfirmedRoute.tsx');
jest.mock('@libs/Navigation/Navigation');

jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
const mockedUseResponsiveLayout = jest.mocked(useResponsiveLayout);

/** The header renders its group's own sub-header; capturing its props is how the derived checkbox state and its press are read. */
type CapturedHeaderProps = {isSelectAllChecked: boolean; isIndeterminate: boolean; onCheckboxPress: () => void};
const capturedSubHeader: {current: CapturedHeaderProps | null} = {current: null};
jest.mock('@components/Search/SearchList/ListItem/CategoryListItemHeader', () => ({
    __esModule: true,
    default: (props: CapturedHeaderProps) => {
        capturedSubHeader.current = props;
        return null;
    },
}));

jest.mock('@components/Search/SearchList/ListItem/WithdrawalIDListItemHeader', () => ({
    __esModule: true,
    default: () => null,
}));

const checkboxState = () => ({isSelectAllChecked: capturedSubHeader.current?.isSelectAllChecked, isIndeterminate: capturedSubHeader.current?.isIndeterminate});

const GROUP_KEY = 'Advertising';
const GROUP_EXPENSE_KEY = 'expense1';

const children: TransactionListItemType[] = [buildTransactionRow(1, '1'), buildTransactionRow(2, '2'), buildTransactionRow(3, '3')];

/** A selection entry per key. Only `isSelected` is read here, so any real entry shape will do. */
const select = (...keys: string[]): SelectedTransactions => Object.fromEntries(keys.map((key) => [key, mapEmptyReportToSelectedEntry(buildCategoryGroup(key))[1]]));

type GroupState = {
    isExpanded: boolean;

    transactionsQueryJSON?: SearchQueryJSON;

    /** The group-by search's count, which can still hold an expense that left the group */
    count: number;

    /** Whether the group's own search has more expenses to load */
    hasMoreTransactions: boolean | undefined;
};

const buildHeaderItem = (rows: TransactionListItemType[], groupState?: GroupState): GroupHeaderItemType => ({
    ...buildCategoryGroup(GROUP_KEY, rows, groupState?.transactionsQueryJSON),
    ...(groupState ? {count: groupState.count, hasMoreTransactions: groupState.hasMoreTransactions} : {}),
    listItemType: GROUP_ITEM_TYPES.GROUP_HEADER,
    keyForList: `header_${GROUP_KEY}`,
    groupKeyForList: GROUP_KEY,
});

const baseState = {
    currentSearchHash: 12345,
    currentSearchKey: undefined,
    currentSearchQueryJSON: undefined,
    currentSearchResults: undefined,
    currentSearchTransactionsByReportID: new Map(),
    currentSearchViolations: {},
    currentSelectedTransactionReportID: undefined,
    currentDefaultSearchQueryJSON: undefined,
    currentDefaultSearchQueryFilterKeys: new Set(),
    selectedReports: [],
    selectedTransactionIDs: [],
    selectedTransactions: {},
    excludedTransactions: {},
    shouldTurnOffSelectionMode: false,
    shouldResetSearchQuery: false,
    lastSearchType: undefined,
    areAllMatchingItemsSelected: false,
    shouldShowFiltersBarLoading: false,
    shouldUseLiveData: false,
    currentSimilarSearchHash: -1,
    suggestedSearches: getEmptyObject<SearchStateContextValue['suggestedSearches']>(),
    sortedReportIDs: [],
    hasSelectedTransactions: false,
} satisfies SearchStateContextValue;

const baseActions = {
    setLastSearchType: jest.fn(),
    setCurrentSelectedTransactionReportID: jest.fn(),
    setSelectedTransactions: jest.fn(),
    getSelectedTransactions: jest.fn(() => ({})),
    getExcludedTransactions: () => ({}),
    getAreAllMatchingItemsSelected: () => false,
    applySelection: jest.fn(),
    setSelectedReports: jest.fn(),
    removeTransaction: jest.fn(),
    clearSelectedTransactions: jest.fn(),
    setShouldShowFiltersBarLoading: jest.fn(),
    selectAllMatchingItems: jest.fn(),
    setShouldResetSearchQuery: jest.fn(),
    setSortedReportIDs: jest.fn(),
    getSearchKeyForQuery: jest.fn(),
    getCurrentSearchKey: jest.fn(),
} satisfies SearchActionsContextValue;

/** Wide enough that the sub-header's column widths never exceed it, so no horizontal scroller is involved here. */
const WINDOW_WIDTH = 1500;

function renderGroupHeader(rows: TransactionListItemType[], selection: SelectedTransactions, onCheckboxPress = jest.fn(), groupState?: GroupState, violation?: string) {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <ScreenWrapperStatusContext value={{didScreenTransitionEnd: true, isSafeAreaTopPaddingApplied: false, isSafeAreaBottomPaddingApplied: false}}>
                <MockSearchContextProvider
                    state={{...baseState, selectedTransactions: selection}}
                    actions={baseActions}
                >
                    <GroupHeader
                        item={{...buildHeaderItem(rows, groupState), ...(violation ? {violation} : {})}}
                        groupBy={CONST.SEARCH.GROUP_BY.CATEGORY}
                        searchType={CONST.SEARCH.DATA_TYPES.EXPENSE}
                        canSelectMultiple
                        isExpanded={groupState?.isExpanded ?? false}
                        onToggle={jest.fn()}
                        onSelectRow={jest.fn()}
                        onCheckboxPress={onCheckboxPress}
                        isFirstItem
                        isLastItem={false}
                        windowWidth={WINDOW_WIDTH}
                    />
                </MockSearchContextProvider>
            </ScreenWrapperStatusContext>
        </ComposeProviders>,
    );
    return onCheckboxPress;
}

describe('GroupHeader', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(() => {
        capturedSubHeader.current = null;
        mockedUseResponsiveLayout.mockReturnValue({
            isInLandscapeMode: false,
            isLargeScreenWidth: true,
            shouldUseNarrowLayout: false,
            isSmallScreenWidth: false,
            isMediumScreenWidth: false,
            isExtraSmallScreenWidth: false,
            isExtraSmallScreenHeight: false,
            isExtraLargeScreenWidth: false,
            isSmallScreen: false,
            isInNarrowPaneModal: false,
            onboardingIsMediumOrLargerScreenWidth: false,
        });
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    it('renders the group when its transaction snapshot has data but no search metadata', async () => {
        // Given the group's transaction snapshot holds only `data`, the shape a clearing Onyx.update batch could leave behind
        const transactionsQueryJSON = createMock<SearchQueryJSON>({hash: 456, flatFilters: []});
        await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${transactionsQueryJSON.hash}`, createMock<SearchResults>({data: {}}));

        // When the expanded group header renders with one of its rows checked, which reads the snapshot's search type
        renderGroupHeader(children, select('1'), jest.fn(), {isExpanded: true, count: children.length, hasMoreTransactions: false, transactionsQueryJSON});

        // Then the header renders its usual checkbox state instead of crashing on the missing search metadata
        expect(checkboxState()).toEqual({isSelectAllChecked: false, isIndeterminate: true});
    });

    it('reads indeterminate when some of the rows it carries are checked', () => {
        renderGroupHeader(children, select('1'));
        expect(checkboxState()).toEqual({isSelectAllChecked: false, isIndeterminate: true});
    });

    it('reads checked when every row it carries is checked', () => {
        renderGroupHeader(children, select('1', '2', '3'));
        expect(checkboxState()).toEqual({isSelectAllChecked: true, isIndeterminate: false});
    });

    it('reads unchecked when none of the rows it carries are', () => {
        renderGroupHeader(children, {});
        expect(checkboxState()).toEqual({isSelectAllChecked: false, isIndeterminate: false});
    });

    it.each([{isExpanded: true}, {isExpanded: false}])(
        'reads checked once every row it shows is checked, though its count still holds an expense that left it, with isExpanded $isExpanded',
        ({isExpanded}) => {
            // Given a group whose own search returned all its rows, each one checked, while the group-by count reads one more
            renderGroupHeader(children, select('1', '2', '3'), jest.fn(), {isExpanded, count: 4, hasMoreTransactions: false});

            // When its checkbox is drawn
            // Then it reads checked, since those rows are the whole group, so closing a group never changes its checkbox
            expect(checkboxState()).toEqual({isSelectAllChecked: true, isIndeterminate: false});
        },
    );

    it('reads partly checked while its own search has more to load, since its count is then the whole group', () => {
        // Given a group with the same rows checked whose own search has more expenses to load
        renderGroupHeader(children, select('1', '2', '3'), jest.fn(), {isExpanded: true, count: 4, hasMoreTransactions: true});

        // When its checkbox is drawn
        // Then it reads partly checked, since the expense it has not loaded is not selected
        expect(checkboxState()).toEqual({isSelectAllChecked: false, isIndeterminate: true});
    });

    it('answers from its own key while it carries no rows, since there is nothing else to ask', () => {
        renderGroupHeader([], select(GROUP_KEY));
        expect(checkboxState()).toEqual({isSelectAllChecked: true, isIndeterminate: false});
    });

    it('reads partly checked while collapsed when an expense its violation holds was checked under another group', () => {
        // Given a collapsed violation group, and an expense with that violation checked elsewhere
        const selectedExpense = {
            ...select(GROUP_EXPENSE_KEY)[GROUP_EXPENSE_KEY],
            transaction: buildTransactionRow(1, GROUP_EXPENSE_KEY, {violationNames: [CONST.VIOLATIONS.MISSING_CATEGORY]}),
        };

        // When its header is drawn
        renderGroupHeader([], {[GROUP_EXPENSE_KEY]: selectedExpense}, jest.fn(), {isExpanded: false, count: 2, hasMoreTransactions: undefined}, CONST.VIOLATIONS.MISSING_CATEGORY);

        // Then it reads partly checked, since the group holds that expense
        expect(checkboxState()).toEqual({isSelectAllChecked: false, isIndeterminate: true});
    });

    it('hands the toggle the rows it carries, so a header deselect can reach them', () => {
        const onCheckboxPress = renderGroupHeader(children, select('1', '2', '3'));
        act(() => capturedSubHeader.current?.onCheckboxPress());
        expect(onCheckboxPress).toHaveBeenCalledWith(expect.objectContaining({keyForList: GROUP_KEY}), children);
    });

    it('hands the toggle no rows while it carries none, which is what makes the group its own unit', () => {
        const onCheckboxPress = renderGroupHeader([], select(GROUP_KEY));
        act(() => capturedSubHeader.current?.onCheckboxPress());
        expect(onCheckboxPress).toHaveBeenCalledWith(expect.objectContaining({keyForList: GROUP_KEY}), []);
    });

    describe('withdrawal rows', () => {
        const renderWithdrawalRow = (isCashBack: boolean) => {
            const onToggle = jest.fn();
            const groupKey = isCashBack ? 'group_cashBack' : 'group_settlement';
            render(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
                    <ScreenWrapperStatusContext value={{didScreenTransitionEnd: true, isSafeAreaTopPaddingApplied: false, isSafeAreaBottomPaddingApplied: false}}>
                        <MockSearchContextProvider
                            state={baseState}
                            actions={baseActions}
                        >
                            <GroupHeader
                                item={{
                                    ...makeSettlementGroup(isCashBack ? {count: 0, total: -2500, isCashBack: true} : {}),
                                    groupedBy: CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID,
                                    transactions: [],
                                    transactionsQueryJSON: undefined,
                                    formattedWithdrawalID: '123',
                                    text: groupKey,
                                    listItemType: GROUP_ITEM_TYPES.GROUP_HEADER,
                                    keyForList: `header_${groupKey}`,
                                    groupKeyForList: groupKey,
                                }}
                                groupBy={CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID}
                                searchType={CONST.SEARCH.DATA_TYPES.EXPENSE}
                                canSelectMultiple
                                isExpanded={false}
                                onToggle={onToggle}
                                onSelectRow={jest.fn()}
                                onCheckboxPress={jest.fn()}
                                isFirstItem
                                isLastItem={false}
                                windowWidth={WINDOW_WIDTH}
                            />
                        </MockSearchContextProvider>
                    </ScreenWrapperStatusContext>
                </ComposeProviders>,
            );
            return {onToggle, groupKey};
        };

        it('expands a settlement row when it is pressed', () => {
            // Given a settlement row, which holds expenses to drill into
            const {onToggle, groupKey} = renderWithdrawalRow(false);

            // When the row is pressed
            fireEvent.press(screen.getByLabelText(groupKey));

            // Then it expands, and is exposed as a focusable button because pressing it does something
            expect(onToggle).toHaveBeenCalledTimes(1);
            expect(screen.getByRole(CONST.ROLE.BUTTON, {name: groupKey})).toBeTruthy();
            expect(screen.getByLabelText(groupKey)).toHaveProp('focusable', true);
        });

        it('does not expand, announce or tab to a cash back row', () => {
            // Given a cash back row, which holds no expenses
            const {onToggle, groupKey} = renderWithdrawalRow(true);

            // When the row is pressed
            fireEvent.press(screen.getByLabelText(groupKey));

            // Then nothing opens, and neither screen readers nor the Tab key treat it as a control that does something
            expect(onToggle).not.toHaveBeenCalled();
            expect(screen.queryByRole(CONST.ROLE.BUTTON, {name: groupKey})).toBeNull();
            expect(screen.getByLabelText(groupKey)).toHaveProp('focusable', false);
        });
    });
});
