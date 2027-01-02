import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useShouldReturnTripRooms from '@hooks/useShouldReturnTripRooms';
import useThemeStyles from '@hooks/useThemeStyles';

import {isReportFieldColumn} from '@libs/SearchColumnsUtils';
import type {ReportFieldColumnNames} from '@libs/SearchColumnsUtils';
import {getSearchColumnLabel, isCreatedDateType, isReportSearchType} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';
import type IconAsset from '@src/types/utils/IconAsset';

import type {StyleProp, ViewStyle} from 'react-native';
import type {ValueOf} from 'type-fest';

import React from 'react';

import type {SearchColumnConfig, SearchColumnType, SearchGroupBy, SearchSortBy, SortOrder} from './types';

import {useShouldHoldPins} from './PinnedColumnsContext';
import SortableTableHeader from './SortableTableHeader';

type SearchHeaderIcons = {
    Profile?: IconAsset;
    CreditCard?: IconAsset;
    Bank?: IconAsset;
    Receipt?: IconAsset;
};

/** @param icons Only `Receipt` is read. It heads its column, whose label is wider than its thumbnail, and leaves it empty while it loads, like the avatar columns. */
const getExpenseHeaders = (icons: SearchHeaderIcons, groupBy?: SearchGroupBy): SearchColumnConfig[] => [
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.RECEIPT,
        translationKey: undefined,
        icon: icons.Receipt,
        isColumnSortable: false,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.TYPE,
        translationKey: 'common.type',
        isColumnSortable: false,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.DATE,
        translationKey: 'common.date',
        isColumnSortable: true,
        canEdit: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.POSTED,
        translationKey: 'search.filters.posted',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.EXPORTED,
        translationKey: 'search.filters.exported',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.EXPORT_FAILED,
        translationKey: 'search.filters.exportFailed',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.SUBMITTED,
        translationKey: 'common.submitted',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.APPROVED,
        translationKey: 'search.filters.approved',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.PAID,
        translationKey: 'search.filters.paid',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.MERCHANT,
        translationKey: 'common.merchant',
        isColumnSortable: true,
        canEdit: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.VENDOR,
        translationKey: 'common.vendor',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION,
        translationKey: 'common.description',
        isColumnSortable: true,
        canEdit: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.FROM,
        translationKey: 'common.from',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.TO,
        translationKey: 'common.to',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.POLICY_NAME,
        translationKey: 'workspace.common.workspace',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.CARD,
        translationKey: 'common.card',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.FEED,
        translationKey: CONST.SEARCH.FEED_COLUMN_TRANSLATION_KEY,
        isColumnSortable: false,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.CATEGORY,
        translationKey: 'common.category',
        isColumnSortable: true,
        canEdit: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE,
        translationKey: 'common.categoryGLCode',
        isColumnSortable: true,
        sortColumnName: CONST.SEARCH.SORT_BY_COLUMNS.CATEGORY_GL_CODE,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.ATTENDEES,
        translationKey: 'iou.attendees',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.TOTAL_PER_ATTENDEE,
        translationKey: 'iou.totalPerAttendee',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.TAG,
        translationKey: 'common.tag',
        isColumnSortable: true,
        canEdit: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS,
        translationKey: 'common.violations',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE,
        translationKey: 'common.tagGLCode',
        isColumnSortable: true,
        sortColumnName: CONST.SEARCH.SORT_BY_COLUMNS.TAG_GL_CODE,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE,
        translationKey: 'common.reimbursable',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.BILLABLE,
        translationKey: 'common.billable',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.HELD,
        translationKey: 'search.filters.held',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.DECLINED,
        translationKey: 'search.filters.rejected',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.MCC,
        translationKey: 'common.mcc',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.TAX_CODE,
        translationKey: 'workspace.taxes.taxCode',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.TAX_RATE,
        translationKey: 'iou.taxRate',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT,
        translationKey: 'common.tax',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.EXCHANGE_RATE,
        translationKey: 'common.exchangeRate',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT,
        translationKey: 'iou.purchase',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.CONVERTED_AMOUNT,
        translationKey: 'common.converted',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.TOTAL,
        translationKey: 'common.total',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.WITHDRAWAL_ID,
        translationKey: 'common.withdrawalID',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_USER_ID,
        translationKey: 'workspace.common.customField1',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_PAYROLL_ID,
        translationKey: 'workspace.common.customField2',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.ORDER_DEAL_NUMBERS,
        translationKey: 'common.internationalReimbursementIDs',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT,
        translationKey: groupBy ? 'common.total' : 'iou.amount',
        isColumnSortable: true,
        canEdit: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.BASE_62_REPORT_ID,
        translationKey: 'common.reportID',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.REPORT_ID,
        translationKey: 'common.longReportID',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.TRANSACTION_ID,
        translationKey: 'common.transactionID',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.TITLE,
        translationKey: 'common.title',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.STATUS,
        translationKey: 'common.status',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.EXPORTED_TO,
        translationKey: 'search.exportedTo',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.ACTION,
        translationKey: 'common.action',
        isColumnSortable: false,
    },
];

const taskHeaders: SearchColumnConfig[] = [
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.DATE,
        translationKey: 'search.filters.created',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.TITLE,
        translationKey: 'common.title',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION,
        translationKey: 'common.description',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.FROM,
        translationKey: 'common.from',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.IN,
        translationKey: 'common.sharedIn',
        isColumnSortable: false,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.ASSIGNEE,
        translationKey: 'common.assignee',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.EXPORTED_TO,
        translationKey: 'search.exportedTo',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.ACTION,
        translationKey: 'common.action',
        isColumnSortable: false,
    },
];

const tripHeaders: SearchColumnConfig[] = [
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.START_DATE,
        translationKey: 'iou.startDate',
        isColumnSortable: true,
        sortColumnName: CONST.SEARCH.TABLE_COLUMNS.DATE,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.END_DATE,
        translationKey: 'iou.endDate',
        isColumnSortable: false,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.STATUS,
        translationKey: 'common.status',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.TRIP_NAME,
        translationKey: 'search.trip.tripName',
        isColumnSortable: true,
        sortColumnName: CONST.SEARCH.TABLE_COLUMNS.TITLE,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.TRAVELER,
        translationKey: 'search.trip.traveler',
        isColumnSortable: true,
        sortColumnName: CONST.SEARCH.TABLE_COLUMNS.FROM,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.APPROVER,
        translationKey: 'common.approver',
        isColumnSortable: false,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.TOTAL,
        translationKey: 'common.total',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.ACTION,
        translationKey: 'common.action',
        isColumnSortable: false,
    },
];

const getExpenseReportHeaders = (profileIcon?: IconAsset): SearchColumnConfig[] => [
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.AVATAR,
        translationKey: undefined,
        icon: profileIcon,
        isColumnSortable: false,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.DATE,
        translationKey: 'search.filters.created',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.SUBMITTED,
        translationKey: 'common.submitted',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.APPROVED,
        translationKey: 'search.filters.approved',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.FIRST_APPROVER,
        translationKey: 'search.filters.firstApprover',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.FIRST_APPROVED,
        translationKey: 'search.filters.firstApproved',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.PAID,
        translationKey: 'search.filters.paid',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.PAID_BY,
        translationKey: 'search.filters.paidBy',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.EXPORTED,
        translationKey: 'search.filters.exported',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.EXPORT_FAILED,
        translationKey: 'search.filters.exportFailed',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.STATUS,
        translationKey: 'common.status',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.PAID_STATUS,
        translationKey: 'common.paidStatus',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.DECLINED,
        translationKey: 'search.filters.rejected',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.APPROVAL_CHANGE,
        translationKey: 'search.filters.approvalChange.label',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.TITLE,
        translationKey: 'common.title',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.FROM,
        translationKey: 'common.from',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.TO,
        translationKey: 'common.to',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.POLICY_NAME,
        translationKey: 'workspace.common.workspace',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE_TOTAL,
        translationKey: 'common.reimbursableTotal',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.NON_REIMBURSABLE_TOTAL,
        translationKey: 'common.nonReimbursableTotal',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.TOTAL,
        translationKey: 'common.total',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_USER_ID,
        translationKey: 'workspace.common.customField1',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_PAYROLL_ID,
        translationKey: 'workspace.common.customField2',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.ORDER_DEAL_NUMBERS,
        translationKey: 'common.internationalReimbursementIDs',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.AMOUNT_DEBITED,
        translationKey: 'common.amountDebited',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.AMOUNT_REIMBURSED,
        translationKey: 'common.amountReimbursed',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.WITHDRAWAL_ID,
        translationKey: 'common.withdrawalID',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.BASE_62_REPORT_ID,
        translationKey: 'common.reportID',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.REPORT_ID,
        translationKey: 'common.longReportID',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.EXPORTED_TO,
        translationKey: 'search.exportedTo',
        isColumnSortable: true,
    },
    {
        columnName: CONST.SEARCH.TABLE_COLUMNS.ACTION,
        translationKey: 'common.action',
        isColumnSortable: false,
    },
];

const getTransactionGroupHeaders = (groupBy: SearchGroupBy, icons: SearchHeaderIcons): SearchColumnConfig[] => {
    const groupExpensesHeader: SearchColumnConfig = {
        columnName: CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES,
        translationKey: 'common.expenses' as TranslationPaths,
        isColumnSortable: true,
    };
    const groupTotalHeader: SearchColumnConfig = {
        columnName: CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL,
        translationKey: 'common.total' as TranslationPaths,
        isColumnSortable: true,
    };
    const commonGroupHeaders: SearchColumnConfig[] = [groupExpensesHeader, groupTotalHeader];
    switch (groupBy) {
        case CONST.SEARCH.GROUP_BY.FROM:
            return [
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.AVATAR,
                    translationKey: undefined,
                    icon: icons.Profile,
                    isColumnSortable: false,
                },
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.GROUP_FROM,
                    translationKey: 'common.from',
                    isColumnSortable: true,
                },
                ...commonGroupHeaders,
            ];
        case CONST.SEARCH.GROUP_BY.CARD:
            return [
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.AVATAR,
                    translationKey: undefined,
                    icon: icons.CreditCard,
                    isColumnSortable: false,
                },
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.GROUP_CARD,
                    translationKey: 'common.card',
                    isColumnSortable: true,
                },
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.GROUP_FEED,
                    translationKey: CONST.SEARCH.FEED_COLUMN_TRANSLATION_KEY,
                    isColumnSortable: true,
                },
                ...commonGroupHeaders,
            ];
        case CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID:
            return [
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.AVATAR,
                    translationKey: undefined,
                    icon: icons.Bank,
                    isColumnSortable: false,
                },
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWN,
                    translationKey: 'search.filters.withdrawn',
                    isColumnSortable: true,
                },
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWAL_STATUS,
                    translationKey: 'common.withdrawalStatus',
                    isColumnSortable: true,
                },
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.GROUP_BANK_ACCOUNT,
                    translationKey: 'common.bankAccount',
                    isColumnSortable: true,
                },
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWAL_ID,
                    translationKey: 'common.withdrawalID',
                    isColumnSortable: true,
                },
                groupExpensesHeader,
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_DEBITED,
                    translationKey: 'common.amountDebited',
                    isColumnSortable: true,
                },
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.GROUP_AMOUNT_REIMBURSED,
                    translationKey: 'common.amountReimbursed',
                    isColumnSortable: true,
                },
                groupTotalHeader,
            ];
        case CONST.SEARCH.GROUP_BY.CATEGORY:
            return [
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY,
                    translationKey: 'common.category',
                    isColumnSortable: true,
                },
                ...commonGroupHeaders,
            ];
        case CONST.SEARCH.GROUP_BY.VIOLATION:
            return [
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.GROUP_VIOLATION,
                    translationKey: 'search.filters.groupBy.violation',
                    isColumnSortable: true,
                },
                ...commonGroupHeaders,
            ];
        case CONST.SEARCH.GROUP_BY.MERCHANT:
            return [
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.GROUP_MERCHANT,
                    translationKey: 'common.merchant',
                    isColumnSortable: true,
                },
                ...commonGroupHeaders,
            ];
        case CONST.SEARCH.GROUP_BY.TAG:
            return [
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.GROUP_TAG,
                    translationKey: 'common.tag',
                    isColumnSortable: true,
                },
                ...commonGroupHeaders,
            ];
        case CONST.SEARCH.GROUP_BY.DAY:
            return [
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.GROUP_DAY,
                    translationKey: 'search.filters.groupBy.day',
                    isColumnSortable: true,
                },
                ...commonGroupHeaders,
            ];
        case CONST.SEARCH.GROUP_BY.MONTH:
            return [
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.GROUP_MONTH,
                    translationKey: 'common.month',
                    isColumnSortable: true,
                },
                ...commonGroupHeaders,
            ];
        case CONST.SEARCH.GROUP_BY.WEEK:
            return [
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.GROUP_WEEK,
                    translationKey: 'common.week',
                    isColumnSortable: true,
                },
                ...commonGroupHeaders,
            ];
        case CONST.SEARCH.GROUP_BY.YEAR:
            return [
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.GROUP_YEAR,
                    translationKey: 'common.year',
                    isColumnSortable: true,
                },
                ...commonGroupHeaders,
            ];
        case CONST.SEARCH.GROUP_BY.QUARTER:
            return [
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.GROUP_QUARTER,
                    translationKey: 'common.quarter',
                    isColumnSortable: true,
                },
                ...commonGroupHeaders,
            ];
        case CONST.SEARCH.GROUP_BY.APPROVER:
            return [
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.AVATAR,
                    translationKey: undefined,
                    icon: icons.Profile,
                    isColumnSortable: false,
                },
                {
                    columnName: CONST.SEARCH.TABLE_COLUMNS.GROUP_APPROVER,
                    translationKey: 'search.filters.groupBy.approver',
                    isColumnSortable: true,
                },
                ...commonGroupHeaders,
            ];
        default:
            return [];
    }
};

function getSearchColumns(
    type: ValueOf<typeof CONST.SEARCH.DATA_TYPES>,
    icons: SearchHeaderIcons,
    groupBy?: SearchGroupBy,
    isExpenseReportView?: boolean,
    shouldReturnTripRooms?: boolean,
): SearchColumnConfig[] | null {
    switch (type) {
        case CONST.SEARCH.DATA_TYPES.EXPENSE:
            if (!isExpenseReportView && groupBy) {
                return getTransactionGroupHeaders(groupBy, icons);
            }
            return getExpenseHeaders(icons, groupBy);
        case CONST.SEARCH.DATA_TYPES.INVOICE:
            return getExpenseHeaders(icons, groupBy);
        case CONST.SEARCH.DATA_TYPES.TRIP:
            return shouldReturnTripRooms ? tripHeaders : getExpenseHeaders(icons, groupBy);
        case CONST.SEARCH.DATA_TYPES.TASK:
            return taskHeaders;
        case CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT:
        case CONST.SEARCH.DATA_TYPES.BILL:
            return getExpenseReportHeaders(icons.Profile);
        case CONST.SEARCH.DATA_TYPES.CHAT:
        default:
            return null;
    }
}

type SearchTableHeaderProps = {
    columns: SearchColumnType[];
    type: SearchDataTypes;
    sortBy?: SearchSortBy;
    sortOrder?: SortOrder;
    onSortPress: (column: SearchSortBy, order: SortOrder) => void;
    shouldShowYear: boolean;
    shouldShowYearSubmitted?: boolean;
    shouldShowYearApproved?: boolean;
    shouldShowYearPosted?: boolean;
    shouldShowYearExported?: boolean;
    shouldShowYearPaid?: boolean;
    shouldShowYearWithdrawn?: boolean;
    isAmountColumnWide: boolean;
    isTaxAmountColumnWide: boolean;
    shouldShowSorting: boolean;
    canSelectMultiple: boolean;
    groupBy: SearchGroupBy | undefined;

    /** True when we are inside an expense report view, false if we're in the Reports page. */
    isExpenseReportView?: boolean;

    /** True when the action column should render in its wider variant (e.g. tasks, deleted expenses). */
    isActionColumnWide?: boolean;

    /** Each report field column's workspace field name, so its heading shows the name as the workspace saved it. */
    reportFieldColumnNames?: ReportFieldColumnNames;

    /** Room the rows' trailing arrow takes, kept at the header's end. */
    trailingArrowInsetStyle?: StyleProp<ViewStyle>;

    /** Replaces each labelled column's heading. See `SortableTableHeader`. */
    children?: React.ReactNode;
};

function SearchTableHeader({
    columns,
    type,
    sortBy,
    sortOrder,
    onSortPress,
    shouldShowYear,
    shouldShowYearSubmitted,
    shouldShowYearApproved,
    shouldShowYearPosted,
    shouldShowYearExported,
    shouldShowYearPaid,
    shouldShowYearWithdrawn,
    shouldShowSorting,
    canSelectMultiple,
    isAmountColumnWide,
    isTaxAmountColumnWide,
    groupBy,
    isExpenseReportView,
    isActionColumnWide,
    reportFieldColumnNames,
    trailingArrowInsetStyle,
    children,
}: SearchTableHeaderProps) {
    const styles = useThemeStyles();
    // While pins hold, the group's gap separates the checkbox from the headings.
    const shouldHoldPins = useShouldHoldPins();
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth, isMediumScreenWidth} = useResponsiveLayout();
    const displayNarrowVersion = isMediumScreenWidth || isSmallScreenWidth;
    const shouldReturnTripRooms = useShouldReturnTripRooms(type);
    const {translate} = useLocalize();

    // Receipt heads the expense columns; the avatar icons only load for EXPENSE_REPORT or BILL type or grouped transactions
    const icons = useMemoizedLazyExpensifyIcons(isReportSearchType(type) || !!groupBy ? ['Profile', 'Bank', 'CreditCard', 'Receipt'] : ['Receipt']) satisfies SearchHeaderIcons;

    const shouldShowColumn = (columnName: SearchColumnType) => {
        return columns.includes(columnName);
    };

    const searchColumnConfig = getSearchColumns(type, icons, groupBy, isExpenseReportView, shouldReturnTripRooms);

    // Report field columns are named after workspace fields, so getSearchColumns can't list them. Their headers are built from the columns the user turned on.
    const reportFieldColumnConfig: SearchColumnConfig[] =
        type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT
            ? columns.filter(isReportFieldColumn).map((column) => ({
                  columnName: column,
                  translationKey: undefined,
                  label: getSearchColumnLabel(column, translate, reportFieldColumnNames),
                  isColumnSortable: true,
              }))
            : [];
    const columnConfig = searchColumnConfig ? [...searchColumnConfig, ...reportFieldColumnConfig] : null;

    let orderedColumnConfig;
    if (!columnConfig) {
        orderedColumnConfig = null;
    } else {
        const configMap = new Map(columnConfig.map((config) => [config.columnName, config]));

        // Users can customize column order via the Search Columns page.
        // We respect their preferred order by placing user-selected columns first,
        // then appending any remaining columns (which will be filtered out by shouldShowColumn).
        const orderedConfig: SearchColumnConfig[] = [];
        const addedColumns = new Set<SearchColumnType>();
        for (const col of columns) {
            const config = configMap.get(col);
            if (config) {
                orderedConfig.push(config);
                addedColumns.add(col);
            }
        }
        for (const config of columnConfig) {
            if (!addedColumns.has(config.columnName)) {
                orderedConfig.push(config);
            }
        }
        orderedColumnConfig = orderedConfig;
    }

    const sortByColumn = (columnName: SearchSortBy, order: SortOrder) => {
        if (columnName === CONST.SEARCH.TABLE_COLUMNS.COMMENTS) {
            return;
        }
        onSortPress(columnName, order);
    };

    if (displayNarrowVersion) {
        return;
    }

    if (!orderedColumnConfig) {
        return;
    }

    return (
        <SortableTableHeader
            columns={orderedColumnConfig}
            shouldShowColumn={shouldShowColumn}
            isDateColumnCreated={isCreatedDateType(type)}
            dateColumnSize={shouldShowYear ? CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE : CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
            submittedColumnSize={shouldShowYearSubmitted ? CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE : CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
            approvedColumnSize={shouldShowYearApproved ? CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE : CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
            postedColumnSize={shouldShowYearPosted ? CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE : CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
            exportedColumnSize={shouldShowYearExported ? CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE : CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
            paidColumnSize={shouldShowYearPaid ? CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE : CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
            withdrawnColumnSize={shouldShowYearWithdrawn ? CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE : CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
            amountColumnSize={isAmountColumnWide ? CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE : CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
            taxAmountColumnSize={isTaxAmountColumnWide ? CONST.SEARCH.TABLE_COLUMN_SIZES.WIDE : CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
            shouldShowSorting={shouldShowSorting}
            sortBy={sortBy}
            sortOrder={sortOrder}
            shouldRemoveTotalColumnFlex={!!groupBy !== !!isExpenseReportView}
            isActionColumnWide={isActionColumnWide ?? type === CONST.SEARCH.DATA_TYPES.TASK}
            // Don't butt up against the 'select all' checkbox if present
            containerStyles={canSelectMultiple && !shouldHoldPins && [styles.pl3]}
            // While pins hold, the header ends with an arrow-wide spacer instead, since padding outside the row would stop its pinned group early.
            style={!shouldHoldPins && trailingArrowInsetStyle}
            onSortPress={sortByColumn}
        >
            {children}
        </SortableTableHeader>
    );
}

export {getExpenseHeaders};
export default SearchTableHeader;
