/**
 * Turns the reason the server refused to price a Wise payment into the message shown to the admin.
 */
import type {LocaleContextProps} from '@components/LocaleContextProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import CONST from '@src/CONST';
import type {WiseQuoteError} from '@src/types/onyx/WiseQuote';

/** Returns why the payment was refused, or undefined for a code this version of the app doesn't know */
function getWiseQuoteErrorMessage(
    {code, limit, limitCurrency, paymentCurrency}: WiseQuoteError,
    translate: LocaleContextProps['translate'],
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
): string | undefined {
    switch (code) {
        case CONST.WISE.QUOTE_ERROR_CODE.MAX_AMOUNT:
            return translate('iou.wisePaymentSummary.amountAboveWiseMaximum', {limit: convertToDisplayString(limit, limitCurrency)});
        case CONST.WISE.QUOTE_ERROR_CODE.MIN_AMOUNT:
            return limit === undefined
                ? translate('iou.wisePaymentSummary.amountTooSmallForWise')
                : translate('iou.wisePaymentSummary.amountBelowWiseMinimum', {limit: convertToDisplayString(limit, limitCurrency)});
        case CONST.WISE.QUOTE_ERROR_CODE.UNAVAILABLE:
            return translate('iou.wisePaymentSummary.paymentUnavailable', {currency: paymentCurrency});
        case CONST.WISE.QUOTE_ERROR_CODE.RECIPIENT_MAX_AMOUNT:
            return translate('iou.wisePaymentSummary.amountAboveRecipientMaximum', {limit: convertToDisplayString(limit, limitCurrency)});
        case CONST.WISE.QUOTE_ERROR_CODE.REPORT_LIMIT:
            return translate('iou.wisePaymentSummary.amountAboveReportLimit', {limit: convertToDisplayString(limit, limitCurrency)});
        default:
            return undefined;
    }
}

export default getWiseQuoteErrorMessage;
