import ActivityIndicator from '@components/ActivityIndicator';
import LinkButton from '@components/Button/composed/LinkButton';
import ScrollView from '@components/ScrollView';
import {useSyncedHorizontalScroll} from '@components/Search/hooks/useSyncedHorizontalScroll';
import {useRowSelection} from '@components/Search/SearchSelectionProvider';
import SearchTableHeader from '@components/Search/SearchTableHeader';
import type {ListItem} from '@components/SelectionList/types';
import Text from '@components/Text';
import {useWideRHPActions} from '@components/WideRHPContextProvider';

import useCopyableTextRowPress from '@hooks/useCopyableTextRowPress';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useIsVendorColumnAvailable from '@hooks/useIsVendorColumnAvailable';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {useAllPersonalDetailsWithoutSnapshots} from '@hooks/usePersonalDetails';
import usePolicyForMovingExpenses from '@hooks/usePolicyForMovingExpenses';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import {getReportIDForTransaction} from '@libs/MoneyRequestReportUtils';
import openInternalRouteInNewTab, {isModifiedMousePress} from '@libs/Navigation/helpers/openInternalRouteInNewTab';
import type {ModifiedMouseEvent} from '@libs/Navigation/helpers/openInternalRouteInNewTab';
import Navigation from '@libs/Navigation/Navigation';
import {queryHasViolationFilter} from '@libs/SearchQueryUtils';
import {createAndOpenSearchTransactionThread, getColumnsToShow, getGroupColumnWidthFlags, getGroupTableScrollLayout} from '@libs/SearchUIUtils';
import {isDeletedTransaction, isTransactionPendingDelete} from '@libs/TransactionUtils';

import {CAROUSEL_SOURCE, setActiveTransactionIDs} from '@userActions/TransactionThreadNavigation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import {columnsSelector} from '@src/selectors/AdvancedSearchFiltersForm';
import {hasCompletedGuidedSetupFlowSelector, hasSeenTourSelector} from '@src/selectors/Onboarding';
import {personalDetailsListSelector} from '@src/selectors/PersonalDetails';
import {fullPolicySnapshotLastModifiedByPolicyIDSelector} from '@src/selectors/Policy';
import type * as OnyxTypes from '@src/types/onyx';

import React from 'react';
import {View} from 'react-native';

import type {TransactionGroupListExpandedProps, TransactionListItemType} from './types';

import ExpandedTransactionRow from './ExpandedTransactionRow';
import getGroupShowMoreState from './getGroupShowMoreState';

/** The line above the first row, colored by that row's checked state. It reads the state here so a click doesn't re-render the whole list. */
function TableHeaderBottomBorder({firstTransaction}: {firstTransaction: TransactionListItemType | undefined}) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {isSelected} = useRowSelection(firstTransaction?.keyForList, firstTransaction?.selectionGroupKey);

    return <View style={[StyleUtils.getSelectedBorderBottomStyle(isSelected), styles.ml3, styles.mr3]} />;
}

/**
 * Non-generic implementation so OXC's React Compiler can memoize the component.
 * OXC bails on type params inside components ("Unsupported declaration type for hoisting").
 */
function TransactionGroupListExpandedImpl({
    transactionsQueryJSON,
    showTooltip,
    canSelectMultiple,
    onSelectionButtonPress,
    onSelectRow,
    columns,
    groupBy,
    accountID,
    isOffline,
    violations,
    transactions,
    transactionsVisibleLimit,
    setTransactionsVisibleLimit,
    isEmpty,
    isExpenseReportType,
    transactionsSnapshot,
    shouldDisplayEmptyView,
    searchTransactions,
    isInSingleTransactionReport,
    onLongPress,
    nonPersonalAndWorkspaceCards,
    onUndelete,
    hideSearchTableHeader,
    syncScrollKey,
}: TransactionGroupListExpandedProps<ListItem>) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const {windowWidth} = useWindowDimensions();
    const currentUserDetails = useCurrentUserPersonalDetails();
    const [personalDetails] = useAllPersonalDetailsWithoutSnapshots(
        personalDetailsListSelector([currentUserDetails.accountID, ...transactions.flatMap((transaction) => [transaction.reportAction?.actorAccountID, transaction.report?.ownerAccountID])]),
    );
    const {translate} = useLocalize();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const [isMobileSelectionModeEnabled] = useOnyx(ONYXKEYS.RAM_ONLY_MOBILE_SELECTION_MODE);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [isSelfTourViewed] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: hasSeenTourSelector});
    const [hasCompletedGuidedSetupFlow] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: hasCompletedGuidedSetupFlowSelector});
    const [fullPolicySnapshotLastModifiedByPolicyID] = useOnyx(ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT, {selector: fullPolicySnapshotLastModifiedByPolicyIDSelector});
    const delegateAccountID = useDelegateAccountID();
    const [visibleColumns] = useOnyx(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM, {selector: columnsSelector});
    const isVendorColumnAvailable = useIsVendorColumnAvailable();
    const {policyForMovingExpensesID} = usePolicyForMovingExpenses();

    const transactionsSnapshotMetadata = transactionsSnapshot?.search;

    const visibleTransactions = isExpenseReportType ? transactions.slice(0, transactionsVisibleLimit) : transactions;

    const isLastTransaction = (index: number) => {
        return index === visibleTransactions.length - 1;
    };

    let currentColumns = columns ?? [];
    if (!isExpenseReportType) {
        if (!transactionsSnapshot?.data) {
            currentColumns = [];
        } else {
            currentColumns = getColumnsToShow({
                currentAccountID: accountID,
                data: transactionsSnapshot?.data,
                visibleColumns,
                type: transactionsSnapshotMetadata?.type,
                fallbackPolicyID: policyForMovingExpensesID,
                shouldShowViolationsColumn: queryHasViolationFilter(transactionsQueryJSON),
                isVendorColumnAvailable,
            });
        }
    }

    const getTransactionPolicyID = (transaction: TransactionListItemType) =>
        [transaction.report?.policyID, transaction.policy?.id].find(Boolean) ?? (transaction.reportID === CONST.REPORT.UNREPORTED_REPORT_ID ? policyForMovingExpensesID : undefined);

    const {shouldDisplayShowMoreButton, shouldDisplayLoadingIndicator} = getGroupShowMoreState({
        ...(isExpenseReportType ? {isExpenseReportType, transactionsVisibleLimit} : {isExpenseReportType}),
        transactionsCount: transactions.length,
        hasMoreResults: transactionsSnapshotMetadata?.hasMoreResults,
        isLoading: transactionsSnapshotMetadata?.isLoading,
        offset: transactionsSnapshotMetadata?.offset,
        isOffline: !!isOffline,
    });
    const {markMouseDownOnCopyableText, markTouchStartOnCopyableText, shouldSuppressCopyableTextRowLongPress, shouldSuppressCopyableTextRowPress} = useCopyableTextRowPress();
    const {isLargeScreenWidth} = useResponsiveLayout();

    const columnWidthFlags = getGroupColumnWidthFlags(transactions);
    const {
        isAmountColumnWide,
        isTaxAmountColumnWide,
        shouldShowYear: shouldShowYearForSomeTransaction,
        shouldShowYearSubmitted,
        shouldShowYearApproved,
        shouldShowYearPaid,
        shouldShowYearPosted,
        shouldShowYearExported,
        isActionColumnWide,
    } = columnWidthFlags;
    const amountColumnSize = isAmountColumnWide ? CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE : CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL;
    const taxAmountColumnSize = isTaxAmountColumnWide ? CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE : CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL;
    const dateColumnSize = shouldShowYearForSomeTransaction ? CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE : CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL;
    const submittedColumnSize = shouldShowYearSubmitted ? CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE : CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL;
    const approvedColumnSize = shouldShowYearApproved ? CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE : CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL;
    const paidColumnSize = shouldShowYearPaid ? CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE : CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL;
    const postedColumnSize = shouldShowYearPosted ? CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE : CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL;
    const exportedColumnSize = shouldShowYearExported ? CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE : CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL;

    // Shared with GroupHeader so the two always agree on the table's width.
    const {minTableWidth, shouldScrollHorizontally} = getGroupTableScrollLayout(currentColumns, CONST.SEARCH.DATA_TYPES.EXPENSE, columnWidthFlags, windowWidth, isLargeScreenWidth);

    // syncScrollKey is only set when the header is split out (wide web); otherwise this is a no-op.
    const {scrollViewRef: horizontalScrollViewRef, syncProps: horizontalSyncProps} = useSyncedHorizontalScroll(syncScrollKey, shouldScrollHorizontally);

    const {markReportRHPWidth} = useWideRHPActions();
    const selectRow = onSelectRow as (item: ListItem, shouldSetOptimisticPreviewData?: boolean, event?: ModifiedMouseEvent, rowPersonalDetails?: OnyxTypes.PersonalDetailsList) => void;
    const openReportInRHP = (transactionItem: TransactionListItemType, event?: ModifiedMouseEvent) => {
        const backTo = Navigation.getActiveRoute();
        const reportID = getReportIDForTransaction(transactionItem, transactionItem?.reportAction?.childReportID);

        const navigateToTransactionThread = () => {
            if (!transactionItem?.reportAction?.childReportID) {
                if (isModifiedMousePress(event)) {
                    const targetReportID = createAndOpenSearchTransactionThread({
                        conciergeChat,
                        getCurrencyDecimals,
                        item: transactionItem,
                        introSelected,
                        backTo,
                        currentUserLogin: currentUserDetails.email ?? '',
                        currentUserAccountID: currentUserDetails.accountID,
                        personalDetails,
                        isSelfTourViewed,
                        hasCompletedGuidedSetupFlow,
                        delegateAccountID,
                        IOUTransactionID: transactionItem?.reportAction?.childReportID,
                        shouldNavigate: false,
                        fullPolicySnapshotLastModifiedByPolicyID,
                        snapshotHash: transactionsQueryJSON?.hash,
                    });
                    if (targetReportID) {
                        openInternalRouteInNewTab(ROUTES.SEARCH_REPORT.getRoute({reportID: targetReportID, backTo, anchorTransactionID: transactionItem.transactionID}), event);
                    }
                    return;
                }
                createAndOpenSearchTransactionThread({
                    conciergeChat,
                    getCurrencyDecimals,
                    item: transactionItem,
                    introSelected,
                    backTo,
                    currentUserLogin: currentUserDetails.email ?? '',
                    currentUserAccountID: currentUserDetails.accountID,
                    personalDetails,
                    isSelfTourViewed,
                    hasCompletedGuidedSetupFlow,
                    delegateAccountID,
                    IOUTransactionID: transactionItem?.reportAction?.childReportID,
                    fullPolicySnapshotLastModifiedByPolicyID,
                    snapshotHash: transactionsQueryJSON?.hash,
                });
                return;
            }
            const route = ROUTES.SEARCH_REPORT.getRoute({reportID, backTo, anchorTransactionID: transactionItem.transactionID});
            // After the new-tab guard, since a new tab never mounts the screen this width is for.
            if (openInternalRouteInNewTab(route, event)) {
                return;
            }
            markReportRHPWidth(reportID, 'wide');
            Navigation.navigate(route);
        };

        // The arrow navigation in RHP is only allowed for group-by:reports
        if (!isExpenseReportType) {
            selectRow(transactionItem as ListItem, true, event, personalDetails);
            return;
        }

        const siblingTransactionIDs = transactions
            .filter((transaction) => transaction.reportAction?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
            .map((transaction) => transaction.transactionID);

        // When opening the transaction thread in RHP we need to find every other ID for the rest of transactions
        // to display prev/next arrows in RHP for navigation
        const carouselOptions = {source: CAROUSEL_SOURCE.search(transactionsQueryJSON?.hash), snapshotHash: transactionsQueryJSON?.hash};
        if (isModifiedMousePress(event)) {
            setActiveTransactionIDs(siblingTransactionIDs, carouselOptions);
            navigateToTransactionThread();
            return;
        }

        setActiveTransactionIDs(siblingTransactionIDs, carouselOptions).then(navigateToTransactionThread);
    };

    const onShowMoreButtonPress = () => {
        if (isExpenseReportType) {
            setTransactionsVisibleLimit((currentPageSize) => currentPageSize + CONST.TRANSACTION.RESULTS_PAGE_SIZE);
        } else if (!isOffline && transactionsQueryJSON) {
            searchTransactions(CONST.SEARCH.RESULTS_PAGE_SIZE);
        }
    };

    if (shouldDisplayEmptyView) {
        return (
            <View style={[styles.alignItemsCenter, styles.justifyContentCenter, styles.mnh13]}>
                <Text
                    style={[styles.textLabelSupporting]}
                    numberOfLines={1}
                >
                    {translate('search.moneyRequestReport.emptyStateTitle')}
                </Text>
            </View>
        );
    }

    const handleOnPress = (transaction: TransactionListItemType, event?: ModifiedMouseEvent) => {
        if (shouldSuppressCopyableTextRowPress()) {
            return;
        }

        // A deleted transaction has no report to open, so a row press toggles its selection instead of dead-ending in navigation.
        if (isMobileSelectionModeEnabled || isDeletedTransaction(transaction) || isTransactionPendingDelete(transaction)) {
            onSelectionButtonPress?.(transaction as ListItem);
            return;
        }
        openReportInRHP(transaction, event);
    };

    const handleButtonPress = (transaction: TransactionListItemType, event?: ModifiedMouseEvent) => {
        if (transaction.action === CONST.SEARCH.ACTION_TYPES.UNDELETE) {
            onUndelete?.(transaction);
            return;
        }
        openReportInRHP(transaction, event);
    };

    const content = (
        <View style={[styles.flexColumn, styles.flex1]}>
            {isLargeScreenWidth && !hideSearchTableHeader && !(isEmpty && shouldDisplayLoadingIndicator) && (
                <>
                    <View
                        style={[
                            styles.searchListHeaderContainerStyle,
                            styles.groupSearchListTableContainerStyle,
                            styles.bgTransparent,
                            styles.groupSearchListTableHeaderInset,
                            styles.borderNone,
                        ]}
                    >
                        <SearchTableHeader
                            canSelectMultiple
                            type={CONST.SEARCH.DATA_TYPES.EXPENSE}
                            onSortPress={() => {}}
                            sortOrder={undefined}
                            sortBy={undefined}
                            shouldShowYear={dateColumnSize === CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE}
                            shouldShowYearSubmitted={shouldShowYearSubmitted}
                            shouldShowYearApproved={shouldShowYearApproved}
                            shouldShowYearPaid={shouldShowYearPaid}
                            shouldShowYearPosted={shouldShowYearPosted}
                            shouldShowYearExported={shouldShowYearExported}
                            isAmountColumnWide={amountColumnSize === CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE}
                            isTaxAmountColumnWide={taxAmountColumnSize === CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE}
                            shouldShowSorting={false}
                            columns={currentColumns}
                            groupBy={groupBy}
                            isExpenseReportView
                            isActionColumnWide={isActionColumnWide}
                        />
                    </View>
                    <TableHeaderBottomBorder firstTransaction={visibleTransactions.at(0)} />
                </>
            )}
            {visibleTransactions.map((transaction, index) => (
                <ExpandedTransactionRow
                    key={transaction.transactionID}
                    transaction={transaction}
                    policyID={getTransactionPolicyID(transaction)}
                    violations={violations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`]}
                    reportActions={Object.values(transactionsSnapshot?.data?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transaction?.reportID}`] ?? {})}
                    canSelectMultiple={canSelectMultiple}
                    isLargeScreenWidth={isLargeScreenWidth}
                    onPress={handleOnPress}
                    onButtonPress={handleButtonPress}
                    onArrowRightPress={openReportInRHP}
                    onLongPress={onLongPress}
                    onSelectionButtonPress={onSelectionButtonPress}
                    markMouseDownOnCopyableText={markMouseDownOnCopyableText}
                    markTouchStartOnCopyableText={markTouchStartOnCopyableText}
                    shouldSuppressCopyableTextRowLongPress={shouldSuppressCopyableTextRowLongPress}
                    dateColumnSize={dateColumnSize}
                    submittedColumnSize={submittedColumnSize}
                    approvedColumnSize={approvedColumnSize}
                    paidColumnSize={paidColumnSize}
                    postedColumnSize={postedColumnSize}
                    exportedColumnSize={exportedColumnSize}
                    amountColumnSize={amountColumnSize}
                    taxAmountColumnSize={taxAmountColumnSize}
                    shouldShowTooltip={showTooltip}
                    columns={currentColumns}
                    isInSingleTransactionReport={isInSingleTransactionReport}
                    shouldShowBottomBorder={!isLastTransaction(index)}
                    nonPersonalAndWorkspaceCards={nonPersonalAndWorkspaceCards}
                    isActionColumnWide={isActionColumnWide}
                />
            ))}
            {shouldDisplayShowMoreButton && (
                <View style={[styles.w100, styles.flexRow, isLargeScreenWidth && styles.pl10]}>
                    <LinkButton
                        sentryLabel={CONST.SENTRY_LABEL.SEARCH.GROUP_SHOW_MORE_BUTTON}
                        onPress={onShowMoreButtonPress}
                        isNested
                        size={CONST.BUTTON_SIZE.MEDIUM}
                        innerStyles={[styles.ph2]}
                    >
                        <LinkButton.Text style={[styles.fontSizeNormal]}>{translate('common.showMore')}</LinkButton.Text>
                    </LinkButton>
                </View>
            )}
            {shouldDisplayLoadingIndicator && (
                <View style={[isLargeScreenWidth && styles.pl10, styles.pt3, isEmpty && styles.pb3]}>
                    <ActivityIndicator
                        color={theme.spinner}
                        size={25}
                        style={[styles.pl3, !isEmpty && styles.alignItemsStart]}
                    />
                </View>
            )}
        </View>
    );

    return shouldScrollHorizontally ? (
        <ScrollView
            ref={horizontalScrollViewRef}
            horizontal
            showsHorizontalScrollIndicator
            style={styles.flex1}
            contentContainerStyle={{width: minTableWidth}}
            {...horizontalSyncProps}
        >
            {content}
        </ScrollView>
    ) : (
        content
    );
}

function TransactionGroupListExpanded<TItem extends ListItem>(props: TransactionGroupListExpandedProps<TItem>) {
    return <TransactionGroupListExpandedImpl {...(props as TransactionGroupListExpandedProps<ListItem>)} />;
}

export default TransactionGroupListExpanded;
