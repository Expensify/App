import Icon from '@components/Icon';
import {ReportSubmitToPopoverMeasurableAnchor} from '@components/ReportSubmitToPopoverAnchor';
import {usePinnedColumnSplit} from '@components/Search/PinnedColumnsContext';
import PinnedGroup from '@components/Search/PinnedGroup';
import {useSearchColumnStyles} from '@components/Search/SearchColumnWidthsContext';
import DeferredActionCell from '@components/Search/SearchList/ListItem/ActionCell/DeferredActionCell';
import DateCell from '@components/Search/SearchList/ListItem/DateCell';
import ExportedIconCell from '@components/Search/SearchList/ListItem/ExportedIconCell';
import StatusCell from '@components/Search/SearchList/ListItem/StatusCell';
import TextCell from '@components/Search/SearchList/ListItem/TextCell';
import TotalCell from '@components/Search/SearchList/ListItem/TotalCell';
import type {ExpenseReportListItemType} from '@components/Search/SearchList/ListItem/types';
import UserInfoCell from '@components/Search/SearchList/ListItem/UserInfoCell';
import WorkspaceCell from '@components/Search/SearchList/ListItem/WorkspaceCell';
import YesNoCell from '@components/Search/SearchList/ListItem/YesNoCell';
import {useRowSelection} from '@components/Search/SearchSelectionProvider';
import type {SearchColumnType} from '@components/Search/types';
import {useListItemContext, useListItemHovered} from '@components/SelectionList/ListItemContext';
import TableCheckbox from '@components/Table/TableCheckbox';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import getBase62ReportID from '@libs/getBase62ReportID';
import {isReportFieldColumn} from '@libs/SearchColumnsUtils';
import {COPYABLE_TEXT_DATA_SET} from '@libs/SelectionScraper';
import {getShiftKeyFromEvent} from '@libs/shiftRangeSelection';

import type {GetReportTableColumnStylesParams} from '@styles/utils';
import variables from '@styles/variables';

import CONST from '@src/CONST';

import React, {Fragment} from 'react';
import {View} from 'react-native';

import type {ExpenseReportListItemRowWideProps} from './types';

import ExpenseReportListItemAvatar from './ExpenseReportListItemAvatar';

/** Sizing options shared by the cells and the pinned group. */
function getColumnStyleOptions(item: ExpenseReportListItemType): GetReportTableColumnStylesParams {
    return {
        isDateColumnWide: item.shouldShowYear,
        isDateColumnCreated: true,
        isSubmittedColumnWide: item.shouldShowYearSubmitted,
        isApprovedColumnWide: item.shouldShowYearApproved,
        isPaidColumnWide: item.shouldShowYearPaid,
        isExportedColumnWide: item.shouldShowYearExported,
        isAmountColumnWide: item.isAmountColumnWide,
        shouldRemoveTotalColumnFlex: true,
    };
}

function ExpenseReportListItemRowWide({
    item,
    reportActions,
    onCheckboxPress = () => {},
    onButtonPress = () => {},
    isActionLoading,
    chatReport,
    canSelectMultiple,
    isSelectAllChecked,
    isIndeterminate,
    isDisabledCheckbox,
    columns = [],
    shouldDisableActionPointerEvents = false,
    shouldShowMarkAsDoneCopy,
}: ExpenseReportListItemRowWideProps) {
    const getSearchColumnStyles = useSearchColumnStyles();
    const styles = useThemeStyles();
    const theme = useTheme();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['ArrowRight']);
    const {isSelected} = useRowSelection(item.keyForList);
    const isHovered = useListItemHovered();
    const {isDisabled} = useListItemContext();

    const currency = item.currency ?? CONST.CURRENCY.USD;
    const {totalDisplaySpend = 0, nonReimbursableSpend = 0, reimbursableSpend = 0, isAllScanning: isScanning = false} = item;
    const submitterUserID = item.submitterUserID;
    const submitterPayrollID = item.submitterPayrollID;
    const orderDealNumbers = item.orderDealNumbers;
    const {debitedAmount, debitedCurrency, creditedAmount, creditedCurrency, paid: paidDate = ''} = item;
    // The row's `ph3` padding, which the pinned group covers.
    const rowPaddingHorizontal = styles.ph3.paddingHorizontal;
    const {pinnedColumns, otherColumns, pinnedGroupFlexStyle} = usePinnedColumnSplit({
        columns,
        getColumnName: (column) => column,
        edgeInset: rowPaddingHorizontal,
        hasCheckbox: !!canSelectMultiple,
        columnStyleOptions: getColumnStyleOptions(item),
    });
    // Not shared with the hook call above, or the compiler stops caching the cells.
    const columnStyleOptions = getColumnStyleOptions(item);

    const columnComponents = {
        [CONST.SEARCH.TABLE_COLUMNS.AVATAR]: <ExpenseReportListItemAvatar item={item} />,
        [CONST.SEARCH.TABLE_COLUMNS.DATE]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.DATE, columnStyleOptions)]}>
                <DateCell
                    date={item.created ?? ''}
                    showTooltip
                    isLargeScreenWidth
                />
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.SUBMITTED]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.SUBMITTED, columnStyleOptions)]}>
                <DateCell
                    date={item.submitted ?? ''}
                    showTooltip
                    isLargeScreenWidth
                    shouldUseLocalTimeZone
                />
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.APPROVED]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.APPROVED, columnStyleOptions)]}>
                <DateCell
                    date={item.approved ?? ''}
                    showTooltip
                    isLargeScreenWidth
                    shouldUseLocalTimeZone
                />
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.FIRST_APPROVER]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.FIRST_APPROVER)]}>
                {!!item.firstApproverAccountID && (
                    <UserInfoCell
                        accountID={item.firstApproverAccountID}
                        avatar={item.firstApproverAvatar}
                        displayName={item.formattedFirstApprover ?? ''}
                        isLargeScreenWidth
                    />
                )}
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.FIRST_APPROVED]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.FIRST_APPROVED)]}>
                <DateCell
                    date={item.firstApproved ?? ''}
                    showTooltip
                    isLargeScreenWidth
                />
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.PAID]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.PAID, columnStyleOptions)]}>
                <DateCell
                    date={paidDate}
                    showTooltip
                    isLargeScreenWidth
                    shouldUseLocalTimeZone
                />
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.PAID_BY]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.PAID_BY)]}>
                {!!item.paidByAccountID && (
                    <UserInfoCell
                        accountID={item.paidByAccountID}
                        avatar={item.paidByAvatar}
                        displayName={item.formattedPaidBy ?? ''}
                        isLargeScreenWidth
                    />
                )}
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.EXPORTED]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.EXPORTED, columnStyleOptions)]}>
                <DateCell
                    date={item.exported ?? ''}
                    showTooltip
                    isLargeScreenWidth
                    shouldUseLocalTimeZone
                />
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.STATUS]: (
            <View
                style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.STATUS), styles.userSelectText]}
                // Preserve the visible report status when row-aware clipboard cleanup removes decorative content.
                dataSet={COPYABLE_TEXT_DATA_SET}
            >
                <StatusCell
                    stateNum={item.stateNum}
                    statusNum={item.statusNum}
                    isPending={item.shouldShowStatusAsPending}
                    isSelected={isSelected}
                />
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.PAID_STATUS]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.PAID_STATUS)]}>
                <TextCell
                    text={item.formattedPaidStatus ?? ''}
                    isLargeScreenWidth
                />
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.DECLINED]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.DECLINED)]}>
                <YesNoCell value={!!item.declined} />
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.TITLE]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.TITLE)]}>
                <TextCell
                    text={item.reportName ?? ''}
                    isLargeScreenWidth
                />
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.FROM]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.FROM)]}>
                {!!item.from && (
                    <UserInfoCell
                        accountID={item.from.accountID}
                        avatar={item.from.avatar}
                        displayName={item.formattedFrom ?? ''}
                        isLargeScreenWidth
                    />
                )}
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.TO]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.TO)]}>
                {!!item.to && (
                    <UserInfoCell
                        accountID={item.to.accountID}
                        avatar={item.to.avatar}
                        displayName={item.formattedTo ?? ''}
                        isLargeScreenWidth
                    />
                )}
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE_TOTAL]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE_TOTAL, columnStyleOptions)]}>
                <TotalCell
                    total={reimbursableSpend}
                    currency={currency}
                    isScanning={isScanning}
                />
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.NON_REIMBURSABLE_TOTAL]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.NON_REIMBURSABLE_TOTAL, columnStyleOptions)]}>
                <TotalCell
                    total={nonReimbursableSpend}
                    currency={currency}
                    isScanning={isScanning}
                />
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.TOTAL]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.TOTAL, columnStyleOptions)]}>
                <TotalCell
                    total={totalDisplaySpend}
                    currency={currency}
                    isScanning={isScanning}
                />
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_USER_ID]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_USER_ID)]}>
                <TextCell text={submitterUserID} />
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_PAYROLL_ID]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_PAYROLL_ID)]}>
                <TextCell text={submitterPayrollID} />
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.ORDER_DEAL_NUMBERS]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.ORDER_DEAL_NUMBERS)]}>
                <TextCell text={orderDealNumbers} />
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.AMOUNT_DEBITED]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.AMOUNT_DEBITED)]}>
                {!!debitedAmount && !!debitedCurrency && (
                    <TotalCell
                        total={debitedAmount}
                        currency={debitedCurrency}
                    />
                )}
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.AMOUNT_REIMBURSED]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.AMOUNT_REIMBURSED)]}>
                {!!creditedAmount && !!creditedCurrency && (
                    <TotalCell
                        total={creditedAmount}
                        currency={creditedCurrency}
                    />
                )}
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.WITHDRAWAL_ID]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.WITHDRAWAL_ID)]}>
                <TextCell text={item.withdrawalIDs} />
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.REPORT_ID]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.REPORT_ID)]}>
                <TextCell text={item.reportID === CONST.REPORT.UNREPORTED_REPORT_ID ? '' : item.reportID} />
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.BASE_62_REPORT_ID]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.BASE_62_REPORT_ID)]}>
                <TextCell text={item.reportID === CONST.REPORT.UNREPORTED_REPORT_ID ? '' : getBase62ReportID(Number(item.reportID))} />
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.EXPORTED_TO]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.EXPORTED_TO)]}>
                <ExportedIconCell reportActions={reportActions} />
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.ACTION]: (
            <View
                style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.ACTION)]}
                dataSet={{[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true}}
            >
                <ReportSubmitToPopoverMeasurableAnchor wrapperStyle={styles.w100}>
                    <DeferredActionCell
                        action={item.action}
                        onButtonPress={onButtonPress}
                        isSelected={isSelected}
                        isLoading={isActionLoading}
                        policyID={item.policyID}
                        reportID={item.reportID}
                        hash={item.hash}
                        amount={item.total}
                        chatReport={chatReport}
                        shouldShowMarkAsDoneCopy={shouldShowMarkAsDoneCopy}
                        shouldDisablePointerEvents={isDisabled || shouldDisableActionPointerEvents}
                        snapshotTransactions={item.transactions}
                    />
                </ReportSubmitToPopoverMeasurableAnchor>
            </View>
        ),
        [CONST.SEARCH.TABLE_COLUMNS.POLICY_NAME]: (
            <View style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.POLICY_NAME)]}>
                <WorkspaceCell
                    policyID={item.policyID}
                    report={item}
                />
            </View>
        ),
    };

    const renderColumn = (column: SearchColumnType) => {
        if (isReportFieldColumn(column)) {
            return (
                <View
                    key={column}
                    style={[getSearchColumnStyles(column)]}
                >
                    <TextCell text={item.reportFieldValues?.[column] ?? ''} />
                </View>
            );
        }
        return <Fragment key={column}>{columnComponents[column as keyof typeof columnComponents]}</Fragment>;
    };

    return (
        <View style={[styles.flex1, styles.flexRow, styles.alignItemsCenter, styles.gap3]}>
            <View style={[styles.flex1, styles.flexRow, styles.alignItemsCenter, styles.alignSelfStretch, styles.gap3]}>
                <PinnedGroup
                    edgeInset={rowPaddingHorizontal}
                    isSelected={isSelectAllChecked}
                    style={[styles.alignItemsCenter, pinnedGroupFlexStyle]}
                >
                    {!!canSelectMultiple && (
                        <TableCheckbox
                            onPress={(event) => onCheckboxPress(getShiftKeyFromEvent(event))}
                            isChecked={isSelectAllChecked}
                            isIndeterminate={isIndeterminate}
                            disabled={isDisabledCheckbox}
                            accessibilityLabel={item.reportName ?? ''}
                            shouldStopMouseDownPropagation
                            style={[styles.cursorUnset, isDisabledCheckbox && styles.cursorDisabled]}
                            sentryLabel={CONST.SENTRY_LABEL.SEARCH.EXPENSE_REPORT_CHECKBOX}
                        />
                    )}
                    {pinnedColumns.map(renderColumn)}
                </PinnedGroup>
                {otherColumns.map(renderColumn)}
            </View>
            <Icon
                src={expensifyIcons.ArrowRight}
                width={variables.iconSizeNormal}
                height={variables.iconSizeNormal}
                fill={theme.icon}
                additionalStyles={!isHovered && styles.opacitySemiTransparent}
            />
        </View>
    );
}

export default ExpenseReportListItemRowWide;
