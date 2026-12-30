/**
 * Keeps the payments sent from a Wise account without a quote until GlobalReimbursementPayError settles them, so one can be paid again with a quote
 * if the backend asks for it. They live in memory, since only the leader tab gets the responses of the SequentialQueue.
 */
import {isClientTheLeader} from '@libs/ActiveClientManager';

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

/** Returns and forgets every payment the backend asked a quote for, since the backend signal names only the last rejected report */
function takePaymentsToPayWithQuote(): PayMoneyRequestFunctionParams[] {
    const payments = [...paymentsToQuoteByReportID.values()];
    paymentsToQuoteByReportID.clear();
    return payments;
}

export {followPaymentWithoutWiseQuote, settlePaymentWithoutWiseQuote, takePaymentsToPayWithQuote};
