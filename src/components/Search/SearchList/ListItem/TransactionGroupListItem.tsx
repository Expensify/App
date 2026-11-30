import AnimatedCollapsible from '@components/AnimatedCollapsible';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import {PressableWithFeedback} from '@components/Pressable';
import useIsSearchRowFocused from '@components/Search/hooks/useIsSearchRowFocused';
import {useSearchResultsContext} from '@components/Search/SearchContext';
import {useRowSelection} from '@components/Search/SearchSelectionProvider';
import {resolveGroupCount} from '@components/Search/selectionBuilders';
import type {SearchGroupBy} from '@components/Search/types';
import type {ListItem} from '@components/SelectionList/types';

import useCopyableTextRowPress, {isPressStartOnCopyableText} from '@hooks/useCopyableTextRowPress';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useShowSearchSnapshots from '@hooks/useShowSearchSnapshots';
import useStyleUtils from '@hooks/useStyleUtils';
import useSyncFocus from '@hooks/useSyncFocus';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {search} from '@libs/actions/Search';
import type {TransactionPreviewData} from '@libs/actions/Search';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import type {ModifiedMouseEvent} from '@libs/Navigation/helpers/openInternalRouteInNewTab';
import {getLoginByAccountID} from '@libs/PersonalDetailsUtils';
import {isCashBackWithdrawalGroup, isTransactionApproverGroupListItemType, isTransactionDayGroupListItemType, isTransactionViolationGroupListItemType} from '@libs/SearchUIUtils';
import {COPYABLE_ROW_DATA_SET} from '@libs/SelectionScraper';
import {getVisibleTransactionViolations, isTransactionPendingDelete} from '@libs/TransactionUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction, ReportActions, Transaction, TransactionViolation, TransactionViolations} from '@src/types/onyx';

import type {ComponentRef} from 'react';
import type {OnyxEntry} from 'react-native-onyx';

import {useIsFocused} from '@react-navigation/native';
import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';
// Use the original useOnyx hook to get the real-time data from Onyx and not from the snapshot
// eslint-disable-next-line no-restricted-imports
import {useOnyx as useOnyxWithoutSnapshots} from 'react-native-onyx';

import type {
    TransactionCardGroupListItemType,
    TransactionCategoryGroupListItemType,
    TransactionGroupListItemProps,
    TransactionGroupListItemType,
    TransactionListItemType,
    TransactionMemberGroupListItemType,
    TransactionMerchantGroupListItemType,
    TransactionMonthGroupListItemType,
    TransactionQuarterGroupListItemType,
    TransactionReportGroupListItemType,
    TransactionTagGroupListItemType,
    TransactionWeekGroupListItemType,
    TransactionWithdrawalIDGroupListItemType,
    TransactionYearGroupListItemType,
} from './types';

import CardListItemHeader from './CardListItemHeader';
import CategoryListItemHeader from './CategoryListItemHeader';
import DayListItemHeader from './DayListItemHeader';
import MemberListItemHeader from './MemberListItemHeader';
import MerchantListItemHeader from './MerchantListItemHeader';
import MonthListItemHeader from './MonthListItemHeader';
import QuarterListItemHeader from './QuarterListItemHeader';
import ReportListItemHeader from './ReportListItemHeader';
import shouldCollapseExpandedGroupAfterPendingDelete from './shouldCollapseExpandedGroupAfterPendingDelete';
import TagListItemHeader from './TagListItemHeader';
import TransactionGroupListExpandedItem from './TransactionGroupListExpanded';
import useGroupChildren from './useGroupChildren';
import useGroupOpenForShiftRange from './useGroupOpenForShiftRange';
import useLiveRowCapabilities from './useLiveRowCapabilities';
import ViolationListItemHeader from './ViolationListItemHeader';
import WeekListItemHeader from './WeekListItemHeader';
import WithdrawalIDListItemHeader from './WithdrawalIDListItemHeader';
import YearListItemHeader from './YearListItemHeader';

/**
 * Non-generic implementation so OXC's React Compiler can memoize the component.
 * OXC bails on type params inside components ("Unsupported declaration type for hoisting").
 */
function TransactionGroupListItemImpl({
    item,
    showTooltip,
    isDisabled,
    canSelectMultiple,
    onSelectionButtonPress,
    onSelectRow,
    onFocus,
    onLongPressRow,
    shouldSyncFocus,
    columns,
    groupBy,
    searchType,
    newTransactionID,
    lastPaymentMethod,
    personalPolicyID,
    nonPersonalAndWorkspaceCards,
    isFirstItem,
    isLastItem,
    userBillingGracePeriodEnds,
    ownerBillingGracePeriodEnd,
    onUndelete,
}: TransactionGroupListItemProps<ListItem>) {
    const isFocused = useIsSearchRowFocused(item.keyForList);
    const groupItem = item as unknown as TransactionGroupListItemType;

    const theme = useTheme();
    const styles = useThemeStyles();
    const {pageGutterMargin} = useLayoutSpacing();
    const {currentSearchResults} = useSearchResultsContext();
    const {isLargeScreenWidth} = useResponsiveLayout();
    const currentUserDetails = useCurrentUserPersonalDetails();
    const isScreenFocused = useIsFocused();
    const {isOffline} = useNetwork();

    const oneTransactionItem = groupItem.isOneTransactionReport ? groupItem.transactions.at(0) : undefined;
    const [parentReport] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(oneTransactionItem?.reportID)}`);
    const [oneTransactionThreadReport] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.REPORT}${oneTransactionItem?.reportAction?.childReportID}`);
    const [oneTransaction] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(oneTransactionItem?.transactionID)}`);
    const [parentReportAction] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(oneTransactionItem?.reportID)}`, {
        selector: (reportActions: OnyxEntry<ReportActions>): OnyxEntry<ReportAction> => reportActions?.[`${oneTransactionItem?.reportAction?.reportActionID}`],
    });
    const transactionPreviewData: TransactionPreviewData = {
        hasParentReport: !!parentReport,
        hasTransaction: !!oneTransaction,
        hasParentReportAction: !!parentReportAction,
        hasTransactionThreadReport: !!oneTransactionThreadReport,
    };

    const [transactionsSnapshot] = useOnyx(`${ONYXKEYS.COLLECTION.SNAPSHOT}${groupItem.transactionsQueryJSON?.hash}`);

    const isExpenseReportType = searchType === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT;
    const reportGroupID = isExpenseReportType ? (groupItem as TransactionReportGroupListItemType).reportID : undefined;

    const snapshotActions = reportGroupID ? Object.values(currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportGroupID}`] ?? {}) : [];
    const liveGroupItem = useLiveRowCapabilities<TransactionReportGroupListItemType>({
        item: groupItem as TransactionReportGroupListItemType,
        reportID: reportGroupID,
        itemKey: `${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportGroupID)}`,
        snapshotData: currentSearchResults?.data,
        snapshotActions,
        enabled: isExpenseReportType && !!reportGroupID,
    }) as TransactionGroupListItemType;

    const [transactionsVisibleLimit, setTransactionsVisibleLimit] = useState(CONST.TRANSACTION.RESULTS_PAGE_SIZE as number);
    const [isExpanded, setIsExpanded] = useState(false);
    useShowSearchSnapshots(isExpanded && groupItem.transactionsQueryJSON ? [groupItem.transactionsQueryJSON.hash] : undefined);

    // Expense-report rows are already part of the list, so only group-by views need this.
    useGroupOpenForShiftRange(groupItem.keyForList, isExpanded && !isExpenseReportType);

    const {transactions, isSelectAllChecked, isIndeterminate} = useGroupChildren({
        groupKey: groupItem.keyForList,
        groupTransactions: groupItem.transactions,
        groupCount: resolveGroupCount(groupItem),
    });

    const transactionsWithoutPendingDelete = transactions.filter((transaction) => !isTransactionPendingDelete(transaction));

    if (
        shouldCollapseExpandedGroupAfterPendingDelete({
            isExpanded,
            groupPendingAction: item.pendingAction,
            loadedChildrenCount: transactions.length,
            remainingChildrenCount: transactionsWithoutPendingDelete.length,
        })
    ) {
        setIsExpanded(false);
        setTransactionsVisibleLimit(CONST.TRANSACTION.RESULTS_PAGE_SIZE);
    }

    // A group whose children are lazily loaded (it has a transactionsQueryJSON) is not empty, it just hasn't been fetched yet
    const isEmpty = groupItem.transactions.length === 0 && !groupItem.transactionsQueryJSON;

    // Currently only the transaction report groups have transactions where the empty view makes sense
    const shouldDisplayEmptyView = isEmpty && isExpenseReportType;
    const isDisabledOrEmpty = isEmpty || isDisabled;

    const refreshTransactions = () => {
        if (!groupItem.transactionsQueryJSON) {
            return;
        }

        search({
            queryJSON: groupItem.transactionsQueryJSON,
            searchKey: undefined,
            offset: 0,
            shouldCalculateTotals: false,
            isLoading: !!transactionsSnapshot?.search?.isLoading,
        });
    };

    // Search transactions for pagination (current offset + pageSize)
    const searchTransactions = (pageSize = 0) => {
        if (!groupItem.transactionsQueryJSON) {
            return;
        }

        search({
            queryJSON: groupItem.transactionsQueryJSON,
            searchKey: undefined,
            offset: (transactionsSnapshot?.search?.offset ?? 0) + pageSize,
            shouldCalculateTotals: false,
            isLoading: !!transactionsSnapshot?.search?.isLoading,
        });
    };

    const StyleUtils = useStyleUtils();
    const {isSelected: liveRowSelected} = useRowSelection(item?.keyForList);
    const isItemSelected = isSelectAllChecked || (liveRowSelected && (isExpenseReportType || transactionsWithoutPendingDelete.length === 0));

    const pressableStyle = [
        styles.transactionGroupListItemStyle,
        isLargeScreenWidth && {
            ...styles.tableRowHeight,
            borderRadius: 0,
            paddingVertical: variables.tableGroupRowPaddingVertical,
            ...(isLastItem ? styles.tableBottomRadius : {}),
        },
        // A selected row paints an opaque background here, on top of the rounded wrapper below, so the outer
        // corners have to be rounded on this element too or the list's top/bottom corners look square.
        !isLargeScreenWidth && isFirstItem && styles.tableTopRadius,
        isLastItem && styles.tableBottomRadius,
        isItemSelected && styles.activeComponentBG,
    ];
    const pressableRef = useRef<ComponentRef<typeof View>>(null);
    const {markMouseDownOnCopyableText, markTouchStartOnCopyableText, shouldSuppressCopyableTextRowFocus, shouldSuppressCopyableTextRowLongPress, shouldSuppressCopyableTextRowPress} =
        useCopyableTextRowPress();

    useEffect(() => {
        if (!newTransactionID || !isExpanded) {
            return;
        }
        if (!groupItem.transactionsQueryJSON) {
            return;
        }

        search({
            queryJSON: groupItem.transactionsQueryJSON,
            searchKey: undefined,
            offset: 0,
            shouldCalculateTotals: false,
            isLoading: !!transactionsSnapshot?.search?.isLoading,
        });
    }, [newTransactionID, isExpanded, groupItem.transactionsQueryJSON, transactionsSnapshot?.search?.isLoading]);

    const wasScreenFocusedRef = useRef(isScreenFocused);
    useEffect(() => {
        const didReturnToScreen = wasScreenFocusedRef.current === false && isScreenFocused === true;
        wasScreenFocusedRef.current = isScreenFocused;

        if (!didReturnToScreen || !isExpanded || isExpenseReportType) {
            return;
        }

        // Keep expanded group rows in sync with updated grouped totals after returning from RHP flows.
        if (!groupItem.transactionsQueryJSON) {
            return;
        }

        search({
            queryJSON: groupItem.transactionsQueryJSON,
            searchKey: undefined,
            offset: 0,
            shouldCalculateTotals: false,
            isLoading: !!transactionsSnapshot?.search?.isLoading,
        });
    }, [isScreenFocused, isExpanded, isExpenseReportType, groupItem.transactionsQueryJSON, transactionsSnapshot?.search?.isLoading]);

    const handleToggle = () => {
        setIsExpanded((prev) => {
            const newExpandedState = !prev;

            if (newExpandedState) {
                refreshTransactions();
            } else {
                setTransactionsVisibleLimit(CONST.TRANSACTION.RESULTS_PAGE_SIZE);
            }

            return newExpandedState;
        });
    };

    const isCashBackWithdrawal = isCashBackWithdrawalGroup(groupItem);

    const onPress = (event?: ModifiedMouseEvent) => {
        if (shouldSuppressCopyableTextRowPress()) {
            return;
        }

        // A cash back row has no children to drill into.
        if (isCashBackWithdrawal) {
            return;
        }
        const isEmptyGroupWithoutTransactionsQuery = transactions.length === 0 && !groupItem.transactionsQueryJSON;
        if (isExpenseReportType || isEmptyGroupWithoutTransactionsQuery) {
            onSelectRow(item, transactionPreviewData, event);
        }
        if (!isExpenseReportType) {
            handleToggle();
        }
    };

    const onLongPress = () => {
        if (shouldSuppressCopyableTextRowLongPress()) {
            return;
        }
        onLongPressRow?.(item, isExpenseReportType ? undefined : transactions);
    };

    const onExpandedRowLongPress = (transaction: TransactionListItemType) => {
        onLongPressRow?.(transaction as ListItem);
    };

    // Group headers never send shiftKey, so only an expanded child row can start a range from here.
    const handleSelectionButtonPress = (val: ListItem, _itemTransactions?: TransactionListItemType[], shiftKey?: boolean) => {
        onSelectionButtonPress?.(val, isExpenseReportType ? undefined : transactions, shiftKey);
    };

    const onExpandIconPress = () => {
        if (isCashBackWithdrawal) {
            return;
        }
        if (isEmpty && !shouldDisplayEmptyView) {
            onPress();
            // onPress handles handleToggle() for us, so we return early to avoid calling it twice
            return;
        }
        handleToggle();
    };

    const getHeader = (hovered: boolean) => {
        const headers: Record<SearchGroupBy, React.ReactNode> = {
            [CONST.SEARCH.GROUP_BY.FROM]: (
                <MemberListItemHeader
                    member={groupItem as TransactionMemberGroupListItemType}
                    onCheckboxPress={handleSelectionButtonPress}
                    isDisabled={isDisabledOrEmpty}
                    columns={columns}
                    canSelectMultiple={canSelectMultiple}
                    isSelectAllChecked={isSelectAllChecked}
                    isIndeterminate={isIndeterminate}
                    onDownArrowClick={onExpandIconPress}
                    isExpanded={isExpanded}
                    isLargeScreenWidth={isLargeScreenWidth}
                />
            ),
            [CONST.SEARCH.GROUP_BY.CARD]: (
                <CardListItemHeader
                    card={groupItem as TransactionCardGroupListItemType}
                    onCheckboxPress={handleSelectionButtonPress}
                    isDisabled={isDisabledOrEmpty}
                    columns={columns}
                    isFocused={isFocused}
                    canSelectMultiple={canSelectMultiple}
                    isSelectAllChecked={isSelectAllChecked}
                    isIndeterminate={isIndeterminate}
                    onDownArrowClick={onExpandIconPress}
                    isExpanded={isExpanded}
                />
            ),
            [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: (
                <WithdrawalIDListItemHeader
                    withdrawalID={groupItem as TransactionWithdrawalIDGroupListItemType}
                    onCheckboxPress={handleSelectionButtonPress}
                    isDisabled={isDisabledOrEmpty}
                    columns={columns}
                    canSelectMultiple={canSelectMultiple}
                    isSelectAllChecked={isSelectAllChecked}
                    isIndeterminate={isIndeterminate}
                    onDownArrowClick={isCashBackWithdrawal ? undefined : onExpandIconPress}
                    isExpanded={isExpanded}
                />
            ),
            [CONST.SEARCH.GROUP_BY.CATEGORY]: (
                <CategoryListItemHeader
                    category={groupItem as TransactionCategoryGroupListItemType}
                    onCheckboxPress={handleSelectionButtonPress}
                    isDisabled={isDisabledOrEmpty}
                    columns={columns}
                    canSelectMultiple={canSelectMultiple}
                    isSelectAllChecked={isSelectAllChecked}
                    isIndeterminate={isIndeterminate}
                    onDownArrowClick={onExpandIconPress}
                    isExpanded={isExpanded}
                />
            ),
            [CONST.SEARCH.GROUP_BY.MERCHANT]: (
                <MerchantListItemHeader
                    merchant={groupItem as TransactionMerchantGroupListItemType}
                    onCheckboxPress={handleSelectionButtonPress}
                    isDisabled={isDisabledOrEmpty}
                    columns={columns}
                    canSelectMultiple={canSelectMultiple}
                    isSelectAllChecked={isSelectAllChecked}
                    isIndeterminate={isIndeterminate}
                    onDownArrowClick={onExpandIconPress}
                    isExpanded={isExpanded}
                />
            ),
            [CONST.SEARCH.GROUP_BY.TAG]: (
                <TagListItemHeader
                    tag={groupItem as TransactionTagGroupListItemType}
                    onCheckboxPress={handleSelectionButtonPress}
                    isDisabled={isDisabledOrEmpty}
                    columns={columns}
                    canSelectMultiple={canSelectMultiple}
                    isSelectAllChecked={isSelectAllChecked}
                    isIndeterminate={isIndeterminate}
                    onDownArrowClick={onExpandIconPress}
                    isExpanded={isExpanded}
                />
            ),
            [CONST.SEARCH.GROUP_BY.DAY]: (() => {
                if (!isTransactionDayGroupListItemType(groupItem)) {
                    return null;
                }
                return (
                    <DayListItemHeader
                        day={groupItem}
                        onCheckboxPress={handleSelectionButtonPress}
                        isDisabled={isDisabledOrEmpty}
                        columns={columns}
                        canSelectMultiple={canSelectMultiple}
                        isSelectAllChecked={isSelectAllChecked}
                        isIndeterminate={isIndeterminate}
                        onDownArrowClick={onExpandIconPress}
                        isExpanded={isExpanded}
                    />
                );
            })(),
            [CONST.SEARCH.GROUP_BY.MONTH]: (
                <MonthListItemHeader
                    month={groupItem as TransactionMonthGroupListItemType}
                    onCheckboxPress={handleSelectionButtonPress}
                    isDisabled={isDisabledOrEmpty}
                    columns={columns}
                    canSelectMultiple={canSelectMultiple}
                    isSelectAllChecked={isSelectAllChecked}
                    isIndeterminate={isIndeterminate}
                    onDownArrowClick={onExpandIconPress}
                    isExpanded={isExpanded}
                />
            ),
            [CONST.SEARCH.GROUP_BY.WEEK]: (
                <WeekListItemHeader
                    week={groupItem as TransactionWeekGroupListItemType}
                    onCheckboxPress={handleSelectionButtonPress}
                    isDisabled={isDisabledOrEmpty}
                    columns={columns}
                    canSelectMultiple={canSelectMultiple}
                    isSelectAllChecked={isSelectAllChecked}
                    isIndeterminate={isIndeterminate}
                    onDownArrowClick={onExpandIconPress}
                    isExpanded={isExpanded}
                />
            ),
            [CONST.SEARCH.GROUP_BY.YEAR]: (
                <YearListItemHeader
                    year={groupItem as TransactionYearGroupListItemType}
                    onCheckboxPress={handleSelectionButtonPress}
                    isDisabled={isDisabledOrEmpty}
                    columns={columns}
                    canSelectMultiple={canSelectMultiple}
                    isSelectAllChecked={isSelectAllChecked}
                    isIndeterminate={isIndeterminate}
                    onDownArrowClick={onExpandIconPress}
                    isExpanded={isExpanded}
                />
            ),
            [CONST.SEARCH.GROUP_BY.QUARTER]: (
                <QuarterListItemHeader
                    quarter={groupItem as TransactionQuarterGroupListItemType}
                    onCheckboxPress={handleSelectionButtonPress}
                    isDisabled={isDisabledOrEmpty}
                    columns={columns}
                    canSelectMultiple={canSelectMultiple}
                    isSelectAllChecked={isSelectAllChecked}
                    isIndeterminate={isIndeterminate}
                    onDownArrowClick={onExpandIconPress}
                    isExpanded={isExpanded}
                />
            ),
            [CONST.SEARCH.GROUP_BY.APPROVER]: (() => {
                if (!isTransactionApproverGroupListItemType(groupItem)) {
                    return null;
                }
                return (
                    <MemberListItemHeader
                        member={groupItem}
                        nameColumn={CONST.SEARCH.TABLE_COLUMNS.GROUP_APPROVER}
                        onCheckboxPress={handleSelectionButtonPress}
                        isDisabled={isDisabledOrEmpty}
                        columns={columns}
                        canSelectMultiple={canSelectMultiple}
                        isSelectAllChecked={isSelectAllChecked}
                        isIndeterminate={isIndeterminate}
                        onDownArrowClick={onExpandIconPress}
                        isExpanded={isExpanded}
                        isLargeScreenWidth={isLargeScreenWidth}
                    />
                );
            })(),
            [CONST.SEARCH.GROUP_BY.VIOLATION]: isTransactionViolationGroupListItemType(groupItem) ? (
                <ViolationListItemHeader
                    violation={groupItem}
                    onCheckboxPress={handleSelectionButtonPress}
                    isDisabled={isDisabledOrEmpty}
                    columns={columns}
                    canSelectMultiple={canSelectMultiple}
                    isSelectAllChecked={isSelectAllChecked}
                    isIndeterminate={isIndeterminate}
                    onDownArrowClick={onExpandIconPress}
                    isExpanded={isExpanded}
                />
            ) : null,
            // Only Insights charts group by these, so Search never lists their groups
            [CONST.SEARCH.GROUP_BY.PAID_BY]: null,
            [CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE]: null,
        };

        if (searchType === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT) {
            return (
                <ReportListItemHeader
                    report={liveGroupItem as TransactionReportGroupListItemType}
                    onSelectRow={(listItem, event) => onSelectRow(listItem, transactionPreviewData, event)}
                    onCheckboxPress={handleSelectionButtonPress}
                    isDisabled={isDisabled}
                    isFocused={isFocused}
                    canSelectMultiple={canSelectMultiple}
                    isSelectAllChecked={isSelectAllChecked}
                    isIndeterminate={isIndeterminate}
                    isHovered={hovered}
                    lastPaymentMethod={lastPaymentMethod}
                    personalPolicyID={personalPolicyID}
                    onDownArrowClick={onExpandIconPress}
                    isExpanded={isExpanded}
                    userBillingGracePeriodEnds={userBillingGracePeriodEnds}
                    ownerBillingGracePeriodEnd={ownerBillingGracePeriodEnd}
                />
            );
        }

        if (!groupBy) {
            return null;
        }

        return headers[groupBy];
    };

    useSyncFocus(pressableRef, !!isFocused, shouldSyncFocus);

    const snapshotData = transactionsSnapshot?.data;
    const groupViolations: Record<string, TransactionViolations | undefined> = {};
    if (snapshotData) {
        for (const [key, value] of Object.entries(snapshotData)) {
            if (key.startsWith(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS)) {
                groupViolations[key] = value as TransactionViolations;
            }
        }
    }

    const filteredViolations: Record<string, TransactionViolation[]> = {};
    if (snapshotData) {
        for (const key of Object.keys(snapshotData)) {
            if (!key.startsWith(ONYXKEYS.COLLECTION.TRANSACTION)) {
                continue;
            }
            const snapshotTransaction = snapshotData[key as keyof typeof snapshotData] as Transaction;
            if (!snapshotTransaction || typeof snapshotTransaction !== 'object' || !('transactionID' in snapshotTransaction) || !('reportID' in snapshotTransaction)) {
                continue;
            }

            const report = snapshotData[`${ONYXKEYS.COLLECTION.REPORT}${snapshotTransaction.reportID}`];
            const policy = snapshotData[`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`];

            if (report && policy) {
                const transactionViolations = groupViolations[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${snapshotTransaction.transactionID}`];
                if (transactionViolations) {
                    const merged = getVisibleTransactionViolations(
                        snapshotTransaction,
                        transactionViolations,
                        currentUserDetails?.email ?? '',
                        currentUserDetails.accountID,
                        report,
                        getLoginByAccountID(report.ownerAccountID, transactionsSnapshot.data.personalDetailsList),
                        policy,
                    );
                    if (merged.length > 0) {
                        filteredViolations[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${snapshotTransaction.transactionID}`] = merged;
                    }
                }
            }
        }
    }

    return (
        <OfflineWithFeedback pendingAction={item.pendingAction}>
            <PressableWithFeedback
                ref={pressableRef}
                onLongPress={onLongPress}
                onPress={onPress}
                disabled={!!isDisabled && !isItemSelected}
                sentryLabel={CONST.SENTRY_LABEL.SEARCH.TRANSACTION_GROUP_LIST_ITEM}
                accessibilityLabel={item.text ?? ''}
                role={isCashBackWithdrawal ? undefined : CONST.ROLE.BUTTON}
                isNested
                shouldAllowTextSelection={!isCashBackWithdrawal}
                interactive={!isCashBackWithdrawal}
                focusable={!isCashBackWithdrawal}
                pressDimmingValue={isCashBackWithdrawal ? 1 : undefined}
                hoverStyle={[!isExpanded && !item.isDisabled && !isCashBackWithdrawal && styles.hoveredComponentBG, isItemSelected && styles.activeComponentBG]}
                dataSet={{
                    ...(isCashBackWithdrawal ? {[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true} : COPYABLE_ROW_DATA_SET),
                    [CONST.INNER_BOX_SHADOW_ELEMENT]: true,
                }}
                onMouseDown={(e) => {
                    if (isCashBackWithdrawal) {
                        e.preventDefault();
                        return;
                    }
                    const isCopyableTarget = markMouseDownOnCopyableText(e?.target);
                    if (isCopyableTarget) {
                        return;
                    }
                    e.preventDefault();
                }}
                onTouchStart={(event) => {
                    if (isCashBackWithdrawal) {
                        return;
                    }
                    markTouchStartOnCopyableText(event, isPressStartOnCopyableText(event));
                }}
                id={item.keyForList ?? ''}
                style={[
                    pressableStyle,
                    isFocused && StyleUtils.getItemBackgroundColorStyle(!!isItemSelected, !!isFocused, !!item.isDisabled, theme.activeComponentBG, theme.hoverComponentBG),
                ]}
                onFocus={(event) => {
                    if (shouldSuppressCopyableTextRowFocus()) {
                        return;
                    }
                    onFocus?.(event);
                }}
                wrapperStyle={[
                    pageGutterMargin,
                    StyleUtils.getSearchRowBackgroundStyle(!!isItemSelected),
                    styles.userSelectNone,
                    isLargeScreenWidth
                        ? [StyleUtils.getSearchTableGroupRowBorderStyle(isFirstItem, isLastItem, isItemSelected), isLastItem && styles.overflowHidden]
                        : [isFirstItem && styles.tableTopRadius, isLastItem && styles.tableBottomRadius, !isLastItem && StyleUtils.getSelectedBorderBottomStyle(isItemSelected)],
                ]}
            >
                {({hovered}) => (
                    <View style={styles.flex1}>
                        <AnimatedCollapsible
                            isExpanded={isExpanded}
                            header={getHeader(hovered)}
                            onPress={onExpandIconPress}
                            expandButtonStyle={isLargeScreenWidth ? styles.pv2 : styles.pv4Half}
                            shouldShowToggleButton={isLargeScreenWidth && !isCashBackWithdrawal}
                            borderBottomStyle={isLargeScreenWidth ? styles.borderNone : isItemSelected && {borderColor: theme.buttonHoveredBG}}
                            sentryLabel={CONST.SENTRY_LABEL.SEARCH.GROUP_EXPAND_TOGGLE}
                        >
                            <TransactionGroupListExpandedItem
                                showTooltip={showTooltip}
                                canSelectMultiple={canSelectMultiple}
                                onSelectionButtonPress={handleSelectionButtonPress}
                                onSelectRow={onSelectRow}
                                columns={columns}
                                groupBy={groupBy}
                                accountID={currentUserDetails.accountID}
                                isOffline={isOffline}
                                violations={filteredViolations}
                                transactions={transactions}
                                transactionsVisibleLimit={transactionsVisibleLimit}
                                setTransactionsVisibleLimit={setTransactionsVisibleLimit}
                                isEmpty={isEmpty}
                                shouldDisplayEmptyView={shouldDisplayEmptyView}
                                isExpenseReportType={isExpenseReportType}
                                transactionsSnapshot={transactionsSnapshot}
                                transactionsQueryJSON={groupItem.transactionsQueryJSON}
                                searchTransactions={searchTransactions}
                                isInSingleTransactionReport={groupItem.transactions.length === 1}
                                onLongPress={onExpandedRowLongPress}
                                nonPersonalAndWorkspaceCards={nonPersonalAndWorkspaceCards}
                                onUndelete={onUndelete}
                            />
                        </AnimatedCollapsible>
                    </View>
                )}
            </PressableWithFeedback>
        </OfflineWithFeedback>
    );
}

function TransactionGroupListItem<TItem extends ListItem>(props: TransactionGroupListItemProps<TItem>) {
    return <TransactionGroupListItemImpl {...(props as unknown as TransactionGroupListItemProps<ListItem>)} />;
}

export default TransactionGroupListItem;
