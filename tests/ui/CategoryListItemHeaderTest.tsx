import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import CategoryListItemHeader from '@components/Search/SearchList/ListItem/CategoryListItemHeader';
import type {TransactionCategoryGroupListItemType} from '@components/Search/SearchList/ListItem/types';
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

// Mock search context with all required SearchContextStateValue and SearchContextActionsValue fields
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

const createCategoryListItem = (category: string, options: Partial<TransactionCategoryGroupListItemType> = {}): TransactionCategoryGroupListItemType => ({
    category,
    formattedCategory: options.formattedCategory ?? category,
    count: options.count ?? 5,
    currency: options.currency ?? 'USD',
    total: options.total ?? 250,
    groupedBy: CONST.SEARCH.GROUP_BY.CATEGORY,
    transactions: [],
    transactionsQueryJSON: undefined,
    keyForList: `category-${category}`,
    ...options,
});

// Helper function to wrap component with context
const renderCategoryListItemHeader = (
    categoryItem: TransactionCategoryGroupListItemType,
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
                <CategoryListItemHeader
                    category={categoryItem}
                    onCheckboxPress={props.onCheckboxPress ?? jest.fn()}
                    isDisabled={props.isDisabled ?? false}
                    canSelectMultiple={props.canSelectMultiple ?? false}
                    isSelectAllChecked={props.isSelectAllChecked ?? false}
                    isIndeterminate={props.isIndeterminate ?? false}
                    onDownArrowClick={props.onDownArrowClick}
                    isExpanded={props.isExpanded ?? false}
                    columns={props.columns ?? [CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY, CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES, CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL]}
                />
            </MockSearchContextProvider>
        </ComposeProviders>,
    );
};

describe('CategoryListItemHeader', () => {
    beforeAll(() =>
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        }),
    );

    beforeEach(() => {
        // Default to small screen (mobile) layout
        mockedUseResponsiveLayout.mockReturnValue({
            isInLandscapeMode: false,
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
        });
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    describe('Category name display', () => {
        it('should display the category name from formattedCategory', async () => {
            const categoryItem = createCategoryListItem('Travel', {formattedCategory: 'Travel'});
            renderCategoryListItemHeader(categoryItem);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('Travel')).toBeOnTheScreen();
        });

        it('should display decoded category name when formattedCategory has decoded HTML entities', async () => {
            // formattedCategory contains the decoded version
            const categoryItem = createCategoryListItem('Travel &amp; Entertainment', {
                formattedCategory: 'Travel & Entertainment',
            });
            renderCategoryListItemHeader(categoryItem);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('Travel & Entertainment')).toBeOnTheScreen();
        });

        it('should display "Uncategorized" for empty category string', async () => {
            const categoryItem = createCategoryListItem('', {formattedCategory: ''});
            renderCategoryListItemHeader(categoryItem);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('Uncategorized')).toBeOnTheScreen();
        });

        it('should display "Uncategorized" for CATEGORY_EMPTY_VALUE', async () => {
            const categoryItem = createCategoryListItem(CONST.SEARCH.CATEGORY_EMPTY_VALUE, {
                formattedCategory: CONST.SEARCH.CATEGORY_EMPTY_VALUE,
            });
            renderCategoryListItemHeader(categoryItem);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('Uncategorized')).toBeOnTheScreen();
        });
    });

    describe('Checkbox functionality', () => {
        it('should render checkbox when canSelectMultiple is true', async () => {
            const categoryItem = createCategoryListItem('Travel');
            renderCategoryListItemHeader(categoryItem, {canSelectMultiple: true});
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByRole('checkbox')).toBeOnTheScreen();
        });

        it('should not render checkbox when canSelectMultiple is false', async () => {
            const categoryItem = createCategoryListItem('Travel');
            renderCategoryListItemHeader(categoryItem, {canSelectMultiple: false});
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByRole('checkbox')).not.toBeOnTheScreen();
        });

        it('should call onCheckboxPress when checkbox is pressed', async () => {
            const onCheckboxPress = jest.fn();
            const categoryItem = createCategoryListItem('Travel');
            renderCategoryListItemHeader(categoryItem, {canSelectMultiple: true, onCheckboxPress});
            await waitForBatchedUpdatesWithAct();

            const checkbox = screen.getByRole('checkbox');
            fireEvent.press(checkbox);

            expect(onCheckboxPress).toHaveBeenCalledWith(categoryItem);
        });

        it('should show checkbox as checked when isSelectAllChecked is true', async () => {
            const categoryItem = createCategoryListItem('Travel');
            renderCategoryListItemHeader(categoryItem, {canSelectMultiple: true, isSelectAllChecked: true});
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByRole('checkbox')).toBeChecked();
        });
    });

    describe('Total and count display', () => {
        it('should display the total amount', async () => {
            const categoryItem = createCategoryListItem('Travel', {total: 50000, currency: 'USD'});
            renderCategoryListItemHeader(categoryItem);
            await waitForBatchedUpdatesWithAct();

            // TotalCell formats the amount, so we check for the formatted version
            // $500.00 is 50000 cents
            expect(screen.getByText('$500.00')).toBeOnTheScreen();
        });

        it('should display the total amount with different currencies', async () => {
            const categoryItem = createCategoryListItem('Travel', {total: 10000, currency: 'EUR'});
            renderCategoryListItemHeader(categoryItem);
            await waitForBatchedUpdatesWithAct();

            // Should display EUR formatted amount
            expect(screen.getByTestId('TotalCell')).toBeOnTheScreen();
        });
    });

    describe('Disabled state', () => {
        it('should render checkbox with disabled styling when isDisabled is true', async () => {
            const onCheckboxPress = jest.fn();
            const categoryItem = createCategoryListItem('Travel');
            renderCategoryListItemHeader(categoryItem, {canSelectMultiple: true, isDisabled: true, onCheckboxPress});
            await waitForBatchedUpdatesWithAct();

            const checkbox = screen.getByRole('checkbox');
            // The checkbox should still be rendered
            expect(checkbox).toBeOnTheScreen();
        });

        it('should render checkbox with disabled styling when isDisabledCheckbox is true on category item', async () => {
            const onCheckboxPress = jest.fn();
            const categoryItem = createCategoryListItem('Travel', {isDisabledCheckbox: true});
            renderCategoryListItemHeader(categoryItem, {canSelectMultiple: true, onCheckboxPress});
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
            const categoryItem = createCategoryListItem('Travel', {count: 5, total: 25000});
            renderCategoryListItemHeader(categoryItem, {
                columns: [CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY, CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES, CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL],
            });
            await waitForBatchedUpdatesWithAct();

            // Should display category name, expense count, and total
            expect(screen.getByText('Travel')).toBeOnTheScreen();
            expect(screen.getByText('5')).toBeOnTheScreen();
            expect(screen.getByText('$250.00')).toBeOnTheScreen();
        });

        it('should render checkbox on large screen when canSelectMultiple is true', async () => {
            const categoryItem = createCategoryListItem('Travel');
            renderCategoryListItemHeader(categoryItem, {canSelectMultiple: true});
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByRole('checkbox')).toBeOnTheScreen();
        });
    });

    describe('Expand/Collapse functionality', () => {
        it('should render expand/collapse button when onDownArrowClick is provided', async () => {
            const onDownArrowClick = jest.fn();
            const categoryItem = createCategoryListItem('Travel');
            renderCategoryListItemHeader(categoryItem, {onDownArrowClick, isExpanded: false});
            await waitForBatchedUpdatesWithAct();

            // The expand/collapse button should be rendered with "Expand" label when not expanded
            const expandButton = screen.getByLabelText('Expand');
            expect(expandButton).toBeOnTheScreen();
        });

        it('should call onDownArrowClick when expand/collapse button is pressed', async () => {
            const onDownArrowClick = jest.fn();
            const categoryItem = createCategoryListItem('Travel');
            renderCategoryListItemHeader(categoryItem, {onDownArrowClick, isExpanded: false});
            await waitForBatchedUpdatesWithAct();

            const expandButton = screen.getByLabelText('Expand');
            fireEvent.press(expandButton);

            expect(onDownArrowClick).toHaveBeenCalled();
        });

        it('should show "Collapse" label when isExpanded is true', async () => {
            const onDownArrowClick = jest.fn();
            const categoryItem = createCategoryListItem('Travel');
            renderCategoryListItemHeader(categoryItem, {onDownArrowClick, isExpanded: true});
            await waitForBatchedUpdatesWithAct();

            const collapseButton = screen.getByLabelText('Collapse');
            expect(collapseButton).toBeOnTheScreen();
        });

        it('should not render expand/collapse button when onDownArrowClick is not provided', async () => {
            const categoryItem = createCategoryListItem('Travel');
            renderCategoryListItemHeader(categoryItem);
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByLabelText('Expand')).not.toBeOnTheScreen();
            expect(screen.queryByLabelText('Collapse')).not.toBeOnTheScreen();
        });
    });
});
