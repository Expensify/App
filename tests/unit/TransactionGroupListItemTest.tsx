import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScreenWrapper from '@components/ScreenWrapper';
import {SearchContextProvider} from '@components/Search/SearchContextProvider';
import SearchListFocusTargetContext from '@components/Search/SearchList/BaseSearchList/SearchListFocusTargetContext';
import type {SearchListFocusTarget, SearchListFocusTargetContextValue} from '@components/Search/SearchList/BaseSearchList/SearchListFocusTargetContext';
import {getShowMoreFocusKey} from '@components/Search/SearchList/groupedFocusStops';
import type {
    TransactionCategoryGroupListItemType,
    TransactionGroupListItemProps,
    TransactionListItemType,
    TransactionReportGroupListItemType,
    TransactionWithdrawalIDGroupListItemType,
} from '@components/Search/SearchList/ListItem/types';
import type {ListItem} from '@components/SelectionList/types';
import type * as WideRHPContextProviderModule from '@components/WideRHPContextProvider';

import {search} from '@libs/actions/Search';
import registerMiddlewares from '@libs/Middleware/register';
import type {ModifiedMouseEvent} from '@libs/Navigation/helpers/openInternalRouteInNewTab';
import Navigation from '@libs/Navigation/Navigation';
import {setForceOffline} from '@libs/NetworkState';
import type * as SearchKeyUtils from '@libs/SearchKeyUtils';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import TransactionGroupListItem from '@src/components/Search/SearchList/ListItem/TransactionGroupListItem';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type * as CoreNavigation from '@react-navigation/core';

import * as NativeNavigation from '@react-navigation/native';
import React, {act, useState} from 'react';
import Onyx from 'react-native-onyx';

import type * as MockUsePaymentContextUtil from '../utils/mockUsePaymentContext';

import {makeSettlementGroup} from '../utils/ExpensifyCardStatementTestUtils';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

registerMiddlewares();

jest.mock('@libs/actions/Search', () => ({
    search: jest.fn(),
    handleActionButtonPress: jest.fn(),
}));

jest.mock('@libs/SearchKeyUtils', () => ({
    ...jest.requireActual<typeof SearchKeyUtils>('@libs/SearchKeyUtils'),
    isExistingSearchKey: jest.fn(() => false),
    getSearchKeyForDataType: jest.fn(() => undefined),
}));

jest.mock('@libs/SearchUIUtils', () => ({
    getSections: jest.fn(() => []),
    isCorrectSearchUserName: jest.fn(() => true),
    getTableMinWidth: jest.fn(() => 0),
    getSuggestedSearches: jest.fn(() => ({})),
    getSuggestedSearchesVisibility: jest.fn(() => ({shouldShowExpensifyCard: false})),
    isTodoSearch: jest.fn(() => false),
    isCreatedDateType: jest.fn(() => false),
    isCashBackWithdrawalGroup: jest.fn((item: Record<string, unknown>) => item.groupedBy === 'withdrawal-id' && !!item.isCashBack),
    getSettlementStatus: jest.fn(() => undefined),
    getSettlementStatusBadgeProps: jest.fn(() => null),
    getSubmittedViolationsForTransaction: jest.fn(() => ''),
    getGroupColumnWidthFlags: jest.fn(() => ({isAmountColumnWide: false, isTaxAmountColumnWide: false, shouldShowYear: false, isActionColumnWide: false})),
    getGroupTableScrollLayout: jest.fn(() => ({dataColumns: [], minTableWidth: 0, shouldScrollHorizontally: false})),
    getViolationsForTransaction: jest.fn(() => ''),
    isTransactionDayGroupListItemType: jest.fn((item: Record<string, unknown>) => item.groupedBy === 'day'),
    isTransactionApproverGroupListItemType: jest.fn((item: Record<string, unknown>) => item.groupedBy === 'approver'),
    isTransactionViolationGroupListItemType: jest.fn((item: Record<string, unknown>) => item.groupedBy === 'violation'),
}));

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useNavigationState: () => true,
    useIsFocused: () => true,
    useNavigation: () => ({
        navigate: jest.fn(),
        addListener: jest.fn(),
        getState: jest.fn(() => undefined),
    }),
    useFocusEffect: jest.fn((callback: () => void) => callback()),
    useRoute: () => ({
        params: {},
    }),
    usePreventRemove: jest.fn(),
}));

jest.mock('@react-navigation/core', () => ({
    ...jest.requireActual<typeof CoreNavigation>('@react-navigation/core'),
    useNavigation: jest.fn(() => ({getState: jest.fn(() => undefined)})),
}));

jest.mock('@hooks/useRootNavigationState', () => jest.fn((selector: (state: undefined) => unknown) => selector(undefined)));

jest.mock('@hooks/useResponsiveLayout');

// Jest loads the native version, which never opens a tab. These answer from the event as the web version does.
jest.mock('@libs/Navigation/helpers/openInternalRouteInNewTab', () => ({
    __esModule: true,
    default: (_route: unknown, event?: ModifiedMouseEvent) => !!event?.ctrlKey,
    isModifiedMousePress: (event?: ModifiedMouseEvent) => !!event?.ctrlKey,
}));

const mockMarkReportRHPWidth = jest.fn();
jest.mock('@components/WideRHPContextProvider', () => {
    const actual = jest.requireActual<typeof WideRHPContextProviderModule>('@components/WideRHPContextProvider');
    return {
        ...actual,
        __esModule: true,
        useWideRHPActions: () => ({...actual.useWideRHPActions(), markReportRHPWidth: mockMarkReportRHPWidth}),
    };
});

jest.mock('@hooks/usePaymentContext', () => {
    const {default: mockUsePaymentContext} = jest.requireActual<typeof MockUsePaymentContextUtil>('../utils/mockUsePaymentContext');
    return mockUsePaymentContext;
});

const mockEmptyReport: TransactionReportGroupListItemType = {
    accountID: 1,
    chatReportID: '4735435600700077',
    chatType: undefined,
    created: '2025-09-19 20:00:47',
    currency: 'USD',
    isOneTransactionReport: false,
    isOwnPolicyExpenseChat: false,
    isWaitingOnBankAccount: false,
    managerID: 1,
    nonReimbursableTotal: 0,
    oldPolicyName: '',
    ownerAccountID: 1,
    parentReportActionID: '2454187434077044186',
    parentReportID: '4735435600700077',
    policyID: '06F34677820A4D07',
    reportID: '515146912679679',
    reportName: 'Expense Report #515146912679679',
    stateNum: 1,
    statusNum: 1,
    total: 0,
    type: 'expense',
    unheldTotal: 0,
    from: {
        accountID: 1,
        avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_15.png',
        displayName: 'Main Applause QA',
    },
    to: {
        accountID: 1,
        avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_15.png',
        displayName: 'Main Applause QA',
    },
    transactions: [],
    groupedBy: 'expense-report',
    keyForList: '515146912679679',
    shouldShowYear: false,
    shouldShowYearSubmitted: false,
    shouldShowYearApproved: false,
    shouldShowYearExported: false,
    action: CONST.SEARCH.ACTION_TYPES.VIEW,
    canPay: false,
    canApprove: false,
    canSubmit: false,
    canChangeApprover: false,
    canReject: false,
};

const mockTransaction: TransactionListItemType = {
    accountID: 1,
    amount: 0,
    category: '',
    groupAmount: 1284,
    groupCurrency: 'USD',
    created: '2025-09-19',
    submitted: '2025-09-19',
    approved: undefined,
    posted: undefined,
    exported: undefined,
    currency: 'USD',
    policy: {
        id: '06F34677820A4D07',
        type: 'team',
        role: 'admin',
        owner: 'test@test.com',
        name: 'Policy',
        outputCurrency: 'USD',
    },
    reportAction: {
        reportActionID: '2454187434077044186',
        actionName: 'IOU',
        created: '2025-09-19',
    },
    holdReportAction: undefined,
    merchant: '(none)',
    modifiedAmount: -1284,
    modifiedCreated: '2025-09-07',
    modifiedCurrency: 'USD',
    modifiedMerchant: 'The Home Depot',
    policyID: '06F34677820A4D07',
    reportID: '515146912679679',
    tag: '',
    transactionID: '1',
    action: 'approve',
    allActions: ['approve'],
    canPay: false,
    canApprove: true,
    canSubmit: false,
    canChangeApprover: false,
    formattedFrom: 'Main Applause QA',
    formattedTo: 'Main Applause QA',
    formattedTotal: -1284,
    formattedMerchant: 'The Home Depot',
    date: '2025-09-07',
    shouldShowMerchant: true,
    shouldShowYear: true,
    shouldShowYearSubmitted: false,
    shouldShowYearApproved: false,
    shouldShowYearPosted: false,
    shouldShowYearExported: false,
    keyForList: '1',
    isAmountColumnWide: false,
    isTaxAmountColumnWide: false,
    shouldAnimateInHighlight: false,
    report: {
        reportID: '515146912679679',
    },
    from: {
        accountID: 1,
        avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_15.png',
        displayName: 'Main Applause QA',
    },
    to: {
        accountID: 1,
        avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_15.png',
        displayName: 'Main Applause QA',
    },
};

const mockNonEmptyReport: TransactionReportGroupListItemType = {
    accountID: 2,
    chatReportID: '4735435600700078',
    chatType: undefined,
    created: '2025-09-20 10:00:00',
    currency: 'USD',
    isOneTransactionReport: false,
    isOwnPolicyExpenseChat: false,
    isWaitingOnBankAccount: false,
    managerID: 2,
    nonReimbursableTotal: 0,
    oldPolicyName: '',
    ownerAccountID: 2,
    parentReportActionID: '2454187434077044187',
    parentReportID: '4735435600700078',
    policyID: '06F34677820A4D07',
    reportID: '515146912679680',
    reportName: 'Expense Report #515146912679680',
    stateNum: 1,
    statusNum: 1,
    total: -1284,
    type: 'expense',
    unheldTotal: -1284,
    from: {
        accountID: 2,
        avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_16.png',
        displayName: 'Test User',
    },
    to: {
        accountID: 2,
        avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_16.png',
        displayName: 'Test User',
    },
    transactions: [
        {
            ...mockTransaction,
            transactionID: '2',
            reportID: '515146912679680',
            keyForList: '2',
        },
    ],
    groupedBy: 'expense-report',
    keyForList: '515146912679680',
    shouldShowYear: false,
    shouldShowYearSubmitted: false,
    shouldShowYearApproved: false,
    shouldShowYearExported: false,
    action: CONST.SEARCH.ACTION_TYPES.VIEW,
    canPay: false,
    canApprove: false,
    canSubmit: false,
    canChangeApprover: false,
    canReject: false,
};

const mockReport: TransactionReportGroupListItemType = {
    accountID: 1,
    chatReportID: '4735435600700077',
    chatType: undefined,
    created: '2025-09-19 20:00:47',
    submitted: '2025-09-19',
    approved: undefined,
    exported: undefined,
    currency: 'USD',
    isOneTransactionReport: true,
    isOwnPolicyExpenseChat: false,
    isWaitingOnBankAccount: false,
    managerID: 1,
    nonReimbursableTotal: 0,
    oldPolicyName: '',
    ownerAccountID: 1,
    parentReportActionID: '2454187434077044186',
    parentReportID: '4735435600700077',
    policyID: '06F34677820A4D07',
    reportID: '515146912679679',
    reportName: 'Expense Report #515146912679679',
    stateNum: 1,
    statusNum: 1,
    total: -1284,
    type: 'expense',
    unheldTotal: -1284,
    from: {
        accountID: 1,
        avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_15.png',
        displayName: 'Main Applause QA',
    },
    to: {
        accountID: 1,
        avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_15.png',
        displayName: 'Main Applause QA',
    },
    shouldShowYear: false,
    shouldShowYearSubmitted: false,
    shouldShowYearApproved: false,
    shouldShowYearExported: false,
    action: 'view',
    canPay: false,
    canApprove: false,
    canSubmit: false,
    canChangeApprover: false,
    canReject: false,
    transactions: [],
    groupedBy: 'expense-report',
    keyForList: '515146912679679',
};

const createFakeTransactions = (numberOfTransactions: number): TransactionListItemType[] => {
    return Array.from({length: numberOfTransactions}, (_, index) => ({
        ...mockTransaction,
        transactionID: index.toString(),
    }));
};

const createFakeReport = (numberOfTransactions: number): TransactionReportGroupListItemType => {
    return {
        ...mockReport,
        transactions: createFakeTransactions(numberOfTransactions),
    };
};

type ExpandableTransactionGroupListItemProps<TItem extends ListItem> = Omit<TransactionGroupListItemProps<TItem>, 'isExpanded' | 'onToggle'>;

/** Holds whether the group is open, the way ExpenseGroupedSearchView does for the rows it renders. */
function ExpandableTransactionGroupListItem<TItem extends ListItem>(props: ExpandableTransactionGroupListItemProps<TItem>) {
    const [isExpanded, setIsExpanded] = useState(false);
    return (
        <TransactionGroupListItem
            // eslint-disable-next-line react/jsx-props-no-spreading -- the harness only adds the open state the list would own
            {...props}
            isExpanded={isExpanded}
            onToggle={() => setIsExpanded((prev) => !prev)}
        />
    );
}

describe('TransactionGroupListItem', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
        jest.spyOn(NativeNavigation, 'useRoute').mockReturnValue({key: '', name: ''});
    });

    beforeEach(() => {
        jest.clearAllMocks();
        return act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
    });

    const mockOnSelectRow = jest.fn();
    const numberOfTransactions = 21;
    const report = createFakeReport(numberOfTransactions);

    const defaultProps: ExpandableTransactionGroupListItemProps<TransactionReportGroupListItemType> = {
        item: report,
        showTooltip: false,
        onSelectRow: mockOnSelectRow,
        searchType: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
        canSelectMultiple: true,
    };

    function TestWrapper({children}: {children: React.ReactNode}) {
        return (
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <ScreenWrapper testID="test">
                    <SearchContextProvider>{children}</SearchContextProvider>
                </ScreenWrapper>
            </ComposeProviders>
        );
    }

    const renderTransactionGroupListItem = () => {
        return render(<ExpandableTransactionGroupListItem {...defaultProps} />, {wrapper: TestWrapper});
    };

    const expand = async () => {
        const expandButton = screen.getByLabelText('Expand');
        fireEvent.press(expandButton);
        await waitForBatchedUpdatesWithAct();
    };

    const collapse = async () => {
        const collapseButton = screen.getByLabelText('Collapse');
        fireEvent.press(collapseButton);
        await waitForBatchedUpdatesWithAct();
    };

    const showMore = async () => {
        const showMoreButton = screen.getByText('Show more');
        fireEvent.press(showMoreButton);
        await waitForBatchedUpdatesWithAct();
    };

    const getVisibleTransactionRowsCount = () => screen.getAllByTestId('transaction-item-row').length;

    it('should render TransactionGroupListItem with groupBy reports', async () => {
        renderTransactionGroupListItem();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByRole(CONST.ROLE.CHECKBOX)).toBeTruthy();
        expect(screen.getByRole(CONST.ROLE.CHECKBOX)).not.toBeChecked();
        expect(screen.getByTestId('ReportSearchHeader')).toBeTruthy();
        expect(screen.getByTestId('TotalCell')).toBeTruthy();
        expect(screen.getByTestId('ActionCell')).toBeTruthy();
        expect(screen.getByLabelText('Expand')).toBeTruthy();
        expect(screen.queryByTestId(CONST.ANIMATED_COLLAPSIBLE_CONTENT_TEST_ID)).toBeNull();
    });

    it(`should toggle expansion state with ${CONST.TRANSACTION.RESULTS_PAGE_SIZE} items when Expand is triggered`, async () => {
        renderTransactionGroupListItem();
        await waitForBatchedUpdatesWithAct();
        await expand();

        expect(screen.getByLabelText('Collapse')).toBeTruthy();
        expect(screen.getByTestId(CONST.ANIMATED_COLLAPSIBLE_CONTENT_TEST_ID)).toBeTruthy();

        expect(getVisibleTransactionRowsCount()).toBe(CONST.TRANSACTION.RESULTS_PAGE_SIZE);
    });

    it('should show more transactions and hide button when show more button is triggered and limit of transactions is reached', async () => {
        renderTransactionGroupListItem();
        await waitForBatchedUpdatesWithAct();
        await expand();
        await showMore();

        expect(getVisibleTransactionRowsCount()).toBe(numberOfTransactions);

        const showMoreButtonSecond = screen.queryByText('Show more');
        expect(showMoreButtonSecond).toBeNull();
    });

    it('should collapse the list when Collapse is triggered', async () => {
        renderTransactionGroupListItem();
        await waitForBatchedUpdatesWithAct();
        await expand();
        await collapse();

        expect(screen.getByLabelText('Expand')).toBeTruthy();
    });

    it(`should go back to ${CONST.TRANSACTION.RESULTS_PAGE_SIZE} transactions when the list closes the group, not only when its Collapse button is pressed`, async () => {
        // Given a group the list has opened, showing every transaction after "Show more"
        const onToggle = jest.fn();
        const {rerender} = render(
            <TransactionGroupListItem
                {...defaultProps}
                isExpanded
                onToggle={onToggle}
            />,
            {wrapper: TestWrapper},
        );
        await waitForBatchedUpdatesWithAct();
        await showMore();
        expect(getVisibleTransactionRowsCount()).toBe(numberOfTransactions);

        // When the list closes it, as it does once every transaction in it is deleted, and later opens it again
        rerender(
            <TransactionGroupListItem
                {...defaultProps}
                isExpanded={false}
                onToggle={onToggle}
            />,
        );
        await waitForBatchedUpdatesWithAct();
        rerender(
            <TransactionGroupListItem
                {...defaultProps}
                isExpanded
                onToggle={onToggle}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // Then it starts from the first page again
        expect(getVisibleTransactionRowsCount()).toBe(CONST.TRANSACTION.RESULTS_PAGE_SIZE);
        expect(screen.getByText('Show more')).toBeTruthy();
    });

    it(`should show only ${CONST.TRANSACTION.RESULTS_PAGE_SIZE} transactions when collapsed and expanded again`, async () => {
        renderTransactionGroupListItem();
        await waitForBatchedUpdatesWithAct();
        await expand();
        await showMore();
        await collapse();
        await expand();

        expect(getVisibleTransactionRowsCount()).toBe(CONST.TRANSACTION.RESULTS_PAGE_SIZE);
        expect(screen.getByText('Show more')).toBeTruthy();
    });

    describe('the panel width an expense row press marks for the screen it opens', () => {
        const THREAD_REPORT_ID = 'thread_2';
        // An expense with a thread opens that thread in a wide panel. The item carries no report, so it is not treated as the only expense of a report, which would open the report instead.
        const reportWithThreadedExpense: TransactionReportGroupListItemType = {
            ...mockNonEmptyReport,
            transactions: [
                {
                    ...mockTransaction,
                    transactionID: '2',
                    reportID: mockNonEmptyReport.reportID,
                    keyForList: '2',
                    reportAction: {reportActionID: '2454187434077044187', actionName: CONST.REPORT.ACTIONS.TYPE.IOU, created: '2025-09-20', childReportID: THREAD_REPORT_ID},
                },
            ],
        };
        let navigateSpy: jest.SpyInstance;

        beforeEach(() => {
            navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        });

        afterEach(() => {
            navigateSpy.mockRestore();
        });

        async function pressExpenseRow(event?: ModifiedMouseEvent) {
            render(
                <ExpandableTransactionGroupListItem
                    {...defaultProps}
                    item={reportWithThreadedExpense}
                />,
                {wrapper: TestWrapper},
            );
            await waitForBatchedUpdatesWithAct();
            await expand();
            fireEvent.press(screen.getByTestId('transaction-item-row'), event);
            await waitForBatchedUpdatesWithAct();
        }

        it('marks a wide panel for the expense thread when the row opens in place', async () => {
            // Given an expanded report group
            // When an expense row is pressed and opens in this tab
            await pressExpenseRow();

            // Then the width is marked for the thread screen about to mount
            expect(mockMarkReportRHPWidth).toHaveBeenCalledWith(THREAD_REPORT_ID, 'wide');
            expect(navigateSpy).toHaveBeenCalled();
        });

        it('does not mark a panel width when the row opens in a new tab', async () => {
            // Given an expanded report group
            // When an expense row is ctrl-clicked, which opens it in a new browser tab
            await pressExpenseRow({ctrlKey: true, button: 0});

            // Then no width is marked, since this tab never mounts the screen the width is for
            expect(navigateSpy).not.toHaveBeenCalled();
            expect(mockMarkReportRHPWidth).not.toHaveBeenCalled();
        });
    });
});

describe('Empty Report Selection', () => {
    const mockOnSelectRow = jest.fn();
    const mockOnCheckboxPress = jest.fn();

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
        jest.spyOn(NativeNavigation, 'useRoute').mockReturnValue({key: '', name: ''});
    });

    beforeEach(() => {
        jest.clearAllMocks();
        mockOnSelectRow.mockClear();
        mockOnCheckboxPress.mockClear();
        return act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
    });

    const defaultProps: ExpandableTransactionGroupListItemProps<TransactionReportGroupListItemType> = {
        item: mockEmptyReport,
        showTooltip: false,
        onSelectRow: mockOnSelectRow,
        onSelectionButtonPress: mockOnCheckboxPress,
        searchType: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
        canSelectMultiple: true,
    };

    function TestWrapper({children}: {children: React.ReactNode}) {
        return (
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <ScreenWrapper testID="test">
                    <SearchContextProvider>{children}</SearchContextProvider>
                </ScreenWrapper>
            </ComposeProviders>
        );
    }

    const renderTransactionGroupListItem = () => {
        return render(<ExpandableTransactionGroupListItem {...defaultProps} />, {wrapper: TestWrapper});
    };

    it('should render an empty report with checkbox', async () => {
        renderTransactionGroupListItem();
        await waitForBatchedUpdatesWithAct();

        // Then the empty report should be rendered with a checkbox
        expect(screen.getByRole(CONST.ROLE.CHECKBOX)).toBeTruthy();
        expect(screen.getByRole(CONST.ROLE.CHECKBOX)).not.toBeChecked();
        expect(screen.getByTestId('ReportSearchHeader')).toBeTruthy();
        expect(screen.getByTestId('TotalCell')).toBeTruthy();
        expect(screen.getByTestId('ActionCell')).toBeTruthy();
    });

    it('should call onCheckboxPress when checkbox is clicked on an empty report', async () => {
        renderTransactionGroupListItem();
        await waitForBatchedUpdatesWithAct();

        // When clicking on the empty report checkbox
        const checkbox = screen.getByRole(CONST.ROLE.CHECKBOX);
        expect(checkbox).not.toBeChecked();

        fireEvent.press(checkbox);
        await waitForBatchedUpdatesWithAct();

        // Then onCheckboxPress should be called with the empty report, undefined transactions, and no shiftKey
        expect(mockOnCheckboxPress).toHaveBeenCalledTimes(1);
        expect(mockOnCheckboxPress).toHaveBeenCalledWith(mockEmptyReport, undefined, undefined);
    });

    it('should call onCheckboxPress multiple times when checkbox is clicked multiple times', async () => {
        renderTransactionGroupListItem();
        await waitForBatchedUpdatesWithAct();

        const checkbox = screen.getByRole(CONST.ROLE.CHECKBOX);

        // First click
        fireEvent.press(checkbox);
        await waitForBatchedUpdatesWithAct();
        expect(mockOnCheckboxPress).toHaveBeenCalledTimes(1);

        // Second click
        fireEvent.press(checkbox);
        await waitForBatchedUpdatesWithAct();

        // Then onCheckboxPress should be called twice
        expect(mockOnCheckboxPress).toHaveBeenCalledTimes(2);
    });

    it('should not show expandable content for an empty report', async () => {
        renderTransactionGroupListItem();
        await waitForBatchedUpdatesWithAct();

        // Empty reports should not have expandable transaction content
        // The AnimatedCollapsible content should not be visible
        const collapsibleContent = screen.queryByTestId(CONST.ANIMATED_COLLAPSIBLE_CONTENT_TEST_ID);

        // The collapsible content should not be rendered for empty reports
        expect(collapsibleContent).toBeNull();
    });

    it('should handle selecting both empty and non-empty reports', async () => {
        // First render and select an empty report
        const {unmount: unmountEmpty} = renderTransactionGroupListItem();
        await waitForBatchedUpdatesWithAct();

        const emptyCheckbox = screen.getByRole(CONST.ROLE.CHECKBOX);
        expect(emptyCheckbox).not.toBeChecked();

        fireEvent.press(emptyCheckbox);
        await waitForBatchedUpdatesWithAct();

        expect(mockOnCheckboxPress).toHaveBeenCalledTimes(1);
        expect(mockOnCheckboxPress).toHaveBeenCalledWith(mockEmptyReport, undefined, undefined);

        unmountEmpty();
        mockOnCheckboxPress.mockClear();

        // Render and select a non-empty report
        const nonEmptyProps: ExpandableTransactionGroupListItemProps<TransactionReportGroupListItemType> = {
            ...defaultProps,
            item: mockNonEmptyReport,
        };

        const {unmount: unmountNonEmpty} = render(<ExpandableTransactionGroupListItem {...nonEmptyProps} />, {wrapper: TestWrapper});
        await waitForBatchedUpdatesWithAct();

        const nonEmptyCheckbox = screen.getByRole(CONST.ROLE.CHECKBOX);
        expect(nonEmptyCheckbox).not.toBeChecked();

        fireEvent.press(nonEmptyCheckbox);
        await waitForBatchedUpdatesWithAct();

        expect(mockOnCheckboxPress).toHaveBeenCalledTimes(1);
        expect(mockOnCheckboxPress).toHaveBeenCalledWith(mockNonEmptyReport, undefined, undefined);

        unmountNonEmpty();
    });

    it('should track the number of checkbox presses for multiple selections', async () => {
        renderTransactionGroupListItem();
        await waitForBatchedUpdatesWithAct();

        const checkbox = screen.getByRole(CONST.ROLE.CHECKBOX);

        for (let i = 1; i <= 3; i++) {
            fireEvent.press(checkbox);
            await waitForBatchedUpdatesWithAct();
            expect(mockOnCheckboxPress).toHaveBeenCalledTimes(i);
        }

        expect(mockOnCheckboxPress).toHaveBeenNthCalledWith(1, mockEmptyReport, undefined, undefined);
        expect(mockOnCheckboxPress).toHaveBeenNthCalledWith(2, mockEmptyReport, undefined, undefined);
        expect(mockOnCheckboxPress).toHaveBeenNthCalledWith(3, mockEmptyReport, undefined, undefined);
    });

    it('should show expandable content for non-empty reports', async () => {
        const nonEmptyProps: ExpandableTransactionGroupListItemProps<TransactionReportGroupListItemType> = {
            ...defaultProps,
            item: mockNonEmptyReport,
        };

        render(<ExpandableTransactionGroupListItem {...nonEmptyProps} />, {wrapper: TestWrapper});
        await waitForBatchedUpdatesWithAct();

        // Non-empty reports should have an expand button
        const expandButton = screen.getByLabelText('Expand');
        expect(expandButton).toBeTruthy();

        // Initially, the collapsible content should not be visible
        let collapsibleContent = screen.queryByTestId(CONST.ANIMATED_COLLAPSIBLE_CONTENT_TEST_ID);
        expect(collapsibleContent).toBeNull();

        // Click the expand button
        fireEvent.press(expandButton);
        await waitForBatchedUpdatesWithAct();

        // After expanding, the collapsible content should be visible
        collapsibleContent = screen.queryByTestId(CONST.ANIMATED_COLLAPSIBLE_CONTENT_TEST_ID);
        expect(collapsibleContent).toBeTruthy();

        // The button label should change to 'Collapse'
        const collapseButton = screen.getByLabelText('Collapse');
        expect(collapseButton).toBeTruthy();

        // Click the collapse button
        fireEvent.press(collapseButton);
        await waitForBatchedUpdatesWithAct();

        // The button label should change back to 'Expand'
        const expandButtonAgain = screen.getByLabelText('Expand');
        expect(expandButtonAgain).toBeTruthy();
    });

    it('should not show expand button for empty reports', async () => {
        renderTransactionGroupListItem();
        await waitForBatchedUpdatesWithAct();

        // Empty reports should have an expand button but it should be disabled
        const expandButton = screen.queryByLabelText('Expand');
        expect(expandButton).toBeTruthy();

        // The collapsible content should not be rendered for empty reports
        const collapsibleContent = screen.queryByTestId(CONST.ANIMATED_COLLAPSIBLE_CONTENT_TEST_ID);
        expect(collapsibleContent).toBeNull();
    });
});

describe('Lazily loaded group selection', () => {
    const mockOnSelectRow = jest.fn();
    const mockOnCheckboxPress = jest.fn();

    // A `group-by:category` group whose child transactions are only fetched once the group is expanded,
    // so `transactions` is still empty on first render even though the group is not actually empty.
    const mockCategoryGroup: TransactionCategoryGroupListItemType = {
        groupedBy: CONST.SEARCH.GROUP_BY.CATEGORY,
        category: 'Advertising',
        formattedCategory: 'Advertising',
        count: 3,
        total: -1284,
        currency: 'USD',
        transactions: [],
        transactionsQueryJSON: buildSearchQueryJSON('type:expense category:Advertising'),
        keyForList: 'Advertising',
    };

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
        jest.spyOn(NativeNavigation, 'useRoute').mockReturnValue({key: '', name: ''});
    });

    beforeEach(() => {
        jest.clearAllMocks();
        return act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
    });

    const defaultProps: ExpandableTransactionGroupListItemProps<TransactionCategoryGroupListItemType> = {
        item: mockCategoryGroup,
        showTooltip: false,
        onSelectRow: mockOnSelectRow,
        onSelectionButtonPress: mockOnCheckboxPress,
        searchType: CONST.SEARCH.DATA_TYPES.EXPENSE,
        groupBy: CONST.SEARCH.GROUP_BY.CATEGORY,
        canSelectMultiple: true,
    };

    function TestWrapper({children}: {children: React.ReactNode}) {
        return (
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <ScreenWrapper testID="test">
                    <SearchContextProvider>{children}</SearchContextProvider>
                </ScreenWrapper>
            </ComposeProviders>
        );
    }

    const renderCategoryGroup = () => render(<ExpandableTransactionGroupListItem {...defaultProps} />, {wrapper: TestWrapper});

    it('should select the group when tapping the checkbox before the group has been expanded', async () => {
        renderCategoryGroup();
        await waitForBatchedUpdatesWithAct();

        // The checkbox of a group whose transactions have not been fetched yet should still be enabled
        const checkbox = screen.getByRole(CONST.ROLE.CHECKBOX);
        expect(checkbox).not.toBeDisabled();

        // When pressing it
        fireEvent.press(checkbox);
        await waitForBatchedUpdatesWithAct();

        // Then the group should be selected
        expect(mockOnCheckboxPress).toHaveBeenCalledTimes(1);
        expect(mockOnCheckboxPress).toHaveBeenCalledWith(mockCategoryGroup, [], undefined);
    });

    it('should expand the group instead of selecting it when tapping the expand arrow', async () => {
        renderCategoryGroup();
        await waitForBatchedUpdatesWithAct();

        // When pressing the expand arrow of a group whose transactions have not been fetched yet
        fireEvent.press(screen.getByLabelText('Expand'));
        await waitForBatchedUpdatesWithAct();

        // Then the group should expand, and not be selected
        expect(screen.getByLabelText('Collapse')).toBeTruthy();
        expect(mockOnSelectRow).not.toHaveBeenCalled();
    });
});

describe('Withdrawal group rows', () => {
    const mockOnSelectRow = jest.fn();
    const mockOnCheckboxPress = jest.fn();

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
        jest.spyOn(NativeNavigation, 'useRoute').mockReturnValue({key: '', name: ''});
    });

    beforeEach(() => {
        jest.clearAllMocks();
        return act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
    });

    const buildWithdrawalGroup = (isCashBack: boolean): TransactionWithdrawalIDGroupListItemType => ({
        ...makeSettlementGroup(isCashBack ? {entryID: 2, count: 0, total: -2500, isCashBack: true} : {entryID: 1, count: 3, total: 30000}),
        groupedBy: CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID,
        transactions: [],
        transactionsQueryJSON: buildSearchQueryJSON(`type:expense withdrawal-id:${isCashBack ? 2 : 1}`),
        formattedWithdrawalID: isCashBack ? '2' : '1',
        text: isCashBack ? 'Cash back row' : 'Settlement row',
        keyForList: isCashBack ? 'group_2' : 'group_1',
    });

    function TestWrapper({children}: {children: React.ReactNode}) {
        return (
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <ScreenWrapper testID="test">
                    <SearchContextProvider>{children}</SearchContextProvider>
                </ScreenWrapper>
            </ComposeProviders>
        );
    }

    const renderWithdrawalGroup = (isCashBack: boolean) =>
        render(
            <ExpandableTransactionGroupListItem
                item={buildWithdrawalGroup(isCashBack)}
                showTooltip={false}
                onSelectRow={mockOnSelectRow}
                onSelectionButtonPress={mockOnCheckboxPress}
                searchType={CONST.SEARCH.DATA_TYPES.EXPENSE}
                groupBy={CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID}
                canSelectMultiple
            />,
            {wrapper: TestWrapper},
        );

    it('expands a settlement row when it is pressed', async () => {
        // Given a settlement row, which holds expenses to drill into and so shows an expand arrow
        renderWithdrawalGroup(false);
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByLabelText('Expand')).toBeTruthy();

        // When the row is pressed
        fireEvent.press(screen.getByLabelText('Settlement row'));
        await waitForBatchedUpdatesWithAct();

        // Then it expands into its expenses
        expect(screen.getByLabelText('Collapse')).toBeTruthy();
    });

    it('does not expand a cash back row, but still lets its checkbox select it', async () => {
        // Given a cash back row, which holds no expenses
        renderWithdrawalGroup(true);
        await waitForBatchedUpdatesWithAct();

        // When the row is pressed
        fireEvent.press(screen.getByLabelText('Cash back row'));
        await waitForBatchedUpdatesWithAct();

        // Then nothing opens and there is no arrow to expand it with, since there is nothing inside
        expect(screen.queryByLabelText('Collapse')).toBeNull();
        expect(screen.queryByLabelText('Expand')).toBeNull();
        expect(mockOnSelectRow).not.toHaveBeenCalled();

        // When its checkbox is pressed
        fireEvent.press(screen.getByRole(CONST.ROLE.CHECKBOX));
        await waitForBatchedUpdatesWithAct();

        // Then the row is selected like any other withdrawal
        expect(mockOnCheckboxPress).toHaveBeenCalledTimes(1);
    });

    it('does not fetch when it renders an open group', async () => {
        // Given a settlement row that the list renders already open, as it does when it reuses a row while scrolling
        const item = buildWithdrawalGroup(false);

        // When it renders
        render(
            <TransactionGroupListItem
                item={item}
                showTooltip={false}
                onSelectRow={mockOnSelectRow}
                searchType={CONST.SEARCH.DATA_TYPES.EXPENSE}
                groupBy={CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID}
                isExpanded
                onToggle={jest.fn()}
            />,
            {wrapper: TestWrapper},
        );
        await waitForBatchedUpdatesWithAct();

        // Then nothing is fetched, because the list fetches open groups itself
        expect(search).not.toHaveBeenCalled();
    });

    it('does not announce or tab to a cash back row', async () => {
        // Given a cash back row, which does nothing when pressed
        // When it renders
        renderWithdrawalGroup(true);
        await waitForBatchedUpdatesWithAct();

        // Then neither screen readers nor the Tab key treat it as a control
        expect(screen.queryByRole(CONST.ROLE.BUTTON, {name: 'Cash back row'})).toBeNull();
        expect(screen.getByLabelText('Cash back row')).toHaveProp('focusable', false);
    });
});

describe('Focus stops inside an open group', () => {
    const mockOnSelectionButtonPress = jest.fn();
    // The grouped list has a focus stop for every expense it renders.
    const mockOnFocusTarget = jest.fn(() => true);
    const registeredTargets = new Map<string, SearchListFocusTarget>();

    // Stands in for the list, which keeps every target its rows register.
    const focusTargetContextValue: SearchListFocusTargetContextValue = {
        onFocusTarget: mockOnFocusTarget,
        registerFocusTarget: (keyForList, target) => {
            registeredTargets.set(keyForList, target);
            return () => {
                if (registeredTargets.get(keyForList) !== target) {
                    return;
                }
                registeredTargets.delete(keyForList);
            };
        },
    };

    // The arrow-key focus stops only exist in the grouped expense list, whose groups page through their own search.
    const groupQueryJSON = buildSearchQueryJSON('type:expense category:Advertising');

    /** A category group holding `count` expenses keyed `focus-<index>`, the first of which may be pending delete. */
    const createCategoryGroupWithExpenses = (count: number, isFirstPendingDelete = false): TransactionCategoryGroupListItemType => ({
        groupedBy: CONST.SEARCH.GROUP_BY.CATEGORY,
        category: 'Advertising',
        formattedCategory: 'Advertising',
        count,
        total: 0,
        currency: 'USD',
        transactionsQueryJSON: groupQueryJSON,
        keyForList: 'Advertising',
        transactions: Array.from({length: count}, (_, index) => ({
            ...mockTransaction,
            transactionID: `focus-${index}`,
            keyForList: `focus-${index}`,
            pendingAction: isFirstPendingDelete && index === 0 ? CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE : undefined,
        })),
    });

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
        jest.spyOn(NativeNavigation, 'useRoute').mockReturnValue({key: '', name: ''});
    });

    beforeEach(() => {
        jest.clearAllMocks();
        registeredTargets.clear();
        return act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
    });

    afterEach(() => {
        act(() => setForceOffline(false));
    });

    function TestWrapper({children}: {children: React.ReactNode}) {
        return (
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <ScreenWrapper testID="test">
                    <SearchContextProvider>
                        <SearchListFocusTargetContext.Provider value={focusTargetContextValue}>{children}</SearchListFocusTargetContext.Provider>
                    </SearchContextProvider>
                </ScreenWrapper>
            </ComposeProviders>
        );
    }

    const renderOpenGroup = (item: TransactionCategoryGroupListItemType, {canSelectMultiple = true, onFocus = jest.fn(), onSelectRow = jest.fn()} = {}) =>
        render(
            <TransactionGroupListItem
                item={item}
                showTooltip={false}
                onSelectRow={onSelectRow}
                onSelectionButtonPress={mockOnSelectionButtonPress}
                onFocus={onFocus}
                searchType={CONST.SEARCH.DATA_TYPES.EXPENSE}
                groupBy={CONST.SEARCH.GROUP_BY.CATEGORY}
                canSelectMultiple={canSelectMultiple}
                isExpanded
                onToggle={jest.fn()}
            />,
            {wrapper: TestWrapper},
        );

    it("keeps an expense's focus event from reaching the group row around it", async () => {
        // Given an open group
        const onGroupFocus = jest.fn();
        renderOpenGroup(createCategoryGroupWithExpenses(2), {onFocus: onGroupFocus});
        await waitForBatchedUpdatesWithAct();

        // When its first expense takes focus
        const stopPropagation = jest.fn();
        fireEvent(screen.getAllByTestId('transaction-item-row')[0], 'focus', {nativeEvent: {}, stopPropagation});

        // Then the list moves focus to that expense, and the event stops there, so the group row can't take focus back
        expect(mockOnFocusTarget).toHaveBeenCalledWith('focus-0', expect.anything());
        expect(stopPropagation).toHaveBeenCalled();
        expect(onGroupFocus).not.toHaveBeenCalled();
    });

    it("lets an expense's focus event reach the group row when the list has no stop for it", async () => {
        // Given an open group in a list without focus stops, such as the report list, where the row takes the focus
        mockOnFocusTarget.mockReturnValueOnce(false);
        renderOpenGroup(createCategoryGroupWithExpenses(2));
        await waitForBatchedUpdatesWithAct();

        // When its first expense takes focus
        const stopPropagation = jest.fn();
        fireEvent(screen.getAllByTestId('transaction-item-row')[0], 'focus', {nativeEvent: {}, stopPropagation});

        // Then the event goes on to the group row, so the list focuses the row that holds the expense
        expect(mockOnFocusTarget).toHaveBeenCalledWith('focus-0', expect.anything());
        expect(stopPropagation).not.toHaveBeenCalled();
    });

    it('opens the focused expense on Enter, as a click does', async () => {
        // Given an open group
        const onSelectRow = jest.fn();
        renderOpenGroup(createCategoryGroupWithExpenses(2), {onSelectRow});
        await waitForBatchedUpdatesWithAct();

        // When Enter runs the action the second expense registered
        act(() => registeredTargets.get('focus-1')?.activate?.());

        // Then that expense is opened, not the group that holds it
        expect(onSelectRow).toHaveBeenCalledWith(expect.objectContaining({transactionID: 'focus-1'}), true, undefined, expect.anything());
    });

    it('toggles the selection of the focused expense on Enter in mobile selection mode, as a tap does', async () => {
        // Given an open group in mobile selection mode
        await act(() => Onyx.set(ONYXKEYS.RAM_ONLY_MOBILE_SELECTION_MODE, true));
        renderOpenGroup(createCategoryGroupWithExpenses(2));
        await waitForBatchedUpdatesWithAct();

        // When Enter runs the action the second expense registered
        act(() => registeredTargets.get('focus-1')?.activate?.());

        // Then that expense's selection toggles
        expect(mockOnSelectionButtonPress).toHaveBeenCalledWith(expect.objectContaining({transactionID: 'focus-1'}), expect.any(Array), undefined);
    });

    it('registers no Enter action for an expense pending delete, which a tap does nothing on either', async () => {
        // Given offline, where an expense pending delete shows, and expenses can't be selected
        act(() => setForceOffline(true));

        // When an open group with an expense pending delete renders
        renderOpenGroup(createCategoryGroupWithExpenses(2, true), {canSelectMultiple: false});
        await waitForBatchedUpdatesWithAct();

        // Then the expense pending delete registers without an action, while the other one has its own
        expect(registeredTargets.has('focus-0')).toBe(true);
        expect(registeredTargets.get('focus-0')?.activate).toBeUndefined();
        expect(registeredTargets.get('focus-1')?.activate).toBeDefined();
    });

    it("fetches the group's next page when Enter is pressed on Show more", async () => {
        // Given an open group whose own search has more expenses than it returned
        await act(() => Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${groupQueryJSON?.hash}`, {search: {hasMoreResults: true, offset: 0, isLoading: false}}));
        const item = createCategoryGroupWithExpenses(2);
        renderOpenGroup(item);
        await waitForBatchedUpdatesWithAct();

        // When Enter runs the action Show more registered
        act(() => registeredTargets.get(getShowMoreFocusKey(item.keyForList))?.activate?.());

        // Then the group's search asks for the page after the one it has, the same as a click on it
        expect(search).toHaveBeenCalledWith(expect.objectContaining({queryJSON: groupQueryJSON, offset: CONST.SEARCH.RESULTS_PAGE_SIZE}));
    });
});
