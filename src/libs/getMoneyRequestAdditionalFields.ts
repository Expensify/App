/** Resolves report columns that do not already have their own field in the expense view. */
import type {CurrencyListActionsContextType} from '@components/CurrencyListContextProvider';
import type {LocalizedTranslate} from '@components/LocaleContextProvider';
import type {SearchColumnType} from '@components/Search/types';

import CONST from '@src/CONST';
import type {Policy, PolicyCategories, PolicyTagLists, Report, Transaction} from '@src/types/onyx';

import type {Locale} from 'date-fns';

import {getCategoryGLCode} from './CategoryUtils';
import DateUtils from './DateUtils';
import {getTagGLCode} from './PolicyUtils';
import {getReportCustomColumnValue} from './ReportUtils';
import {
    getAmount,
    getCategory,
    getCurrency,
    getExchangeRate,
    getMCCForDisplay,
    getOriginalAmountForDisplay,
    getOriginalCurrencyForDisplay,
    getTag,
    getTotalForDisplay,
    isFromCreditCardImport,
    isOnHold,
    isScanning,
} from './TransactionUtils';
import getFormattedPostedDate from './TransactionUtils/getFormattedPostedDate';
import {getTaxCodeForDisplay} from './TransactionUtils/tax';

type GetMoneyRequestAdditionalFieldsParams = {
    columns: SearchColumnType[];
    dateFnsLocale?: Locale;
    transaction: Transaction;
    report: Report;
    policy: Policy | undefined;
    policyCategories: PolicyCategories | undefined;
    policyTags: PolicyTagLists | undefined;
    visibleAttendeeCount: number;
    shouldShowCategory: boolean;
    shouldShowTag: boolean;
    shouldShowTax: boolean;
    translate: LocalizedTranslate;
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
};

type MoneyRequestAdditionalField = {
    column: (typeof CONST.SEARCH.TABLE_COLUMNS)[keyof typeof CONST.SENTRY_LABEL.MONEY_REQUEST_VIEW.ADDITIONAL_FIELD];
    value: string | undefined;

    /** Whether the value is a status, such as "Scanning...", rather than data the user can copy */
    isStatus?: boolean;
};

function getMoneyRequestAdditionalFields({
    columns,
    transaction,
    report,
    policy,
    policyCategories,
    policyTags,
    visibleAttendeeCount,
    shouldShowCategory,
    shouldShowTag,
    shouldShowTax,
    translate,
    convertToDisplayString,
    dateFnsLocale,
}: GetMoneyRequestAdditionalFieldsParams): MoneyRequestAdditionalField[] {
    const fields: MoneyRequestAdditionalField[] = [];
    const isTransactionScanning = isScanning(transaction);
    // A scanning expense has no amount yet, so its amount fields show the scan status like the Amount field.
    const getScanStatusField = (column: MoneyRequestAdditionalField['column']): MoneyRequestAdditionalField => ({column, value: translate('iou.receiptStatusTitle'), isStatus: true});

    for (const column of columns) {
        switch (column) {
            // The GL code fields follow the Category and Tag fields they belong to, so they never appear where those fields are hidden.
            case CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE:
                if (!shouldShowCategory) {
                    break;
                }
                fields.push({column, value: getCategoryGLCode(policyCategories, getCategory(transaction))});
                break;
            case CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE:
                if (!shouldShowTag) {
                    break;
                }
                fields.push({column, value: getTagGLCode(policyTags, getTag(transaction))});
                break;
            case CONST.SEARCH.TABLE_COLUMNS.EXCHANGE_RATE:
                fields.push({column, value: getExchangeRate(transaction, report.currency ?? policy?.outputCurrency, true)});
                break;
            case CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT:
                if (isTransactionScanning) {
                    fields.push(getScanStatusField(column));
                    break;
                }
                fields.push({column, value: convertToDisplayString(getOriginalAmountForDisplay(transaction, true), getOriginalCurrencyForDisplay(transaction))});
                break;
            case CONST.SEARCH.TABLE_COLUMNS.TOTAL: {
                if (isTransactionScanning) {
                    fields.push(getScanStatusField(column));
                    break;
                }
                const {amount, currency} = getTotalForDisplay(transaction, report.currency ?? policy?.outputCurrency, true);
                fields.push({column, value: convertToDisplayString(amount, currency)});
                break;
            }
            case CONST.SEARCH.TABLE_COLUMNS.POSTED: {
                // The Posted column applies to card transactions, so it should be omitted from cash expenses.
                if (!isFromCreditCardImport(transaction)) {
                    break;
                }
                const date = getFormattedPostedDate(transaction.posted);
                const value = date ? DateUtils.formatToLongDateInUTC(date, dateFnsLocale) : '';
                fields.push({column, value});
                break;
            }
            case CONST.SEARCH.TABLE_COLUMNS.MCC:
                fields.push({column, value: getMCCForDisplay(transaction.mcc)});
                break;
            case CONST.SEARCH.TABLE_COLUMNS.TAX_CODE:
                // Tax code follows the Tax field, which already hides it for per diem and time expenses and when the workspace does not track tax.
                if (!shouldShowTax) {
                    break;
                }
                fields.push({column, value: getTaxCodeForDisplay(transaction, policy)});
                break;
            case CONST.SEARCH.TABLE_COLUMNS.HELD:
                fields.push({column, value: translate(isOnHold(transaction) ? 'common.yes' : 'common.no')});
                break;
            case CONST.SEARCH.TABLE_COLUMNS.TOTAL_PER_ATTENDEE: {
                if (!visibleAttendeeCount) {
                    fields.push({column, value: ''});
                    break;
                }
                if (isTransactionScanning) {
                    fields.push(getScanStatusField(column));
                    break;
                }
                fields.push({column, value: convertToDisplayString(getAmount(transaction, true) / visibleAttendeeCount, getCurrency(transaction))});
                break;
            }
            case CONST.SEARCH.TABLE_COLUMNS.WITHDRAWAL_ID:
                fields.push({column, value: transaction.withdrawalID});
                break;
            case CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_USER_ID:
            case CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_PAYROLL_ID:
            case CONST.SEARCH.TABLE_COLUMNS.ORDER_DEAL_NUMBERS:
                fields.push({column, value: getReportCustomColumnValue(column, report)});
                break;
            default:
                // Receipt, date, merchant, classification and the other editable fields already belong to MoneyRequestView.
                break;
        }
    }

    return fields;
}

export default getMoneyRequestAdditionalFields;
export type {MoneyRequestAdditionalField};
