import type {LocaleContextProps} from '@components/LocaleContextProvider';
import type {WisePaymentAmounts, WisePaymentSummaryRow} from '@components/WisePaymentSummary/types';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import {convertAmountToDisplayString, convertToShortDisplayString} from '@libs/CurrencyUtils';
import {getReimbursableTotal, getUnheldReimbursableTotal} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import type {Report} from '@src/types/onyx';

type GetWisePaymentSummaryRowsParams = {
    report: Pick<Report, 'currency' | 'total' | 'nonReimbursableTotal' | 'reimbursableTotal' | 'unheldTotal' | 'unheldNonReimbursableTotal' | 'unheldReimbursableTotal'>;
    amounts: WisePaymentAmounts;

    /** True when the admin chose to pay only the expenses that are not on hold */
    isPayingUnheldOnly: boolean;

    /** True for the payment details after payment, which name the amounts in the past tense */
    isPaid?: boolean;

    translate: LocaleContextProps['translate'];
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
};

/** Rows every card shows: reimbursable amount, fees, company amount, employee amount and FX rate. Wise adds a tax row in some corridors, and BRL payments add a VET row */
const WISE_PAYMENT_SUMMARY_ROW_COUNT = 5;

type AmountBeingPaidParams = Pick<GetWisePaymentSummaryRowsParams, 'report' | 'isPayingUnheldOnly'>;

/** The reimbursable amount Wise sends, which leaves out the expenses on hold when the admin pays only the rest */
function getAmountBeingPaid({report, isPayingUnheldOnly}: AmountBeingPaidParams): number {
    // Expense report totals are stored as negative numbers
    return Math.abs(isPayingUnheldOnly ? getUnheldReimbursableTotal(report) : getReimbursableTotal(report));
}

/** Amounts for a report Wise pays without a quote: the employee gets the amount being paid, with no fees or conversion */
function getAmountsWithoutQuote(params: AmountBeingPaidParams): WisePaymentAmounts {
    const amount = getAmountBeingPaid(params);
    const currency = params.report.currency ?? CONST.CURRENCY.USD;
    return {fee: 0, rate: 1, debitedAmount: amount, creditedAmount: amount, currency, paymentCurrency: currency};
}

function getFXRate(rate: number, {currency, paymentCurrency}: WisePaymentAmounts, translate: LocaleContextProps['translate']): string {
    if (currency === paymentCurrency) {
        return translate('common.na');
    }
    // The rate is a float, while convertAmountToDisplayString takes cents and keeps up to four decimals
    return `${convertToShortDisplayString(100, currency)} = ${convertAmountToDisplayString(rate * 100, paymentCurrency)}`;
}

/** Rows in the order Wise requires. The payment details after payment show the same rows, named in the past tense */
function getWisePaymentSummaryRows({report, amounts, isPayingUnheldOnly, isPaid = false, translate, convertToDisplayString}: GetWisePaymentSummaryRowsParams): WisePaymentSummaryRow[] {
    const rows: WisePaymentSummaryRow[] = [
        {label: translate('common.reimbursable'), value: convertToDisplayString(getAmountBeingPaid({report, isPayingUnheldOnly}), report.currency)},
        {label: translate('iou.wisePaymentSummary.totalFees'), value: convertToDisplayString(amounts.fee, amounts.currency)},
    ];

    if (amounts.tax) {
        rows.push({label: translate('common.tax'), value: convertToDisplayString(amounts.tax, amounts.currency)});
    }

    const employeeLabel = isPaid ? 'iou.wisePaymentSummary.employeeReceived' : 'iou.wisePaymentSummary.employeeWillReceive';
    const estimatedEmployeeLabel = isPaid ? 'iou.wisePaymentSummary.employeeReceivedEstimate' : 'iou.wisePaymentSummary.employeeWillReceiveEstimate';
    rows.push(
        {
            label: translate(isPaid ? 'iou.wisePaymentSummary.companyPaid' : 'iou.wisePaymentSummary.companyWillPay'),
            value: convertToDisplayString(amounts.debitedAmount, amounts.currency),
        },
        {
            label: translate(amounts.isCreditedAmountEstimated ? estimatedEmployeeLabel : employeeLabel),
            value: convertToDisplayString(amounts.creditedAmount, amounts.paymentCurrency),
        },
        {label: translate('iou.wisePaymentSummary.fxRate'), value: getFXRate(amounts.rate, amounts, translate)},
    );

    // The company's amount includes every fee and tax, so what the employee receives per unit of it is the VET
    if (amounts.currency === CONST.WISE.VET_CURRENCY || amounts.paymentCurrency === CONST.WISE.VET_CURRENCY) {
        rows.push({label: translate('iou.wisePaymentSummary.vet'), value: getFXRate(amounts.creditedAmount / amounts.debitedAmount, amounts, translate)});
    }

    return rows;
}

export default getWisePaymentSummaryRows;
export {WISE_PAYMENT_SUMMARY_ROW_COUNT, getAmountsWithoutQuote};
