import Checkbox from '@components/Checkbox';
import Icon from '@components/Icon';
import {useSession} from '@components/OnyxListItemProvider';
import {PressableWithFeedback} from '@components/Pressable';
import RadioButton from '@components/RadioButton';
import {usePinnedColumnSplit, usePinnedLineStyle} from '@components/Search/PinnedColumnsContext';
import PinnedGroup from '@components/Search/PinnedGroup';
import {useSearchColumnStyles} from '@components/Search/SearchColumnWidthsContext';
import DeferredActionCell from '@components/Search/SearchList/ListItem/ActionCell/DeferredActionCell';
import AttendeesCell from '@components/Search/SearchList/ListItem/AttendeesCell';
import DateCell from '@components/Search/SearchList/ListItem/DateCell';
import ExportedIconCell from '@components/Search/SearchList/ListItem/ExportedIconCell';
import StatusCell from '@components/Search/SearchList/ListItem/StatusCell';
import TextCell from '@components/Search/SearchList/ListItem/TextCell';
import AmountCell from '@components/Search/SearchList/ListItem/TotalCell';
import UserInfoCell from '@components/Search/SearchList/ListItem/UserInfoCell';
import WorkspaceCell from '@components/Search/SearchList/ListItem/WorkspaceCell';
import YesNoCell from '@components/Search/SearchList/ListItem/YesNoCell';
import type {SearchColumnType} from '@components/Search/types';
import {TABLE_ROW_DATA_SET} from '@components/Table/columnResize/columnWidthExpressions';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePolicyForMovingExpenses from '@hooks/usePolicyForMovingExpenses';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import getBase62ReportID from '@libs/getBase62ReportID';
import {getVendorDisplayName} from '@libs/PolicyUtils';
import {getReportName} from '@libs/ReportNameUtils';
import {getReimbursableTotal, isCurrentUserSubmitter, isExpenseReport} from '@libs/ReportUtils';
import {getViolationsForTransaction} from '@libs/SearchUIUtils';
import {COPYABLE_TEXT_DATA_SET} from '@libs/SelectionScraper';
import {getShiftKeyFromEvent} from '@libs/shiftRangeSelection';
import {
    getCurrency,
    getMCCForDisplay,
    getOriginalAmountForDisplay,
    getOriginalCurrencyForDisplay,
    getReimbursable,
    getTaxName,
    getTotalForDisplay,
    isDeletedTransaction as isDeletedTransactionUtil,
    isExpenseUnreported,
    isOnHold,
    isPerDiemRequest,
    isScanning,
    isTimeRequest,
} from '@libs/TransactionUtils';
import getFormattedPostedDate from '@libs/TransactionUtils/getFormattedPostedDate';
import {getTaxCodeForDisplay} from '@libs/TransactionUtils/tax';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchAdvancedFiltersForm} from '@src/types/form';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {View} from 'react-native';

import type {TransactionItemRowProps, TransactionItemRowRBRDeferControlProps, TransactionItemRowWideComputedData} from './types';

import CategoryCell from './DataCells/CategoryCell';
import CategoryGLCodeCell from './DataCells/CategoryGLCodeCell';
import ConvertedAmountCell from './DataCells/ConvertedAmountCell';
import DeferredChatBubbleCell from './DataCells/DeferredChatBubbleCell';
import MerchantOrDescriptionCell from './DataCells/MerchantCell';
import ReceiptCell from './DataCells/ReceiptCell';
import TagCell from './DataCells/TagCell';
import TagGLCodeCell from './DataCells/TagGLCodeCell';
import TaxCell from './DataCells/TaxCell';
import TotalCell from './DataCells/TotalCell';
import TypeCell from './DataCells/TypeCell';
import DeferredTransactionItemRowRBR from './DeferredTransactionItemRowRBR';

type TransactionItemRowWideProps = Omit<
    TransactionItemRowProps,
    'shouldUseNarrowLayout' | 'isAttendeesEnabledForMovingPolicy' | 'isLargeScreenWidth' | 'shouldShowCheckbox' | 'shouldSkipDeferRBR' | 'checkboxSentryLabel'
> & {
    /** A wide row shows its checkbox unless it shows a radio button, so it always needs the label. */
    checkboxSentryLabel: SentryLabel;
} & TransactionItemRowWideComputedData &
    TransactionItemRowRBRDeferControlProps;

function searchHasFilterSelector(form: OnyxEntry<SearchAdvancedFiltersForm>) {
    return form?.has;
}

function TransactionItemRowWide({
    transactionItem,
    report,
    chatReport,
    policy,
    policyCategories,
    policyTagLists,
    isSelected,
    shouldShowTooltip,
    dateColumnSize,
    isDateColumnCreated = false,
    submittedColumnSize,
    approvedColumnSize,
    paidColumnSize,
    postedColumnSize,
    exportedColumnSize,
    amountColumnSize,
    taxAmountColumnSize,
    onCheckboxPress = () => {},
    columns,
    onButtonPress = () => {},
    style,
    dataSet,
    isReportItemChild = false,
    isActionLoading,
    isInSingleTransactionReport = false,
    shouldShowRadioButton = false,
    onRadioButtonPress = () => {},
    shouldStopRadioButtonMouseDownPropagation = false,
    radioButtonContainerStyle,
    shouldShowErrors = true,
    shouldDeferRBR = true,
    isDisabled = false,
    shouldDisableActionPointerEvents = false,
    violations,
    shouldShowBottomBorder,
    onArrowRightPress,
    isHover = false,
    reportActions,
    checkboxSentryLabel,
    isActionColumnWide: isActionColumnWideProp,
    shouldRemoveTotalColumnFlex,
    shouldUseFullHeightEditableCellHoverTarget = false,
    onEditDate,
    onEditMerchant,
    onEditDescription,
    onEditCategory,
    onEditAmount,
    onEditTag,
    canEditDate,
    canEditMerchant,
    canEditDescription,
    canEditCategory,
    canEditAmount,
    canEditTag,
    bgActiveStyles,
    merchant,
    description,
    selectionAccessibilityLabel,
    missingFieldError,
    exchangeRateMessage,
    cardName,
    transactionAttendees,
    shouldShowAttendees,
    totalPerAttendee,
    transactionThreadReportID,
    createdAt,
    shouldShowMarkAsDoneCopy,
}: TransactionItemRowWideProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const StyleUtils = useStyleUtils();
    const getSearchColumnStyles = useSearchColumnStyles();
    // The row's `ph3` padding, which the pinned group covers and the error line starts after.
    const rowPaddingHorizontal = styles.ph3.paddingHorizontal;
    const pinnedLineStyle = usePinnedLineStyle(rowPaddingHorizontal);
    const theme = useTheme();
    const [hasFilterValues] = useOnyx(ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM, {selector: searchHasFilterSelector});
    const expensicons = useMemoizedLazyExpensifyIcons(['ArrowRight']);
    const isDeletedTransaction = isDeletedTransactionUtil(transactionItem);
    const {policyForMovingExpensesID} = usePolicyForMovingExpenses();
    const reportPolicyID = [report?.policyID, transactionItem.report?.policyID, transactionItem.policy?.id].find((policyID): policyID is string => !!policyID);
    const effectivePolicyID = reportPolicyID ?? (isExpenseUnreported(transactionItem) ? policyForMovingExpensesID : undefined);

    const isDateColumnWide = dateColumnSize === CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE;
    const isSubmittedColumnWide = submittedColumnSize === CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE;
    const isApprovedColumnWide = approvedColumnSize === CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE;
    const isPaidColumnWide = paidColumnSize === CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE;
    const {paid: paidDate = ''} = transactionItem;
    const isPostedColumnWide = postedColumnSize === CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE;
    const isExportedColumnWide = exportedColumnSize === CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE;
    const isAmountColumnWide = amountColumnSize === CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE;
    const isTaxAmountColumnWide = taxAmountColumnSize === CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE;
    const {pinnedColumns, otherColumns, pinnedGroupFlexStyle} = usePinnedColumnSplit({
        columns: columns ?? [],
        getColumnName: (column) => column,
        edgeInset: rowPaddingHorizontal,
        hasCheckbox: !shouldShowRadioButton,
        columnStyleOptions: {
            isDateColumnWide,
            isDateColumnCreated,
            isSubmittedColumnWide,
            isApprovedColumnWide,
            isPaidColumnWide,
            isPostedColumnWide,
            isExportedColumnWide,
            isAmountColumnWide,
            isTaxAmountColumnWide,
            shouldRemoveTotalColumnFlex,
            isActionColumnWide: isActionColumnWideProp ?? isDeletedTransaction,
        },
    });
    const reportForCustomColumns = transactionItem.report ?? report;
    const session = useSession();
    const isOwnExpense = isExpenseUnreported(transactionItem) || isCurrentUserSubmitter(transactionItem.report ?? report, session?.accountID);
    const categoryOwnerAccountID = isOwnExpense ? session?.accountID : undefined;
    const categorySubmitterAccountID = isOwnExpense ? undefined : (transactionItem.report ?? report)?.ownerAccountID;
    const submitterUserID = reportForCustomColumns?.submitterUserID;
    const submitterPayrollID = reportForCustomColumns?.submitterPayrollID;
    const orderDealNumbers = reportForCustomColumns?.orderDealNumbers;
    const hasValidationMessage = shouldShowErrors && (!!missingFieldError || !!violations?.length);
    let fullHeightMainRowStyle;
    if (shouldUseFullHeightEditableCellHoverTarget) {
        fullHeightMainRowStyle = hasValidationMessage ? styles.mnh13 : styles.tableRowHeight;
    }

    const renderYesNoCell = (columnName: SearchColumnType, value: boolean) => (
        <View
            key={columnName}
            style={[getSearchColumnStyles(columnName)]}
        >
            <YesNoCell value={value} />
        </View>
    );

    const renderColumn = (column: SearchColumnType): React.ReactNode => {
        const shouldHideTaxValueByRequestType = isTimeRequest(transactionItem) || isPerDiemRequest(transactionItem);
        switch (column) {
            case CONST.SEARCH.TABLE_COLUMNS.TYPE:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.TYPE)]}
                    >
                        <TypeCell
                            transactionItem={transactionItem}
                            shouldShowTooltip={shouldShowTooltip}
                            shouldUseNarrowLayout={false}
                        />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.RECEIPT:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.RECEIPT)]}
                    >
                        <ReceiptCell
                            transactionItem={transactionItem}
                            isSelected={isSelected}
                            shouldUseNarrowLayout={false}
                        />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.TAG:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.TAG), styles.editableCellColumn]}
                    >
                        <TagCell
                            transactionItem={transactionItem}
                            shouldShowTooltip={shouldShowTooltip}
                            shouldUseNarrowLayout={false}
                            canEdit={canEditTag}
                            onSave={onEditTag}
                            policyID={effectivePolicyID}
                            policy={policy}
                        />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS)]}
                    >
                        <TextCell text={transactionItem.formattedViolations ?? getViolationsForTransaction(reportActions, transactionItem.transactionID, hasFilterValues, translate)} />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE), styles.editableCellColumn]}
                    >
                        <TagGLCodeCell
                            transactionItem={transactionItem}
                            shouldShowTooltip={shouldShowTooltip}
                            canEdit={canEditTag}
                            onSave={onEditTag}
                            policyID={effectivePolicyID}
                            policy={policy}
                            policyTagLists={policyTagLists}
                        />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.DATE:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.DATE, {isDateColumnWide, isDateColumnCreated}), styles.editableCellColumn]}
                    >
                        <DateCell
                            canEdit={canEditDate}
                            date={createdAt}
                            onSave={onEditDate}
                            showTooltip={shouldShowTooltip}
                            isLargeScreenWidth
                        />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.SUBMITTED:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.SUBMITTED, {isDateColumnWide, isSubmittedColumnWide})]}
                    >
                        <DateCell
                            date={transactionItem.submitted ?? report?.submitted ?? ''}
                            showTooltip={shouldShowTooltip}
                            isLargeScreenWidth
                            shouldUseLocalTimeZone
                        />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.APPROVED:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.APPROVED, {isApprovedColumnWide})]}
                    >
                        <DateCell
                            date={transactionItem.approved ?? report?.approved ?? ''}
                            showTooltip={shouldShowTooltip}
                            isLargeScreenWidth
                            shouldUseLocalTimeZone
                        />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.PAID:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.PAID, {isPaidColumnWide})]}
                    >
                        <DateCell
                            date={paidDate}
                            showTooltip={shouldShowTooltip}
                            isLargeScreenWidth
                            shouldUseLocalTimeZone
                        />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.POSTED:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.POSTED, {isPostedColumnWide})]}
                    >
                        <DateCell
                            date={getFormattedPostedDate(transactionItem.posted)}
                            showTooltip={shouldShowTooltip}
                            isLargeScreenWidth
                        />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.EXPORTED:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.EXPORTED, {isExportedColumnWide})]}
                    >
                        <DateCell
                            date={transactionItem.exported ?? ''}
                            showTooltip={shouldShowTooltip}
                            isLargeScreenWidth
                            shouldUseLocalTimeZone
                        />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.CATEGORY:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.CATEGORY), styles.editableCellColumn]}
                    >
                        <CategoryCell
                            transactionItem={transactionItem}
                            shouldShowTooltip={shouldShowTooltip}
                            shouldUseNarrowLayout={false}
                            canEdit={canEditCategory}
                            onSave={onEditCategory}
                            policyID={effectivePolicyID}
                            ownerAccountID={categoryOwnerAccountID}
                            submitterAccountID={categorySubmitterAccountID}
                        />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE), styles.editableCellColumn]}
                    >
                        <CategoryGLCodeCell
                            transactionItem={transactionItem}
                            shouldShowTooltip={shouldShowTooltip}
                            canEdit={canEditCategory}
                            onSave={onEditCategory}
                            policyID={effectivePolicyID}
                            policyCategories={policyCategories}
                            ownerAccountID={categoryOwnerAccountID}
                            submitterAccountID={categorySubmitterAccountID}
                        />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE:
                return renderYesNoCell(column, getReimbursable(transactionItem));
            case CONST.SEARCH.TABLE_COLUMNS.BILLABLE:
                return renderYesNoCell(column, !!transactionItem.billable);
            case CONST.SEARCH.TABLE_COLUMNS.HELD:
                return renderYesNoCell(column, isOnHold(transactionItem));
            case CONST.SEARCH.TABLE_COLUMNS.DECLINED:
                return renderYesNoCell(column, !!transactionItem.declined);
            case CONST.SEARCH.TABLE_COLUMNS.ACTION:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.ACTION, {isActionColumnWide: isActionColumnWideProp ?? isDeletedTransaction})]}
                        dataSet={{[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true}}
                    >
                        {!!transactionItem.action && (
                            <DeferredActionCell
                                action={transactionItem.action}
                                isSelected={isSelected}
                                isChildListItem={isReportItemChild}
                                onButtonPress={onButtonPress}
                                isLoading={isActionLoading}
                                reportID={transactionItem.reportID}
                                policyID={report?.policyID}
                                hash={transactionItem?.hash}
                                amount={getReimbursableTotal(report)}
                                chatReport={chatReport}
                                shouldDisablePointerEvents={isDisabled || shouldDisableActionPointerEvents}
                                shouldShowMarkAsDoneCopy={shouldShowMarkAsDoneCopy}
                                snapshotTransactions={[transactionItem]}
                            />
                        )}
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.MERCHANT:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.MERCHANT), styles.editableCellColumn]}
                    >
                        <MerchantOrDescriptionCell
                            merchantOrDescription={merchant ?? ''}
                            shouldShowTooltip={shouldShowTooltip}
                            shouldUseNarrowLayout={false}
                            canEdit={canEditMerchant}
                            onSave={onEditMerchant}
                        />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.VENDOR:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.VENDOR)]}
                    >
                        <TextCell text={getVendorDisplayName(policy, transactionItem.comment?.vendor)} />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION), styles.editableCellColumn]}
                    >
                        <MerchantOrDescriptionCell
                            merchantOrDescription={description}
                            shouldShowTooltip={shouldShowTooltip}
                            shouldUseNarrowLayout={false}
                            isDescription
                            canEdit={canEditDescription}
                            onSave={onEditDescription}
                        />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.TO:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.TO)]}
                    >
                        {!!transactionItem.to && (
                            <UserInfoCell
                                accountID={transactionItem.to.accountID}
                                avatar={transactionItem.to.avatar}
                                displayName={transactionItem.formattedTo ?? transactionItem.to.displayName ?? ''}
                                isLargeScreenWidth
                            />
                        )}
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.FROM:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.FROM)]}
                    >
                        {!!transactionItem.from && (
                            <UserInfoCell
                                accountID={transactionItem.from.accountID}
                                avatar={transactionItem.from.avatar}
                                displayName={transactionItem.formattedFrom ?? transactionItem.from.displayName ?? ''}
                                isLargeScreenWidth
                            />
                        )}
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.CARD:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.CARD)]}
                    >
                        <TextCell text={cardName} />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.ATTENDEES:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.ATTENDEES)]}
                    >
                        {shouldShowAttendees && (
                            <AttendeesCell
                                attendees={transactionAttendees}
                                isHovered={isHover}
                                isPressed={isSelected}
                            />
                        )}
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.COMMENTS:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.COMMENTS)]}
                    >
                        <DeferredChatBubbleCell
                            transaction={transactionItem}
                            isInSingleTransactionReport={isInSingleTransactionReport}
                        />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.EXCHANGE_RATE:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.EXCHANGE_RATE)]}
                    >
                        <TextCell text={exchangeRateMessage} />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT, {isAmountColumnWide, shouldRemoveTotalColumnFlex}), styles.editableCellColumn]}
                    >
                        <TotalCell
                            transactionItem={transactionItem}
                            shouldShowTooltip={shouldShowTooltip}
                            shouldUseNarrowLayout={false}
                            canEdit={canEditAmount}
                            onSave={onEditAmount}
                            report={report}
                            policy={policy}
                        />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.TOTAL_PER_ATTENDEE:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.TOTAL_PER_ATTENDEE, {isAmountColumnWide, shouldRemoveTotalColumnFlex})]}
                    >
                        {shouldShowAttendees && (
                            <AmountCell
                                total={totalPerAttendee ?? 0}
                                currency={getCurrency(transactionItem)}
                                isScanning={isScanning(transactionItem)}
                            />
                        )}
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT, {isAmountColumnWide, shouldRemoveTotalColumnFlex})]}
                    >
                        <AmountCell
                            total={getOriginalAmountForDisplay(transactionItem, isExpenseReport(transactionItem.report))}
                            currency={getOriginalCurrencyForDisplay(transactionItem)}
                        />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.CONVERTED_AMOUNT:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.CONVERTED_AMOUNT, {isAmountColumnWide, shouldRemoveTotalColumnFlex})]}
                    >
                        <ConvertedAmountCell
                            transactionItem={transactionItem}
                            report={report}
                            policy={policy}
                        />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.REPORT_ID:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.REPORT_ID)]}
                    >
                        <TextCell text={transactionItem.reportID === CONST.REPORT.UNREPORTED_REPORT_ID ? '' : transactionItem.reportID} />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.BASE_62_REPORT_ID:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.BASE_62_REPORT_ID)]}
                    >
                        <TextCell text={transactionItem.reportID === CONST.REPORT.UNREPORTED_REPORT_ID ? '' : getBase62ReportID(Number(transactionItem.reportID))} />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.TRANSACTION_ID:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.TRANSACTION_ID)]}
                    >
                        <TextCell text={transactionItem.transactionID} />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.TAX_RATE:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.TAX_RATE)]}
                    >
                        <TextCell text={shouldHideTaxValueByRequestType ? '' : (getTaxName(translate, policy, transactionItem) ?? transactionItem.taxValue ?? '')} />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.TAX_CODE:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.TAX_CODE)]}
                    >
                        <TextCell text={getTaxCodeForDisplay(transactionItem, policy)} />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.MCC:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.MCC)]}
                    >
                        <TextCell text={getMCCForDisplay(transactionItem.mcc)} />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT, {isTaxAmountColumnWide})]}
                    >
                        {shouldHideTaxValueByRequestType ? null : (
                            <TaxCell
                                transactionItem={transactionItem}
                                shouldShowTooltip={shouldShowTooltip}
                            />
                        )}
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.POLICY_NAME:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.POLICY_NAME)]}
                    >
                        <WorkspaceCell
                            policyID={transactionItem.report?.policyID}
                            report={transactionItem.report}
                        />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.TITLE:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.TITLE)]}
                    >
                        <TextCell
                            text={getReportName(transactionItem.report) || (transactionItem.report?.reportName ?? '')}
                            isLargeScreenWidth
                        />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.STATUS:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.STATUS), styles.userSelectText]}
                        // Treat the visible status as a row value while keeping the badge presentation unchanged.
                        dataSet={COPYABLE_TEXT_DATA_SET}
                    >
                        <StatusCell
                            stateNum={transactionItem.report?.stateNum}
                            statusNum={transactionItem.report?.statusNum}
                            isDeleted={isDeletedTransaction}
                            isSelected={isSelected}
                        />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.EXPORTED_TO:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.EXPORTED_TO)]}
                    >
                        <ExportedIconCell reportActions={reportActions} />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.TOTAL: {
                const isFromExpenseReport = isExpenseReport(transactionItem.report ?? report);
                const {amount: totalAmount, currency: totalCurrency} = getTotalForDisplay(transactionItem, report?.currency ?? policy?.outputCurrency, isFromExpenseReport);
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT, {isAmountColumnWide, shouldRemoveTotalColumnFlex})]}
                    >
                        <AmountCell
                            total={totalAmount}
                            currency={totalCurrency}
                        />
                    </View>
                );
            }
            case CONST.SEARCH.TABLE_COLUMNS.WITHDRAWAL_ID:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.WITHDRAWAL_ID)]}
                    >
                        <TextCell text={transactionItem.withdrawalID} />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_USER_ID:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_USER_ID)]}
                    >
                        <TextCell text={submitterUserID} />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_PAYROLL_ID:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_PAYROLL_ID)]}
                    >
                        <TextCell text={submitterPayrollID} />
                    </View>
                );
            case CONST.SEARCH.TABLE_COLUMNS.ORDER_DEAL_NUMBERS:
                return (
                    <View
                        key={column}
                        style={[getSearchColumnStyles(CONST.SEARCH.TABLE_COLUMNS.ORDER_DEAL_NUMBERS)]}
                    >
                        <TextCell text={orderDealNumbers} />
                    </View>
                );
            default:
                return null;
        }
    };

    const pinnedCells = pinnedColumns.map(renderColumn);
    const otherCells = otherColumns.map(renderColumn);

    return (
        <>
            <View
                style={[
                    styles.expenseWidgetRadius,
                    styles.flex1,
                    !(shouldUseFullHeightEditableCellHoverTarget && hasValidationMessage) && styles.gap2,
                    styles.alignSelfStretch,
                    bgActiveStyles,
                    styles.mw100,
                    style,
                ]}
                // The resize line reads this marker to find the rows it spans.
                dataSet={{...dataSet, ...TABLE_ROW_DATA_SET}}
                testID="transaction-item-row"
            >
                <View style={[styles.flex1, styles.flexRow, styles.alignItemsCenter, styles.gap3, fullHeightMainRowStyle]}>
                    <PinnedGroup
                        edgeInset={rowPaddingHorizontal}
                        style={[styles.alignItemsCenter, pinnedGroupFlexStyle]}
                    >
                        {!shouldShowRadioButton && (
                            <Checkbox
                                disabled={isDisabled}
                                onPress={(event) => {
                                    onCheckboxPress(transactionItem.transactionID, getShiftKeyFromEvent(event));
                                }}
                                accessibilityLabel={selectionAccessibilityLabel}
                                isChecked={isSelected}
                                containerStyle={styles.m0}
                                wrapperStyle={styles.justifyContentCenter}
                                sentryLabel={checkboxSentryLabel}
                            />
                        )}
                        {pinnedCells}
                    </PinnedGroup>
                    {otherCells}
                    {shouldShowRadioButton && (
                        <View style={[styles.ml1, styles.justifyContentCenter, radioButtonContainerStyle]}>
                            <RadioButton
                                isChecked={isSelected}
                                disabled={isDisabled}
                                onPress={() => onRadioButtonPress?.(transactionItem.transactionID)}
                                accessibilityLabel={selectionAccessibilityLabel}
                                shouldStopMouseDownPropagation={shouldStopRadioButtonMouseDownPropagation}
                            />
                        </View>
                    )}
                    {onArrowRightPress ? (
                        <PressableWithFeedback
                            disabled={!!isDisabled}
                            onPress={onArrowRightPress}
                            style={[styles.pv2, styles.justifyContentCenter, styles.alignItemsEnd]}
                            accessibilityRole={CONST.ROLE.BUTTON}
                            accessibilityLabel={translate('iou.viewDetails')}
                            sentryLabel={CONST.SENTRY_LABEL.TRANSACTION_ITEM_ROW.ARROW_RIGHT}
                        >
                            <Icon
                                src={expensicons.ArrowRight}
                                fill={theme.icon}
                                additionalStyles={!isHover && styles.opacitySemiTransparent}
                                width={variables.iconSizeNormal}
                                height={variables.iconSizeNormal}
                            />
                        </PressableWithFeedback>
                    ) : (
                        <View style={[styles.p3Half, styles.pl0half, styles.pr0half, {width: variables.iconSizeNormal}]} />
                    )}
                </View>
                {shouldShowErrors && (
                    <DeferredTransactionItemRowRBR
                        shouldDefer={shouldDeferRBR}
                        transaction={transactionItem}
                        violations={violations}
                        report={report}
                        missingFieldError={missingFieldError}
                        transactionThreadReportID={transactionThreadReportID}
                        // While pins hold, the error line sticks beside the checkbox and ends where the group does.
                        containerStyles={[shouldUseFullHeightEditableCellHoverTarget && styles.pb2, pinnedLineStyle]}
                    />
                )}
            </View>
            {!!shouldShowBottomBorder && (
                <View style={bgActiveStyles}>
                    <View style={styles.ph3}>
                        <View style={[StyleUtils.getSelectedBorderBottomStyle(isSelected)]} />
                    </View>
                </View>
            )}
        </>
    );
}

export default TransactionItemRowWide;
