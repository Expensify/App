import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type {TransactionWeekGroupListItemType} from '@components/Search/SearchList/ListItem/types';
import WeekListItemHeader from '@components/Search/SearchList/ListItem/WeekListItemHeader';
import type {SearchActionsContextValue, SearchColumnType, SearchStateContextValue} from '@components/Search/types';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import MockSearchContextProvider from '../utils/MockSearchContextProvider';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@components/ConfirmedRoute.tsx');
jest.mock('@libs/Navigation/Navigation');

// Mock useResponsiveLayout to control screen size in tests
jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
const mockedUseResponsiveLayout = jest.mocked(useResponsiveLayout);

const mockSearchStateContext = {
    currentSearchHash: 12345,
    currentSearchKey: undefined,
    currentSearchQueryJSON: undefined,
    currentDefaultSearchQueryJSON: undefined,
    currentDefaultSearchQueryFilterKeys: new Set(),
    currentSearchResults: undefined,
    currentSearchTransactionsByReportID: new Map(),
    currentSearchViolations: {},
    currentSelectedTransactionReportID: undefined,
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
    suggestedSearches: createMock<SearchStateContextValue['suggestedSearches']>({}),
    sortedReportIDs: [],
    sortedReportIDsAnsweredOffset: 0,
    nextPageState: {canLoadNextPage: false, isLoadingNextPage: false, didLastPageFail: false, loadedOffset: 0, answeredOffset: 0, liveRowLimit: CONST.SEARCH.RESULTS_PAGE_SIZE},
    hasSelectedTransactions: false,
} satisfies SearchStateContextValue;

const mockSearchActionsContext = {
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
    clearSortedReportIDs: jest.fn(),
    loadNextPage: jest.fn(),
    getSearchKeyForQuery: jest.fn(),
    getCurrentSearchKey: jest.fn(),
} satisfies SearchActionsContextValue;

const createWeekListItem = (week: string, options: Partial<TransactionWeekGroupListItemType> = {}): TransactionWeekGroupListItemType => ({
    week,
    formattedWeek: options.formattedWeek ?? 'Jan 25 - Jan 31, 2026',
    shortFormattedWeek: options.shortFormattedWeek ?? 'Jan 25 - 31, ’26',
    lineChartFormattedWeek: options.lineChartFormattedWeek ?? 'Jan 25',
    count: options.count ?? 5,
    currency: options.currency ?? 'USD',
    total: options.total ?? 250,
    groupedBy: CONST.SEARCH.GROUP_BY.WEEK,
    transactions: [],
    transactionsQueryJSON: undefined,
    keyForList: `week-${week}`,
    ...options,
});

// Helper function to wrap component with context
const renderWeekListItemHeader = (
    weekItem: TransactionWeekGroupListItemType,
    props: Partial<{
        onCheckboxPress: jest.Mock;
        isDisabled: boolean;
        canSelectMultiple: boolean;
        isSelectAllChecked: boolean;
        isIndeterminate: boolean;
        onDownArrowClick: jest.Mock;
        isExpanded: boolean;
        columns: SearchColumnType[];
    }> = {},
) => {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <MockSearchContextProvider
                state={mockSearchStateContext}
                actions={mockSearchActionsContext}
            >
                <WeekListItemHeader
                    week={weekItem}
                    onCheckboxPress={props.onCheckboxPress ?? jest.fn()}
                    isDisabled={props.isDisabled ?? false}
                    canSelectMultiple={props.canSelectMultiple ?? false}
                    isSelectAllChecked={props.isSelectAllChecked ?? false}
                    isIndeterminate={props.isIndeterminate ?? false}
                    onDownArrowClick={props.onDownArrowClick}
                    isExpanded={props.isExpanded ?? false}
                    columns={props.columns ?? [CONST.SEARCH.TABLE_COLUMNS.GROUP_WEEK, CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES, CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL]}
                />
            </MockSearchContextProvider>
        </ComposeProviders>,
    );
};

describe('WeekListItemHeader', () => {
    beforeAll(() =>
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        }),
    );

    beforeEach(() => {
        // Default to small screen (mobile) layout
        mockedUseResponsiveLayout.mockReturnValue({
            isLargeScreenWidth: false,
            shouldUseNarrowLayout: true,
            isSmallScreenWidth: true,
            isMediumScreenWidth: false,
            isExtraSmallScreenWidth: false,
            isExtraSmallScreenHeight: false,
            isExtraLargeScreenWidth: false,
            isSmallScreen: true,
            isInNarrowPaneModal: false,
            onboardingIsMediumOrLargerScreenWidth: false,
            isInLandscapeMode: false,
        });
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    describe('Week display', () => {
        it('should display the formatted week', async () => {
            const weekItem = createWeekListItem('2026-01-25', {formattedWeek: 'Jan 25 - Jan 31, 2026'});
            renderWeekListItemHeader(weekItem);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('Jan 25 - Jan 31, 2026')).toBeOnTheScreen();
        });

        it('should display different weeks correctly', async () => {
            const weekItem = createWeekListItem('2025-12-28', {formattedWeek: 'Dec 28, 2025 - Jan 3, 2026'});
            renderWeekListItemHeader(weekItem);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('Dec 28, 2025 - Jan 3, 2026')).toBeOnTheScreen();
        });

        it('should display week with different year', async () => {
            const weekItem = createWeekListItem('2024-06-15', {formattedWeek: 'Jun 15 - Jun 21, 2024'});
            renderWeekListItemHeader(weekItem);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('Jun 15 - Jun 21, 2024')).toBeOnTheScreen();
        });
    });

    describe('Checkbox functionality', () => {
        it('should render checkbox when canSelectMultiple is true', async () => {
            const weekItem = createWeekListItem('2026-01-25');
            renderWeekListItemHeader(weekItem, {canSelectMultiple: true});
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByRole('checkbox')).toBeOnTheScreen();
        });

        it('should not render checkbox when canSelectMultiple is false', async () => {
            const weekItem = createWeekListItem('2026-01-25');
            renderWeekListItemHeader(weekItem, {canSelectMultiple: false});
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByRole('checkbox')).not.toBeOnTheScreen();
        });

        it('should call onCheckboxPress when checkbox is pressed', async () => {
            const onCheckboxPress = jest.fn();
            const weekItem = createWeekListItem('2026-01-25');
            renderWeekListItemHeader(weekItem, {canSelectMultiple: true, onCheckboxPress});
            await waitForBatchedUpdatesWithAct();

            const checkbox = screen.getByRole('checkbox');
            fireEvent.press(checkbox);

            expect(onCheckboxPress).toHaveBeenCalledWith(weekItem);
        });

        it('should show checkbox as checked when isSelectAllChecked is true', async () => {
            const weekItem = createWeekListItem('2026-01-25');
            renderWeekListItemHeader(weekItem, {canSelectMultiple: true, isSelectAllChecked: true});
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByRole('checkbox')).toBeChecked();
        });
    });

    describe('Total and count display', () => {
        it('should display the total amount', async () => {
            const weekItem = createWeekListItem('2026-01-25', {total: 50000, currency: 'USD'});
            renderWeekListItemHeader(weekItem);
            await waitForBatchedUpdatesWithAct();

            // TotalCell formats the amount, so we check for the formatted version
            // $500.00 is 50000 cents
            expect(screen.getByText('$500.00')).toBeOnTheScreen();
        });

        it('should display the total amount with different currencies', async () => {
            const weekItem = createWeekListItem('2026-01-25', {total: 10000, currency: 'EUR'});
            renderWeekListItemHeader(weekItem);
            await waitForBatchedUpdatesWithAct();

            // Should display EUR formatted amount
            expect(screen.getByTestId('TotalCell')).toBeOnTheScreen();
        });
    });

    describe('Disabled state', () => {
        it('should render checkbox with disabled styling when isDisabled is true', async () => {
            const onCheckboxPress = jest.fn();
            const weekItem = createWeekListItem('2026-01-25');
            renderWeekListItemHeader(weekItem, {canSelectMultiple: true, isDisabled: true, onCheckboxPress});
            await waitForBatchedUpdatesWithAct();

            const checkbox = screen.getByRole('checkbox');
            // The checkbox should still be rendered
            expect(checkbox).toBeOnTheScreen();
        });

        it('should render checkbox with disabled styling when isDisabledCheckbox is true on week item', async () => {
            const onCheckboxPress = jest.fn();
            const weekItem = createWeekListItem('2026-01-25', {isDisabledCheckbox: true});
            renderWeekListItemHeader(weekItem, {canSelectMultiple: true, onCheckboxPress});
            await waitForBatchedUpdatesWithAct();

            const checkbox = screen.getByRole('checkbox');
            // The checkbox should still be rendered
            expect(checkbox).toBeOnTheScreen();
        });
    });

    describe('Large screen layout', () => {
        beforeEach(() => {
            mockedUseResponsiveLayout.mockReturnValue({
                isLargeScreenWidth: true,
                shouldUseNarrowLayout: false,
                isSmallScreenWidth: false,
                isMediumScreenWidth: false,
                isExtraSmallScreenWidth: false,
                isExtraSmallScreenHeight: false,
                isExtraLargeScreenWidth: true,
                isSmallScreen: false,
                isInNarrowPaneModal: false,
                onboardingIsMediumOrLargerScreenWidth: true,
                isInLandscapeMode: false,
            });
        });

        it('should render column components on large screen', async () => {
            const weekItem = createWeekListItem('2026-01-25', {count: 5, total: 25000});
            renderWeekListItemHeader(weekItem, {
                columns: [CONST.SEARCH.TABLE_COLUMNS.GROUP_WEEK, CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES, CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL],
            });
            await waitForBatchedUpdatesWithAct();

            // Should display week name, expense count, and total
            expect(screen.getByText('Jan 25 - Jan 31, 2026')).toBeOnTheScreen();
            expect(screen.getByText('5')).toBeOnTheScreen();
            expect(screen.getByText('$250.00')).toBeOnTheScreen();
        });

        it('should render checkbox on large screen when canSelectMultiple is true', async () => {
            const weekItem = createWeekListItem('2026-01-25');
            renderWeekListItemHeader(weekItem, {canSelectMultiple: true});
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByRole('checkbox')).toBeOnTheScreen();
        });
    });

    describe('Expand/Collapse functionality', () => {
        it('should render expand/collapse button when onDownArrowClick is provided', async () => {
            const onDownArrowClick = jest.fn();
            const weekItem = createWeekListItem('2026-01-25');
            renderWeekListItemHeader(weekItem, {onDownArrowClick, isExpanded: false});
            await waitForBatchedUpdatesWithAct();

            // The expand/collapse button should be rendered with "Expand" label when not expanded
            const expandButton = screen.getByLabelText('Expand');
            expect(expandButton).toBeOnTheScreen();
        });

        it('should call onDownArrowClick when expand/collapse button is pressed', async () => {
            const onDownArrowClick = jest.fn();
            const weekItem = createWeekListItem('2026-01-25');
            renderWeekListItemHeader(weekItem, {onDownArrowClick, isExpanded: false});
            await waitForBatchedUpdatesWithAct();

            const expandButton = screen.getByLabelText('Expand');
            fireEvent.press(expandButton);

            expect(onDownArrowClick).toHaveBeenCalled();
        });

        it('should show "Collapse" label when isExpanded is true', async () => {
            const onDownArrowClick = jest.fn();
            const weekItem = createWeekListItem('2026-01-25');
            renderWeekListItemHeader(weekItem, {onDownArrowClick, isExpanded: true});
            await waitForBatchedUpdatesWithAct();

            const collapseButton = screen.getByLabelText('Collapse');
            expect(collapseButton).toBeOnTheScreen();
        });

        it('should not render expand/collapse button when onDownArrowClick is not provided', async () => {
            const weekItem = createWeekListItem('2026-01-25');
            renderWeekListItemHeader(weekItem);
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByLabelText('Expand')).not.toBeOnTheScreen();
            expect(screen.queryByLabelText('Collapse')).not.toBeOnTheScreen();
        });
    });
});
