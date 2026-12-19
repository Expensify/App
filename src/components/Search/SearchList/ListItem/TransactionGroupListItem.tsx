import AnimatedCollapsible from '@components/AnimatedCollapsible';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import {PressableWithFeedback} from '@components/Pressable';
import useIsSearchRowFocused from '@components/Search/hooks/useIsSearchRowFocused';
import {useSearchResultsContext} from '@components/Search/SearchContext';
import {useRowSelection} from '@components/Search/SearchSelectionProvider';
import {resolveGroupCount} from '@components/Search/selectionBuilders';
import type {SearchGroupBy} from '@components/Search/types';

import useCopyableTextRowPress, {isPressStartOnCopyableText} from '@hooks/useCopyableTextRowPress';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useSyncFocus from '@hooks/useSyncFocus';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {search} from '@libs/actions/Search';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import isTransactionGroupListItemType from '@libs/isTransactionGroupListItemType';
import type {ModifiedMouseEvent} from '@libs/Navigation/helpers/openInternalRouteInNewTab';
import {getLoginByAccountID} from '@libs/PersonalDetailsUtils';
import {
    getViolationsFromSearchData,
    isCashBackWithdrawalGroup,
    isTransactionApproverGroupListItemType,
    isTransactionCardGroupListItemType,
    isTransactionCategoryGroupListItemType,
    isTransactionDayGroupListItemType,
    isTransactionEntry,
    isTransactionMemberGroupListItemType,
    isTransactionMerchantGroupListItemType,
    isTransactionMonthGroupListItemType,
    isTransactionQuarterGroupListItemType,
    isTransactionReportGroupListItemType,
    isTransactionTagGroupListItemType,
    isTransactionViolationGroupListItemType,
    isTransactionWeekGroupListItemType,
    isTransactionWithdrawalIDGroupListItemType,
    isTransactionYearGroupListItemType,
} from '@libs/SearchUIUtils';
import {COPYABLE_ROW_DATA_SET} from '@libs/SelectionScraper';
import {getVisibleTransactionViolations, isTransactionPendingDelete} from '@libs/TransactionUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {TransactionViolation, TransactionViolations} from '@src/types/onyx';

import type {ComponentRef} from 'react';

import React, {useRef, useState} from 'react';
import {View} from 'react-native';

import type {ReportListItemHeaderProps} from './ReportListItemHeader';
import type {SearchListItem, TransactionGroupListItemProps, TransactionGroupListItemType, TransactionListItemType} from './types';

import CardListItemHeader from './CardListItemHeader';
import CategoryListItemHeader from './CategoryListItemHeader';
import DayListItemHeader from './DayListItemHeader';
import getGroupRowActivation from './getGroupRowActivation';
import MemberListItemHeader from './MemberListItemHeader';
import MerchantListItemHeader from './MerchantListItemHeader';
import MonthListItemHeader from './MonthListItemHeader';
import QuarterListItemHeader from './QuarterListItemHeader';
import ReportListItemHeader from './ReportListItemHeader';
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
 * Refreshes a report row's actions from live Onyx data. Only report rows have actions, so only they mount it.
 */
function LiveReportListItemHeader({report, ...props}: ReportListItemHeaderProps) {
    const {currentSearchResults} = useSearchResultsContext();
    const reportID = report.reportID;
    const snapshotActions = reportID ? Object.values(currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`] ?? {}) : [];
    const liveReport = useLiveRowCapabilities({
        item: report,
        reportID,
        itemKey: `${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`,
        snapshotData: currentSearchResults?.data,
        snapshotActions,
        enabled: !!reportID,
    });
    return (
        <ReportListItemHeader
            {...props}
            report={liveReport}
        />
    );
}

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
    isExpanded,
    onToggle,
    shouldSyncFocus,
    columns,
    groupBy,
    searchType,
    lastPaymentMethod,
    personalPolicyID,
    nonPersonalAndWorkspaceCards,
    isFirstItem,
    isLastItem,
    userBillingGracePeriodEnds,
    ownerBillingGracePeriodEnd,
    onUndelete,
}: Omit<TransactionGroupListItemProps<SearchListItem>, 'item'> & {item: TransactionGroupListItemType}) {
    const isFocused = useIsSearchRowFocused(item.keyForList);
    const groupItem = item;

    const theme = useTheme();
    const styles = useThemeStyles();
    const {pageGutterMargin} = useLayoutSpacing();
    const {isLargeScreenWidth} = useResponsiveLayout();
    const currentUserDetails = useCurrentUserPersonalDetails();
    const {isOffline} = useNetwork();

    const [transactionsSnapshot] = useOnyx(`${ONYXKEYS.COLLECTION.SNAPSHOT}${groupItem.transactionsQueryJSON?.hash}`);

    const isExpenseReportType = searchType === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT || searchType === CONST.SEARCH.DATA_TYPES.BILL;

    const [transactionsVisibleLimit, setTransactionsVisibleLimit] = useState(CONST.TRANSACTION.RESULTS_PAGE_SIZE as number);

    // Reset "show more" when the group closes or the list reuses this row for another group, so a group always opens at
    // its first page.
    const [prevKeyForList, setPrevKeyForList] = useState(groupItem.keyForList);
    const [prevIsExpanded, setPrevIsExpanded] = useState(isExpanded);
    if (prevKeyForList !== groupItem.keyForList || prevIsExpanded !== isExpanded) {
        setPrevKeyForList(groupItem.keyForList);
        setPrevIsExpanded(isExpanded);
        setTransactionsVisibleLimit(CONST.TRANSACTION.RESULTS_PAGE_SIZE);
    }

    // Expense-report rows are already part of the list, so only group-by views need this.
    useGroupOpenForShiftRange(groupItem.keyForList, isExpanded && !isExpenseReportType);

    const {transactions, isSelectAllChecked, isIndeterminate} = useGroupChildren({
        groupKey: groupItem.keyForList,
        groupTransactions: groupItem.transactions,
        groupCount: resolveGroupCount(groupItem),
    });

    const transactionsWithoutPendingDelete = transactions.filter((transaction) => !isTransactionPendingDelete(transaction));

    // A group whose children are lazily loaded (it has a transactionsQueryJSON) is not empty, it just hasn't been fetched yet
    const isEmpty = groupItem.transactions.length === 0 && !groupItem.transactionsQueryJSON;

    // Currently only the transaction report groups have transactions where the empty view makes sense
    const shouldDisplayEmptyView = isEmpty && isExpenseReportType;
    const isDisabledOrEmpty = isEmpty || isDisabled;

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

    const isCashBackWithdrawal = isCashBackWithdrawalGroup(groupItem);

    const onPress = (event?: ModifiedMouseEvent) => {
        if (shouldSuppressCopyableTextRowPress()) {
            return;
        }

        const {shouldSelect, shouldToggle} = getGroupRowActivation(groupItem, searchType);
        if (shouldSelect) {
            onSelectRow(item, true, event);
        }
        if (shouldToggle) {
            onToggle();
        }
    };

    const onLongPress = () => {
        if (shouldSuppressCopyableTextRowLongPress()) {
            return;
        }
        onLongPressRow?.(item, isExpenseReportType ? undefined : transactions);
    };

    const onExpandedRowLongPress = (transaction: TransactionListItemType) => {
        onLongPressRow?.(transaction);
    };

    // Group headers never send shiftKey, so only an expanded child row can start a range from here.
    const handleSelectionButtonPress = (val: SearchListItem, _itemTransactions?: TransactionListItemType[], shiftKey?: boolean) => {
        onSelectionButtonPress?.(val, isExpenseReportType ? undefined : transactions, shiftKey);
    };

    const onExpandIconPress = () => {
        if (isCashBackWithdrawal) {
            return;
        }
        if (isEmpty && !shouldDisplayEmptyView) {
            onPress();
            // onPress handles onToggle() for us, so we return early to avoid calling it twice
            return;
        }
        onToggle();
    };

    const getHeader = (hovered: boolean) => {
        const headers: Record<SearchGroupBy, React.ReactNode> = {
            [CONST.SEARCH.GROUP_BY.FROM]: isTransactionMemberGroupListItemType(groupItem) ? (
                <MemberListItemHeader
                    member={groupItem}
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
            ) : null,
            [CONST.SEARCH.GROUP_BY.CARD]: isTransactionCardGroupListItemType(groupItem) ? (
                <CardListItemHeader
                    card={groupItem}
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
            ) : null,
            [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: isTransactionWithdrawalIDGroupListItemType(groupItem) ? (
                <WithdrawalIDListItemHeader
                    withdrawalID={groupItem}
                    onCheckboxPress={handleSelectionButtonPress}
                    isDisabled={isDisabledOrEmpty}
                    columns={columns}
                    canSelectMultiple={canSelectMultiple}
                    isSelectAllChecked={isSelectAllChecked}
                    isIndeterminate={isIndeterminate}
                    onDownArrowClick={isCashBackWithdrawal ? undefined : onExpandIconPress}
                    isExpanded={isExpanded}
                />
            ) : null,
            [CONST.SEARCH.GROUP_BY.CATEGORY]: isTransactionCategoryGroupListItemType(groupItem) ? (
                <CategoryListItemHeader
                    category={groupItem}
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
            [CONST.SEARCH.GROUP_BY.MERCHANT]: isTransactionMerchantGroupListItemType(groupItem) ? (
                <MerchantListItemHeader
                    merchant={groupItem}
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
            [CONST.SEARCH.GROUP_BY.TAG]: isTransactionTagGroupListItemType(groupItem) ? (
                <TagListItemHeader
                    tag={groupItem}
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
            [CONST.SEARCH.GROUP_BY.MONTH]: isTransactionMonthGroupListItemType(groupItem) ? (
                <MonthListItemHeader
                    month={groupItem}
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
            [CONST.SEARCH.GROUP_BY.WEEK]: isTransactionWeekGroupListItemType(groupItem) ? (
                <WeekListItemHeader
                    week={groupItem}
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
            [CONST.SEARCH.GROUP_BY.YEAR]: isTransactionYearGroupListItemType(groupItem) ? (
                <YearListItemHeader
                    year={groupItem}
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
            [CONST.SEARCH.GROUP_BY.QUARTER]: isTransactionQuarterGroupListItemType(groupItem) ? (
                <QuarterListItemHeader
                    quarter={groupItem}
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
            [CONST.SEARCH.GROUP_BY.HANDLED_BY]: null,
        };

        if (searchType === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT || searchType === CONST.SEARCH.DATA_TYPES.BILL) {
            return isTransactionReportGroupListItemType(groupItem) ? (
                <LiveReportListItemHeader
                    report={groupItem}
                    onSelectRow={(listItem, event) => onSelectRow(listItem, true, event)}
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
            ) : null;
        }

        if (!groupBy) {
            return null;
        }

        return headers[groupBy];
    };

    useSyncFocus(pressableRef, !!isFocused, shouldSyncFocus);

    const snapshotData = transactionsSnapshot?.data;
    const filteredViolations: Record<string, TransactionViolation[]> = {};
    if (snapshotData) {
        const groupViolations: Record<string, TransactionViolations | undefined> = getViolationsFromSearchData(snapshotData);
        for (const key of Object.keys(snapshotData)) {
            if (!isTransactionEntry(key)) {
                continue;
            }
            const snapshotTransaction = snapshotData[key];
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
                            borderBottomStyle={isLargeScreenWidth ? styles.borderNone : StyleUtils.getSelectedBorderBottomStyle(isItemSelected)}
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

function TransactionGroupListItem({item, ...props}: TransactionGroupListItemProps<SearchListItem>) {
    // The list only renders group rows here. Any other row has no transactions to show.
    if (!isTransactionGroupListItemType(item)) {
        return null;
    }
    return (
        <TransactionGroupListItemImpl
            {...props}
            item={item}
        />
    );
}

export default TransactionGroupListItem;
