import LinkButton from '@components/Button/composed/LinkButton';
import type {ViewableItemsChangedHandler} from '@components/FlashList/types';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import SortableColumnMenu from '@components/Search/SortableColumnMenu';

import useCopySelectionEvent from '@hooks/useCopySelectionEvent';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMobileSelectionMenuModal from '@hooks/useMobileSelectionMenuModal';
import useNavigateToTransactionThread from '@hooks/useNavigateToTransactionThread';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useResponsiveLayoutOnWideRHP from '@hooks/useResponsiveLayoutOnWideRHP';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useVerticalScrollbarWidth from '@hooks/useVerticalScrollbarWidth';

import {turnOnMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import {CAROUSEL_SOURCE} from '@libs/actions/TransactionThreadNavigation';
import {canMeasureText} from '@libs/measureTextWidth';
import {getReportRowPolicy, getReportRowReport} from '@libs/MoneyRequestReportUtils';
import {getMoneyRequestSpendBreakdown, getReportOfflinePendingActionAndErrors, isExpenseOrBillReport, isIOUReport} from '@libs/ReportUtils';
import {getTransactionPendingAction} from '@libs/TransactionUtils';

import type ActionListRefType from '@pages/inbox/ActionListTypes';

import {resolveLayoutSpacing} from '@styles/layoutSpacing';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {StableReport} from '@src/selectors/Report';
import type * as OnyxTypes from '@src/types/onyx';

import type {LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, StyleProp, ViewStyle} from 'react-native';

import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import type {ReportTableColumnSizingProps} from './ReportTableColumnSizing';
import type {TransactionListItemData} from './useMoneyRequestReportGroupedTransactions';

import MoneyRequestReportGroupByButton from './MoneyRequestReportGroupByButton';
import MoneyRequestReportGroupHeader from './MoneyRequestReportGroupHeader';
import MoneyRequestReportListFooter from './MoneyRequestReportListFooter';
import MoneyRequestReportTableHeaderRow from './MoneyRequestReportTableHeaderRow';
import MoneyRequestReportTotalSpend from './MoneyRequestReportTotalSpend';
import MoneyRequestReportTransactionItem from './MoneyRequestReportTransactionItem';
import MoneyRequestReportUnifiedList from './MoneyRequestReportUnifiedList';
import SearchMoneyRequestReportEmptyState from './SearchMoneyRequestReportEmptyState';
import useMoneyRequestReportActiveTransactionIDs from './useMoneyRequestReportActiveTransactionIDs';
import useMoneyRequestReportColumns from './useMoneyRequestReportColumns';
import useMoneyRequestReportGroupedTransactions from './useMoneyRequestReportGroupedTransactions';
import useMoneyRequestReportLayout from './useMoneyRequestReportLayout';
import useMoneyRequestReportPendingExpense from './useMoneyRequestReportPendingExpense';
import useMoneyRequestReportSortedTransactions from './useMoneyRequestReportSortedTransactions';
import useMoneyRequestReportTransactionSelection from './useMoneyRequestReportTransactionSelection';
import useReportColumnEditing from './useReportColumnEditing';

/**
 * Bundle of data + JSX nodes the parent needs to render the unified list around the transaction-list state.
 * Wide on purpose: this is the single integration point between TransactionList's internal state and the parent
 * FlatList that renders both transactions and report actions in one virtualized scroll. Splitting would just smear the
 * same locals across multiple call sites without earning an abstraction.
 */
type MoneyRequestReportTransactionListController = {
    /** Chrome rendered above the transaction items: group-by dropdown + columns button (or empty state). Always page-pinned. */
    beforeListContent: React.ReactElement;

    /** The sortable column-header row. Rendered inside the table's horizontal scroller so it tracks the columns; null on narrow layouts and empty reports. */
    tableColumnHeader: React.ReactElement | null;

    /** Flat array of items to render between beforeListContent and afterListContent. */
    transactionListItems: TransactionListItemData[];

    /** Render a single transaction-list item. */
    renderTransactionListItem: (item: TransactionListItemData, position: {isFirst: boolean; isLast: boolean}) => React.ReactElement | null;

    /** Chrome rendered below the transaction items (pending placeholder, Add Expense, breakdown, total). Null when there are no transactions. */
    afterListContent: React.ReactElement | null;

    /** True when the rendered table is wider than the list; the parent renders it via `ExternalScrollFlashListTable` with its own horizontal scroller. */
    shouldScrollHorizontally: boolean;

    /** Narrowest width the table rows lay out at — passed to the horizontal scroll wrapper as `contentWidth`. */
    tableMinWidth: number;

    /** How the horizontally scrolling table sizes and resizes its columns. */
    columnSizing: Omit<ReportTableColumnSizingProps, 'minTableWidth' | 'children'>;

    /** True when this report has no transactions; the parent should still render report actions but skip the transactions section. */
    isEmptyTransactions: boolean;
};

type MoneyRequestReportTransactionListProps = {
    /** The money request report containing the transactions (stable projection — read-state churn like lastReadTime won't re-render this subtree) */
    report: StableReport;

    /** The workspace to which the report belongs */
    policy?: OnyxTypes.Policy;

    /** List of transactions belonging to one report */
    transactions: OnyxTypes.Transaction[];

    /** Whether there is a pending delete transaction */
    hasPendingDeletionTransaction?: boolean;

    /** List of transactions that arrived when the report was open */
    newTransactions: OnyxTypes.Transaction[];

    /** Array of report actions for the report that these transactions belong to */
    reportActions: OnyxTypes.ReportAction[];

    /** Whether the report that these transactions belong to has any chat comments */
    hasComments: boolean;

    /** Whether the report actions are being loaded, used to show 'Comments' during loading state */
    isLoadingInitialReportActions?: boolean;

    onLayout?: (event: LayoutChangeEvent) => void;

    /** Reversed list of report actions to render below the transactions section in the unified list. */
    visibleReportActions: OnyxTypes.ReportAction[];

    /** Renders a single report action row in the unified list. */
    renderReportAction: (reportAction: OnyxTypes.ReportAction, indexWithinReportActions: number) => React.ReactElement;

    /** Values outside the list data that should trigger report action rows to update. */
    reportActionsExtraData: unknown;

    /** Report action ID the unified list should initially scroll to, when deep-linked. */
    linkedReportActionID: string | undefined;

    /** First revealed action to mount for a manual expansion's focus handoff. */
    focusRequestedReportActionID?: string;

    /** Ref forwarded to the underlying FlashList. */
    listRef: ActionListRefType;

    /** Reports the unified list's last item index so the parent can jump to the bottom via scrollToIndex. */
    onLastItemIndexChange?: (index: number) => void;

    /** Accessibility label for the unified list. */
    accessibilityLabel: string;

    /** FlashList onLayout callback (distinct from the empty-state `onLayout` above). */
    onListLayout: (event: LayoutChangeEvent) => void;

    /** Called after FlashList finishes measuring and committing its rows. */
    onCommitLayoutEffect?: () => void;

    /** FlashList onScroll callback. */
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;

    /** FlashList onScrollBeginDrag callback. */
    onScrollBeginDrag: () => void;

    /** FlashList onContentSizeChange callback. */
    onContentSizeChange: (width: number, height: number) => void;

    /** FlashList onViewableItemsChanged callback. */
    onViewableItemsChanged: ViewableItemsChangedHandler;

    /** FlashList onEndReached callback. */
    onEndReached: () => void;

    /** FlashList onStartReached callback. */
    onStartReached: () => void;

    /** FlashList contentContainerStyle. */
    contentContainerStyle: StyleProp<ViewStyle>;

    /** Whether the initial report actions are still loading. */
    isLoadingInitialActions: boolean;

    /** Rendered at the very bottom of the list, below all report actions (e.g. the Concierge thinking tail indicator). */
    listFooterComponent?: React.ReactElement;
};

/**
 * Renders the money-request report's transactions section and composes the unified list around it.
 */
function MoneyRequestReportTransactionList({
    report,
    transactions,
    newTransactions,
    reportActions,
    hasPendingDeletionTransaction = false,
    policy,
    hasComments,
    onLayout,
    isLoadingInitialReportActions = false,
    visibleReportActions,
    renderReportAction,
    reportActionsExtraData,
    linkedReportActionID,
    focusRequestedReportActionID,
    listRef,
    onLastItemIndexChange,
    accessibilityLabel,
    onListLayout,
    onCommitLayoutEffect,
    onScroll,
    onScrollBeginDrag,
    onContentSizeChange,
    onViewableItemsChanged,
    onEndReached,
    onStartReached,
    contentContainerStyle,
    isLoadingInitialActions,
    listFooterComponent,
}: MoneyRequestReportTransactionListProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    // The icon map is a new object on every render, so only the icon is kept. Depending on the map would rebuild the list
    // header, and with it every row of the list, on each render.
    const {Columns: columnsIcon} = useMemoizedLazyExpensifyIcons(['Columns']);
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth, isMediumScreenWidth} = useResponsiveLayout();
    const {shouldUseNarrowLayout} = useResponsiveLayoutOnWideRHP();
    const {isOffline} = useNetwork();
    const navigateToTransactionThread = useNavigateToTransactionThread();
    const {showMobileSelectionMenuModal} = useMobileSelectionMenuModal();

    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${report?.policyID}`);
    const [policyTagLists] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${report?.policyID}`);
    const [rowReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${report?.reportID}`, {selector: getReportRowReport});
    const [rowPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`, {selector: getReportRowPolicy});

    const reportID = report?.reportID;
    const showPendingExpensePlaceholder = useMoneyRequestReportPendingExpense(reportID, transactions);

    const {sortBy, sortOrder, onSortPress, sortedTransactions, resolvedTransactions, highlightedTransactionIDs, transactionThreadReportIDByTransactionID, ownerLogin} =
        useMoneyRequestReportSortedTransactions({
            report,
            policy,
            transactions,
            reportActions,
            newTransactions,
            policyCategories,
            policyTagLists,
        });

    const shouldShowGroupedTransactions = isExpenseOrBillReport(report) && !isIOUReport(report);
    const {currentSelection, currentGroupBy, shouldGroupTransactions, selectLayout} = useMoneyRequestReportLayout(shouldShowGroupedTransactions);

    const {groupedTransactions, listItems, visualOrderTransactions, visualOrderTransactionIDs, lastTransactionID} = useMoneyRequestReportGroupedTransactions({
        reportCurrency: report.currency ?? '',
        sortedTransactions,
        resolvedTransactions,
        currentGroupBy,
        shouldGroupTransactions,
        isOffline,
    });
    const rememberCarouselBeforeRowPress = useMoneyRequestReportActiveTransactionIDs(visualOrderTransactionIDs, report?.reportID);

    const {isMobileSelectionModeEnabled, toggleTransaction, isTransactionSelected, groupSelectionState, toggleGroupSelection, selectableTransactionIDs, toggleAll} =
        useMoneyRequestReportTransactionSelection({
            reportID,
            groupedTransactions,
            visualOrderTransactions,
        });

    const [listWidth, setListWidth] = useState<number>();
    const updateListLayout = (event: LayoutChangeEvent) => {
        setListWidth(event.nativeEvent.layout.width);
        onListLayout(event);
    };
    // A classic vertical scrollbar takes width from the table (0 for overlay bars).
    const {scrollbarWidth, measureScrollbarRef} = useVerticalScrollbarWidth();

    const {
        columnsToShow,
        dateColumnSize,
        postedColumnSize,
        amountColumnSize,
        taxAmountColumnSize,
        columnSizeOptions,
        minTableWidth,
        shouldScrollHorizontally,
        shouldShowTableAtMediumWidth,
        isExpenseReportViewFromIOUReport,
    } = useMoneyRequestReportColumns({report, policy, transactions, reportActions, availableWidth: listWidth === undefined ? undefined : listWidth - scrollbarWidth});

    // The toggle is rebuilt whenever the ordered transactions change, so rows read the latest one through a ref instead of re-rendering every time
    const toggleTransactionRef = useRef(toggleTransaction);

    const {pageGutter} = resolveLayoutSpacing(shouldUseNarrowLayout);
    const {reportPendingAction} = getReportOfflinePendingActionAndErrors(report);
    const {totalDisplaySpend} = getMoneyRequestSpendBreakdown(report);
    const hasPendingAction = hasPendingDeletionTransaction || transactions.some(getTransactionPendingAction);
    // `.length === 0` instead of lodash isEmpty: the compiler must treat an external call as possibly
    // mutating its argument, which extends the array's mutable range and blocks memoization downstream.
    const isEmptyTransactions = transactions.length === 0;

    /**
     * Navigate to the transaction thread for a transaction, creating one optimistically if it doesn't yet exist.
     */
    const navigateToTransaction = (activeTransactionID: string) => {
        // This must run before navigateToTransactionThread replaces the carousel, and it must get the same array as
        // siblingTransactionIDs. When the user comes back to the report, the hook compares the active carousel's IDs
        // with this array by reference, and it hands back the carousel it replaced only if they match.
        rememberCarouselBeforeRowPress(visualOrderTransactionIDs);
        navigateToTransactionThread({
            transactionID: activeTransactionID,
            reportActions,
            report,
            transaction: sortedTransactions.find((t) => t.transactionID === activeTransactionID),
            siblingTransactionIDs: visualOrderTransactionIDs,
            // Not `carouselSource`: this list unmounts behind the expense it just opened, and its teardown must
            // not clear the carousel it seeded for that expense.
            carouselSource: CAROUSEL_SOURCE.reportRow(report?.reportID),
        });
    };

    // Rows only call this on press, so they read the latest version through a ref instead of re-rendering whenever the data it closes over changes
    const navigateToTransactionRef = useRef(navigateToTransaction);

    const toggleRowTransaction = (transactionID: string, shiftKey?: boolean) => toggleTransactionRef.current(transactionID, shiftKey);

    const handleLongPress = (transactionID: string) => {
        if (!isSmallScreenWidth) {
            return;
        }
        if (isMobileSelectionModeEnabled) {
            toggleRowTransaction(transactionID);
            return;
        }
        showMobileSelectionMenuModal({sentryLabel: CONST.SENTRY_LABEL.REPORT.SELECTION_MODE_MENU_ITEM}).then(({action}) => {
            if (action !== ModalActions.CONFIRM) {
                return;
            }
            turnOnMobileSelectionMode();
            toggleRowTransaction(transactionID);
        });
    };

    const handleOnPress = (transactionID: string) => {
        if (isMobileSelectionModeEnabled) {
            toggleRowTransaction(transactionID);
            return;
        }

        navigateToTransactionRef.current(transactionID);
    };

    const handleArrowRightPress = (transactionID: string) => {
        navigateToTransactionRef.current(transactionID);
    };

    const columnEditing = useReportColumnEditing(report.reportID, columnsToShow);

    // A medium window lays the rows out as cards unless the table already scrolls, so only a wide one resizes.
    const isColumnResizingEnabled = !isEmptyTransactions && !shouldUseNarrowLayout && !isMediumScreenWidth && canMeasureText();

    useCopySelectionEvent();

    useEffect(() => {
        navigateToTransactionRef.current = navigateToTransaction;
    });

    useEffect(() => {
        toggleTransactionRef.current = toggleTransaction;
    });

    const renderTransactionListItem = (item: TransactionListItemData, position: {isFirst: boolean; isLast: boolean}) => {
        const narrowSectionWrapperStyle = shouldUseNarrowLayout
            ? [styles.highlightBG, position.isFirst && styles.tableTopRadius, position.isLast && styles.tableBottomRadius, (position.isFirst || position.isLast) && styles.overflowHidden]
            : undefined;

        if (item.type === 'section-header') {
            const selectionState = groupSelectionState.get(item.groupKey) ?? {
                isSelected: false,
                isIndeterminate: false,
                isDisabled: false,
                pendingAction: undefined,
            };
            return (
                <View style={pageGutter}>
                    <View style={narrowSectionWrapperStyle}>
                        <MoneyRequestReportGroupHeader
                            group={item.group}
                            groupKey={item.groupKey}
                            currency={report?.currency ?? ''}
                            isGroupedByTag={currentGroupBy === CONST.REPORT_LAYOUT.GROUP_BY.TAG}
                            isSelectionModeEnabled={isMobileSelectionModeEnabled}
                            isSelected={selectionState.isSelected}
                            isIndeterminate={selectionState.isIndeterminate}
                            isDisabled={selectionState.isDisabled}
                            onToggleSelection={toggleGroupSelection}
                            pendingAction={selectionState.pendingAction}
                            shouldUseNarrowLayout={shouldUseNarrowLayout}
                        />
                    </View>
                </View>
            );
        }
        const transaction = item.transaction;
        return (
            <View style={pageGutter}>
                <View style={narrowSectionWrapperStyle}>
                    <MoneyRequestReportTransactionItem
                        transactionID={transaction.transactionID}
                        reportOwnerLogin={ownerLogin}
                        shouldBeHighlighted={highlightedTransactionIDs.has(transaction.transactionID)}
                        columns={columnsToShow}
                        policyID={report.policyID}
                        report={rowReport}
                        policy={rowPolicy}
                        policyTagLists={policyTagLists}
                        isSelectionModeEnabled={isMobileSelectionModeEnabled}
                        toggleTransaction={toggleRowTransaction}
                        isSelected={isTransactionSelected(transaction.transactionID)}
                        handleOnPress={handleOnPress}
                        handleLongPress={handleLongPress}
                        dateColumnSize={dateColumnSize}
                        postedColumnSize={postedColumnSize}
                        amountColumnSize={amountColumnSize}
                        taxAmountColumnSize={taxAmountColumnSize}
                        onArrowRightPress={handleArrowRightPress}
                        isLastItem={!showPendingExpensePlaceholder && transaction.transactionID === lastTransactionID}
                        shouldShowTableAtMediumWidth={shouldShowTableAtMediumWidth}
                        transactionThreadReportID={transactionThreadReportIDByTransactionID.get(transaction.transactionID)}
                    />
                </View>
            </View>
        );
    };

    const beforeListContent = isEmptyTransactions ? (
        <>
            <SearchMoneyRequestReportEmptyState
                onLayout={onLayout}
                report={report}
                policy={policy}
            />
            <MoneyRequestReportTotalSpend
                isEmptyTransactions={isEmptyTransactions}
                totalDisplaySpend={totalDisplaySpend}
                report={report}
                hasPendingAction={hasPendingAction}
                hasComments={hasComments}
                isLoadingReportActions={isLoadingInitialReportActions}
            />
        </>
    ) : (
        <View onLayout={onLayout}>
            <View style={[styles.flexRow, styles.gap2, styles.alignItemsCenter, pageGutter, shouldUseNarrowLayout ? styles.pb3 : styles.pb2]}>
                {shouldShowGroupedTransactions && (
                    <MoneyRequestReportGroupByButton
                        currentSelection={currentSelection}
                        onSelect={selectLayout}
                    />
                )}
                {!shouldUseNarrowLayout && !isExpenseReportViewFromIOUReport && (
                    <LinkButton
                        sentryLabel={CONST.SENTRY_LABEL.REPORT.COLUMNS_BUTTON}
                        size={CONST.BUTTON_SIZE.SMALL}
                        onPress={columnEditing.editColumns}
                    >
                        <LinkButton.Icon
                            src={columnsIcon}
                            fill={theme.link}
                            hoverFill={theme.linkHover}
                        />
                        <LinkButton.Text style={[styles.textMicroBold]}>{translate('search.columns')}</LinkButton.Text>
                    </LinkButton>
                )}
            </View>
        </View>
    );

    // The column-header row is kept separate from beforeListContent so the horizontal-table layout can render it
    // inside the table's horizontal scroller (it must track the columns) while the group-by/columns controls above
    // stay pinned to the page. In the inline layout the two are rendered back-to-back, preserving the original order.
    const tableColumnHeader =
        isEmptyTransactions || shouldUseNarrowLayout ? null : (
            <MoneyRequestReportTableHeaderRow
                selectableTransactionIDs={selectableTransactionIDs}
                onToggleAll={toggleAll}
                pendingAction={reportPendingAction}
                columns={columnsToShow}
                sortBy={sortBy}
                sortOrder={sortOrder}
                onSortPress={onSortPress}
                dateColumnSize={dateColumnSize}
                postedColumnSize={postedColumnSize}
                amountColumnSize={amountColumnSize}
                taxAmountColumnSize={taxAmountColumnSize}
                shouldShowTableAtMediumWidth={shouldShowTableAtMediumWidth}
            >
                {isBetaEnabled(CONST.BETAS.PINNABLE_TABLE_COLUMNS) && (
                    <SortableColumnMenu
                        columnEditing={isExpenseReportViewFromIOUReport ? undefined : columnEditing}
                        sentryLabel={CONST.SENTRY_LABEL.REPORT.COLUMN_MENU}
                        itemSentryLabels={CONST.SENTRY_LABEL.REPORT.COLUMN_MENU_ITEM}
                    />
                )}
            </MoneyRequestReportTableHeaderRow>
        );

    const afterListContent = isEmptyTransactions ? null : (
        <MoneyRequestReportListFooter
            report={report}
            policy={policy}
            transactions={transactions}
            hasPendingAction={hasPendingAction}
            showPendingExpensePlaceholder={showPendingExpensePlaceholder}
        />
    );

    const controller: MoneyRequestReportTransactionListController = {
        beforeListContent,
        tableColumnHeader,
        transactionListItems: isEmptyTransactions ? [] : listItems,
        renderTransactionListItem,
        afterListContent,
        // Resized columns can outgrow the page at any width, so the table always gets its own scroller while they can.
        shouldScrollHorizontally: shouldScrollHorizontally || isColumnResizingEnabled,
        tableMinWidth: minTableWidth,
        columnSizing: {
            isResizable: isColumnResizingEnabled,
            columns: columnsToShow,
            transactions: isColumnResizingEnabled ? sortedTransactions.map((transaction) => ({...transaction, report, policy})) : [],
            measurementContext: {
                policyCategories: {[`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${report?.policyID}`]: policyCategories},
                policyTags: {[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${report?.policyID}`]: policyTagLists},
            },
            columnSizeOptions,
        },
        isEmptyTransactions,
    };

    return (
        <MoneyRequestReportUnifiedList
            controller={controller}
            report={report}
            policy={policy}
            visibleReportActions={visibleReportActions}
            renderReportAction={renderReportAction}
            reportActionsExtraData={reportActionsExtraData}
            linkedReportActionID={linkedReportActionID}
            focusRequestedReportActionID={focusRequestedReportActionID}
            newTransactionID={newTransactions.at(0)?.transactionID}
            listRef={listRef}
            measureScrollbarRef={measureScrollbarRef}
            onLastItemIndexChange={onLastItemIndexChange}
            accessibilityLabel={accessibilityLabel}
            onLayout={updateListLayout}
            onCommitLayoutEffect={onCommitLayoutEffect}
            onScroll={onScroll}
            onScrollBeginDrag={onScrollBeginDrag}
            onContentSizeChange={onContentSizeChange}
            onViewableItemsChanged={onViewableItemsChanged}
            onEndReached={onEndReached}
            onStartReached={onStartReached}
            contentContainerStyle={contentContainerStyle}
            isOffline={isOffline}
            isLoadingInitialActions={isLoadingInitialActions}
            listFooterComponent={listFooterComponent}
        />
    );
}

export default MoneyRequestReportTransactionList;
export type {TransactionWithOptionalHighlight} from './useMoneyRequestReportSortedTransactions';
export type {TransactionListItemData} from './useMoneyRequestReportGroupedTransactions';
export type {MoneyRequestReportTransactionListController};
