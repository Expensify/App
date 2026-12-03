/**
 * Follows the payments sent from a Wise account without a quote until the backend answers them. App can't always tell a payment converts currency,
 * so when the backend asks for a quote, the payment is paid again once the admin confirms one. Writes go through the SequentialQueue, so the
 * payment can't wait for its own response. GlobalReimbursementPayError settles each one here instead.
 *
 * The payments are kept in memory, because only the leader tab flushes the SequentialQueue and gets their responses.
 */
import {isClientTheLeader} from '@libs/ActiveClientManager';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import type {PayMoneyRequestFunctionParams} from './IOU/PayMoneyRequest';

const paymentsByReportID = new Map<string, PayMoneyRequestFunctionParams>();
const paymentsToQuoteByReportID = new Map<string, PayMoneyRequestFunctionParams>();

/** Starts following a payment. Call it before sending the payment, so its response isn't missed. */
function followPaymentWithoutWiseQuote(reportID: string, payment: PayMoneyRequestFunctionParams) {
    // A tab that isn't the leader never gets the response, so the payment would stay here forever
    if (!isClientTheLeader()) {
        return;
    }
    paymentsByReportID.set(reportID, payment);
}

/**
 * Records the response of a payment and stops following it.
 *
 * @returns whether the payment is kept to be paid again with a quote, which only happens when it was followed and the backend asked for a quote
 */
function settlePaymentWithoutWiseQuote(reportID: string, isQuoteRequired: boolean): boolean {
    const payment = paymentsByReportID.get(reportID);
    paymentsByReportID.delete(reportID);
    if (!isQuoteRequired || !payment) {
        return false;
    }
    paymentsToQuoteByReportID.set(reportID, payment);
    return true;
}

/**
 * Returns every payment the backend asked a quote for, and forgets them. The responses of queued writes reach Onyx together, and the backend
 * signal then names only the last report, so the signal can't tell which payments to pay again.
 */
function takePaymentsToPayWithQuote(): PayMoneyRequestFunctionParams[] {
    const payments = [...paymentsToQuoteByReportID.values()];
    paymentsToQuoteByReportID.clear();
    return payments;
}

/** Clears the backend signal, so the quote opens once */
function clearWiseQuoteRequired() {
    Onyx.set(ONYXKEYS.RAM_ONLY_WISE_QUOTE_REQUIRED, null);
}

export {clearWiseQuoteRequired, followPaymentWithoutWiseQuote, settlePaymentWithoutWiseQuote, takePaymentsToPayWithQuote};
