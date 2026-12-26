import type {LocaleContextProps} from '@components/LocaleContextProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import DateUtils from '@libs/DateUtils';

import CONST from '@src/CONST';

import type {ExpenseReportListItemType, TransactionListItemType} from './types';

type ExpenseReportRowDisplayValuesDeps = {
    translate: LocaleContextProps['translate'];
    dateFnsLocale: LocaleContextProps['dateFnsLocale'];
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
};

// Only the fields this helper reads — keeps the API honest and makes it trivial to unit test.
// Each one can be missing, as on the merge-reports rows built from a stored report, and the helper falls back for each.
type ExpenseReportRowDisplayItem = Partial<
    Pick<ExpenseReportListItemType, 'isAllScanning' | 'totalDisplaySpend' | 'currency' | 'transactionCount' | 'hasDeferredTransactions' | 'created'>
> & {
    transactions?: Array<Pick<TransactionListItemType, 'pendingAction'>>;
};

/**
 * Derives the values an expense-report row shows — scanning-aware amount, formatted date, expense-count text — so the
 * visible cells and the row's accessibility label share one source of truth and can't drift apart.
 */
function getExpenseReportRowDisplayValues(item: ExpenseReportRowDisplayItem, {translate, dateFnsLocale, convertToDisplayString}: ExpenseReportRowDisplayValuesDeps) {
    const amount = item.isAllScanning ? translate('iou.receiptStatusTitle') : convertToDisplayString(item.totalDisplaySpend ?? 0, item.currency ?? CONST.CURRENCY.USD);

    const filteredTransactions = item.transactions?.filter((transaction) => transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
    const expenseCount = item.hasDeferredTransactions ? Math.max(filteredTransactions?.length ?? 0, item.transactionCount ?? 0) : filteredTransactions?.length || item.transactionCount || 0;
    const expenseCountText = translate('iou.expenseCount', {count: expenseCount});

    const date = item.created ? DateUtils.formatToMonthDayWithOptionalYearInUTC(item.created, dateFnsLocale) : '';

    return {amount, expenseCountText, date};
}

export default getExpenseReportRowDisplayValues;
export type {ExpenseReportRowDisplayItem};
